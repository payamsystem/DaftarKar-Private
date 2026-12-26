# Branch reconciliation and selective extraction — 2026-12-27

Repository: `payamsystem/DaftarKar-Private`  
Observed main head before this record: `adffd2efa18fffb8e3e328368c6128b9559f3f30`  
Selective documentation commits: `9aa93b8f1ebedfac8035e211178a3bdddc86fbe0`, `05249c5527b10818f42a43dc6ed8f8f5c025db93`

## Scope and method

A fresh GitHub REST inventory on 2026-12-27 returned 20 non-main branches. All 20 were compared with main at the observed head. Key files were then checked by exact blob SHA and content, not by branch age alone.

No application source implementation, runtime configuration, production database, migration, deployment, release, or Sync activation was changed. No tests or CI were run.

## Unique material extracted or confirmed already present

### Extracted into main

1. `daftar/docs/AFAQ_ACCOUNT_MANAGEMENT_CAPABILITY_MAPPING_2026-12-27.md`
   - Preserves the useful Afaq account/authentication capability mapping.
   - Explicitly keeps DaftarKar AuthService/Authenticator as the only auth authority.
   - Defines scoped RBAC, admin user management, session/device inventory and revocation as future work.
   - Explicitly prohibits PHP/schema copying and migration of real Afaq users or credentials.

2. `daftar/docs/COMMERCIAL_RELEASE_READINESS_2026-12-27.md`
   - Preserves the unique commercial release-train plan.
   - Corrects the previous branch document's store-submission assumptions: all app-store submissions/publication remain paused until further notice.
   - GitHub Releases and public GitHub downloads remain allowed.
   - Signing, artifact acceptance and real-device requirements remain evidence-gated.

### Verified already present in main — do not copy again

- `daftar/marketplace/android/STORE_LISTING.md`: exact same blob as `release/android-market-listing-pack`.
- `daftar/scripts/build-third-party-notices.py`: exact same blob as `release/third-party-notice-bundle-2026-12`.
- `.github/workflows/third-party-notices.yml`: exact same blob as `release/third-party-notice-bundle-2026-12`.
- `server/migrations/008_sync_retained_cursor_floor.sql`: exact same blob as the stale-cursor branch.
- `server/migrations/009_sync_snapshot_sessions.sql`: exact same blob as the server-session branch.
- `server/docs/SYNC_CURSOR_SAFETY_AND_RECOVERY.md` and `server/docs/SYNC_SNAPSHOT_SERVER_SESSION_API.md`: current main already has these documents; branch copies are older checkpoints.
- `daftar/src/services/__tests__/active-record-mutation-guards.test.ts`: exact same blob as the growth-mutation-guards branch.
- Main's account acceptance runbook is newer (6,508 bytes) than the email-change branch copy (6,118 bytes).
- Main's `server/src/Sync/SyncService.php` is the current broader implementation (51,987 bytes); the backend pilot implementation is an older 14,283-byte three-entity implementation.

## Branch disposition

### Keep / quarantine / open — do not delete in this pass

| Branch | Reason |
|---|---|
| `feature/native-sync-production-readiness` | Open PR #223; native platform, credential-store and security acceptance still pending. Production Sync remains disabled. |
| `docs/sync-phase-next-acceptance-2026-12-25` | Open PR #205; documentation-only changes need reconciliation against current main. |
| `feat/afaq-account-management-integration-2026-12-26` | Large divergent history; capability map extracted, but branch still contains broad unrelated diffs. No wholesale merge. |
| `feat/enable-production-web-account-sync` | Conflicts with the owner decision to keep Production Sync disabled. Preserve only as quarantined history; never merge. |
| `feat/sync-snapshot-resync-revocation-2026-12-19` | Contains an old cleanup utility and recovery implementation; do not port or execute until reconciled with current schema and service. |
| `feat/sync-snapshot-resync-revocation-rebased-2026-12-19` | Contains a different cleanup utility and migration numbered 009 that conflicts with the current 009 schema. Do not merge or execute. |
| `backend/sync-api-pilot-2026-12` | Distinct older pilot implementation; retain temporarily for test/provenance comparison. |
| `backend/sync-api-pilot-clean-2026-12` | SyncService blob matches the validated pilot, but test/workflow differences have not been fully mapped. |
| `backend/sync-api-pilot-validated-2026-12` | Retain temporarily as the pilot's validation reference until every unique assertion is reconciled. |
| `personal-development-only-2026-12` | Contains a workflow that pauses public GitHub distribution; conflicts with the decision to keep GitHub Releases/downloads available. Do not merge. |
| `release/commercial-distribution-train-2026-12` | Unique document extracted; release workflow/policy differences are not ported. Keep until workflow diffs are fully reconciled. |

