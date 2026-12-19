# Full Snapshot Resync — Protocol and Acceptance Contract

Status: architecture contract approved for implementation planning; runtime endpoints and client staging are not implemented.

Date: 2026-12-19
Depends on: merged PR #141 (stale/ahead cursor fail-closed guard), #139 (workspace-isolated Notes and Outbox), #120 (explicit conflict resolution).
Feature flag remains disabled: `VITE_ENABLE_SYNC_ACCOUNT_UI=false`.

## 1. Objective and non-goals

Provide a recoverable path when Pull returns `409 resync_required`, without resetting a cursor and silently skipping data. The protocol reconstructs one selected Workspace's remote Notes materialization from a server-owned, immutable snapshot boundary, then resumes the ordinary change ledger after that boundary.

This protocol does not authorize Sync activation, Production migration/deployment, ledger pruning, compaction, retention scheduling, account deletion, or synchronization of tasks/contacts/financial entities.

## 2. Server-owned snapshot session

Introduce a dedicated snapshot-session record scoped to one workspace and one authenticated device/user principal. A session must contain:
- cryptographically random opaque session ID/token (store only a verifier/hash);
- workspace ID, initiating user ID and device ID;
- immutable `snapshot_sequence` captured from the workspace high-water mark while holding the same workspace sync-state lock used by Push sequence allocation;
- immutable retained floor observed at creation;
- status: active, completed, aborted, expired;
- created/expiry/completion timestamps and bounded page/record accounting.

Creation revalidates active principal, active workspace and active membership in the transaction. Snapshot boundary and session row are committed atomically. Membership is checked again on every page and completion request; revoked/suspended membership fails closed. Never accept a client-supplied boundary.

A session is bound to the initiating device and workspace. It cannot be replayed against another workspace, account or device. Session expiry is bounded by a server policy and is not extended indefinitely by arbitrary retries.

## 3. Stable snapshot contents and pagination

The snapshot represents the latest state of each supported remote entity as of `snapshot_sequence`, including tombstones required to represent deletion. It must not be built by reading the mutable `sync_records` table page-by-page without a stable boundary: later Push operations may update rows between pages.

Implementation must choose and test one of these safe strategies before coding:
1. materialize an immutable snapshot manifest/items set at session creation under a consistent database snapshot/transaction; or
2. maintain versioned record history that can answer state-as-of-sequence queries.

Do not ship a design that merely captures a high-water mark while reading mutable current-state rows later. If neither strategy can be delivered within bounded storage/transaction limits, stop and revise the data model.

Pages are ordered by a stable deterministic key and use opaque or strictly validated continuation cursors bound to the session. Every response includes session ID, snapshot sequence, page index/cursor, completion indicator and integrity metadata. Page size and total snapshot size are bounded. A page retry is idempotent and returns identical content for the same continuation position. The server never returns records committed after the immutable boundary.

Snapshot pagination must be complete and gap-free. The server validates that the session remains active and that membership still exists before disclosing each page. A client cannot skip ahead, alter page size to bypass limits, or use a cursor from another session.

## 4. Changes committed during snapshot

Push operations may continue while a snapshot is being downloaded. The snapshot is frozen at sequence B. Once all snapshot pages are validated and atomically installed locally, the client resumes ordinary Pull from cursor B. All changes with sequence greater than B are therefore replayed through the existing ordered ledger.

The server must retain every change after B for the duration of the active session and the client's recovery window. No pruning or floor advancement is permitted until a separately reviewed retention protocol proves that no active snapshot/recovery session depends on the rows.

If the current ledger cannot guarantee retention for the required recovery window, session creation must fail closed rather than promise a snapshot that cannot be completed.

## 5. Client staging and atomic workspace replacement

Client implementation must use an isolated staging namespace/table keyed by snapshot session and workspace. Downloaded pages are validated and written only to staging. Existing live Notes remain visible and unchanged until the entire snapshot has been fetched, validated, and reconciled.

Before commit, validate:
- session/workspace identity and immutable boundary;
- contiguous page sequence and terminal page;
- record schema/version, IDs, revisions and tombstone semantics;
- no duplicate IDs or cross-workspace ownership violations;
- expected page/record counts and integrity digest/manifest;
- no unhandled collisions with Local-only Notes or Notes owned by another Workspace.

Completion uses one Dexie transaction to replace only the selected Workspace's remote materialization with the staged snapshot and set that Workspace cursor to B. It must not delete or rewrite:
- Local-only Notes (`workspaceId = null`);
- Notes belonging to any other Workspace;
- pending or blocked Outbox operations;
- unresolved conflict records or their local/server snapshots.

