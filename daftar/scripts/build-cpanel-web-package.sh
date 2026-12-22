#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

npm run build

DIST="$ROOT/dist"
PACKAGE_DIR="$ROOT/artifacts"
PACKAGE="$PACKAGE_DIR/daftarkar-web-cpanel.zip"

test -s "$DIST/index.html"
test -s "$DIST/.htaccess"
test -s "$DIST/manifest.webmanifest" || test -s "$DIST/manifest.json"

mkdir -p "$PACKAGE_DIR"
rm -f "$PACKAGE"
(
  cd "$DIST"
  zip -qr "$PACKAGE" .
)

unzip -t "$PACKAGE" >/dev/null
if unzip -Z1 "$PACKAGE" | grep -Eq '(^|/)\.env([.]|$)|(^|/)\.git(/|$)|(^|/)(id_rsa|.*[.]pem|.*[.]p12|.*[.]pfx)$'; then
  echo "Refusing to publish an archive containing secrets or repository metadata." >&2
  exit 1
fi

sha256sum "$PACKAGE" > "$PACKAGE.sha256"
echo "Created: $PACKAGE"
