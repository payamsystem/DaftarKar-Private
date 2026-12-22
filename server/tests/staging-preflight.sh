#!/usr/bin/env bash
set -euo pipefail

script="server/bin/staging-preflight.php"
base_env=(env -i "PATH=$PATH")

expect_failure() {
  local label="$1"
  shift
  if "${base_env[@]}" "$@" php "$script" >/dev/null 2>&1; then
    echo "FAIL: $label unexpectedly passed" >&2
    exit 1
  fi
  echo "PASS: $label is rejected"
}

expect_failure "missing configuration"
expect_failure "short rate-limit secret" DB_HOST=localhost DB_NAME=daftarkar DB_USER=daftarkar DB_PASSWORD=test AUTH_RATE_LIMIT_SECRET=short APP_WEB_ORIGIN=https://staging.example.test MAIL_FROM=staging@example.test ACCOUNT_DELETION_GRACE_DAYS=30
expect_failure "non-HTTPS web origin" DB_HOST=localhost DB_NAME=daftarkar DB_USER=daftarkar DB_PASSWORD=test AUTH_RATE_LIMIT_SECRET=01234567890123456789012345678901 APP_WEB_ORIGIN=http://staging.example.test MAIL_FROM=staging@example.test ACCOUNT_DELETION_GRACE_DAYS=30
expect_failure "web origin with path" DB_HOST=localhost DB_NAME=daftarkar DB_USER=daftarkar DB_PASSWORD=test AUTH_RATE_LIMIT_SECRET=01234567890123456789012345678901 APP_WEB_ORIGIN=https://staging.example.test/app MAIL_FROM=staging@example.test ACCOUNT_DELETION_GRACE_DAYS=30
expect_failure "invalid deletion grace period" DB_HOST=localhost DB_NAME=daftarkar DB_USER=daftarkar DB_PASSWORD=test AUTH_RATE_LIMIT_SECRET=01234567890123456789012345678901 APP_WEB_ORIGIN=https://staging.example.test MAIL_FROM=staging@example.test ACCOUNT_DELETION_GRACE_DAYS=0

"${base_env[@]}" DB_HOST=localhost DB_NAME=daftarkar DB_USER=daftarkar DB_PASSWORD=test AUTH_RATE_LIMIT_SECRET=01234567890123456789012345678901 APP_WEB_ORIGIN=https://staging.example.test MAIL_FROM=staging@example.test ACCOUNT_DELETION_GRACE_DAYS=30 php "$script"
echo "PASS: staging preflight configuration tests completed."
