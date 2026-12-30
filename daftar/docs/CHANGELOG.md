## 2026-12-30 — Four-platform scope

- Owner decision: Web/PWA first, Android second, Windows third, Linux fourth.
- Removed Apple-specific native credential-store backends, iOS Tauri config, Apple platform guides/matrix and macOS release steps from the active release workflow.
- Restricted native device identifiers and server account enrollment to `web`, `android`, `windows`, and `linux`; added integration assertions rejecting `ios` and `macos`.
- Updated current release, platform, account-storage, README and download-page documentation.
- This change does not alter historical release assets, deploy Production, run migrations, or enable Workspace Sync.
- Validation is pending; no passing CI or physical-device acceptance is claimed.

---

## 2026-12-25 — Unified production deployment archive

- Combined the CI Web and API deployment payloads into one cPanel Home Directory ZIP for a single extraction.
- Verified 158 archive entries, ZIP integrity, expected Web runtime API origin, Sync-disabled flag, API entrypoint presence, and exclusion of private configuration.
- SHA-256: `0bfccc1d6741a52ee132d55b203e58212232c1b782aab7c6f779dd651c1d815a`.
- Host extraction, SMTP delivery, and real-account acceptance are not claimed. Migration 010 must not be rerun; public Sync remains disabled.

---

## 2026-12-25 — Production account rollout checkpoint

- Recorded owner-confirmed production backup and one-time Migration 010 application/verification.
- Recorded owner-reported API package extraction and healthy API/database response without overstating account-route acceptance.
- Recorded that the account-module Web artifact is built but production Web deployment is not confirmed.
- Preserved the hard gates: account Sync disabled, no rerun of migrations, no purge/cron, no store submissions.

### API acceptance checkpoint — 2026-12-24

- KAN-24 remains In Progress. Static code review confirms the intended Web Origin is `https://app.psqh.ir`, private config loading is outside the public directory, and email delivery still requires real mailbox acceptance.
- Owner-reported health/database status and imported schema remain infrastructure evidence only.
- Actual cPanel Document Root and private-path HTTP denial are the next owner-side checks; live HTTP probes were not independently run from this execution environment due DNS resolution limits.
- Acceptance matrix: [API_CPANEL_ACCEPTANCE_CHECKPOINT_2026-12-24.md](../../server/docs/API_CPANEL_ACCEPTANCE_CHECKPOINT_2026-12-24.md).
- No production settings, migrations, real accounts, public Sync, client build flags, store submissions or purge behavior were changed.

---

## 2026-12-24 — Cross-system documentation reconciliation

- Reconciled all nine DaftarKar Confluence project pages with the verified infrastructure checkpoint, live Jira states, canonical GitHub references and permanent safety gates.
- Added dated synchronization comments to Jira KAN-16, KAN-24, KAN-29, KAN-30 and KAN-32 without changing their workflow statuses.
- Added [DOCUMENTATION_SYNC_2026-12-24.md](DOCUMENTATION_SYNC_2026-12-24.md) as the cross-system reconciliation ledger.
- Observed main HEAD before this documentation commit: `2f3d67bcbeba3da3d26499fa35f7be56a623855b`.
- Open acceptance work remains open: KAN-16/KAN-24/KAN-29/KAN-30 In Progress; KAN-32 To Do. No runtime, release, store submission, public Sync, migration or purge behavior was changed.

---

## 2026-12-24 — cPanel API and database schema checkpoint

- Owner-confirmed live health check at `https://api.psqh.ir/api/v1/health`: API status and database status both return `ok`.
- PHP 8.3.38 and `pdo_mysql` are enabled for the web runtime; HTTP database connectivity is confirmed.
- All nine ordered API migrations (001–009) were imported into the dedicated database; the owner confirmed the expected 18 tables.
- This is a hosting/schema milestone only. Registration, email delivery, authentication lifecycle, workspace isolation, multi-device Sync and operational backup/restore acceptance are not yet declared complete.
- No application runtime flag, public client API origin, Android network permission, release or store submission was changed. Public GitHub Releases remain available; store submissions remain paused.
- Do not re-import these migrations; migration 008 is not repeatable.

---