If staged server state collides with local-only or other-workspace IDs, do not overwrite or auto-reassign IDs. Quarantine the collision and require explicit resolution before commit, or define a separately reviewed deterministic remapping protocol. No partial live-table replacement is allowed.

A crash before commit leaves live data untouched and staging resumable or safely abortable. A crash during commit is all-or-nothing through the database transaction. A successful commit is idempotent; repeating completion cannot duplicate records or move the cursor beyond B.

## 6. Outbox and conflict preservation

Snapshot recovery is a Pull recovery mechanism, not permission to discard local intent. Pending/blocked Outbox entries and unresolved conflicts survive byte-for-byte unless a specific reconciliation rule is explicitly reviewed and tested.

After commit, Outbox Push continues through existing idempotency and optimistic revision rules. If a pending operation's base revision no longer matches the snapshot record, the existing explicit conflict path must preserve both versions. Never automatically prefer the server or local copy during snapshot installation.

Bootstrap/import is separate: snapshot resync must not automatically bind Local-only Notes to the Workspace or enqueue them for upload.

## 7. Lifecycle, concurrency and failure behavior

Required transitions:
- active -> completed (only after all pages and client commit acknowledgement);
- active -> aborted (explicit authenticated request);
- active -> expired (server-side expiry);
- completed/aborted/expired sessions are immutable terminal records.

Completion acknowledgement is idempotent. Aborted/expired sessions cannot serve pages or complete. A new session starts with a new immutable boundary.

Handle:
- concurrent Push while snapshot pages are fetched;
- concurrent Pull from another tab/device;
- membership revoke or workspace suspension between pages;
- account/session/device revocation;
- snapshot expiry during download;
- duplicate/reordered page requests;
- client crash/restart and quota exhaustion;
- server retry after transaction/deadlock;
- workspace deletion/ownership change (must fail closed);
- malformed/tampered page cursor and cross-session token reuse.

Do not hold a long database transaction open across client network requests. Snapshot materialization must be bounded and isolated from live request latency.

## 8. Required test matrix

### MariaDB integration
- boundary is captured atomically relative to concurrent Push sequence allocation;
- snapshot contents remain stable while later Push updates/inserts/deletes records;
- tombstones at/before boundary are represented; changes after boundary are excluded and replayable from B;
- page order, continuation, retry idempotency, bounded limits and integrity metadata;
- wrong user/device/workspace/session token rejected;
- membership revoke and workspace suspension stop subsequent pages and completion;
- expired/aborted/completed lifecycle behavior;
- concurrent Push during page fetch does not mutate prior pages;
- snapshot completion and replay from B produce final server state without gaps;
- no ledger floor advancement or row pruning occurs.

### Vitest / Dexie
- interrupted page download leaves live Notes and cursor unchanged;
- resume downloads only missing pages and validates identical retries;
- invalid, duplicate, reordered, truncated or cross-session pages fail closed;
- atomic commit replaces only target Workspace;
- Local-only and other-Workspace Notes remain unchanged;
- pending/blocked Outbox and unresolved conflicts remain unchanged;
- ID collisions are quarantined; no silent overwrite;
- tombstones remove/mark only records in target Workspace;
- crash/abort/expiry before commit leaves live data untouched;
- commit retry is idempotent and cursor becomes exactly B;
- changes after B are then applied by ordinary Pull;
- database quota/transaction failure cannot partially swap live state.

### Operational acceptance
- two physical devices and API staging;
- revoke membership during a multi-page download;
- offline interruption and resume;
- backup/restore during an incomplete session;
- verify no data leaves the device before explicit Sync Now;
- verify logs and telemetry do not expose tokens or note payloads.

## 9. Delivery sequence and gates

1. **Schema and server materialization design:** choose immutable materialization strategy; add migrations and bounded session lifecycle.
2. **Server API:** create session, page retrieval, abort and completion acknowledgement; enforce principal, device and membership checks.
3. **Client staging:** isolated storage, page validation, resumability and cleanup of terminal staging sessions.
4. **Atomic swap:** target-workspace-only Dexie transaction, cursor set to B, preserve Outbox/conflicts/local-only/other workspaces.
5. **Replay and race acceptance:** Pull from B, concurrent Push, revoke, tombstones, restore/replay.
6. **Staging/device acceptance:** two devices and offline/reconnect before any feature-flag decision.

A milestone is not complete merely because endpoints compile. All database and client tests plus staging/device acceptance must pass.

## 10. Explicit safety boundaries

- Migration(s) remain unapplied in Production until separately approved.
- No deployment, cPanel cron, data upload, feature flag change or public Sync activation.
- No ledger pruning, compaction or retained-floor advancement.
- No automatic merge, overwrite, cross-workspace reassignment or Local-only bootstrap.
- Keep `VITE_ENABLE_SYNC_ACCOUNT_UI=false`.
