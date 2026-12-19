<?php

declare(strict_types=1);

namespace DaftarKar\Auth;

use PDO;
use PDOException;
use RuntimeException;
use Throwable;

final class AuthService
{
    private const ACCESS_TTL_MINUTES = 15;
    private const REFRESH_TTL_DAYS = 30;
    private const RATE_WINDOW_MINUTES = 15;
    private const RATE_MAX_ATTEMPTS = 5;

    private readonly NetworkRateLimiter $networkLimiter;
    private readonly AuditLogger $audit;

    public function __construct(private readonly PDO $db, ?string $clientIp = null)
    {
        $this->networkLimiter = new NetworkRateLimiter($db, $clientIp);
        $this->audit = new AuditLogger($db, $clientIp);
    }

    /** @param array<string, mixed> $input
     *  @return array<string, mixed>
     */
    public function register(array $input): array
    {
        $email = self::email($input['email'] ?? null);
        $password = $input['password'] ?? null;
        $device = self::deviceInput($input);
        if ($email === null || !is_string($password) || strlen($password) < 12 || strlen($password) > 72) {
            throw new RuntimeException('invalid_registration');
        }

        $this->db->beginTransaction();
        try {
            $this->assertRateAllowed('register', $email);
            $this->networkLimiter->consume('register_ip', 20);
            $userId = self::uuid();
            $workspaceId = self::uuid();
            $deviceId = self::uuid();
            $now = 'UTC_TIMESTAMP(6)';
            $user = $this->db->prepare(
                "INSERT INTO users (id, email, password_hash, status, created_at, updated_at)
                 VALUES (:id, :email, :password_hash, 'pending_email', {$now}, {$now})"
            );
            $user->execute([
                'id' => $userId,
                'email' => $email,
                'password_hash' => password_hash($password, PASSWORD_DEFAULT),
            ]);
            $workspace = $this->db->prepare(
                "INSERT INTO workspaces (id, owner_user_id, name, status, created_at, updated_at)
                 VALUES (:id, :owner, 'دفترکار', 'active', {$now}, {$now})"
            );
            $workspace->execute(['id' => $workspaceId, 'owner' => $userId]);
            $membership = $this->db->prepare(
                "INSERT INTO workspace_members (id, workspace_id, user_id, role, status, created_at, updated_at)
                 VALUES (:id, :workspace, :user, 'owner', 'active', {$now}, {$now})"
            );
            $membership->execute(['id' => self::uuid(), 'workspace' => $workspaceId, 'user' => $userId]);
            $deviceId = $this->enrollDevice($userId, $device);
            $this->clearRateLimit('register', $email);
            $this->audit->record($userId, 'auth.register', 'pending_verification');
            $this->db->commit();
            return ['user' => ['id' => $userId, 'email' => $email], 'workspace' => ['id' => $workspaceId, 'name' => 'دفترکار'], 'verification_required' => true];
        } catch (PDOException $error) {
            $this->rollback();
            if ((string) $error->getCode() === '23000') {
                $this->db->beginTransaction();
                try {
                    $this->assertRateAllowed('register', $email);
                    $this->networkLimiter->assertAllowed('register_ip');
                    $this->recordRateFailure('register', $email);
                    $this->networkLimiter->recordFailure('register_ip', 20);
                    $this->audit->record(null, 'auth.register', 'rejected', ['reason' => 'duplicate_email']);
                    $this->db->commit();
                } catch (Throwable $rateError) {
                    $this->rollback();
                    throw $rateError;
                }
                throw new RuntimeException('registration_unavailable');
            }
            throw $error;
        } catch (Throwable $error) {
            $this->rollback();
            throw $error;
        }
    }

