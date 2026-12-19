# Sync Cursor Safety and Recovery Contract

Status: retained-cursor detection implemented; full snapshot recovery is deliberately not implemented or activated.

## Purpose

A Pull cursor is meaningful only relative to the history still retained for its workspace. Returning an empty successful page for a cursor older than retained history can silently skip changes. Each workspace therefore exposes two server-owned values:

- `min_retained_sequence`: the first sequence that may still be returned. A cursor is valid only when it is at least `min_retained_sequence - 1`.
- `high_water_mark`: the latest committed workspace sequence.

The values are read from `workspace_sync_state`. A missing state is interpreted as floor 1 / high-water 0.

## API behavior

`GET /api/v1/sync/pull?workspace_id=...&cursor=...&limit=...`:

- Returns the normal bounded ordered page plus `min_retained_sequence` and `high_water_mark` when the cursor is valid.
- Returns HTTP 409 with `{"error":"resync_required"}` when the cursor is older than the retained floor.
- Returns HTTP 409 with `{"error":"cursor_ahead"}` when the cursor exceeds the server high-water mark.
- Continues to enforce active workspace membership before exposing cursor state or changes.

The client receives these typed errors through its existing `SyncApiError` path. It must not advance its local cursor on either error. Push remains protected by server-side optimistic revisions and idempotency; a stale Pull never authorizes overwrite.

## Retention invariants

- Migration 008 adds `min_retained_sequence`, default 1.
- No cleanup, pruning, compaction, or retention scheduler is introduced.
- The floor must remain 1 unless a separately reviewed retention operation has actually removed all earlier rows and atomically advanced the floor under a workspace-level lock.
- Never advance the floor ahead of the first retained row.
- Never infer deletion from a missing row or incomplete page.
- Tombstones and Sync operation provenance remain retained.

## Full resync is a separate, not-yet-implemented protocol

A safe full resync needs more than resetting the cursor to zero. It must provide a stable snapshot boundary and a resumable staging identity, paginate against that immutable boundary, validate every page, preserve pending/blocked Outbox and unresolved conflicts, and atomically replace only the selected workspace's remote materialization after completion. Changes committed after the snapshot boundary must then be replayed from that boundary. Local-only Notes and Notes in other workspaces must never be touched.

The current implementation does not provide that snapshot session, staging tables, completion/abort endpoint, or atomic client swap. A `resync_required` response is therefore a fail-closed signal for operator/user recovery, not an automatic recovery workflow.

## Acceptance tests

MariaDB integration verifies:
- valid first and subsequent pages expose the correct floor and high-water mark;
- a cursor below the retained floor returns `resync_required`;
- a cursor ahead of the high-water mark returns `cursor_ahead`;
- membership checks remain in force.
- Vitest verifies that a client receiving `resync_required` retains its existing local cursor unchanged.

No production migration, deployment, ledger pruning, Sync activation, or data upload is authorized by this change.