### Strong cleanup candidates — no unique implementation remains in main

These five non-release branches are candidates for the existing safe manual cleanup workflow after one final live open-PR check:

```text
feat/account-profile-email-change
feat/sync-snapshot-server-session-2026-12-19
feat/sync-stale-cursor-guard-2026-12-19
feature/web-account-consent-sync-ui-2026-12
fix/growth-content-marketing-mutation-guards
```

Evidence:
- Email-change branch carries the older profile migration (`display_name VARCHAR(240)`) while main's migration uses `VARCHAR(160)`; main's acceptance runbook is newer. Do not port the old migration.
- Server-session and stale-cursor branches' migrations are byte-identical to main; their implementation/docs are superseded by current main.
- Web consent UI branch is substantially older than the current account/sync UI and client.
- Growth guard test is byte-identical to main; service implementations in main are newer.

### Release namespace — redundant or stale, but blocked by cleanup workflow

| Branch | Evidence / disposition |
|---|---|
| `release/android-market-listing-pack` | Listing file is already byte-identical in main. Cleanup workflow rejects `release/*`; do not bypass the guard. |
| `release/third-party-notice-bundle-2026-12` | Script and workflow are already byte-identical in main. Cleanup workflow rejects `release/*`; do not bypass the guard. |
| `release/android-stable-sdk-aab-2026-12` | Workflow is older than main; protected namespace. |
| `release/selected-mvp-platforms-2026-12` | Release workflows are older than main; protected namespace. |

These refs require a separate owner-approved GitHub deletion method if cleanup is still desired. Do not force-move them to main as a substitute for deletion.

## Important schema and operational safety findings

- The cleanup script on `feat/sync-snapshot-resync-revocation-2026-12-19` expects an `id`-based session table.
- The rebased script expects `token_hash` and terminal-status retention semantics.
- Current main's migration 009 defines a different `id`/token_hash/session-items schema. Neither cleanup script is approved for current main or Production.
- The rebased branch's `009_sync_snapshot_recovery.sql` is not interchangeable with main's `009_sync_snapshot_sessions.sql`. Do not run it.
- No production database, migration, cron, cleanup script or retention process was touched.

## Deletion execution limitation

The connected GitHub actions available in this session can list/compare branches, create/update refs and edit repository files, but do not expose a branch/ref DELETE operation or a workflow-dispatch operation. The existing `Safe manual branch cleanup` workflow remains the approved deletion path for non-protected candidates. **No branch deletion is claimed in this record.**

For the five candidates above, run the existing workflow manually from main with confirmation exactly `DELETE THESE BRANCHES`. Its current parser accepts comma- or whitespace-separated names and preflights the full list. Do not include any `release/*` branch or open-PR head.

## Next steps

1. Execute the five-name cleanup batch through the existing safe workflow; verify the run summary reports the exact deleted/skipped/failed counts.
2. Compare the backend pilot's remaining test assertions against current main; then decide whether to retain one reference branch or retire both clean/validated variants.
3. Reconcile the two snapshot-resync branches at the service/API/schema level before extracting any code; do not run their cleanup scripts.
4. Reconcile the four release-namespace refs separately without weakening protected-name checks.
5. Keep PR #223 and #205 open until their respective acceptance/reconciliation gates are met.
6. Synchronize this disposition with Jira KAN-4 and Confluence page 3407873.

## Bilingual status

Two unique design/release documents were preserved in main. Several branch-only implementation artifacts were deliberately not ported because their schemas or runtime behavior conflict with current main. Five non-release refs are strong deletion candidates, but branch deletion has not yet been executed by the connected toolset.


