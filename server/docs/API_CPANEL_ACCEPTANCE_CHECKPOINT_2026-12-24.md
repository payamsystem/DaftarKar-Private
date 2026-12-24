# API cPanel Acceptance Checkpoint — 2026-12-24

## Scope
Continue KAN-24 without enabling public Sync, changing client builds, running migrations, creating real accounts, or changing retention/purge behavior.

## Evidence classification
### Owner-reported and previously recorded
- `https://api.psqh.ir/api/v1/health` returned `status=ok` and `database=ok`.
- PHP 8.3.38 and `pdo_mysql` are enabled.
- Migrations 001–009 were imported and 18 tables were observed.
These are owner-confirmed infrastructure facts, not independently re-run in this checkpoint.

### Static source review
- `server/public/index.php` loads `private-config/bootstrap.php` from a sibling directory outside the public directory.
- `PrivateConfig::load()` rejects a resolved configuration path inside the public directory and accepts only allowlisted keys.
- `Cors::apply()` requires an exact match to configured `APP_WEB_ORIGIN`; the deployment runbook's expected value is `https://app.psqh.ir`.
- Web refresh/logout use the API-host cookie and CSRF header; refresh cookie is Secure, HttpOnly, SameSite=Strict and has no Domain attribute.
- `AccountMailer` uses PHP `mail()` with `MAIL_FROM`. Local MTA acceptance does not prove inbox delivery.
- `staging-preflight.php` requires DB settings, a 32-byte rate-limit secret, exact HTTPS origin, valid `MAIL_FROM`, and an explicitly selected `ACCOUNT_DELETION_GRACE_DAYS`.

### Not independently executed
The independent HTTP probe from the assistant execution environment could not resolve `api.psqh.ir`. This is an execution-environment DNS limitation, not evidence of an API outage. No CORS, cookie, private-path or email delivery result is claimed from that probe.

## Acceptance matrix
| Check | Current status | Required evidence |
|---|---|---|
| Health + DB | Owner-reported PASS | Sanitized health response from owner |
| PHP 8.3.38 + pdo_mysql | Owner-reported PASS | cPanel PHP selector / prior diagnostic |
| Migration schema | Owner-reported PASS | 18 tables observed; do not rerun migrations |
| Actual Document Root | NOT VERIFIED | cPanel Domains page shows exactly `/home/payamsystem/daftarkar-api/server/public` |
| Private source/config paths | NOT RUN | Browser requests to source/migrations/bin/private-config paths return 403 or 404 |
| Allowed CORS preflight | NOT RUN | OPTIONS from `https://app.psqh.ir` returns 204 and exact allow-origin + credentials |
| Rejected foreign Origin | NOT RUN | OPTIONS from an unrelated origin returns 403 and no allow-origin |
| CSRF + refresh cookie | NOT RUN | Browser devtools confirm Secure/HttpOnly/SameSite=Strict, host-only cookie, CSRF bootstrap and refresh behavior |
| Email verification/recovery | NOT RUN | Synthetic mailbox receives both messages; verify resend cooldown and recovery flow |
| Auth/session lifecycle | NOT RUN | Synthetic account register/verify/login/refresh rotation/replay rejection/logout/device revoke |
| Workspace isolation | NOT RUN | Synthetic users cannot read or mutate another workspace |
| Sync staging | BLOCKED | Separate staging host, DB and secrets plus policy approval |

## Immediate next action — no terminal required
1. In cPanel, open **Domains** and inspect the actual Document Root for `api.psqh.ir`. It must be exactly `/home/payamsystem/daftarkar-api/server/public`.
2. Do not change it yet if it differs; report the displayed path first.
3. Once confirmed, open these URLs in a browser and record only HTTP status (never paste file contents or credentials):
   - `https://api.psqh.ir/src/`
   - `https://api.psqh.ir/migrations/`
   - `https://api.psqh.ir/bin/`
   - `https://api.psqh.ir/private-config/bootstrap.php`
   - `https://api.psqh.ir/.git/config`
   Expected: 403 or 404 for every path. Any 200 response is a stop condition.

