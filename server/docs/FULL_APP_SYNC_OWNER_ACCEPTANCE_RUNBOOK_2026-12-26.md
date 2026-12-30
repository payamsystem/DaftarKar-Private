## Current decision — updated 2026-12-26

PR #219 and PR #222 are merged into `main`. PR #222 adds synthetic MariaDB coverage for independent per-device acknowledgement watermarks, safe-floor calculation, idempotent retries, regression rejection and ahead-of-server rejection. Sync API Integration #193 passed. Shared Validation #1038 core tests and static audits passed; browser E2E and downstream CSP/build stages were still running at the last check.

These automated tests do not replace the owner-operated two-physical-device and six-platform acceptance matrix. Native Account login UI is now wired in source on a replacement branch based on current main; this is not yet merged or physically accepted. Workspace data Sync remains separately gated and disabled in Production. Migration 011 remains unapplied to Production. Production Sync remains disabled. No deployment, Production database mutation, real mailbox delivery or final owner security approval is claimed.# Full-App Sync owner-operated acceptance runbook

Date: 2026-12-26  
Scope: PR #219, Full-App Sync protocol v2  
Execution status: NOT RUN — this document defines acceptance only.

## Safety prerequisites

- Keep production `enableAccountSync=false` and `VITE_ENABLE_SYNC_ACCOUNT_UI=false` until the owner explicitly approves a separate rollout.
- Do not use the Production database as a test environment. Use an isolated, owner-approved non-production API, database, host configuration, and test accounts/devices. If no isolated environment exists, mark the scenario BLOCKED; do not improvise against Production.
- Use synthetic records only. Never put passwords, access/refresh tokens, cookies, verification codes, personal data, or private host configuration in logs, screenshots, Jira, Confluence, or this repository.
- Before any schema deployment, the owner must create and verify a restorable database backup, inspect the target schema and migration history, and explicitly approve Migration 011. Never rerun migrations 001–010. Migration 011 is source-only until this gate is met.
- Do not enable compaction, retention expiry, purge, cron, or physical deletion as part of this acceptance.

## Gate A — schema and API deployment (owner-operated)

1. Confirm the isolated environment and synthetic accounts/workspaces are ready.
2. Record current migration inventory without executing any migration.
3. Create a fresh database backup and verify that it can be restored to an isolated database.
4. Review `server/migrations/011_sync_device_acknowledgements.sql` against the exact target schema, especially the `workspaces(id)` and `devices(id)` foreign keys, storage engine, UUID column types, and existing constraints.
5. With explicit owner approval, apply Migration 011 exactly once in the isolated environment; record the migration identifier and resulting schema evidence. If any mismatch appears, stop and do not modify Production.
6. Deploy the matching API source only after the table exists. Verify route authorization and that the device identity is taken from the authenticated principal, not the request body.

## Automated evidence added — 2026-12-26

The MariaDB integration suite now exercises two independently authenticated device identities against one synthetic Workspace for the acknowledgement lifecycle: independent advancement, minimum safe-floor calculation, idempotent same-sequence retry, regression rejection and ahead-of-server rejection. This is server-level protocol evidence only; it does not replace the physical-device Gate B below. The same integration suite covers server Push/Pull revision conflicts and Snapshot boundaries. The client-side atomic application and real offline/reconnect behavior still require the device run.

## Gate B — two-device protocol acceptance

Use Device A and Device B, authenticated as separate registered devices in the same synthetic Workspace.

| Scenario | Procedure | Pass condition |
|---|---|---|
| Initial bootstrap | Create synthetic records covering all 21 entity types on A; explicitly opt in and Sync; bootstrap B | B receives supported records and valid same-Workspace relationships; local-only records remain local |
| Incremental update | Edit a record on A, then Sync B | B receives the latest revision and advances its cursor only after local commit |
| Create on B | Create a dependent record on B and Sync A | Parent/dependency ordering is respected; no cross-Workspace reference is accepted |
| Soft delete | Soft-delete a record on A and Sync B | B observes the tombstone; neither client physically purges the row |
| Restore | Restore the same record and Sync both devices | Restore propagates as a newer revision; local tombstone state reconciles |
| Concurrent edit | Edit the same record independently on A and B before syncing | A durable conflict is surfaced; no silent last-write-wins occurs |
| Offline recovery | Keep B offline while A makes several changes; reconnect B | B catches up or uses Snapshot recovery without skipping changes |
| Snapshot recovery | Force an expired/too-old cursor in the isolated fixture and restore | All pages/digests validate; local application is atomic; acknowledgement follows commit |
| Acknowledgement monotonicity | Submit same sequence twice, then a lower sequence, then a sequence above server high-water mark | Same sequence is idempotent; regression and ahead-of-server values are rejected |
| Independent devices | Advance A and B to different cursors | Each watermark is independent and safe floor equals the minimum registered watermark |
| New/revoked device | Register a new device; then revoke a device under the approved account lifecycle | New device starts conservatively at zero; revoked-device row is retained; no implicit pruning occurs |
| Failed acknowledgement | Simulate network failure after local page commit, then retry Sync | Next Sync re-sends persisted local cursor and repairs the server watermark |

