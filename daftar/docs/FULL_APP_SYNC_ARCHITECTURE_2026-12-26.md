## Current delivery status — 2026-12-26

- PR #219 delivered the Full-App Sync implementation; PR #222 merged additional two-device acknowledgement acceptance coverage (`af9210aadf4ef3dbe411476e42a0075900d7c3b1`).
- MariaDB integration now verifies per-device monotonic watermarks, idempotent retry, minimum safe floor, regression and ahead-of-server rejection. Sync API Integration #193 passed; Shared Validation #1038 core tests and static audits passed while browser E2E/CSP build checks were still running.
- Account registration, verification, login, refresh, logout, recovery/reset and session revocation have synthetic integration coverage; SMTP delivery requires real inbox verification.
- Native Account/Sync UI remains unavailable in Tauri: the AccountSync screen intentionally skips native runtime, and API origin/CORS/CSP integration is not yet implemented. Do not claim six-platform Sync support.
- Production runtime remains disabled; Migration 011 remains unapplied to Production. Physical two-device and platform acceptance, owner backup/schema approval and explicit security/activation authorization remain outstanding.

---

## Current implementation and acceptance status — 2026-12-26

- PR #219 is merged to `main` (`2330b478bd33c1b9e8956b5993f8e5f70cbd0d5d`); the implementation includes 21 canonical entities, Workspace ownership, Outbox, generic Push/Pull, atomic Snapshot restore, conflict resolution, tombstones and per-device acknowledgement source.
- Server integration tests cover authentication lifecycle and synthetic two-device Snapshot/Pull boundaries. A follow-up test change adds independent per-device acknowledgement watermark assertions; physical devices remain a separate owner acceptance gate.
- Shared Validation #1035 had Unit/Integration tests and static checks successful at the last inspection, while Browser E2E and downstream CSP/build checks remained in progress.
- Production runtime Sync is disabled. Migration 011 is not applied to Production. No production deployment or activation is authorized by source merge or CI alone.

---

## Authoritative Full-App Sync delivery status — 2026-12-26

This status supersedes older PR-state and validation statements below. PR #219 is **MERGED** into `main` by squash commit `2330b478bd33c1b9e8956b5993f8e5f70cbd0d5d`.

- Delivered source: canonical 21-entity registry, Workspace ownership, domain Outbox wiring, generic Push/Pull, all-entity Snapshot staging/restore, conflict handling, local tombstones, strict legacy `contact` to `customer` projection, and authenticated per-device acknowledgement.
- Migration `server/migrations/011_sync_device_acknowledgements.sql` is merged as source only. It has **not** been applied to Production.
- Production Sync remains disabled. No Production database, host configuration, deployment, account, or user data was changed.
- Automated tests and CI have **not** run. The available connected GitHub actions operations in this execution do not expose workflow dispatch or direct test execution, and no local repository runner is available. The merge itself is confirmed; validation is not.
- Still required before Production: run automated test suite and CI, resolve failures, verify backup and actual target schema, obtain owner approval for Migration 011 in an approved environment, then complete two-device and six-platform acceptance (Web/PWA, Windows, Linux, macOS, Android, iOS), including credential-store and network-permission behavior.
- Owner acceptance runbook: `server/docs/FULL_APP_SYNC_OWNER_ACCEPTANCE_RUNBOOK_2026-12-26.md`.
- Merge is not deployment approval and does not authorize enabling Sync.

---

# Full-app Sync architecture and implementation contract

