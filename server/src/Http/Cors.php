<?php

declare(strict_types=1);

namespace DaftarKar\\Http;

final class Cors
{
    public static function apply(): void
    {
        $origin = $_SERVER['HTTP_ORIGIN'] ?? null;
        $method = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));

        if ($origin !== null) {
            $allowed = self::configuredOrigin();
            if (!is_string($origin) || $allowed === null || !hash_equals($allowed, $origin)) {
                Response::json(403, ['error' => 'origin_rejected'])->send();
            }

            header('Access-Control-Allow-Origin: ' . $allowed);
            header('Access-Control-Allow-Credentials: true');
            header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
            header('Access-Control-Allow-Headers: Authorization, Content-Type, X-CSRF-Token, X-Snapshot-Token');
            header('Access-Control-Max-Age: 600');
            header('Vary: Origin');
        }

        if ($method === 'OPTIONS') {
            if (!is_string($origin) || $origin === '') {
                Response::json(403, ['error' => 'origin_rejected'])->send();
            }
            http_response_code(204);
            exit;
        }
    }

    private static function configuredOrigin(): ?string
    {
        $configured = getenv('APP_WEB_ORIGIN');
        if (!is_string($configured) || $configured === '') {
            return null;
        }
        $parts = parse_url($configured);
        if (!is_array($parts) || strtolower((string) ($parts['scheme'] ?? '')) !== 'https'
            || !isset($parts['host']) || isset($parts['user']) || isset($parts['pass'])
            || isset($parts['query']) || isset($parts['fragment'])
            || (isset($parts['path']) && $parts['path'] !== '' && $parts['path'] !== '/')) {
            return null;
        }
        return 'https://' . strtolower((string) $parts['host'])
            . (isset($parts['port']) && (int) $parts['port'] !== 443 ? ':' . (int) $parts['port'] : '');
    }
}