## Fresh follow-up audit — Backend Pilots and protected Release refs

Fresh comparison performed against main head `adffd2efa18fffb8e3e328368c6128b9559f3f30` on 2026-12-27. This follow-up supersedes the earlier provisional Backend Pilot and Release dispositions above where they differ. The earlier recorded main SHA was stale.

### Backend Pilot — final technical disposition

| Branch | Compare to main | SyncService | Integration test | Decision |
|---|---:|---:|---:|---|
| `backend/sync-api-pilot-2026-12` | 25 ahead / 236 behind | 14,185 bytes; older pilot blob | 6,528 bytes | Delete candidate |
| `backend/sync-api-pilot-clean-2026-12` | 18 ahead / 235 behind | 14,283 bytes; blob `73328f10483bd500005d2e54f1042de5a543aa57` | 6,588 bytes | Delete candidate |
| `backend/sync-api-pilot-validated-2026-12` | 19 ahead / 235 behind | Same exact blob as clean pilot | 6,698 bytes | Delete candidate |

Evidence and rationale:
- Current main SyncService is 51,987 bytes and includes the broader current entity registry, reference validation, snapshot/session lifecycle, device acknowledgement and Notes bootstrap behavior. Pilot services are substantially older.
- Current main integration test is 64,201 bytes. It retains and extends the pilot's idempotency, revision, conflict, cursor, membership and token-revocation scenarios, and additionally covers snapshot pagination/replay/completion/abort/expiry, multiple devices, acknowledgement monotonicity, bootstrap non-mutation, account lifecycle, security and deletion dry-run behavior.
- The clean and validated pilot SyncService files are byte-identical. Their integration-test differences are superseded by main's much broader integration coverage; no unique pilot assertion was identified in the inspected files.
- Pilot migrations 002/003 and their API/CI scaffolding are historical checkpoints; current main has the later schema and validation workflows. Do not merge any pilot wholesale.
- No migration, production database or cleanup utility was run. No tests or CI were executed during this audit.

**Disposition:** all three Backend Pilot refs are redundant historical branches and are approved as deletion candidates after the cleanup workflow's live open-PR preflight. There is no reason to retain one as a validation reference; main is the authoritative implementation and test baseline.

### Release namespace — fresh disposition

| Branch | Fresh evidence | Decision |
|---|---|---|
| `release/android-market-listing-pack` | `STORE_LISTING.md` exact same blob on main and branch: `b3c860f412a06cce5f590f1f8b6e627a0862ca35` | Redundant; deletion candidate |
| `release/third-party-notice-bundle-2026-12` | Script and workflow exact same blobs on main and branch (`e73856fa...` and `ed3e3051...`) | Redundant; deletion candidate |
| `release/android-stable-sdk-aab-2026-12` | Android workflow is 7,370 bytes / 184 lines versus current main 12,907 bytes / 293 lines; current main includes stronger release guards and draft publishing | Stale; deletion candidate |
| `release/selected-mvp-platforms-2026-12` | MVP workflow is 9,386 bytes / 244 lines versus current main 9,428 bytes / 245 lines; current main is the newer implementation | Stale; deletion candidate |
| `release/commercial-distribution-train-2026-12` | Contains unique `COMMERCIAL_RELEASE_TRAIN.md` and a 15,281-byte MVP workflow with universal macOS DMG, Apple Developer ID signing, notarization and staple/validation steps absent from main's current MVP workflow | Preserve / quarantine until selective extraction |

Additional notes:
- The unique commercial train document was summarized in `COMMERCIAL_RELEASE_READINESS_2026-12-27.md`, but the original branch document itself is not present on main. Keep the branch until the original document is either selectively added to main or explicitly archived.
- The commercial workflow's macOS build/sign/notarization path is not present in current main's MVP release workflow. It must not be discarded. Porting it requires a focused review against current workflow guards, environments, secret names and release-pause policy; do not merge the whole old workflow.
- The commercial branch's platform policy differs from main and must be reconciled line-by-line before its branch is retired.
- All app-store submission/publication remains paused. Preserving a macOS workflow for future preparation is not authorization to publish or submit anything.
- All four redundant/stale Release refs remain in the protected `release/*` namespace. The existing safe cleanup workflow intentionally rejects that namespace. Do not weaken or bypass its protected-name guard. Use a separate owner-approved GitHub ref deletion path when available.

