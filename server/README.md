# DaftarKar PHP API and Sync pilot

This is a cPanel-compatible PHP REST API foundation for the backend and Sync pilot.

## Runtime and deployment

- PHP 8.2 or newer.
- MySQL/MariaDB with InnoDB and `utf8mb4`.
- HTTPS is mandatory.
- Point the document root at `server/public`. Keep `server/src`, `server/migrations`, and configuration outside the public document root.
- No Node process, queue worker, WebSocket server, or SSH access is required at runtime.

Configure `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` and optional `DB_PORT`, or provide `DB_DSN`. Set `AUTH_RATE_LIMIT_SECRET` to a random secret of at least 32 bytes; it HMAC-protects rate-limit subject identifiers and audit IP values. For Web cookie sessions, set `APP_WEB_ORIGIN` to the exact HTTPS origin (scheme + host + optional non-default port) serving the Web app, for example `https://app.psqh.ir`; do not include a path. Web login fails closed if this value is absent or the request Origin does not match. Configure `MAIL_FROM` as a valid address on a domain whose SPF/DKIM/DMARC records are configured; optionally set an ASCII `MAIL_FROM_NAME`. The default transport uses PHP `mail()` and the host's local mail transfer agent (on cPanel, normally Exim); a successful return means accepted by that local transport, not proof of inbox delivery. Verify delivery and bounce handling before production. Never commit credentials or secrets. If cPanel has no environment-variable UI, the front controller can load `private-config/bootstrap.php` from a sibling directory beside `server/`; see [the permanent cPanel deployment guide](docs/API_CPANEL_PERMANENT_DEPLOYMENT.md) for the exact secure layout and PHP array format. Keep that file outside the document root and out of Git.

## API routes

### `GET /api/v1/health`

Returns a generic service/database status. It never returns connection details or exception text.

### Account deletion lifecycle

- `POST /api/v1/account/deletion/request` — authenticated Bearer access token plus current password; sends a one-time email confirmation code. Existing sessions remain active until email confirmation.
- `POST /api/v1/account/deletion/confirm` — accepts the confirmation code. Requires `ACCOUNT_DELETION_GRACE_DAYS` to be explicitly configured (integer 1–3650); the selected value is snapshotted on each request, and there is no implicit production default. On confirmation, account status becomes `deletion_pending`, all sessions/access tokens are revoked; device identifiers remain non-authorizing metadata while the account is pending, and a separate one-time cancellation code is emailed valid until the purge actually completes.
- `POST /api/v1/account/deletion/cancel` — accepts the cancellation code until the purge actually completes. Restores account status to `active` if purge has not actually completed, even if the scheduled time has passed; it does not restore revoked sessions, so the user must log in again.
- Expired unconfirmed requests are closed and can be re-requested. Deletion requests are blocked when the account owns an active workspace with other active members; ownership transfer must be implemented and completed first.
- This milestone does **not** purge users, workspaces, records, Sync history, devices or audit data. No purge runner/cron is present. The scheduled timestamp is a policy gate for a later separately reviewed purge implementation; no destructive action is triggered automatically.

### `GET /api/v1/account/export`

Requires `Authorization: Bearer <opaque-access-token>`. Returns a versioned JSON export for the authenticated account, its own device metadata (never device keys), current records and conflict snapshots in active workspaces where the account has active membership. Shared workspace records are included because they are available to that member through the Sync access model; other members' personal identity data is not included. Credentials, sessions, token hashes, audit/rate-limit metadata, internal Sync cursors/operation provenance and unmanaged external attachments are excluded. The response is `Cache-Control: no-store`, audited as `account.export_requested`, and bounded to 100 active workspaces, 10,000 records/conflict snapshots combined and 8 MiB of stored payloads. Oversized exports fail with HTTP 413 rather than returning a partial archive. Format identifier: `daftarkar-account-export`, version 1. This API exports server-side Sync data only; local-only data that has not been uploaded to Sync, and unmanaged external attachments, are not included.

### `POST /api/v1/sync/push`

