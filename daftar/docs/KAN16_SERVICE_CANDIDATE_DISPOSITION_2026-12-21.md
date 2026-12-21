# KAN-16 — disposition of the two Service callgraph candidates

Date: 2026-12-21  
Reviewed base: `main` at `7dcef9b5e64f79f71bc0276dc61a1bd7dcd0a2d0` (after PR #193)  
Scope: repository-wide source search and declaration review; no runtime or API changes.

## 1. Search evidence

Repository-wide GitHub code searches were run separately for the exact identifiers:

- `getEntityReminderOffset`
- `reorderCategories`

The results surfaced each function's declaration and references in audit/status documentation only. No additional code consumer, string-based lookup, property-name dispatch, or in-repository callsite was surfaced. This extends the earlier AST callgraph result (118 callable exports; 116 with resolved callsites; two candidates without a resolved callsite).

This is negative static evidence for the current repository default branch. It cannot prove the absence of consumers in unpublished forks, downstream integrations, generated code, reflection, or runtime injection. No claim is made about consumers outside this repository.

## 2. Source behavior reviewed

- `getEntityReminderOffset(entityType, entityId)` reads the reminder rows for the entity and returns the offset of the first active, non-deleted reminder with a non-null `offsetDays`; otherwise it returns `null`.
- `reorderCategories(ids)` updates category order values inside a Dexie read-write transaction scoped to `categories`.

Neither function was modified.

## 3. Decision

| Candidate | Repository search disposition | Action |
|---|---|---|
| `getEntityReminderOffset` | Declaration only; no code consumer found | Retain unchanged; do not label dead code |
| `reorderCategories` | Declaration only; no code consumer found | Retain unchanged; do not label dead code |

The repository-level investigation is complete enough to close the *search task*, but not enough to justify a destructive API removal. Retaining both exports is the safest compatibility choice until a separately approved API deprecation/removal policy exists or a real consumer is identified.

## 4. KAN-16 remaining acceptance gates

1. **Hosted Sync staging:** blocked until a real, authorized test API environment and two-device/two-account setup exist. Do not invent an endpoint, enable network Sync, or send real user data.
2. **Operational acceptance:** manual backup/restore, replay and crash-recovery acceptance still requires an operator and suitable devices/environment. Automated rollback and encrypted round-trip tests are not a substitute.
3. **No further Service-candidate deletion:** no code change is warranted by the current evidence.

KAN-16 remains **In Progress**. This report does not authorize KAN-32, network Sync activation, schema migration, Release, deployment, store submission, or any change to public GitHub Releases/downloads.

## 5. Reproducibility

- Search terms: exact identifiers above.
- Search scope: `payamsystem/DaftarKar-Private`, default branch at reviewed base.
- Source files: `daftar/src/services/reminders.ts`, `daftar/src/services/settings.ts`.
- Related audit: `SERVICE_CALLGRAPH_AUDIT_2026-12-20.md`.