    /** @param array<string, mixed> $input
     *  @return array<string, mixed>
     */
    public function login(array $input): array
    {
        $email = self::email($input['email'] ?? null);
        $password = $input['password'] ?? null;
        $device = self::deviceInput($input);
        if ($email === null || !is_string($password) || strlen($password) > 1024) {
            throw new RuntimeException('invalid_credentials');
        }

        $this->db->beginTransaction();
        try {
            $this->assertRateAllowed('login', $email);
            $this->networkLimiter->assertAllowed('login_ip');
            $query = $this->db->prepare(
                "SELECT id, email, password_hash, status, email_verified_at FROM users WHERE email = :email LIMIT 1 FOR UPDATE"
            );
            $query->execute(['email' => $email]);
            $user = $query->fetch();
            $dummyHash = '$2y$12$4Umg0rCJwMswRw/l.SwHvuQV01coP0eWmGzd61QH2RvAOMANUBGC.';
            $hash = is_array($user) ? (string) $user['password_hash'] : $dummyHash;
            $valid = password_verify($password, $hash);
            if (!is_array($user) || !$valid || $user['status'] !== 'active' || $user['email_verified_at'] === null) {
                $this->recordRateFailure('login', $email);
                $this->networkLimiter->recordFailure('login_ip', 20);
                $this->audit->record(is_array($user) ? (string) $user['id'] : null, 'auth.login', 'rejected', ['reason' => 'invalid_credentials']);
                $this->db->commit();
                throw new RuntimeException('invalid_credentials');
            }

            if (password_needs_rehash($hash, PASSWORD_DEFAULT)) {
                $update = $this->db->prepare('UPDATE users SET password_hash = :hash, updated_at = UTC_TIMESTAMP(6) WHERE id = :id');
                $update->execute(['hash' => password_hash($password, PASSWORD_DEFAULT), 'id' => $user['id']]);
            }
            $deviceId = $this->enrollDevice((string) $user['id'], $device);
            $this->clearRateLimit('login', $email);
            $this->audit->record((string) $user['id'], 'auth.login', 'success');
            $tokens = $this->createSession((string) $user['id'], $deviceId);
            $this->db->commit();
            return ['user' => ['id' => (string) $user['id'], 'email' => (string) $user['email']], 'workspace' => $this->defaultWorkspace((string) $user['id']), 'device_id' => $deviceId] + $tokens;
        } catch (Throwable $error) {
            $this->rollback();
            throw $error;
        }
    }

