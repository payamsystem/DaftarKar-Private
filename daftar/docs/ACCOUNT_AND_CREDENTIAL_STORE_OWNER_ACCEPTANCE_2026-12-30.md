# Account and Native Credential Store — Owner Acceptance Runbook

Date: 2026-12-30  
Scope: Web/PWA, Android, Windows, Linux  
Related PR: #238  
Status: **Not yet owner-accepted.** CI success is not device acceptance.

## Safety boundaries

- Use a dedicated test account and non-sensitive test records. Do not send passwords, cookies, access/refresh tokens, recovery links or verification codes to maintainers or chat.
- Do not use Production data for destructive tests. Do not run database migrations, change cPanel/runtime configuration, deploy, publish releases, or enable Production Workspace Sync as part of this runbook.
- Keep `enableAccountSync=false` in Production. These checks validate account/session handling and local credential storage only.
- Record pass/fail, app version/build, OS version, date, and sanitized evidence. Redact email addresses where practical and always redact secrets.
- A CI Mock Store pass does not prove an operating system's real credential store works.

## Common account lifecycle — perform on Web first

Use the deployed test/staging environment approved by the owner. Confirm the displayed API origin is the intended non-production endpoint before entering credentials.

1. Register a dedicated test account using an inbox the owner controls.
2. Confirm exactly one verification message arrives; open the verification link and confirm the account becomes usable.
3. Sign in; confirm the authenticated state appears and a protected account action succeeds.
4. Reload the page/app; confirm the session behaves according to the product's documented persistence policy.
5. Exercise a refresh after the access token expires (or use the supported session-expiry test procedure). Confirm the session remains valid and no repeated refresh loop occurs.
6. Sign out; confirm protected account actions are no longer available.
7. Sign in again, request password recovery, receive the email, complete reset, and confirm the old password is rejected and the new password works.
8. If device/session management is exposed, revoke the test session from another session and confirm the revoked client must authenticate again.

Record the outcome of registration, email verification, login, reload, refresh, logout, recovery, password reset and revocation separately. SMTP delivery must be proven by receipt in the real inbox; a mocked mailer or HTTP 200 alone is insufficient.

## Web/PWA — browser cookie and CSRF acceptance

- Test current supported Chromium- and Firefox-based browsers.
- In browser developer tools, inspect the authentication response and cookie storage. Confirm session credentials use the intended HttpOnly cookie mechanism; do not copy cookie values into evidence.
- Confirm cookie security attributes match the deployment topology (Secure on HTTPS, appropriate SameSite and Path/Domain scope); verify JavaScript cannot read HttpOnly session cookies.
- Confirm state-changing requests without a valid CSRF token/origin context are rejected, while the normal app flow succeeds.
- Confirm login, refresh, logout and recovery work after reload and in a fresh tab.
- Confirm no access or refresh token is written to localStorage/sessionStorage or emitted in console/network logs.
- Test offline app startup separately: local-first functionality must remain available without signing in; do not interpret offline availability as proof of authenticated server access.

Evidence: sanitized screenshots of cookie attributes (values hidden), request status codes and browser/OS versions.

## Android — physical device and Android Keystore

Prerequisites: a physical Android device, a build produced by the approved project process, and a non-production account. Do not sideload an unsigned or untrusted artifact.

1. Install and launch the app; record Android version, device model and app version.
2. Sign in; force-close and relaunch the app. Confirm the intended session persistence.
3. Trigger refresh and verify the session remains valid.
4. Sign out; relaunch and confirm protected account access is gone.
5. Sign in again and verify credential replacement/refresh rotation does not create duplicate or stale sessions.
6. Where a safe test procedure exists, revoke the server session and confirm the client recovers by requiring sign-in.
7. Verify app logs and crash reports do not contain credential values.

Acceptance requires evidence that credentials are stored/retrieved through Android Keystore-backed storage, not merely that the app compiles or that a Mock Store test passes. Do not root the device or extract key material.

## Windows — physical Windows Credential Manager

Prerequisites: a supported Windows machine and approved app build.

1. Install/launch; sign in using the dedicated test account.
2. Verify the app creates/uses its designated Windows Credential Manager entry without exposing its secret value.
3. Restart the app and Windows session; confirm expected session restoration.
4. Exercise refresh rotation; confirm no stale credential is reused.
5. Sign out; confirm the app removes its local credential and protected actions require sign-in.
6. Repeat sign-in and, if available, revoke the server session; confirm the revoked session cannot silently resume.

Record Windows version, app version and sanitized Credential Manager entry metadata only. Never capture or export the credential value.

## Linux — physical Linux Secret Service

Prerequisites: supported Linux desktop session with a functioning Secret Service provider/keyring unlocked (for example, GNOME Keyring or KWallet where supported).

1. Confirm the Secret Service/keyring is available and unlocked before launching the app.
2. Sign in; verify the app creates/uses the intended keyring item without printing the secret.
3. Close and reopen the app; confirm expected session restoration.
4. Exercise refresh rotation; confirm the session remains valid.
5. Sign out; confirm the app removes its local credential and protected actions require sign-in.
6. Repeat with the keyring locked/unavailable. The app must fail safely and must not silently fall back to plaintext files, localStorage, or logs.

Record distribution, desktop environment, keyring provider/version and app version. Do not export keyring contents.

## Cross-platform acceptance matrix

| Check | Web/PWA | Android | Windows | Linux |
|---|---|---|---|---|
| Fresh sign-in | Pending | Pending | Pending | Pending |
| Session persistence after restart | Pending | Pending | Pending | Pending |
| Refresh/rotation | Pending | Pending | Pending | Pending |
| Logout removes local session | Pending | Pending | Pending | Pending |
| Revoked session rejected | Pending | Pending | Pending | Pending |
| No plaintext/logged credentials | Pending | Pending | Pending | Pending |
| Real platform storage proven | Cookie/CSRF | Keystore | Credential Manager | Secret Service |

## Exit criteria

- All common account lifecycle checks pass, including real verification and recovery email delivery.
- All four platform columns pass on real supported environments.
- Native credential storage is positively identified as the platform store; no plaintext fallback is observed.
- Failures are recorded with sanitized logs and a reproducible description; no secrets are attached to issues.
- Only after owner acceptance should the PR reviewer reassess Draft status. This runbook does not authorize merge, deployment, migration, release, or Production Sync activation.

## Result record

For each platform record: date/time, tester, app version/commit, OS/browser version, test account alias (not its email/password), each matrix result, sanitized evidence reference, and any issue number. Mark a row **Pass** only after observing the behavior on the real target platform.
