<?php

declare(strict_types=1);

use DaftarKar\Account\AccountDeletionService;
use DaftarKar\Account\AccountExportService;
use DaftarKar\Auth\AccountSecurityService;
use DaftarKar\Auth\AuditLogger;
use DaftarKar\Auth\AuthService;
use DaftarKar\Auth\Authenticator;
use DaftarKar\Auth\WebSessionCookies;
use DaftarKar\Database\Connection;
use DaftarKar\Http\Response;
use DaftarKar\Http\Cors;
use DaftarKar\Http\Router;
use DaftarKar\Sync\SyncService;

require_once __DIR__ . '/../src/Config/PrivateConfig.php';
\DaftarKar\Config\PrivateConfig::load(dirname(__DIR__, 2) . '/private-config/bootstrap.php', __DIR__);

require_once __DIR__ . '/../src/Account/AccountExportService.php';
require_once __DIR__ . '/../src/Account/AccountDeletionService.php';
require_once __DIR__ . '/../src/Http/Response.php';
require_once __DIR__ . '/../src/Http/Cors.php';
require_once __DIR__ . '/../src/Http/Router.php';
require_once __DIR__ . '/../src/Database/Connection.php';
require_once __DIR__ . '/../src/Auth/Principal.php';
require_once __DIR__ . '/../src/Auth/AuthService.php';
require_once __DIR__ . '/../src/Auth/AccountMailer.php';
require_once __DIR__ . '/../src/Auth/NetworkRateLimiter.php';
require_once __DIR__ . '/../src/Auth/AuditLogger.php';
require_once __DIR__ . '/../src/Auth/AccountSecurityService.php';
require_once __DIR__ . '/../src/Auth/Authenticator.php';
require_once __DIR__ . '/../src/Auth/WebSessionCookies.php';
require_once __DIR__ . '/../src/Sync/SyncService.php';

Cors::apply();

$router = new Router();

function requestClientIp(): string
{
    $ip = $_SERVER['REMOTE_ADDR'] ?? null;
    if (!is_string($ip) || filter_var($ip, FILTER_VALIDATE_IP) === false) {
        throw new RuntimeException('client_ip_unavailable');
    }
    return $ip;
}

$router->get('/api/v1/auth/csrf', static function (): Response {
    try {
        WebSessionCookies::assertSameOriginRequest();
        return Response::json(200, ['csrf_token' => WebSessionCookies::csrfToken()]);
    } catch (RuntimeException) {
        return Response::json(403, ['error' => 'request_rejected']);
    }
});

$router->get('/api/v1/health', static function (): Response {
    try {
        Connection::connect();
        return Response::json(200, ['status' => 'ok', 'database' => 'ok']);
    } catch (Throwable) {
        return Response::json(503, ['status' => 'unavailable', 'database' => 'unavailable']);
    }
});

$router->post('/api/v1/auth/register', static function (): Response {
    try {
        $raw = file_get_contents('php://input');
        if (!is_string($raw) || strlen($raw) > 16384) {
            return Response::json(413, ['error' => 'payload_too_large']);
        }
        $input = json_decode($raw, true, 32, JSON_THROW_ON_ERROR);
        if (!is_array($input)) {
            return Response::json(422, ['error' => 'invalid_registration']);
        }
        $db = Connection::connect();
        $result = (new AuthService($db, requestClientIp()))->register($input);
        (new AccountSecurityService($db, null, requestClientIp()))->sendVerification((string) $result['user']['id']);
        return Response::json(202, ['status' => 'verification_required', 'email' => $result['user']['email']]);
    } catch (JsonException) {
        return Response::json(400, ['error' => 'invalid_json']);
    } catch (RuntimeException $error) {
        if ($error->getMessage() === 'registration_unavailable') {
            try {
                $email = is_array($input ?? null) ? ($input['email'] ?? null) : null;
                if (is_string($email)) {
                    (new AccountSecurityService(Connection::connect(), null, requestClientIp()))->resendVerification($email);
                }
            } catch (Throwable $deliveryError) {
                error_log('DaftarKar registration verification handling failed: ' . $deliveryError->getMessage());
            }
            return Response::json(202, ['status' => 'if_registration_is_pending_verification_email_sent']);
        }
        $status = match ($error->getMessage()) {
            'rate_limited' => 429,
            'auth_configuration_error', 'client_ip_unavailable' => 503,
            'invalid_device', 'invalid_registration' => 422,
            default => 409,
        };
        $code = $status === 503 ? 'service_unavailable' : $error->getMessage();
        return Response::json($status, ['error' => $code]);
    } catch (Throwable) {
        return Response::json(503, ['error' => 'service_unavailable']);
    }
});

$router->post('/api/v1/auth/login', static function (): Response {
    try {
        $raw = file_get_contents('php://input');
        if (!is_string($raw) || strlen($raw) > 16384) {
            return Response::json(413, ['error' => 'payload_too_large']);
        }
        $input = json_decode($raw, true, 32, JSON_THROW_ON_ERROR);
        if (!is_array($input)) {
            return Response::json(401, ['error' => 'invalid_credentials']);
        }
        $isWeb = ($input['platform'] ?? null) === 'web';
        if ($isWeb) {
            WebSessionCookies::assertSameOriginRequest();
        }
        $result = (new AuthService(Connection::connect(), requestClientIp()))->login($input);
        if ($isWeb) {
            WebSessionCookies::issue((string) $result['refresh_token']);
            unset($result['refresh_token']);
        }
        return Response::json(200, $result);
    } catch (JsonException) {
        return Response::json(400, ['error' => 'invalid_json']);
    } catch (RuntimeException $error) {
        $status = match ($error->getMessage()) {
            'rate_limited' => 429,
            'auth_configuration_error', 'client_ip_unavailable', 'web_session_not_configured', 'cookie_write_failed' => 503,
            'web_origin_rejected' => 403,
            'invalid_device' => 422,
            default => 401,
        };
        $code = $status === 401 ? 'invalid_credentials' : ($status === 503 ? 'service_unavailable' : $error->getMessage());
        return Response::json($status, ['error' => $code]);
    } catch (Throwable) {
        return Response::json(503, ['error' => 'service_unavailable']);
    }
});

