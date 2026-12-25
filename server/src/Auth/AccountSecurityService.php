<?php

declare(strict_types=1);

namespace DaftarKar\Auth;

use Closure;
use PDO;
use RuntimeException;
use Throwable;

final class AccountSecurityService
{
    private const VERIFY_TTL_HOURS = 24;
    private const RESET_TTL_MINUTES = 30;

    private readonly NetworkRateLimiter $networkLimiter;
    private readonly AuditLogger $audit;

    /** @param null|Closure(string,string,string):void $mailer */
    public function __construct(private readonly PDO $db, private readonly ?Closure $mailer = null, ?string $clientIp = null)
    {
        $this->networkLimiter = new NetworkRateLimiter($db, $clientIp);
        $this->audit = new AuditLogger($db, $clientIp);
    }

    public function sendVerification(string $userId): void
    {
        $query = $this->db->prepare("SELECT email FROM users WHERE id = :id AND status = 'pending_email' AND email_verified_at IS NULL LIMIT 1");
        $query->execute(['id' => $userId]);
        $email = $query->fetchColumn();
        if (!is_string($email)) {
            return;
        }
        $token = $this->issueToken($userId, 'email_verification', self::VERIFY_TTL_HOURS . ' HOUR');
        $this->send($email, 'DaftarKar email verification', "کد تأیید ایمیل دفترکار:\n\n{$token}\n\nاین کد تا ۲۴ ساعت معتبر و فقط یک‌بار قابل استفاده است. آن را در برنامه دفترکار وارد کنید. اگر این درخواست را شما انجام نداده‌اید، این پیام را نادیده بگیرید.");
        $this->audit->record($userId, 'auth.verification_email_sent', 'accepted');
    }

    public function resendVerification(string $email): void
    {
        $this->networkLimiter->consume('verification_resend_ip', 10);
        $normalized = self::email($email);
        if ($normalized === null) {
            return;
        }
        $query = $this->db->prepare("SELECT id FROM users WHERE email = :email AND status = 'pending_email' AND email_verified_at IS NULL LIMIT 1");
        $query->execute(['email' => $normalized]);
        $userId = $query->fetchColumn();
        if (is_string($userId)) {
            $this->sendVerification($userId);
        } else {
            $this->audit->record(null, 'auth.verification_resend', 'accepted');
        }
    }

    public function verifyEmail(string $token): void
    {
        $this->networkLimiter->consume('email_verify_ip', 10);
        try { $hash = self::tokenHash($token); }
        catch (RuntimeException $error) { $this->audit->record(null, 'auth.email_verification', 'rejected'); throw $error; }
        $this->db->beginTransaction();
        try {
            $query = $this->db->prepare(
                "SELECT t.id, t.user_id, t.purpose, t.expires_at, t.consumed_at
                 FROM account_action_tokens t
                 WHERE t.purpose IN ('email_verification', 'email_change') AND t.token_hash = :hash
                 LIMIT 1 FOR UPDATE"
            );
            $query->execute(['hash' => $hash]); $row = $query->fetch();
            if (!is_array($row) || $row['consumed_at'] !== null || strtotime((string) $row['expires_at'] . ' UTC') <= time()) {
                throw new RuntimeException('invalid_or_expired_token');
            }
            $consume = $this->db->prepare('UPDATE account_action_tokens SET consumed_at = UTC_TIMESTAMP(6) WHERE id = :id AND consumed_at IS NULL');
            $consume->execute(['id' => $row['id']]);
            if ($consume->rowCount() !== 1) throw new RuntimeException('invalid_or_expired_token');
            if ($row['purpose'] === 'email_verification') {
                $user = $this->db->prepare("UPDATE users SET email_verified_at = UTC_TIMESTAMP(6), status = 'active', updated_at = UTC_TIMESTAMP(6) WHERE id = :id AND status = 'pending_email'");
                $user->execute(['id' => $row['user_id']]);
                if ($user->rowCount() !== 1) throw new RuntimeException('invalid_or_expired_token');
                $event = 'auth.email_verified';
            } else {
                $user = $this->db->prepare("UPDATE users SET email = pending_email, pending_email = NULL, updated_at = UTC_TIMESTAMP(6) WHERE id = :id AND status = 'active' AND pending_email IS NOT NULL");
                $user->execute(['id' => $row['user_id']]);
                if ($user->rowCount() !== 1) throw new RuntimeException('invalid_or_expired_token');
                $event = 'auth.email_changed';
            }
            $this->audit->record((string) $row['user_id'], $event, 'success');
            $this->db->commit();
        } catch (Throwable $error) {
            $this->rollback();
            if ($error instanceof RuntimeException && $error->getMessage() === 'invalid_or_expired_token') $this->audit->record(null, 'auth.email_verification', 'rejected');
            throw $error;
        }
    }

