#!/usr/bin/env bash
set -euo pipefail

repo_root="$(git -C "$(dirname "${BASH_SOURCE[0]}")/../.." rev-parse --show-toplevel)"
server_root="$repo_root/server"
output_path="${1:-$repo_root/dist/daftarkar-api-cpanel.zip}"

if ! command -v zip >/dev/null 2>&1 || ! command -v unzip >/dev/null 2>&1; then
  echo "ERROR: zip and unzip are required." >&2
  exit 2
fi

if [[ -n "$(git -C "$repo_root" status --porcelain)" ]]; then
  echo "ERROR: refusing to package a dirty worktree; commit or stash changes first." >&2
  exit 2
fi

for required in public/index.php public/.htaccess src migrations bin/staging-preflight.php README.md; do
  if [[ ! -e "$server_root/$required" ]]; then
    echo "ERROR: required deployment input is missing: server/$required" >&2
    exit 2
  fi
done

output_dir="$(dirname "$output_path")"
mkdir -p "$output_dir"
output_path="$(cd "$output_dir" && pwd)/$(basename "$output_path")"
tmp_dir="$(mktemp -d)"
trap 'rm -rf "$tmp_dir"' EXIT
package_root="$tmp_dir/daftarkar-api"
mkdir -p "$package_root/server"

for item in public src migrations bin; do
  cp -a "$server_root/$item" "$package_root/server/$item"
done
cp "$server_root/README.md" "$package_root/server/README.md"

# Secrets, local configuration, keys and backups must never enter a deployment archive.
if find "$package_root" -type f \(
  -name '.env' -o -name '.env.*' -o -name '*.pem' -o -name '*.key' \
  -o -name '*.p12' -o -name '*.pfx' -o -name 'id_rsa' \
  -o -name '*.sql.gz' -o -name '*.dump' -o -name '*.bak' \
\) -print -quit | grep -q .; then
  echo "ERROR: secret-like or backup file detected; package was not created." >&2
  exit 2
fi

source_sha="$(git -C "$repo_root" rev-parse HEAD)"
cat > "$package_root/DEPLOYMENT-MANIFEST.txt" <<MANIFEST
DaftarKar cPanel API deployment package
Source commit: $source_sha
Minimum PHP: 8.2
Required PHP extension: pdo_mysql
Document root: daftarkar-api/server/public
Private paths: daftarkar-api/server/src, migrations, bin
Migrations are NOT executed by this package.
No environment files, credentials, backups, tests or Git metadata are included.
MANIFEST

(
  cd "$package_root"
  find server -type f -print0 | sort -z | xargs -0 sha256sum > SHA256SUMS.txt
)

rm -f "$output_path"
(
  cd "$tmp_dir"
  zip -qr "$output_path" daftarkar-api
)

unzip -tq "$output_path" >/dev/null
echo "Created cPanel package: $output_path"
echo "Source commit: $source_sha"
echo "Document root inside archive: daftarkar-api/server/public"
echo "No deployment or database migration was performed."
