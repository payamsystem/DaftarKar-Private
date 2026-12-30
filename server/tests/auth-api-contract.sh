#!/usr/bin/env bash
set -euo pipefail

test -s server/src/Auth/AuthService.php
test -s server/migrations/004_auth_refresh_rotation.sql
test -s server/migrations/005_account_verification_recovery.sql
test -s server/src/Auth/AccountSecurityService.php
test -s server/src/Auth/AccountMailer.php
test -s server/src/Auth/NetworkRateLimiter.php
test -s server/src/Auth/AuditLogger.php
test -s server/src/Auth/WebSessionCookies.php
test -s server/src/Http/Cors.php
test -s server/src/Account/AccountExportService.php
test -s server/src/Account/AccountDeletionService.php
test -s server/migrations/007_account_deletion_lifecycle.sql
test -s server/migrations/006_auth_network_limits_audit.sql
test -s server/migrations/010_account_profile_email_change.sql

grep -Fq 'password_hash($password, PASSWORD_DEFAULT)' server/src/Auth/AuthService.php
grep -Fq 'password_verify($password, $hash)' server/src/Auth/AuthService.php
grep -q 'password_needs_rehash' server/src/Auth/AuthService.php
grep -q 'random_bytes(32)' server/src/Auth/AuthService.php
grep -Fq "hash('sha256'" server/src/Auth/AuthService.php
grep -q 'refresh_token_reuse_detected' server/src/Auth/AuthService.php
grep -q 'rateSubjectHash' server/src/Auth/AuthService.php
grep -q 'AUTH_RATE_LIMIT_SECRET' server/src/Auth/AuthService.php
grep -q 'auth_refresh_tokens' server/src/Auth/AuthService.php
grep -q 'revokeDevice' server/src/Auth/AuthService.php
grep -q 'auth_refresh_tokens' server/migrations/004_auth_refresh_rotation.sql
grep -q 'auth_rate_limits' server/migrations/004_auth_refresh_rotation.sql
grep -q 'account_action_tokens' server/migrations/005_account_verification_recovery.sql
grep -q 'pending_email' server/src/Auth/AuthService.php
grep -q 'email_verified_at IS NOT NULL' server/src/Auth/Authenticator.php
grep -q 'resetPassword' server/src/Auth/AccountSecurityService.php
grep -q 'changePassword' server/src/Auth/AccountSecurityService.php
grep -q 'auth.password_change' server/src/Auth/AccountSecurityService.php
grep -q 'auth/password/change' server/public/index.php
grep -q 'account/security-events' server/public/index.php
grep -q 'verifyEmail' server/src/Auth/AccountSecurityService.php
grep -q 'requestEmailChange' server/src/Auth/AccountSecurityService.php
grep -q 'updateProfile' server/src/Auth/AccountSecurityService.php
grep -q 'email_change' server/src/Auth/AccountSecurityService.php
grep -q 'display_name' server/src/Auth/AccountSecurityService.php
grep -q 'NetworkRateLimiter' server/src/Auth/AuthService.php
grep -q 'auth.login' server/src/Auth/AuthService.php
grep -q 'auth_audit_events' server/src/Auth/AuditLogger.php
grep -qi 'httponly' server/src/Auth/WebSessionCookies.php
grep -qi 'samesite' server/src/Auth/WebSessionCookies.php
grep -q 'HTTP_ORIGIN' server/src/Auth/WebSessionCookies.php
grep -q 'HTTP_X_CSRF_TOKEN' server/src/Auth/WebSessionCookies.php
grep -q "same-site" server/src/Auth/WebSessionCookies.php
grep -q 'Access-Control-Allow-Credentials' server/src/Http/Cors.php
grep -q 'APP_WEB_ORIGIN' server/src/Http/Cors.php
grep -q "http://tauri.localhost" server/src/Http/Cors.php
grep -q "tauri://localhost" server/src/Http/Cors.php
grep -q 'isNativeOrigin' server/src/Http/Cors.php
grep -q "'/api/v1/auth/csrf'" server/public/index.php
grep -q 'WebSessionCookies::assertCsrf' server/public/index.php
grep -Fq "unset(\$result['refresh_token'])" server/public/index.php
grep -q 'REMOTE_ADDR' server/public/index.php
! grep -q 'HTTP_X_FORWARDED_FOR' server/public/index.php
grep -q 'auth_audit_events' server/migrations/006_auth_network_limits_audit.sql

grep -q 'AccountExportService' server/public/index.php
grep -q 'AccountDeletionService' server/public/index.php
grep -q 'ACCOUNT_DELETION_GRACE_DAYS' server/src/Account/AccountDeletionService.php
grep -q 'workspace_ownership_transfer_required' server/src/Account/AccountDeletionService.php
grep -q 'account_delete_confirm' server/src/Account/AccountDeletionService.php
grep -q 'account_delete_cancel' server/src/Account/AccountDeletionService.php
for route in '/api/v1/account/deletion/request' '/api/v1/account/deletion/confirm' '/api/v1/account/deletion/cancel' '/api/v1/account/export' '/api/v1/auth/register' '/api/v1/auth/login' '/api/v1/auth/refresh' '/api/v1/auth/logout' '/api/v1/auth/devices' '/api/v1/auth/devices/revoke' '/api/v1/auth/verify-email' '/api/v1/auth/resend-verification' '/api/v1/auth/password/forgot' '/api/v1/auth/password/reset' '/api/v1/auth/password/change' '/api/v1/account/security-events' '/api/v1/account/profile' '/api/v1/account/profile/update' '/api/v1/account/email/change'; do
  grep -Fq "$route" server/public/index.php
done

echo "PASS: authentication and device-enrollment contract invariants"
