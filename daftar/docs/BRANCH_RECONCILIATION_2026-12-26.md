# Branch reconciliation audit — 2026-12-26
# ممیزی تطبیق شاخه‌ها — ۲۰۲۶-۱۲-۲۶

## Scope and method
This is a targeted review of high-impact branches against the current `main`, not a claim that every repository branch has been audited. The first audit batch compared against `main` at `94bde85ecef1db14121092309d7a5eafe2deac5e`. This follow-up batch uses the updated `main` head `99e94b373c60a18bec46dff68d328d9e1fc5b094` and checks open PRs plus additional high-impact branches.

این گزارش ممیزی هدفمند شاخه‌های مهم در برابر `main` است و به معنی بررسی تک‌تک شاخه‌های مخزن نیست. مقایسه‌ها در برابر commit فوق انجام شد و در موارد واگرا، محتوای فایل‌ها نیز بررسی شد.

## Confirmed already represented in main
The following work is already present in `main`; re-merging the old branches would be duplicate or could reintroduce older implementations:

| Branch | Finding |
|---|---|
| `feat/notes-sync-conflict-resolution-2026-12` | Notes conflict resolution and newer race/workspace protections already exist in main; main's tests cover more cases. |
| `feat/account-security-controls` | Main has the newer AccountSecurityService, email verification, profile/email operations, device endpoints and expanded CSRF coverage. Branch is 39 commits behind. |
| `feat/complete-account-management` | Its client/UI changes are based on an older AccountSync implementation; account lifecycle capabilities are already in main. |
| `feat/account-data-export-2026-12` | AccountExportService and `GET /api/v1/account/export` exist in main; main includes newer account profile fields. |
| `feat/account-deletion-lifecycle-2026-12` | Migration 007, AccountDeletionService and request/confirm/cancel routes exist in main. |
| `feat/account-profile-email-management` | Migration 010, profile update/email change endpoints, service logic and client methods exist in main. |
| `feat/full-app-sync-implementation-2026-12-26` | Canonical 21-entity registry, Workspace client, Snapshot restore and device acknowledgements are already present in main; main's architecture docs record PR #219 as merged. |
| `feat/app-psqh-cpanel-web-package` | Web package script is byte-for-byte identical; main intentionally keeps package creation manual rather than auto-triggering on every push/PR. |
| `feat/cpanel-deployment-package` | API cPanel package builder and package boundary test are already identical in main. |

## Not safe or not appropriate to merge
| Branch | Finding / disposition |
|---|---|
| `security/production-dependencies-2026-12` | 392 commits behind; package manifest is stale and its backup schema imports `zod/v3` while main uses the current Zod API. Do not merge its lockfile or source wholesale. Review individual security advisories against current dependencies instead. |
| `feat/enable-production-web-account-sync` | Runtime config sets `enableAccountSync: true`; do not merge because production Sync remains intentionally disabled. |
| `fix/sync-runtime-gate-audit-2026-12-26` | Its runtime config omits the independent `enableAccountLogin` flag now present in main; superseded. |
| `feat/unified-all-platforms-release` | Legacy workflow hardcodes old platform tags and the v1.1.2 aggregate tag; not suitable as a current release workflow without redesign. |
| `feat/complete-notes-outbox-sync` | Branch ref was not found during comparison; no source was available to assess. |

## Merge record
- PR #224 merged Welcome/account-login/PWA routing into main.
- Merge commit: `94bde85ecef1db14121092309d7a5eafe2deac5e`.
- No other PR was created from the reviewed branches because their useful work is already represented in main, their changes are obsolete/unsafe, or their refs were unavailable.

## Safety and remaining work
- No branch was deleted by this audit.
- No production database, migration, account, user data, runtime configuration or Sync activation was changed.
- Production account login remains independently configured; production Sync remains disabled.
- No tests or CI were run for this audit.
- Continue the repository-wide branch inventory in batches. Before deleting any branch, confirm its unique commits are merged or intentionally archived; branch deletion is a separate cleanup action and is not implied by this report.

## نتیجه اجرایی
- قابلیت‌های تکراری یا قدیمی به main بازگردانده نشدند.
- شاخه‌ای حذف نشد.
- هیچ Migration یا تغییری روی دیتابیس Production اجرا نشد.
- Sync تولیدی خاموش باقی ماند.
- این گزارش فقط شاخه‌های فهرست‌شده را پوشش می‌دهد؛ ممیزی کامل سایر شاخه‌ها ادامه دارد.


## Follow-up batch — 2026-12-26 (main: `99e94b373c60a18bec46dff68d328d9e1fc5b094`)

### Candidate requiring selective extraction — Afaq account-management integration

Branch: `feat/afaq-account-management-integration-2026-12-26`  
Comparison: 211 commits ahead / 18 commits behind; diverged from main.