$router->post('/api/v1/auth/verify-email', static function (): Response {
    try {
        $raw = file_get_contents('php://input');
        $input = is_string($raw) ? json_decode($raw, true, 16, JSON_THROW_ON_ERROR) : null;
        $token = is_array($input) ? ($input['token'] ?? null) : null;
        if (!is_string($token)) {
            return Response::json(422, ['error' => 'invalid_or_expired_token']);
        }
        $emailChanged = (new AccountSecurityService(Connection::connect(), null, requestClientIp()))->verifyEmail($token);
        if ($emailChanged) {
            WebSessionCookies::clear();
            return Response::json(200, ['status' => 'email_changed_sessions_revoked']);
        }
        return Response::json(200, ['status' => 'email_verified']);
    } catch (JsonException) {
        return Response::json(400, ['error' => 'invalid_json']);
    } catch (RuntimeException $error) {
        $status = match ($error->getMessage()) {
            'rate_limited' => 429,
            'invalid_or_expired_token' => 422,
            'email_unavailable' => 409,
            default => 503,
        };
        $code = match ($status) {
            429 => 'rate_limited',
            422 => 'invalid_or_expired_token',
            409 => 'email_unavailable',
            default => 'service_unavailable',
        };
        return Response::json($status, ['error' => $code]);
    } catch (Throwable) {
        return Response::json(503, ['error' => 'service_unavailable']);
    }
});

$router->post('/api/v1/auth/resend-verification', static function (): Response {
    try {
        $raw = file_get_contents('php://input');
        $input = is_string($raw) ? json_decode($raw, true, 16, JSON_THROW_ON_ERROR) : null;
        $email = is_array($input) ? ($input['email'] ?? null) : null;
        if (!is_string($email) || strlen($email) > 254) {
            return Response::json(202, ['status' => 'if_account_requires_verification_email_sent']);
        }
        try {
            (new AccountSecurityService(Connection::connect(), null, requestClientIp()))->resendVerification($email);
        } catch (Throwable $error) {
            error_log('DaftarKar verification email delivery failed: ' . $error->getMessage());
        }
        return Response::json(202, ['status' => 'if_account_requires_verification_email_sent']);
    } catch (Throwable) {
        return Response::json(202, ['status' => 'if_account_requires_verification_email_sent']);
    }
});

$router->post('/api/v1/auth/password/forgot', static function (): Response {
    try {
        $raw = file_get_contents('php://input');
        $input = is_string($raw) ? json_decode($raw, true, 16, JSON_THROW_ON_ERROR) : null;
        $email = is_array($input) ? ($input['email'] ?? null) : null;
        if (is_string($email) && strlen($email) <= 254) {
            try {
                (new AccountSecurityService(Connection::connect(), null, requestClientIp()))->requestPasswordReset($email);
            } catch (Throwable $error) {
                error_log('DaftarKar password recovery email delivery failed: ' . $error->getMessage());
            }
        }
        return Response::json(202, ['status' => 'if_account_exists_recovery_email_sent']);
    } catch (Throwable) {
        return Response::json(202, ['status' => 'if_account_exists_recovery_email_sent']);
    }
});

$router->post('/api/v1/auth/password/reset', static function (): Response {
    try {
        $raw = file_get_contents('php://input');
        $input = is_string($raw) ? json_decode($raw, true, 16, JSON_THROW_ON_ERROR) : null;
        $token = is_array($input) ? ($input['token'] ?? null) : null;
        $password = is_array($input) ? ($input['new_password'] ?? null) : null;
        if (!is_string($token) || !is_string($password)) {
            return Response::json(422, ['error' => 'invalid_reset_request']);
        }
        (new AccountSecurityService(Connection::connect(), null, requestClientIp()))->resetPassword($token, $password);
        return Response::json(200, ['status' => 'password_reset_sessions_revoked']);
    } catch (JsonException) {
        return Response::json(400, ['error' => 'invalid_json']);
    } catch (RuntimeException $error) {
        $status = match ($error->getMessage()) { 'invalid_password' => 422, 'rate_limited' => 429, 'client_ip_unavailable', 'auth_configuration_error' => 503, default => 400 };
        $code = $status === 503 ? 'service_unavailable' : ($status === 422 ? 'invalid_password' : ($status === 429 ? 'rate_limited' : 'invalid_or_expired_token'));
        return Response::json($status, ['error' => $code]);
    } catch (Throwable) {
        return Response::json(503, ['error' => 'service_unavailable']);
    }
});