    /** @return array{id:string,email:string,display_name:?string,pending_email:?string} */
    public function profile(Principal $principal): array
    {
        $query = $this->db->prepare("SELECT id, email, display_name, pending_email FROM users WHERE id = :user AND status = 'active' AND email_verified_at IS NOT NULL LIMIT 1");
        $query->execute(['user' => $principal->userId]);
        $row = $query->fetch();
        if (!is_array($row)) throw new RuntimeException('account_unavailable');
        return ['id' => (string) $row['id'], 'email' => (string) $row['email'], 'display_name' => is_string($row['display_name']) ? $row['display_name'] : null, 'pending_email' => is_string($row['pending_email']) ? $row['pending_email'] : null];
    }

    public function updateProfile(Principal $principal, string $displayName): void
    {
        $displayName = trim($displayName);
        if (strlen($displayName) > 240 || mb_strlen($displayName, 'UTF-8') > 80) throw new RuntimeException('invalid_profile');
        $update = $this->db->prepare("UPDATE users SET display_name = :name, updated_at = UTC_TIMESTAMP(6) WHERE id = :user AND status = 'active' AND email_verified_at IS NOT NULL");
        $update->execute(['name' => $displayName === '' ? null : $displayName, 'user' => $principal->userId]);
        if ($update->rowCount() !== 1) throw new RuntimeException('account_unavailable');
        $this->audit->record($principal->userId, 'account.profile_updated', 'success');
    }

    public function requestEmailChange(Principal $principal, string $currentPassword, string $newEmail): void
    {
        $this->networkLimiter->consume('email_change_ip', 5);
        $normalized = self::email($newEmail);
        if ($normalized === null || strlen($currentPassword) > 1024) throw new RuntimeException('invalid_email_change');
        $this->db->beginTransaction();
        try {
            $query = $this->db->prepare("SELECT email, password_hash FROM users WHERE id = :user AND status = 'active' AND email_verified_at IS NOT NULL LIMIT 1 FOR UPDATE");
            $query->execute(['user' => $principal->userId]); $user = $query->fetch();
            if (!is_array($user) || !password_verify($currentPassword, (string) $user['password_hash'])) throw new RuntimeException('invalid_credentials');
            if (hash_equals((string) $user['email'], $normalized)) throw new RuntimeException('email_unchanged');
            $exists = $this->db->prepare("SELECT id FROM users WHERE (email = :email OR pending_email = :pending) AND id <> :user LIMIT 1");
            $exists->execute(['email' => $normalized, 'pending' => $normalized, 'user' => $principal->userId]);
            if ($exists->fetchColumn() !== false) throw new RuntimeException('email_unavailable');
            $update = $this->db->prepare("UPDATE users SET pending_email = :email, updated_at = UTC_TIMESTAMP(6) WHERE id = :user");
            $update->execute(['email' => $normalized, 'user' => $principal->userId]);
            $this->db->commit();
        } catch (Throwable $error) {
            $this->rollback();
            if ($error instanceof RuntimeException && $error->getMessage() === 'invalid_credentials') $this->audit->record($principal->userId, 'account.email_change', 'rejected');
            throw $error;
        }
        try {
            $token = $this->issueToken($principal->userId, 'email_change', self::VERIFY_TTL_HOURS . ' HOUR');
            $this->send($normalized, 'DaftarKar email change verification', "کد تأیید تغییر ایمیل دفترکار:\n\n{$token}\n\nاین کد تا ۲۴ ساعت معتبر و فقط یک‌بار قابل استفاده است. تا زمان تأیید، ایمیل قبلی حساب شما فعال می‌ماند.");
            $this->audit->record($principal->userId, 'account.email_change_requested', 'accepted');
        } catch (Throwable $error) {
            // Keep the pending address so the user can safely request another verification message.
            throw $error;
        }
    }