Capture only synthetic IDs, status codes, sequence numbers, and pass/fail evidence. Do not capture credentials or payload content.

## Gate C — six-platform acceptance

Run the same minimal local-first and authenticated Sync acceptance on each supported target, using a distinct installation/device identity where applicable.

| Platform | Offline local create/edit | Secure credential storage | Explicit opt-in only | Pull/Push + conflict | Reinstall/device lifecycle | Status |
|---|---|---|---|---|---|---|
| Web/PWA | Not run | Browser/session boundary review required | Not run | Not run | Not run | BLOCKED |
| Windows | Not run | OS credential store required | Not run | Not run | Not run | BLOCKED |
| Linux | Not run | Secret Service/keyring availability and fail-closed behavior required | Not run | Not run | Not run | BLOCKED |
| macOS | Not run | Keychain required | Not run | Not run | Not run | BLOCKED |
| Android | Not run | Android Keystore/secure storage required | Not run | Not run | Not run | BLOCKED |
| iOS | Not run | Keychain required | Not run | Not run | Not run | BLOCKED |

For every platform verify: app starts and remains usable offline; no Sync request occurs before explicit consent/action; secrets are not stored in plaintext or logs; logout/revocation clears or invalidates credentials; network failure preserves local data and retry state; and a second device can reconcile without data loss.

## Gate D — final review and PR decision

- Reconcile implementation claims across README/ROADMAP/PROJECT_STATUS/architecture/API contract, Jira, and Confluence.
- Review Migration 011 and endpoint/client acknowledgement contract against the deployed schema and actual route wiring.
- Confirm unresolved entity-specific relationship semantics and manual-remap conflict paths are documented.
- Confirm all six platform rows and two-device scenarios have owner-supplied evidence. No scenario is considered passed based on source inspection alone.
- Only after owner acceptance and the agreed validation policy is satisfied may PR #219 be marked ready for review. Until then keep it Draft and unmerged.

## Current decision — reconciled 2026-12-26

PR #219 is merged into `main` as `2330b478bd33c1b9e8956b5993f8e5f70cbd0d5d`. This is source delivery only. The current integration suite includes synthetic two-device server acknowledgement tests; the expanded assertions are being delivered separately. Migration 011 remains unapplied to Production. Production Sync remains disabled. No deployment, Production database mutation, real mailbox acceptance, physical-device acceptance, or six-platform acceptance is claimed. Complete every owner-operated gate above before considering production enablement.

## Native Account login source reconciliation — 2026-12-27

A replacement branch `feat/native-account-login-mainline-2026-12-27` selectively ports native account authentication onto current main without merging the divergent PR #223 history.

- The Account and Sync screen loads public runtime configuration only after the user opens it, then selects the native Tauri client or existing Browser/PWA client.
- Native refresh tokens use the existing fixed OS credential-store commands. No browser-storage fallback is allowed; secure-store failure must fail closed.
- Native requests use Bearer authorization and `credentials: omit`. Exact CORS origins are `http://tauri.localhost` and `tauri://localhost`; native origins receive no cookie credentials.
- Tauri CSP permits the official API origin. Android INTERNET permission supports explicit HTTPS account requests.
- Workspace Sync controls remain behind the current mainline `allowWorkspaceSync` prop and the independent `enableAccountSync` runtime gate. Production remains `enableAccountSync=false`.

This is source-only reconciliation. No tests or CI were manually initiated. Opening PR #238 automatically triggered GitHub Shared Validation and Sync API Integration; both were in progress at the last status check, and no result is claimed. Physical devices and OS credential stores, real email delivery, Production database/configuration, migration, deployment or Sync data transfer were exercised. Keep all platform and two-device rows above BLOCKED / NOT RUN until evidence is collected.