$router->post('/api/v1/auth/refresh', static function (): Response {
    try {
        $raw = file_get_contents('php://input');
        if (!is_string($raw) || strlen($raw) > 4096) {
            return Response::json(413, ['error' => 'payload_too_large']);
        }
        $input = json_decode($raw, true, 16, JSON_THROW_ON_ERROR);
        $cookieMode = WebSessionCookies::hasRefreshCookie();
        if ($cookieMode) {
            WebSessionCookies::assertCsrf();
            $token = WebSessionCookies::refreshToken();
        } else {
            $token = is_array($input) ? ($input['refresh_token'] ?? null) : null;
        }
        if (!is_string($token)) {
            return Response::json(401, ['error' => 'invalid_refresh_token']);
        }
        $result = (new AuthService(Connection::connect(), requestClientIp()))->refresh($token);
        if ($cookieMode) {
            WebSessionCookies::rotate((string) $result['refresh_token']);
            unset($result['refresh_token']);
        }
        return Response::json(200, $result);
    } catch (JsonException) {
        return Response::json(400, ['error' => 'invalid_json']);
    } catch (RuntimeException $error) {
        $status = in_array($error->getMessage(), ['csrf_rejected', 'web_origin_rejected'], true) ? 403
            : ($error->getMessage() === 'web_session_not_configured' ? 503 : 401);
        $code = $error->getMessage() === 'refresh_token_reuse_detected' ? 'session_revoked'
            : (in_array($error->getMessage(), ['csrf_rejected', 'web_origin_rejected'], true) ? 'request_rejected'
            : ($status === 503 ? 'service_unavailable' : 'invalid_refresh_token'));
        if ($cookieMode && $status === 401) {
            WebSessionCookies::clear();
        }
        return Response::json($status, ['error' => $code]);
    } catch (Throwable) {
        return Response::json(503, ['error' => 'service_unavailable']);
    }
});

$router->post('/api/v1/auth/logout', static function (): Response {
    try {
        if (WebSessionCookies::hasRefreshCookie()) {
            WebSessionCookies::assertCsrf();
        }
        $headers = function_exists('getallheaders') ? getallheaders() : [];
        $authorization = $_SERVER['HTTP_AUTHORIZATION'] ?? $headers['Authorization'] ?? $headers['authorization'] ?? null;
        $db = Connection::connect();
        $principal = (new Authenticator($db))->authenticate(is_string($authorization) ? $authorization : null);
        if ($principal === null) {
            return Response::json(401, ['error' => 'unauthorized']);
        }
        (new AuthService($db, requestClientIp()))->logout($principal);
        WebSessionCookies::clear();
        return Response::json(200, ['status' => 'signed_out']);
    } catch (RuntimeException $error) {
        $status = in_array($error->getMessage(), ['csrf_rejected', 'web_origin_rejected'], true) ? 403 : 503;
        return Response::json($status, ['error' => $status === 403 ? 'request_rejected' : 'service_unavailable']);
    } catch (Throwable) {
        return Response::json(503, ['error' => 'service_unavailable']);
    }
});

$router->get('/api/v1/auth/devices', static function (): Response {
    try {
        $headers = function_exists('getallheaders') ? getallheaders() : [];
        $authorization = $_SERVER['HTTP_AUTHORIZATION'] ?? $headers['Authorization'] ?? $headers['authorization'] ?? null;
        $db = Connection::connect();
        $principal = (new Authenticator($db))->authenticate(is_string($authorization) ? $authorization : null);
        if ($principal === null) {
            return Response::json(401, ['error' => 'unauthorized']);
        }
        return Response::json(200, (new AuthService($db, requestClientIp()))->listDevices($principal));
    } catch (Throwable) {
        return Response::json(503, ['error' => 'service_unavailable']);
    }
});

$router->get('/api/v1/auth/workspaces', static function (): Response {
    try {
        $headers = function_exists('getallheaders') ? getallheaders() : [];
        $authorization = $_SERVER['HTTP_AUTHORIZATION'] ?? $headers['Authorization'] ?? $headers['authorization'] ?? null;
        $db = Connection::connect();
        $principal = (new Authenticator($db))->authenticate(is_string($authorization) ? $authorization : null);
        if ($principal === null) {
            return Response::json(401, ['error' => 'unauthorized']);
        }
        return Response::json(200, (new AuthService($db, requestClientIp()))->listWorkspaces($principal));
    } catch (Throwable) {
        return Response::json(503, ['error' => 'service_unavailable']);
    }
});

$router->post('/api/v1/auth/devices/revoke', static function (): Response {
    try {
        $raw = file_get_contents('php://input');
        $input = is_string($raw) ? json_decode($raw, true, 16, JSON_THROW_ON_ERROR) : null;
        $deviceId = is_array($input) ? ($input['device_id'] ?? null) : null;
        if (!is_string($deviceId)) {
            return Response::json(422, ['error' => 'invalid_device']);
        }
        $headers = function_exists('getallheaders') ? getallheaders() : [];
        $authorization = $_SERVER['HTTP_AUTHORIZATION'] ?? $headers['Authorization'] ?? $headers['authorization'] ?? null;
        $db = Connection::connect();
        $principal = (new Authenticator($db))->authenticate(is_string($authorization) ? $authorization : null);
        if ($principal === null) {
            return Response::json(401, ['error' => 'unauthorized']);
        }
        (new AuthService($db, requestClientIp()))->revokeDevice($principal, $deviceId);
        return Response::json(200, ['status' => 'device_revoked']);
    } catch (JsonException) {
        return Response::json(400, ['error' => 'invalid_json']);
    } catch (RuntimeException $error) {
        return Response::json(404, ['error' => $error->getMessage() === 'device_not_found' ? 'device_not_found' : 'invalid_device']);
    } catch (Throwable) {
        return Response::json(503, ['error' => 'service_unavailable']);
    }
});

