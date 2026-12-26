# Sync Snapshot Server Session API — Implementation Checkpoint

Date: 2026-12-19
Status: server-side bounded snapshot materialization and authenticated session/page API implemented; client staging and atomic all-entity restore are implemented on the Full-App Sync branch. Per-device cursor acknowledgement is added in migration 011.

## Delivered in this branch

Migration `009_sync_snapshot_sessions.sql` adds:
- `sync_snapshot_sessions`: workspace/user/device-bound session, hashed one-time token, immutable sequence boundary, retained floor, status, item count, page size, ordered page progress and expiry.
- `sync_snapshot_items`: immutable ordered materialized records, keyed by session and ordinal, with a unique entity key per session.

Authenticated API:
- `POST /api/v1/sync/snapshot/create` — JSON `{workspace_id, page_size?}`; returns session ID, one-time 256-bit token, workspace, immutable sequence boundary, item count, page size and 30-minute expiry.
- `GET /api/v1/sync/snapshot/page?session_id=...&page=0` — requires Bearer access token and `X-Snapshot-Token`; returns one deterministic page, boundary, digest and continuation metadata.
- `POST /api/v1/sync/snapshot/finish` — JSON `{session_id, snapshot_token, abort?}`; completion is rejected until all pages have been served in order; abort is allowed before completion.

## Consistency model

Snapshot creation locks the same `workspace_sync_state` row that Push locks before changing `sync_records` and allocating a sequence. It then reads the bounded current record set and materializes each record into immutable session items inside the same transaction. The snapshot sequence is captured under that lock. Later Push operations can proceed after the transaction and cannot change the materialized pages.

This approach uses the current `sync_records` state rather than replaying the ledger, so it remains valid even when a retained floor is above 1. Tombstones are included as records with `deleted: true`. Changes committed after boundary B remain in the ordinary ledger and must be applied by Pull starting at B.

## Limits and safeguards

- Maximum 10,000 records and 8 MiB total canonical item JSON per snapshot.
- Page size is fixed per session, from 1 to 100.
- Session expires after 30 minutes.
- Token is 64 lowercase hex characters; only SHA-256 token hash is stored.
- Session is bound to the authenticated user, device and workspace.
- Active membership and active principal are rechecked for each page and finish request.
- Page requests cannot skip forward; earlier pages can be retried and are read from immutable materialization.
- Completion is terminal and requires all pages to have been served; abort is terminal.
- No long-running database transaction is held across HTTP requests.
- No automatic cleanup, pruning, compaction, retention-floor advancement or ledger deletion is implemented.

## Known limitations / next gates

- No client-side staging, resume persistence, collision quarantine integration or atomic Dexie workspace swap yet.
- Server finish acknowledgement proves that the client requested completion after pages were served; client must only call it after its local atomic commit.
- No scheduled cleanup of expired/aborted/completed snapshot items; do not add a cleanup job until storage retention and recovery policy is separately reviewed.
- Snapshot creation holds a workspace-level lock while materializing a bounded dataset; staging performance/lock duration must be measured before production.
- Current limits may need a versioned policy for large workspaces; exceeding limits fails closed.
- Integration tests must prove later Push does not alter an earlier page, ordered pagination, token binding, completion gate and replay from boundary.
- Migration 009 is repository-only; do not apply to Production without separate approval and backup/recovery rehearsal.

## Safety boundary

Keep `VITE_ENABLE_SYNC_ACCOUNT_UI=false`. No client activation, Production migration/deployment, release, ledger pruning, compaction or retention job is authorized by this implementation.


## Per-device acknowledgement integration — 2026-12-26

After the client has atomically applied all Snapshot pages and committed the local Workspace cursor, it calls `POST /api/v1/sync/acknowledge` with `workspace_id` and `acknowledged_sequence = snapshot_sequence`. The authenticated server device identity is authoritative. This acknowledges all change-log entries, including tombstones, through the immutable snapshot boundary. Pull uses the same endpoint after each committed page. See [SYNC_DEVICE_ACKNOWLEDGEMENT_POLICY_2026-12-26.md](SYNC_DEVICE_ACKNOWLEDGEMENT_POLICY_2026-12-26.md).

Migration 011 is required before deploying code that calls the endpoint. It is not applied in Production. No cleanup or retention pruning is implemented.
