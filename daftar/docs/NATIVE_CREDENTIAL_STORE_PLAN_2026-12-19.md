# تصمیم جاری: مخزن امن فقط برای پلتفرم‌های پشتیبانی‌شده

از 2026-12-30 دامنه فعال پروژه فقط Web/PWA، Android، Windows و Linux است. پشتیبانی macOS و iOS حذف شده و هر جدول یا گزارش تاریخی پایین این سند که Apple را ذکر می‌کند صرفاً سابقه تاریخی است، نه تعهد یا هدف جاری.

| پلتفرم | محل نگهداری اعتبارنامه |
|---|---|
| Web/PWA | Refresh token در cookie امن HttpOnly؛ Access token در حافظه |
| Android | Android Keystore / encrypted SharedPreferences از طریق backend native |
| Windows | Windows Credential Manager |
| Linux | Secret Service |

در مسیر native، شکست مخزن امن باید fail-closed باشد و هیچ fallback به localStorage یا فایل مجاز نیست. پذیرش واقعی روی دستگاه‌های Windows، Android و Linux همچنان لازم است.

---

# Native Credential Store — Engineering Plan
# مخزن امن اعتبارنامه بومی — طرح اجرایی

## Latest source audit / آخرین ممیزی منبع

ممیزی ایستای مرز IPC، capability، CSP، backendها و lifecycle در [KAN16_NATIVE_CREDENTIAL_STATIC_AUDIT_2026-12-21.md](KAN16_NATIVE_CREDENTIAL_STATIC_AUDIT_2026-12-21.md) ثبت شده است. این بررسی، پذیرش واقعی OS store یا چرخه عمر نشست روی دستگاه را انجام نداده است.
Date: 2026-12-19
Status: Native credential backends implemented for Windows, macOS, Linux, Android and iOS; signed-device/runtime acceptance remains open.

## Purpose / هدف

Store only the native Sync refresh token in the operating system credential store. Access tokens remain memory-only. Web authentication continues to use the same-origin HttpOnly refresh cookie and CSRF protections merged in PR #112.

این مرحله فقط برای نگهداری Refresh Token در مخزن امن سیستم‌عامل است. Access Token فقط در حافظه می‌ماند. سازوکار Web در PR #112 بدون تغییر باقی می‌ماند.

## Verified backend matrix / ماتریس backendها

| Platform | Native store | Backend package | Status |
|---|---|---|---|
| Windows | Windows Credential Manager | `windows-native-keyring-store = 1.1.0` | Implemented in PR #115; compile and Mock lifecycle tests pass |
| macOS | Login Keychain | `apple-native-keyring-store = 1.0.3`, feature `keychain` | Implemented in PR #115; compile and Mock lifecycle tests pass |
| Linux | Secret Service over D-Bus | `zbus-secret-service-keyring-store = 1.0.1`, feature `rt-tokio-crypto-rust` | Implemented in PR #115; compile and Mock lifecycle tests pass; requires Secret Service |
| Android | Android Keystore + encrypted SharedPreferences | `android-native-keyring-store = 1.0.0` | Implemented in PR #117; Android Cargo/Gradle audit passes; signed-device runtime acceptance pending |
| iOS | Apple Protected Keychain | `apple-native-keyring-store = 1.0.3`, feature `protected` | Implemented in PR #117; ARM64 iOS target compiles; provisioning/signing and device runtime acceptance pending |

Shared core dependency: `keyring-core = 1.1.0`. Desktop dependencies are pinned in `daftar/src-tauri/Cargo.toml` and `Cargo.lock`. Mobile dependencies were added by preserving the existing lockfile and adding only the required Android package and transitive resolution; unrelated dependency upgrades were avoided.

## Architecture decisions / تصمیم‌های معماری

1. Depend on `keyring-core` and only the platform-specific backend crates required by DaftarKar. Do not enable the all-in-one `keyring` CLI feature.
2. Use fixed service/account identifiers owned by DaftarKar: `ir.payamsystem.daftar.sync` / `native-refresh-token`. Do not expose arbitrary service names, account names, or generic secret CRUD commands to the WebView.
3. Expose only three narrow Tauri operations: `sync_get_refresh_token`, `sync_set_refresh_token`, and `sync_delete_refresh_token`.
4. Map backend errors and thread failures to one fixed non-sensitive message. Never return OS paths, D-Bus details, raw platform errors, or secret values in logs.
5. Missing credential means signed-out. Any other storage error means secure storage is unavailable; do not silently fall back to localStorage, files, preferences, or in-memory persistence.
6. On native login, persist the refresh token before exposing an authenticated session. On refresh rotation, persist the replacement token before accepting the new session. On logout, clear the local credential even if the network logout fails.
7. Native session restoration retrieves the refresh token from the OS store and rotates it with the API. The frontend native session object does not retain a refresh token.
8. A native refresh request rejected with HTTP 401 clears the local credential and in-memory session.
9. Tauri commands use `spawn_blocking` so credential operations do not block the WebView UI thread. Linux Secret Service calls additionally run on a plain OS thread to avoid nested Tokio-runtime failures in the synchronous zbus-backed store API.
10. Android uses the official Android Keystore + encrypted SharedPreferences backend. Current Tauri 2.12.0 / tao 0.37.1 already supplies the Android NDK context initialization; no custom MainActivity JNI hook is added.
11. iOS uses the Protected Keychain store, not the macOS Login Keychain store. No iCloud credential sync or biometric prompt is enabled by this implementation.
12. Keep Web refresh-cookie handling unchanged. Keep `VITE_ENABLE_SYNC_ACCOUNT_UI=false` until signed-device acceptance, deployment, privacy, deletion/retention, conflict-resolution and acceptance gates are met.

