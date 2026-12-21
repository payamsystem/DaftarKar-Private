# KAN-16 — Native Credential Store source and boundary audit

Date: 2026-12-21  
Reviewed base: `main` at `5457b20e8d5c66ad88d9c3f5826a5ea16a447e43` (after PR #195)  
Scope: source/configuration review only. No API request, real credential, signed artifact, OS credential store, or physical device was used.

## Executive result

The repository has a narrow, fixed native credential boundary and platform-specific OS-store adapters for Windows, macOS, Linux, Android and iOS. The reviewed source shows no plaintext/file/browser-storage fallback. The implementation is internally consistent at the source level, but real OS-store acceptance remains unproven on every platform. No new runtime defect was established by this static pass.

## 1. IPC and trust boundary

- `native_credentials.rs` defines fixed identifiers only: service `ir.payamsystem.daftar.sync`, account `native-refresh-token`.
- Only three native credential commands exist: `sync_get_refresh_token`, `sync_set_refresh_token`, and `sync_delete_refresh_token`.
- `lib.rs` registers exactly those three credential commands alongside the unrelated `save_file` command in the Tauri invoke handler.
- `tauri.conf.json` CSP permits the local app origin and Tauri IPC; it does not add a remote API origin.
- `capabilities/default.json` targets only the `main` window and grants `core:default`; it does not grant generic filesystem, shell, or arbitrary credential CRUD permissions.
- Mobile navigation is constrained to the app's own origins in release builds. The existing tests reject external, data and blob navigation targets.
- No arbitrary service/account name, path, or generic credential CRUD parameter is exposed to the WebView.

## 2. OS backend matrix

| OS | Source backend | Static/CI evidence | Still unproven |
|---|---|---|---|
| Windows | Windows Credential Manager | pinned backend dependency; desktop Mock tests | real interactive user profile, denied access, uninstall/reinstall semantics |
| macOS | Login Keychain | pinned backend dependency; desktop Mock tests | signed app identity, locked Keychain, access denial |
| Linux | Secret Service over D-Bus | pinned backend dependency; desktop Mock tests; operations isolated to plain OS thread | actual D-Bus session, locked/missing service, desktop environment behavior |
| Android | Keystore + encrypted SharedPreferences backend | pinned backend; Cargo/Gradle dependency audit | signed APK on physical device, process/device restart, data reset/reinstall |
| iOS | Protected Keychain backend | pinned backend; ARM64 target compile | signed app, provisioning profile/entitlement, physical device, protected-data availability |

The Android and iOS rows are not accepted merely because dependency resolution or target compilation succeeded.

## 3. Failure and lifecycle behavior observed in source

- Store initialization is lazy and memoized. Backend initialization and operations map failures to one generic non-sensitive storage error.
- Missing credential maps to signed-out; an empty stored token is treated as an error. Empty writes are rejected.
- Credential operations use `spawn_blocking`; Linux backend calls additionally run on a plain OS thread to avoid nested Tokio-runtime failures.
- A mutex serializes credential access.
- Native login persists the refresh token before exposing the authenticated session. If persistence fails, the client attempts best-effort server logout and does not accept a local session.
- Native refresh reads the token from the OS store; replacement token persistence completes before the refreshed session is accepted.
- Native session state exposes `refreshToken: null`; access token remains in memory.
- A refresh HTTP 401 clears the local session and deletes the credential. Logout clears local session state and deletes the local credential in a finally path, even if the network logout fails.
- No fallback to localStorage, IndexedDB, files, app preferences or plaintext persistence was found in the reviewed credential boundary.

## 4. Automated evidence versus real acceptance

Existing source/docs record:
- Rust Mock Store lifecycle tests on Windows/macOS/Linux (six tests across the validation matrix; the native module itself includes fixed-identity, round-trip/delete and empty-token tests).
- Android Cargo/Gradle dependency audit.
- iOS ARM64 target compilation.
- Shared Validation and SBOM evidence associated with PR #117.

These establish compile, dependency and Mock Store behavior only. They do not prove that the real credential service is reachable, unlocked, correctly permissioned or durable on an installed signed app.

The current runbook's CS-01/03/04/05 cases also depend on a real staging API. The project does not currently have an approved staging API. Therefore those network lifecycle cases remain BLOCKED and must not be attempted against production.

## 5. Acceptance split recommended

Keep two separate result groups to avoid conflating local OS-store behavior with network authentication:

**A. Offline OS-store acceptance (no API, no Sync activation):**
- On each available OS/device, verify the fixed DaftarKar credential entry is created, read back, overwritten, and deleted using a disposable synthetic token.
- Verify missing, locked, denied and unavailable store behavior where the OS supports controlled simulation.
- Verify no secret appears in app logs, browser storage or diagnostic output.
- Record OS version, app commit/build identity, store result and sanitized evidence only.

**B. Staging-dependent session lifecycle (still blocked):**
- Login, refresh rotation, 401/revocation, server logout and two-device behavior require a dedicated authorized staging API, synthetic account and approved platform network policy.
- Keep this group BLOCKED until that environment is provisioned. Do not enable the Sync UI or add network permission merely to run the test.

The current app has no dedicated offline credential-probe UI/command. Do not improvise by injecting arbitrary JS or adding an undocumented production command. If the owner wants an offline probe, implement a narrowly scoped, debug/test-only diagnostic in a separately reviewed change and prove it is absent from release artifacts before use.

## 6. Current decision and remaining gates

- Static source/boundary audit: complete for this review.
- Real OS-store acceptance: Not Run on all five platforms.
- Staging-dependent session lifecycle and two-device Sync: Blocked until a dedicated approved staging API exists.
- No code, permission, manifest, CSP, API, database or dependency change is proposed by this audit.
- Keep `VITE_ENABLE_SYNC_ACCOUNT_UI=false`; do not add Android `INTERNET` permission or a native API origin.
- No release, deployment, migration, store submission or change to public GitHub Releases/downloads.

KAN-16 remains **In Progress**. This report does not authorize KAN-32 or network Sync activation.
