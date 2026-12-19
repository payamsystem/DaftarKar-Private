<?php

declare(strict_types=1);

namespace DaftarKar\Account;

use Closure;
use DaftarKar\Auth\AuditLogger;
use DaftarKar\Auth\NetworkRateLimiter;
use DaftarKar\Auth\Principal;
use PDO;
use RuntimeException;
use Throwable;

final class AccountDeletionService
{
    private const CONFIRM_TTL_HOURS = 24;
    private readonly AuditLogger $audit;
    private readonly NetworkRateLimiter $networkLimiter;

    /** @param null|Closure(string,string,string):void $mailer */
    public function __construct(
        private readonly PDO $db,
        private readonly ?Closure $mailer = null,
        ?string $clientIp = null,
    ) {
        $this->audit = new AuditLogger($db, $clientIp);
        $this->networkLimiter = new NetworkRateLimiter($db, $clientIp);
    }

    public function requestDeletion(Principal $principal, string $password): void
    {
        $graceDays = self::gracePeriodDays();
        $this->networkLimiter->consume('delete_request_ip', 5);
        if (strlen($password) < 12 || strlen($password) > 1024) {
            throw new RuntimeException('invalid_credentials');
        }

        $this->db->beginTransaction();
        try {
            $userQuery = $this->db->prepare(
                "SELECT email, password_hash FROM users
                 WHERE id = :user_id AND status = 'active' AND email_verified_at IS NOT NULL
                 LIMIT 1 FOR UPDATE"
            );
            $userQuery->execute(['user_id' => $principal->userId]);
            $user = $userQuery->fetch();
            if (!is_array($user) || !password_verify($password, (string) $user['password_hash'])) {
                throw new RuntimeException('invalid_credentials');
            }

            $ownership = $this->db->prepare(
                "SELECT COUNT(*)
                 FROM workspaces w
                 INNER JOIN workspace_members m ON m.workspace_id = w.id
                 WHERE w.owner_user_id = :owner_id
                   AND w.status = 'active'
                   AND m.user_id <> :member_user
                   AND m.status = 'active'"
            );
            $ownership->execute(['owner_id' => $principal->userId, 'member_user' => $principal->userId]);
            if ((int) $ownership->fetchColumn() > 0) {
                throw new RuntimeException('workspace_ownership_transfer_required');
            }

            $this->db->prepare(
                "UPDATE account_deletion_requests
                 SET status = 'expired', active_slot = NULL, updated_at = UTC_TIMESTAMP(6)
                 WHERE user_id = :user_id AND status = 'confirmation_pending'
                   AND requested_at <= DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 24 HOUR)"
            )->execute(['user_id' => $principal->userId]);
            $this->db->prepare(
                "UPDATE account_action_tokens
                 SET consumed_at = UTC_TIMESTAMP(6)
                 WHERE user_id = :user_id AND purpose = 'account_delete_confirm'
                   AND consumed_at IS NULL AND expires_at <= UTC_TIMESTAMP(6)"
            )->execute(['user_id' => $principal->userId]);

            $pending = $this->db->prepare(
                "SELECT id FROM account_deletion_requests
                 WHERE user_id = :user_id AND active_slot = 1
                 LIMIT 1"
            );
            $pending->execute(['user_id' => $principal->userId]);
            if ($pending->fetchColumn() !== false) {
                throw new RuntimeException('deletion_already_pending');
            }

            $token = bin2hex(random_bytes(32));
            $requestId = self::uuid();
            $this->db->prepare(
                "INSERT INTO account_deletion_requests
                 (id, user_id, status, grace_period_days, active_slot, requested_at, created_at, updated_at)
                 VALUES (:id, :user_id, 'confirmation_pending', {$graceDays}, 1, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))"
            )->execute(['id' => $requestId, 'user_id' => $principal->userId]);

            $this->db->prepare(
                "INSERT INTO account_action_tokens
                 (id, user_id, purpose, token_hash, expires_at, created_at)
                 VALUES (:id, :user_id, 'account_delete_confirm', :token_hash,
                         DATE_ADD(UTC_TIMESTAMP(6), INTERVAL " . self::CONFIRM_TTL_HOURS . " HOUR), UTC_TIMESTAMP(6))"
            )->execute([
                'id' => self::uuid(),
                'user_id' => $principal->userId,
                'token_hash' => hash('sha256', $token),
            ]);