## Permanent gates
- Keep `VITE_ENABLE_SYNC_ACCOUNT_UI=false`.
- Do not add production API origin or Android INTERNET permission to public builds.
- Do not create real user accounts or use personal data for tests.
- Do not rerun migrations 001–009; migration 008 is not repeatable.
- Do not create or enable purge/cron until retention and deletion policy are explicitly approved.
- App-store submissions remain paused; public GitHub Releases remain available.


## Owner-side cPanel and private-path probe result — 2026-12-24

- **Document Root: OWNER-REPORTED PASS.** cPanel Domains displayed exactly `/home/payamsystem/daftarkar-api/server/public` for `api.psqh.ir`.
- **Private-path response bodies: PRELIMINARY.** The owner opened all five probes below and reported the same JSON body `{"error":"not_found"}`:
  - `/src/`
  - `/migrations/`
  - `/bin/`
  - `/private-config/bootstrap.php`
  - `/.git/config`
- **HTTP status verification remains OPEN.** The response body alone does not establish whether the HTTP status was 403 or 404 (or another status). Do not mark the private-path security gate PASS until the actual status code is confirmed for all five requests using browser Network details. If any response is 200, stop and investigate before proceeding.
- No host settings or files were changed. No migrations, real accounts, public Sync, deployment, or store submissions were performed.


## Owner-verified private-path security result — 2026-12-24

- **PASS:** cPanel Document Root is exactly `/home/payamsystem/daftarkar-api/server/public`.
- **PASS:** The owner confirmed all five browser probes returned HTTP 403 or 404: `/src/`, `/migrations/`, `/bin/`, `/private-config/bootstrap.php`, and `/.git/config`.
- This closes only the public private-path exposure gate. CORS, CSRF/refresh-cookie behavior, email delivery, auth/session lifecycle, and workspace isolation remain open. Next: browser-based CORS/CSRF/cookie acceptance using exact Web Origin `https://app.psqh.ir`.
- KAN-24 remains In Progress. No hosting settings/files, migrations, public Sync, deployment, or store submissions changed.


## Web client runtime API configuration — 2026-12-24

The DaftarKar Web client now has a user-triggered, credential-free health-check milestone on branch `feat/opt-in-runtime-api-connection`. This is a client-side change; it does not deploy or alter this API.

- After the client branch is merged and its Web package is deployed to the app host, the public file `runtime-config.js` in the application document root may be edited through cPanel File Manager.
- Set only `apiBaseUrl` to the approved HTTPS API origin (for this installation: `https://api.psqh.ir`). This file is public configuration, not a secret store.
- Keep `enableAccountSync: false`. A successful health check only reports API availability; it does not enable account registration, login, or Sync.
- The client checks `GET /api/v1/health` only when the user opens Settings → Account and Sync or explicitly retries. It sends no cookies, credentials, Authorization header or personal data.
- The runtime file is excluded from Workbox precache and receives no-store cache headers so the API origin can be changed without rebuilding the app.
- CORS must allow the exact Web Origin `https://app.psqh.ir`; until that is verified, the UI may correctly report that the service cannot be reached from the app origin.
- This branch is not merged or deployed yet. Do not edit the live file until the new client package is deployed. Keep account/Sync disabled until the separate acceptance checklist is complete.


## Runtime configuration correction — 2026-12-24

The client runtime config format is runtime-config.json (not JavaScript). It is fetched from the app origin only after the user opens Settings → Account and Sync or explicitly retries. It is not referenced from index.html, is excluded from Workbox precache, and must be served with Cache-Control: no-cache, no-store, must-revalidate. Keep enableAccountSync: false. Do not deploy the updated client or edit the live runtime config until PR #204 is merged and the Web package is built/deployed through the approved path.

## Owner-verified deployed Web-origin health check — 2026-12-24

