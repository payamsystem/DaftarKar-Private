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
use DaftarKar\Http\Router;
use DaftarKar\Sync\SyncService;

require_once __DIR__ . '/../src/Account/AccountExportService.php';
require_once __DIR__ . '/../src/Account/AccountDeletionService.php';
require_once __DIR__ . '/../src/Http/Response.php';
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

$router = new Router();

function requestClientIp(): string
{
    $ip = $_SERVER['REMOTE_ADDR'] ?? null;
    if (!is_string($ip) || filter_var($ip, FILTER_VALIDATE_IP) === false) {
        throw new RuntimeException('client_ip_unavailable');
    }
    return $ip;
}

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
        (new AccountSecurityService(Connection::connect(), null, requestClientIp()))->verifyEmail($token);
        return Response::json(200, ['status' => 'email_verified']);
    } catch (JsonException) {
        return Response::json(400, ['error' => 'invalid_json']);
    } catch (RuntimeException $error) {
        return Response::json($error->getMessage() === 'rate_limited' ? 429 : ($error->getMessage() === 'invalid_or_expired_token' ? 422 : 503), ['error' => $error->getMessage() === 'invalid_or_expired_token' ? 'invalid_or_expired_token' : ($error->getMessage() === 'rate_limited' ? 'rate_limited' : 'service_unavailable')]);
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
            'payload_too_large' => 413,
            'operation_in_progress', 'idempotency_key_reused' => 409,
            'invalid_command', 'invalid_cursor' => 422,
            default => 503,
        };
        $code = $status === 503 ? 'service_unavailable' : $error->getMessage();
        return Response::json($status, ['error' => $code]);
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

$router->post('/api/v1/sync/snapshot', static function (): Response {
    $raw = file_get_contents('php://input');
    if (!is_string($raw) || strlen($raw) > 4096) {
        return Response::json(413, ['error' => 'payload_too_large']);
    }
    try {
        $body = json_decode($raw, true, 16, JSON_THROW_ON_ERROR);
        $workspaceId = is_array($body) ? ($body['workspace_id'] ?? null) : null;
        if (!is_string($workspaceId)) {
            return Response::json(422, ['error' => 'invalid_snapshot']);
        }
        $db = Connection::connect();
        $headers = function_exists('getallheaders') ? getallheaders() : [];
        $authorization = $_SERVER['HTTP_AUTHORIZATION'] ?? $headers['Authorization'] ?? $headers['authorization'] ?? null;
        $principal = (new Authenticator($db))->authenticate(is_string($authorization) ? $authorization : null);
        if ($principal === null) {
            return Response::json(401, ['error' => 'unauthorized']);
        }
        return Response::json(201, (new SyncService($db))->beginSnapshot($principal, $workspaceId));
    } catch (JsonException) {
        return Response::json(400, ['error' => 'invalid_json']);
    } catch (RuntimeException $error) {
        $status = match ($error->getMessage()) {
            'workspace_forbidden' => 403,
            'unauthorized' => 401,
            'snapshot_too_large' => 413,
            'snapshot_limit_reached' => 429,
            'invalid_snapshot' => 422,
            default => 503,
        };
        $code = $status === 503 ? 'service_unavailable' : $error->getMessage();
        return Response::json($status, ['error' => $code]);
    } catch (Throwable) {
        return Response::json(503, ['error' => 'service_unavailable']);
    }
});

$router->get('/api/v1/sync/snapshot', static function (): Response {
    $workspaceId = $_GET['workspace_id'] ?? null;
    $snapshotId = $_GET['snapshot_id'] ?? null;
    $offset = filter_var($_GET['offset'] ?? '0', FILTER_VALIDATE_INT);
    $limit = filter_var($_GET['limit'] ?? '100', FILTER_VALIDATE_INT);
    if (!is_string($workspaceId) || !is_string($snapshotId) || $offset === false || $limit === false) {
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
        return Response::json(200, (new SyncService($db))->snapshotPage($principal, $workspaceId, $snapshotId, $offset, $limit));
    } catch (RuntimeException $error) {
        $status = match ($error->getMessage()) {
            'workspace_forbidden' => 403,
            'unauthorized' => 401,
            'snapshot_not_found' => 404,
            'invalid_cursor' => 422,
            default => 503,
        };
        $code = $status === 503 ? 'service_unavailable' : $error->getMessage();
        return Response::json($status, ['error' => $code]);
    } catch (Throwable) {
        return Response::json(503, ['error' => 'service_unavailable']);
    }
});

$router->post('/api/v1/sync/snapshot/complete', static function (): Response {
    return syncSnapshotTerminalResponse('completed');
});

$router->post('/api/v1/sync/snapshot/abort', static function (): Response {
    return syncSnapshotTerminalResponse('aborted');
});

function syncSnapshotTerminalResponse(string $action): Response
{
    $raw = file_get_contents('php://input');
    if (!is_string($raw) || strlen($raw) > 4096) {
        return Response::json(413, ['error' => 'payload_too_large']);
    }
    try {
        $body = json_decode($raw, true, 16, JSON_THROW_ON_ERROR);
        $workspaceId = is_array($body) ? ($body['workspace_id'] ?? null) : null;
        $snapshotId = is_array($body) ? ($body['snapshot_id'] ?? null) : null;
        if (!is_string($workspaceId) || !is_string($snapshotId)) {
            return Response::json(422, ['error' => 'invalid_snapshot']);
        }
        $db = Connection::connect();
        $headers = function_exists('getallheaders') ? getallheaders() : [];
        $authorization = $_SERVER['HTTP_AUTHORIZATION'] ?? $headers['Authorization'] ?? $headers['authorization'] ?? null;
        $principal = (new Authenticator($db))->authenticate(is_string($authorization) ? $authorization : null);
        if ($principal === null) {
            return Response::json(401, ['error' => 'unauthorized']);
        }
        $service = new SyncService($db);
        $result = $action === 'completed'
            ? $service->completeSnapshot($principal, $workspaceId, $snapshotId)
            : $service->abortSnapshot($principal, $workspaceId, $snapshotId);
        return Response::json(200, $result);
    } catch (JsonException) {
        return Response::json(400, ['error' => 'invalid_json']);
    } catch (RuntimeException $error) {
        $status = match ($error->getMessage()) {
            'workspace_forbidden' => 403,
            'unauthorized' => 401,
            'snapshot_not_found' => 404,
            'invalid_snapshot' => 422,
            default => 503,
        };
        $code = $status === 503 ? 'service_unavailable' : $error->getMessage();
        return Response::json($status, ['error' => $code]);
    } catch (Throwable) {
        return Response::json(503, ['error' => 'service_unavailable']);
    }
}

$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
$path = is_string($path) ? $path : '/';
$handler = $router->resolve($_SERVER['REQUEST_METHOD'] ?? 'GET', $path);

if ($handler === null) {
    Response::json(404, ['error' => 'not_found'])->send();
}

$handler()->send();