Requires `Authorization: Bearer <opaque-access-token>`. JSON body:

```json
{
  "workspace_id": "UUID",
  "operation_id": "UUID",
  "schema_version": 1,
  "entity_type": "note",
  "entity_id": "UUID",
  "base_revision": 0,
  "deleted": false,
  "payload": {"title": "Example"}
}
```

Pilot entity allowlist is intentionally limited to `note`, `task`, and `contact`. Financial entities are not accepted. The request is bounded to 256 KiB. Repeating the same operation ID with the same canonical request returns the saved result; reusing it with different content returns HTTP 409.

### `GET /api/v1/sync/pull?workspace_id=UUID&cursor=0&limit=50`

Requires the same bearer authentication. Returns ordered change batches and a `next_cursor`. Clients must only persist the cursor after applying the complete returned batch successfully in their local transaction.

## Authentication and device lifecycle

The current branch adds these routes:

- `POST /api/v1/auth/register`: creates a pending account, default owner workspace and initial device; sends an email verification code and does not issue a session.
- `POST /api/v1/auth/login`: verifies credentials and enrolls/updates the supplied device. For `platform=web`, the refresh token is returned only in an `HttpOnly; Secure; SameSite=Strict` host-only cookie scoped to `/api/v1/auth`; the JSON response contains only the short-lived access token and account context. Native clients still receive the refresh token once in the JSON API response, but the DaftarKar client now persists it through the platform OS credential store: Windows Credential Manager, macOS Keychain, Linux Secret Service, Android Keystore/encrypted SharedPreferences and iOS Protected Keychain. Signed-device/runtime acceptance remains pending.
- `POST /api/v1/auth/refresh`: rotates the access and refresh tokens. Web requests use the HttpOnly cookie plus a matching `X-CSRF-Token` double-submit cookie/header and exact `Origin` validation; native requests continue to submit the refresh token in JSON. Refresh tokens are single-use; replay revokes the session.
- `POST /api/v1/auth/logout`: revokes the current session.
- `GET /api/v1/auth/devices`: lists only the authenticated user's enrolled devices and marks the current device.
- `POST /api/v1/auth/devices/revoke`: revokes a device and all sessions/tokens belonging to it.
- `POST /api/v1/auth/verify-email` with `{"token":"..."}`: verifies email ownership and activates the pending account.
- `POST /api/v1/auth/resend-verification` with `{"email":"..."}`: generic response; resend is cooldown-limited.
- `POST /api/v1/auth/password/forgot` with `{"email":"..."}`: always returns the same generic status to avoid account enumeration.
- `POST /api/v1/auth/password/reset` with `{"token":"...","new_password":"..."}`: changes password and revokes every existing session/access token.

Registration/login JSON requires `email`, `password`, `device_key` (client-generated UUID) and `platform` (`web`, `android`, `ios`, `windows`, `linux`, `macos`). Optional `app_version` and `device_label` are length-bounded. Passwords currently require 12–72 bytes. Access tokens last 15 minutes; refresh sessions last 30 days.

Passwords use PHP `password_hash(PASSWORD_DEFAULT)` / `password_verify()`, with rehash on successful login when needed. Opaque 256-bit access tokens are returned to clients; refresh tokens are returned in JSON only to native clients and in HttpOnly cookies to Web clients. Only SHA-256 hashes are stored. Login failures are throttled after five attempts per normalized-email hash in a 15-minute window. Authentication responses do not expose SQL errors or password validity details.

## Native refresh-token storage

- The API contract remains JSON refresh tokens for native clients and HttpOnly cookie refresh for Web clients.
- Native app code stores the refresh token only through fixed OS-backed Tauri commands. Platform backends are implemented for Windows, macOS, Linux, Android and iOS; real OS-store/signed-device acceptance remains outstanding.
- Access tokens remain memory-only. Do not use localStorage, IndexedDB, files or ordinary preferences as a fallback.

## Account deletion and retention

