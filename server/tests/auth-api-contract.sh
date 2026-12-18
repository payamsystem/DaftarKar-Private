#!/usr/bin/env bash
set -euo pipefail

test -s server/src/Auth/AuthService.php
test -s server/migrations/004_auth_refresh_rotation.sql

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

for route in '/api/v1/auth/register' '/api/v1/auth/login' '/api/v1/auth/refresh' '/api/v1/auth/logout' '/api/v1/auth/devices' '/api/v1/auth/devices/revoke'; do
  grep -Fq "$route" server/public/index.php
done

echo "PASS: authentication and device-enrollment contract invariants"