    public function changePassword(Principal $principal, string $currentPassword, string $newPassword): void
    {
        $this->networkLimiter->consume('password_change_ip', 10);
        if (strlen($currentPassword) > 1024 || strlen($newPassword) < 12 || strlen($newPassword) > 72) {
            throw new RuntimeException('invalid_password');
        }
        $this->db->beginTransaction();
        try {
            $query = $this->db->prepare("SELECT password_hash FROM users WHERE id = :user AND status = 'active' AND email_verified_at IS NOT NULL LIMIT 1 FOR UPDATE");
            $query->execute(['user' => $principal->userId]);
            $hash = $query->fetchColumn();
            if (!is_string($hash) || !password_verify($currentPassword, $hash)) {
                throw new RuntimeException('invalid_credentials');
            }
            $update = $this->db->prepare("UPDATE users SET password_hash = :hash, updated_at = UTC_TIMESTAMP(6) WHERE id = :user AND status = 'active'");
            $update->execute(['hash' => password_hash($newPassword, PASSWORD_DEFAULT), 'user' => $principal->userId]);
            if ($update->rowCount() !== 1) {
                throw new RuntimeException('account_unavailable');
            }
            $sessions = $this->db->prepare('UPDATE auth_sessions SET revoked_at = UTC_TIMESTAMP(6), updated_at = UTC_TIMESTAMP(6) WHERE user_id = :user AND revoked_at IS NULL');
            $sessions->execute(['user' => $principal->userId]);
            $access = $this->db->prepare('UPDATE auth_access_tokens SET revoked_at = UTC_TIMESTAMP(6) WHERE user_id = :user AND revoked_at IS NULL');
            $access->execute(['user' => $principal->userId]);
            $resetTokens = $this->db->prepare("UPDATE account_action_tokens SET consumed_at = UTC_TIMESTAMP(6) WHERE user_id = :user AND purpose = 'password_reset' AND consumed_at IS NULL");
            $resetTokens->execute(['user' => $principal->userId]);
            $this->audit->record($principal->userId, 'auth.password_change', 'success');
            $this->db->commit();
        } catch (Throwable $error) {
            $this->rollback();
            if ($error instanceof RuntimeException && $error->getMessage() === 'invalid_credentials') {
                try {
                    $this->audit->record($principal->userId, 'auth.password_change', 'rejected');
                } catch (Throwable) {
                    // Preserve the generic authentication failure if audit storage is unavailable.
                }
            }
            throw $error;
        }
    }

    public function requestPasswordReset(string $email): void
    {
        $this->networkLimiter->consume('password_reset_ip', 10);
        $normalized = self::email($email);
        if ($normalized === null) {
            return;
        }
        $query = $this->db->prepare("SELECT id FROM users WHERE email = :email AND status = 'active' AND email_verified_at IS NOT NULL LIMIT 1");
        $query->execute(['email' => $normalized]);
        $userId = $query->fetchColumn();
        if (!is_string($userId)) {
            $this->audit->record(null, 'auth.password_reset_request', 'accepted');
            return;
        }
        $token = $this->issueToken($userId, 'password_reset', self::RESET_TTL_MINUTES . ' MINUTE');
        $this->send($normalized, 'DaftarKar password recovery', "کد بازیابی گذرواژه دفترکار:\n\n{$token}\n\nاین کد تا ۳۰ دقیقه معتبر و فقط یک‌بار قابل استفاده است. آن را در برنامه دفترکار وارد کنید. اگر این درخواست را شما انجام نداده‌اید، این پیام را نادیده بگیرید.");
        $this->audit->record((string) $userId, 'auth.password_reset_request', 'accepted');
    }

    public function resetPassword(string $token, string $password): void
    {
        $this->networkLimiter->consume('password_reset_token_ip', 10);
        if (strlen($password) < 12 || strlen($password) > 72) {
            throw new RuntimeException('invalid_password');
        }
        try {
            $hash = self::tokenHash($token);
        } catch (RuntimeException $error) {
            $this->audit->record(null, 'auth.password_reset', 'rejected');
            throw $error;
        }
        $this->db->beginTransaction();
        try {
            $query = $this->db->prepare(
                "SELECT t.id, t.user_id, t.expires_at, t.consumed_at
                 FROM account_action_tokens t
                 WHERE t.purpose = 'password_reset' AND t.token_hash = :hash
                 LIMIT 1 FOR UPDATE"
            );
            $query->execute(['hash' => $hash]);
            $row = $query->fetch();
            if (!is_array($row) || $row['consumed_at'] !== null || strtotime((string) $row['expires_at'] . ' UTC') <= time()) {
                throw new RuntimeException('invalid_or_expired_token');
            }
            $consume = $this->db->prepare('UPDATE account_action_tokens SET consumed_at = UTC_TIMESTAMP(6) WHERE id = :id AND consumed_at IS NULL');
            $consume->execute(['id' => $row['id']]);
            if ($consume->rowCount() !== 1) {
                throw new RuntimeException('invalid_or_expired_token');
            }
            $user = $this->db->prepare("UPDATE users SET password_hash = :password_hash, updated_at = UTC_TIMESTAMP(6) WHERE id = :id AND status = 'active' AND email_verified_at IS NOT NULL");
            $user->execute(['password_hash' => password_hash($password, PASSWORD_DEFAULT), 'id' => $row['user_id']]);
            if ($user->rowCount() !== 1) {
                throw new RuntimeException('invalid_or_expired_token');
            }
            $sessions = $this->db->prepare('UPDATE auth_sessions SET revoked_at = UTC_TIMESTAMP(6), updated_at = UTC_TIMESTAMP(6) WHERE user_id = :user AND revoked_at IS NULL');
            $sessions->execute(['user' => $row['user_id']]);
            $access = $this->db->prepare('UPDATE auth_access_tokens SET revoked_at = UTC_TIMESTAMP(6) WHERE user_id = :user AND revoked_at IS NULL');
            $access->execute(['user' => $row['user_id']]);
            $others = $this->db->prepare("UPDATE account_action_tokens SET consumed_at = UTC_TIMESTAMP(6) WHERE user_id = :user AND purpose = 'password_reset' AND consumed_at IS NULL");
            $others->execute(['user' => $row['user_id']]);
            $this->audit->record((string) $row['user_id'], 'auth.password_reset', 'success');
            $this->db->commit();
        } catch (Throwable $error) {
            $this->rollback();
            if ($error instanceof RuntimeException && $error->getMessage() === 'invalid_or_expired_token') {
                $this->audit->record(null, 'auth.password_reset', 'rejected');
            }
            throw $error;
        }
    }