    /** @return array<string, mixed> */
    public function refresh(string $refreshToken): array
    {
        if (!preg_match('/^[a-f0-9]{64}$/D', $refreshToken)) {
            throw new RuntimeException('invalid_refresh_token');
        }
        $hash = hash('sha256', $refreshToken);
        $this->db->beginTransaction();
        try {
            $query = $this->db->prepare(
                'SELECT t.id AS token_id, t.session_id, t.expires_at, t.consumed_at, s.refresh_token_hash, (t.expires_at > UTC_TIMESTAMP(6)) AS token_valid,
                        (s.expires_at > UTC_TIMESTAMP(6)) AS session_valid,
                        s.user_id, s.device_id, s.revoked_at AS session_revoked, s.expires_at AS session_expires,
                        u.status AS user_status, u.email AS user_email, u.email_verified_at AS email_verified_at, d.revoked_at AS device_revoked
                 FROM auth_refresh_tokens t
                 INNER JOIN auth_sessions s ON s.id = t.session_id
                 INNER JOIN users u ON u.id = s.user_id
                 INNER JOIN devices d ON d.id = s.device_id AND d.user_id = s.user_id
                 WHERE t.token_hash = :hash LIMIT 1 FOR UPDATE'
            );
            $query->execute(['hash' => $hash]);
            $row = $query->fetch();
            if (!is_array($row)) {
                $this->db->rollBack();
                throw new RuntimeException('invalid_refresh_token');
            }
            if ($row['consumed_at'] !== null) {
                $this->revokeSession((string) $row['session_id']);
                $this->audit->record((string) $row['user_id'], 'auth.refresh_replay', 'rejected');
                $this->db->commit();
                throw new RuntimeException('refresh_token_reuse_detected');
            }
            if ($row['session_revoked'] !== null || $row['device_revoked'] !== null
                || !hash_equals((string) $row['refresh_token_hash'], $hash)
                || $row['user_status'] !== 'active' || $row['email_verified_at'] === null
                || (int) $row['token_valid'] !== 1
                || (int) $row['session_valid'] !== 1) {
                $this->db->rollBack();
                throw new RuntimeException('invalid_refresh_token');
            }

            $newRefresh = bin2hex(random_bytes(32));
            $newTokenId = self::uuid();
            $insert = $this->db->prepare(
                'INSERT INTO auth_refresh_tokens (id, session_id, token_hash, expires_at, created_at)
                 VALUES (:id, :session, :hash, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL ' . self::REFRESH_TTL_DAYS . ' DAY), UTC_TIMESTAMP(6))'
            );
            $insert->execute(['id' => $newTokenId, 'session' => $row['session_id'], 'hash' => hash('sha256', $newRefresh)]);
            $consume = $this->db->prepare(
                'UPDATE auth_refresh_tokens SET consumed_at = UTC_TIMESTAMP(6), replaced_by_token_id = :replacement
                 WHERE id = :id AND consumed_at IS NULL'
            );
            $consume->execute(['replacement' => $newTokenId, 'id' => $row['token_id']]);
            if ($consume->rowCount() !== 1) {
                throw new RuntimeException('refresh_token_reuse_detected');
            }
            $revokeAccess = $this->db->prepare('UPDATE auth_access_tokens SET revoked_at = UTC_TIMESTAMP(6) WHERE session_id = :session AND revoked_at IS NULL');
            $revokeAccess->execute(['session' => $row['session_id']]);
            $access = $this->newAccessToken((string) $row['user_id'], (string) $row['device_id'], (string) $row['session_id']);
            $session = $this->db->prepare(
                'UPDATE auth_sessions SET refresh_token_hash = :hash, expires_at = DATE_ADD(UTC_TIMESTAMP(6), INTERVAL ' . self::REFRESH_TTL_DAYS . ' DAY), updated_at = UTC_TIMESTAMP(6)
                 WHERE id = :id AND revoked_at IS NULL'
            );
            $session->execute(['hash' => hash('sha256', $newRefresh), 'id' => $row['session_id']]);
            $this->audit->record((string) $row['user_id'], 'auth.refresh', 'success');
            $this->db->commit();
            return ['user' => ['id' => (string) $row['user_id'], 'email' => (string) $row['user_email']], 'workspace' => $this->defaultWorkspace((string) $row['user_id']), 'device_id' => (string) $row['device_id']] + $access + ['refresh_token' => $newRefresh, 'token_type' => 'Bearer', 'expires_in' => self::ACCESS_TTL_MINUTES * 60];
        } catch (Throwable $error) {
            $this->rollback();
            throw $error;
        }
    }

    /** @return array<string, mixed> */
    public function listDevices(Principal $principal): array
    {
        $query = $this->db->prepare(
            'SELECT id, platform, app_version, label, last_seen_at, created_at, revoked_at,
                    (id = :current_device) AS is_current
             FROM devices WHERE user_id = :user_id
             ORDER BY (revoked_at IS NULL) DESC, last_seen_at DESC, created_at DESC'
        );
        $query->execute(['current_device' => $principal->deviceId, 'user_id' => $principal->userId]);
        $devices = [];
        foreach ($query->fetchAll() as $row) {
            $devices[] = [
                'id' => (string) $row['id'],
                'platform' => (string) $row['platform'],
                'app_version' => $row['app_version'] === null ? null : (string) $row['app_version'],
                'label' => $row['label'] === null ? null : (string) $row['label'],
                'last_seen_at' => $row['last_seen_at'] === null ? null : (string) $row['last_seen_at'],
                'created_at' => (string) $row['created_at'],
                'revoked' => $row['revoked_at'] !== null,
                'current' => (int) $row['is_current'] === 1,
            ];
        }
        return ['devices' => $devices];
    }

    /** @return array{workspaces: list<array{id: string, name: string, role: string}>} */
    public function listWorkspaces(Principal $principal): array
    {
        $query = $this->db->prepare(
            'SELECT w.id, w.name, m.role
             FROM workspace_members m
             INNER JOIN workspaces w ON w.id = m.workspace_id
             WHERE m.user_id = :user_id AND m.status = \'active\' AND w.status = \'active\'
             ORDER BY w.created_at ASC, w.id ASC'
        );
        $query->execute(['user_id' => $principal->userId]);
        $workspaces = [];
        foreach ($query->fetchAll() as $row) {
            $workspaces[] = [
                'id' => (string) $row['id'],
                'name' => (string) $row['name'],
                'role' => (string) $row['role'],
            ];
        }
        return ['workspaces' => $workspaces];
    }

    public function logout(Principal $principal): void
    {
        $this->db->beginTransaction();
        try {
            $this->revokeSession($principal->sessionId);
            $this->audit->record($principal->userId, 'auth.logout', 'success');
            $this->db->commit();
        } catch (Throwable $error) {
            $this->rollback();
            throw $error;
        }
    }

    public function revokeDevice(Principal $principal, string $deviceId): void
    {
        if (!self::isUuid($deviceId)) {
            throw new RuntimeException('invalid_device');
        }
        $this->db->beginTransaction();
        try {
            $device = $this->db->prepare('UPDATE devices SET revoked_at = UTC_TIMESTAMP(6), updated_at = UTC_TIMESTAMP(6) WHERE id = :id AND user_id = :user');
            $device->execute(['id' => strtolower($deviceId), 'user' => $principal->userId]);
            if ($device->rowCount() !== 1) {
                throw new RuntimeException('device_not_found');
            }
            $sessions = $this->db->prepare('UPDATE auth_sessions SET revoked_at = UTC_TIMESTAMP(6), updated_at = UTC_TIMESTAMP(6) WHERE device_id = :device AND revoked_at IS NULL');
            $sessions->execute(['device' => strtolower($deviceId)]);
            $tokens = $this->db->prepare('UPDATE auth_access_tokens SET revoked_at = UTC_TIMESTAMP(6) WHERE device_id = :device AND revoked_at IS NULL');
            $tokens->execute(['device' => strtolower($deviceId)]);
            $this->audit->record($principal->userId, 'auth.device_revoked', 'success');
            $this->db->commit();
        } catch (Throwable $error) {
            $this->rollback();
            throw $error;
        }
    }

    /** @param array<string, string|null> $device */
    private function enrollDevice(string $userId, array $device): string
    {
        $query = $this->db->prepare('SELECT id, revoked_at FROM devices WHERE user_id = :user AND device_key = :key LIMIT 1 FOR UPDATE');
        $query->execute(['user' => $userId, 'key' => $device['device_key']]);
        $existing = $query->fetch();
        if (is_array($existing)) {
            if ($existing['revoked_at'] !== null) {
                throw new RuntimeException('device_revoked');
            }
            $update = $this->db->prepare(
                'UPDATE devices SET platform = :platform, app_version = :version, label = :label,
                 last_seen_at = UTC_TIMESTAMP(6), updated_at = UTC_TIMESTAMP(6) WHERE id = :id'
            );
            $update->execute(['platform' => $device['platform'], 'version' => $device['app_version'], 'label' => $device['label'], 'id' => $existing['id']]);
            return (string) $existing['id'];
        }
        $id = self::uuid();
        $insert = $this->db->prepare(
            'INSERT INTO devices (id, user_id, device_key, platform, app_version, label, last_seen_at, created_at, updated_at)
             VALUES (:id, :user, :key, :platform, :version, :label, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))'
        );
        $insert->execute(['id' => $id, 'user' => $userId, 'key' => $device['device_key'], 'platform' => $device['platform'], 'version' => $device['app_version'], 'label' => $device['label']]);
        return $id;
    }

    /** @return array<string, mixed> */
    private function createSession(string $userId, string $deviceId): array
    {
        $sessionId = self::uuid();
        $refresh = bin2hex(random_bytes(32));
        $refreshHash = hash('sha256', $refresh);
        $insert = $this->db->prepare(
            'INSERT INTO auth_sessions (id, user_id, device_id, refresh_token_hash, expires_at, created_at, updated_at)
             VALUES (:id, :user, :device, :hash, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL ' . self::REFRESH_TTL_DAYS . ' DAY), UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))'
        );
        $insert->execute(['id' => $sessionId, 'user' => $userId, 'device' => $deviceId, 'hash' => $refreshHash]);
        $refreshId = self::uuid();
        $history = $this->db->prepare(
            'INSERT INTO auth_refresh_tokens (id, session_id, token_hash, expires_at, created_at)
             VALUES (:id, :session, :hash, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL ' . self::REFRESH_TTL_DAYS . ' DAY), UTC_TIMESTAMP(6))'
        );
        $history->execute(['id' => $refreshId, 'session' => $sessionId, 'hash' => $refreshHash]);
        $access = $this->newAccessToken($userId, $deviceId, $sessionId);
        return $access + ['refresh_token' => $refresh, 'token_type' => 'Bearer', 'expires_in' => self::ACCESS_TTL_MINUTES * 60];
    }

    /** @return array<string, mixed> */
    private function newAccessToken(string $userId, string $deviceId, string $sessionId): array
    {
        $token = bin2hex(random_bytes(32));
        $insert = $this->db->prepare(
            'INSERT INTO auth_access_tokens (id, session_id, user_id, device_id, token_hash, expires_at, created_at)
             VALUES (:id, :session, :user, :device, :hash, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL ' . self::ACCESS_TTL_MINUTES . ' MINUTE), UTC_TIMESTAMP(6))'
        );
        $insert->execute(['id' => self::uuid(), 'session' => $sessionId, 'user' => $userId, 'device' => $deviceId, 'hash' => hash('sha256', $token)]);
        return ['access_token' => $token];
    }

    private function revokeSession(string $sessionId): void
    {
        $ownsTransaction = !$this->db->inTransaction();
        if ($ownsTransaction) {
            $this->db->beginTransaction();
        }
        try {
            $session = $this->db->prepare('UPDATE auth_sessions SET revoked_at = UTC_TIMESTAMP(6), updated_at = UTC_TIMESTAMP(6) WHERE id = :id AND revoked_at IS NULL');
            $session->execute(['id' => $sessionId]);
            $tokens = $this->db->prepare('UPDATE auth_access_tokens SET revoked_at = UTC_TIMESTAMP(6) WHERE session_id = :id AND revoked_at IS NULL');
            $tokens->execute(['id' => $sessionId]);
            if ($ownsTransaction) {
                $this->db->commit();
            }
        } catch (Throwable $error) {
            if ($ownsTransaction) {
                $this->rollback();
            }
            throw $error;
        }
    }

    private function assertRateAllowed(string $scope, string $email): void
    {
        $hash = $this->rateSubjectHash($scope, $email);
        $insert = $this->db->prepare(
            'INSERT IGNORE INTO auth_rate_limits (scope, subject_hash, window_started_at, attempts, updated_at)
             VALUES (:scope, :hash, UTC_TIMESTAMP(6), 0, UTC_TIMESTAMP(6))'
        );
        $insert->execute(['scope' => $scope, 'hash' => $hash]);
        $query = $this->db->prepare(
            'SELECT attempts, (blocked_until IS NOT NULL AND blocked_until > UTC_TIMESTAMP(6)) AS is_blocked,
                    (window_started_at <= DATE_SUB(UTC_TIMESTAMP(6), INTERVAL ' . self::RATE_WINDOW_MINUTES . ' MINUTE)) AS window_expired
             FROM auth_rate_limits WHERE scope = :scope AND subject_hash = :hash FOR UPDATE'
        );
        $query->execute(['scope' => $scope, 'hash' => $hash]);
        $row = $query->fetch();
        if (is_array($row) && (int) $row['is_blocked'] === 1) {
            throw new RuntimeException('rate_limited');
        }
        if (is_array($row) && (int) $row['window_expired'] === 1) {
            $reset = $this->db->prepare('UPDATE auth_rate_limits SET window_started_at = UTC_TIMESTAMP(6), attempts = 0, blocked_until = NULL, updated_at = UTC_TIMESTAMP(6) WHERE scope = :scope AND subject_hash = :hash');
            $reset->execute(['scope' => $scope, 'hash' => $hash]);
        }
    }

    private function recordRateFailure(string $scope, string $email, int $maxAttempts = self::RATE_MAX_ATTEMPTS): void
    {
        $hash = $this->rateSubjectHash($scope, $email);
        $insert = $this->db->prepare(
            'INSERT IGNORE INTO auth_rate_limits (scope, subject_hash, window_started_at, attempts, updated_at)
             VALUES (:scope, :hash, UTC_TIMESTAMP(6), 0, UTC_TIMESTAMP(6))'
        );
        $insert->execute(['scope' => $scope, 'hash' => $hash]);
        $update = $this->db->prepare(
            'UPDATE auth_rate_limits SET blocked_until = IF(attempts >= ' . ($maxAttempts - 1) . ', DATE_ADD(UTC_TIMESTAMP(6), INTERVAL ' . self::RATE_WINDOW_MINUTES . ' MINUTE), blocked_until),
             attempts = attempts + 1,
             updated_at = UTC_TIMESTAMP(6) WHERE scope = :scope AND subject_hash = :hash'
        );
        $update->execute(['scope' => $scope, 'hash' => $hash]);
    }

    private function clearRateLimit(string $scope, string $email): void
    {
        $query = $this->db->prepare('DELETE FROM auth_rate_limits WHERE scope = :scope AND subject_hash = :hash');
        $query->execute(['scope' => $scope, 'hash' => $this->rateSubjectHash($scope, $email)]);
    }

    /** @return array<string, string|null> */
    private static function deviceInput(array $input): array
    {
        $key = $input['device_key'] ?? null;
        $platform = $input['platform'] ?? null;
        $version = $input['app_version'] ?? null;
        $label = $input['device_label'] ?? null;
        $allowed = ['web', 'android', 'ios', 'windows', 'linux', 'macos'];
        if (!self::isUuid($key) || !is_string($platform) || !in_array($platform, $allowed, true)
            || ($version !== null && (!is_string($version) || strlen($version) > 32))
            || ($label !== null && (!is_string($label) || strlen($label) > 120))) {
            throw new RuntimeException('invalid_device');
        }
        return ['device_key' => strtolower((string) $key), 'platform' => $platform, 'app_version' => $version, 'label' => $label];
    }

    private static function email(mixed $value): ?string
    {
        if (!is_string($value) || strlen($value) > 254) {
            return null;
        }
        $email = strtolower(trim($value));
        return filter_var($email, FILTER_VALIDATE_EMAIL) !== false ? $email : null;
    }

    private static function isUuid(mixed $value): bool
    {
        return is_string($value) && preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iD', $value) === 1;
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

    /** @return array<string, string> */
    private function defaultWorkspace(string $userId): array
    {
        $query = $this->db->prepare(
            "SELECT w.id, w.name FROM workspaces w
             INNER JOIN workspace_members m ON m.workspace_id = w.id
             WHERE m.user_id = :user AND m.status = 'active' AND w.status = 'active'
             ORDER BY CASE WHEN m.role = 'owner' THEN 0 ELSE 1 END, w.created_at ASC LIMIT 1"
        );
        $query->execute(['user' => $userId]);
        $row = $query->fetch();
        return is_array($row) ? ['id' => (string) $row['id'], 'name' => (string) $row['name']] : ['id' => '', 'name' => ''];
    }

    private function rateSubjectHash(string $scope, string $subject): string
    {
        $secret = getenv('AUTH_RATE_LIMIT_SECRET');
        if (!is_string($secret) || strlen($secret) < 32) {
            throw new RuntimeException('auth_configuration_error');
        }
        return hash_hmac('sha256', $scope . ':' . $subject, $secret);
    }

    private function rollback(): void
    {
        if ($this->db->inTransaction()) {
            $this->db->rollBack();
        }
    }
}
