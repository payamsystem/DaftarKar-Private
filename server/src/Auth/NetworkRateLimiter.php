<?php

declare(strict_types=1);

namespace DaftarKar\Auth;

use PDO;
use RuntimeException;
use Throwable;

final class NetworkRateLimiter
{
    private readonly ?string $clientIp;

    public function __construct(private readonly PDO $db, ?string $clientIp)
    {
        $this->clientIp = self::normalizeIp($clientIp);
    }

    public function assertAllowed(string $scope): void
    {
        if ($this->clientIp === null) {
            return;
        }
        $this->withTransaction(function () use ($scope): void {
            $hash = $this->subjectHash($scope);
            $insert = $this->db->prepare(
                'INSERT IGNORE INTO auth_rate_limits (scope, subject_hash, window_started_at, attempts, updated_at)
                 VALUES (:scope, :hash, UTC_TIMESTAMP(6), 0, UTC_TIMESTAMP(6))'
            );
            $insert->execute(['scope' => $scope, 'hash' => $hash]);
            $query = $this->db->prepare(
                'SELECT (blocked_until IS NOT NULL AND blocked_until > UTC_TIMESTAMP(6)) AS is_blocked,
                        (window_started_at <= DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 15 MINUTE)) AS window_expired
                 FROM auth_rate_limits WHERE scope = :scope AND subject_hash = :hash FOR UPDATE'
            );
            $query->execute(['scope' => $scope, 'hash' => $hash]);
            $row = $query->fetch();
            if (is_array($row) && (int) $row['is_blocked'] === 1) {
                throw new RuntimeException('rate_limited');
            }
            if (is_array($row) && (int) $row['window_expired'] === 1) {
                $reset = $this->db->prepare(
                    'UPDATE auth_rate_limits SET window_started_at = UTC_TIMESTAMP(6), attempts = 0,
                     blocked_until = NULL, updated_at = UTC_TIMESTAMP(6)
                     WHERE scope = :scope AND subject_hash = :hash'
                );
                $reset->execute(['scope' => $scope, 'hash' => $hash]);
            }
        });
    }

    public function recordFailure(string $scope, int $maxAttempts): void
    {
        if ($this->clientIp === null) {
            return;
        }
        $this->withTransaction(function () use ($scope, $maxAttempts): void {
            $hash = $this->subjectHash($scope);
            $insert = $this->db->prepare(
                'INSERT IGNORE INTO auth_rate_limits (scope, subject_hash, window_started_at, attempts, updated_at)
                 VALUES (:scope, :hash, UTC_TIMESTAMP(6), 0, UTC_TIMESTAMP(6))'
            );
            $insert->execute(['scope' => $scope, 'hash' => $hash]);
            $update = $this->db->prepare(
                'UPDATE auth_rate_limits SET
                   blocked_until = IF(attempts >= ' . ($maxAttempts - 1) . ',
                     DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 15 MINUTE), blocked_until),
                   attempts = attempts + 1, updated_at = UTC_TIMESTAMP(6)
                 WHERE scope = :scope AND subject_hash = :hash'
            );
            $update->execute(['scope' => $scope, 'hash' => $hash]);
        });
    }

    public function consume(string $scope, int $maxAttempts): void
    {
        if ($this->clientIp === null) {
            return;
        }
        $this->withTransaction(function () use ($scope, $maxAttempts): void {
            $this->assertAllowed($scope);
            $this->recordFailure($scope, $maxAttempts);
        });
    }

    private function subjectHash(string $scope): string
    {
        if (!preg_match('/^[a-z0-9_]{1,24}$/D', $scope)) {
            throw new RuntimeException('invalid_rate_limit_scope');
        }
        $secret = getenv('AUTH_RATE_LIMIT_SECRET');
        if (!is_string($secret) || strlen($secret) < 32) {
            throw new RuntimeException('auth_configuration_error');
        }
        return hash_hmac('sha256', $scope . ':' . $this->clientIp, $secret);
    }

    private function withTransaction(callable $callback): void
    {
        $ownsTransaction = !$this->db->inTransaction();
        if ($ownsTransaction) {
            $this->db->beginTransaction();
        }
        try {
            $callback();
            if ($ownsTransaction) {
                $this->db->commit();
            }
        } catch (Throwable $error) {
            if ($ownsTransaction && $this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $error;
        }
    }

    private static function normalizeIp(?string $ip): ?string
    {
        if (!is_string($ip) || filter_var($ip, FILTER_VALIDATE_IP) === false) {
            return null;
        }
        $packed = inet_pton($ip);
        if ($packed === false) {
            return null;
        }
        $normalized = inet_ntop($packed);
        return is_string($normalized) ? strtolower($normalized) : null;
    }
}
