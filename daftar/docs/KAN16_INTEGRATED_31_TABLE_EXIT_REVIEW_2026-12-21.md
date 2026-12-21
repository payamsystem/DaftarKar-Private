# KAN-16 — integrated 31-table data ownership and integrity exit review

Date: 2026-12-21  
Scope: current Dexie v4 schema, application Store/UI consumers, FormHost registry, Service callgraph, transaction context, FK/purge behavior, Backup/Reset/Trash and local Sync infrastructure.  
Status: **integrated review in progress — not an approval to close KAN-16**.

## 1. Executive result

The repository has 31 physical Dexie tables. The current evidence is distributed across the database ownership audit (#175), transaction-context audit (#176/#177), FK/purge work (#178–#183), FormHost audit (#185), UI read-consumer audit (#186), category/channel race coverage (#188), and the app_settings boundary reconciliation (#189). This document consolidates the current evidence and makes the remaining unknowns explicit; it does not claim that every runtime path has been exhaustively proven.

- 24 tables are in `DATA_TABLES` and are mirrored/reset locally.
- 23 tables are in `BACKUP_TABLES`; `notification_state` is intentionally local and excluded from portable Backup.
- Seven tables are outside `DATA_TABLES`: `backup_history`, `snapshots`, four `sync_*` tables and `snapshot_staging`.
- UI AST audit: 184 TS/TSX files, 320 statically resolved read callsites, 25 tables with reads, six without Zustand reads, two bounded dynamic accesses, one whole-store subscription, zero parse errors.
- FormHost audit: 24 FormTypes, 24 registry entries, 46 Service calls, zero unregistered form types, zero registry errors, zero parse errors.
- Service callgraph: 25 Service modules, 118 callable exports, 116 with resolved in-source callsites; two candidates remain unreferenced by static in-source callsites.
- Transaction audit: 3,570 function nodes, 4,324 call edges, 243 write sites and zero parse errors; 75 unknown classifications are test-only. Eighteen writes outside transaction roots were triaged: ten non-Sync cases showed no multi-table invariant requiring a wider transaction; eight Notes Sync/Snapshot staging writes remain unchanged pending a real staging API.
- PR #188 added category/channel concurrency regression tests; PR #189 reconciled the app_settings logical ownership policy with actual whole-row Backup behavior.

## 2. Table-by-table crosswalk

Legend:
- **Store/Reset**: membership in `DATA_TABLES`.
- **Portable Backup**: membership in `BACKUP_TABLES`.
- **Trash**: membership in `TrashTable` and covered by the generic soft-delete/restore/purge cycle unless a specialized rule is noted.
- **Sync**: this describes repository-local infrastructure/policy only. It does not imply network Sync is enabled or accepted.

| # | Table | Owner / principal readers and writers | Store / Reset | Portable Backup | Trash / integrity boundary | Sync / open evidence |
|---:|---|---|---|---|---|---|
| 1 | `app_settings` | Core preferences; Settings service, defaults, settings hooks and many forms | Yes | Yes, workspace fields only (D-022) | Not Trash; category/account deletion clears affected defaults | One physical row; portable Backup exports currencyLabel/reminders/advertisingCategoryId. Device-local preferences/default IDs are neutralized in export and preserved on import; Replace rebinds defaults by semantic identity; Merge preserves destination defaults. |
| 2 | `categories` | Shared taxonomy; Settings service; Finance, CRM, Work, Growth, Knowledge and Advertising consumers | Yes | Yes | Not Trash; referenced categories are archived; unused categories deleted with settings cleanup in one transaction | Category deletion race tests cover Transaction, Project, Customer and Task creation (#188). |
| 3 | `accounts` | Finance service; Finance pages, reports and derived balance selectors | Yes | Yes | Not Trash; account deletion path must preserve/detach financial references per Finance rules | Local business data; no network Sync acceptance. |
| 4 | `transactions` | Finance service; Finance/CRM/Project/Campaign dashboards and reports | Yes | Yes | Trash-capable; purge detaches references rather than silently deleting financial history; installment plan purge preserves transactions and clears installmentId | Financial data remains outside accepted network Sync. |
| 5 | `obligations` | Finance/Obligations service; finance pages and reminders | Yes | Yes | Trash-capable; customer/project references are detached; linked transactions retained | Local only for current release boundary. |
| 6 | `installment_plans` | Obligations service; Installments, Customer/Project and Finance views | Yes | Yes | Trash-capable; specialized purge removes installments and linked reminder, preserves transactions with detached installmentId; rollback covered (#179) | Local only; no staging API. |
| 7 | `installments` | Obligations service; derived from installment_plans and transactions | Yes | Yes | Child table, not a TrashTable member; removed through plan lifecycle; rollback covered by specialized purge tests | Local only. |
| 8 | `customers` | CRM service; CRM, Finance, Work, Notes, Advertising and reports | Yes | Yes | Trash-capable; broad FK detach and orphan history cleanup; rollback after final parent delete covered (#181–#183) | Channel/category refs protected in CRM transaction scopes; channel update race tested (#188). |
| 9 | `leads` | CRM service; Leads, FollowUps, Dashboard, Campaign and Customer views | Yes | Yes | Trash-capable; converted customer, follow-ups, interactions and activity history handled by purge policy | Channel create/update race coverage added (#188); no network Sync acceptance. |
| 10 | `interactions` | CRM service; CustomerDetail and LeadDetail | Yes | Yes | Trash-capable; customer/lead relationships handled in purge matrix | Local only. |
| 11 | `follow_ups` | CRM service; FollowUps, Customer/Lead details, Calendar and Dashboard | Yes | Yes | Trash-capable; linked Reminder behavior is guarded; customer/lead purge handles references | Local only. |
| 12 | `projects` | Work service; Projects, ProjectDetail, Calendar, CRM and Finance consumers | Yes | Yes | Trash-capable; transaction/obligation/plan/task/note/idea/activity references detached or cleaned; rollback covered | Category reference race tested (#188); no network Sync acceptance. |
| 13 | `tasks` | Work service; Tasks, Calendar, Project/Customer details, Search and Dashboard | Yes | Yes | Trash-capable; idea back-reference and Reminder guard handled; purge rollback covered | Category reference race tested (#188); no network Sync acceptance. |
| 14 | `reminders` | Reminder service plus Finance/CRM/Work/Growth aggregate services; Reminders, Calendar, Dashboard and Overlays | Yes | Yes | Trash-capable; polymorphic entityType/entityId link guarded; plan reminder tracks next unpaid installment | Local schedule semantics; server acceptance not performed. |
| 15 | `growth_activities` | Growth service; Growth pages, Calendar and Dashboard | Yes | Yes | Trash-capable; occurrences and Reminder cleaned; rollback/purge covered (#179) | Local only. |
| 16 | `growth_occurrences` | Growth service; Growth history/report and activity detail | Yes | Yes | Child/history table, not independently Trash-capable; removed through activity purge | Local only. |
| 17 | `growth_goals` | Growth service; GrowthDashboard | Yes | Yes | Trash-capable; included in table-driven Trash lifecycle (#173) | Local only. |
| 18 | `advertising_channels` | Marketing service; Channels, Campaigns, CRM and reports | Yes | Yes | Not Trash; delete refuses when campaign/lead/customer references exist in one transaction | Customer and Lead channel-reference races covered (#188); campaign create/update races already covered. |
| 19 | `advertising_campaigns` | Marketing service; Campaign, CRM and Finance consumers | Yes | Yes | Trash-capable; channel/customer/lead/transaction references handled by purge rules | Campaign channel create/update race coverage exists; no network Sync acceptance. |
| 20 | `ideas` | Content service; Ideas, Notes, Projects and Tasks | Yes | Yes | Trash-capable; task/project and note relationships handled; Idea conversion rollback tests cover project/task creation and back-reference | Local only. |
| 21 | `ai_tools` | Content service; AiTools and category selectors | Yes | Yes | Trash-capable; category relationship protected; lifecycle covered by Trash matrix | Local only. |
| 22 | `notes` | Content service; Notes, Customer/Project details and Search | Yes | Yes | Trash-capable; soft-delete/restore and permanent deletion rules; opted-in Outbox writes are locally atomic | Notes client/outbox code exists but no network acceptance; local-only notes remain out of workspace Outbox. |
| 23 | `activity_log` | Core cross-cutting activity service; history/detail consumers | Yes | Yes | Not Trash; parent purge detaches/removes orphan-only records; rollback covered in CRM/project/customer paths | Local activity history; no server-authoritative audit acceptance. |
| 24 | `notification_state` | Device notification state service and Overlay/notification reads | Yes | **No** | Not Trash; cleared by local Reset | Device-local by D-015; excluded from portable Backup. |
| 25 | `backup_history` | Backup service; Backup UI/history | Yes (Store mirror) | No | Not Trash; local operation history | Device-local; retained outside portable payload. |
| 26 | `snapshots` | Backup recovery service: take/list/restore; capped local snapshots | No | No | Not Trash; local recovery store; not removed by business Reset | Device-local recovery; no Sync. |
| 27 | `sync_state` | Notes/Snapshot clients and AccountSync UI direct Dexie reads | No | No | Not Trash; local Sync state | Device-local state/cursor/consent. Network Sync remains disabled. |
| 28 | `sync_outbox` | Local command execution and Notes/Snapshot clients | No | No | Not Trash; local pending/blocked operation queue | Outbox writes are locally transactional where opted-in; no live API acceptance. |
| 29 | `sync_conflicts` | Notes/Snapshot clients; AccountSync UI direct Dexie reads | No | No | Not Trash; local conflict ledger | Conflict creation/resolution paths exist locally; no server acceptance. |
| 30 | `sync_tombstones` | Schema/type and Snapshot transaction scope only; no operational read/write callsite found | No | No | Not Trash; schema-reserved at present | No production tombstone producer identified for general hard deletes. Do not delete until a separate protocol decision. |
| 31 | `snapshot_staging` | Snapshot client: stale cleanup, page bulkPut, count/sort and final/finally cleanup | No | No | Not Trash; temporary staging isolated from live Notes until final transaction | Device-local temporary staging; real API acceptance blocked. |

## 3. Cross-cutting integrity evidence

### 3.1 FK and purge

- The Trash surface contains 16 entity tables and the table-driven lifecycle test exercises soft-delete, restore and purge for every member (#173).
- Specialized parent purge and rollback evidence covers customers, projects, leads, obligations, advertising campaigns, ideas and tasks (#178), installment plans and Growth activities (#179), and multi-table parent cleanup for five parent types (#181).
- CRM orphan-history rollback failure injection was moved to the final parent-delete write and corrected in #183.
- The generic Trash implementation is a domain-specific detach/cleanup policy, not a database-enforced FK cascade. Therefore this matrix does not imply Dexie enforces referential integrity automatically.
- Child tables `installments` and `growth_occurrences` are not Trash entities; they are owned by parent lifecycle operations. `activity_log` and `reminders` have cross-cutting/polymorphic semantics and require explicit service guards.
- Category and advertising-channel references are outside the Trash registry. Category deletion archives referenced rows and now has race tests for all identified business writers; channel deletion refuses while any campaign/lead/customer references it and has race tests for customer/lead paths.

### 3.2 Transactions and outside writes

- The interprocedural audit reports 243 write sites, 3,570 function nodes, 4,324 call edges and zero parse errors.
- All 75 unknown classifications were test-only.
- Eighteen outside-root writes were triaged. Ten non-Sync writes were either seed/demo, single-table state/history, or independent cancellation/goal/notification operations; no multi-table atomicity defect was established in the reviewed callsites.
- Eight Notes Sync/Snapshot staging writes remain deliberately unchanged pending a real test API. No network request or Sync UI activation is authorized by this audit.
- MA-01, reviewed MA-02 payment paths, MA-03, F2-08 and F2-09 are Fixed and are not open backlog items.

### 3.3 UI, FormHost and Service callgraph

- UI read audit found 320 resolved callsites across 184 files. Six tables without Zustand reads were individually mapped to direct Dexie or infrastructure consumers; none is declared dead.
- Two dynamic Store accesses are bounded generic `useAlive(table)` and `useById(table)` parameters constrained to `DataTableName`.
- FormHost audit resolved 24 registered form types and 46 Service calls without unregistered entries.
- Repository-wide searches for `getEntityReminderOffset` and `reorderCategories` found only declarations and audit/documentation references, with no in-repository code consumer or string lookup. This is negative evidence, not proof against external consumers, reflection or runtime injection. Neither export is removed.

### 3.4 app_settings and Backup

- D-016 classifies fields logically for future Sync ownership, but `app_settings` remains one physical row.
- D-022 implementation: portable Backup exports workspace fields only (`currencyLabel`, `reminders`, `advertisingCategoryId`) and neutral placeholders for device-local fields. Replace/Merge preserve destination preferences; Replace maps local defaults by semantic identity. Schema v3 accepts legacy v1/v2 while ignoring their local values.
- The owner approved D-022; field-selective Backup is implemented and covered by encrypted round-trip, legacy v2 import, cross-device merge and local-default remapping tests. The physical `app_settings` row remains unchanged.

## 4. Explicitly unresolved / blocked

1. **Runtime/external reference proof for the two Service candidates:** in-repository source and string searches found no consumers; public API compatibility and runtime/reflection consumers outside this repository cannot be proven from GitHub source alone. Keep both exports.
2. **Sync staging acceptance:** requires a real test API and separate two-device acceptance. Do not enable Sync or fabricate staging evidence.
3. **Field-level Backup policy for app_settings:** closed by owner decision D-022 and implementation; legacy schema compatibility is tested.
4. **Per-table semantic acceptance:** this crosswalk consolidates static and existing regression evidence; it is not a claim that every user journey, crash-recovery case or real-device scenario has been manually exercised.
5. **Remaining FK edge cases:** if subsequent source/AST review identifies any additional writer or parent relationship outside the named purge/race coverage, add a focused regression before closure.

## 5. KAN-16 exit gate

KAN-16 may move to Done only after:
- [ ] Every one of the 31 tables has a verified owner, read/write path, Store/Backup/Reset/Trash/Sync classification and explicit exception rationale.
- [ ] Every destructive parent purge has its reference list reconciled with schema indexes/types and rollback evidence at the last destructive write.
- [ ] All category/channel and other non-Trash reference writers are covered by transaction/race invariants.
- [ ] The two unreferenced Service exports have a documented keep decision and repository-wide search evidence; no unsafe deletion.
- [x] app_settings field-selective Backup policy is accepted by the owner (D-022), implemented and covered by legacy/round-trip tests.
- [ ] Sync staging is either formally marked blocked/out-of-scope pending API, or accepted against a real test environment; network Sync remains disabled until then.
- [ ] ROADMAP, PROJECT_STATUS, this matrix and Jira issue KAN-16 agree on the same status and evidence.

**Current decision:** KAN-16 remains **In Progress**. This document consolidates evidence and narrows the remaining decisions; it does not close the issue or authorize KAN-32/runtime refactoring.
