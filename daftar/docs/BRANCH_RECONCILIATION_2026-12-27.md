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

## Focused extraction follow-up — 2026-12-27

Current comparison base: `main` at `bfa77f0d123c7f84baeb52f70b50f2b568222312`.

### macOS commercial capability
- The commercial branch is 9 commits ahead / 168 behind and changes the MVP release workflow plus commercial docs/policy/download page. It is not safe to merge wholesale.
- A focused PR adds only the universal macOS DMG capability to the current main workflow. It preserves current main guards and adds `macos-15`, universal Rust targets, explicit `workflow_dispatch`, `publish_release=false` by default, protected Apple signing environment and Tauri-managed signing/notarization verification.
- The explicit release option creates a GitHub draft only. No automatic trigger, final publication or store submission is enabled. Keep the commercial branch until the focused PR and documentation review are complete.

### Snapshot Cleanup — current schema is authoritative
- Main migration 009 defines `sync_snapshot_sessions.id`, `expires_at`, and `sync_snapshot_items.session_id` with `ON DELETE CASCADE`.
- Both historical scripts target `sync_snapshot_records` and incompatible key/migration variants. Neither script nor migration is merged or executed.
- Focused PR adds `server/bin/sync-snapshot-cleanup.php` against the main schema: read-only dry-run by default, bounded `--execute` only, parent-row lock and cascading item deletion. No cron or automatic retention policy is introduced.
- After this PR is reviewed/merged, both `feat/sync-snapshot-resync-revocation-2026-12-19` and `feat/sync-snapshot-resync-revocation-rebased-2026-12-19` become deletion candidates. Never run either branch's migrations.

### Operational boundary
- No tests/CI, workflow dispatch, signing, notarization, release, production database, migration, cron, deployment or Sync activation occurred in this extraction.
- PR #205 remains documentation reconciliation work; PR #223 remains native acceptance work. Keep both open until their separate gates are satisfied.

---




## Final branch reconciliation — 2026-12-27

### Merged selective extractions
- PR #234 merged as `032b81abfc14bf89897e5385d8e7676860af702d`: universal macOS DMG workflow (manual only, draft false by default) and schema-aligned Snapshot Cleanup CLI. The cleanup command is read-only by default and requires explicit `--execute`; no DB operation was run.
- PR #236 merged as `4aebb293dec766158ae0f9b1055e29b626ae5efe`: PR #205 acceptance documentation corrected against current 21-entity source. PR #205 and duplicate PR #235 were closed as superseded.
- The commercial branch's unique runbook and corrected downloads page are being extracted in this focused maintenance PR; the exact-allowlist release retirement workflow is included here.

### Snapshot branch decision
- `main` migration 009 is authoritative: `sync_snapshot_sessions.id` and `sync_snapshot_items.session_id` with FK cascade.
- The new `server/bin/sync-snapshot-cleanup.php` is in main; dry-run is read-only, execution is bounded and requires `--execute`. It is not scheduled and has not been run.
- Both old Sync cleanup branches remain incompatible historical variants; no branch migration or old script is used. After this record and open-PR preflight, both are deletion candidates.

### PR #205 / PR #223
- PR #205 is closed as superseded by PR #236; its stale branch is a non-release cleanup candidate.
- PR #223 remains open. Review found its Native account client still couples login to `getSyncApiBaseUrl()` rather than current main's independent `getAccountApiBaseUrl()`, and the packaged native runtime config does not yet demonstrate `enableAccountLogin=true` while Sync remains false. Physical OS credential-store/device acceptance is also open. Do not merge until corrected and accepted.

### Controlled retirement batches (after this PR merges)
Non-release branches for the existing Safe manual cleanup workflow:
```text
docs/sync-phase-next-acceptance-2026-12-25
feat/enable-production-web-account-sync
feat/sync-snapshot-resync-revocation-2026-12-19
feat/sync-snapshot-resync-revocation-rebased-2026-12-19
personal-development-only-2026-12
maintenance/branch-reconciliation-2026-12-27
feat/macos-manual-release-and-snapshot-cleanup-2026-12-27
docs/reconcile-sync-acceptance-2026-12-27
docs/reconcile-sync-acceptance-after-macos-2026-12-27
maintenance/branch-reconciliation-final-2026-12-27
```

Release branches for the dedicated exact-allowlist workflow:
```text
release/android-market-listing-pack
release/android-stable-sdk-aab-2026-12
release/selected-mvp-platforms-2026-12
release/third-party-notice-bundle-2026-12
release/commercial-distribution-train-2026-12
```

Preserve `feature/native-sync-production-readiness` (PR #223) and `feat/afaq-account-management-integration-2026-12-26`. Both workflows are manual and preflight open PRs/protection; no branch is deleted by this PR.

### Safety
- Production Sync remains disabled; Migration 011 remains unapplied to Production.
- No tests/CI, workflow dispatch, build, signing, notarization, release, migration, production DB, cron or deployment was performed.



## Final execution status after PR #237 — 2026-12-27

- PR #234 merged: `032b81abfc14bf89897e5385d8e7676860af702d` (manual universal macOS workflow + schema-aligned Snapshot Cleanup CLI).
- PR #236 merged: `4aebb293dec766158ae0f9b1055e29b626ae5efe` (corrected PR #205 acceptance documentation).
- PR #237 merged: `cf454edae2766bc54de588c7f74646887e79808e` (commercial runbook/downloads page, conditional Apple secret scope + Team ID verification, exact-allowlist Release retirement workflow).
- PRs #205, #233 and duplicate #235 are closed as superseded. PR #223 remains open and must be preserved pending fixes to native account-login/Sync gate separation, packaged runtime configuration and physical device/credential-store acceptance.

### Exact non-release cleanup batch — existing Safe manual branch cleanup workflow
```text
docs/sync-phase-next-acceptance-2026-12-25
feat/enable-production-web-account-sync
feat/sync-snapshot-resync-revocation-2026-12-19
feat/sync-snapshot-resync-revocation-rebased-2026-12-19
personal-development-only-2026-12
maintenance/branch-reconciliation-2026-12-27
feat/macos-manual-release-and-snapshot-cleanup-2026-12-27
docs/reconcile-sync-acceptance-2026-12-27
docs/reconcile-sync-acceptance-after-macos-2026-12-27
maintenance/branch-reconciliation-final-2026-12-27
```

Run manually from `main` only after a fresh open-PR check. Confirmation phrase: `DELETE THESE BRANCHES`.

### Exact Release retirement batch — dedicated allowlist workflow
```text
release/android-market-listing-pack
release/android-stable-sdk-aab-2026-12
release/selected-mvp-platforms-2026-12
release/third-party-notice-bundle-2026-12
release/commercial-distribution-train-2026-12
```

Run `.github/workflows/retire-reviewed-release-branches.yml` manually from `main` only after confirming the runbook, downloads page and workflow are present in main. Confirmation phrase: `RETIRE REVIEWED RELEASE BRANCHES`. The workflow aborts if any requested ref is protected or used by an open same-repository PR.

### Preserved
- `feature/native-sync-production-readiness` — PR #223, acceptance blocked; do not delete.
- `feat/afaq-account-management-integration-2026-12-26` — preserve; no wholesale merge.

**Current result:** all requested code/docs/workflows are merged, but no branch deletion has yet been performed. The connected GitHub tools expose no workflow-dispatch or DELETE-ref operation, so both batches remain operator-triggered. No tests/CI, release workflow, cleanup workflow, DB/migration, deployment or Sync activation occurred. Production Sync remains disabled.