The branch contains a bilingual Afaq-to-DaftarKar capability-mapping document and a large mixed change set touching account UI, Sync, database types, and multiple business services (Content, CRM, Finance, Growth, Marketing, Obligations, Projects, Reminders, Settings), plus Workspace registry/snapshot code and Migration 011. Its own integration document explicitly defines this as capability/domain-model mapping, not a PHP/schema/user-record copy, and says real Afaq-user migration and production migrations are out of scope.

Disposition: **do not merge the branch wholesale**. It combines work already represented in main with a large number of service-layer and Sync changes. Review the unique service-layer deltas and Afaq authorization/domain mapping independently, then port only verified missing behavior in dependency-aware slices. Do not copy Afaq credentials/users or enable Production Sync.

### Open PR #223 — Native Account/Sync transport readiness

Branch: `feature/native-sync-production-readiness`  
Comparison: 17 commits ahead / 2 commits behind; PR #223 is open and GitHub reports `mergeable=false`.

The patch contains potentially unique native transport work: exact Tauri v2 CORS origins without cookie credentials, Android INTERNET permission, native Account/Sync client initialization, native CSP/privacy-policy corrections, and owner acceptance gates. The PR itself says CI is pending and physical-device/OS credential-store, SMTP inbox, backup, schema, security-review and owner-authorization gates remain open.

Disposition: **keep PR #223 open; do not merge while GitHub reports it non-mergeable and CI/physical-device evidence is pending**. Rebase/resolve against current main, inspect the resulting diff, and preserve `enableAccountSync=false`. A successful source merge would not constitute Production activation.

### Open PR #205 — multi-device Sync acceptance checkpoint

Branch: `docs/sync-phase-next-acceptance-2026-12-25`  
Comparison: 3 commits ahead / 44 commits behind; PR #205 is documentation-only (3 files, 30 additions) and GitHub reports `mergeable=false`.

The content records the failed synthetic-account login as Not Accepted/Blocked, distinguishes automated evidence from staging/two-device acceptance, and documents the Notes-only operational pilot plus the tombstone gap. It does not authorize Production Sync.

Disposition: **do not merge the stale documentation snapshot as-is**. Reconcile its evidence with current main and the current full-app-sync architecture/status, then port only still-current acceptance findings into the canonical roadmap/status/changelog.

### Other inspected older branches

| Branch | Finding |
|---|---|
| `backend/auth-device-enrollment-2026-12` | Adds old AuthService/refresh-rotation implementation; main now contains newer account/session lifecycle. Do not merge wholesale. |
| `backend/auth-network-audit-2026-12` | Network limiter/audit work is already represented by current main services and migrations; old branch is 215 commits behind. |
| `backend/email-verification-password-recovery-2026-12` | Verification/recovery service and routes are already present in main; old branch is 218 commits behind. |
| `backend/php-api-foundation-2026-12` | Initial API foundation is already in main; 226 commits behind. |
| `backend/sync-ledger-schema-2026-12` | Initial ledger schema is already in main; do not reintroduce the old schema/workflow. |
| `feat/auth-list-workspaces-2026-12-19` | Small older client/API additions overlap current workspace/auth behavior; verify any remaining edge-case tests separately. |
| `feat/notes-sync-conflict-ui-2026-12` | UI-only change is based on an older AccountSync component; compare behavior before any selective port. |
| `feat/notes-workspace-isolation-end-to-end-2026-12-19` | Contains older workspace isolation and Notes write-path changes; main has since advanced. No wholesale merge. |
| `feat/notes-workspace-scope-schema-v3-2026-12-19` | Older schema/client adjustments overlap current main; no wholesale merge. |
| `feat/cpanel-private-config-bootstrap-2026-12` | PrivateConfig bootstrap is already present in main; branch is 109 commits behind. |

## Follow-up safety

- PR #223 and PR #205 remain open; neither was merged in this batch.
- The Afaq integration branch remains a selective-extraction candidate; no branch was deleted.
- No tests/CI were run, no Production deployment/config/database/migration was changed, and Production Sync remains disabled.
- Next: inspect the unique Afaq service-layer diffs and rebase/reconcile PR #223 and #205 against current main before deciding on selective ports.


### Afaq branch code-level spot checks — follow-up

Direct file-to-file comparisons between the Afaq branch and current `main` were performed for high-impact paths. The following were byte-for-byte identical in the inspected refs: CRM and Projects services; database schema/types; account web client; Sync commands and workspace scope; API entrypoint; SyncService; Migration 011; Welcome screen; and Sync registry.

Three small differences were found in the additional inspected files:

