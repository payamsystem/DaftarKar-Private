# Branch reconciliation and selective extraction — 2026-12-27

Repository: `payamsystem/DaftarKar-Private`  
Observed main head before this record: `f03b89562e8fd5945d835939fc750236e04a41e3`  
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
