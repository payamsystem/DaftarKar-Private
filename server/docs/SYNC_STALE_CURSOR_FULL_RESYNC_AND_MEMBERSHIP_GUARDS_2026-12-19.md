# Sync Snapshot Recovery and Membership Race Safety

Date: 2026-12-19

## Goal

Make a client recover safely when its change cursor falls behind the server's retained change window, without discarding local edits, moving Notes between workspaces, or accepting a partial snapshot. At the same time, serialize Push/Pull/snapshot reads against workspace membership revocation.

## Protocol contract

### Change retention floor

- `workspace_sync_state.retained_from_sequence` is the first sequence still available in `sync_changes`; default is 1.
- A cursor is valid when `cursor >= retained_from_sequence - 1`.
- An older cursor returns HTTP 409 with `{ error: "resync_required" }`; the server does not silently skip missing changes.
- This milestone adds the protocol floor but does not enable production pruning or delete historical Sync changes.

### Stable snapshot session

- Authenticated `POST /api/v1/sync/snapshot` starts a snapshot for one active workspace membership.
- The server locks that workspace's sync-state row, captures `last_sequence` as the high-water mark, and copies the current `sync_records` into snapshot-scoped rows in the same transaction. Push uses the same workspace-state lock, so writes after the snapshot commit receive sequences strictly above the high-water mark.
- Snapshot includes current records and tombstones, ordered by entity type and ID.
- Snapshot size is bounded to 10,000 records and 8 MiB of payload JSON. Oversized workspaces fail closed with `snapshot_too_large`.
- Snapshot sessions expire after 30 minutes. Starting a new snapshot opportunistically removes expired sessions; successful clients explicitly close sessions. `server/bin/sync-snapshot-cleanup.php` provides bounded cleanup, read-only by default and requiring explicit `--execute`; no schedule is configured. Snapshot owner user/device IDs are metadata rather than foreign keys; any future account-purge handler must explicitly clear that user's snapshot sessions. No account purge is part of this milestone.
- Authenticated `GET /api/v1/sync/snapshot` returns bounded pages using offset/limit and rechecks session ownership, device, user and active workspace membership.
- Authenticated `DELETE /api/v1/sync/snapshot` closes the caller's snapshot. Snapshot records cascade-delete with the session.

### Client recovery

- A normal Pull that returns `resync_required` starts a snapshot; it never advances the old cursor.
- The client downloads and validates every page, snapshot ID, high-water mark and expected record count before applying anything.
- Apply happens in one Dexie transaction. Only Notes in the selected workspace are materialized. Other-workspace Notes and local-only Notes are never overwritten.
- Existing pending/blocked Outbox entries and unresolved conflicts are preserved; remote snapshots become conflict evidence instead of overwriting local edits.
- Workspace ID collisions are quarantined using the existing conflict path.
- Server tombstones mark existing workspace Notes deleted; they do not erase local-only or other-workspace Notes.
- The cursor advances to the snapshot high-water mark only after the complete snapshot has been validated and applied. The ordinary bounded Pull then resumes after that mark to capture concurrent changes.
- Snapshot failure, cancellation, expiry or incomplete pages leave the existing Notes and cursor untouched. Snapshot close is best-effort; TTL cleanup is the fallback.
- Full resync is a merge of server-owned state into the selected workspace, not a destructive local database replacement. Existing local-only Notes and pending edits are preserved.

## Membership and token revocation serialization

- Push already runs in a transaction and locks the access-token/session state. Membership lookup is changed to `SELECT ... FOR UPDATE`.
- Pull is moved into a transaction, rechecks the principal and locks the active membership/workspace row before reading the cursor window.
- Snapshot start/page/close also recheck principal and membership inside their transaction.
- Revocation therefore serializes: if revocation commits first, the operation is denied; if a Sync request obtains the membership lock first, that bounded request completes before revocation can commit.
- Server membership remains authoritative; a client-side workspace selection is never authorization.

## Explicit non-goals and safety

- No production pruning job, scheduled deletion, retention-policy approval, production migration or deployment is included.
- No change to public Sync feature flags; `VITE_ENABLE_SYNC_ACCOUNT_UI=false` remains.
- No upload is triggered by snapshot recovery.
- No account deletion, workspace deletion, anonymization or data purge is performed.
- Real-device two-workspace and offline/reconnect acceptance remains a later gate.

## Acceptance

1. MariaDB integration proves stale cursor returns 409 and valid cursor still returns ordered bounded pages.
2. Snapshot is stable across concurrent later Push: later sequence is absent from snapshot and available from Pull after high-water.
3. Snapshot pagination is deterministic, bounded, owner/device/workspace-scoped, expires and closes.
4. Client recovers from stale cursor, applies full snapshot atomically, then pulls changes after high-water.
5. Interrupted or malformed snapshot leaves cursor and local Notes unchanged.
6. Pending Outbox, unresolved conflicts, local-only Notes and other-workspace Notes survive recovery.
7. Revoked membership is denied for Push, Pull and every snapshot operation.
8. TypeScript, PHP syntax/foundation, MariaDB integration, browser E2E, architecture/database audits and Web CSP checks pass.