Authenticated JSON data export is implemented at `GET /api/v1/account/export` (format v1, bounded response, no-store, audit event); an end-user download UI and export of unmanaged external attachments are not included. The verified request/confirmation/cancellation lifecycle is implemented, but final purge/anonymization is not implemented. Audit-event retention, IP-HMAC retention and database-backup expiry are not yet approved or automated. Workspace ownership and shared Sync-ledger preservation make deletion a multi-table operation; review [`docs/ACCOUNT_DELETION_RETENTION_DESIGN.md`](docs/ACCOUNT_DELETION_RETENTION_DESIGN.md) before adding endpoints, migrations or purge jobs.

## Web refresh-cookie and CSRF boundary

- Web cookies are host-only, `Secure`, `SameSite=Strict`; the refresh cookie is `HttpOnly` and path-scoped to `/api/v1/auth`. The API-host `__Host-` CSRF cookie is not readable by the parent Web origin; `GET /api/v1/auth/csrf` returns its matching token to the exact allowed origin, and the Web client keeps that token in memory only.
- Web refresh and logout requests require the exact configured `APP_WEB_ORIGIN`; `Sec-Fetch-Site`, when present, must be `same-origin` or `same-site`; the latter is required when `https://app.psqh.ir` calls `https://api.psqh.ir`. The API validates the exact `Origin` and rejects cross-site requests.
- The Web client uses credentialed HTTPS requests to the configured API origin. The API permits CORS only for the exact `APP_WEB_ORIGIN`; a dedicated CSRF bootstrap endpoint exposes a short-lived-in-memory double-submit token to that origin because API-host cookies are not readable by the parent Web origin. Refresh tokens remain HttpOnly and host-only; access tokens and the CSRF header token remain memory-only.
- Native clients continue to receive a refresh token in JSON at the API boundary, but PRs #114–#117 now store it through the fixed Tauri OS credential commands. Do not enable native Sync until signed-device runtime acceptance, deployment and privacy/deletion gates are complete.

## Network abuse controls and security audit