- `daftar/src/services/content.ts`: the branch uses `return executeLocalCommandForEnabledWorkspace(...)` where main uses `return await ...`. No missing feature was identified; retain main's current implementation.
- `daftar/src/services/finance.ts`: the branch removes the installment-to-plan reminder refresh after transaction creation. Main retains this behavior; do not port the branch deletion.
- `daftar/src/pages/settings/AccountSync.tsx`: the branch removes the default empty props object from the function parameter. Main safely supports invocation without an argument; do not port the branch signature.

These spot checks do not prove every file in the 211-commit branch is identical. They do show that the large historical diff substantially overlaps main in the sampled implementation paths, and the few observed code differences do not justify wholesale integration. The bilingual Afaq capability-mapping document remains the clearest unique deliverable from that branch and should be reviewed as a documentation-only candidate separately.


## Branch inventory continuation — 2026-12-26 (main: `bab464b75e555fcdbbf98ec23a440199dfa84ade`)

A fresh GitHub REST inventory returned **203 branches** across three pages. This is a count/inventory refresh, not a complete content audit of all 203 branches.

### Exact duplicate branch heads

Two pairs point to exactly the same commit SHA:

| Branches | Shared head | Current comparison against main |
|---|---|---|
| `feat/sync-snapshot-server-session-2026-12-19` and `feat/sync-snapshot-server-session-final-2026-12-19` | `7eb51061e424aa825c8e3a0e3bbcffb032a93753` | Both 15 ahead / 182 behind; same 8-file compare result. |
| `feat/sync-stale-cursor-guard-2026-12-19` and `feat/sync-stale-cursor-guard-final-2026-12-19` | `16eb856e4a8d1a81468f24bd7cb41eb0c80b32a6` | Both 10 ahead / 184 behind; same 9-file compare result. |

These are confirmed duplicate refs by commit identity. Retain one name per pair if/when branch deletion is performed; do not infer that either pair's commits are already represented in main.

### Refreshed comparisons of selected high-impact branches

| Branch | Ahead / behind | Files in compare | Current disposition |
|---|---:|---:|---|
| `docs/branch-reconciliation-followup-2026-12-26` | 2 / 1 | 1 | Documentation follow-up already merged by squash; branch is now a cleanup candidate, subject to normal branch-retention policy. |
| `integration/main-account-welcome-2026-12-26` | 9 / 3 | 8 | Historical integration branch; PR #224 is merged. Do not merge again; cleanup candidate after confirming merged PR provenance. |
| `feat/account-data-export-2026-12` | 35 / 203 | 8 | Historical branch; main already contains the export capability as recorded above. Do not merge wholesale. |
| `feat/account-deletion-lifecycle-2026-12` | 35 / 202 | 9 | Historical branch; main already contains the lifecycle capability as recorded above. Do not merge wholesale. |
| `feat/account-profile-email-management` | 27 / 40 | 14 | Historical divergent branch; main has the newer profile/email implementation. Do not merge wholesale. |
| `feat/full-app-sync-implementation-2026-12-26` | 200 / 19 | 37 | Large divergent historical branch; main has the recorded sync implementation. No wholesale merge. |
| `feat/enable-production-web-account-sync` | 6 / 31 | 6 | Unsafe for current policy because it enables Production Sync; preserve the disabled Production gate. |
| `security/production-dependencies-2026-12` | 5 / 394 | 4 | Stale divergent dependency branch; inspect advisories individually, do not merge wholesale. |
| `security/production-dependencies-clean-2026-12` | 4 / 393 | 4 | Same caution; compare individual dependency fixes against current lockfiles before any port. |
| `feature/native-sync-production-readiness` | 17 / 3 | 13 | PR #223 remains open and not mergeable; keep pending native-device/security acceptance. |
| `docs/sync-phase-next-acceptance-2026-12-25` | 3 / 45 | 3 | PR #205 remains open and not mergeable; reconcile documentation against current main before any merge. |

Note: ahead/behind counts measure commit ancestry, not semantic uniqueness. Squash merges can leave a historical branch "ahead" even when its implementation is already represented in main. File-level review and merged-PR provenance remain necessary before deleting or porting.

### Deletion capability and safety

The connected GitHub operations available in this session support branch listing/search, compare, branch creation and ref updates, but no branch/ref deletion operation was exposed. The read-only GitHub fetch operation cannot perform DELETE requests. **No branch was deleted or force-moved in this batch.** The two exact duplicate pairs and merged historical branches are recorded as cleanup candidates, not as deleted branches.

The two open PRs remain #223 and #205. No tests/CI, production configuration, database, migrations, deployment, or Sync activation were changed.


## Bulk cleanup classification — 2026-12-26

A complete inventory of 204 current branch refs was cross-checked against all 227 pull requests (205 merged; 2 open). This is a bulk metadata/ancestry classification; the 15 unresolved branch refs below still require content-level review.