$router->post('/api/v1/account/deletion/request', static function (): Response {
    try {
        if (WebSessionCookies::hasRefreshCookie()) {
            WebSessionCookies::assertCsrf();
        }
        $raw = file_get_contents('php://input');
        if (!is_string($raw) || strlen($raw) > 8192) {
            return Response::json(413, ['error' => 'payload_too_large']);
        }
        $input = json_decode($raw, true, 16, JSON_THROW_ON_ERROR);
        $password = is_array($input) ? ($input['password'] ?? null) : null;
        if (!is_string($password)) {
            return Response::json(422, ['error' => 'invalid_request']);
        }
        $db = Connection::connect();
        $headers = function_exists('getallheaders') ? getallheaders() : [];
        $authorization = $_SERVER['HTTP_AUTHORIZATION'] ?? $headers['Authorization'] ?? $headers['authorization'] ?? null;
        $principal = (new Authenticator($db))->authenticate(is_string($authorization) ? $authorization : null);
        if ($principal === null) {
            return Response::json(401, ['error' => 'unauthorized']);
        }
        (new AccountDeletionService($db, null, requestClientIp()))->requestDeletion($principal, $password);
        return Response::json(202, ['status' => 'confirmation_email_sent_if_eligible']);
    } catch (JsonException) {
        return Response::json(400, ['error' => 'invalid_json']);
    } catch (RuntimeException $error) {
        $status = match ($error->getMessage()) {
            'invalid_credentials', 'csrf_rejected', 'web_origin_rejected' => 403,
            'workspace_ownership_transfer_required', 'deletion_already_pending' => 409,
            'rate_limited' => 429,
            'deletion_policy_not_configured', 'auth_configuration_error', 'client_ip_unavailable' => 503,
            default => 503,
        };
        $code = match ($status) {
            403 => in_array($error->getMessage(), ['csrf_rejected', 'web_origin_rejected'], true) ? 'request_rejected' : 'invalid_credentials',
            409 => $error->getMessage(),
            429 => 'rate_limited',
            default => 'service_unavailable',
        };
        return Response::json($status, ['error' => $code]);
    } catch (Throwable) {
        return Response::json(503, ['error' => 'service_unavailable']);
    }
});

$router->post('/api/v1/account/deletion/confirm', static function (): Response {
    try {
        $raw = file_get_contents('php://input');
        if (!is_string($raw) || strlen($raw) > 8192) {
            return Response::json(413, ['error' => 'payload_too_large']);
        }
        $input = json_decode($raw, true, 16, JSON_THROW_ON_ERROR);
        $token = is_array($input) ? ($input['token'] ?? null) : null;
        if (!is_string($token)) {
            return Response::json(422, ['error' => 'invalid_or_expired_token']);
        }
        (new AccountDeletionService(Connection::connect(), null, requestClientIp()))->confirmDeletion($token);
        WebSessionCookies::clear();
        return Response::json(200, ['status' => 'deletion_scheduled_cancellation_email_sent']);
    } catch (JsonException) {
        return Response::json(400, ['error' => 'invalid_json']);
    } catch (RuntimeException $error) {
        $status = match ($error->getMessage()) {
            'invalid_or_expired_token' => 422,
            'workspace_ownership_transfer_required' => 409,
            'rate_limited' => 429,
            'deletion_policy_not_configured', 'auth_configuration_error', 'client_ip_unavailable' => 503,
            default => 503,
        };
        return Response::json($status, ['error' => $status === 422 ? 'invalid_or_expired_token' : ($status === 409 ? 'workspace_ownership_transfer_required' : ($status === 429 ? 'rate_limited' : 'service_unavailable'))]);
    } catch (Throwable) {
        return Response::json(503, ['error' => 'service_unavailable']);
    }
});

$router->post('/api/v1/account/deletion/cancel', static function (): Response {
    try {
        $raw = file_get_contents('php://input');
        if (!is_string($raw) || strlen($raw) > 8192) {
            return Response::json(413, ['error' => 'payload_too_large']);
        }
        $input = json_decode($raw, true, 16, JSON_THROW_ON_ERROR);
        $token = is_array($input) ? ($input['token'] ?? null) : null;
        if (!is_string($token)) {
            return Response::json(422, ['error' => 'invalid_or_expired_token']);
        }
        (new AccountDeletionService(Connection::connect(), null, requestClientIp()))->cancelDeletion($token);
        return Response::json(200, ['status' => 'deletion_cancelled_login_required']);
    } catch (JsonException) {
        return Response::json(400, ['error' => 'invalid_json']);
    } catch (RuntimeException $error) {
        $status = match ($error->getMessage()) {
            'invalid_or_expired_token' => 422,
            'rate_limited' => 429,
            'auth_configuration_error', 'client_ip_unavailable' => 503,
            default => 503,
        };
        return Response::json($status, ['error' => $status === 422 ? 'invalid_or_expired_token' : ($status === 429 ? 'rate_limited' : 'service_unavailable')]);
    } catch (Throwable) {
        return Response::json(503, ['error' => 'service_unavailable']);
    }
});

