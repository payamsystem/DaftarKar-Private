#!/usr/bin/env bash
set -euo pipefail

base_url="http://127.0.0.1:8080"
server_log="$(mktemp)"
response_body="$(mktemp)"
server_pid=""

cleanup() {
  if [[ -n "$server_pid" ]]; then
    kill "$server_pid" 2>/dev/null || true
    wait "$server_pid" 2>/dev/null || true
  fi
  rm -f "$server_log" "$response_body"
}
trap cleanup EXIT

APP_WEB_ORIGIN="https://app.example.test" php -S 127.0.0.1:8080 -t server/public server/public/index.php >"$server_log" 2>&1 &
server_pid="$!"

fail() {
  echo "FAIL: $*" >&2
  cat "$server_log" >&2 || true
  exit 1
}

request() {
  local expected="$1"
  local method="$2"
  local path="$3"
  local payload="${4-}"
  local status

  if [[ "$method" == "GET" ]]; then
    status="$(curl --silent --show-error --output "$response_body" --write-out '%{http_code}' "$base_url$path")" || fail "HTTP request failed: $path"
  else
    status="$(curl --silent --show-error --output "$response_body" --write-out '%{http_code}' \
      --request "$method" --header 'Content-Type: application/json' --data "$payload" "$base_url$path")" || fail "HTTP request failed: $path"
  fi

  if [[ "$status" != "$expected" ]]; then
    cat "$response_body" >&2 || true
    fail "$method $path returned HTTP $status; expected $expected"
  fi
  echo "PASS: $method $path -> $status"
}

ready=0
for _ in $(seq 1 30); do
  if curl --silent --fail "$base_url/api/v1/health" --output "$response_body"; then
    ready=1
    break
  fi
  sleep 1
done
[[ "$ready" == "1" ]] || fail "ephemeral API did not become ready"

grep -q '"status":"ok"' "$response_body" || fail "health response is not healthy"
grep -q '"database":"ok"' "$response_body" || fail "health response does not confirm MariaDB"

preflight_headers="$(curl --silent --show-error --dump-header - --output /dev/null \
  --request OPTIONS "$base_url/api/v1/auth/refresh" \
  --header 'Origin: https://app.example.test' \
  --header 'Access-Control-Request-Method: POST' \
  --header 'Access-Control-Request-Headers: content-type,x-csrf-token')"
grep -qi '^Access-Control-Allow-Origin: https://app.example.test' <<<"$preflight_headers" || fail "CORS preflight did not allow the configured Web origin"
grep -qi '^Access-Control-Allow-Credentials: true' <<<"$preflight_headers" || fail "CORS preflight did not allow credentialed cookies"
grep -qi '^Access-Control-Allow-Methods: .*POST' <<<"$preflight_headers" || fail "CORS preflight did not allow POST"
echo "PASS: credentialed CORS preflight accepts the exact Web origin"

native_preflight_headers="$(curl --silent --show-error --dump-header - --output /dev/null \
  --request OPTIONS "$base_url/api/v1/auth/login" \
  --header 'Origin: http://tauri.localhost' \
  --header 'Access-Control-Request-Method: POST' \
  --header 'Access-Control-Request-Headers: authorization,content-type')"
grep -qi '^Access-Control-Allow-Origin: http://tauri.localhost' <<<"$native_preflight_headers" || fail "CORS preflight did not allow the exact Tauri WebView origin"
if grep -qi '^Access-Control-Allow-Credentials: true' <<<"$native_preflight_headers"; then
  fail "Native Bearer-token origin must not receive cookie credentials"
fi
echo "PASS: native Tauri origin is allowed without cookie credentials"

ios_preflight_headers="$(curl --silent --show-error --dump-header - --output /dev/null \
  --request OPTIONS "$base_url/api/v1/auth/login" \
  --header 'Origin: tauri://localhost' \
  --header 'Access-Control-Request-Method: POST' \
  --header 'Access-Control-Request-Headers: authorization,content-type')"
grep -qi '^Access-Control-Allow-Origin: tauri://localhost' <<<"$ios_preflight_headers" || fail "CORS preflight did not allow the exact Apple Tauri origin"
if grep -qi '^Access-Control-Allow-Credentials: true' <<<"$ios_preflight_headers"; then
  fail "Native Apple origin must not receive cookie credentials"
fi
echo "PASS: Apple Tauri origin is allowed without cookie credentials"

rejected_native_status="$(curl --silent --show-error --output /dev/null --write-out '%{http_code}' \
  --request OPTIONS "$base_url/api/v1/auth/login" \
  --header 'Origin: http://tauri.localhost.evil.example' \
  --header 'Access-Control-Request-Method: POST')"
[[ "$rejected_native_status" == "403" ]] || fail "CORS accepted an unlisted native-like origin (HTTP $rejected_native_status)"
echo "PASS: unlisted native-like origins are rejected"

csrf_status="$(curl --silent --show-error --output "$response_body" --write-out '%{http_code}' \
  "$base_url/api/v1/auth/csrf" --header 'Origin: https://app.example.test' --header 'Sec-Fetch-Site: same-site')"
[[ "$csrf_status" == "200" ]] || fail "same-site CSRF bootstrap returned HTTP $csrf_status"
grep -Eq '"csrf_token":"[a-f0-9]{64}"' "$response_body" || fail "CSRF bootstrap did not return a valid token"
echo "PASS: same-site Web origin can bootstrap its in-memory CSRF token"

blocked_status="$(curl --silent --show-error --output "$response_body" --write-out '%{http_code}' \
  "$base_url/api/v1/health" --header 'Origin: https://attacker.example.test')"
[[ "$blocked_status" == "403" ]] || fail "unapproved Origin returned HTTP $blocked_status; expected 403"
echo "PASS: unapproved browser Origin is rejected"

request 404 GET /api/v1/not-a-route
request 400 POST /api/v1/sync/push '{invalid-json'
request 401 POST /api/v1/sync/push '{"workspace_id":"00000000-0000-4000-8000-000000000001","operation_id":"00000000-0000-4000-8000-000000000002","schema_version":1,"entity_type":"note","entity_id":"00000000-0000-4000-8000-000000000003","base_revision":0,"deleted":false,"payload":{"title":"unauthorized"}}'
request 401 GET '/api/v1/sync/pull?workspace_id=00000000-0000-4000-8000-000000000001&cursor=0&limit=50'
request 401 POST /api/v1/sync/snapshot/create '{"workspace_id":"00000000-0000-4000-8000-000000000001","page_size":50}'

echo "PASS: ephemeral HTTP API acceptance completed against disposable MariaDB."
