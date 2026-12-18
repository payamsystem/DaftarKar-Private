<?php

declare(strict_types=1);

namespace DaftarKar\Database;

use PDO;
use RuntimeException;

final class Connection
{
    public static function connect(): PDO
    {
        $dsn = self::environment('DB_DSN');
        if ($dsn === '') {
            $host = self::environment('DB_HOST');
            $name = self::environment('DB_NAME');
            if ($host === '' || $name === '') {
                throw new RuntimeException('Database configuration is incomplete.');
            }

            $port = self::environment('DB_PORT') ?: '3306';
            $dsn = sprintf('mysql:host=%s;port=%s;dbname=%s;charset=utf8mb4', $host, $port, $name);
        }

        return new PDO(
            $dsn,
            self::environment('DB_USER'),
            self::environment('DB_PASSWORD'),
            [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::ATTR_EMULATE_PREPARES => false,
                PDO::ATTR_TIMEOUT => 3,
            ],
        );
    }

    private static function environment(string $key): string
    {
        $value = getenv($key);
        return is_string($value) ? trim($value) : '';
    }
}