Date: 2026-12-26
Repository: `payamsystem/DaftarKar-Private`
Baseline: `ae7b430ee3f34c2d71ebb8eed6d9808a8b962746` (PR #217)

## Implementation status — 2026-12-26

This is the implementation contract and current delivery record for PR #219. The branch contains the 21-entity canonical registry, Workspace-scoped Outbox, generic Push/Pull, all-entity Snapshot staging/restore, conflict handling, local tombstones, legacy contact-to-customer compatibility, and authenticated per-device applied-cursor acknowledgements.

- Canonical server Push allow-list and DTO validation cover the 21 canonical entities; legacy `contact` remains a read-only compatibility input.
- Client Pull and Snapshot normalize legacy contact to Customer and fail closed on unknown or ambiguous payloads.
- Migration `011_sync_device_acknowledgements.sql` and the authenticated acknowledgement endpoint are source-only. The migration is not applied to Production.
- Pull acknowledgements are sent only after the local page transaction commits. Snapshot acknowledgements are sent only after atomic local restore. A failed acknowledgement is retried from the persisted local cursor on the next Sync pass.
- The server exposes the minimum acknowledgement watermark across registered devices. It is a safety signal only; no tombstone or change-log pruning is implemented.
- PR #219 remains Draft. No tests or CI were run by owner instruction; physical multi-device and platform acceptance remain outstanding.
- Production Sync remains disabled. No production database, host configuration, account, migration, or user data was changed.

## Product invariants

1. Local-first remains the default. The app must remain fully usable without an account, network, or workspace.
2. No network request carrying personal/business records occurs until the user explicitly opts in, selects the account/workspace, reviews the bootstrap scope, and confirms the initial transfer.
3. Disabling Sync stops future network transfer but does not delete local or remote data.
4. A workspace is the isolation boundary. Never infer workspace membership from a client-supplied entity ID; enforce authenticated membership on every operation.
5. Never merge records across accounts/workspaces automatically.
6. No server-side SQL mirror of business tables is introduced in this protocol phase. The server stores versioned opaque entity snapshots in the existing sync record/change model; client adapters validate and materialize them into local domain tables.
7. No silent last-write-wins. Revision mismatch creates a durable conflict requiring explicit resolution.
8. Deletions are tombstones. No physical purge/retention job is introduced by Sync.
9. Every operation is idempotent, bounded, schema-versioned, and replay-safe.
10. Sync remains disabled in public runtime/build flags until the exit criteria below are demonstrated on real supported clients and authorized accounts.

## Canonical entity registry

The client protocol must use stable snake_case entity names. The registry is the single source of truth shared by client validators, server allow-list, tests, and documentation.

| Entity type | Local table | Dependencies / references | Bootstrap order |
|---|---|---|---:|
| category | categories | none | 10 |
| account | accounts | none | 10 |
| customer | customers | category/type lookup; campaign; lead conversion | 20 |
| lead | leads | campaign/channel; converted customer | 20 |
| project | projects | customer; service category | 30 |
| idea | ideas | category; project; task | 30 |
| task | tasks | project; customer; category; idea | 40 |
| note | notes | category; customer; project; idea | 40 |
| interaction | interactions | customer or lead (exactly one where required) | 50 |
| follow_up | follow_ups | customer or lead | 50 |
| reminder | reminders | polymorphic entity reference | 60 |
| obligation | obligations | customer; project | 60 |
| installment_plan | installment_plans | customer; project | 60 |
| installment | installments | installment_plan | 70 |
| transaction | transactions | account; to_account; category; customer; project; campaign; obligation; installment | 80 |
| channel | advertising_channels | none | 10 |
| campaign | advertising_campaigns | channel | 20 |
| growth_activity | growth_activities | category | 30 |
| growth_occurrence | growth_occurrences | growth_activity | 40 |
| growth_goal | growth_goals | none | 30 |
| ai_tool | ai_tools | category | 30 |

The current local type union and registry include all 21 canonical types. Legacy server `contact` is retained as a strict read-only compatibility projection to `customer`; it is not emitted by the current client and is not rewritten on the server.

### Explicitly excluded from cross-device business Sync

- `activity_log`: derived/audit timeline; only include if a separate product decision establishes it as user-authored canonical data.
- `notification_state`: device-local read state.
- `backup_history`, `snapshots`, `snapshot_staging`: local recovery/backup implementation state.
- `sync_state`, `sync_outbox`, `sync_conflicts`, `sync_tombstones`: protocol bookkeeping, never recursively synced.
- Browser/native credentials, sessions, tokens, push tokens, device identifiers, OS settings, cache, transient UI state and notification delivery state.
- `app_settings`: split into an explicit allow-listed portable preference subset (locale-independent display preferences only if approved) and device-local settings. Never sync secrets, notification permissions, device-specific theme/system values, or account/session state.

Attachments currently represented by project metadata links are not file synchronization. Preserve metadata only and clearly state that linked files themselves are not uploaded or downloaded until a separate encrypted attachment protocol is designed and accepted.

## Record envelope (protocol v2)

Every push/pull/snapshot item must validate this envelope before touching local domain tables:

- `protocol_version`: integer; v2 for this registry.
- `entity_type`: exact allow-listed canonical type.
- `entity_id`: stable UUID.
- `revision`: positive server revision on server-originated records.
- `base_revision`: non-negative revision on client push.
- `deleted`: boolean tombstone marker.
- `payload`: validated entity DTO; no unknown keys for security-sensitive fields.
- `updated_at`: normalized UTC timestamp.
- `operation_id`: stable idempotency UUID; reused on retry with byte-identical canonical request.

Do not send raw Dexie objects. Each entity requires explicit `toSyncDto` / `fromSyncDto` validators, field allow-lists, size limits, and tests. Strip computed fields and never include local paths, credentials, tokens, or browser/device internals.


## Per-device acknowledgement and retention

The server stores one monotonic applied-sequence watermark per authenticated `(workspace_id, device_id)`. A device is registered at zero on first Sync participation. Clients acknowledge only after a Pull page commits locally or after a Snapshot is atomically applied. Snapshot acknowledgement covers tombstones through its high-water mark. The server rejects acknowledgement ahead of the Workspace high-water mark and cursor regression. The minimum registered-device watermark is exposed as a conservative safe floor; it does not authorize cleanup.

Tombstones and `sync_changes` remain append-only. No TTL, compaction, purge, cron, or acknowledgement-row cleanup is implemented. Revoked-device rows remain and may hold the floor back. Migration 011 is source-only and requires owner backup/schema review before any deployment. See [SYNC_DEVICE_ACKNOWLEDGEMENT_POLICY_2026-12-26.md](../../server/docs/SYNC_DEVICE_ACKNOWLEDGEMENT_POLICY_2026-12-26.md).

## Initial bootstrap and relationship integrity

1. Require explicit workspace selection and a read-only inventory grouped by entity type, including total, eligible, excluded, deleted, and unresolved-reference counts. Do not transmit content during preview.
2. Require a second explicit confirmation showing the exact scope and the fact that selected records will be copied to the selected workspace.
3. Take a consistent remote snapshot at a server high-water mark. Download in bounded pages into staging tables, validate every envelope and relationship, and do not expose partial imports to normal app queries.
4. Upload local records in dependency order. References to excluded or missing parents must block the child and appear in a reviewable report; never silently null a relationship.
5. Resolve deterministic unique-key collisions (for example category/account names) through an explicit policy. Do not overwrite a remote record merely because a local label matches.
6. Commit the staged initial import atomically at the client database transaction boundary. If validation or quota fails, discard staging and preserve the pre-bootstrap local dataset.
7. Persist cursor and per-entity revisions only after the corresponding page/transaction commits.
8. Replay changes after the snapshot high-water mark through ordinary Pull. A cursor reset must use a fresh immutable snapshot, not an ad hoc full-table fetch.

## Incremental operation semantics

- Push and Pull are bidirectional for every registered entity.
- Push is bounded by record count and canonical encoded bytes; enforce both per-record and per-batch limits.
- Pull pages are bounded and stable by monotonically increasing workspace sequence.
- Idempotency key reuse with a different request hash is rejected.
- Revision mismatch creates a conflict with base/local/remote snapshots and does not advance local revision.
- Soft delete and restore are represented as versioned tombstone transitions; a later restore is a new revision.
- A parent deletion with live children is surfaced as a relationship conflict; no cascading destructive deletion is inferred.
- Network failures retain outbox entries with bounded exponential backoff and jitter; authorization/schema/validation failures are blocked and surfaced, not retried indefinitely.
- A local edit made while a push is in flight must not be overwritten when the acknowledgement arrives. Acknowledge only the exact operation/revision that was sent.
- Conflict resolution choices are per entity and transactionally update the local row, outbox, and conflict record. Keep-local rebases against the latest server revision; keep-remote replaces the local DTO only after validation. A manual field merge is optional later, never implicit.

## Security and privacy requirements

- Authenticate every request; verify active user, active device/session, workspace membership and revocation inside the same transaction as data access.
- Rate-limit bootstrap, push, pull, snapshot, conflict and export endpoints independently.
- Enforce UUID format, canonical entity allow-list, DTO schema, maximum nesting depth, payload byte limits, page limits and total snapshot limits.
- Prevent cross-workspace entity ID probing and return non-enumerating errors where appropriate.
- Keep TLS certificate validation mandatory. Never put tokens or personal payloads in logs, analytics, URLs, exception messages or telemetry.
- Encrypt sensitive local credential material with each platform's native credential store. Browser/local database encryption is a separate threat-model decision; do not imply IndexedDB is encrypted at rest.
- Document data categories, purpose, workspace sharing, export/deletion behavior and retention before asking for consent.
- No purge/retention cleanup or account-wide destructive behavior without a separately approved policy.

## Required test matrix

### Server
- Every canonical entity accepted; unknown/legacy entity behavior explicitly tested.
- Auth/session/device/workspace isolation for every operation.
- Idempotent replay, mismatched idempotency key, concurrent push, revision conflict.
- Tombstone, restore, parent-child deletion conflict.
- Cursor bounds, retained-floor resync, snapshot consistency under concurrent push.
- Payload, batch, page, nesting and snapshot size limits.
- Rate limits and revoked membership during in-flight requests.

### Client
- DTO round-trip for every entity and schema version.
- Dependency-ordered bootstrap with cycles/missing parents/unique collisions.
- Atomic staging rollback on invalid payload, quota failure and interrupted import.
- Outbox retry, duplicate acknowledgement, edit-during-flight, offline/online transitions.
- Conflict keep-local, keep-remote and unresolved conflict persistence.
- Tombstone propagation and restore across devices.
- No network call before consent; disable Sync blocks future transfer but preserves data.
- Backup/export and restore retain stable IDs and do not accidentally enroll records in a different workspace.

### Cross-platform acceptance
- Web/PWA, Windows, Linux, macOS, Android and iOS separately.
- Two independently authenticated devices in the same workspace; verify create/update/delete/restore in both directions for every entity family.
- A third account/workspace cannot see any record or infer record existence.
- Offline edits on both devices produce explicit conflicts and never silently lose data.
- Native credential storage and network permission are verified on real devices, not inferred from mocks or compile checks.

## Delivery sequence and hard gates

| Phase | Deliverable | Exit evidence |
|---|---|---|
| 0 | Registry, DTOs, schema versioning, threat/privacy review | reviewed registry + DTO contract + automated schema tests |
| 1 | Generic server protocol v2 and compatibility handling | server integration suite green; legacy data behavior documented |
| 2 | Client engine (outbox, pull, conflict, tombstones) | deterministic unit/integration tests; no Notes-only branches |
| 3 | Entity adapters and dependency graph | round-trip and relational tests for all registry entries |
| 4 | Atomic full bootstrap and snapshot recovery | interruption/quota/corruption tests; no partial visible imports |
| 5 | Real account/device acceptance | two-device matrix passed for all platforms in scope |
| 6 | Owner security/privacy acceptance and rollout | explicit owner approval, deployment evidence, rollback plan |

No phase automatically authorizes the next. The public Sync gate remains false until all required evidence is recorded. Do not execute any existing database migration (001–010) as part of this work; protocol evolution must be additive and separately reviewed, and should prefer existing generic sync storage where possible.

## Current implementation boundary in this execution

The connected repository interface can inspect and commit text files, but this execution has no Codespaces/terminal runtime to run PHP/TypeScript tests, inspect generated artifacts, or execute the real two-device matrix. Therefore code changes that broaden the accepted entity allow-list or activate Sync would be unsafe and are intentionally not represented as completed. The next implementation PR must be made in an executable repository workspace and include the automated tests above; this document is the acceptance contract for that work.


## Server Sync DTO validation implementation — 2026-12-26

- `SyncService::push` now accepts schema versions 1 and 2. Version 1 remains backward-compatible with the existing Notes Sync pilot; version 2 requires an entity-specific minimum field set and a matching stable record ID.
- Added canonical top-level field allowlists for all 21 entities, recursive JSON complexity bounds, string/number/boolean/array type checks, finite-number checks and UUID validation for record and relation identifiers.
- The HTTP Push route maps validation failures to 4xx responses. Legacy `contact` remains accepted as a compatibility type.
- This validator protects the generic JSON record store; it does not yet verify that every referenced foreign record exists in the same Workspace, and it does not implement the generic client adapter or full multi-entity snapshot restore.
- No tests, CI, deployment, SQL migration, Production DB/configuration change or Sync activation was performed.


## Generic Workspace client transport — 2026-12-26

- Added a separate protocol-v2 generic Workspace Push/Pull client for all 21 canonical entities. It requires local opt-in, a matching authenticated Workspace and device, and a protocol-v2 Sync state.
- Push sends canonical wire snapshots with base revisions and idempotency IDs, handles conflicts/rejections, rebases later pending writes sharing an accepted base, and uses bounded retry backoff. Pull applies each page transactionally, protects local pending/blocked changes, and records Workspace collision conflicts.
- The transport is intentionally not wired to AccountSync UI yet. Notes-only UI flow remains active; generic bootstrap/snapshot restore, generic conflict resolution UI, foreign-record existence checks and end-to-end acceptance remain incomplete.
- No tests, CI, deployment, migration, Production DB/configuration change or Sync activation was performed.


## Implementation checkpoint — generic restore and conflict lifecycle (2026-12-26)

### Snapshot and restore
- Server Snapshot endpoints materialize the complete Workspace `sync_records` set at a locked sequence. The client downloads bounded pages, verifies canonical SHA-256 digests and stages all pages before touching live stores.
- Client validates every entity envelope and deletion marker, then applies remote records in one Dexie transaction spanning the 21 canonical stores plus Sync state/Outbox/conflicts/tombstones/staging.
- Snapshot absence is not interpreted as permission to delete local data. Local Workspace records missing remotely are preserved and raised as blocked conflicts. Local-only records are not included in the replacement scope.
- Pending/blocked operations, Workspace ID collisions and local unique-index collisions are quarantined. Cross-Workspace collisions are never automatically resolved.
- A `resync_required` Pull response invokes generic Snapshot restore and resets the cursor to the immutable snapshot sequence.

### Bootstrap and consent
- The selected Workspace is the default scope for newly created business records. Passing `workspaceId: null` explicitly keeps a new record device-local.
- Existing records with null/missing Workspace ownership are never assigned implicitly.
- Mutations to explicitly Workspace-scoped records while consent is disabled set local-only `syncDirty`; this marker is excluded from wire DTOs.
- After explicit consent, `queueWorkspaceBootstrap` queues scoped records that have never been synced or changed while consent was off. Queueing is local-only; network transfer still requires the separate Sync Now action.
- Parent operations are added as Outbox dependencies where the local relationship is known. Missing or cross-scope references are not uploaded as valid records.

### Conflict resolution and server reference checks
- Push revision conflicts include the current server DTO so the client can offer a complete two-sided resolution without relying on a future Pull cursor.
- Keep-local requeues the local snapshot using the latest server revision. Use-remote replaces only the matching record and removes its corresponding Outbox operation.
- Conflicts with incomplete snapshots, later queued operations, cross-Workspace ID collisions or local unique-index collisions fail closed and require further/manual handling.
- Server validates known foreign references against records in the same Workspace. A missing parent is retryable (HTTP 409), allowing the client to deliver dependency operations before retrying.
- Optional circular back-references (Customer↔Lead conversion and Idea↔Task conversion) are not used as hard prerequisites; canonical forward references remain validated.

### Current limitations
- Legacy `contact` records are still accepted by the server for compatibility but are not yet mapped into the canonical Customer Snapshot model; a Snapshot containing one fails closed instead of silently dropping it.
- The separate `sync_tombstones` table is not yet the source of truth for acknowledgements/retention. Record deletion currently travels through each entity's `deletedAt` DTO and server tombstone column.
- Cross-platform/multi-device acceptance remains open. Production Sync remains disabled.
- No tests/CI, deployment, SQL migration or Production database/configuration change was performed.

- Backup schema base fields now preserve `workspaceId`, `serverRevision` and `syncDirty` for all business entities. Older backup files omit these optional fields and therefore remain device-local unless a Workspace is explicitly selected later.
- Legacy `contact` records are projected to canonical `customer` only by a strict read-only client adapter during Pull/Snapshot. Unknown or ambiguous payloads fail closed; existing local Customer ID collisions require manual remapping. No server rewrite or migration occurs.


## 2026-12-26 — Local tombstone ledger implementation checkpoint

The local `sync_tombstones` table is now connected to the generic Workspace command and transport paths:

- `sync/tombstones.ts` defines a deterministic key per Workspace/entity and two explicit transitions: local deletion staging (`acknowledgedAt=null`) and server-observed/accepted acknowledgement (server revision plus acknowledgement timestamp).
- Workspace-scoped soft-delete commands stage the tombstone in the same Dexie transaction as the business mutation and Outbox entry. When consent is disabled, the local deletion is still recorded and remains eligible for later explicit bootstrap.
- A successful Push acknowledges the deletion; a successful Push of a restored/active snapshot removes the matching local tombstone.
- Incremental Pull and full Snapshot restore reconcile the local ledger with server-observed deleted/active records. The corresponding business row remains in local storage with its deletion marker; this is not physical deletion.
- Conflict resolution that chooses the remote snapshot also reconciles the tombstone ledger. Keep-local preserves/re-stages a pending local deletion.

Not implemented by this slice:
- Server-side per-device tombstone acknowledgement, safe global acknowledgement floors, and a retention/expiry policy.
- Tombstone compaction, purge jobs, hard-delete support for Workspace-scoped records, or any database migration.
- Cross-device real-world acceptance. No tests/CI, deployment, Production data/configuration change, or Sync activation was performed.

## 2026-12-26 — Legacy contact compatibility boundary

The canonical client registry now exposes `normalizeIncomingSyncEntity` for the legacy server entity type `contact`:

- Pull and Snapshot map a known set of legacy aliases to the canonical Customer wire/domain shape. This is a read projection only; it does not mutate `sync_records`, rewrite server payloads, or change historical revisions.
- Full name is accepted from one consistent `full_name/fullName/name` field or a `first_name + last_name` pair. Conflicting representations fail closed.
- Phone, secondary phone, business, city, social contact fields, email, CRM references, notes, archive/contact dates and timestamps have explicit mappings.
- Unknown fields, incompatible field types, missing identity/name/creation timestamp, or malformed foreign IDs fail closed. Pull does not advance its cursor when normalization fails.
- If a legacy contact maps to an ID already present as a local Customer, the local row is preserved and a `legacy_contact_customer_collision` conflict is created; conflict resolution requires manual remapping.
- Snapshot duplicate canonical identities fail closed rather than silently choosing one representation.

This compatibility layer does not authorize contact writes, server-side migration, data deletion, or automatic merging.



## CI repair update — 2026-12-26

- Merged PR #220 (`8f46c019f503ad350de4e76bd3faaacb1e638d8b`) to fix Sync TypeScript validation failures and remove unused snapshot declarations.
- The isolated MariaDB integration fixture now applies migration 011 (`sync_device_acknowledgements`) before exercising SyncService acknowledgement behavior. This is test-database-only; migration 011 remains unapplied to Production.
- PR #220 is merged. A new workflow run for the merge commit has not appeared in the connected GitHub Actions results yet; do not mark validation green until actual run results are available.
- Production deployment/configuration was not changed; Production Sync remains disabled.