### Updated execution boundary

- Three Backend Pilot refs: deletion candidates via the existing safe manual cleanup workflow, subject to its live open-PR/protected-ref preflight.
- Four redundant/stale Release refs: deletion candidates, but not through the current cleanup workflow because it rejects `release/*`.
- One commercial Release ref: preserve until the unique workflow capability and original release-train content are reconciled into main.
- The connected GitHub tools in this session still do not expose branch deletion or workflow dispatch. Therefore no branch deletion is claimed here.
- No application code, workflow, runtime configuration, release, production database, migration, deployment or Sync activation was changed by this follow-up audit.


### Final preflight refresh for the eight branches above

A fresh GitHub open-PR search returned **no open PRs** with any of the three Backend Pilot heads or any of the five Release heads. The repository rulesets endpoint returned an empty list. Branch-protection detail endpoints returned 403 to the connected integration, so actual per-branch protection settings could not be independently confirmed.

This confirms there is no open-PR-head blocker for these eight refs at the time of this check. It does not override the cleanup workflow's explicit `release/*` name guard. The three Backend Pilot branches can be entered in its non-release batch; the four redundant/stale Release branches still require a separate authorized deletion path. The commercial Release branch remains preserved.


## 2026-12-27 — Follow-up execution plan and verified dispositions

### Commercial macOS capability
- A new maintenance branch ports the unique macOS universal-DMG capability from `release/commercial-distribution-train-2026-12` into the current main MVP release workflow.
- The port preserves the current main workflow's pinned actions, main-only source guard, artifact checksums and immutable tags. It adds only manual macOS selection and Apple signing/notarization gates.
- Workflow is manual-only (`workflow_dispatch`); `publish_release` remains default `false`. Signing/notarization runs only when the owner explicitly requests a macOS draft release. No automatic release trigger is added.
- The source commercial branch remains preserved until this maintenance PR is merged and verified; it is not deleted in this pass.

### Snapshot cleanup branch decision
- Main Migration 009 defines `sync_snapshot_sessions` and child table `sync_snapshot_items(session_id, ordinal, ...)` with `ON DELETE CASCADE`.
- Both historical cleanup scripts query nonexistent `sync_snapshot_records`; one also uses `snapshot_id`, and the rebased script references nonexistent `aborted_at` plus an unapproved seven-day retention policy.
- Neither script is safe to merge or execute. No cron, purge, cleanup command, database query or mutation is authorized. A schema/policy disposition is recorded in `server/docs/SYNC_SNAPSHOT_CLEANUP_BRANCH_DISPOSITION_2026-12-27.md`.
- Both branches' older Notes-era service/client/test diffs are superseded by main's current generic Workspace Sync implementation. They become deletion candidates after the audit record is preserved and open-PR preflight passes.

### PR #205 — documentation reconciliation
- PR #205 is documentation-only and its head is 58 commits behind main. Its unique 2026-12-25 acceptance record is being reconciled into the current CHANGELOG, PROJECT_STATUS and ROADMAP; the stale branch must not be merged wholesale.
- The previous synthetic-account login result remains `401 invalid_credentials`, classified as Not Accepted / Blocked without inferring the cause. The next acceptance gate remains isolated staging, two synthetic users/two physical devices, OS credential-store checks, backup/restore and a designated test mailbox.

### PR #223 — Native acceptance
- PR #223 remains open and unmerged. Its three recorded checks on head `2ca71d4788e2f559b08087cfaee7643187eb5bfc` completed successfully, but the branch is 16 commits behind main and GitHub reports it is not mergeable.
- Required before merge: rebase/reconcile against current main, rerun relevant checks on the new head, and complete owner-controlled physical-device/OS credential-store acceptance. Production Sync remains disabled.