- **PASS (owner-reported):** cPanel Document Root for `app.psqh.ir` is `/home/payamsystem/app.psqh.ir`, matching the deployed app files. The owner confirmed `runtime-config.json` is present beside `index.html` with permission 0644.
- The live runtime config was corrected to `apiBaseUrl=https://api.psqh.ir` while retaining `enableAccountSync=false`.
- **PASS (owner-reported):** Settings → Account and Sync successfully loaded the configuration and completed the manual `GET /api/v1/health` check. The UI reported the service available and basic connection established.
- The check sent no cookies, token or personal data. This verifies basic API reachability from the deployed app origin only; it does not prove authenticated CORS, CSRF, refresh-cookie, email, auth/session, workspace isolation or Sync behavior.
- Keep `VITE_ENABLE_SYNC_ACCOUNT_UI=false` and `enableAccountSync=false`. Do not create real accounts, enable Sync, run migrations, enable purge/cron or submit to app stores.
- Next: perform browser-based CORS and security acceptance with synthetic data; KAN-24 and KAN-42 remain In Progress.


## Owner-verified CORS preflight result — 2026-12-25

The owner ran both production preflight probes from Windows PowerShell against `https://api.psqh.ir/api/v1/auth/refresh`. The first earlier attempt failed DNS resolution, but a subsequent run resolved the host and reached the API.

- **PASS — allowed origin:** `OPTIONS` with `Origin: https://app.psqh.ir`, requested method `POST`, and requested headers `content-type,x-csrf-token` returned `204 No Content`.
- Response included exact `Access-Control-Allow-Origin: https://app.psqh.ir`, `Access-Control-Allow-Credentials: true`, methods `GET, POST, OPTIONS`, allowed headers `Authorization, Content-Type, X-CSRF-Token, X-Snapshot-Token`, `Access-Control-Max-Age: 600`, and `Vary: Origin`.
- **PASS — rejected origin:** the same preflight with `Origin: https://example.com` returned `403 Forbidden` and JSON `{"error":"origin_rejected"}`; no `Access-Control-Allow-Origin` header was present.
- These are owner-provided production HTTP response captures. They verify the preflight allow/reject policy only; they do **not** yet verify credentialed browser requests, cookie attributes/behavior, CSRF enforcement, auth/session lifecycle, or Sync.
- No cookies, authorization tokens, request body, account data, or personal data were sent. No account was created and no server/client setting was changed.
- Next acceptance gate: browser DevTools validation of CSRF bootstrap and refresh-cookie behavior using synthetic-only data. KAN-24 and KAN-42 remain In Progress; public Sync remains disabled.


## 2026-12-25 — Browser CSRF bootstrap and cookie round-trip checkpoint

- **PASS — CSRF bootstrap response:** From the deployed Web origin `https://app.psqh.ir`, the owner ran a credentialed GET to `/api/v1/auth/csrf`; the API returned HTTP 200 and the JSON response contained a CSRF token. The token value is intentionally not recorded.
- **PASS — browser sends CSRF cookie:** In a subsequent credentialed request to the same API host, Firefox Network details showed the request Cookie header containing the cookie name `__Host-daftarkar_csrf`. The cookie value is intentionally omitted. This confirms the browser attached the cookie to the API request.
- **Firefox Storage UI limitation:** The owner could not see the cookie row in Storage → Cookies. This does not negate the request-header evidence. The supplied Network capture did not include a visible response `Set-Cookie` header, so the exact wire-level issuance header was not independently captured.
- **Source review (not wire-level verification):** `WebSessionCookies::csrfToken()` sets the CSRF cookie with `Secure=true`, `HttpOnly=false`, `SameSite=Strict`, `Path=/`, and no Domain attribute. The PHP Manual confirms these are supported `setcookie()` option keys. Do not treat source review as proof of the deployed response attributes.
- **Not tested:** No POST request was sent; CSRF rejection/enforcement, login, refresh-cookie issuance/rotation/replay, logout, email verification, and workspace isolation remain open.
- No account was created, no personal data or authorization token was used, no migration or server setting changed, and Sync remains disabled (`enableAccountSync=false`, `VITE_ENABLE_SYNC_ACCOUNT_UI=false`).
- **Next gate:** Review/prepare the synthetic-only auth test. Do not register or log in until the owner explicitly approves creation/use of a synthetic test account and a test mailbox is available. KAN-24 and KAN-42 remain In Progress.


## 2026-12-25 — Browser refresh-without-session rejection

