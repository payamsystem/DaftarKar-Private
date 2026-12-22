#!/usr/bin/env bash
set -euo pipefail

repo_root="$(git -C "$(dirname "${BASH_SOURCE[0]}")/../.." rev-parse --show-toplevel)"
tmp_dir="$(mktemp -d)"
trap 'rm -rf "$tmp_dir"' EXIT
archive="$tmp_dir/daftarkar-api-cpanel.zip"

bash "$repo_root/server/bin/build-cpanel-package.sh" "$archive"
unzip -tq "$archive" >/dev/null
entries="$(unzip -Z1 "$archive")"

require_entry() {
  if ! grep -Fxq "$1" <<<"$entries"; then
    echo "FAIL: package is missing $1" >&2
    exit 1
  fi
}

reject_pattern() {
  if grep -Eq "$1" <<<"$entries"; then
    echo "FAIL: package contains forbidden path matching $1" >&2
    exit 1
  fi
}

require_entry "daftarkar-api/server/public/index.php"
require_entry "daftarkar-api/server/public/.htaccess"
require_entry "daftarkar-api/server/src/Http/Cors.php"
require_entry "daftarkar-api/server/migrations/009_sync_snapshot_sessions.sql"
require_entry "daftarkar-api/server/bin/staging-preflight.php"
require_entry "daftarkar-api/DEPLOYMENT-MANIFEST.txt"
require_entry "daftarkar-api/SHA256SUMS.txt"

reject_pattern '(^|/)tests?(/|$)'
reject_pattern '(^|/)docs?(/|$)'
reject_pattern '(^|/)\.git(/|$)'
reject_pattern '(^|/)(\.env($|\.)|[^/]+\.(pem|key|p12|pfx|sql\.gz|dump|bak)$)'

echo "PASS: cPanel package layout, required files and secret/test exclusions"
