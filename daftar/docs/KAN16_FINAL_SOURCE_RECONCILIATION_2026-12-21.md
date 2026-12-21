# KAN-16 — final source reconciliation for FK, Trash, Backup and Reset

Date: 2026-12-21  
Base: `main` at `f5f66a84485e154a5431eabfbf5a3bb2156c69b3`  
Scope: source-level reconciliation only; no runtime, schema, migration, Sync, release or deployment changes.

## 1. FK and parent-purge reconciliation

The current Dexie v4 schema and `services/trash.ts` were read side by side. The current `REFERENCES` map covers these direct parent references:

| Purged parent | Child table / field references detached |
|---|---|
| `customers` | `transactions.customerId`, `obligations.customerId`, `installment_plans.customerId`, `projects.customerId`, `tasks.customerId`, `notes.customerId`, `follow_ups.customerId`, `interactions.customerId`, `activity_log.customerId`, `leads.convertedCustomerId` |
| `projects` | `transactions.projectId`, `obligations.projectId`, `installment_plans.projectId`, `tasks.projectId`, `notes.projectId`, `ideas.projectId`, `activity_log.projectId` |
| `leads` | `customers.leadId`, `follow_ups.leadId`, `interactions.leadId`, `activity_log.leadId` |
| `obligations` | `transactions.obligationId` |
| `advertising_campaigns` | `transactions.campaignId`, `leads.campaignId`, `customers.campaignId` |
| `ideas` | `notes.ideaId`, `tasks.ideaId` |
| `tasks` | `ideas.taskId` |

Two child relationships are handled by explicit specialized logic rather than the generic map:

- Purging an `installment_plan` detaches `transactions.installmentId`, removes its `installments`, and removes the plan reminder. Financial transactions are retained.
- Purging a `growth_activity` removes its `growth_occurrences` and reminder.

Polymorphic reminder references use the `[entityType+entityId]` index and the explicit `REMINDER_ENTITY` mapping. `activity_log.entityType/entityId` is historical polymorphic audit identity, not an enforced FK: the purge path deliberately preserves the log and clears its typed `customerId`/`projectId`/`leadId` ownership column. Existing regression tests assert that behavior. It must not be described as a normal FK cascade.

Additional guards and transaction behavior:

