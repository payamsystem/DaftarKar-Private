# Native Credential Store Acceptance Runbook
# راهنمای پذیرش عملی مخزن امن اعتبارنامه بومی

**Date:** 2026-12-19  
**Status:** Test plan only — no runtime acceptance is claimed by this document.  
**Related design:** `NATIVE_CREDENTIAL_STORE_PLAN_2026-12-19.md`

## 1. Purpose and safety boundary

This runbook defines how to prove that DaftarKar stores a native Sync refresh token only in the platform credential store and fails closed when that store is unavailable.

The implementation is present for Windows, macOS, Linux, Android and iOS. CI currently proves desktop compilation and Mock Store lifecycle behavior, Android dependency resolution/audit, and iOS ARM64 target compilation. Those results do not prove access to real OS stores on signed devices.

- Keep `VITE_ENABLE_SYNC_ACCOUNT_UI=false` throughout this acceptance stage.
- Use a dedicated staging API and synthetic test accounts only. Never use production user credentials or production refresh tokens.
- Do not enable Android network Sync as part of this runbook: the current Android release manifest lacks the required INTERNET permission, and the API origin, CSP/network policy and Privacy Policy publication are still open gates.
- Do not create a public release or submit an app to a store for these tests.
- Never capture, paste, log, screenshot or attach raw passwords, access tokens, refresh tokens, recovery codes, keystore material or private signing credentials.
- A missing OS credential service must cause a clear, non-sensitive failure. Do not add a file, browser-storage, preferences or plaintext fallback.

## 2. Preconditions before any live API test

All items must be satisfied before a platform is tested against an API:

1. A dedicated staging API exists with TLS, isolated test data and a documented reset procedure.
2. The staging API origin is explicitly approved and configured for the target platform.
3. Privacy Policy text and public URL accurately describe account, device and Sync data processing.
4. Platform network permissions and CSP/connect-src are reviewed for the exact staging origin.
5. A synthetic account is enrolled on a dedicated test device; the account has no real user data.
6. The test build is traceable to a commit and CI run. Android/iOS builds must be signed for testing without exposing signing material.
7. Test logging is reviewed to ensure secrets are redacted.

If any precondition is missing, perform only offline/static checks and mark live API acceptance **BLOCKED**.

## 3. Shared lifecycle test cases

Run these cases independently on each platform. Record only pass/fail, platform/OS version, app version, commit SHA, CI run, and sanitized diagnostic identifiers.

| ID | Scenario | Expected result |
|---|---|---|
| CS-01 | Store a synthetic refresh token during successful native login | Credential is written to the OS store before the authenticated session is accepted. |
| CS-02 | Close and relaunch the app | Session restoration reads the credential from the OS store and performs the expected refresh flow. |
| CS-03 | Rotate the refresh token | Replacement credential is persisted before the rotated session is accepted; the old token is not reused. |
| CS-04 | Revoke the session and receive HTTP 401 on refresh | Local credential and in-memory session are cleared; user returns to signed-out state. |
| CS-05 | Logout while the API is unreachable | Local credential is deleted even when network logout cannot complete. |
| CS-06 | Credential does not exist | App treats the user as signed out; no error leaks platform details. |
| CS-07 | OS credential store is locked, unavailable or denies access | Operation fails closed with a generic safe error; no alternate persistence is attempted. |
| CS-08 | Inspect app logs and web storage after lifecycle tests | No raw refresh/access token, password or credential payload appears in logs, localStorage, sessionStorage or IndexedDB. |
| CS-09 | Save an empty token or malformed response | Operation is rejected; no empty or malformed credential is persisted. |
| CS-10 | Repeat login/rotation/logout after an interrupted operation | State remains consistent; no stale credential silently restores a revoked session. |

A test passes only when both the expected UI/session behavior and the actual OS-store behavior are verified. Mock Store tests do not count as real-store acceptance.

## 4. Platform-specific acceptance matrix

### Windows — Credential Manager

- Use a standard interactive Windows user session.
- Verify the fixed DaftarKar service/account entry appears in Windows Credential Manager without exposing its secret.
- Run CS-01 through CS-10, including app restart and denied/unavailable store behavior.
- Verify uninstall/reinstall behavior is documented separately; do not assume uninstall removes or preserves credentials without testing.

### macOS — Login Keychain

- Use a standard interactive macOS user session and the Login Keychain.
- Verify the fixed DaftarKar item is created and retrieved by the signed app identity.
- Test locked Keychain and denied-access behavior; the app must fail closed.
- Do not infer iOS Protected Keychain behavior from macOS results.

### Linux — Secret Service

- Test once with an available, unlocked Secret Service session.
- Test again with Secret Service absent and with the collection locked.
- Verify unavailable/locked states fail closed and no kernel keyring, file, environment variable or browser-storage fallback is used.
- Record the desktop environment and Secret Service implementation/version, without recording secret values.

### Android — Keystore + encrypted SharedPreferences

- Requires a dedicated signed test APK, a physical test device and all Section 2 preconditions.
- Verify persistence across force-stop/relaunch and device restart.
- Test credential invalidation after app data reset/reinstall as a separately documented lifecycle; do not assume backup/restore semantics.
- Do not add or enable network permission solely to make this test pass. Network permission and staging-origin changes require a separate reviewed change with corresponding privacy/CSP updates.
- The already-installed production-signed v1.1.2 APK is not evidence for this newer secure-store implementation unless its commit and feature set are proven to contain it.

### iOS — Protected Keychain

- Requires an Apple-signed test build, valid provisioning profile and verified Keychain access entitlement.
- Test on a physical device; simulator results alone are insufficient.
- Verify login, persistence, restart, rotation, revoke/401 and logout.
- Confirm the implementation does not unintentionally enable iCloud Keychain synchronization.
- No iOS runtime support may be claimed from ARM64 compile success alone.

## 5. Evidence record template

For each platform, record:

- Platform and OS version:
- Device class (physical device / desktop session):
- App version and commit SHA:
- CI workflow/run URL:
- Staging API build/version (if used):
- Test IDs and pass/fail:
- Store-unavailable test result:
- Secret-leak inspection result:
- Sanitized logs or screenshots (no secrets):
- Tester and test date:
- Defects / follow-up issue keys:

Do not mark a platform accepted if any mandatory case is skipped, if the real OS store was not inspected, or if secret leakage has not been checked.

## 6. Exit criteria

Native credential storage may be marked accepted only when:

1. CS-01 through CS-10 pass on each claimed platform using its real OS credential store.
2. Android/iOS tests use signed builds on physical devices.
3. Store-unavailable and locked-store cases fail closed.
4. No secret is found in logs or browser storage.
5. The evidence record is attached to the relevant Jira issue and linked from project status.
6. Independent review confirms that Sync remains disabled until conflict/bootstrap, privacy, API deployment, retention and two-device gates are also closed.

## 7. Current implementation evidence and limits

- PR #114: native frontend credential lifecycle adapter.
- PR #115: Windows Credential Manager, macOS Keychain and Linux Secret Service backends.
- PR #117: Android Keystore/encrypted SharedPreferences and iOS Protected Keychain backends.
- Desktop CI tests use a test-only Mock Store; Android has Cargo/Gradle dependency validation; iOS has ARM64 target compilation.
- These are build/test evidence only. No real OS-store runtime acceptance is recorded by this runbook.
- No APK/AAB, signed iOS build, production API deployment, Android network permission change, public Sync activation or store submission is performed by this document.
