<?php

declare(strict_types=1);

namespace DaftarKar\Auth;

use PDO;

final class Authenticator
{
    public function __construct(private readonly PDO $db)
    {
    }

    public function authenticate(?string $authorization): ?Principal
    {
        if (!is_string($authorization) || !preg_match('/^Bearer ([A-Za-z0-9._~-]{32,512})$/D', trim($authorization), $matches)) {
            return null;
        }

        $tokenHash = hash('sha256', $matches[1]);
        $query = $this->db->prepare(
            'SELECT a.user_id, a.device_id, a.session_id
             FROM auth_access_tokens a
             INNER JOIN auth_sessions s ON s.id = a.session_id
             INNER JOIN users u ON u.id = a.user_id
             INNER JOIN devices d ON d.id = a.device_id AND d.user_id = a.user_id
             WHERE a.token_hash = :token_hash
               AND a.revoked_at IS NULL
               AND a.expires_at > UTC_TIMESTAMP(6)
               AND s.user_id = a.user_id
               AND s.device_id = a.device_id
               AND s.revoked_at IS NULL
               AND s.expires_at > UTC_TIMESTAMP(6)
               AND d.revoked_at IS NULL
               AND u.status = \'active\'
               AND u.email_verified_at IS NOT NULL
             LIMIT 1'
        );
        $query->execute(['token_hash' => $tokenHash]);
        $row = $query->fetch();

        if (!is_array($row)) {
            return null;
        }

        return new Principal((string) $row['user_id'], (string) $row['device_id'], (string) $row['session_id'], $tokenHash);
    }
}
