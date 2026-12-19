# Notes Multi-Workspace Isolation — Architecture and Migration Design

> **Implementation checkpoint — 2026-12-19:** #135 membership listing and #137 Dexie v3 scope are on main. The current branch implements explicit active-workspace selection, Notes list/tag/search/global-search/trash filtering, immutable scope in Note forms and write paths, independent per-workspace Outbox consent, Pull collision quarantine, and cross-workspace conflict-resolution guards. This is code under CI review, not production activation. Keep `VITE_ENABLE_SYNC_ACCOUNT_UI=false` until merge and staging/device acceptance.

- Date: 2026-12-19
- Status: design proposal only; implementation and production activation are not authorized.
- Related: PR #132, `SYNC_WRITE_PATH_AUDIT.md`, `src/sync/commands.ts`, `src/db/db.ts`, `src/db/types.ts`, `src/pages/Notes.tsx`.

## 1. Decision

The original single-opted-in-workspace guard is replaced in the implementation branch by explicit per-Note scope. Multiple workspaces may opt in independently only when each Note is bound to exactly one scope and the server validates membership on every request. Do not enable the public feature flag or production API until CI and staging acceptance pass.

Verified current constraints:
- `Note` has no `workspaceId`; Dexie is schema version 2.
- NotesPage reads the global Notes collection.
- create/update/pin/delete/restore route through `executeLocalCommandForEnabledWorkspace`, which infers a workspace only when exactly one is opted in.
- Outbox and conflicts are workspace-scoped, but the business Note is currently global.
- Login/session exposes one workspace; no workspace list/switching workflow exists.
- PR #132 bootstrap requires cursor zero and exactly one opted-in workspace. It only queues locally; a separate Sync Now sends.

Relaxing the guard alone would make data attribution ambiguous and can leak Notes between workspaces.

## 2. Required data semantics

Every Note must be exactly one of:
1. **Local-only** — no workspace binding; stays local and is never uploaded by login or opt-in alone.
2. **Workspace-bound** — explicitly assigned to exactly one workspace; Push, Pull, conflict resolution and deletion all honor that same owner.
3. **Remote materialization** — downloaded from a workspace and stored with that exact workspace binding.

A Note must never belong to two workspaces. Cross-workspace sharing, if ever required, is an explicit copy with a new ID, not shared ownership.

## 3. Local schema and migration

Add a new Dexie version; never edit released v1/v2 declarations.

- Add `workspaceId: string | null` to `Note` and an index on it.
- Upgrade all existing v2 Notes to `workspaceId: null` (local-only). Never auto-assign legacy Notes to the signed-in or first workspace.
- New Notes without an explicitly selected Sync workspace remain local-only.
- Backup export/import must round-trip workspaceId; older backups import with null.
- Preserve IDs, timestamps, tags, references, soft-delete markers and serverRevision.
- Test interrupted upgrade, restore and compatibility. Do not rely on downgrade migration for rollback.

A separate mapping table is not recommended initially: the Note row should be the authoritative local owner, avoiding two mutable sources of truth.

## 4. UI and query isolation

Before exposing multiple workspaces:
- Add an explicit workspace context including a Local-only option.
- Filter Notes list, search, tags, counts, recycle-bin views, selectors and all note lookups by active context. No component may fetch all Notes and merely label them as workspace-specific.
- Switching context must not move or duplicate rows.
- If membership is revoked or a workspace is unavailable, its Notes remain locally stored but Sync is disabled; never reassign them.
- Customers, projects and categories are also global today. A Notes-only workspace selector must not imply these related entities are isolated. Keep such references local-only or define their ownership before syncing them.

## 5. Command and Outbox contract

