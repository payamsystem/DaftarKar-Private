# Notes Multi-Workspace Isolation — Architecture and Migration Design

> **Implementation checkpoint — 2026-12-19:** PRs #135, #137 and #139 are merged. PR #141 is also merged (merge commit `acf87efd06697257c659c2c33ede823dee24d882`) and provides fail-closed stale/ahead cursor detection. Full Snapshot server sessions/materialization were implemented in PR #145 (merge commit `78a8d2c202e0c7c732b8e0e8aa44ddf046d82978`); the protocol is documented in `server/docs/SYNC_FULL_SNAPSHOT_RESYNC_PROTOCOL_2026-12-19.md` and the server API checkpoint in `server/docs/SYNC_SNAPSHOT_SERVER_SESSION_API.md`. Client implementation is now in PR #147: Dexie v4 staging, page digest validation, atomic workspace-scoped Notes swap, collision quarantine, Outbox preservation and Pull replay. CI and staging/device acceptance remain required. Snapshot token stays memory-only; a process restart creates a new session. Keep `VITE_ENABLE_SYNC_ACCOUNT_UI=false`.

- Date: 2026-12-19
- Status: multi-Workspace Notes isolation (#139) and stale/ahead cursor guard (#141) are merged. Client-side Snapshot staging/atomic swap and Production activation remain unauthorized.
- Related: PR #132, `SYNC_WRITE_PATH_AUDIT.md`, `src/sync/commands.ts`, `src/db/db.ts`, `src/db/types.ts`, `src/pages/Notes.tsx`.

## 1. Decision

The original single-opted-in-workspace guard is replaced in the implementation branch by explicit per-Note scope. Multiple workspaces may opt in independently only when each Note is bound to exactly one scope and the server validates membership on every request. Do not enable the public feature flag or production API until CI and staging acceptance pass.

Delivered foundations on main:
- #135 provides authenticated active membership listing.
- #137 provides Dexie v3, indexed nullable `workspaceId`, and migration of legacy Notes to local-only.
- The merged implementation adds a persisted local scope selector, workspace-aware Notes list/tags/search/global search/trash, explicit scope in Note forms and write paths, and workspace-specific Outbox consent.

Safety rules retained:
- local-only Notes never enter an Outbox through ordinary create/update/pin/delete/restore.
- a workspace-bound Note can enqueue only into its own workspace.
- Pull collisions with local-only or other-workspace Notes are quarantined as explicit conflicts; no silent overwrite.
- conflict resolution cannot move or replace a Note already owned by a different workspace.
- workspace Notes cannot reference local-only categories or CRM records; bootstrap excludes Notes with such local references, and local permanent purge is blocked until server retention/deletion policy exists.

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

Workspace context and the primary Notes surfaces are implemented in the current branch:
- An explicit selector offers Local-only and server-returned active memberships; only the selected scope appears in Notes list and global Notes search.
- Tags and filters derive only from the selected scope; the recycle bin uses the same active scope.
- New Note forms inherit the selected scope; edits preserve the existing immutable scope.
- Switching scope does not move or duplicate rows. The selected ID is stored locally and synchronized across browser tabs through the storage event; no credentials or tokens are persisted.
- If membership cannot be loaded offline, previously selected local data remains visible; server requests remain subject to server membership validation.
- Customers, projects, ideas and categories remain global today. Workspace-bound Notes cannot link to local CRM records; the Notes-only selector does not claim to isolate those entities.
- Remaining: audit every secondary note lookup/selector and test membership revocation, suspension and cross-tab session races. Cross-tab scope propagation has a regression test.

## 5. Command and Outbox contract

Explicit scoped write behavior is implemented in the current branch:
- Local-only mutations do not create Outbox entries.
- Workspace-bound mutations pass the Note's immutable workspaceId; the consent lookup and business mutation/Outbox insertion share a Dexie transaction.
- Multiple workspaces may opt in independently; a Note bound to A cannot enqueue into B.
- Pull applies remote materialization only to the same scope. A scope collision creates a blocked operation and explicit conflict rather than overwriting the local row.
- Conflict resolution rejects attempts to move or replace a Note already bound to another workspace. Local-only collision resolution requires explicit user choice.
- Workspace Notes cannot link to local-only CRM entities; local permanent purge is blocked pending server retention policy.
- Remaining: test revocation races, retry behavior after a scope collision, and server-side tombstone/retention semantics.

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

Membership listing is delivered in #135. The current branch adds deliberate client-side workspace selection from server-returned memberships and preserves that selected context across token refresh. Every API request remains server-authoritative for membership.
Remaining API acceptance:
- Membership removal, workspace suspension, shared membership and concurrent revocation during Push/Pull.
- Clear separation between account-wide device management and workspace-scoped Sync.
- Revalidation of selected membership after session restoration and across multiple browser tabs.

Server membership checks alone do not provide local data isolation.

## 8. Stale cursor and full resync dependency

- Merged PR #141 stale-cursor guard adds `min_retained_sequence` (migration 008, default 1), exposes `min_retained_sequence` and `high_water_mark` in valid Pull responses, returns HTTP 409 `resync_required` for a cursor below the retained floor, and HTTP 409 `cursor_ahead` for a cursor beyond the server high-water mark. MariaDB integration covers both conditions.
- No ledger pruning or retention scheduler is implemented; the floor must remain 1 until a separately reviewed, locked retention operation is approved and tested.
- Server Snapshot sessions/materialization are merged in #145; the Notes client implementation is in PR #147. The protocol/acceptance contract is defined in `server/docs/SYNC_FULL_SNAPSHOT_RESYNC_PROTOCOL_2026-12-19.md`. The client stages pages in Dexie v4, verifies canonical SHA-256 digests, rejects unsupported entity types, atomically replaces only the selected Workspace's Notes, and replays Pull from the snapshot sequence. No ledger pruning.
- Cursor older than retained floor returns typed `resync_required`, never an empty success.
- Cursor ahead of server high-water mark fails closed.
- Full resync stages and validates a workspace-scoped snapshot, then atomically replaces only that workspace's remote Notes materialization. Local-only and other-workspace Notes are preserved.
- Preserve local-only Notes, pending/blocked Outbox and unresolved conflicts; reconcile rather than erase them.
- Tombstones survive the Snapshot as soft-deleted Notes. Missing rows imply deletion only after all pages, metadata and digest have validated and the atomic swap commits.
- No active ledger pruning or retention job until MariaDB integration and restore/replay tests pass.

## 9. Phased implementation and exit criteria

| Step | Scope | Exit criteria |
|---|---|---|
| A | API membership listing/selection | #135 delivered; revocation/race acceptance remains |
| B | Dexie v3 Note scope + backup compatibility | #137 delivered; legacy Notes remain local-only |
| C | Explicit workspace context + query isolation | Implemented in current branch; CI and UI regression acceptance pending |
| D | Explicit scoped writes + Pull/conflict guards | Implemented in current branch; collision and multi-workspace tests added |
| E | Staged bootstrap/import UI | Preview + explicit queue exists; per-row selection and snapshot boundary remain |
| F | Stale cursor/full resync | Server Snapshot #145 merged; client implementation in PR #147. CI/staging acceptance remains; process-restart resume is deliberately not persisted because the bearer token is memory-only |
| G | Multi-device acceptance | Not accepted; two real installations, multiple workspaces, offline/reconnect, revoke, conflict and backup/restore remain |

## 10. Safety boundaries

This document does not enable Sync or change `VITE_ENABLE_SYNC_ACCOUNT_UI=false`; add network permissions; deploy API code; run production migrations; configure cPanel; move/delete/assign existing Notes; upload data; create releases; or authorize Sync for tasks, contacts, CRM or financial entities.

Until this branch is merged and staging/device acceptance is complete, keep `VITE_ENABLE_SYNC_ACCOUNT_UI=false` and do not activate public Sync. Client scope partitioning does not replace server-side membership checks, stale-cursor recovery or operational acceptance.
