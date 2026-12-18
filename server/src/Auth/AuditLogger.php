<?php

declare(strict_types=1);

namespace DaftarKar\Auth;

use PDO;
use RuntimeException;

final class AuditLogger
{
    private readonly ?string $clientIp;

    public function __construct(private readonly PDO $db, ?string $clientIp)
    {
        $packed = is_string($clientIp) && filter_var($clientIp, FILTER_VALIDATE_IP) !== false
            ? inet_pton($clientIp) : false;
        $normalized = $packed === false ? false : inet_ntop($packed);
        $this->clientIp = is_string($normalized) ? strtolower($normalized) : null;
    }

    /** @param array<string, scalar|null> $details */
    public function record(?string $userId, string $event, string $outcome, array $details = []): void
    {
        if (!preg_match('/^[a-z][a-z0-9_.]{2,47}$/D', $event)
            || !preg_match('/^[a-z][a-z0-9_]{1,23}$/D', $outcome)) {
            throw new RuntimeException('invalid_audit_event');
        }
        $secret = getenv('AUTH_RATE_LIMIT_SECRET');
        if (!is_string($secret) || strlen($secret) < 32) {
            throw new RuntimeException('auth_configuration_error');
        }
        $ipHash = $this->clientIp === null ? null : hash_hmac('sha256', 'audit-ip:' . $this->clientIp, $secret);
        $json = json_encode($details, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
        $insert = $this->db->prepare(
            'INSERT INTO auth_audit_events (id, user_id, event_type, outcome, ip_hash, details_json, created_at)
             VALUES (:id, :user, :event, :outcome, :ip_hash, :details, UTC_TIMESTAMP(6))'
        );
        $insert->execute([
            'id' => self::uuid(),
            'user' => $userId,
            'event' => $event,
            'outcome' => $outcome,
            'ip_hash' => $ipHash,
            'details' => $json,
        ]);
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
}