- **PASS — unauthenticated refresh is rejected:** From the deployed Web origin `https://app.psqh.ir`, the owner sent a credentialed POST to `/api/v1/auth/refresh` with JSON body `{}`. The browser sent the existing `__Host-daftarkar_csrf` cookie and the API returned HTTP 401 with `invalid_refresh_token`.
- CORS response headers accepted the exact Web origin and credentialed request. No refresh cookie/session was present; no account was created and no personal data or authorization token was used.
- This confirms that refresh without a valid refresh token does not create a session. It does **not** by itself prove successful refresh-cookie issuance/rotation or full CSRF enforcement for valid-session requests.
- **Still open:** explicit negative CSRF tests (missing/mismatched token), synthetic-account registration/email verification/login, refresh rotation/replay, logout, and device/session lifecycle.
- Sync remains disabled (`enableAccountSync=false`, `VITE_ENABLE_SYNC_ACCOUNT_UI=false`). No server settings or migrations changed. KAN-24 and KAN-42 remain In Progress.


## 2026-12-25 — Refresh route and CSRF enforcement source review

- Reviewed the current default-branch source: `server/public/index.php`, `server/src/Auth/WebSessionCookies.php`, and the corresponding integration checks.
- The refresh route has two explicit modes. If the refresh-cookie key is present, it calls `assertCsrf()` before reading/validating the refresh token or reaching `AuthService`; a missing or mismatched CSRF cookie/header is rejected as HTTP 403. If no refresh-cookie key is present, the route accepts the explicit `refresh_token` request-body field for native-client compatibility and does not enter the browser-cookie CSRF branch.
- Therefore the previously observed browser POST with body `{}`, no refresh cookie and response `401 invalid_refresh_token` proves unauthenticated refresh rejection only. It is not a CSRF-negative test and must not be reported as one.
- Existing integration tests exercise the CSRF helper: matching same-site origin/token is accepted; foreign Origin, mismatched token and cross-site Fetch Metadata are rejected. This is source/test evidence, not proof of the deployed HTTP route behavior.
- The next safe production probe is a synthetic-cookie negative test: send a fabricated refresh-cookie value plus a fabricated CSRF cookie, omit the CSRF header (then repeat with a deliberately mismatched header). The route should reject both with HTTP 403 before token validation/database authentication. Do not use any real cookie/token values. No valid session, account, DB mutation, migration, configuration change or Sync activation is needed.
- No code change was made. KAN-24/KAN-42 remain In Progress; `enableAccountSync=false` and `VITE_ENABLE_SYNC_ACCOUNT_UI=false` remain unchanged. Registration/login/email/session lifecycle still require explicit approval for a synthetic account and test mailbox.


## 2026-12-25 — Production HTTP CSRF negative acceptance

- **PASS — missing CSRF header:** Owner ran a production POST to `https://api.psqh.ir/api/v1/auth/refresh` with exact allowed Origin `https://app.psqh.ir`, a fabricated `__Secure-daftarkar_refresh` cookie and a fabricated `__Host-daftarkar_csrf` cookie, but no `X-CSRF-Token` header. Response: HTTP 403, JSON `{"error":"request_rejected"}`.
- **PASS — mismatched CSRF header:** Repeated with the same fabricated cookies and a deliberately different fabricated `X-CSRF-Token` header. Response: HTTP 403, JSON `{"error":"request_rejected"}`.
- Both responses included the expected exact-origin CORS headers and `Cache-Control: no-store`. No real cookie/token, valid session, account or personal data was used. The fabricated refresh token was rejected at the CSRF guard before refresh-token authentication; no account/session was created.
- This closes the deployed HTTP negative-CSRF gate for missing and mismatched headers. It does not yet prove the positive valid-session refresh flow, refresh rotation/replay defense, logout/revocation, registration/email verification, or workspace isolation.
- No code, production configuration, migration, database state, release or Sync flag changed. KAN-24 and KAN-42 remain In Progress; `enableAccountSync=false` and the established web UI gate `VITE_ENABLE_SYNC_ACCOUNT_UI=false` remains unchanged.
- **Next acceptance package:** verify production email delivery and registration/login using a wholly synthetic account and an explicitly designated test mailbox; only after owner approval. Then test valid-session refresh rotation/replay and logout/device revocation. No real account or mailbox may be used.


## 2026-12-25 — Registration and email readiness source review