## Platform-specific integration risks / ریسک‌های خاص پلتفرم

### Android
The official backend stores secrets in encrypted SharedPreferences protected by Android Keystore. Tauri Mobile supplies the NDK context initialization in the current project version, so no custom `MainActivity.kt` hook was required. Android Cargo/Gradle dependency audit and native Cargo check succeeded. Runtime behavior still needs a signed APK installed on a real device and a controlled credential round-trip test.

### iOS
The iOS build uses the backend's `protected` store. The ARM64 device target `aarch64-apple-ios` compiles successfully. Runtime access still requires a valid code-signed app and provisioning profile with the appropriate default application Keychain access entitlement. Do not claim iOS runtime support until a signed build is installed and login/persist/restore/rotation/logout are tested. The implementation does not enable iCloud Keychain synchronization.

### Linux
Use Secret Service over the user's D-Bus session. If no Secret Service is available or the collection is locked, Sync credential operations must fail closed. Do not use Linux kernel session keyrings as a silent substitute. Calls are isolated from Tokio runtime threads to avoid nested-runtime panics.

### Windows and macOS
Compile and Mock Store lifecycle tests pass. Real Windows Credential Manager and macOS Login Keychain access still require interactive acceptance on actual user sessions.

## Validation evidence / شواهد اعتبارسنجی

- PR #114: frontend credential lifecycle adapter and tests merged.
- PR #115: Rust Tauri commands and Windows/macOS/Linux backends merged.
- PR #117: Android Keystore and iOS Protected Keychain backends merged.
- Native credential validation workflow run `50458785225`: Windows, macOS and Linux each passed all 6 Rust tests using the test-only Mock Store.
- Mobile native validation workflow run `50459932265`: desktop matrix passed and the ARM64 iOS target compile check passed.
- Android Gradle dependency audit run `50459933938`: success; Android Cargo check, Gradle dependency resolution and Android Gradle SBOM/provenance completed without APK/AAB build.
- Updated SBOM generation run `50459935648`: success.
- Shared Validation passed on the final PR #117 head.
- These results prove compilation, Mock Store lifecycle behavior and dependency resolution. They do **not** prove interactive access to real OS stores on signed devices.
- No APK, AAB, desktop installer, full platform release, cPanel deployment, API deployment, Android INTERNET permission change, or store submission was produced by PR #115 or #117.

## Remaining validation plan / گام‌های باقی‌مانده

1. Real desktop acceptance on Windows, macOS and Linux with the actual OS stores. Linux must be tested with Secret Service available and unavailable/locked.
2. Build an Android-only signed test artifact only when the staging/API and test plan are ready; install on a real device and test login, persist, restart/restore, rotation, 401/revoke, logout and unavailable-store behavior.
3. Produce an iOS signed test build only after provisioning profile and entitlement are verified; test the same lifecycle on a real device.
4. Keep feature flag off until account deletion, server retention/deletion, privacy policy publication, conflict resolution, bootstrap, staging and two-device acceptance are complete.
5. Update SBOM, third-party notices, roadmap, project status and Jira as implementation evidence changes.

## Current status / وضعیت فعلی

- PR #114 is merged: frontend native credential lifecycle uses a narrow Tauri adapter. Refresh tokens are not kept in the native in-memory session; rotation persists before session acceptance; logout deletes the local credential; HTTP 401 clears a revoked native credential.
- PR #115 is merged: Windows Credential Manager, macOS Keychain and Linux Secret Service are wired to the three fixed Tauri commands.
- PR #117 is merged: Android Keystore/encrypted SharedPreferences and iOS Protected Keychain are wired to the same fixed commands.
- Rust tests use a test-only Mock Store and cover fixed identifiers, missing-entry behavior, save/read/delete round-trip and empty-token rejection.
- Desktop tests, Android Cargo/Gradle audit, iOS ARM64 compile, Shared Validation and SBOM are green. Real OS-store and signed-device runtime acceptance remains outstanding.
- Native Sync UI and `VITE_ENABLE_SYNC_ACCOUNT_UI` remain disabled. No production deployment or release was performed.