## 2026-12-18 — Unified release and encrypted backup
- Published immutable unified Release all-platforms/v1.1.2 with 16 assets: Android APK/AAB, Windows installer, Linux AppImage/DEB and Web ZIP, plus platform metadata/checksums.
- Merged PR #74: portable encrypted backup container using Argon2id and AES-256-GCM; legacy JSON import preserved. KDF remains provisional pending minimum-device testing.
- PRs #80–#91 completed selective platform workflows, Android artifact-based draft, unified release workflow, and SDK/AAB/checksum fixes.
- Open limitations: Windows Authenticode, future Windows asset naming correction, macOS/iOS, live CSP verification, full device acceptance, and store submission/review.

---

# تاریخچه تغییرات DaftarKar

این سند تاریخچه تجمعی کارهای انجام‌شده در مخزن خصوصی است. هر ردیف باید با PR، commit یا شواهد قابل بررسی همراه باشد. این سند وضعیت لحظه‌ای نیست؛ برای وضعیت جاری به [PROJECT_STATUS.md](PROJECT_STATUS.md) مراجعه کنید.

## تغییرات مهندسی

### PR #7 — ممیزی تفصیلی ماژولار و ابزار AST
- وضعیت: ادغام‌شده.
- PR: [#7](https://github.com/payamsystem/DaftarKar-Private/pull/7).
- head نهایی: `51b2d98c94f24dde289900f9c01570e5e413be18`.
- Merge commit: `85fb3ed490255b52a1b19e140c8672aabb726af0`.
- خروجی: ابزار `scripts/audit-module-architecture.mjs`، فرمان `npm run audit:modules` و گزارش تفصیلی ممیزی ماژولار؛ بدون تغییر runtime محصول، DB schema یا migration.
- AST: ۱۵۸ فایل (۱۴۶ production و ۱۲ test)، ۱۲۲۹ edge داخلی؛ ۱۰۹۱ runtime، ۹۷ type-only، ۴۱ dynamic؛ گراف runtime تولید ۱۰۳۹ edge؛ بدون runtime cycle، parse error یا unresolved local import. هفت import asset/resource از گراف TS کنار گذاشته شدند.
- CI نهایی: تصویر GitHub ارسالی مالک، checkهای Windows و Android را سبز نشان می‌داد؛ PR پس از آن با موفقیت Merge شد.
- پس از Merge، شاخه `development` با Fast-forward امن به Merge commit منتقل شد؛ compare نهایی `main...development` برابر `identical` با ahead=0 و behind=0 بود.
- [مشاهده Merge commit](https://github.com/payamsystem/DaftarKar-Private/commit/85fb3ed490255b52a1b19e140c8672aabb726af0)

### PR #8 — بهینه‌سازی CI با job مشترک
- وضعیت: ادغام‌شده.
- PR: [#8 — Optimize CI with shared verification for Windows and Android](https://github.com/payamsystem/DaftarKar-Private/pull/8).
- head نهایی: `a1fcedb264dc7b03cf92d66d47f642cf70ca077f`.
- Merge commit: `ca6c306bd95282df7a0128a0df6b1ae0e4c722e5`.
- تغییر: workflow مشترک `.github/workflows/daftar.yml`، یک job برای typecheck/AST/lint/unit/browser E2E/web build، دو مسیر platform موازی و Android device job پس از build/artifact.
- Gradle cache فعال شد؛ Rust cache اندروید به‌دلیل ریسک فضای دیسک فعال نشد.
- تمام چهار job در Run `48331939874` موفق شدند؛ Windows installer و packaged-app E2E و Android universal/debug APK، identity/signature و emulator suite حفظ و سبز ماندند.

### 2026-12-12 — متمرکزسازی write وضعیت خواندن اعلان‌ها
- commit: `de90065dba32002e5a08d9e0db39e7485c29ecb8`.
- مسیر مستقیم `getDb().notification_state.bulkPut` از `Overlays.tsx` حذف شد و به `services/notificationState.ts::markNotificationsRead` منتقل شد.
- برای service تست واحد اضافه شد: ثبت چند کلید، deduplicate، به‌روزرسانی timestamp و ورودی خالی.
- خواندن از Store بدون تغییر باقی ماند؛ سیاست Device Local در برابر Backup portability هنوز باز است و عمداً تغییر داده نشد.
- Run #287 / `48957624532` برای همین commit با نتیجه success کامل شد: typecheck، AST import audit، lint، unit tests، Browser E2E دسکتاپ/موبایل، Web build، cPanel rewrite verification و ساخت ZIP واحد cPanel.
- ممیزی Read/Write و گزارش معماری به‌روزرسانی شدند تا M20 به‌عنوان یافته تاریخیِ رفع‌شده ثبت شود؛ مسیر reset داده در Settings به‌عنوان مورد جداگانه failure/recovery باقی ماند.


### 2026-12-12 — افزودن تحلیل‌گر AST برای دسترسی‌های Dexie
- ابزار `scripts/audit-database-access.mjs` با TypeScript Compiler API اضافه شد؛ جدول‌ها را از کلاس `DaftarDB` استخراج می‌کند و فراخوانی‌های read/write، aliasها، transaction scopeها و دسترسی‌های dynamic را inventory می‌کند.
- فرمان `npm run audit:database` به shared CI اضافه شد.
- این مرحله فقط تحلیل ایستا است؛ اولین CI باید تشخیص typeها را تأیید کند و خروجی dynamic/unknownها پیش از نتیجه‌گیری معماری دستی بازبینی شود.


### 2026-12-24 — ثبت نتیجه اولیه بررسی مسیرهای خصوصی API
- Document Root دامنه API در cPanel دقیقاً با مسیر هدف مطابقت داشت.
- پنج مسیر خصوصی در مرورگر بدنه JSON با خطای `not_found` برگرداندند؛ به‌دلیل نامشخص‌بودن status code، این نتیجه مقدماتی است و پذیرش امنیتی قطعی محسوب نمی‌شود.
- وضعیت و گام بعدی در `PROJECT_STATUS.md`، `ROADMAP.md` و ماتریس پذیرش API ثبت شد.


### 2026-12-24 — تأیید گیت مسیرهای خصوصی API
- Document Root دقیق cPanel و پاسخ HTTP 403/404 برای هر پنج مسیر خصوصی توسط مالک تأیید شد؛ گیت عدم دسترسی عمومی PASS ثبت شد.
- پذیرش CORS/CSRF/کوکی نشست و سایر آزمون‌های end-to-end همچنان باز هستند؛ KAN-24 بسته نشد.


### 2026-12-24 — اتصال اختیاری و بررسی سلامت API از رابط برنامه
- در شاخه `feat/opt-in-runtime-api-connection` پیکربندی عمومی زمان اجرا برای API اضافه شد؛ origin تولیدی داخل bundle قرار نمی‌گیرد و فایل config از precache سرویس‌ورکر خارج و بدون cache تنظیم می‌شود.
- بخش «حساب و همگام‌سازی» اکنون پیش از نمایش قابلیت‌های حساب، وضعیت اتصال را با GET سلامت و بدون cookie/token/داده شخصی بررسی می‌کند؛ بررسی فقط با بازکردن همان بخش یا retry دستی انجام می‌شود.
- پرچم مستقل `enableAccountSync=false` حفظ شد؛ این تغییر ثبت‌نام/ورود یا Sync را فعال نمی‌کند. قابلیت‌های محلی و آفلاین بدون تغییر باقی می‌مانند.
- تست واحد برای درخواست credential-free و پاسخ سلامت اضافه شد. این تغییر هنوز merge/deploy نشده و پذیرش CORS و سایر گیت‌های عملیاتی باقی است.


## 2026-12-24 — Unreleased

- Fixed offline startup regression in the optional API connection work: runtime configuration is now fetched as JSON only when the user opens Account and Sync or explicitly retries; it is not loaded by index.html and is not precached by Workbox.
- Added graceful handling for offline, missing and malformed runtime configuration while keeping account registration and Sync disabled.

- Made local backup snapshot timestamps monotonic so the latest-three retention rule remains chronological even when multiple snapshots are created within one millisecond.

### 2026-12-24 — Owner-verified deployed API health check

- The deployed Web client successfully loaded `runtime-config.json` with `apiBaseUrl=https://api.psqh.ir` and `enableAccountSync=false`.
- The manual Settings → Account and Sync check reached the API health endpoint and displayed that the service was available and the basic connection was established.
- No cookies, tokens or personal data were sent. Account registration, login and Sync remain disabled; this is not full API or Sync acceptance.


## 2026-12-25 — Production CORS preflight acceptance

- Recorded owner-verified HTTP 204 preflight for the exact application origin and HTTP 403 rejection for a foreign origin, with expected CORS headers and no allow-origin reflection.
- No application code, deployment, runtime configuration, account, Sync setting, or database migration changed. Browser CSRF/cookie and authenticated-session acceptance remain pending.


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


## تکمیل یکپارچه مدیریت حساب — 2026-12-25

- رابط موجود ثبت‌نام، تأیید ایمیل، ورود، بازیابی/بازنشانی گذرواژه، خروج از حساب و مشاهده/لغو دستگاه‌ها حفظ شد؛ بازنویسی مسیرهای احراز هویت انجام نشد.
- قابلیت دریافت خروجی JSON حساب به رابط تنظیمات افزوده شد و از endpoint احراز‌شده `GET /api/v1/account/export` استفاده می‌کند.
- رابط ثبت درخواست حذف حساب افزوده شد؛ گذرواژه فعلی درخواست می‌شود و تأیید نهایی همچنان به ایمیل و سیاست موجود سرور وابسته است. حذف فیزیکی/پاک‌سازی خودکار فعال نشده است.
- درخواست حذف در وب از CSRF token و credentialed cookie استفاده می‌کند؛ آزمون کلاینت برای export و CSRF-protected deletion request افزوده شد.
- این تغییرات فقط در شاخه `feat/complete-account-management` هستند؛ هنوز merge، deploy یا پذیرش production محسوب نمی‌شوند. ارسال ایمیل واقعی، تأیید حساب، نشست معتبر، آزمون end-to-end و تأیید سیاست حذف همچنان شرط پذیرش‌اند.
- حساب اختیاری و حالت local-first حفظ شده‌اند. `enableAccountSync=false` و `VITE_ENABLE_SYNC_ACCOUNT_UI=false` بدون تغییر باقی می‌مانند؛ هیچ Sync عمومی، migration، purge/cron یا انتشار فروشگاهی فعال نشده است.

 
## 2026-12-25
- Added authenticated account password change with global session revocation.
- Added current-user-only security event history (latest 50 events) and settings UI.
- Added client, API contract and integration test coverage.
- Staging email-delivery and full account acceptance remain pending; no production deployment or Sync activation.


## 2026-12-25 — Account security and profile lifecycle
- PR #207 merged: authenticated password change, global session/access-token revocation, current-user-only security event history and settings UI. Shared Validation, Sync API Integration, API cPanel Package and Web cPanel Package passed.
- Added profile editing and verified email change on branch `feat/account-profile-email-management`: additive migration 010, authenticated profile endpoints, pending email confirmation, single-use token verification, session revocation and export inclusion.
- Added client and MariaDB integration coverage for the new profile/email lifecycle.
- Not yet merged/deployed at this checkpoint. SMTP delivery and full lifecycle require isolated staging. No production migration/deployment or Sync activation.


## 2026-12-25 — تکمیل پروفایل و مالکیت ایمیل حساب (PR #208)

- ادغام PR #208 در `main` با commit `c46291464c7783e0e5a8c1b13ff230ea178420d9`.
- افزودن فیلد نام نمایشی و نشانی ایمیل در انتظار تأیید با Migration 010؛ migration فقط به مخزن اضافه شده و در Production اجرا نشده است.
- افزودن API و UI برای مشاهده/ویرایش پروفایل و تغییر ایمیل با تأیید گذرواژه فعلی و کد یک‌بارمصرف به نشانی جدید.
- پس از تأیید ایمیل جدید، نشانی اصلی ارتقا می‌یابد و تمام نشست‌ها/access tokenهای قبلی باطل می‌شوند؛ export حساب نیز پروفایل را در بر می‌گیرد.
- CI روی PR head نهایی: چهار workflow شامل Shared Validation، Sync API Integration، API package و Web package موفق شدند.
- ارسال واقعی ایمیل، staging مستقل، Migration 010 و پذیرش کامل چرخه حساب همچنان انجام‌نشده‌اند. بدون deploy، production DB mutation یا Sync activation.


## 2026-12-25 — Production rollout preparation
- Added a production-specific account rollout runbook with explicit backup, schema, migration, deployment, acceptance, and rollback gates.
- Confirmed successful API/Web package, Shared Validation, and Sync API Integration workflows for the account-module merge commit; the Web artifact upload also succeeded.
- No production host/database changes or real-account tests were performed. Sync remains disabled.

## 2026-12-25 — Owner-requested Web account and Notes Sync activation

- PR #215 configures the Web runtime for `https://api.psqh.ir` and sets `enableAccountSync=true`, exposing the existing account registration/login and Notes Sync UI.
- Added a unit test for the explicit runtime enable gate while retaining the negative/disabled test.
- The runtime API origin remains out of the compiled bundle; config is fetched only in the Account and Sync section. Offline/local use remains independent.
- Actual Notes transfer still requires authenticated user consent and a selected Workspace. Native clients remain disabled.
- SMTP credentials remain private and are not included. Real verification/recovery email delivery is not yet proven; no production deployment or real-account acceptance is claimed by this source change.

## Unified package handoff — 2026-12-25

- Unified archive: `DaftarKar-ONE-PACK-Production-Account-Sync-Enabled-2026-12-25.zip`.
- SHA-256: `6f367d5685a9aef92fc9970dfb679dfe8e7d23c7cb3bc2cfe163c9f03701f2b0`; 158 files; ZIP integrity and every internal SHA-256 entry verified.
- The package reuses the already CI-built PR #214 Web/API artifacts (Web artifact `17868314256`, API artifact `17869234127`) and changes only the public runtime config plus package manifest/README/checksum files. Compiled Web assets and API source are unchanged from those CI artifacts; runtime config is now `apiBaseUrl=https://api.psqh.ir`, `enableAccountSync=true`.
- Private host configuration and SMTP credentials remain excluded; the existing host private config must be preserved. No migrations are to be executed; Migration 010 is already applied.
- PR #215 merged as `05b8e2da3b42a577c5ab47bf530c673b443d4364`. No new Actions run/artifact was returned for PR #215, so this package is a controlled repackaging of prior CI artifacts, not a new CI build. Do not claim a fresh full test suite for PR #215.
- Host deployment and real mailbox/account lifecycle are not claimed. SMTP must be configured privately and real delivery verified in an owner-controlled inbox.

## 2026-12-27 — اصلاح وضعیت پذیرش Full-App Sync

- مستندات قدیمی PR #205 با وضعیت فعلی `main` تطبیق داده شد: کد Full-App Sync با ۲۱ موجودیت، Snapshot restore، conflict handling و per-device acknowledgement در مخزن موجود است؛ توصیف «Notes-only» دیگر وضعیت فعلی سورس نیست.
- این تحویل کد به‌معنای پذیرش Production نیست. Sync تولیدی خاموش است؛ Migration 011 فقط در سورس وجود دارد و روی Production اجرا نشده است.
- ورود آزمایشی قبلی با `401 invalid_credentials` موفق محسوب نمی‌شود و علت دقیق از پاسخ قابل استنتاج نیست. تحویل واقعی ایمیل، پذیرش فیزیکی دو دستگاه و ذخیره‌سازی امن Native همچنان باز است.
- مرجع جزئیات و گیت‌ها: `SYNC_PHASE_ACCEPTANCE_RECONCILIATION_2026-12-27.md`.




## 2026-12-27 — Commercial release and branch retirement controls

- Preserved the commercial release-train runbook and corrected the public downloads page to reflect actual Web/Windows/Linux/Android assets in `all-platforms/v1.1.2`; macOS/iOS do not yet have public installable packages.
- Added an exact-allowlist, manual-only workflow for retiring five reviewed `release/*` refs. It preflights same-repository open PRs and branch protection; the existing non-release cleanup workflow remains unchanged.
- No release/retirement workflow was dispatched. Store submissions remain paused; GitHub public downloads remain allowed.



## 2026-12-27 — Final branch reconciliation

- Merged PR #234 (macOS build + Snapshot Cleanup), PR #236 (Sync acceptance docs), and PR #237 (commercial runbook/downloads + controlled Release branch retirement workflow).
- Closed PR #205, #233 and duplicate #235 as superseded. PR #223 remains open for native acceptance fixes.
- No branch refs have yet been deleted. Both non-release and Release retirement workflows remain manual and require exact branch names and explicit confirmation.

## 2026-12-27 — Native Account login mainline reconciliation

- Selectively ported native Account client initialization from divergent PR #223 onto a clean branch based on current main; preserved mainline consent props and separate Workspace Sync gate.
- Added exact Tauri CORS origins without cookie credentials, official API CSP allowance, Android INTERNET permission for explicit HTTPS account actions, and matching contract/HTTP acceptance assertions.
- Updated Persian in-app and public privacy disclosures to distinguish account authentication from disabled Workspace data Sync.
- No tests/CI/build, physical-device acceptance, Production configuration/database/migration/deployment, Sync activation or release was performed.

- Opened replacement Draft PR #238 from a clean mainline branch (0 behind; mergeable metadata true). No test or CI result is implied.