- The API reads the client address only from the web server's validated `REMOTE_ADDR`. It deliberately ignores `X-Forwarded-For` and `CF-Connecting-IP`, which clients can spoof unless a trusted proxy has rewritten the server variable.
- If the domain is behind Cloudflare or another reverse proxy, configure Apache `mod_remoteip` (or the hosting provider's trusted real-IP module) so PHP's `REMOTE_ADDR` is the actual client address. Do not add application-level trust for arbitrary forwarding headers.
- IP rate-limit keys are HMAC-SHA-256 values derived from `AUTH_RATE_LIMIT_SECRET`; raw client IPs are not stored. Current limits per 15-minute window: up to 20 registration attempts per IP, 20 failed logins per IP, and 10 attempts per IP for verification resend, email verification, password-reset requests and reset-token redemption. Existing per-account login throttling remains in place.
- `auth_audit_events` is an append-only application write path for registration, login success/failure, refresh replay/rotation, logout, device revocation, email verification and password reset events. It stores user reference, event/outcome, keyed IP hash and small JSON details; it must never contain passwords, raw tokens, email addresses or raw IP addresses.
- Audit events currently have no automated retention/deletion job. Before production, set a documented retention period, backup coverage and restricted read access, and update the public privacy policy to disclose pseudonymized IP metadata and security-audit processing. Self-service account deletion remains unimplemented; data export is now available through the authenticated API route described above. See `docs/ACCOUNT_DELETION_RETENTION_DESIGN.md`.
- Network limits and audit writes are not enabled in production until migration 006 is reviewed and applied. No migration has been run on cPanel.


Email verification and password recovery are now implemented in the API pilot. New registrations remain `pending_email` and cannot authenticate until the 24-hour single-use verification code is redeemed. Password recovery codes expire after 30 minutes, are single-use, and only SHA-256 hashes are stored. Resending verification/recovery codes has a per-account 60-second cooldown. Password reset revokes all active sessions and access tokens. Migration `005_account_verification_recovery.sql` also moves pre-existing active accounts without `email_verified_at` to `pending_email`; this is an intentional re-verification gate and must be communicated before any production migration.

**Not production-activated.** The default email transport is PHP `mail()` via the host MTA; sender-domain DNS, real delivery, bounce handling and cPanel configuration have not been verified. IP/network throttling and audit-event writes are implemented in the current branch but require migration 006; the app must receive a trusted `REMOTE_ADDR` from the web server. Audit retention, backup coverage, restricted audit access, account deletion/export, workspace ownership handling, operational monitoring, deployment hardening and end-to-end client Outbox/apply integration remain required. Do not deploy publicly or enable client Sync until those gates are closed and migrations reviewed.

## Migrations

Apply in order only after backup and compatibility review:

1. `001_identity_workspace.sql`
2. `002_sync_ledger.sql`
3. `003_sync_api.sql`
4. `004_auth_refresh_rotation.sql`
5. `005_account_verification_recovery.sql`
6. `006_auth_network_limits_audit.sql`
7. `007_account_deletion_lifecycle.sql`
8. `008_sync_retained_cursor_floor.sql`
9. `009_sync_snapshot_sessions.sql`

Migration 005 moves active legacy accounts with no `email_verified_at` to `pending_email`; plan user communication and verification resend before applying it to any existing database. Migration 006 adds network throttling and audit storage. Review the data backfill and audit-retention implications before production. No migration has been run on cPanel and no local IndexedDB data is imported, changed, or deleted.

## Transaction guarantees

- Every request checks active user/device/session and workspace membership.
- Operation IDs are scoped to a workspace and bound to a canonical request hash.
- Per-workspace sequence allocation uses `SELECT ... FOR UPDATE` and commits with the record mutation and change batch.
- Revision mismatch stores both local and server snapshots as a conflict; no last-write-wins overwrite occurs.
- The initial entity allowlist excludes financial records until domain-specific transaction and balance invariants are implemented.

## Checks

```sh
find server -type f -name '*.php' -exec php -l {} \;
php server/tests/run.php
bash server/tests/sync-schema.sh
bash server/tests/sync-api-contract.sh
bash server/tests/auth-api-contract.sh
```


## Permanent API host deployment readiness

The permanent cPanel deployment architecture and safety gates for `https://api.psqh.ir` are documented in [docs/API_CPANEL_PERMANENT_DEPLOYMENT.md](docs/API_CPANEL_PERMANENT_DEPLOYMENT.md). The separate [docs/SYNC_STAGING_DEPLOYMENT_RUNBOOK.md](docs/SYNC_STAGING_DEPLOYMENT_RUNBOOK.md) remains the procedure for isolated, disposable acceptance only.

Run the configuration-only preflight after loading the API runtime environment variables:

```sh
php server/bin/staging-preflight.php
```

Add `--check-db` to test the configured MySQL/MariaDB connection and execute `SELECT 1`. The preflight prints check names only; it never prints environment values, credentials, DSNs, or exception details. It does not apply migrations, deploy files, or modify data. The CLI environment must not be assumed to match PHP-FPM; verify environment injection in the actual hosting runtime separately.

The shell regression suite is `bash server/tests/staging-preflight.sh`. No hosted staging environment is provisioned by this repository change.


## Full-App Sync device acknowledgement (source-only)

- `POST /api/v1/sync/acknowledge` records the authenticated device's monotonic applied sequence for a Workspace and returns the conservative minimum acknowledgement floor across registered devices.
- Clients call it only after committing a Pull page locally or atomically applying a complete Snapshot. The server derives device identity from the authenticated Principal.
- Migration: `migrations/011_sync_device_acknowledgements.sql`. This migration has not been applied to Production; take and verify a database backup and review the target schema before owner-operated application. Do not deploy the endpoint before the migration is confirmed.
- The acknowledgement floor does not trigger deletion. Tombstones, change history and acknowledgement rows remain retained; no compaction, purge, TTL, cron or pruning is implemented.
- Production Sync remains disabled. No tests or CI were run for this implementation slice per owner instruction.
