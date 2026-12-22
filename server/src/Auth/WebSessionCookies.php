<?php

declare(strict_types=1);

namespace DaftarKar\Auth;

use RuntimeException;

/**
 * Browser-only refresh-cookie boundary. Native clients continue using the
 * explicit refresh-token response until their OS-backed storage is available.
 */
final class WebSessionCookies
{
    public const REFRESH_COOKIE = '__Secure-daftarkar_refresh';
    public const CSRF_COOKIE = '__Host-daftarkar_csrf';
    private const REFRESH_TTL_SECONDS = 2592000;

    public static function assertSameOriginRequest(): void
    {
        $configured = getenv('APP_WEB_ORIGIN');
        if (!is_string($configured) || $configured === '') {
            throw new RuntimeException('web_session_not_configured');
        }
        $parts = parse_url($configured);
        if (!is_array($parts) || ($parts['scheme'] ?? null) !== 'https'
            || !isset($parts['host']) || isset($parts['user']) || isset($parts['pass'])
            || isset($parts['query']) || isset($parts['fragment'])
            || (isset($parts['path']) && $parts['path'] !== '' && $parts['path'] !== '/')) {
            throw new RuntimeException('web_session_not_configured');
        }
        $expected = 'https://' . strtolower((string) $parts['host'])
            . (isset($parts['port']) && (int) $parts['port'] !== 443 ? ':' . (int) $parts['port'] : '');
        $origin = $_SERVER['HTTP_ORIGIN'] ?? null;
        if (!is_string($origin) || !hash_equals($expected, $origin)) {
            throw new RuntimeException('web_origin_rejected');
        }
        $fetchSite = $_SERVER['HTTP_SEC_FETCH_SITE'] ?? null;
        if ($fetchSite !== null && !in_array($fetchSite, ['same-origin', 'same-site'], true)) {
            throw new RuntimeException('web_origin_rejected');
        }
    }

    public static function csrfToken(): string
    {
        $csrf = $_COOKIE[self::CSRF_COOKIE] ?? null;
        if (!is_string($csrf) || !preg_match('/^[a-f0-9]{64}$/D', $csrf)) {
            $csrf = bin2hex(random_bytes(32));
            if (!setcookie(self::CSRF_COOKIE, $csrf, [
                'expires' => time() + self::REFRESH_TTL_SECONDS,
                'path' => '/',
                'secure' => true,
                'httponly' => false,
                'samesite' => 'Strict',
            ])) {
                throw new RuntimeException('cookie_write_failed');
            }
            $_COOKIE[self::CSRF_COOKIE] = $csrf;
        }
        return $csrf;
    }

    public static function assertCsrf(): void
    {
        self::assertSameOriginRequest();
        $cookie = $_COOKIE[self::CSRF_COOKIE] ?? null;
        $header = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? null;
        if (!is_string($cookie) || !is_string($header)
            || !preg_match('/^[a-f0-9]{64}$/D', $cookie)
            || !hash_equals($cookie, $header)) {
            throw new RuntimeException('csrf_rejected');
        }
    }

    public static function refreshToken(): ?string
    {
        $token = $_COOKIE[self::REFRESH_COOKIE] ?? null;
        return is_string($token) && preg_match('/^[a-f0-9]{64}$/D', $token) ? $token : null;
    }

    public static function hasRefreshCookie(): bool
    {
        return array_key_exists(self::REFRESH_COOKIE, $_COOKIE);
    }

    public static function issue(string $refreshToken): void
    {
        if (!preg_match('/^[a-f0-9]{64}$/D', $refreshToken)) {
            throw new RuntimeException('invalid_refresh_token');
        }
        self::setRefreshCookie($refreshToken);
        self::csrfToken();
    }

    public static function rotate(string $refreshToken): void
    {
        self::setRefreshCookie($refreshToken);
        $csrf = $_COOKIE[self::CSRF_COOKIE] ?? null;
        if (!is_string($csrf) || !preg_match('/^[a-f0-9]{64}$/D', $csrf)
            || !setcookie(self::CSRF_COOKIE, $csrf, [
                'expires' => time() + self::REFRESH_TTL_SECONDS,
                'path' => '/',
                'secure' => true,
                'httponly' => false,
                'samesite' => 'Strict',
            ])) {
            throw new RuntimeException('csrf_rejected');
        }
    }

    public static function clear(): void
    {
        foreach ([self::REFRESH_COOKIE, self::CSRF_COOKIE] as $name) {
            setcookie($name, '', [
                'expires' => time() - 3600,
                'path' => $name === self::REFRESH_COOKIE ? '/api/v1/auth' : '/',
                'secure' => true,
                'httponly' => $name === self::REFRESH_COOKIE,
                'samesite' => 'Strict',
            ]);
        }
    }

    private static function setRefreshCookie(string $refreshToken): void
    {
        if (!setcookie(self::REFRESH_COOKIE, $refreshToken, [
            'expires' => time() + self::REFRESH_TTL_SECONDS,
            'path' => '/api/v1/auth',
            'secure' => true,
            'httponly' => true,
            'samesite' => 'Strict',
        ])) {
            throw new RuntimeException('cookie_write_failed');
        }
    }
}
