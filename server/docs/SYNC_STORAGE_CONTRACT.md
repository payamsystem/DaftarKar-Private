# DaftarKar Sync storage and API contract

Status: authenticated PHP Sync push/pull pilot implemented behind bearer-token and workspace-membership checks. It is not production-activated: login/token issuance, device enrollment, client Outbox integration, conflict UI, rate limiting, staging deployment and operational monitoring remain gates.

## API

- `POST /api/v1/sync/push`: accepts one version-1 command for `note`, `task`, or `contact`.
- `GET /api/v1/sync/pull?workspace_id=UUID&cursor=N&limit=50`: returns ordered batches after the cursor, with a maximum page size of 100.
- Both routes require a valid opaque bearer token mapped to an active access-token row, active session, active user and non-revoked device. Every workspace operation independently verifies active membership.
- Financial entity types are deliberately excluded; financial mutations need domain-specific balance/overpayment invariants and cannot use generic last-write-wins.

## Migration order

1. Back up the target database.
2. Apply `001_identity_workspace.sql`.
3. Apply `002_sync_ledger.sql`.
4. Apply `003_sync_api.sql`.
5. Verify table definitions and indexes before deploying application code.

All migrations are additive and do not import, rewrite, or delete local IndexedDB data. No migration has been run on the production cPanel host.

## Tables

- `workspace_sync_state`: serialized sequence allocator per workspace.
- `sync_operations`: idempotency receipt per client operation, including canonical request hash and stable result.
- `sync_changes`: immutable ordered change batches addressed by (workspace_id, sequence).
- `sync_conflicts`: retained local/server snapshots for explicit conflict resolution.
- `sync_records`: pilot server-side records with optimistic revision numbers.
- `auth_access_tokens`: SHA-256 token hashes linked to a specific user, device and session; raw bearer values are never stored.

Payload columns use LONGTEXT for MySQL/MariaDB compatibility. The API decodes JSON, rejects invalid schema/type combinations, and enforces a 256 KiB request/payload limit.

## Push transaction

For each accepted command, one InnoDB transaction:

1. Revalidates access token, session, user and device under row locks.
2. Verifies active membership in the selected workspace.
3. Checks the idempotency receipt keyed by (workspace_id, operation_id). Same request hash returns the stored result; a different hash is rejected with HTTP 409.
4. Locks the workspace's `workspace_sync_state` row with `SELECT ... FOR UPDATE`.
5. Locks the target record and compares `base_revision`.
6. On revision mismatch, stores both local and server snapshots in `sync_conflicts`, completes the operation receipt and commits without overwriting the record.
7. Otherwise writes the new record revision, increments the workspace sequence, inserts exactly one change batch, stores the stable result and commits all changes together.

A failed command rolls back its record mutation, sequence increment, change batch and unfinished idempotency receipt. Sequence allocation is never done outside the transaction and AUTO_INCREMENT is not used as a Pull cursor.

## Pull invariants

- Query only the authenticated workspace and sequences greater than the supplied cursor.
- Return batches in ascending sequence order, with a bounded page size and accurate `has_more`.
- Advance the client cursor only after every returned record has been applied successfully in one local transaction.
- Workspace identifiers supplied by clients are selectors only; membership is checked on every request.
- This pilot does not yet prune change history. A future retention/compaction feature must add an explicit stale-cursor bootstrap/full-resync protocol before deleting history.

## Activation gates

The API currently has no signup/login/refresh-token issuance or device-enrollment flow. A valid token row must be provisioned by a future, audited authentication implementation; do not create production tokens manually or expose this API as a public service yet. Before client integration, add rate limiting, abuse controls, audit events, backup/restore drills, staging deployment, concurrency tests and local Outbox/apply-transaction integration tests.

MariaDB integration tests cover migrations, authentication, idempotency, revision updates, conflict capture, pull pagination, workspace isolation and token revocation. They run only against an ephemeral CI database.