    private function issueToken(string $userId, string $purpose, string $ttl): string
    {
        $token = bin2hex(random_bytes(32));
        $this->db->beginTransaction();
        try {
            $lock = $this->db->prepare('SELECT status, email_verified_at FROM users WHERE id = :user FOR UPDATE');
            $lock->execute(['user' => $userId]);
            $account = $lock->fetch();
            $eligible = is_array($account) && ($purpose === 'email_verification'
                ? $account['status'] === 'pending_email' && $account['email_verified_at'] === null
                : $account['status'] === 'active' && $account['email_verified_at'] !== null);
            if (!$eligible) {
                throw new RuntimeException('account_not_eligible');
            }
            $recent = $this->db->prepare('SELECT COUNT(*) FROM account_action_tokens WHERE user_id = :user AND purpose = :purpose AND created_at > DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 60 SECOND)');
            $recent->execute(['user' => $userId, 'purpose' => $purpose]);
            if ((int) $recent->fetchColumn() > 0) {
                throw new RuntimeException('rate_limited');
            }
            $expireOld = $this->db->prepare('UPDATE account_action_tokens SET consumed_at = UTC_TIMESTAMP(6) WHERE user_id = :user AND purpose = :purpose AND consumed_at IS NULL');
            $expireOld->execute(['user' => $userId, 'purpose' => $purpose]);
            $insert = $this->db->prepare(
                'INSERT INTO account_action_tokens (id, user_id, purpose, token_hash, expires_at, created_at)
                 VALUES (:id, :user, :purpose, :hash, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL ' . $ttl . '), UTC_TIMESTAMP(6))'
            );
            $insert->execute(['id' => self::uuid(), 'user' => $userId, 'purpose' => $purpose, 'hash' => hash('sha256', $token)]);
            $this->db->commit();
            return $token;
        } catch (Throwable $error) {
            $this->rollback();
            throw $error;
        }
    }

    private function send(string $to, string $subject, string $body): void
    {
        if ($this->mailer !== null) {
            ($this->mailer)($to, $subject, $body);
            return;
        }
        AccountMailer::send($to, $subject, $body);
    }

    private static function tokenHash(string $token): string
    {
        if (!preg_match('/^[a-f0-9]{64}$/D', $token)) {
            throw new RuntimeException('invalid_or_expired_token');
        }
        return hash('sha256', $token);
    }

    private static function email(string $email): ?string
    {
        $email = strtolower(trim($email));
        return strlen($email) <= 254 && filter_var($email, FILTER_VALIDATE_EMAIL) !== false ? $email : null;
    }

    private static function uuid(): string
    {
        $bytes = random_bytes(16);
        $bytes[6] = chr((ord($bytes[6]) & 0x0f) | 0x40);
        $bytes[8] = chr((ord($bytes[8]) & 0x3f) | 0x80);
        $hex = bin2hex($bytes);
        return substr($hex, 0, 8) . '-' . substr($hex, 8, 4) . '-' . substr($hex, 12, 4) . '-' . substr($hex, 16, 4) . '-' . substr($hex, 20);
    }

    private function rollback(): void
    {
        if ($this->db->inTransaction()) {
            $this->db->rollBack();
        }
    }
}
