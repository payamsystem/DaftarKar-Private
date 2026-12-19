# Full Snapshot Resync — Protocol and Acceptance Contract

Status: server Snapshot sessions/API are implemented in merged PR #145; Notes client staging/atomic resync is implemented in PR #147 pending CI and staging acceptance.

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

Implemented in #145 using immutable materialization under the workspace sync-state row lock shared with Push. Implementation must retain and test this safe strategy:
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

PR #147 implements an isolated Dexie v4 staging table keyed by session/workspace. Downloaded pages are validated in order, their canonical SHA-256 digest is checked against the server, and only then are they written to staging. Existing live Notes remain unchanged until the entire Notes-only snapshot has been fetched and validated.

Before commit, validate:
- session/workspace identity and immutable boundary;
- contiguous page sequence, page metadata and terminal page;
- Notes schema, IDs, revisions and tombstone semantics; unknown entity types fail closed;
- no duplicate IDs;
- expected page/record counts and canonical SHA-256 digest;
- Local-only and other-Workspace ID collisions are quarantined, never overwritten.

Completion uses one Dexie transaction to replace only the selected Workspace's remote materialization with the staged snapshot and set that Workspace cursor to B. It must not delete or rewrite:
- Local-only Notes (`workspaceId = null`);
- Notes belonging to any other Workspace;
- pending or blocked Outbox operations;
- unresolved conflict records or their local/server snapshots.

If staged server state collides with local-only or other-workspace IDs, do not overwrite or auto-reassign IDs. PR #147 preserves the local row and creates/updates a blocked conflict carrying the remote snapshot. No partial live-table replacement is allowed. Workspace-bound Notes with pending/blocked Outbox entries are likewise preserved and their operations blocked when a Snapshot collision must be resolved.

A crash before commit leaves live data untouched. The Snapshot bearer token is intentionally memory-only and is never persisted in localStorage/IndexedDB; therefore a process restart creates a new server session rather than resuming the old one. Abandoned staging rows are expired/cleaned after the server's 30-minute session window. A crash during commit is all-or-nothing through the Dexie transaction. A successful commit sets the cursor exactly to B; Pull then replays changes after B.

## 6. Outbox and conflict preservation

Snapshot recovery is a Pull recovery mechanism, not permission to discard local intent. Unrelated pending/blocked Outbox entries and unresolved conflicts remain untouched. Explicit exception: when the Snapshot reveals a collision for a note with a pending operation, that operation is moved to blocked and its existing conflict is enriched with the validated remote snapshot; this prevents an unsafe Push and preserves both versions.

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
- client crash/restart and quota exhaustion (restart safely creates a new session; cross-restart resume is not implemented);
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
- page digest mismatch, malformed metadata, unsupported entity and duplicate IDs fail closed;
- same-process retries are supported by the server's idempotent page endpoint; process-restart resume is intentionally not implemented because the bearer token is memory-only;
- invalid, duplicate, reordered, truncated or cross-session pages fail closed;
- atomic commit replaces only target Workspace;
- Local-only and other-Workspace Notes remain unchanged;
- unrelated pending/blocked Outbox and unresolved conflicts remain unchanged; collisions block the matching operation and preserve local/remote snapshots;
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
3. **Client staging:** implemented in PR #147 with Dexie v4, ordered page validation, canonical digest and stale-stage expiry; cross-restart resume is not implemented.
4. **Atomic swap:** implemented in PR #147 as a target-workspace-only Dexie transaction; preserves local-only/other workspaces and unrelated Outbox/conflicts, quarantines collisions, sets cursor to B.
5. **Replay and race acceptance:** Pull from B is wired; staging/device tests for concurrent Push, membership revoke, tombstones, offline/reconnect and backup/restore remain.
6. **Staging/device acceptance:** two devices and offline/reconnect before any feature-flag decision.

A milestone is not complete merely because endpoints compile. All database and client tests plus staging/device acceptance must pass.

## 10. Explicit safety boundaries

- Migration(s) remain unapplied in Production until separately approved.
- No deployment, cPanel cron, data upload, feature flag change or public Sync activation.
- No ledger pruning, compaction or retained-floor advancement.
- No automatic merge, overwrite, cross-workspace reassignment or Local-only bootstrap.
- Keep `VITE_ENABLE_SYNC_ACCOUNT_UI=false`.