Replace implicit workspace inference with explicit scope, but only after data/UI migration:
- Local-only mutations do not create Outbox entries.
- Workspace-bound mutations receive workspaceId from trusted active app context and verify the Note's existing binding.
- A Note bound to workspace A can never enqueue into workspace B.
- Local mutation and Outbox insertion remain in one Dexie transaction.
- Pull may update only a Note bound to that workspace. A mismatched binding is a quarantined protocol error, never a reassignment.
- Conflict resolution verifies conflict.workspaceId equals Note.workspaceId.
- Operation ID and workspace ID remain stable across retries.
- Keep the existing single-workspace helper as a compatibility guard until all call sites migrate; do not weaken it first.

## 6. Bootstrap/import contract

1. Authenticate and deliberately select a workspace.
2. Obtain a server snapshot/high-water boundary before final preview.
3. Preview local-only Notes, already-bound Notes, remote records, pending/blocked Outbox, soft-deleted Notes, ID collisions and unresolved references.
4. Let the user select eligible Notes; ambiguous/dependent Notes remain local-only.
5. On confirmation, atomically bind selected Notes and enqueue create/tombstone operations.
6. Preview and queue preparation perform no HTTP upload.
7. A separate Sync Now sends operations.
8. ID collisions use the existing conflict path with a complete server snapshot; never overwrite or silently change IDs.
9. Reopening/retrying is idempotent.
10. Incomplete or stale snapshot/cursor stops the workflow and requires full resync.

Do not upload records with unresolved customer/project/category dependencies until a mapping policy exists.

## 7. API and membership prerequisites

Before offering multiple workspaces, add:
- Authenticated API to list active workspace memberships and metadata.
- Deliberate workspace selection; every request still validates membership server-side.
- Refresh behavior that cannot silently switch the selected workspace.
- Tests for membership removal, workspace suspension, shared membership and concurrent revocation during Push/Pull.
- Clear separation between account-wide device management and workspace-scoped Sync.

Server membership checks alone do not provide local data isolation.

## 8. Stale cursor and full resync dependency

- Define a server snapshot/high-water mark and retained-history floor before any ledger pruning.
- Cursor older than retained floor returns typed `resync_required`, never an empty success.
- Cursor ahead of server high-water mark fails closed.
- Full resync stages and validates a workspace-scoped snapshot, then atomically replaces only that workspace's remote materialization.
- Preserve local-only Notes, pending/blocked Outbox and unresolved conflicts; reconcile rather than erase them.
- Tombstones survive retention and backup/restore replay. Missing rows in an incomplete page never imply deletion.
- No active ledger pruning or retention job until MariaDB integration and restore/replay tests pass.

## 9. Phased implementation and exit criteria

| Step | Scope | Exit criteria |
|---|---|---|
| A | API membership listing/selection | Multi-membership, revocation and no-cross-workspace API tests |
| B | Dexie v3 Note scope + backup compatibility | Existing Notes remain local-only after upgrade/restore |
| C | Explicit workspace context + query isolation | List/search/tags/trash/selectors prove scope isolation |
| D | Explicit scoped writes + Pull/conflict guards | No cross-workspace enqueue or apply in regression tests |
| E | Staged bootstrap/import UI | User-selected rows only; collisions/dependencies visible; no upload before Sync Now |
| F | Stale cursor/full resync | Snapshot boundary, typed resync, queue preservation and restore/replay tests |
| G | Multi-device acceptance | Two real installations, multiple workspaces, offline/reconnect, revoke, conflict and backup/restore |

## 10. Safety boundaries

This document does not enable Sync or change `VITE_ENABLE_SYNC_ACCOUNT_UI=false`; add network permissions; deploy API code; run production migrations; configure cPanel; move/delete/assign existing Notes; upload data; create releases; or authorize Sync for tasks, contacts, CRM or financial entities.

Until this branch is merged and staging/device acceptance is complete, keep `VITE_ENABLE_SYNC_ACCOUNT_UI=false` and do not activate public Sync. Client scope partitioning does not replace server-side membership checks, stale-cursor recovery or operational acceptance.