- Reviewed `server/public/index.php`, `server/src/Auth/AuthService.php`, `server/src/Auth/AccountSecurityService.php`, `server/src/Auth/AccountMailer.php`, `server/src/Config/PrivateConfig.php`, `server/bin/staging-preflight.php`, and the permanent cPanel deployment runbook.
- Registration requires a valid email, a 12–72 byte password and device metadata. It commits a pending user, default owner Workspace, membership and enrolled device before sending the verification message. No session is issued until email verification and a subsequent login.
- Verification uses a single-use random 64-hex-character code with a 24-hour lifetime; the database stores only its SHA-256 hash. Resend is rate-limited.
- Production mail uses PHP `mail()` through the host MTA (normally Exim). `MAIL_FROM` must be a valid sender address; sender-domain SPF/DKIM/DMARC and actual inbox delivery/bounce behavior require independent verification. A successful PHP `mail()` return only means local MTA acceptance.
- The private bootstrap allowlist supports `MAIL_FROM` and optional `MAIL_FROM_NAME`; actual production values and DNS/mail-delivery status have not been independently inspected or verified. Do not expose or request any secret/config value in chat.
- **No registration request was sent.** Creating a test account would persist user, workspace, membership, device, verification-token and audit records in the production database, even before email verification. It therefore requires explicit owner approval and a designated test mailbox. Do not use a real personal account or a guessed address.
- Next package is blocked on two owner inputs: explicit authorization for one synthetic production account and the exact dedicated test mailbox to receive the verification email. After that, verify delivery and complete verification/login/refresh rotation/replay/logout/revocation using only that synthetic identity. No deletion/purge or Sync activation is part of this test.


## 2026-12-25 — Refresh rotation, replay, logout and device lifecycle source/test review

- Reviewed the default-branch implementation in `server/src/Auth/AuthService.php`, `server/src/Auth/Authenticator.php`, `server/src/Auth/AccountSecurityService.php`, `server/public/index.php`, plus `server/tests/integration.php` and `server/tests/auth-api-contract.sh`.
- **PASS — source + integration-test evidence, not production-session evidence:** login creates opaque 32-byte random access/refresh tokens; only SHA-256 token hashes are persisted. Access lifetime is 15 minutes; refresh/session lifetime is 30 days. Successful refresh inserts a new refresh-token hash, marks the prior token consumed with a replacement link, revokes prior access tokens, issues a new access token, updates the session's current refresh hash, and commits the transaction.
- **PASS — source + integration-test evidence:** replaying a consumed refresh token triggers `refresh_token_reuse_detected`, revokes the associated session and its access tokens, and the integration test verifies the rotated access token no longer authenticates after replay. Production replay behavior remains untested because no valid production session exists.
- **PASS — source review:** the authenticator rejects revoked/expired access tokens, revoked/expired sessions, revoked devices, inactive users and unverified email accounts. Logout revokes the current session and all its access tokens; the web route also clears the refresh cookie after successful logout. Device revocation is scoped to the authenticated user's device ID and revokes its active sessions and access tokens; future authentication/refresh is denied through the revoked-device/session checks.
- **PASS — integration-test evidence:** the integration suite tests refresh rotation, old access-token invalidation, new access-token validity, replay detection/session revocation, device listing and device revocation. The shell contract test checks route presence and core source invariants. This review did not execute the integration suite against production and does not claim that it did.
- **Open production gates:** synthetic account registration and email delivery/verification; successful production login; browser cookie issuance/rotation with a valid session; production refresh rotation and replay response; logout; device revocation. These require the designated test mailbox and an explicitly approved synthetic production identity. No credentials or mailbox secrets belong in chat or documentation.
- **No changes made:** no code, production config, database, migration, release or Sync flag was changed. No registration/login/logout/revoke request was sent. `enableAccountSync=false` and `VITE_ENABLE_SYNC_ACCOUNT_UI=false` remain unchanged; KAN-24 and KAN-42 remain In Progress.
- **Next action:** provide the exact dedicated test mailbox to unblock the already-authorized synthetic-account test. Until then, retain source/test evidence as distinct from deployed production acceptance; do not create an account using a guessed or personal address.
