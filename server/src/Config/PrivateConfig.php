<?php

declare(strict_types=1);

namespace DaftarKar\Config;

use RuntimeException;

final class PrivateConfig
{
    private const ALLOWED_KEYS = [
        'DB_DSN',
        'DB_HOST',
        'DB_NAME',
        'DB_PORT',
        'DB_USER',
        'DB_PASSWORD',
        'AUTH_RATE_LIMIT_SECRET',
        'APP_WEB_ORIGIN',
        'MAIL_FROM',
        'MAIL_FROM_NAME',
        'SMTP_HOST',
        'SMTP_PORT',
        'SMTP_ENCRYPTION',
        'SMTP_USERNAME',
        'SMTP_PASSWORD',
        'ACCOUNT_DELETION_GRACE_DAYS',
    ];

    public static function load(string $configFile, string $publicDirectory): void
    {
        if (!is_file($configFile)) {
            return;
        }

        $configPath = realpath($configFile);
        $publicPath = realpath($publicDirectory);
        if ($configPath === false || $publicPath === false) {
            throw new RuntimeException('Private application configuration path is invalid.');
        }

        $publicPrefix = rtrim($publicPath, DIRECTORY_SEPARATOR) . DIRECTORY_SEPARATOR;
        if ($configPath === $publicPath || str_starts_with($configPath, $publicPrefix)) {
            throw new RuntimeException('Private application configuration must be outside the public directory.');
        }

        $values = require $configPath;
        if (!is_array($values)) {
            throw new RuntimeException('Private application configuration must return an array.');
        }

        foreach ($values as $key => $value) {
            if (!is_string($key) || !in_array($key, self::ALLOWED_KEYS, true)
                || !is_string($value) || str_contains($value, "\0")) {
                throw new RuntimeException('Private application configuration contains an invalid setting.');
            }

            $existing = getenv($key);
            if ($existing === false || $existing === '') {
                putenv($key . '=' . $value);
                $_ENV[$key] = $value;
                $_SERVER[$key] = $value;
            }
        }
    }
}