$router->post('/api/v1/auth/password/change', static function (): Response {
    try {
        if (WebSessionCookies::hasRefreshCookie()) {
            WebSessionCookies::assertCsrf();
        }
        $raw = file_get_contents('php://input');
        if (!is_string($raw) || strlen($raw) > 8192) {
            return Response::json(413, ['error' => 'payload_too_large']);
        }
        $input = json_decode($raw, true, 16, JSON_THROW_ON_ERROR);
        $current = is_array($input) ? ($input['current_password'] ?? null) : null;
        $next = is_array($input) ? ($input['new_password'] ?? null) : null;
        if (!is_string($current) || !is_string($next)) {
            return Response::json(422, ['error' => 'invalid_password']);
        }
        $db = Connection::connect();
        $headers = function_exists('getallheaders') ? getallheaders() : [];
        $authorization = $_SERVER['HTTP_AUTHORIZATION'] ?? $headers['Authorization'] ?? $headers['authorization'] ?? null;
        $principal = (new Authenticator($db))->authenticate(is_string($authorization) ? $authorization : null);
        if ($principal === null) {
            return Response::json(401, ['error' => 'unauthorized']);
        }
        (new AccountSecurityService($db, null, requestClientIp()))->changePassword($principal, $current, $next);
        WebSessionCookies::clear();
        return Response::json(200, ['status' => 'password_changed_sessions_revoked']);
    } catch (JsonException) {
        return Response::json(400, ['error' => 'invalid_json']);
    } catch (RuntimeException $error) {
        $status = match ($error->getMessage()) {
            'invalid_password' => 422,
            'invalid_credentials' => 403,
            'rate_limited' => 429,
            'auth_configuration_error', 'client_ip_unavailable' => 503,
            default => 503,
        };
        $code = match ($status) {
            422 => 'invalid_password',
            403 => 'invalid_credentials',
            429 => 'rate_limited',
            default => 'service_unavailable',
        };
        return Response::json($status, ['error' => $code]);
    } catch (Throwable) {
        return Response::json(503, ['error' => 'service_unavailable']);
    }
});

$router->get('/api/v1/account/profile', static function (): Response {
    try {
        $headers = function_exists('getallheaders') ? getallheaders() : [];
        $authorization = $_SERVER['HTTP_AUTHORIZATION'] ?? $headers['Authorization'] ?? $headers['authorization'] ?? null;
        $db = Connection::connect();
        $principal = (new Authenticator($db))->authenticate(is_string($authorization) ? $authorization : null);
        if ($principal === null) {
            return Response::json(401, ['error' => 'unauthorized']);
        }
        $query = $db->prepare("SELECT id, email, display_name, pending_email, email_verified_at, created_at FROM users WHERE id = :user AND status = 'active' AND email_verified_at IS NOT NULL LIMIT 1");
        $query->execute(['user' => $principal->userId]);
        $profile = $query->fetch();
        if (!is_array($profile)) {
            return Response::json(404, ['error' => 'account_unavailable']);
        }
        return Response::json(200, ['profile' => [
            'id' => (string) $profile['id'],
            'email' => (string) $profile['email'],
            'display_name' => is_string($profile['display_name']) ? $profile['display_name'] : '',
            'pending_email' => is_string($profile['pending_email']) ? $profile['pending_email'] : null,
            'email_verified_at' => (string) $profile['email_verified_at'],
            'created_at' => (string) $profile['created_at'],
        ]]);
    } catch (Throwable) {
        return Response::json(503, ['error' => 'service_unavailable']);
    }
});

$router->post('/api/v1/account/profile/update', static function (): Response {
    try {
        if (WebSessionCookies::hasRefreshCookie()) {
            WebSessionCookies::assertCsrf();
        }
        $raw = file_get_contents('php://input');
        if (!is_string($raw) || strlen($raw) > 8192) {
            return Response::json(413, ['error' => 'payload_too_large']);
        }
        $input = json_decode($raw, true, 16, JSON_THROW_ON_ERROR);
        $displayName = is_array($input) ? ($input['display_name'] ?? null) : null;
        if (!is_string($displayName)) {
            return Response::json(422, ['error' => 'invalid_profile']);
        }
        $db = Connection::connect();
        $headers = function_exists('getallheaders') ? getallheaders() : [];
        $authorization = $_SERVER['HTTP_AUTHORIZATION'] ?? $headers['Authorization'] ?? $headers['authorization'] ?? null;
        $principal = (new Authenticator($db))->authenticate(is_string($authorization) ? $authorization : null);
        if ($principal === null) {
            return Response::json(401, ['error' => 'unauthorized']);
        }
        (new AccountSecurityService($db, null, requestClientIp()))->updateProfile($principal, $displayName);
        return Response::json(200, ['status' => 'profile_updated']);
    } catch (JsonException) {
        return Response::json(400, ['error' => 'invalid_json']);
    } catch (RuntimeException $error) {
        $status = match ($error->getMessage()) {
            'invalid_profile' => 422,
            'account_unavailable' => 404,
            default => 503,
        };
        return Response::json($status, ['error' => $status === 422 ? 'invalid_profile' : ($status === 404 ? 'account_unavailable' : 'service_unavailable')]);
    } catch (Throwable) {
        return Response::json(503, ['error' => 'service_unavailable']);
    }
});

