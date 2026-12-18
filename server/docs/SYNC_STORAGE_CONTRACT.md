# DaftarKar Sync storage contract (server)

Status: schema foundation only. No Sync endpoint is enabled by this migration.

## Migration order

1. Back up the target database.
2. Apply `001_identity_workspace.sql`.
3. Apply `002_sync_ledger.sql`.
4. Verify table definitions and indexes before deploying application code.

Both migrations are additive. They do not import, rewrite, or delete local IndexedDB data. Do not apply them to production until the cPanel PHP, MySQL/MariaDB versions and backup/restore procedure have been verified.

## Tables

- `workspace_sync_state`: one serialized sequence allocator per workspace.
- `sync_operations`: idempotency receipt for each client operation, including a request hash and stable result.
- `sync_changes`: immutable ordered change batches addressed by (workspace_id, sequence).
- `sync_conflicts`: retained local/server snapshots for explicit conflict resolution.

Payload columns use LONGTEXT rather than a native JSON type for compatibility across common cPanel MySQL/MariaDB versions. The API must decode and validate JSON, enforce a strict request-size limit, and reject unsupported schema versions before writing.

## Required transaction algorithm

For each accepted command, use one InnoDB transaction:

1. Authenticate the user and verify active membership in the workspace.
2. Verify the device belongs to that user, is not revoked, and is authorized for the workspace.
3. Insert or lock the idempotency receipt keyed by (workspace_id, operation_id). A repeated operation with the same request hash returns its stored result. Reusing an operation_id with a different hash is rejected.
4. Lock the workspace's `workspace_sync_state` row with `SELECT ... FOR UPDATE`. Create the initial row safely if absent, then lock it.
5. Validate base revisions and domain rules. Financial commands must re-check balances and overpayment under transaction/row locks; they must never be treated as generic last-write-wins records.
6. Apply all domain mutations for this command.
7. Increment `last_sequence` while holding the row lock and insert exactly one `sync_changes` batch with that sequence.
8. Store the final operation result and commit all writes together.

A failed command rolls back its domain writes, sequence increment, change batch and unfinished idempotency receipt together. Never allocate a sequence outside this transaction. Never use AUTO_INCREMENT as the Pull cursor: allocation order is not guaranteed to match commit order.

## Pull invariants

- Query only the authenticated workspace and sequences greater than the supplied cursor.
- Return batches in ascending sequence order with a bounded page size.
- Advance the client cursor only after every record in a batch has been applied successfully in one local transaction.
- If retained history no longer covers a cursor, require a controlled bootstrap/full resync; never silently skip missing history.
- A workspace identifier supplied by a client is only a selector; membership must be checked on every request.

## Deliberate non-goals

This migration does not add domain tables, auth endpoints, device enrollment, push/pull routes, conflict UI, or client Outbox code. It does not activate server Sync and is not a production deployment.
