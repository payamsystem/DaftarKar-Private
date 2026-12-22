<?php

declare(strict_types=1);

use DaftarKar\Database\Connection;

require_once __DIR__ . '/../src/Database/Connection.php';

$checkDatabase = in_array('--check-db', $argv, true);
$failures = [];

function envValue(string $name): string
{
    $value = getenv($name);
    return is_string($value) ? trim($value) : '';
}

function report(bool $ok, string $label, array &$failures): void
{
    echo ($ok ? 'PASS: ' : 'FAIL: ') . $label . PHP_EOL;
    if (!$ok) {
        $failures[] = $label;
    }
}

report(PHP_VERSION_ID >= 80200, 'PHP 8.2 or newer', $failures);
report(extension_loaded('pdo_mysql'), 'PDO MySQL extension available', $failures);

$dsn = envValue('DB_DSN');
$dbConfigured = $dsn !== ''
    ? str_starts_with(strtolower($dsn), 'mysql:')
    : (envValue('DB_HOST') !== '' && envValue('DB_NAME') !== '');
report($dbConfigured, 'MySQL/MariaDB connection settings present', $failures);
report(envValue('DB_USER') !== '', 'Database user configured', $failures);
report(envValue('DB_PASSWORD') !== '', 'Database password configured', $failures);

$rateSecret = getenv('AUTH_RATE_LIMIT_SECRET');
report(is_string($rateSecret) && strlen($rateSecret) >= 32, 'AUTH_RATE_LIMIT_SECRET has at least 32 bytes', $failures);

$origin = envValue('APP_WEB_ORIGIN');
$parts = $origin !== '' ? parse_url($origin) : false;
$originValid = is_array($parts)
    && strtolower((string) ($parts['scheme'] ?? '')) === 'https'
    && isset($parts['host'])
    && !array_key_exists('user', $parts)
    && !array_key_exists('pass', $parts)
    && !array_key_exists('query', $parts)
    && !array_key_exists('fragment', $parts)
    && (!isset($parts['path']) || $parts['path'] === '' || $parts['path'] === '/');
report($originValid, 'APP_WEB_ORIGIN is an exact HTTPS origin without a path', $failures);

$mailFrom = envValue('MAIL_FROM');
report(filter_var($mailFrom, FILTER_VALIDATE_EMAIL) !== false, 'MAIL_FROM is a valid email address', $failures);
$mailFromName = envValue('MAIL_FROM_NAME');
report(strpbrk($mailFromName, chr(10) . chr(13)) === false, 'MAIL_FROM_NAME contains no line breaks', $failures);

$graceDays = envValue('ACCOUNT_DELETION_GRACE_DAYS');
$graceValid = preg_match('/^[1-9][0-9]{0,3}$/D', $graceDays) === 1 && (int) $graceDays <= 3650;
report($graceValid, 'ACCOUNT_DELETION_GRACE_DAYS is explicitly set to 1..3650', $failures);

if ($checkDatabase && $dbConfigured && envValue('DB_USER') !== '' && extension_loaded('pdo_mysql')) {
    try {
        $db = Connection::connect();
        $db->query('SELECT 1')->fetchColumn();
        report(true, 'Database connection and SELECT 1', $failures);
    } catch (Throwable) {
        report(false, 'Database connection and SELECT 1 (details intentionally hidden)', $failures);
    }
} elseif ($checkDatabase) {
    report(false, 'Database connectivity check skipped because configuration is incomplete', $failures);
}

if ($failures !== []) {
    fwrite(STDERR, 'Staging preflight failed (' . count($failures) . ' check(s)). No configuration values or secrets were printed.' . PHP_EOL);
    exit(1);
}

echo 'Staging preflight passed. This check does not deploy, migrate, or modify data.' . PHP_EOL;
