<?php

declare(strict_types=1);

namespace DaftarKar\\Auth;

use Closure;
use PDO;
use RuntimeException;
use Throwable;

final class AccountSecurityService
{
    private const VERIFY_TTL_HOURS = 24;
    private const RESET_TTL_MINUTES = 30;

    /** @param null|Closure(string,string,string):void $mailer */
    public function __construct(private readonly PDO $db, private readonly ?Closure $mailer = null)
    {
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
        $url = $this->actionUrl($token, 'verify-email');
        $this->send($email, 'تأیید نشانی ایمیل دفترکار', "برای تأیید ایمیل حساب دفترکار، پیوند زیر را باز کنید:\n\n{$url}\n\nاین پیوند تا ۲۴ ساعت معتبر و فقط یک‌بار قابل استفاده است. اگر این درخواست را شما انجام نداده‌اید، این پیام را نادیده بگیرید.");
    }

    public function verifyEmail(string $token): void
    {
        $hash = self::tokenHash($token);
        $this->db->beginTransaction();
        try {
            $query = $this->db->prepare(
                "SELECT t.id, t.user_id, t.expires_at, t.consumed_at
                 FROM account_action_tokens t
                 WHERE t.purpose = 'email_verification' AND t.token_hash = :hash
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
            $user = $this->db->prepare("UPDATE users SET email_verified_at = UTC_TIMESTAMP(6), status = 'active', updated_at = UTC_TIMESTAMP(6) WHERE id = :id AND status = 'pending_email'");
            $user->execute(['id' => $row['user_id']]);
            if ($user->rowCount() !== 1) {
                throw new RuntimeException('invalid_or_expired_token');
            }
            $this->db->commit();
        } catch (Throwable $error) {
            $this->rollback();
            throw $error;
        }
    }

    public function requestPasswordReset(string $email): void
    {
        $normalized = self::email($email);
        if ($normalized === null) {
            return;
        }
        $query = $this->db->prepare("SELECT id FROM users WHERE email = :email AND status = 'active' AND email_verified_at IS NOT NULL LIMIT 1");
        $query->execute(['email' => $normalized]);
        $userId = $query->fetchColumn();
        if (!is_string($userId)) {
            return;
        }
        $token = $this->issueToken($userId, 'password_reset', self::RESET_TTL_MINUTES . ' MINUTE');
        $url = $this->actionUrl($token, 'reset-password');
        $this->send($normalized, 'بازیابی گذرواژه دفترکار', "برای تعیین گذرواژه جدید دفترکار، پیوند زیر را باز کنید:\n\n{$url}\n\nاین پیوند تا ۳۰ دقیقه معتبر و فقط یک‌بار قابل استفاده است. اگر این درخواست را شما انجام نداده‌اید، این پیام را نادیده بگیرید.");
    }

    public function resetPassword(string $token, string $password): void
    {
        if (strlen($password) < 12 || strlen($password) > 72) {
            throw new RuntimeException('invalid_password');
        }
        $hash = self::tokenHash($token);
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
            $this->db->commit();
        } catch (Throwable $error) {
            $this->rollback();
            throw $error;
        }
    }

    private function issueToken(string $userId, string $purpose, string $ttl): string
    {
        $token = bin2hex(random_bytes(32));
        $this->db->beginTransaction();
        try {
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

    private function actionUrl(string $token, string $path): string
    {
        $base = getenv('APP_PUBLIC_URL');
        if (!is_string($base) || !str_starts_with($base, 'https://') || filter_var($base, FILTER_VALIDATE_URL) === false) {
            throw new RuntimeException('mail_configuration_error');
        }
        return rtrim($base, '/') . '/api/v1/auth/' . $path . '?token=' . rawurlencode($token);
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
