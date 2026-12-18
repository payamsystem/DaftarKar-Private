# DaftarKar PHP API and Sync pilot

This is a cPanel-compatible PHP REST API foundation for the backend and Sync pilot.

## Runtime and deployment

- PHP 8.2 or newer.
- MySQL/MariaDB with InnoDB and `utf8mb4`.
- HTTPS is mandatory.
- Point the document root at `server/public`. Keep `server/src`, `server/migrations`, and configuration outside the public document root.
- No Node process, queue worker, WebSocket server, or SSH access is required at runtime.

Configure `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` and optional `DB_PORT`, or provide `DB_DSN`. Set `AUTH_RATE_LIMIT_SECRET` to a random secret of at least 32 bytes; it HMAC-protects rate-limit subject identifiers. Never commit credentials or this secret.

## API routes

### `GET /api/v1/health`

Returns a generic service/database status. It never returns connection details or exception text.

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

- `POST /api/v1/auth/register`: creates an account, default owner workspace, initial device and token pair.
- `POST /api/v1/auth/login`: verifies credentials and enrolls/updates the supplied device.
- `POST /api/v1/auth/refresh`: rotates the access and refresh tokens. Refresh tokens are single-use; replay revokes the session.
- `POST /api/v1/auth/logout`: revokes the current session.
- `GET /api/v1/auth/devices`: lists only the authenticated user's enrolled devices and marks the current device.
- `POST /api/v1/auth/devices/revoke`: revokes a device and all sessions/tokens belonging to it.

Registration/login JSON requires `email`, `password`, `device_key` (client-generated UUID) and `platform` (`web`, `android`, `ios`, `windows`, `linux`, `macos`). Optional `app_version` and `device_label` are length-bounded. Passwords currently require 12–72 bytes. Access tokens last 15 minutes; refresh sessions last 30 days.

Passwords use PHP `password_hash(PASSWORD_DEFAULT)` / `password_verify()`, with rehash on successful login when needed. Opaque 256-bit access and refresh tokens are returned once; only SHA-256 hashes are stored. Login failures are throttled after five attempts per normalized-email hash in a 15-minute window. Authentication responses do not expose SQL errors or password validity details.

**Not production-activated.** Registration currently creates active accounts without proving email ownership. Email verification and password recovery must be implemented before public activation, using single-use expiring tokens stored only as hashes and a documented mail-delivery path. IP/network-level abuse controls, audit events, operational monitoring, deployment hardening and end-to-end client Outbox/apply integration also remain required. Do not deploy publicly or enable client Sync until those gates are closed and migrations reviewed.

## Migrations

Apply in order only after backup and compatibility review:

1. `001_identity_workspace.sql`
2. `002_sync_ledger.sql`
3. `003_sync_api.sql`\n4. `004_auth_refresh_rotation.sql`

All are additive. No migration has been run on cPanel and no local IndexedDB data is imported, changed, or deleted.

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
bash server/tests/sync-api-contract.sh\nbash server/tests/auth-api-contract.sh
```