- Workspace-scoped Notes are rejected by permanent local purge until a server-side deletion policy exists.
- `emptyTrash` preflights workspace Notes, computes the union of affected stores, and runs all nested purges in one outer read-write transaction. A later failure rolls back the complete batch.
- The 16 Trash-capable entity lifecycle is covered by the existing table-driven lifecycle suite (#173); specialized parent detach/orphan/rollback evidence is in #178–#183; installment and Growth behavior is in #179; category/channel race coverage is in #188.
- CRM follow-ups/interactions with a second surviving parent are detached, not deleted. History with neither parent is deleted; unrelated pre-existing unlinked rows are preserved.
- No additional direct parent FK outside the current map was identified in the schema/source reconciliation. This is source-level evidence, not a claim that IndexedDB enforces relational FKs automatically.

## 2. Non-Trash reference writers

### Categories

`categoryUsage` checks all eight current category/service-type reference fields: `transactions.categoryId`, `projects.serviceTypeId`, `customers.typeId`, `growth_activities.categoryId`, `ai_tools.categoryId`, `ideas.categoryId`, `notes.categoryId`, and `tasks.categoryId`.

`deleteCategory` performs usage checks, archive/delete and `app_settings` cleanup in one read-write transaction over the relevant stores. If used, the category is archived; if unused, it is deleted and matching `defaultIncomeCategoryId`, `defaultExpenseCategoryId` and `advertisingCategoryId` pointers are cleared. Rollback and race tests cover the previously identified writers (#188 and the existing write-path regression suite).

### Advertising channels

`deleteChannel` checks `advertising_campaigns.channelId`, `leads.sourceChannelId` and `customers.sourceChannelId` in the same read-write transaction as deletion; a referenced channel is refused and must be deactivated instead. Campaign create/update and Customer/Lead reference races are covered by existing tests and PR #188.

## 3. Backup and Reset behavior verified in source

- Dexie v4 has 31 physical tables: 24 `DATA_TABLES`, 23 `BACKUP_TABLES`, and seven local/infrastructure tables outside `DATA_TABLES`.
- `notification_state` is in Store/Reset but not portable Backup. Legacy format-1 payloads containing it are accepted and the field is ignored.
- D-022 now governs portable `app_settings`: export carries only workspace fields (`currencyLabel`, `reminders`, `advertisingCategoryId`) and neutral/null compatibility placeholders for local fields. Replace/Merge apply workspace fields while retaining destination device preferences and defaults; Replace remaps local account/category defaults by semantic identity. Backup schema v3 accepts legacy v1/v2 and ignores their local settings.
- Backup Replace is fail-closed for missing tables and transactional across all 23 portable tables plus `backup_history`; the pre-restore safety snapshot is intentionally outside that transaction.
- Reset snapshots first, then clears all 24 `DATA_TABLES` and rebuilds defaults in one transaction.
- Existing tests compare rollback across all 23 portable tables on failed Replace and all 24 reset tables on failed default initialization; the device-local notification state tests also pass by design.

### Approved policy: `app_settings` (D-022)

The owner approved field-selective portable Backup. Runtime now exports only workspace-scoped settings and neutral compatibility placeholders for device-local fields. Replace preserves destination preferences and rebinds local account/category defaults by semantic identity; Merge applies workspace settings but retains local preferences/default IDs. Legacy schema v1/v2 remains readable and remote local values are ignored with a warning. Regression coverage includes encrypted round-trip, legacy import, cross-device merge and semantic default remapping.

## 4. Exit-gate disposition

| Gate | Result |
|---|---|
| Current FK map vs schema and specialized child cleanup | Source-reconciled; no additional direct parent relationship found |
| Last-write rollback and batch rollback | Existing regression evidence covers the reviewed parent paths and `emptyTrash`; no new runtime defect found |
| Category/channel reference races | Covered by existing tests and PR #188 |
| Backup/Reset atomicity | Existing all-table rollback tests cover 23 Backup tables and 24 Reset tables |
| `app_settings` field-level portable Backup policy | **Approved and implemented by D-022**; schema v3, legacy v1/v2 compatible |
| Sync staging/API acceptance | **Blocked**: no real staging API or two-device acceptance; do not enable network Sync. A disposable CI API environment is not equivalent to hosted staging |
| Two Service exports without direct callsites | Keep both; repository-wide searches found declarations/docs only, but external/reflection consumers cannot be disproved from this repository |
| Manual end-to-end / crash-recovery acceptance | Not implied by automated tests or static audits; remains a separate product acceptance caveat |

## 5. Conclusion

This pass reconciles the current FK/purge source, category/channel writers, Backup and Reset implementation against the integrated 31-table review. The owner has now approved D-022 and the field-selective `app_settings` Backup policy is implemented with legacy compatibility and regression coverage. Real hosted Sync staging remains explicitly blocked until an actual API environment is available.

KAN-16 remains **In Progress**. This report does not authorize KAN-32, network Sync activation, migration, Release, deployment or store submission.


## D-022 implementation verification — 2026-12-21

- Owner approval: option 2. Implementation PR #192 merged as `d16bfde4dad853b0922095d2149d1be0e95cee2e`.
- Shared Validation run #881 (`50740029838`) succeeded on PR head `44818dd606a486f903647ce3d58e8b688976f67c`, including TypeScript, ESLint, unit/integration, architecture/database/transaction/service/form/UI audits, Browser E2E, production Web/PWA build, CSP Report-Only and isolated enforced-mode verification.
- The physical `app_settings` row and Dexie schema remain unchanged; portable Backup schema v3 applies the field-selective policy while accepting legacy v1/v2.
