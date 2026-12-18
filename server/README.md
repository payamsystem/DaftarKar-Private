# DaftarKar PHP API and Sync pilot

This is a cPanel-compatible PHP REST API foundation for the backend and Sync pilot.

## Runtime and deployment

- PHP 8.2 or newer.
- MySQL/MariaDB with InnoDB and `utf8mb4`.
- HTTPS is mandatory.
- Point the document root at `server/public`. Keep `server/src`, `server/migrations`, and configuration outside the public document root.
- No Node process, queue worker, WebSocket server, or SSH access is required at runtime.

Configure `DB_HOST`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` and optional `DB_PORT`, or provide `DB_DSN`. Never commit credentials.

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

## Authentication status / safe activation boundary

The Sync routes are implemented but **not yet usable by end users**. They require a valid access-token row in `auth_access_tokens`, linked to an active session, user and non-revoked device, plus active workspace membership. This increment does not issue access tokens, implement signup/login/refresh, enroll devices, or revoke sessions. Until those flows exist and are security-tested, all requests without a pre-provisioned valid token return 401. Do not expose this as a production service or connect client Sync yet.

## Migrations

Apply in order only after backup and compatibility review:

1. `001_identity_workspace.sql`
2. `002_sync_ledger.sql`
3. `003_sync_api.sql`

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
bash server/tests/sync-api-contract.sh
```