            $this->send(
                (string) $user['email'],
                'DaftarKar account deletion confirmation',
                "درخواست حذف حساب دفترکار دریافت شد.\n\nبرای تأیید درخواست، این کد را در برنامه وارد کنید:\n{$token}\n\nکد تا ۲۴ ساعت و فقط یک‌بار معتبر است. پس از تأیید، مهلت حذف {$graceDays} روز خواهد بود و امکان لغو از طریق ایمیل جداگانه فراهم می‌شود. تا پیش از تأیید، حساب شما فعال می‌ماند. اگر این درخواست را شما انجام نداده‌اید، این پیام را نادیده بگیرید."
            );
            $this->audit->record($principal->userId, 'account.deletion_requested', 'confirmation_email_sent');
            $this->db->commit();
        } catch (Throwable $error) {
            $this->rollback();
            throw $error;
        }
    }

    public function confirmDeletion(string $token): void
    {
        $this->networkLimiter->consume('delete_confirm_ip', 10);
        $tokenHash = self::tokenHash($token);
        $this->db->beginTransaction();
        try {
            $query = $this->db->prepare(
                "SELECT t.id AS token_id, t.user_id, u.email, r.id AS request_id, r.grace_period_days
                 FROM account_action_tokens t
                 INNER JOIN users u ON u.id = t.user_id
                 INNER JOIN account_deletion_requests r ON r.user_id = t.user_id
                 WHERE t.purpose = 'account_delete_confirm'
                   AND t.token_hash = :token_hash
                   AND t.consumed_at IS NULL
                   AND t.expires_at > UTC_TIMESTAMP(6)
                   AND r.status = 'confirmation_pending'
                   AND r.active_slot = 1
                   AND u.status = 'active'
                 LIMIT 1 FOR UPDATE"
            );
            $query->execute(['token_hash' => $tokenHash]);
            $row = $query->fetch();
            if (!is_array($row)) {
                throw new RuntimeException('invalid_or_expired_token');
            }
            $graceDays = (int) $row['grace_period_days'];
            if ($graceDays < 1 || $graceDays > 3650) {
                throw new RuntimeException('deletion_policy_not_configured');
            }

            $ownedShared = $this->db->prepare(
                "SELECT w.id
                 FROM workspaces w
                 INNER JOIN workspace_members m ON m.workspace_id = w.id
                 WHERE w.owner_user_id = :owner_id
                   AND w.status = 'active'
                   AND m.user_id <> :member_user
                   AND m.status = 'active'
                 FOR UPDATE"
            );
            $ownedShared->execute(['owner_id' => $row['user_id'], 'member_user' => $row['user_id']]);
            if ($ownedShared->fetch() !== false) {
                throw new RuntimeException('workspace_ownership_transfer_required');
            }

            $consume = $this->db->prepare(
                "UPDATE account_action_tokens SET consumed_at = UTC_TIMESTAMP(6)
                 WHERE id = :id AND consumed_at IS NULL"
            );
            $consume->execute(['id' => $row['token_id']]);
            if ($consume->rowCount() !== 1) {
                throw new RuntimeException('invalid_or_expired_token');
            }

            $user = $this->db->prepare(
                "UPDATE users SET status = 'deletion_pending', updated_at = UTC_TIMESTAMP(6)
                 WHERE id = :user_id AND status = 'active'"
            );
            $user->execute(['user_id' => $row['user_id']]);
            if ($user->rowCount() !== 1) {
                throw new RuntimeException('invalid_or_expired_token');
            }

            $this->db->prepare(
                "UPDATE account_deletion_requests
                 SET status = 'deletion_pending',
                     confirmed_at = UTC_TIMESTAMP(6),
                     scheduled_purge_at = DATE_ADD(UTC_TIMESTAMP(6), INTERVAL {$graceDays} DAY),
                     updated_at = UTC_TIMESTAMP(6)
                 WHERE id = :id AND status = 'confirmation_pending'"
            )->execute(['id' => $row['request_id']]);

            $this->db->prepare(
                'UPDATE auth_sessions SET revoked_at = UTC_TIMESTAMP(6), updated_at = UTC_TIMESTAMP(6)
                 WHERE user_id = :user_id AND revoked_at IS NULL'
            )->execute(['user_id' => $row['user_id']]);
            $this->db->prepare(
                'UPDATE auth_access_tokens SET revoked_at = UTC_TIMESTAMP(6)
                 WHERE user_id = :user_id AND revoked_at IS NULL'
            )->execute(['user_id' => $row['user_id']]);
            $this->db->prepare(
                'UPDATE devices SET revoked_at = UTC_TIMESTAMP(6), updated_at = UTC_TIMESTAMP(6)
                 WHERE user_id = :user_id AND revoked_at IS NULL'
            )->execute(['user_id' => $row['user_id']]);
            $this->db->prepare(
                "UPDATE account_action_tokens SET consumed_at = UTC_TIMESTAMP(6)
                 WHERE user_id = :user_id AND consumed_at IS NULL"
            )->execute(['user_id' => $row['user_id']]);

            $cancelToken = bin2hex(random_bytes(32));
            $this->db->prepare(
                "INSERT INTO account_action_tokens
                 (id, user_id, purpose, token_hash, expires_at, created_at)
                 VALUES (:id, :user_id, 'account_delete_cancel', :token_hash,
                         DATE_ADD(UTC_TIMESTAMP(6), INTERVAL {$graceDays} DAY), UTC_TIMESTAMP(6))"
            )->execute([
                'id' => self::uuid(),
                'user_id' => $row['user_id'],
                'token_hash' => hash('sha256', $cancelToken),
            ]);

            $this->send(
                (string) $row['email'],
                'DaftarKar account deletion scheduled',
                "حذف حساب دفترکار تأیید شد و برای {$graceDays} روز آینده برنامه‌ریزی شده است.\n\nزمان‌بندی حذف در پایان مهلت انجام می‌شود. برای لغو درخواست، کد زیر را در برنامه وارد کنید:\n{$cancelToken}\n\nاین کد تا پایان مهلت و فقط یک‌بار معتبر است. با لغو، حساب دوباره فعال می‌شود؛ نشست‌های قبلی باطل می‌مانند و باید دوباره وارد شوید."
            );
            $this->audit->record((string) $row['user_id'], 'account.deletion_confirmed', 'pending');
            $this->db->commit();
        } catch (Throwable $error) {
            $this->rollback();
            throw $error;
        }
    }

    public function cancelDeletion(string $token): void
    {
        $this->networkLimiter->consume('delete_cancel_ip', 10);
        $tokenHash = self::tokenHash($token);
        $this->db->beginTransaction();
        try {
            $query = $this->db->prepare(
                "SELECT t.id AS token_id, t.user_id, r.id AS request_id
                 FROM account_action_tokens t
                 INNER JOIN users u ON u.id = t.user_id
                 INNER JOIN account_deletion_requests r ON r.user_id = t.user_id
                 WHERE t.purpose = 'account_delete_cancel'
                   AND t.token_hash = :token_hash
                   AND t.consumed_at IS NULL
                   AND t.expires_at > UTC_TIMESTAMP(6)
                   AND r.status = 'deletion_pending'
                   AND r.active_slot = 1
                   AND r.scheduled_purge_at > UTC_TIMESTAMP(6)
                   AND u.status = 'deletion_pending'
                 LIMIT 1 FOR UPDATE"
            );
            $query->execute(['token_hash' => $tokenHash]);
            $row = $query->fetch();
            if (!is_array($row)) {
                throw new RuntimeException('invalid_or_expired_token');
            }

            $consume = $this->db->prepare(
                "UPDATE account_action_tokens SET consumed_at = UTC_TIMESTAMP(6)
                 WHERE id = :id AND consumed_at IS NULL"
            );
            $consume->execute(['id' => $row['token_id']]);
            if ($consume->rowCount() !== 1) {
                throw new RuntimeException('invalid_or_expired_token');
            }

            $user = $this->db->prepare(
                "UPDATE users SET status = 'active', updated_at = UTC_TIMESTAMP(6)
                 WHERE id = :user_id AND status = 'deletion_pending'"
            );
            $user->execute(['user_id' => $row['user_id']]);
            if ($user->rowCount() !== 1) {
                throw new RuntimeException('invalid_or_expired_token');
            }

            $this->db->prepare(
                "UPDATE account_deletion_requests
                 SET status = 'cancelled', active_slot = NULL,
                     cancelled_at = UTC_TIMESTAMP(6), updated_at = UTC_TIMESTAMP(6)
                 WHERE id = :id AND status = 'deletion_pending'"
            )->execute(['id' => $row['request_id']]);
            $this->db->prepare(
                "UPDATE account_action_tokens SET consumed_at = UTC_TIMESTAMP(6)
                 WHERE user_id = :user_id AND purpose IN ('account_delete_confirm', 'account_delete_cancel')
                   AND consumed_at IS NULL"
            )->execute(['user_id' => $row['user_id']]);

            $this->audit->record((string) $row['user_id'], 'account.deletion_cancelled', 'success');
            $this->db->commit();
        } catch (Throwable $error) {
            $this->rollback();
            throw $error;
        }
    }

    private static function gracePeriodDays(): int
    {
        $value = getenv('ACCOUNT_DELETION_GRACE_DAYS');
        if (!is_string($value) || !preg_match('/^[1-9][0-9]{0,3}$/D', $value) || (int) $value > 3650) {
            throw new RuntimeException('deletion_policy_not_configured');
        }
        return (int) $value;
    }

    private function send(string $to, string $subject, string $body): void
    {
        if ($this->mailer !== null) {
            ($this->mailer)($to, $subject, $body);
            return;
        }
        \DaftarKar\Auth\AccountMailer::send($to, $subject, $body);
    }

    private static function tokenHash(string $token): string
    {
        if (!preg_match('/^[a-f0-9]{64}$/D', $token)) {
            throw new RuntimeException('invalid_or_expired_token');
        }
        return hash('sha256', $token);
    }

    private static function uuid(): string
    {
        $bytes = random_bytes(16);
        $bytes[6] = chr((ord($bytes[6]) & 0x0f) | 0x40);
        $bytes[8] = chr((ord($bytes[8]) & 0x3f) | 0x80);
        $hex = bin2hex($bytes);
        return substr($hex, 0, 8) . '-' . substr($hex, 8, 4) . '-' . substr($hex, 12, 4)
            . '-' . substr($hex, 16, 4) . '-' . substr($hex, 20);
    }

    private function rollback(): void
    {
        if ($this->db->inTransaction()) {
            $this->db->rollBack();
        }
    }
}