$router->post('/api/v1/account/email/change', static function (): Response {
    try {
        if (WebSessionCookies::hasRefreshCookie()) {
            WebSessionCookies::assertCsrf();
        }
        $raw = file_get_contents('php://input');
        if (!is_string($raw) || strlen($raw) > 8192) {
            return Response::json(413, ['error' => 'payload_too_large']);
        }
        $input = json_decode($raw, true, 16, JSON_THROW_ON_ERROR);
        $current = is_array($input) ? ($input['current_password'] ?? null) : null;
        $newEmail = is_array($input) ? ($input['new_email'] ?? null) : null;
        if (!is_string($current) || !is_string($newEmail)) {
            return Response::json(422, ['error' => 'invalid_email']);
        }
        $db = Connection::connect();
        $headers = function_exists('getallheaders') ? getallheaders() : [];
        $authorization = $_SERVER['HTTP_AUTHORIZATION'] ?? $headers['Authorization'] ?? $headers['authorization'] ?? null;
        $principal = (new Authenticator($db))->authenticate(is_string($authorization) ? $authorization : null);
        if ($principal === null) {
            return Response::json(401, ['error' => 'unauthorized']);
        }
        (new AccountSecurityService($db, null, requestClientIp()))->requestEmailChange($principal, $current, $newEmail);
        return Response::json(202, ['status' => 'email_change_verification_sent']);
    } catch (JsonException) {
        return Response::json(400, ['error' => 'invalid_json']);
    } catch (RuntimeException $error) {
        $status = match ($error->getMessage()) {
            'invalid_email', 'email_unchanged' => 422,
            'invalid_credentials' => 403,
            'email_unavailable' => 409,
            'rate_limited' => 429,
            'auth_configuration_error', 'client_ip_unavailable' => 503,
            default => 503,
        };
        $code = match ($status) {
            422 => $error->getMessage(),
            403 => 'invalid_credentials',
            409 => 'email_unavailable',
            429 => 'rate_limited',
            default => 'service_unavailable',
        };
        return Response::json($status, ['error' => $code]);
    } catch (Throwable $error) {
        error_log('DaftarKar email change failed: ' . $error->getMessage());
        return Response::json(503, ['error' => 'service_unavailable']);
    }
});

$router->get('/api/v1/account/security-events', static function (): Response {
    try {
        $headers = function_exists('getallheaders') ? getallheaders() : [];
        $authorization = $_SERVER['HTTP_AUTHORIZATION'] ?? $headers['Authorization'] ?? $headers['authorization'] ?? null;
        $db = Connection::connect();
        $principal = (new Authenticator($db))->authenticate(is_string($authorization) ? $authorization : null);
        if ($principal === null) {
            return Response::json(401, ['error' => 'unauthorized']);
        }
        $query = $db->prepare('SELECT id, event_type, outcome, details_json, created_at FROM auth_audit_events WHERE user_id = :user ORDER BY created_at DESC LIMIT 50');
        $query->execute(['user' => $principal->userId]);
        $events = [];
        foreach ($query->fetchAll() as $row) {
            $details = json_decode((string) $row['details_json'], true);
            $events[] = [
                'id' => (string) $row['id'],
                'event_type' => (string) $row['event_type'],
                'outcome' => (string) $row['outcome'],
                'details' => is_array($details) ? $details : [],
                'created_at' => (string) $row['created_at'],
            ];
        }
        return Response::json(200, ['events' => $events]);
    } catch (Throwable) {
        return Response::json(503, ['error' => 'service_unavailable']);
    }
});

$router->get('/api/v1/account/export', static function (): Response {
    try {
        $headers = function_exists('getallheaders') ? getallheaders() : [];
        $authorization = $_SERVER['HTTP_AUTHORIZATION'] ?? $headers['Authorization'] ?? $headers['authorization'] ?? null;
        $db = Connection::connect();
        $principal = (new Authenticator($db))->authenticate(is_string($authorization) ? $authorization : null);
        if ($principal === null) {
            return Response::json(401, ['error' => 'unauthorized']);
        }

        $export = (new AccountExportService($db))->export($principal);
        (new AuditLogger($db, requestClientIp()))->record(
            $principal->userId,
            'account.export_requested',
            'success',
            [
                'workspace_count' => (int) $export['summary']['workspace_count'],
                'record_count' => (int) $export['summary']['record_count'],
                'format_version' => (int) $export['format_version'],
            ]
        );
        return Response::json(200, $export);
    } catch (RuntimeException $error) {
        $status = match ($error->getMessage()) {
            'export_limit_exceeded' => 413,
            'account_unavailable' => 404,
            'auth_configuration_error', 'client_ip_unavailable' => 503,
            default => 503,
        };
        return Response::json($status, ['error' => $status === 413 ? 'export_limit_exceeded' : ($status === 404 ? 'account_unavailable' : 'service_unavailable')]);
    } catch (Throwable) {
        return Response::json(503, ['error' => 'service_unavailable']);
    }
});

$router->post('/api/v1/sync/push', static function (): Response {
    $raw = file_get_contents('php://input');
    if (!is_string($raw) || strlen($raw) > 262144) {
        return Response::json(413, ['error' => 'payload_too_large']);
    }
    try {
        $command = json_decode($raw, true, 64, JSON_THROW_ON_ERROR);
        if (!is_array($command)) {
            return Response::json(422, ['error' => 'invalid_command']);
        }

        $db = Connection::connect();
        $headers = function_exists('getallheaders') ? getallheaders() : [];
        $authorization = $_SERVER['HTTP_AUTHORIZATION'] ?? $headers['Authorization'] ?? $headers['authorization'] ?? null;
        $principal = (new Authenticator($db))->authenticate(is_string($authorization) ? $authorization : null);
        if ($principal === null) {
            return Response::json(401, ['error' => 'unauthorized']);
        }

        return Response::json(200, (new SyncService($db))->push($principal, $command));
    } catch (JsonException) {
        return Response::json(400, ['error' => 'invalid_json']);
    } catch (RuntimeException $error) {
        $status = match ($error->getMessage()) {
            'workspace_forbidden' => 403,
            'unauthorized' => 401,
            'payload_too_large', 'payload_field_too_large', 'payload_complexity_exceeded' => 413,
            'operation_in_progress', 'idempotency_key_reused', 'sync_reference_unavailable' => 409,
            'invalid_command', 'invalid_cursor', 'unsupported_entity_payload', 'unknown_payload_field',
            'payload_identity_mismatch', 'invalid_payload_reference', 'missing_payload_relationship', 'invalid_payload_field_type',
            'invalid_payload_value', 'invalid_payload_key', 'missing_payload_field' => 422,
            default => 503,
        };
        $code = $status === 503 ? 'service_unavailable' : $error->getMessage();
        return Response::json($status, ['error' => $code]);
    } catch (Throwable) {
        return Response::json(503, ['error' => 'service_unavailable']);
    }
});

