# Native Credential Store — Engineering Plan
# مخزن امن اعتبارنامه بومی — طرح اجرایی
Date: 2026-12-19
Status: Frontend credential lifecycle integration in progress; native OS backend pending.

## Purpose / هدف

Store only the native Sync refresh token in the operating system credential store. Access tokens remain memory-only. Web authentication continues to use the same-origin HttpOnly refresh cookie and CSRF protections already merged in PR #112.

این مرحله فقط برای نگهداری Refresh Token در مخزن امن سیستم‌عامل است. Access Token فقط در حافظه می‌ماند. سازوکار Web در PR #112 بدون تغییر باقی می‌ماند.

## Verified backend matrix / ماتریس backendهای بررسی‌شده

| Platform | Native store | Official Keyring backend | Required integration |
|---|---|---|---|
| Windows | Windows Credential Manager | `windows-native-keyring-store` | Rust store initialization |
| macOS | Login Keychain | `apple-native-keyring-store` with `keychain` | Rust store initialization |
| Linux | Secret Service over D-Bus | `zbus-secret-service-keyring-store` with `crypto-rust` | No file/keyutils fallback; fail closed when Secret Service is unavailable |
| Android | Android Keystore + encrypted SharedPreferences | `android-native-keyring-store` | Initialize Android NDK context from the Tauri activity before the store is used |
| iOS | Apple Protected Keychain | `apple-native-keyring-store` with `protected` | Provisioning-profile signing and required entitlements |

Backend package versions and compatibility must be pinned in Cargo.toml and Cargo.lock together. The Android backend 2.x and current Keyring ecosystem use Rust 2024-edition crates; CI currently provisions a recent Rust toolchain for Android checks.

## Architecture decisions / تصمیم‌های معماری

1. Depend on `keyring-core` and only the platform-specific backend crates required by DaftarKar. Do not enable the all-in-one `keyring` CLI feature; upstream explicitly recommends direct dependencies for production apps.
2. Use fixed service/account identifiers owned by DaftarKar. Do not expose arbitrary service names, account names, or generic secret CRUD commands to the WebView.
3. Expose only three narrow Tauri operations: save the current refresh token, retrieve it, and delete it.
4. Map backend errors to fixed non-sensitive error codes. Never return OS paths, D-Bus details, raw platform errors, or secret values in logs.
5. Missing credential means signed-out. Any other storage error means secure storage is unavailable; do not silently fall back to localStorage, files, preferences, or in-memory persistence.
6. On native login, persist the refresh token before exposing an authenticated session. On refresh rotation, persist the replacement token before accepting the new session. On logout, clear the local credential even if the network logout fails.
7. Native session restoration must retrieve the refresh token from the OS store and rotate it with the API. The frontend session object must not retain a native refresh token.
8. Keep Web refresh-cookie handling unchanged. Keep `VITE_ENABLE_SYNC_ACCOUNT_UI=false` until deployment, privacy, deletion/retention, conflict-resolution and acceptance gates are met.
9. Do not add Android INTERNET permission or deploy the API as part of this credential-store change.

## Platform-specific integration risks / ریسک‌های خاص پلتفرم

### Android
The official Android backend stores secrets in encrypted SharedPreferences protected by Android Keystore. Its `Store::new` path requires `ndk-context` application context initialization. The official Keyring Demo Tauri example states that current Tauri no longer performs this initialization automatically; therefore the existing `MainActivity.kt` needs a narrowly scoped JNI initialization hook before any secure-store access. Do not assume the previous Tauri behavior still exists.

### iOS
iOS must use the backend's `protected` store, not the macOS Login Keychain mode. Upstream documentation states that Protected Data access requires an app signed with a provisioning profile; without the required entitlement, access fails. This must be validated in the actual Apple signing pipeline before claiming iOS runtime support.

### Linux
Use Secret Service over the user's D-Bus session. If no Secret Service is available or the collection is locked, Sync credential operations must fail closed. Do not use Linux kernel session keyrings as a silent substitute.

## Validation plan / برنامهٔ اعتبارسنجی

- Regenerate and commit Cargo.lock using Cargo; never hand-edit generated dependency checksums or transitive dependency graphs.
- Run Rust checks for each supported desktop target and Android cross-compilation checks. Keep this separate from release packaging; no APK, AAB, desktop installer or store submission is required for this work.
- Add Rust tests for fixed credential identifiers, missing-entry handling, error sanitization and platform command behavior.
- Add TypeScript tests proving native refresh tokens are not retained in the session object, browser storage is never used for credentials, refresh rotation updates the OS store, logout deletes the credential, and storage failure blocks login.
- Verify Android JNI initialization and encrypted credential persistence on a real device; verify iOS only after provisioning-profile signing is available.
- Update SBOM, third-party notices, roadmap, project status and Jira only after dependency resolution and validation have actually succeeded.

## Current status / وضعیت فعلی

- Research and platform matrix verified on 2026-12-19.
- Frontend credential lifecycle integration is now committed: native login persists refresh tokens through a narrow adapter; refresh reads and rotates the OS-stored token; native session restoration uses the stored token; logout deletes the local credential even when the network request fails. The in-memory native session exposes no refresh token.
- TypeScript tests cover native login, rotation, restart restoration, logout cleanup and secure-store failure. CI has not yet run on this branch.
- The Tauri Rust commands (`sync_get_refresh_token`, `sync_set_refresh_token`, `sync_delete_refresh_token`) and their OS backends are not implemented yet. Until they exist, native secure storage is incomplete and native credential calls will fail closed.
- No Cargo dependency, Cargo.lock, Android permission, signing configuration, deployment or release has been changed.