### Results

| Classification | Count | Evidence / action |
|---|---:|---|
| Branches whose current head exactly matches the head of a merged PR | 181 (excluding main) | Exact ref-to-merged-PR head match. Strong deletion candidates; no code merge is needed. |
| Duplicate alias refs whose identical head is already represented by a merged-PR branch | 2 | The non-`-final` aliases in the two duplicate-head pairs below; retain the merged-PR counterpart, remove alias when deletion is available. |
| Fully-behind branches with no unique commits relative to main | 2 | `security/dev-dependency-audit-refresh-2026-12` (0 ahead / 393 behind) and `tmp-license-page-create` (0 ahead / 158 behind); deletion candidates after quick final verification. |
| Open-PR branches | 2 | Preserve pending PR #223 and #205; neither is to be deleted in this cleanup pass. |
| Afaq integration branch | 1 | `feat/afaq-account-management-integration-2026-12-26`, 211 ahead / 20 behind, 43 files in compare. Preserve for selective extraction; do not merge wholesale or delete. |
| Other unresolved branches (excluding the 2 duplicate aliases) | 15 | Require a final content-level decision; compare results below. |

The merged-PR match count is based on the current branch SHA exactly equaling the source branch SHA recorded on the latest merged PR for that ref. This is materially stronger than merely matching a branch name to a closed PR.

### Remaining unresolved branch comparisons

| Branch | Ahead / behind | Files | Initial disposition |
|---|---:|---:|---|
| `backend/sync-api-pilot-2026-12` | 25 / 226 | 15 | Historical Sync pilot; compare against merged backend PRs before deletion. |
| `backend/sync-api-pilot-clean-2026-12` | 18 / 225 | 14 | Likely superseded variant; verify against pilot/ledger implementation. |
| `backend/sync-api-pilot-validated-2026-12` | 19 / 225 | 14 | Likely superseded variant; verify against pilot/ledger implementation. |
| `chore/account-staging-acceptance-package` | 4 / 41 | 4 | Old staging artifact; verify whether any release evidence is unique. |
| `docs/product-acceptance-matrix-2026-12` | 5 / 251 | 4 | Historical docs branch; reconcile any unique acceptance notes. |
| `feat/account-profile-email-change` | 12 / 41 | 11 | Older profile/email branch; compare with merged profile/email management implementation. |
| `feat/sync-snapshot-resync-revocation-2026-12-19` | 33 / 185 | 15 | Historical Sync branch; inspect unique revocation logic before disposition. |
| `feat/sync-snapshot-resync-revocation-rebased-2026-12-19` | 10 / 183 | 9 | Rebased variant; inspect together with the preceding branch. |
| `feature/web-account-consent-sync-ui-2026-12` | 3 / 213 | 2 | Likely superseded by current account-login / Sync gating; verify. |
| `fix/android-market-signing-guard` | 69 / 359 | 8 | Historical signing guard; inspect current workflow and release protections before deletion. |
| `fix/draft-release-checkout-2026-12` | 1 / 244 | 1 | Old one-commit release fix; verify patch presence in current release workflow. |
| `fix/growth-content-marketing-mutation-guards` | 12 / 361 | 4 | Old feature branch; verify whether changes are product-relevant before deletion. |
| `personal-development-only-2026-12` | 13 / 156 | 8 | Out-of-scope branch; do not merge into DaftarKar. Review ownership/retention before deletion. |
| `release/commercial-distribution-train-2026-12` | 9 / 156 | 7 | Commercial distribution branch; preserve until confirming no approved release work is pending. |
| `security/production-dependencies-2026-12` | 5 / 395 | 4 | Security-sensitive; inspect advisories and dependency fixes individually; never merge wholesale. |
| `feat/sync-snapshot-server-session-2026-12-19` | 15 / 183 | 8 | Exact duplicate head of merged-PR branch `feat/sync-snapshot-server-session-final-2026-12-19`; alias deletion candidate. |
| `feat/sync-stale-cursor-guard-2026-12-19` | 10 / 185 | 9 | Exact duplicate head of merged-PR branch `feat/sync-stale-cursor-guard-final-2026-12-19`; alias deletion candidate. |

### Cleanup decision

The practical target is not to merge 204 branches. The metadata audit identifies **185 strong cleanup candidates** (181 exact merged-PR heads, 2 duplicate aliases, and 2 fully-behind refs), while 2 open-PR refs and the Afaq integration branch are explicitly preserved. The other 15 refs remain for focused content review.

The connected GitHub toolset in this session exposes read-only REST fetch for refs and does not expose a branch/ref DELETE action. Therefore these are classified candidates, not claimed deletions. No branch was force-moved. No tests/CI, production configuration, database, migrations, deployment, or Sync activation were changed.