$router->post('/api/v1/sync/notes/bootstrap/preview', static function (): Response {
    $raw = file_get_contents('php://input');
    if (!is_string($raw) || strlen($raw) > 16384) {
        return Response::json(413, ['error' => 'payload_too_large']);
    }
    try {
        $input = json_decode($raw, true, 16, JSON_THROW_ON_ERROR);
        $workspaceId = is_array($input) ? ($input['workspace_id'] ?? null) : null;
        $noteIds = is_array($input) ? ($input['note_ids'] ?? null) : null;
        if (!is_string($workspaceId) || !is_array($noteIds)) {
            return Response::json(422, ['error' => 'invalid_command']);
        }

        $db = Connection::connect();
        $headers = function_exists('getallheaders') ? getallheaders() : [];
        $authorization = $_SERVER['HTTP_AUTHORIZATION'] ?? $headers['Authorization'] ?? $headers['authorization'] ?? null;
        $principal = (new Authenticator($db))->authenticate(is_string($authorization) ? $authorization : null);
        if ($principal === null) {
            return Response::json(401, ['error' => 'unauthorized']);
        }

        return Response::json(200, (new SyncService($db))->previewNoteBootstrap($principal, $workspaceId, $noteIds));
    } catch (JsonException) {
        return Response::json(400, ['error' => 'invalid_json']);
    } catch (RuntimeException $error) {
        $status = $error->getMessage() === 'workspace_forbidden' ? 403
            : ($error->getMessage() === 'invalid_command' ? 422 : 503);
        return Response::json($status, ['error' => $status === 503 ? 'service_unavailable' : $error->getMessage()]);
    } catch (Throwable) {
        return Response::json(503, ['error' => 'service_unavailable']);
    }
});

$router->get('/api/v1/sync/pull', static function (): Response {
    $workspaceId = $_GET['workspace_id'] ?? null;
    $cursor = filter_var($_GET['cursor'] ?? '0', FILTER_VALIDATE_INT);
    $limit = filter_var($_GET['limit'] ?? '50', FILTER_VALIDATE_INT);
    if (!is_string($workspaceId) || $cursor === false || $limit === false) {
        return Response::json(422, ['error' => 'invalid_cursor']);
    }

    try {
        $db = Connection::connect();
        $headers = function_exists('getallheaders') ? getallheaders() : [];
        $authorization = $_SERVER['HTTP_AUTHORIZATION'] ?? $headers['Authorization'] ?? $headers['authorization'] ?? null;
        $principal = (new Authenticator($db))->authenticate(is_string($authorization) ? $authorization : null);
        if ($principal === null) {
            return Response::json(401, ['error' => 'unauthorized']);
        }
        return Response::json(200, (new SyncService($db))->pull($principal, $workspaceId, $cursor, $limit));
    } catch (RuntimeException $error) {
        $status = match ($error->getMessage()) {
            'workspace_forbidden' => 403,
            'resync_required', 'cursor_ahead' => 409,
            default => 422,
        };
        return Response::json($status, ['error' => $error->getMessage()]);
    } catch (Throwable) {
        return Response::json(503, ['error' => 'service_unavailable']);
    }
});


$router->post('/api/v1/sync/acknowledge', static function (): Response {
    $raw = file_get_contents('php://input');
    if (!is_string($raw) || strlen($raw) > 4096) {
        return Response::json(413, ['error' => 'payload_too_large']);
    }
    try {
        $input = json_decode($raw, true, 16, JSON_THROW_ON_ERROR);
        $workspaceId = is_array($input) ? ($input['workspace_id'] ?? null) : null;
        $sequence = is_array($input) ? ($input['acknowledged_sequence'] ?? null) : null;
        if (!is_string($workspaceId) || !is_int($sequence)) {
            return Response::json(422, ['error' => 'invalid_acknowledgement']);
        }
        $db = Connection::connect();
        $headers = function_exists('getallheaders') ? getallheaders() : [];
        $authorization = $_SERVER['HTTP_AUTHORIZATION'] ?? $headers['Authorization'] ?? $headers['authorization'] ?? null;
        $principal = (new Authenticator($db))->authenticate(is_string($authorization) ? $authorization : null);
        if ($principal === null) {
            return Response::json(401, ['error' => 'unauthorized']);
        }
        return Response::json(200, (new SyncService($db))->acknowledgeCursor($principal, $workspaceId, $sequence));
    } catch (JsonException) {
        return Response::json(400, ['error' => 'invalid_json']);
    } catch (RuntimeException $error) {
        $status = match ($error->getMessage()) {
            'unauthorized' => 401,
            'workspace_forbidden' => 403,
            'acknowledgement_ahead', 'acknowledgement_regression' => 409,
            'invalid_acknowledgement' => 422,
            default => 503,
        };
        return Response::json($status, ['error' => $status === 503 ? 'service_unavailable' : $error->getMessage()]);
    } catch (Throwable) {
        return Response::json(503, ['error' => 'service_unavailable']);
    }
});

