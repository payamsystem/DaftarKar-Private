# DaftarKar — Optional API Connection and Sync Architecture
# دفتر کار — معماری اتصال اختیاری به API و همگام‌سازی

**Date:** 2026-12-24  
**Status:** Design approved; first Web connection-status implementation is on branch `feat/opt-in-runtime-api-connection`. Not merged or deployed.

## Product rule / قاعده محصول

DaftarKar remains fully usable as a local, offline-first application without an account, internet connection, or API availability. Network connectivity is initiated only after the user opens **Settings → Account and Sync** or explicitly requests a retry. Normal application startup must not call the API.

برنامه در حالت عادی کاملاً محلی و آفلاین کار می‌کند. اتصال به سرور فقط با اقدام کاربر در بخش «تنظیمات ← حساب و همگام‌سازی» آغاز می‌شود. بازشدن عادی برنامه نباید هیچ درخواست API ایجاد کند.

## Runtime configuration / پیکربندی زمان اجرا

- The production API origin is not embedded in the compiled application bundle.
- `public/runtime-config.json` is a public, non-secret configuration file served separately at the application root.
- `apiBaseUrl` contains only the HTTPS API origin; no path, query, credentials, token, or secret is allowed.
- `enableAccountSync` defaults to `false`. A successful health check does not enable registration, login, or Sync.
- Workbox must not precache `runtime-config.json`; Apache must send `Cache-Control: no-cache, no-store, must-revalidate` for it.
- A hosting operator may set `apiBaseUrl` to the approved API origin after deploying the client package, but must leave `enableAccountSync: false` until the security and operational gates are accepted.

Example public file (no secrets):
```js
window.DAFTARKAR_RUNTIME_CONFIG = Object.freeze({
  apiBaseUrl: 'https://api.example.test',
  enableAccountSync: false,
});
```

## User-triggered connection check / بررسی اتصال با درخواست کاربر

When the Account and Sync settings tab is opened and an API origin is configured, the Web client performs one bounded request:

- `GET /api/v1/health`
- no cookies (`credentials: omit`)
- no Authorization or CSRF header
- no user/account/device data
- no retry loop or background polling
- 7-second timeout; only `status: ok` is used for the UI result; database/internal detail is not displayed.

The UI distinguishes not configured, checking, connected, and unavailable. A failed check does not block or alter local data. The user can retry explicitly.

## Seven implementation stages / هفت مرحله اجرا

1. **Connection availability:** Web runtime configuration and user-triggered health check. First implementation is on the current branch; production deployment and CORS acceptance remain pending.
2. **Connection state:** clear UI states and explicit retry; distinguish API availability from account authentication.
3. **Optional registration/login:** enable only after API CORS, email delivery, CSRF/cookie and privacy gates pass.
4. **Session lifecycle:** refresh rotation, logout, device revocation and secure credential storage; native OS-store acceptance remains required.
5. **Selective Sync:** explicit per-workspace consent and explicit Sync action; local-first writes remain authoritative until successful server acknowledgement.
6. **Conflict and recovery:** revision checks, idempotency, cursor, snapshot, interruption recovery and user-controlled conflict resolution.
7. **Account/device management:** connected devices, last successful Sync, pause/resume, logout and account lifecycle controls.

## Current implementation boundary / مرز پیاده‌سازی فعلی

- The current branch adds the runtime config loader, connection status panel, credential-free health check, cache exclusions and unit tests.
- Existing Notes Sync UI and server push/pull code are not made generally available by this change.
- `enableAccountSync` remains false. Native network access remains disabled. No public Sync activation is authorized.
- Backend source includes auth/session and a Notes pilot, but production acceptance is still open: exact CORS origin, CSRF/refresh-cookie, email delivery, auth/session lifecycle, workspace isolation, two-device Sync, backup/retention/privacy approval.
- Do not rerun migrations 001–009. Do not create real accounts, add Android INTERNET permission, deploy API changes, enable purge/cron, or submit apps to stores as part of this milestone.
- Public GitHub Releases remain available; app-store submissions remain paused.

## Acceptance checklist / معیار پذیرش

- [ ] App startup and ordinary local workflows produce zero API requests.
- [ ] Opening Account and Sync with configured origin makes only the health request before the account feature gate is enabled.
- [ ] The request sends no cookies, credentials, tokens, or personal data.
- [ ] Offline or unavailable API leaves local app data and workflows unchanged.
- [ ] Runtime API origin is absent from bundled assets and Workbox precache.
- [ ] Exact CORS origin `https://app.psqh.ir` is accepted; unrelated origins are rejected.
- [ ] Registration, email verification, login, refresh rotation, logout and device revocation pass using synthetic accounts.
- [ ] Workspace isolation and two-device push/pull/conflict/snapshot/replay pass using synthetic data.
- [ ] Privacy, retention, backup/restore and deletion policies are approved before public account/Sync enablement.
- [ ] Jira, Confluence, GitHub roadmap, project status and changelog reflect the same evidence.



## Implementation correction — lazy runtime configuration

The first implementation review found that a JavaScript config script in index.html was requested during every page load. That violated the offline-first rule because a browser reload while offline attempted to fetch the script even though no account action had been requested.

The corrected implementation removes that script from index.html and replaces runtime-config.js with public runtime-config.json. The JSON is fetched with cache: no-store and credentials: same-origin only when the Account and Sync tab mounts or the user explicitly retries. The fetch failure is caught and represented as a non-blocking not-configured/unavailable state. Workbox does not precache the JSON, and Apache serves it with no-store headers. The runtime config is cleared before each retry so a failed refresh cannot leave stale origin or Sync-gate values active.

The acceptance requirement is now explicit: ordinary startup, route navigation and offline reload must not request runtime-config.json or the API. Opening Account and Sync may request the JSON and, only when it contains a valid HTTPS origin, one credential-free health GET. enableAccountSync remains false.
