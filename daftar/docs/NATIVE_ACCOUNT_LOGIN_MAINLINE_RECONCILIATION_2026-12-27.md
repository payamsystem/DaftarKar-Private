# Native Account Login Mainline Reconciliation — 2026-12-27

## Decision and scope

PR #223 was not rebased or merged wholesale. Its 22-commit divergent history (22 ahead / 23 behind the then-current main) contains stale documentation and unrelated historical edits. The useful native Account-login work has instead been selectively ported onto a clean branch created directly from main.

- Base main commit: `ca2e23d3d276f85eacb938d3c8c456eafcd171cb`
- New branch: `feat/native-account-login-mainline-2026-12-27`
- Original PR: #223 — remains separate until the replacement PR is reviewed.
- Production account login flag in the packaged public config: `enableAccountLogin=true`.
- Production Workspace Sync flag: `enableAccountSync=false` (unchanged).
- No automatic Sync, data upload, Production deployment, database migration, cron, or release was enabled.

## Selectively ported source changes

1. `daftar/src/auth/web-sync-account.ts`
   - Adds a native account client factory using the existing native OS credential-store boundary.
   - Account login uses `getAccountApiBaseUrl()`; it is not coupled to the Workspace Sync gate.
   - Platform detection covers Windows, Linux, macOS, Android and iOS, including iPadOS desktop-mode detection.
   - Device key remains a non-secret local identifier. Refresh tokens continue to use the fixed Tauri credential commands; no browser-storage fallback was added.

2. `daftar/src/pages/settings/AccountSync.tsx`
   - Loads public runtime configuration only after the Account and Sync screen is opened.
   - Selects the native client for Tauri and the existing web client for Browser/PWA.
   - Removes the old native-disabled placeholder.
   - Preserves the current mainline `allowWorkspaceSync` parent prop and additionally gates Full Workspace Sync controls on `getSyncApiBaseUrl()`.

3. `daftar/src-tauri/tauri.conf.json`
   - Adds only the official API origin to Tauri `connect-src`; all existing CSP restrictions remain.

4. `daftar/src-tauri/gen/android/app/src/main/AndroidManifest.xml`
   - Adds the normal Android INTERNET permission for explicit HTTPS account requests. It is not a runtime permission prompt and does not itself initiate network traffic.

5. `server/src/Http/Cors.php`
   - Allows only the exact Tauri v2 origins `http://tauri.localhost` and `tauri://localhost`.
   - Native origins do not receive `Access-Control-Allow-Credentials`; web cookie behavior remains tied to the configured HTTPS web origin.

6. Contract and HTTP acceptance scripts add static and preflight assertions for exact native origins and the absence of cookie credentials.

7. Persian in-app and public privacy policy text now distinguishes optional account authentication from disabled Workspace data Sync.

## Explicitly not ported

- The old branch's wholesale PROJECT_STATUS/ROADMAP history and stale release/validation claims.
- Any changes to Production runtime configuration beyond the already-current mainline account-login flag.
- Any database schema, migration, API route, credential-store implementation, or automatic Sync behavior.
- Claims that CI, HTTP acceptance, native builds, physical devices, OS credential stores, or two-device Sync have passed.

## Acceptance state

Source changes are prepared only. No tests or CI were manually initiated. Opening PR #238 automatically triggered GitHub Shared Validation and Sync API Integration; both were in progress at the last status check, and no result is claimed. Owner-operated acceptance remains BLOCKED / NOT RUN for Windows Credential Manager, Linux Secret Service fail-closed behavior, macOS Keychain, Android secure storage, iOS Keychain, packaged runtime configuration, native CORS/CSP, login/refresh/logout/revocation, and two-device behavior.

The native API request path uses Bearer tokens and `credentials: omit`; web cookie/CSRF behavior is unchanged. Any failure to access native secure storage must fail closed.

## Next steps

1. Review the replacement PR diff against current main and keep it Draft until source review is complete.
2. Run focused contract/HTTP tests only when explicitly requested; then build and test native packages on owner-controlled devices.
3. Keep Production Workspace Sync disabled until independent security review and explicit owner authorization.
4. After the replacement PR is accepted, close PR #223 as superseded and retire its old branch through the guarded branch-cleanup workflow.
5. Update Jira KAN-4 and Confluence page 3407873 with the replacement PR and acceptance status.

## Replacement PR opened

- Draft PR: [#238](https://github.com/payamsystem/DaftarKar-Private/pull/238)
- GitHub comparison: 0 commits behind current main; mergeable=true at last metadata read.
- The PR remains Draft. No tests or CI were manually initiated. Opening PR #238 automatically triggered GitHub Shared Validation and Sync API Integration; both were in progress at the last status check, and no result is claimed. The mergeability metadata is not a test result or acceptance approval.