$router->post('/api/v1/sync/snapshot/create', static function (): Response {
    $raw = file_get_contents('php://input');
    if (!is_string($raw) || strlen($raw) > 4096) {
        return Response::json(413, ['error' => 'payload_too_large']);
    }
    try {
        $input = json_decode($raw, true, 16, JSON_THROW_ON_ERROR);
        $workspaceId = is_array($input) ? ($input['workspace_id'] ?? null) : null;
        $pageSize = is_array($input) ? ($input['page_size'] ?? 50) : 50;
        if (!is_string($workspaceId) || !is_int($pageSize)) {
            return Response::json(422, ['error' => 'invalid_snapshot_request']);
        }
        $db = Connection::connect();
        $headers = function_exists('getallheaders') ? getallheaders() : [];
        $authorization = $_SERVER['HTTP_AUTHORIZATION'] ?? $headers['Authorization'] ?? $headers['authorization'] ?? null;
        $principal = (new Authenticator($db))->authenticate(is_string($authorization) ? $authorization : null);
        if ($principal === null) {
            return Response::json(401, ['error' => 'unauthorized']);
        }
        return Response::json(201, (new SyncService($db))->createSnapshot($principal, $workspaceId, $pageSize));
    } catch (JsonException) {
        return Response::json(400, ['error' => 'invalid_json']);
    } catch (RuntimeException $error) {
        $status = match ($error->getMessage()) {
            'unauthorized' => 401,
            'workspace_forbidden' => 403,
            'snapshot_limit_exceeded' => 413,
            'invalid_snapshot_request' => 422,
            default => 503,
        };
        return Response::json($status, ['error' => $status === 503 ? 'snapshot_unavailable' : $error->getMessage()]);
    } catch (Throwable) {
        return Response::json(503, ['error' => 'service_unavailable']);
    }
});

$router->get('/api/v1/sync/snapshot/page', static function (): Response {
    $sessionId = $_GET['session_id'] ?? null;
    $pageIndex = filter_var($_GET['page'] ?? '0', FILTER_VALIDATE_INT);
    $headers = function_exists('getallheaders') ? getallheaders() : [];
    $snapshotToken = $_SERVER['HTTP_X_SNAPSHOT_TOKEN'] ?? $headers['X-Snapshot-Token'] ?? $headers['x-snapshot-token'] ?? null;
    if (!is_string($sessionId) || $pageIndex === false || !is_string($snapshotToken)) {
        return Response::json(422, ['error' => 'invalid_snapshot_page']);
    }
    try {
        $db = Connection::connect();
        $authorization = $_SERVER['HTTP_AUTHORIZATION'] ?? $headers['Authorization'] ?? $headers['authorization'] ?? null;
        $principal = (new Authenticator($db))->authenticate(is_string($authorization) ? $authorization : null);
        if ($principal === null) {
            return Response::json(401, ['error' => 'unauthorized']);
        }
        return Response::json(200, (new SyncService($db))->snapshotPage($principal, $sessionId, $snapshotToken, $pageIndex));
    } catch (RuntimeException $error) {
        $status = match ($error->getMessage()) {
            'unauthorized' => 401,
            'workspace_forbidden' => 403,
            'snapshot_expired', 'snapshot_session_inactive' => 410,
            'invalid_snapshot_session' => 404,
            default => 422,
        };
        return Response::json($status, ['error' => $error->getMessage()]);
    } catch (Throwable) {
        return Response::json(503, ['error' => 'service_unavailable']);
    }
});

$router->post('/api/v1/sync/snapshot/finish', static function (): Response {
    $raw = file_get_contents('php://input');
    if (!is_string($raw) || strlen($raw) > 4096) {
        return Response::json(413, ['error' => 'payload_too_large']);
    }
    try {
        $input = json_decode($raw, true, 16, JSON_THROW_ON_ERROR);
        $sessionId = is_array($input) ? ($input['session_id'] ?? null) : null;
        $snapshotToken = is_array($input) ? ($input['snapshot_token'] ?? null) : null;
        $abort = is_array($input) ? ($input['abort'] ?? false) : false;
        if (!is_string($sessionId) || !is_string($snapshotToken) || !is_bool($abort)) {
            return Response::json(422, ['error' => 'invalid_snapshot_session']);
        }
        $db = Connection::connect();
        $headers = function_exists('getallheaders') ? getallheaders() : [];
        $authorization = $_SERVER['HTTP_AUTHORIZATION'] ?? $headers['Authorization'] ?? $headers['authorization'] ?? null;
        $principal = (new Authenticator($db))->authenticate(is_string($authorization) ? $authorization : null);
        if ($principal === null) {
            return Response::json(401, ['error' => 'unauthorized']);
        }
        return Response::json(200, (new SyncService($db))->finishSnapshot($principal, $sessionId, $snapshotToken, $abort));
    } catch (JsonException) {
        return Response::json(400, ['error' => 'invalid_json']);
    } catch (RuntimeException $error) {
        $status = match ($error->getMessage()) {
            'unauthorized' => 401,
            'workspace_forbidden' => 403,
            'snapshot_expired', 'snapshot_session_inactive' => 410,
            'invalid_snapshot_session' => 404,
            default => 422,
        };
        return Response::json($status, ['error' => $error->getMessage()]);
    } catch (Throwable) {
        return Response::json(503, ['error' => 'service_unavailable']);
    }
});

$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
$path = is_string($path) ? $path : '/';
$handler = $router->resolve($_SERVER['REQUEST_METHOD'] ?? 'GET', $path);

if ($handler === null) {
    Response::json(404, ['error' => 'not_found'])->send();
}

$handler()->send();