### Branch retirement
- Non-release candidates after the above extraction: `docs/sync-phase-next-acceptance-2026-12-25`, `feat/enable-production-web-account-sync`, `feat/sync-snapshot-resync-revocation-2026-12-19`, `feat/sync-snapshot-resync-revocation-rebased-2026-12-19`, and `personal-development-only-2026-12`.
- The existing safe cleanup workflow remains unchanged. A separate exact-allowlist retirement workflow is being added for only the four redundant/stale Release refs; it checks open PRs and branch protection and requires a distinct explicit confirmation. The commercial release-train branch is excluded.
- No branch has been deleted by this maintenance work. No workflow was dispatched and no tests/CI were started manually.

### Safety
- No Production config, database, migration, API deployment, runtime Sync gate, account data, app-store submission or GitHub Release was changed.
- `enableAccountSync=false` and `VITE_ENABLE_SYNC_ACCOUNT_UI=false` remain required Production safeguards.


### Public downloads page reconciliation
- The commercial branch's `site/downloads/index.html` contained newer, more accurate availability claims than main: Web/Windows/Linux/Android assets in `all-platforms/v1.1.2`, while macOS/iOS have no public installable package in that Release.
- Ported the corrected platform availability into the maintenance branch and updated the Android notice to state that all app-store submissions/publication remain paused until further notice; GitHub Releases and public downloads remain available.
- The macOS card now points to the manual MVP platform workflow and states that a universal DMG is not publicly distributable until real Developer ID signing and notarization succeed.
- This is documentation/site copy only; it does not create, upload or publish an artifact, nor dispatch the macOS workflow.

### Commercial release branch extraction completed in this PR
- The unique operational runbook is now preserved as `daftar/docs/COMMERCIAL_RELEASE_TRAIN.md`, with current signing, store-pause and production-safety facts.
- The branch's more accurate `site/downloads/index.html` is selectively ported and corrected for the current app-store pause and manual-only macOS workflow.
- The current MVP workflow carries the universal macOS build and protected Tauri signing/notarization path. The source branch no longer has an unextracted unique release capability identified in this audit.
- The dedicated retirement workflow's exact allowlist now includes `release/commercial-distribution-train-2026-12` as a fifth candidate. It will still fail closed if an open PR or branch protection is detected. Do not dispatch it until PR #233 is merged and the main copy is verified.

## Exact branch retirement batches — supersedes earlier candidate lists

### Non-release batch (use existing Safe manual branch cleanup after PR #233 merges and PR #205 is closed)
```text
docs/sync-phase-next-acceptance-2026-12-25
feat/enable-production-web-account-sync
feat/sync-snapshot-resync-revocation-2026-12-19
feat/sync-snapshot-resync-revocation-rebased-2026-12-19
personal-development-only-2026-12
maintenance/branch-reconciliation-2026-12-27
```

Do not dispatch this batch while PR #205 or PR #233 remains open. The Safe manual cleanup workflow will independently preflight open PRs and branch protection.

### Release batch (use the new exact-allowlist retirement workflow after PR #233 merges)
```text
release/android-market-listing-pack
release/android-stable-sdk-aab-2026-12
release/selected-mvp-platforms-2026-12
release/third-party-notice-bundle-2026-12
release/commercial-distribution-train-2026-12
```

The commercial branch is included only because this PR extracts its full operational runbook, corrected public downloads page, macOS workflow capability and current policy into main. The retirement workflow checks the exact allowlist, same-repository open PRs and branch protection and aborts the whole batch if any preflight fails.

### Preserved refs
- `feature/native-sync-production-readiness` — PR #223 remains open for rebase, current-head checks and physical-device/OS credential-store acceptance.
- `feat/afaq-account-management-integration-2026-12-26` — preserve; no wholesale merge.

### وضعیت فارسی
- پس از ادغام PR شماره ۲۳۳ و بستن PR شماره ۲۰۵، شش شاخه غیراصلی بالا با Workflow امن فعلی قابل پاک‌سازی هستند.
- پنج شاخه Release فقط با Workflow اختصاصی دارای allowlist دقیق و تأیید جداگانه بازنشسته می‌شوند؛ اگر حتی یکی محافظت‌شده یا دارای PR باز باشد، اجرای دسته‌ای باید متوقف شود.
- شاخه‌های Native و Afaq حفظ می‌شوند. در این مرحله هنوز هیچ‌یک از این شاخه‌ها حذف نشده‌اند.