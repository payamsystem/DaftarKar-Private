## دامنه قطعی پلتفرم‌ها — 2026-12-30

ترتیب اولویت توسعه و پذیرش:
1. Web/PWA
2. Android
3. Windows
4. Linux

macOS و iOS از نقشه راه، ساخت، تست، انتشار و پشتیبانی حذف شده‌اند. حذف کد باید شامل native secure store، تشخیص پلتفرم، قرارداد platform در API، تنظیمات Tauri، workflowها، تست‌ها و مستندات فعال باشد. قابلیت‌های مشترک چهار پلتفرم باقی‌مانده حفظ شوند.

این تصمیم انتشار تاریخی `all-platforms/v1.1.2` را تغییر نمی‌دهد و Production Workspace Sync را فعال نمی‌کند.

---

## Full-App Sync two-device acknowledgement tests — 2026-12-26

- PR #222 merged into `main` as `af9210aadf4ef3dbe411476e42a0075900d7c3b1`.
- Added MariaDB integration evidence for two separately authenticated devices: independent acknowledgement watermarks, minimum safe floor, idempotent retry, regression rejection and ahead-of-server rejection.
- Sync API Integration run #193 completed successfully. Its log explicitly reports `PASS: per-device acknowledgement monotonicity and two-device safe floor`, along with password recovery/session revocation, Snapshot lifecycle and disposable HTTP API checks.
- Shared Validation run #1038 has passed TypeScript, ESLint, Unit/Integration tests and all static architecture/database/service/UI audits; browser E2E and Web/PWA CSP/build stages were still running at last inspection.
- This is synthetic server acceptance, not physical two-device acceptance. Native Account/Sync UI remains unavailable in Tauri until API-origin/CORS/CSP integration is implemented and security-reviewed. Production Sync remains disabled; Migration 011 remains unapplied to Production.

---

## Full-App Sync acceptance update — 2026-12-26

- PR #219 is merged into `main` (merge commit `2330b478bd33c1b9e8956b5993f8e5f70cbd0d5d`); it is an implementation delivery, not production acceptance.
- Added MariaDB integration assertions for two independently authenticated devices: each acknowledgement advances independently, the safe floor remains at the minimum device watermark, same-sequence retries are idempotent, regressions are rejected, and acknowledgements ahead of the server high-water mark are rejected.
- Registration, email verification, login, refresh rotation, logout/revocation, password recovery/reset, and session revocation have server integration coverage. Actual SMTP delivery still requires owner inbox acceptance.
- Shared Validation run #1035 currently reports TypeScript, ESLint, Unit/Integration tests and static audits successful; Browser E2E and downstream CSP/build stages were still running at the last inspection. Do not treat the whole run as green until it completes.
- Physical two-device operation, six-platform credential-store/network behavior, Migration 011 deployment approval, backup/schema gate, SMTP delivery, final security sign-off and production activation remain owner-operated gates. `enableAccountSync=false` remains the runtime default; no Production migration, deployment or Sync activation is authorized by this change.

---

## Authoritative Full-App Sync delivery status — 2026-12-26

This status supersedes older PR-state and validation statements below. PR #219 is **MERGED** into `main` by squash commit `2330b478bd33c1b9e8956b5993f8e5f70cbd0d5d`.

- Delivered source: canonical 21-entity registry, Workspace ownership, domain Outbox wiring, generic Push/Pull, all-entity Snapshot staging/restore, conflict handling, local tombstones, strict legacy `contact` to `customer` projection, and authenticated per-device acknowledgement.
- Migration `server/migrations/011_sync_device_acknowledgements.sql` is merged as source only. It has **not** been applied to Production.
- Production Sync remains disabled. No Production database, host configuration, deployment, account, or user data was changed.
- Automated tests and CI have **not** run. The available connected GitHub actions operations in this execution do not expose workflow dispatch or direct test execution, and no local repository runner is available. The merge itself is confirmed; validation is not.
- Still required before Production: run automated test suite and CI, resolve failures, verify backup and actual target schema, obtain owner approval for Migration 011 in an approved environment, then complete two-device and six-platform acceptance (Web/PWA, Windows, Linux, macOS, Android, iOS), including credential-store and network-permission behavior.
- Owner acceptance runbook: `server/docs/FULL_APP_SYNC_OWNER_ACCEPTANCE_RUNBOOK_2026-12-26.md`.
- Merge is not deployment approval and does not authorize enabling Sync.

---

## Full-App Sync delivery checkpoint — 2026-12-26

- PR [#219](https://github.com/payamsystem/DaftarKar-Private/pull/219) contains the canonical 21-entity registry, Workspace ownership and Outbox wiring, generic Push/Pull, atomic all-entity Snapshot restore, conflict handling, local tombstone lifecycle, and strict legacy contact-to-customer projection.
- Server per-device applied-cursor acknowledgement is implemented in source with migration `011_sync_device_acknowledgements.sql`, authenticated endpoint `POST /api/v1/sync/acknowledge`, monotonic per-device watermarks, and a conservative minimum acknowledgement floor.
- Pull pages are acknowledged only after local transaction commit; Snapshot high-water marks are acknowledged only after atomic local application. A failed acknowledgement is repaired from the persisted cursor on the next Sync pass.
- No tombstone/change-log compaction, purge, TTL, cron, or acknowledgement-row cleanup exists. Migration 011 is source-only and has not been applied to Production.
- The seven implementation workstreams are tracked in the PR and architecture contract. Source implementation is advanced, but physical multi-device/cross-platform acceptance is not evidenced.
- No tests or CI were run per owner instruction. Production Sync remains disabled; no deployment or live database change is claimed.

---


## 2026-12-26 — Full Sync audit and production safety gate

- Audited the current default-branch implementation at `a0f055ac91c717661efc3f7497f493c2cb32547c`.
- Confirmed the production runtime file in Git was set to `enableAccountSync: true`, contradicting the rollout safety rules in this document and the account rollout runbook, which require Sync to remain disabled pending security, client-readiness, and owner acceptance.
- This branch restores the source runtime default to `enableAccountSync: false`. It does not activate or claim completion of Sync.
- Current implementation is not full-app Sync: the client adapter is Notes-only; the server currently accepts `note`, `task`, and `contact`; Notes bootstrap excludes records with local references; cross-entity relationships, financial records, app settings, complete deletion/tombstone propagation, and multi-device acceptance remain incomplete.
- Local-first operation remains the default. No user data is uploaded by this safety correction. No production config, API, database, migration, account, deployment, or release is changed.
- Next implementation scope: versioned entity adapters and dependency-aware bootstrap for every approved domain table; relationship-safe ordering; tombstone/delete propagation; conflict handling; snapshot/export/restore coverage; cross-platform credential storage; automated multi-entity integration tests; then owner-operated acceptance on two physical devices.
- Do not execute migrations 001–010 again. In particular, Migration 008 is non-idempotent and Migration 010 is already applied in Production.
- Public Sync must remain disabled until all security and operational acceptance gates are evidenced.
  
---

## 2026-12-25 — Apache SPA deep-link fallback hardening

- Reproduced owner-reported behavior: `/index.html` loads, while a hard reload of the React Router route `/dashboard` returns HTTP 404. This is owner-observed evidence; the production host was not independently probed from this environment.
- Hardened the Web root `.htaccess` with Apache `FallbackResource /index.html` as a core fallback when `mod_rewrite` is unavailable, while retaining the existing rewrite rules and static-file pass-through.
- This change does not enable account registration, authentication, or Sync, and does not change `runtime-config.json`. Account Sync remains disabled by production deployment instructions.
- Deployment acceptance remains pending: confirm the updated `.htaccess` is present beside `index.html`, then hard-reload `/dashboard`; verify static assets and the separate `api.psqh.ir` host still behave normally.
- If the host returns HTTP 500 after deployment, its Apache `AllowOverride` policy may prohibit `FallbackResource`; hosting configuration must then permit the directive or use the existing `mod_rewrite` route fallback. No cPanel change or live deployment is claimed here.
- Runbook: [CPANEL_SPA_ROUTING_ACCEPTANCE_2026-12-25.md](CPANEL_SPA_ROUTING_ACCEPTANCE_2026-12-25.md).

---

## 2026-12-25 — Unified one-archive production package

- Assembled one cPanel Home Directory deployment archive containing the CI-built Web payload and API payload from source commit `c46291464c7783e0e5a8c1b13ff230ea178420d9`.
- Archive: `DaftarKar-ONE-PACK-Production-2026-12-25.zip`; SHA-256: `0bfccc1d6741a52ee132d55b203e58212232c1b782aab7c6f779dd651c1d815a`; 158 entries; ZIP integrity verified.
- One extraction at `/home/payamsystem/` maps Web files into `app.psqh.ir/` and API files into `daftarkar-api/server/`; existing private config at `daftarkar-api/private-config/bootstrap.php` is excluded and must be preserved.
- Web runtime config is normalized to `https://api.psqh.ir`; account Sync remains disabled.
- All migrations are source-only in the API payload; do not execute any migration. Migration 010 was already applied and verified once in Production.
- This is a package-build/verification checkpoint, not a claim that cPanel extraction or post-deployment account/email acceptance has occurred. SMTP inbox delivery and real-account lifecycle remain owner-operated acceptance checks. No Sync activation, purge/cron, or store submission.

---

## Production account rollout checkpoint — 2026-12-25

## Confirmed owner-side production state

- A full production database backup/export was created and saved before the schema change.
- Migration 010 was applied exactly once through the hosting database console.
- The owner verified `users.display_name VARCHAR(160) NULL`, `users.pending_email VARCHAR(254) NULL`, and unique index `uq_users_pending_email` on `pending_email`.
- **Migration 010 must not be executed again.** The expected objects are present.
- The API cPanel package associated with account-module merge `c46291464c7783e0e5a8c1b13ff230ea178420d9` was uploaded/extracted according to the owner. The owner reports `GET https://api.psqh.ir/api/v1/health` returns `status=ok` and `database=ok`.
- Health/database connectivity does not independently prove every account route is deployed or accepted.
- The Web account-module artifact from the same merge is available in GitHub Actions. Its deployment to `/home/payamsystem/app.psqh.ir` is **not confirmed**.
- Preserve production `runtime-config.json` after Web deployment:
  ```json
  {
    "apiBaseUrl": "https://api.psqh.ir",
    "enableAccountSync": false
  }
  ```
- The earlier registration/mail attempt did not deliver a verification message; login returned `invalid_credentials`. The owner chose to defer manual email/account acceptance and will create real accounts directly in the application later. Do not invent manual identities or request passwords, cookies, tokens, or verification codes.

## Next execution package

1. Deploy the Web account-module artifact from the successful workflow for merge commit `c46291464c7783e0e5a8c1b13ff230ea178420d9`, preserving the existing runtime configuration and offline-first startup.
2. Verify account UI/API compatibility against the deployed API package.
3. Validate real mailbox delivery and owner-operated registration, verification, login/logout, password recovery/change, profile/email change, devices, export and deletion-request lifecycle when the owner creates real accounts.
4. Verify account and Workspace isolation and local/offline usage without login.
5. Keep public Sync disabled until its separate security and operational acceptance is explicitly approved.

## Hard safety gates

- Do not rerun migrations 001–009 or 010.
- Keep `enableAccountSync=false` and `VITE_ENABLE_SYNC_ACCOUNT_UI=false`.
- Do not introduce production API networking into native/public client builds or add Android INTERNET permission.
- No purge/cron, retention pruning, mass account changes, store submissions, or public Sync activation.
- No secrets or personal account data in GitHub, Jira, Confluence, chat or screenshots.

## Evidence boundary

This checkpoint records owner-reported backup, schema verification, API package extraction and health response. It does not claim independent cPanel access, successful deployment of every account route, Web account-module deployment, SMTP delivery, real-account acceptance, or Sync acceptance.


---

### API acceptance checkpoint — 2026-12-24

- KAN-24 remains In Progress. Static code review confirms the intended Web Origin is `https://app.psqh.ir`, private config loading is outside the public directory, and email delivery still requires real mailbox acceptance.
- Owner-reported health/database status and imported schema remain infrastructure evidence only.
- Actual cPanel Document Root and private-path HTTP denial are the next owner-side checks; live HTTP probes were not independently run from this execution environment due DNS resolution limits.
- Acceptance matrix: [API_CPANEL_ACCEPTANCE_CHECKPOINT_2026-12-24.md](../../server/docs/API_CPANEL_ACCEPTANCE_CHECKPOINT_2026-12-24.md).
- No production settings, migrations, real accounts, public Sync, client build flags, store submissions or purge behavior were changed.

---

## همگام‌سازی مستندات بین‌سامانه‌ای — 2026-12-24

- مرجع نسخه‌دار این checkpoint: commit `77dff6619d05045599c24144fbc46cc6313f78c4` در `main`.
- گزارش تطبیق: [DOCUMENTATION_SYNC_2026-12-24.md](DOCUMENTATION_SYNC_2026-12-24.md).
- هر ۹ صفحه پروژه در Confluence به checkpoint جاری پیوند داده شدند؛ وضعیت‌های Jira برای KAN-16، KAN-24، KAN-29، KAN-30 و KAN-32 نیز با comment ثبت شد.
- وضعیت‌ها عمداً تغییر نکردند: KAN-16/KAN-24/KAN-29/KAN-30 برابر In Progress و KAN-32 برابر To Do باقی مانده‌اند.
- این ثبت، کارهای پذیرش باز را Done نمی‌کند و هیچ رفتار اجرایی یا مجوز انتشار/Sync را تغییر نمی‌دهد.

---

## checkpoint اجرایی 2026-12-24 — راه‌اندازی API و نصب Schema روی cPanel

- طبق تأیید مالک، API روی `https://api.psqh.ir` پاسخ می‌دهد و `GET /api/v1/health` مقدارهای `status: ok` و `database: ok` را برمی‌گرداند.
- PHP وب‌سایت با نسخه 8.3.38 و `pdo_mysql` فعال گزارش شده است؛ اتصال واقعی درخواست HTTP به دیتابیس تأیید شده است.
- هر ۹ Migration شماره‌گذاری‌شده `001` تا `009` در دیتابیس اختصاصی وارد شده‌اند؛ مالک وجود ۱۸ جدول مورد انتظار را تأیید کرده است.
- این checkpoint فقط راه‌اندازی پایه API و Schema را ثابت می‌کند؛ ثبت‌نام/تأیید ایمیل/ورود، چرخش و ابطال نشست، جداسازی Workspace، Sync چنددستگاهی، ایمیل خروجی و بازیابی Backup هنوز پذیرش عملیاتی نشده‌اند.
- Migrationها را دوباره اجرا نکنید؛ Migration شماره 008 شامل تغییر غیرقابل‌تکرار schema است. پیش از هر تغییر بعدی، backup و وضعیت Schema ثبت شود.

### مسیر اجرایی بعدی

1. **KAN-24 — پذیرش هاست API:** بررسی HTTPS و Document Root، پیکربندی امن و تطبیق Origin دقیق Web با `https://app.psqh.ir`، CORS/CSRF/cookie، و ارسال واقعی ایمیل؛ هیچ secret در چت یا مخزن ثبت نشود.
2. **KAN-24 — پذیرش هویت:** آزمون ساخت حساب ساختگی، تأیید ایمیل، ورود، refresh rotation/replay protection، خروج و لغو یک دستگاه؛ سپس جداسازی Workspace و کنترل مجوزها.
3. **محیط آزمون Sync:** پیش از آزمون چنددستگاهی، محیط staging با hostname، دیتابیس و secret مستقل لازم است؛ دیتابیس فعلی را محیط آزمایشی تلقی نکنید.
4. **پایلوت Notes Sync:** فقط پس از تکمیل پذیرش API و سیاست‌های Privacy/Retention/Backup، با داده ساختگی و دو دستگاه؛ سپس بررسی conflict، cursor، snapshot و قطع/وصل شبکه.
5. **KAN-16 همچنان در اولویت معماری محصول:** پذیرش عملیاتی Backup/Restore و Native Credential Store روی OS واقعی باقی است. پس از بسته‌شدن معیارهای KAN-16، گام KAN-32 یعنی Static Module Registry طبق تصمیم معماری آغاز شود.

### گیت حاکمیت مخزن — بازبینی 2026-12-24

- تعداد شاخه‌های GitHub برابر ۱۵۰ است؛ در حالی‌که تصمیم D-010 فقط `main` را شاخه دائمی می‌داند.
- هیچ PR بازی وجود ندارد؛ آخرین PR ادغام‌شده #203 است.
- Branch Protection روی `main` غیرفعال است و Required Checks ثبت نشده‌اند؛ KAN-30 باید این شکاف را ببندد.
- پاک‌سازی شاخه‌ها فقط پس از تطبیق با PRها، commitهای ادغام‌شده و releaseها انجام شود؛ حذف گروهی خودکار انجام نشود.

### گیت‌های ثابت پروژه

- برنامه باید بدون حساب و اینترنت، Local-first/Offline-first باقی بماند.
- `VITE_ENABLE_SYNC_ACCOUNT_UI=false` باقی بماند؛ API موجود به‌تنهایی مجوز فعال‌سازی Sync عمومی نیست.
- هیچ API origin تولیدی یا Android INTERNET permission به build عمومی اضافه نشود مگر با تأیید صریح مالک.
- ارسال به فروشگاه‌ها متوقف است؛ دانلودهای عمومی GitHub Releases باید برقرار و دست‌نخورده بمانند.
- هیچ سیاست حذف نهایی، retention، backup expiry یا purge cron بدون تصمیم صریح مالک اجرا نشود.

---

## checkpoint ممیزی مرز Native Credential Store — 2026-12-21

- ممیزی ایستا و منبع‌محور مخزن اعتبارنامه بومی انجام شد؛ سه Tauri command ثابت، شناسه‌های ثابت، backendهای پنج سیستم‌عامل، fail-closed، عدم fallback و رفتار چرخه عمر در گزارش [KAN16_NATIVE_CREDENTIAL_STATIC_AUDIT_2026-12-21.md](KAN16_NATIVE_CREDENTIAL_STATIC_AUDIT_2026-12-21.md) ثبت شدند.
- در سورس، نقص runtime تازه‌ای برای اصلاح حدسی اثبات نشد. شواهد Mock/compile/Gradle audit همچنان جای پذیرش واقعی OS store روی دستگاه/پروفایل نصب‌شده را نمی‌گیرد.
- پیشنهاد پذیرش به دو گروه جدا تقسیم شد: آزمون آفلاین خود OS store (بدون API/فعال‌سازی Sync) و چرخه عمر نشست/rotation/revoke که staging واقعی می‌خواهد و فعلاً blocked است. برنامه فعلی ابزار تشخیصی آفلاین مستقل ندارد؛ هیچ command موقت یا JS تزریقی استفاده نشود.
- Sync UI/network خاموش می‌ماند؛ هیچ مجوز اینترنت، API origin، Release، deploy یا store submission اضافه نمی‌شود.

---

- Runbook اجرایی Backup/Restore آفلاین در [BACKUP_OFFLINE_OPERATIONAL_ACCEPTANCE_RUNBOOK_2026-12-21.md](BACKUP_OFFLINE_OPERATIONAL_ACCEPTANCE_RUNBOOK_2026-12-21.md) اضافه شد؛ سناریوهای encrypted export، wrong-passphrase/tamper، Replace/Merge و D-022، Snapshot restore، قطع واقعی حین Restore و legacy fixture را با معیار Pass/Fail/Not Run تعریف می‌کند.
- این سند فقط پروتکل است؛ هیچ سناریوی دستی یا crash-recovery اجرا نشده و هیچ Pass عملیاتی ادعا نمی‌شود. اجرا فقط روی داده ساختگی و نصب آزمایشی مجاز است.
- Runbook Sync چنددستگاهی همچنان جداست و تا فراهم‌شدن API staging مجاز blocked می‌ماند؛ Sync شبکه‌ای خاموش است.

---

- بررسی repository-wide برای `getEntityReminderOffset` و `reorderCategories` انجام شد؛ جست‌وجوی دقیق فقط declarationها و ارجاع‌های audit/status را یافت و هیچ code consumer یا string-based lookup در مخزن نشان نداد.
- هر دو تابع بدون تغییر نگه داشته شدند؛ نبود مصرف‌کننده داخل مخزن، اثبات نبود مصرف‌کننده خارجی/reflection نیست و مجوز حذف API محسوب نمی‌شود.
- گزارش شواهد: [KAN16_SERVICE_CANDIDATE_DISPOSITION_2026-12-21.md](KAN16_SERVICE_CANDIDATE_DISPOSITION_2026-12-21.md).
- گیت بررسی repository-level این دو candidate بسته شد؛ KAN-16 همچنان به پذیرش دستی backup/restore/replay/crash-recovery و Sync staging واقعی با API مجاز نیاز دارد. Sync شبکه‌ای خاموش می‌ماند.

---

## checkpoint پس از ممیزی مصرف‌کننده‌های UI و جداول داخلی — 2026-12-21

- PR #186 با commit نهایی bfefb92962c04dfe282da137bdc958938a1e5e89 ادغام شد؛ Shared Validation، Dependency Security Audit و SBOM همگی موفق شدند.
- Artifact ممیزی UI: ۱۸۴ فایل، ۳۱ جدول، ۳۲۰ read callsite، ۲۵ جدول دارای read، ۶ جدول بدون Zustand read، ۲ dynamic access، یک whole-store subscription و صفر parse error.
- شش جدول بدون Zustand read با direct Dexie/زیرساخت تطبیق شدند: snapshots (Backup recovery)، sync_state و sync_conflicts (Notes Sync و AccountSync UI)، sync_outbox (command/Notes Sync)، snapshot_staging (Snapshot resync) و sync_tombstones (فعلاً بدون read/write عملیاتی؛ schema-reserved).
- دو dynamic access در useAlive(table) و useById(table) به‌واسطه DataTableName محدود به جداول Store هستند؛ consumer پنهان برای جداول داخلی از این دو مورد نتیجه نمی‌شود.
- اسناد MODULE_UI_CONSUMER_INVENTORY.md و MODULE_READ_WRITE_MATRIX.md با این تطبیق به‌روز شدند. این نتیجه dead-table بودن هیچ‌یک از شش جدول را ادعا نمی‌کند.
- **وضعیت گام بزرگ KAN-16:** ماتریس یکپارچه ۳۱ جدول و ممیزی FK/category/channel تکمیل شده‌اند؛ سیاست field-level برای `app_settings` با تصمیم D-022 تصویب و در PR #192 پیاده‌سازی شده است. گیت‌های باقی‌مانده، پذیرش Sync staging واقعی (فعلاً مسدود به‌علت نبود API)، تصمیم/شواهد نهایی Service candidateها و پذیرش عملیاتی دستی هستند. KAN-16 تا تکمیل این موارد In Progress می‌ماند.
- Sync شبکه‌ای همچنان خاموش؛ هیچ API آزمایشی در دسترس نیست. انتشار فروشگاهی متوقف، دانلود عمومی GitHub Releases برقرار؛ بدون Release، deploy، migration یا تغییر runtime در این checkpoint.

---

## checkpoint ممیزی UI read consumer — 2026-12-21

- PR #185 ادغام شده است: commit `731c009aaee0b6d0a991b51f549a65f9bb817f66`؛ ممیزی FormHost در CI روی ۱۸۴ فایل، ۲۴ FormType/Registry entry و ۴۶ Service call موفق شد.
- گام بعدی، ابزار AST برای selectorهای Zustand و مسیرهای `useData.getState()`، `getData()`، `useAlive()`، `useById()` و `useSettings()` است؛ این ممیزی فقط مصرف‌های استاتیک قابل‌حل را ثبت می‌کند و موارد dynamic را جدا نگه می‌دارد.
- نتیجه ابزار در Artifact هفت‌روزه CI ثبت می‌شود؛ گزارش برای هر یک از ۳۱ جدول callsite و فایل‌های مصرف‌کننده را نشان می‌دهد.
- این گزارش به‌تنهایی اثبات تمام runtime reads نیست؛ دسترسی مستقیم Dexie در audit موجود Database Access و dynamic references نیازمند triage جداگانه‌اند.
- KAN-16 همچنان In Progress است؛ هیچ تغییر runtime/schema/migration، Release، deploy، Sync activation یا store submission در این گام انجام نمی‌شود.

---

## checkpoint جاری KAN-16 — پس از ادغام PR #183 (2026-12-21)

- PRهای #168 تا #183 ادغام شده‌اند؛ آخرین commit این زنجیره `4e9ac0cf3726d2e3776d32d82479317e91c4268f` است. Shared Validation run `50676495428` برای PR #183 کامل سبز شد.
- آزمون CRM اکنون failure را روی deleting والد، یعنی آخرین write در purge، تزریق می‌کند؛ در نتیجه rollback detach تمام FKها و حذف تاریخچه orphan-only را می‌آزماید.
- triage ۱۸ outside write تکمیل شده است؛ ۱۰ مورد غیر Sync نقص چندجدولی نشان ندادند و ۸ مورد Notes Sync/Snapshot staging بدون API آزمایشی تغییر نمی‌کنند.
- MA-01، MA-02 در مسیرهای پرداخت بازبینی‌شده، MA-03، F2-08 و F2-09 Fixed هستند؛ این موارد در backlog باز نیستند.
- **کارهای باز:** تکمیل تطبیق ۳۱ جدول با تمام read consumerها، writerها و فرم/registry؛ بررسی dynamic/runtime و بیرون `src` برای دو Service candidate؛ تکمیل ماتریس روابط FK غیر Trash (از جمله category/channel) و per-table Backup/Reset/Trash/Sync؛ بررسی مرزهای `app_settings` و پذیرش staging محلی بدون فعال‌سازی شبکه.
- KAN-16 همچنان In Progress است؛ KAN-32 تا تکمیل معیارهای خروج شروع نمی‌شود.
- گیت‌ها: Sync شبکه‌ای خاموش (`VITE_ENABLE_SYNC_ACCOUNT_UI=false`)، انتشار فروشگاهی متوقف، دانلود عمومی GitHub Releases فعال و دست‌نخورده؛ بدون Release/deploy/migration برای این ممیزی.

---

## checkpoint تکمیلی KAN-16 — triage خارج از transaction (2026-12-20)

- ۱۸ write خارج از root دستی triage شدند؛ ۱۰ مورد غیر Sync به‌عنوان write تک‌جدولی یا seed نمایشی با semantics مشخص طبقه‌بندی شدند و نقص چندجدولی اثبات نشد.
- ۸ مورد مرتبط با Sync (۵ Notes state/outbox و ۳ Snapshot staging) بدون تغییر باقی ماندند تا API staging واقعی در دسترس باشد. Sync شبکه‌ای خاموش می‌ماند.
- لغو obligation/plan از طریق `reminderLinkGuard` بر نمایش Reminder اثر می‌گذارد؛ نیاز به write چندجدولی جداگانه دیده نشد.
- گزارش و شواهد در [TRANSACTION_CONTEXT_AUDIT_2026-12-20.md](TRANSACTION_CONTEXT_AUDIT_2026-12-20.md) ثبت شده‌اند.

**اولویت بعدی KAN-16:** تکمیل ماتریس FK/reference و rollback برای تمام عملیات‌های پرریسک purge/restore؛ سپس تطبیق نهایی ۳۱ جدول با UI consumerها و Service callsiteها و بررسی MA-01..MA-03/F2-08. KAN-16 هنوز In Progress است.

---

## checkpoint جاری — KAN-16 database ownership & transaction audit (2026-12-20)

**اولویت فعال: تکمیل KAN-16؛ KAN-32 تا بسته‌شدن معیارهای ممیزی شروع نمی‌شود.**

### تکمیل‌شده
- PRهای #168 تا #175: سیاست Backup/Reset، rollback و purge چندجدولی، پوشش Trash، Service Call Graph و Database Ownership inventory.
- PR #176: تحلیل بین‌رویه‌ای transaction context؛ ۲۴۳ write site روی ۱۸۰ فایل و ۳۵۷۰ تابع، بدون parse error؛ تمام ۷۵ unknown در تست‌ها هستند.
- PR #177: ثبت گزارش و triage callsiteهای mixed helpers. هیچ نقص transaction boundary در callsiteهای production بررسی‌شده اثبات نشد.
- Jira KAN-16 به‌روزرسانی شده و همچنان In Progress است.

### کارهای اصلی باقی‌مانده به ترتیب
1. تکمیل triage دستی ۱۸ outside write و ثبت invariant، owner، دلیل مستقل بودن و نیاز/عدم نیاز به transaction.
2. تکمیل ماتریس FK/reference و rollback برای تمام عملیات‌های پرریسک purge/restore؛ هر رابطه باید با رفتار detach/delete و تست شکست میانی تطبیق داده شود.
3. تطبیق هر ۳۱ جدول با read consumerهای UI، writerها، Service exports/callsites، transaction scope، Backup، Reset و Sync؛ موارد dynamic باید جداگانه توضیح داده شوند.
4. بررسی candidateهای Service فاقد callsite با جست‌وجوی dynamic/runtime و بیرون `src`؛ هیچ تابعی صرفاً بر اساس نبود callsite حذف نشود.
5. بررسی race و partial-save در MA-01..MA-03 و F2-08؛ در صورت اثبات نقص، اصلاح جامع و regression tests اضافه شود.
6. فقط پس از تکمیل شواهد و معیارهای پذیرش، KAN-16 بسته شود؛ سپس KAN-32 طبق ADR با manifest/registry سایه‌ای و بدون تغییر رفتار آغاز شود.

**گیت‌های ثابت:** بدون Release/build پلتفرمی غیرضروری، بدون تغییر در دانلود عمومی GitHub Releases، بدون submission فروشگاهی، بدون فعال‌سازی Sync شبکه‌ای و بدون migration/deploy. 

گزارش transaction context: [TRANSACTION_CONTEXT_AUDIT_2026-12-20.md](TRANSACTION_CONTEXT_AUDIT_2026-12-20.md).

---

## وضعیت اجرایی معتبر — ۲۰۲۶-۱۲-۲۰

- **مدل استفاده:** دفترکار محصول شخصی local-first/offline-first است؛ بدون حساب و اینترنت باید قابل استفاده بماند.
- **توزیع:** GitHub Releases و دانلود عمومی مخزن فعال و دست‌نخورده می‌مانند. فقط ارسال/ثبت نسخه در فروشگاه‌های نرم‌افزاری (Google Play، Bazaar، Myket، App Store و مشابه) تا دستور بعدی متوقف است. هیچ Release عمومی GitHub را Draft، حذف یا مخفی نکنید.
- **اولویت توسعه:** قابلیت‌های خود برنامه و معماری داخلی؛ نه آماده‌سازی فروشگاه، بازاریابی یا rollout عمومی.
- **Sync:** به دلیل نبود API محیط آزمایشی، Sync شبکه‌ای خاموش می‌ماند (VITE_ENABLE_SYNC_ACCOUNT_UI=false)؛ هیچ staging/API فرضی یا ارسال داده واقعی ایجاد نشود.
- **مرحله معماری:** تصمیم‌های محصولی Essential/Optional، Knowledge، category namespace، Backup، app settings، حساب محلی، Demo، پیوست و حریم خصوصی در DECISIONS.md و MODULE_BOUNDARIES.md با ADR-2026-12-20 تصویب شدند.
- **گام بزرگ بعدی:** تکمیل KAN-16 به‌عنوان ممیزی نهایی مرزهای Read/Write، مالکیت ۳۱ جدول، transaction/FK/delete/restore/Backup و مسیرهای مستقیم UI؛ سپس اجرای یکپارچه KAN-32 برای Static Module Registry. پیش از KAN-16 هیچ refactor گسترده یا migration schema انجام نشود.
- **شروع KAN-16:** PR #168 نخستین اصلاح runtime را برای اجرای تصمیم D-015 آغاز کرده است: ۲۳ جدول در Backup قابل‌انتقال، ۲۴ جدول در Store/Reset محلی؛ `notification_state` در Restore از دستگاه مقصد حفظ می‌شود. TypeScript و ESLint سبز شده‌اند؛ نتیجه کامل CI هنوز در انتظار است.
- قرارداد فایل Backup از `schemaVersion=1` به `schemaVersion=2` ارتقا یافته؛ validator نسخه ۱ را برای سازگاری با فایل‌های قدیمی حفظ می‌کند.
- Schema فعلی Dexie نسخه ۴ و شامل ۳۱ جدول است؛ `snapshot_staging` جدول زیرساختی Sync است و در Backup تجاری قرار نمی‌گیرد.
- **ساخت خروجی:** فقط هنگام نیاز واقعی به Artifact شخصی یا پذیرش محصول؛ build همه پلتفرم‌ها برای تغییرات نامرتبط اجرا نشود.

---

### گیت مجوزها و اعلان‌های ثالث — وضعیت تا ۲۰۲۶-۱۲-۲۰
- فایل ریشه `LICENSE` در HEAD فعلی موجود است و متن آن AGPL-3.0-or-later است؛ `package.json` و `Cargo.toml` نیز همین شناسه را اعلام می‌کنند. گزارش‌های قدیمی درباره نبودن LICENSE به snapshotهای پیشین مربوط‌اند.
- `THIRD_PARTY_NOTICES.md` وجود دارد، اما گزارش ممیزی/زنجیره تأمین است و هنوز اعلان حقوقی نهایی برای مصرف‌کننده نیست.
- صفحه About فعلی فقط معرفی برنامه و پیوند Privacy دارد؛ نمایش مجوز پروژه و اعلان‌های ثالث در UI و بسته‌های Web/Desktop/Android هنوز پیاده نشده است.
- گیت انتشار باقی است: تطبیق license/copyright متناظر با scope وابستگی‌ها و artifactهای واقعی، تکمیل متن‌های upstream، تولید فایل notices مصرف‌کننده‌محور، سپس اتصال آن به About و بسته‌های هر پلتفرم. تا آن زمان فایل ممیزی فعلی را به‌عنوان اعلان نهایی نمایش ندهید.

## CURRENT SOURCE OF TRUTH — 2026-12-19

## CURRENT SOURCE OF TRUTH — 2026-12-20

### checkpoint یکپارچه پس از PRهای #158 تا #161 و پاک‌سازی مستند مالکیت
- PR #158 با merge commit `1498f4a2881d0b1fecc4420b6c86670f89a2f5c8` آزمون rollback اتمیک Restore را برای همه جدول‌ها اضافه کرد.
- PR #159 با merge commit `23c63b6c722833e16a103b9a07b0fef76e3973a0` بازیابی Backup رمزگذاری‌شده را بین پایگاه‌های داده مستقل آزمود.
- PR #160 با merge commit `20f4a86faa88aada46d864a2ea97c7ae8ddba1fd` allowlist مجوزهای APK نهایی را تثبیت کرد؛ تنها مجوز مجاز `android.permission.POST_NOTIFICATIONS` است و هر مجوز اضافه/حذف‌شده باعث شکست بررسی می‌شود.
- PR #161 با merge commit `da424214b8534998750c8e9b7cf1af3bf1f07525` بسته اطلاعات صفحه فروشگاه Bazaar/Myket را اضافه کرد. این بسته به معنی ارسال یا تأیید فروشگاه نیست؛ انتشار همچنان به حساب ناشر و ارسال دستی وابسته است.
- در سه commit بعدی، فایل `daftar/docs/OWNERSHIP_AND_PROVENANCE.md` و ارجاع‌هایش از README مستندات و Wiki حذف شدند؛ حذف فایل با 404 تأیید شد. این پاک‌سازی، مجوزهای موجود در کد یا حقوق اشخاص ثالث را تغییر نمی‌دهد.
- آخرین Shared Validation پس از حذف مستندات روی commit `baaa165f270ff5b2ccd9a0a7a0991fd1dd35838f` با run `765` موفق شد.
- PR باز و Issue باز در مخزن در زمان این checkpoint وجود ندارد.

### گیت‌های عملیاتی واقعی — اولویت
1. اجرای staging واقعی Sync با دو حساب و دو دستگاه، همراه با Native Credential Store واقعی؛ Sync عمومی خاموش می‌ماند.
2. تکمیل پذیرش backup/restore/replay روی محیط staging؛ آزمون‌های #158/#159 فقط صحت rollback و round-trip رمزگذاری‌شده را در تست خودکار ثابت می‌کنند و جای تمرین بازیابی عملیاتی را نمی‌گیرند.
3. تکمیل بررسی نهایی مجوزها و اعلان‌های شخص ثالث برای هر نوع خروجی؛ allowlist مجوز Android به‌تنهایی ممیزی مجوزهای کتابخانه‌ها نیست.
4. ارسال دستی بسته فروشگاه‌ها پس از تأیید حساب ناشر، امضا و اطلاعات listing؛ ثبت نتیجه review.
5. بستن گیت‌های امضای Windows، پذیرش macOS/iOS و تأیید headerهای زنده Privacy/CSP؛ از ساخت Full Release تا زمان نیاز خودداری شود.

---


### به‌روزرسانی اجرایی CI و امنیت — پس از PRهای #152 تا #155
- PR #152 (merge: `a45c990b44ec291a849750e74cd750b9bb95060f`) اعتبارسنجی PHP/Sync را در مسیر مشترک تجمیع کرد و اجرای خودکار workflowهای تکراری PHP/Sync را حذف کرد؛ مسیر MariaDB integration حفظ شد.
- PR #153 (merge در main پیش از #154) ممیزی CSP وب را به Shared Validation منتقل کرد؛ build/CSP/browser audit فقط برای تغییرات مرتبط وب اجرا می‌شود و workflow مستقل CSP فقط دستی باقی مانده است.
- PR #154 (merge: `8e326844d3ed2db70777dcea67525f4586cf1b32`) triggerهای Shared Validation را به `daftar/**` و خود workflow محدود کرد؛ تغییرات صرفاً server-side به‌طور بی‌مورد Node/Chromium/Web validation را اجرا نمی‌کنند. مسیر مستقل Sync API Integration حفظ شد.
- PR #155 (merge: `6d48215af165c46b6305f659d251712d443ae7a1`) وابستگی دقیق `@vitest/coverage-v8@5.1.2` را به `devDependencies` و lockfile ثبت کرد و نصب موقت/تغییردهنده manifest را از CI حذف کرد؛ `npm ci` اکنون از manifest و lockfile ثبت‌شده استفاده می‌کند.
- اجرای پس از ادغام PR #156 روی main با موفقیت کامل شد: Shared Validation در run `50517455126` موفق بود؛ طبقه‌بندی تغییرات مستنداتی انجام شد و مرحله کد به‌درستی skip شد. بنابراین CI پس از ادغام #152 تا #156 در وضعیت تأییدشده است؛ این نتیجه جایگزین پذیرش عملیاتی محصول نیست.
- نتیجه: مسیر CI ساده‌تر و نصب npm بازتولیدپذیرتر شده است؛ این تغییرها پوشش تست را حذف نکرده‌اند و به معنی حل همه هزینه‌های Actions یا تکمیل پذیرش محصول نیست.

### گام امنیتی جاری
- مدل تهدید و دفتر ریسک منبع‌محور در `daftar/docs/THREAT_MODEL_AND_SECURITY_RISK_REGISTER_2026-12-19.md` در PR #156 ادغام شده است؛ مرزهای اعتماد، دارایی‌ها، ۱۸ تهدید، شواهد کنترل‌ها و گیت‌های باقیمانده را ثبت می‌کند.
- اولویت عملیاتی همچنان staging مجزا و دو دستگاه واقعی برای Sync، پذیرش Native Credential Store، backup/restore/replay و بررسی TLS/CSP/Privacy است. Sync عمومی خاموش می‌ماند و هیچ Production migration یا Release جدیدی از این تغییرات نتیجه نمی‌شود.


### Full Snapshot Resync — وضعیت جاری پس از PR #148
- PR #141 با merge commit `acf87efd06697257c659c2c33ede823dee24d882` stale/ahead cursor guard را اضافه کرد؛ cursor قدیمی با `409 resync_required` و cursor جلوتر با `409 cursor_ahead` fail-closed متوقف می‌شود.
- PR #142 قرارداد معماری Snapshot و replay را تثبیت کرد؛ PR #145 با merge commit `78a8d2c202e0c7c732b8e0e8aa44ddf046d82978` session/itemهای immutable و API احراز‌شده create/page/finish را اضافه کرد.
- PR #147 با merge commit `4b39b123274fd00a663c62f60f05fdda13696b87` کلاینت Full Snapshot Resync را در main ادغام کرد: Dexie v4 staging، اعتبارسنجی canonical SHA-256 و metadata، fail-closed برای entity ناشناخته، تعویض اتمیک Notes فقط در Workspace هدف، حفظ local-only و Workspaceهای دیگر، quarantine برخورد شناسه، حفظ/مسدودسازی Outbox مرتبط، tombstone و Pull replay از snapshot boundary.
- PR #148 با merge commit `9316df3acd21a3d67a65a995f29903a814d3e0bf` بسته پذیرش خودکار را تکمیل کرد: شکست digest در صفحه بعدی بدون تغییر Notes/cursor زنده، پاک‌سازی staging و abort best-effort؛ قطع شبکه و retry با session تازه؛ رد Snapshot پس از لغو عضویت؛ حفظ local-only/Workspace دیگر در برخورد شناسه؛ abort/expiry پایدار در MariaDB؛ و سناریوی دو دستگاه با Push پس از boundary و Pull replay. همه ۵ check پیش از merge سبز شدند.
- PR #150 با merge commit `d85001b385a54f777498fbbeca6e3f482f5e5ec7` race مجوز را بست: Pull اکنون principal و عضویت را داخل transaction دوباره بررسی می‌کند؛ Push/Pull/Snapshot ردیف عضویت را با ترتیب قفل ثابت (membership سپس Workspace) قفل می‌کنند. آزمون MariaDB با پردازش مستقل ثابت می‌کند Push و Pull در زمان revocation معلق می‌مانند و پس از commit لغو عضویت با `workspace_forbidden` رد می‌شوند؛ آزمون PHP و MariaDB سبز شدند.
- محدودیت سرور: حداکثر ۱۰٬۰۰۰ رکورد و ۸ MiB داده canonical، page size از ۱ تا ۱۰۰ و انقضای session برابر ۳۰ دقیقه. Snapshot token فقط hash شده در سرور ذخیره می‌شود.
- token کلاینت فقط در حافظه است؛ در localStorage/IndexedDB ذخیره نمی‌شود. پس از reload/restart، session تازه لازم است و resume بین restart هنوز پشتیبانی نمی‌شود. قطع شبکه باعث عدم commit داده زنده می‌شود؛ کاربر می‌تواند Sync Now را دوباره اجرا کند تا session جدید ساخته شود.
- کلاینت فعلی Notes-only است؛ entity ناشناخته fail-closed رد می‌شود. finish فقط بعد از commit محلی انجام می‌شود و abort در خطا best-effort است.
- CI مربوط به PR #147 و اجرای مجدد روی main همگی سبز شدند: Shared Validation، Web CSP audit، Sync API Integration و PHP Backend Validation.
- تست‌های CI، MariaDB موقت و Vitest هستند؛ هنوز معادل آزمون API staging واقعی، دو دستگاه فیزیکی یا Native OS credential store نیستند.
- Runbook پذیرش عملیاتی: `daftar/docs/SYNC_OPERATIONAL_ACCEPTANCE_RUNBOOK_2026-12-19.md`. این Runbook سناریوهای چند Workspace، دو دستگاه، concurrent Push/replay، offline/reconnect، membership revoke، collision، tombstone و backup/restore را تعریف می‌کند.
- بسته آزمون PR #148 رفتار abort، expiry و membership revocation را در MariaDB و multi-page digest failure، cross-workspace collision و قطع شبکه/ساخت session تازه را در Vitest پوشش می‌دهد؛ سناریوی دو دستگاه نیز در MariaDB با هویت مستقل دستگاه دوم و replay تغییر پس از boundary آزموده می‌شود.
- Migrationهای 008 و 009 فقط در repository/CI هستند؛ Production migration/deployment انجام نشده. هیچ pruning، compaction، cleanup job یا retention scheduler برای Snapshot/ledger اجرا نشده است.
- Sync عمومی همچنان خاموش است: `VITE_ENABLE_SYNC_ACCOUNT_UI=false`.

### Sync چندفضایی و گیت پذیرش
- جداسازی Notes و Outbox بر اساس Workspace در PR #139 ادغام شده است؛ Snapshot #147 فقط Workspace انتخاب‌شده را جایگزین می‌کند و local-only/سایر Workspaceها را حفظ می‌کند.
- تست‌های خودکار اکنون سناریوهای multi-workspace collision، pending Outbox، tombstone، digest failure، قطع شبکه، membership revoke، abort/expiry و race واقعی لغو عضویت در برابر Push/Pull را پوشش می‌دهند.
- پذیرش staging و دو دستگاه فیزیکی هنوز انجام نشده است. همین‌طور concurrency واقعی Push/Snapshot تحت بار، Native OS-store واقعی و backup/restore روی داده staging هنوز بازند.
- هیچ pruning/compaction یا جلو بردن retained floor مجاز نیست تا پذیرش restore/replay و سیاست retention جداگانه تصویب شود.
- Sync عمومی خاموش می‌ماند؛ هیچ Production deployment، migration، ارسال داده واقعی یا Release جدیدی در این بسته انجام نشده است.

### اولویت اجرایی بعدی — پس از تکمیل آزمون‌های خودکار و atomicity در PR #150
1. اجرای Runbook در staging مجزا با دو حساب/دو دستگاه واقعی و ثبت شواهد redacted؛ آزمون خودکار CI این مرحله را جایگزین نمی‌کند.
2. پذیرش Native Credential Store روی OS/device واقعی و بررسی Privacy Policy زنده، API origin، CSP و permissionهای شبکه.
3. اجرای backup/restore/replay drill و اندازه‌گیری زمان قفل Workspace هنگام Snapshot در بار آزمایشی.
4. فقط پس از قبولی این گیت‌ها، تصمیم مستقل برای staging rollout؛ Production migration و فعال‌سازی Sync همچنان نیازمند بررسی و تصویب جداگانه است.
5. در مسیر موازی، بستن گیت‌های MVP و انتشار بدون Build غیرضروری.

این بخش مرجع وضعیت امروز است؛ بخش‌های پایین‌تر تاریخچه و اطلاعات محصول/انتشار را نگه می‌دارند و نباید وضعیت قدیمی Sync را جایگزین این checkpoint کنند.

### محصول و انتشار
- مخزن فعال: `payamsystem/DaftarKar-Private`؛ برند Payam System / DaftarKar؛ سایت رسمی `https://psqh.ir/`.
- Release جامع و immutable نسخه `all-platforms/v1.1.2` با ۱۶ دارایی منتشر شده است. نصب و اجرای APK امضاشده تولیدی Android روی دستگاه واقعی تأیید شده؛ این شاهد پذیرش کامل همه پلتفرم‌ها یا تأیید فروشگاه‌ها نیست.
- پذیرش کامل Web/PWA، Windows، Linux و Android با شواهد مستقل هنوز باید تکمیل شود. Windows Authenticode، macOS/iOS، ارسال Bazaar/Myket/Google Play، Privacy Policy زنده، CSP زنده و ممیزی نهایی مجوزهای ثالث Android بازند.
- نام installer ویندوز در Release immutable فعلی نامناسب است و در Release بعدی اصلاح می‌شود.

### Backend، حساب و حذف حساب
- هسته PHP API، هویت، Workspace، دستگاه، نشست‌ها، تأیید ایمیل/بازیابی گذرواژه، محدودسازی درخواست و audit در PRهای #99 تا #107 اضافه شده‌اند؛ migrationهای 001 تا 007 فقط در مخزن‌اند و روی Production اجرا نشده‌اند.
- Account export و چرخه درخواست/تأیید/لغو حذف در #121/#122 پیاده شده‌اند. #124 ابزار CLI فقط‌خواندنی dry-run و #127 آزمون MariaDB برای اثبات عدم تغییر داده‌ها را اضافه کردند. تمام نامزدها همچنان `manual_policy_review_required` هستند.
- #126 طراحی اجرای purge را مستند کرده، اما purge runner، cron، legal-hold registry، retention job، anonymization، backup restore replay یا حذف واقعی وجود ندارد.
- پیش از هر purge، تصمیم‌های مکتوب grace period، legal/operational holds، audit و IP-HMAC retention، backup expiry/restore replay، email reuse، workspace ownership/data disposition، Sync provenance، export/attachments و اجرای امن cPanel لازم‌اند.

### Notes Sync و اعتبارنامه
- API پایلوت Push/Pull، ledger، idempotency، revision/conflict، نشست وب و Outbox محلی پیاده شده‌اند؛ Sync عمومی همچنان خاموش است و `VITE_ENABLE_SYNC_ACCOUNT_UI=false` باقی می‌ماند.
- #120 حل تعارض تراکنشی را در هسته اضافه کرد: حفظ نسخه محلی یا انتخاب نسخه سرور با Snapshot معتبر؛ انتخاب محلی برای ارسال بعدی صف می‌شود و انتخاب سرور تغییرات محلی همان یادداشت را کنار می‌گذارد.
- #129 رابط وب تعارض‌ها را در تنظیمات حساب نمایش می‌دهد؛ انتخاب نسخه سرور نیازمند Snapshot کامل و تأیید صریح است. هیچ آپلود خودکار یا Sync پس‌زمینه‌ای ایجاد نشده است.
- #114/#115/#117 backendهای Native Credential Store را برای Windows Credential Manager، macOS Keychain، Linux Secret Service، Android Keystore/Encrypted SharedPreferences و iOS Protected Keychain اضافه کرده‌اند. #128 runbook پذیرش واقعی این Storeها را مستند کرده است؛ تست Mock/compile جای آزمون واقعی دستگاه و سیستم‌عامل را نمی‌گیرد.
- PR #132 با commit `5b55986` preview و صف محلی Bootstrap را با رضایت صریح اضافه کرد؛ آماده‌سازی صف شبکه نمی‌زند و ارسال فقط با Sync Now انجام می‌شود. در گام جدید، Bootstrap یادداشت‌های انتخاب‌شده را در همان transaction به Workspace مقصد bind می‌کند.
- PR #134 طرح معماری را تثبیت و PR #135 با merge commit `610b4eb` endpoint احراز‌شده `GET /api/v1/auth/workspaces` را اضافه کرد. بسته اجرایی جاری از این endpoint برای انتخاب عضویت‌های فعال استفاده می‌کند و انتخاب را در context نشست کلاینت حفظ می‌کند؛ اعتبار عضویت همچنان سمت سرور بررسی می‌شود.
- PR #137 با merge commit `952faff`، Dexie v3 و فیلد nullable/indexed `workspaceId` را اضافه کرد؛ Notes قدیمی local-only (`null`) باقی می‌مانند و هیچ Workspace حدس زده نمی‌شود.
- بسته اجرایی جاری جداسازی را در صفحه Notes، فهرست/فیلتر دسته و برچسب، جست‌وجوی سراسری، سطل بازیافت، فرم و مسیرهای create/update/pin/delete/restore پیاده می‌کند. Outbox فقط برای همان Workspace دارای رضایت فعال می‌شود؛ چند Workspace می‌توانند مستقل opt-in باشند. Pull در برخورد شناسه با یادداشت محلی یا متعلق به Workspace دیگر، داده را بازنویسی نمی‌کند و تعارض صریح ایجاد می‌کند؛ حل تعارض نیز اجازه انتقال یادداشت متعلق به Workspace دیگر را نمی‌دهد.
- این پیاده‌سازی هنوز پشت `VITE_ENABLE_SYNC_ACCOUNT_UI=false` خاموش است و تا اجرای CI، staging و آزمون‌های عملیاتی، قابلیت آماده انتشار عمومی محسوب نمی‌شود.
- گیت‌های باز: stale-cursor/full-resync و snapshot boundary، revoke/concurrent membership tests، پذیرش واقعی OS storeها، دو دستگاه و offline/reconnect، API staging/production و Privacy/CSP/network permissions.
- ریسک/محدودیت شناخته‌شده: یادداشت Workspace به دسته یا مشتری/پروژه/ایده محلی لینک نمی‌شود؛ Bootstrap نیز این یادداشت‌های وابسته را از انتقال کنار می‌گذارد. حذف دائمی محلی یادداشت Workspace ممنوع است تا سیاست حذف سمت سرور اجرا شود. Bootstrap فعلی همه یادداشت‌های واجد شرایط local-only را به Workspace انتخاب‌شده صف می‌کند و هنوز انتخاب ردیف‌به‌ردیف ندارد.

### نقشه راه کلان
| فاز | وضعیت | گیت بعدی |
|---|---|---|
| 0. مبنا، معماری و مستندات | عمدتاً انجام‌شده | همگام‌سازی Jira، ROADMAP و PROJECT_STATUS با شواهد واقعی |
| 1. MVP محلی و آفلاین | Release v1.1.2 موجود؛ پذیرش کامل باز | نصب/ارتقا، offline/restart، Backup/Restore و سلامت داده در چهار پلتفرم هدف |
| 2. امنیت و آمادگی انتشار | باز | Privacy عمومی، Android license notices/permissions/fingerprint، CSP زنده، Windows signing و rollback |
| 3. بازارهای ایران | باز | listing و ارسال دستی Bazaar/Myket؛ ثبت نتیجه review |
| 4. Web/Desktop hardening | باز | CSP زنده، امضای Windows، نام‌گذاری artifact و rollback |
| 5. Apple | باز/بعدی | macOS signing/notarization و iOS signed device/TestFlight |
| 6. Backend و حساب | هسته پیاده؛ عملیات تولیدی باز | retention/deletion policy، staging، ایمیل واقعی، trusted proxy و migration/recovery rehearsal |
| 7. Sync چنددستگاهی | Notes workspace scope، picker، snapshot/full-resync و membership locks در main؛ feature flag خاموش و پذیرش عملیاتی باز | staging واقعی، دو دستگاه، OS-store واقعی، backup/restore/replay، retention policy و privacy/network gates |
| 8. معماری ماژول‌ها | بعد از Sync پایدار | مالکیت داده، قراردادها، Static Module Registry و read/write matrix |
| 9. کیفیت و انتشار نهایی | باز | آزمون جامع، امنیت مستقل، عملکرد، دسترس‌پذیری، عملیات و پشتیبانی |

### اولویت اجرایی بعدی
1. اجرای Runbook پذیرش در staging مجزا با دو حساب و دو دستگاه فیزیکی؛ ثبت شواهد redacted برای workspace isolation، snapshot boundary، interruption، revocation، conflict و replay.
2. پذیرش تعاملی Native Credential Store روی دستگاه‌های واقعی و تکمیل backup/restore/replay drill و اندازه‌گیری Snapshot تحت بار.
3. بازبینی یکپارچه Privacy Policy زنده، API origin/TLS، CSP و permissionهای هر پلتفرم؛ تا آن زمان Sync عمومی خاموش بماند.
4. تصویب سیاست retention/deletion و طراحی cleanup/pruning فقط پس از restore/replay موفق؛ هیچ ledger فعالی بدون این گیت حذف نشود.
5. در مسیر موازی، بستن گیت‌های MVP و انتشار/فروشگاه‌ها بدون Build غیرضروری.

### قواعد اجرایی ثابت
- Build فقط برای تغییر/پلتفرم لازم؛ Full Release فقط با قصد انتشار مشخص.
- هیچ Production migration، cPanel deployment، purge، ارسال داده یا فعال‌سازی Sync بدون گیت‌های امنیتی و تصمیم جداگانه انجام نشود.
- برای هر milestone، PR/commit، CI، تست واقعی، artifact/checksum و محدودیت‌ها جداگانه ثبت شوند.

---

### وضعیت محصول و انتشار
- مخزن فعال: `payamsystem/DaftarKar-Private`؛ برند Payam System / DaftarKar؛ سایت رسمی `https://psqh.ir/`.
- Release جامع `all-platforms/v1.1.2` در 2026-12-18 منتشر و immutable شده؛ 16 asset شامل Android APK/AAB، Windows installer، Linux AppImage/DEB و Web ZIP دارد.
- نصب واقعی یک APK تولیدی 1.1.2 روی دستگاه تأیید شده؛ این شاهد معادل پذیرش تمام قابلیت‌ها یا همه assetهای Release نیست.
- Windows Authenticode تأیید نشده؛ نام asset ویندوز در Release فعلی نامناسب است و در Release بعدی اصلاح می‌شود. macOS/iOS در Release نیستند.
- انتشار GitHub به معنی ارسال یا تأیید Bazaar/Myket/Google Play نیست؛ submission دستی و ثبت نتیجه review باز است.
- Privacy Policy در سورس وجود دارد، اما URL زنده `https://psqh.ir/privacy/` هنوز از اتصال فعلی تأیید نشده است.
- SBOM/provenance با نگهداری ۹۰روزه وجود دارد؛ مجوزهای مبهم Android و تکمیل نهایی THIRD_PARTY_NOTICES بازند.
- CSP در preview ایزوله CI آزموده شده، اما headerهای زنده psqh.ir/cPanel تأیید یا اعمال نشده‌اند.
- Backup قابل‌انتقال رمزگذاری‌شده با Argon2id + AES-256-GCM پیاده‌سازی شده؛ IndexedDB و Snapshotهای محلی به‌صورت سراسری رمزگذاری نشده‌اند.

### Backend، هویت و Sync — وضعیت واقعی
- PR #99 زیربنای PHP API و هویت/Workspace؛ PR #100 قرارداد و جداول Sync ledger را اضافه کردند.
- PR #104 API پایلوت `POST /api/v1/sync/push` و `GET /api/v1/sync/pull` را با بررسی نشست، دستگاه و عضویت Workspace اضافه کرد؛ آزمون MariaDB برای idempotency، revision، conflict، pagination و جداسازی Workspace موفق است.
- PR #105 ثبت‌نام/ورود، Workspace مالک، ثبت دستگاه، access/refresh token، چرخش تک‌مصرف Refresh، تشخیص replay و لغو نشست/دستگاه را اضافه کرد.
- PR #106 تأیید ایمیل و بازیابی گذرواژه را اضافه کرد؛ کدها یک‌بارمصرف و hash‌شده‌اند. migration 005 کاربران active قدیمی بدون email_verified_at را pending می‌کند؛ پیش از مهاجرت تولیدی اطلاع‌رسانی و re-verification لازم است.
- PR #107 محدودسازی شبکه‌ای با HMAC کلید IP و جدول append-only audit را اضافه کرد. trusted proxy، retention، backup و دسترسی محدود audit هنوز باید در عملیات هاست تعیین شوند.
- PR #108 کلاینت اولیه حساب و Notes Sync را اضافه کرد: نشست حافظه‌ای، opt-in صریح و خاموش پیش‌فرض، Push/Pull محدود.
- PR #109 با merge commit `86ba8fd15ac72f599d497922d70a8249fdcebfd1` ادغام شد: create/update/pin/soft-delete/restore یادداشت به Outbox اتمیک متصل‌اند؛ serverRevision نگهداری می‌شود؛ Pull یادداشت دارای عملیات pending/blocked را overwrite نمی‌کند و snapshot تعارض سرور حفظ می‌شود. Shared Validation و Web CSP Audit روی آخرین SHA PR هر دو سبز بودند.
- **وضعیت واقعی Sync:** پایلوت Notes در API و Outbox پیاده شده است. PR #111 رابط حساب/رضایت وب را با feature flag خاموش اضافه کرد و PR #112 نشست وب را با HttpOnly/Secure/SameSite refresh cookie، CSRF، Origin validation و session restoration ایمن کرد. PR #114 چرخه عمر توکن Native را به command adapter محدود Tauri متصل کرد؛ PR #115 backend دسکتاپ را برای Windows Credential Manager، macOS Keychain و Linux Secret Service اضافه کرد؛ PR #117 backendهای Android Keystore/Encrypted SharedPreferences و iOS Protected Keychain را به همان فرمان‌ها متصل کرد. Desktop Rust tests، Android Cargo/Gradle audit و iOS ARM64 compile در CI موفق‌اند؛ اما آزمون تعاملی با OS store واقعی و signed-device acceptance هنوز انجام نشده است. حذف حساب/retention، conflict resolution، bootstrap، API deployment، privacy gates و پذیرش واقعی دو دستگاه باقی‌اند. Sync عمومی فعال نیست.
- توکن‌های خام در DB ذخیره نمی‌شوند؛ فقط SHA-256 hash نگهداری می‌شود. گذرواژه با `password_hash(PASSWORD_DEFAULT)` و `password_verify` مدیریت می‌شود.
- مسیر ایمیل PHP `mail()` از MTA هاست استفاده می‌کند؛ DNS فرستنده، تحویل واقعی، bounce handling و تنظیمات cPanel هنوز آزمایش نشده‌اند.
- migrationهای 001 تا 006 فقط در repository هستند؛ هیچ migration تولیدی یا deployment روی cPanel انجام نشده است.

### Account deletion and retention audit — 2026-12-19
- Self-service account deletion/export و purge job هنوز در API وجود ندارند.
- FKهای restrictive مانع حذف ساده user/workspace هستند؛ مالکیت workspace مشترک و device provenance باید حفظ شوند.
- `auth_audit_events` append-only و user_id آن nullable با `ON DELETE SET NULL` است، اما retention policy/job تعریف نشده.
- Sync ledger برای workspace فعال نباید prune شود تا stale-cursor bootstrap/full-resync آماده باشد.
- grace period، audit/IP-HMAC retention، backup expiry، email reuse و ownership transfer هنوز تصمیم سیاستی می‌خواهند؛ هیچ مقدار زمانی حدس یا hardcode نشده.
- سند طراحی: `server/docs/ACCOUNT_DELETION_RETENTION_DESIGN.md`. فعلاً فقط audit/design است؛ هیچ endpoint، destructive migration، cron purge یا deployment انجام نشده است.

### Native credential storage checkpoint — 2026-12-19
- PR #114، #115 و #117 در main ادغام شده‌اند. Native refresh token فقط از طریق سه فرمان محدود Tauri خوانده/ذخیره/حذف می‌شود؛ شناسه‌های service/account ثابت‌اند و هیچ fallback فایل‌محور یا browser storage وجود ندارد.
- Windows Credential Manager، macOS Keychain، Linux Secret Service، Android Keystore/Encrypted SharedPreferences و iOS Protected Keychain به backend متصل‌اند.
- Rust CI روی Windows/macOS/Linux با ۶ تست از ۶ تست در هر سیستم‌عامل موفق شد؛ iOS ARM64 target compile و Android Cargo/Gradle dependency audit و SBOM نیز موفق‌اند.
- این شواهد compile و Mock lifecycle را ثابت می‌کنند، نه آزمون واقعی OS credential store. signed Android/iOS runtime acceptance و آزمون تعاملی desktop stores باقی است.
- هیچ APK/AAB، Release، permission شبکه، production deployment یا feature-flag activation انجام نشده است.
- جزئیات نسخه‌ها و ریسک‌ها: `NATIVE_CREDENTIAL_STORE_PLAN_2026-12-19.md`.

### نقشه راه اجرایی — وضعیت و گام بعد
| فاز | وضعیت | خروجی/گیت باقیمانده |
|---|---|---|
| 0. تثبیت مبنا و مستندات | عمدتاً انجام‌شده؛ نیازمند reconciliation دوره‌ای | همگام‌سازی Jira، ROADMAP، PROJECT_STATUS و شواهد Release |
| 1. پذیرش MVP محلی | Release جامع موجود؛ پذیرش کامل همه پلتفرم‌ها باز | Web/PWA، Windows، Linux و Android: تست install/upgrade/offline/restart/backup با evidence جداگانه |
| 2. گیت‌های امنیت و انتشار | باز | Privacy عمومی، Android license/permissions/fingerprint evidence، THIRD_PARTY_NOTICES، CSP زنده و KAN-30/39 |
| 3. بازارهای ایران | باز | listing فارسی، تصاویر، ناشر/پشتیبانی، submission دستی Bazaar/Myket و ثبت نتیجه |
| 4. Web/Desktop hardening | باز | CSP زنده، Windows Authenticode، نام‌گذاری artifact و rollback |
| 5. Apple | بعدی/باز | macOS sign/notarize و iOS device archive/TestFlight با credential و دستگاه واقعی |
| 6. Backend identity | هسته کد و secure token backend برای هر ۵ پلتفرم پیاده؛ عملیاتی نشده | account deletion/export/retention policy، signed-device acceptance، ایمیل واقعی، trusted proxy، staging و migration/recovery review |
| 7. Sync چنددستگاهی | Notes pilot نیمه‌کامل؛ Web session و native secure-store backends پیاده شده‌اند | آزمون واقعی OS stores، conflict resolution، bootstrap، API deployment، دو دستگاه و offline/reconnect |
| 8. معماری ماژول‌ها | بعد از Sync پایدار | data ownership، قراردادها، Static Module Registry و read/write matrix |
| 9. کیفیت نهایی | باز | آزمون جامع، امنیت مستقل، عملکرد، دسترس‌پذیری، عملیات، rollback و پشتیبانی |

### اولویت نزدیک — مسیر اجرایی
1. **Account deletion/export/retention design — گام فعال بعدی:** ممیزی schema نشان داده حذف حساب به دلیل FKهای RESTRICT، workspace ownership، device provenance و Sync ledger ساده نیست. سند طراحی `server/docs/ACCOUNT_DELETION_RETENTION_DESIGN.md` تهیه شده؛ grace period، audit/IP-HMAC retention، backup expiry و ownership transfer باید پیش از migration تصویب شوند. هیچ حذف مخرب یا purge job بدون تصمیم سیاستی اجرا نشود.
2. **Native store acceptance:** Web cookie/CSRF در PR #112 و Native credential lifecycle/backend در PR #114–#117 پیاده شده‌اند؛ هر پنج پلتفرم مسیر OS store دارند. پس از تعیین staging، آزمون واقعی storeها با Windows/macOS/Linux و signed Android/iOS builds انجام شود. تا پایان این گیت‌ها feature flag خاموش می‌ماند؛ هیچ refresh token در localStorage/IndexedDB ذخیره نشود.
2. **Account UX:** ورود، ثبت‌نام، تأیید ایمیل، بازیابی گذرواژه، مدیریت دستگاه و رضایت صریح Notes Sync در UI وب اضافه شده؛ UI تا تنظیم صریح feature flag و API origin خاموش است. تکمیل UX native و حذف حساب باقی است.
3. **Platform connectivity/privacy:** تعیین API origin رسمی، CSP connect-src، Android INTERNET permission، iOS/network configuration و اصلاح Privacy Policy عمومی/داخل برنامه قبل از هر ارسال داده.
4. **Conflict + bootstrap:** UI حل تعارض و فرآیند جداگانه، قابل بازبینی و قابل برگشت برای واردکردن Notes موجود؛ opt-in به‌تنهایی نباید داده‌های قبلی را upload کند.
5. **Operational readiness:** آزمایش MTA، trusted proxy، audit retention/backup، staging، migration rehearsal و recovery drill؛ بدون cPanel production deployment تا بسته‌شدن گیت‌ها.
6. **Two-device acceptance:** replay، idempotency، قطع/وصل شبکه، tombstone، conflict و backup/restore روی دو نصب واقعی؛ فقط پس از آن Notes pilot قابل پذیرش عملیاتی است.
7. در مسیر موازی اما بدون Build غیرضروری: بستن گیت‌های انتشار MVP و آماده‌سازی submission فروشگاه‌ها.

### قواعد ثابت
- ترتیب Sync: Notes؛ سپس Ideas/AI Tools؛ بعد Projects/Tasks و CRM؛ سپس Reminders/Growth/Advertising؛ Finance/Obligations در آخر.
- Build فقط برای پلتفرم/تغییر لازم؛ Full Release فقط با قصد صریح؛ ابتدا Draft و بازبینی.
- هیچ استقرار cPanel، migration تولیدی یا انتشار عمومی بدون گیت‌های امنیتی و تصمیم جداگانه انجام نمی‌شود.
- هر milestone باید PR/commit، CI run، تست واقعی، artifact/checksum و محدودیت‌ها را جدا ثبت کند.
- گزارش‌های قدیمی‌تر پایین این سند تاریخچه‌اند؛ عبارت‌هایی مانند «Release موجود نیست» یا «PR #109 در حال CI است» وضعیت امروز نیستند.

---
---

## اولویت تحویل محصول — MVP-first (2026-12-18)

### هدف
- ابتدا یک نسخه محلی و آفلاینِ قابل استفاده از دفترکار را به محصول پایدار تبدیل می‌کنیم؛ هدف تحویل اول Web/PWA، Windows، Linux و Android است.
- دامنه MVP همان محصول single-user و local-first فعلی است: بدون الزام ثبت‌نام، با ذخیره‌سازی محلی، داده نمایشی جدا، Backup/Restore و قابلیت استفاده آفلاین.
- macOS و iOS، Backend/Workspace، Sync چنددستگاهی و Static Module Registry از نقشه راه حذف نمی‌شوند؛ پس از تحویل MVP محلی دنبال می‌شوند.

### اولویت جاری
1. KAN-31: ماتریس قابلیت‌های محصول در PR #78 ادغام شد؛ تکمیل پذیرش هدفمند MVP ادامه دارد.
2. سلامت داده: PR #76 با commit `1e48fc95911f9d6e1f109c16ab176cdd447574e3` ادغام شد؛ guardهای missing/recycled و تست‌های regression هدفمند روی main هستند.
3. بهینه‌سازی CI: PR #79 با commit `78c0012e8128369a345b1b637c505af2f2e56ba2` ادغام شد؛ آپلود Codecov حذف شد اما `npm run test:coverage` حفظ است. CodeQL حفظ می‌شود؛ SonarCloud در workflowهای فعال فعلی مشاهده نشد.
4. KAN-15: PR #80 ادغام شد و workflow دستی انتشار انتخابی Web/Windows/Linux در GitHub Actions فعال است؛ Android نیز گزینه draft release دارد. گام بعد اجرای دستی Web artifact-only و بازبینی بسته است؛ سپس Linux، Windows و Android market package به‌صورت انتخابی.
5. پس از اولین Release پایدار MVP: macOS/iOS، Backend/Sync و Module Registry؛ سپس آزمون جامع و hardening عمیق.

### سیاست تست در فاز تحویل
- تست جامع و تکراری چندپلتفرمی برای هر تغییر کوچک انجام نشود؛ workflowها باید متناسب با مسیر تغییر اجرا شوند.
- تست‌های هدفمند تغییر، smoke test مسیرهای اصلی، حفظ داده و Backup/Restore حذف نمی‌شوند.
- گزارش پوشش با `npm run test:coverage` تولید و بررسی می‌شود؛ بارگذاری بیرونی آن در Codecov حذف شده است.
- آزمون نفوذ کامل، بررسی‌های غیرمسدودکننده و تست‌های گسترده دستگاهی به فاز بعد منتقل می‌شوند؛ آسیب‌پذیری بحرانی یا خطر از دست‌رفتن داده مانع انتشار است.

### وضعیت دقیق قابلیت‌های مهم
- پشتیبان رمزگذاری‌شده پیاده‌سازی شده، به UI متصل است و تست واحد دارد؛ پروفایل Argon2id هنوز تا benchmark روی دستگاه واقعی provisional است.
- CSP در preview ایزوله CI آزمایش شده، اما headerهای زنده psqh.ir/cPanel هنوز تأیید نشده‌اند.
- Sync شبکه‌ای end-to-end عملیاتی نیست؛ وجود schema/Outbox به معنی فعال بودن Sync نیست.
- در بررسی فعلی، GitHub Releases رسمی در مخزن ثبت نشده است؛ اولین انتشار پایدار باید با tag، artifact و checksum قابل ردیابی باشد.

---

## ابزارهای آینده و کاهش سربار CI (2026-12-18)

### TinyFish — بررسی برای فاز بعدی، نه فعال‌سازی فعلی
- TinyFish به‌عنوان ابزار بالقوه اتوماسیون مرورگر برای کارهای وبِ بدون API ثبت شد؛ کاربردهای موردنظر: بررسی فقط‌خواندنی cPanel و سایت رسمی `https://psqh.ir/`، مشاهده تنظیمات/هدرهای پاسخ، و کار با پنل‌های انتشار برنامه.
- این ابزار هنوز به‌عنوان وابستگی پروژه یا جزء الزامی CI پذیرفته نشده و اتصال/مجوزی برای آن در این تغییر فعال نمی‌شود.
- زمان بررسی: پس از تکمیل اولویت‌های فعلی؛ ابتدا فقط دسترسی read-only و نشست امن، بدون ارسال رمز عبور در گفتگو. هر تغییر روی هاست یا پنل نیازمند تأیید جداگانه است.
- معیار پذیرش پیش از استفاده: دامنه مجوزها، نگهداری نشست و داده، امکان محدودکردن دامنه/عملیات، هزینه و اثر بر زمان انجام کار بررسی شود.

### سیاست کاهش زمان تست و ابزارها
- هدف: کوتاه‌کردن بازخورد توسعه و حذف اجرای تکراری، نه حذف کنترل‌های لازم برای امنیت و صحت داده.
- تست‌های مرتبط با تغییر باید اجرا شوند؛ تست‌های غیرمرتبط/پلتفرم‌های بدون تغییر نباید صرفاً به‌خاطر هر commit دوباره build شوند. اجرای کامل چندپلتفرمی فقط برای تغییرات مشترک پرریسک یا پیش از Release برنامه‌ریزی شود.
- کنترل‌های اصلی که نباید بدون جایگزین حذف شوند: typecheck/lint متناسب با تغییر، unit/integration مربوط، آزمون‌های امنیتی و dependency، و Browser E2E برای تغییرات مسیرهای کاربری/PWA.
- ابتدا workflowهای موازی یا تکراری، تحلیل‌های غیرمسدودکننده و uploadهای اختیاری را شناسایی و زمان‌سنجی می‌کنیم؛ سپس با path filters، concurrency/cancellation و جداسازی required از informational اجراها را بهینه می‌کنیم.
- در زمان ثبت اولیه TinyFish هیچ تست، workflow یا integration غیرفعال نشده بود. بعداً در PR #79 فقط آپلود Codecov حذف شد و تست پوشش کد حفظ شد. هر حذف دیگر باید پس از بررسی اثر بر branch protection، پوشش امنیتی و release gates انجام شود.

---

## KAN-39 — benchmark چندمعماری Argon2id (2026-12-18)

- PR #72 با commit b02d6893aaaae87687b3273c3fa6244f73855404 در main ادغام شد؛ workflow run 50295887661 روی x64 و ARM64 هر دو success شدند.
- @noble/hashes 2.5.0، Node v22.24.0، سه نمونه برای هر profile:
  - x64 / AMD EPYC 9V74: 19 MiB/t2/p1 = 105.4 ms؛ 12 MiB/t3/p1 = 89.5 ms؛ 46 MiB/t1/p1 = 148.9 ms.
  - ARM64 / 4 logical CPUs: 19 MiB/t2/p1 = 105.8 ms؛ 12 MiB/t3/p1 = 92.4 ms؛ 46 MiB/t1/p1 = 133.5 ms.
- peak RSS کل process: x64 برابر 137,020 KiB و ARM64 برابر 139,916 KiB. این runnerهای 16GB موبایل واقعی نیستند؛ ARM64 صرفاً proxy معماری است.
- **گام بعدی:** سنجش زمان و peak memory روی کم‌توان‌ترین Android و iOS هدف و بررسی crypto.subtle در WebView؛ تا آن زمان KDF profile قطعی نیست و Release/پیاده‌سازی نهایی مجاز نیست.

---

## KAN-39 — benchmark اولیه Argon2id (2026-12-18)

- PR #70 با squash در main ادغام شد؛ commit: cca1cfe546087507eed0ab94e117fdcced61a981.
- اجرای benchmark روی runner GitHub با @noble/hashes 2.5.0 و Node v22.23.5 موفق شد؛ workflow run 50295263140، artifact 17225801319.
- Median زمان‌ها: Argon2id 19 MiB/t=2/p=1 برابر 133.6 ms؛ 12 MiB/t=3/p=1 برابر 120.5 ms؛ 46 MiB/t=1/p=1 برابر 175.8 ms. سه sample برای هر profile ثبت شد.
- peak RSS کل process برابر 149,172 KiB روی AMD EPYC 7763 x64 با 4 CPU منطقی بود؛ این benchmark فقط host CI است و به دستگاه‌های موبایل تعمیم داده نمی‌شود.
- package فقط در runner به‌صورت موقت دریافت شد؛ dependency یا lockfile پروژه تغییر نکرد و هیچ داده Backup پردازش نشد.
- **گام بعدی:** benchmark روی کم‌توان‌ترین Android/iOS هدف و بررسی crypto.subtle در WebView؛ تا قبل از آن پارامتر KDF قطعی نیست و implementation رمزگذاری شروع نمی‌شود.

---

## KAN-39 — طراحی Backup رمزگذاری‌شده (2026-12-18)

- سند طراحی دوزبانه ENCRYPTED_BACKUP_DESIGN.md اضافه شد؛ این مرحله فقط تصمیم معماری است و هیچ runtime code، dependency، schema، migration، Release یا داده کاربری را تغییر نداده است.
- قالب پیشنهادی یک encrypted container مستقل از BACKUP_FORMAT و BACKUP_SCHEMA_VERSION است؛ payload رمزگشایی‌شده همان JSON فعلی می‌ماند تا Import فایل‌های plaintext قدیمی بدون گذرواژه حفظ شود.
- پیشنهاد رمزنگاری: Argon2id v1.3 برای مشتق‌سازی کلید (پروفایل اولیه 19 MiB، دو iteration، parallelism=1، salt تصادفی 16 بایتی) و AES-256-GCM با IV تصادفی 12 بایتی و tag 128 بیتی؛ metadata header با AAD احراز اصالت می‌شود.
- پارامترهای Argon2id تا benchmark روی Web، کم‌توان‌ترین Android و iOS قطعی نیستند. پارامترهای KDF باید allowlist شوند تا فایل مخرب نتواند مصرف RAM/CPU را تحمیل کند.
- سقف plaintext فعلی 50 MiB حفظ می‌شود؛ encrypted JSON/Base64 سقف جداگانه اولیه 70 MiB و benchmark مصرف حافظه لازم دارد. اگر whole-buffer روی دستگاه کم‌حافظه مناسب نبود، قالب chunked باید پیش از پیاده‌سازی طراحی شود.
- Snapshotهای محلی و IndexedDB در این طرح رمزگذاری نمی‌شوند؛ این دو موضوع و مدیریت کلید محلی، کار مستقل آینده‌اند. گذرواژه گم‌شده recovery ندارد.
- **گام بعدی:** benchmark KDF و بررسی پشتیبانی crypto.subtle در WebViewهای Android/iOS/Desktop؛ سپس تثبیت پارامترها و پیاده‌سازی نسخه‌دار همراه با round-trip، wrong-passphrase، tamper، malformed/oversize و legacy-import tests. تا آن زمان پیاده‌سازی رمزگذاری آغاز نشده است.

---

## KAN-39 — آزمون مرورگر CSP وب تکمیل شد؛ بررسی هاست زنده باقی است (2026-12-18)

- PR #67 با squash در main ادغام شد؛ commit: fcdb726309b837550646eab139cf5f061350a94c.
- اجرای Web CSP Audit Artifact شماره 10، run 50293167988، با موفقیت کامل شد. روی build تولیدی وب دو آزمون مرورگر اجرا شد: ابتدا Content-Security-Policy-Report-Only و سپس همان سیاست در حالت Enforce، هر دو روی preview ایزوله CI.
- Playwright همه routeهای ثبت‌شده، درخواست‌های شبکه، ثبت و کنترل Service Worker و reload آفلاین را بررسی کرد؛ در هر دو حالت هیچ CSP violation و هیچ درخواست خارجی ثبت نشد.
- Shared Validation run 50293168021 موفق شد: typecheck، ESLint، unit/integration + coverage، architecture/database audit، native config و Browser E2E. Dependency Security Audit run 50293167971 و SBOM run 50293168061 نیز موفق شدند.
- برای جلوگیری از نیاز به unsafe-eval، Zod 4.6.7 با گزینه مستند jitless در آغاز برنامه پیکربندی می‌شود. سیاست کاندید script را به 'self' محدود می‌کند و برای script نه unsafe-inline و نه unsafe-eval دارد.
- Sonner 2.0.8 stylesheet ثابتی را در یک عنصر style تزریق می‌کند و React نیز style attribute پویا دارد؛ بنابراین سیاست آزمایش‌شده unsafe-inline را فقط در directiveهای style مجاز می‌کند. این یک مصالحه مستند است؛ اگر بعداً CSS Sonner استخراج و style attributeهای پویا حذف شوند، باید محدودتر شود.
- سیاست کاندید: default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; style-src-elem 'self' 'unsafe-inline'; style-src-attr 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; worker-src 'self'; manifest-src 'self'.
- Artifact 17226175192 دانلود و مستقل بررسی شد: 116 فایل در ZIP، فایل .htaccess حاضر و هر 115 رکورد SHA256SUMS معتبر؛ هیچ فایل مفقود یا hash نامعتبر وجود نداشت.
- مرز مهم: هدر فقط در preview ایزوله CI اعمال شد. هیچ deploy یا تغییر cPanel/psqh.ir انجام نشده و CSP روی سایت زنده فعال نیست. فایل public/.htaccess همچنان CSP ندارد؛ headerهای واقعی میزبان باید جداگانه بررسی شوند.
- گام بعدی: تأیید response headerهای واقعی psqh.ir و پیکربندی cPanel؛ سپس Report-Only روی هاست با روش پایش قابل اتکا و مرور واقعی Network/Console. Enforce روی سایت فقط پس از آن مرحله مجاز است. TM-04 و KAN-39 باز می‌مانند.

---

## KAN-39 — تأیید artifact واقعی Web/PWA پس از PR #65 (2026-12-18)

- PR #65 با squash در main ادغام شد؛ commit: `fff1f95e5368bced2f13da66b4e0c98fb1f39643`. تغییر workflow فقط پس از allowlist صریح فایل مخفی `dist/.htaccess`، گزینه `include-hidden-files: true` را فعال می‌کند.
- اجرای PR #65 برای Web CSP Audit Artifact و Shared Validation هر دو با نتیجه success پایان یافتند؛ Shared Validation شامل typecheck، ESLint، unit/integration + coverage، ممیزی معماری/دسترسی DB، اعتبارسنجی native config و Browser E2E بود.
- artifact ساخته‌شده از commit بررسی‌شده PR #65 (run `50244230544`, artifact `17202952857`) دانلود و بازبینی شد: 116 فایل داخل ZIP، از جمله `.htaccess` و `SHA256SUMS`.
- تمام 115 ورودی manifest با فایل‌های داخل ZIP تطبیق داده شد؛ 115/115 SHA-256 معتبر، بدون فایل مفقود یا hash نامعتبر.
- این artifact از build شاخه PR با همان commit تغییر workflow است؛ تأیید محتوای artifact و اصلاح workflow انجام شده، اما اجرای مستقل post-merge روی main هنوز در این checkpoint مشاهده نشده است.
- `.htaccess` موجود صرفاً rewrite/cache directives دارد و CSP/security headers اضافه نمی‌کند. هیچ deploy یا تغییر cPanel/psqh.ir انجام نشده و CSP نه Report-Only و نه Enforce فعال نشده است.
- گام بعدی: تکمیل inventory واقعی asset/originها، بررسی مسیرهای network و worker با DevTools، سپس آزمایش CSP Report-Only در محیط کنترل‌شده. اعمال Enforce فقط پس از رفع violationها و آزمون PWA/Service Worker مجاز است؛ TM-04 و KAN-39 باز می‌مانند.

---

## KAN-39 — ممیزی منبع‌های CSP وب پس از PR #61 (2026-12-18)

- PR #61 با موفقیت squash و در main ادغام شد: commit `3d5eff7cee4a1d26719a0c647d281e9384f12af0`؛ همه checkهای PR از جمله Shared Validation و Browser E2E سبز بودند. اجرای مستقل push پس از ادغام در فهرست workflowها مشاهده نشد.
- در `index.html` فقط bootstrap تم هم‌مبدأ `/theme-init.js` و entry ماژول `/src/main.tsx` دیده شد؛ bootstrap تم دیگر inline نیست.
- PWA با `vite-plugin-pwa` و Workbox ساخته می‌شود؛ ثبت Service Worker از `virtual:pwa-register` فقط در build تولیدی وب و خارج از Native Shell انجام می‌شود. Workbox از فایل‌های build cache می‌سازد و navigation fallback به `/index.html` دارد.
- Vazirmatn از بسته محلی `@fontsource-variable/vazirmatn` وارد CSS می‌شود؛ وابستگی runtime به Google Fonts از کد برنامه مشاهده نشد.
- ممیزی source نشان داد React inline style واقعی دارد (از جمله نمودارها، نوار پیشرفت و رنگ‌های پویا). بنابراین سیاست سخت‌گیرانه `style-src` بدون بازطراحی این موارد یا سازوکار nonce/hash سازگار، احتمالاً رابط را می‌شکند؛ افزودن شتاب‌زده `unsafe-inline` به‌عنوان راه‌حل نهایی پذیرفته نیست.
- URLهای خارجی مانند WhatsApp/Instagram در helperها برای لینک خروجی کاربر ساخته می‌شوند؛ این به‌تنهایی نیاز به `connect-src` خارجی را اثبات نمی‌کند. جست‌وجوی ایستا نیز جایگزین مشاهده Network در مرورگر نیست.
- `public/.htaccess` همچنان CSP/security header ندارد. پاسخ زنده cPanel و هدرهای واقعی هنوز تأیید نشده‌اند.
- **گام بعدی اجباری:** artifact واقعی `daftar-web-dist` را از build تولیدی بررسی کنیم؛ فهرست دقیق script/style/font/img/worker/connect و هر origin را از خروجی و DevTools ثبت کنیم؛ سپس Report-Only را در محیط کنترل‌شده آزمایش کنیم. تا آن زمان CSP enforce نشود و `TM-04` باز بماند.
- این ممیزی فقط source/configuration review است؛ build جدید، deploy روی cPanel یا آزمون مرورگر روی سایت زنده در این مرحله انجام نشده است.

---

## KAN-39 — ممیزی امنیتی کد و تصمیم رمزگذاری (2026-12-18)

- ممیزی ایستای XSS روی main در commit `f1cc0aa21b00f559028a5176670aa0644c5266ee`: جست‌وجوی sinkهای مستقیم DOM از جمله `dangerouslySetInnerHTML`، `innerHTML`، `outerHTML`، `insertAdjacentHTML` و `DOMParser` نتیجه‌ای نداشت؛ داده‌های متنی در JSX/React رندر می‌شوند. این نتیجه جایگزین penetration test نیست.
- شکاف مهم Web/PWA: `daftar/public/.htaccess` فعلاً فقط rewrite و cache policy دارد و CSP/security headers تعریف نکرده است. headerهای واقعی cPanel باید از محیط زنده بررسی و CSP production سازگار اعمال شود؛ تا آن زمان TM-04 باز است.
- ممیزی Native: یک فرمان سفارشی `save_file`؛ capability دسکتاپ محدود به `core:default`؛ capability Android شامل اعلان‌ها و خروج؛ پل Android فقط تغییر تم و بازکردن URLهای مجاز؛ Android release manifest فاقد INTERNET و دارای `allowBackup=false` است.
- allowlist navigation بیش‌ازحد وسیع برای `data:`، `blob:` و scheme عمومی `tauri:` در PR #60 اصلاح شد؛ PR با CI سبز در commit `8d9e4df` ادغام شد و تست‌های منفی برای این schemeها دارد.
- تصمیم رمزگذاری: در این مرحله هیچ migration یا رمزنگاری DB انجام نمی‌شود. ابتدا باید قالب Backup رمزگذاری‌شده با گذرواژه و backward-compatible طراحی شود؛ رمزگذاری DB به دلیل اثر بر index/search، قفل، مدیریت کلید و recovery نیازمند طراحی مستقل چندپلتفرمی است.
- گام‌های باز KAN-39: CSP وب و تأیید headerهای cPanel؛ طراحی و آزمون encrypted Backup؛ طرح رمزگذاری DB و بازیابی؛ آزمون نفوذ مستقل؛ بررسی iOS روی دستگاه واقعی؛ آزمون امنیت API/IDOR پس از فعال‌شدن Backend.
- هیچ build/release پلتفرمی در این ممیزی اجرا نشده است.

## تکمیل ممیزی metadata مجوزهای Android Gradle — 2026-12-17

- workflow مستقل Android Gradle audit با commit `de105ca6796a299482dacb179053efc8144d28bd` روی main اجرا شد و تمام 17 مرحله job با نتیجه success پایان یافت: [run 50163459167](https://github.com/payamsystem/DaftarKar-Private/actions/runs/50163459167).
- Artifact `daftarkar-android-gradle-audit-2-1` (شناسه `17167390832`) بررسی شد. SBOM شامل 233 component و inventory شامل 236 ردیف شواهد مجوز است؛ اختلاف 3 ردیفی ناشی از ثبت جداگانه چند اعلان مجوز برای بعضی componentهاست.
- از 236 ردیف: 195 ردیف دارای اعلان POM قابل نگاشت به شناسه SPDX هستند؛ 9 ردیف دارای نام/URL مجوز upstream هستند اما نگاشت قطعی SPDX ندارند و برای بازبینی باقی می‌مانند؛ 26 ردیف POM فاقد اعلان مجوزند؛ 6 ردیف نیز مؤلفه غیر Maven یا فاقد PURL هستند.
- موارد نیازمند بازبینی شامل Bouncy Castle Licence (سه مؤلفه)، مجوز سفارشی JDOM، LGPL 2.1 در JNA (دو مؤلفه)، MPL 1.1، BSD style و Eclipse Distribution License 1.0 است. این موارد عمداً به شناسه SPDX حدس‌زده‌شده تبدیل نشده‌اند.
- workflow اکنون script `.github/scripts/enrich_android_gradle_sbom.py` را اجرا می‌کند و SBOM غنی‌شده، CSV ردیف‌به‌ردیف و summary را به artifact اضافه می‌کند. با تغییر فایل‌های مرتبط روی main نیز خودکار اجرا می‌شود.
- این اجرا APK/AAB تولید نکرد، امضا یا انتشار فروشگاهی انجام نداد و مجوزهای حقوقی را تأیید نهایی نمی‌کند. 26 مورد بدون اعلان POM و 9 مورد نیازمند بررسی باید با فایل LICENSE/منبع upstream دقیق تطبیق داده شوند؛ نبود اعلان در POM به‌تنهایی اثبات نبود مجوز نیست.

**وضعیت مرحله:** استخراج dependency graph و جمع‌آوری metadata مجوزهای Android Gradle انجام شد؛ مرحله «تطبیق متن مجوزهای نامشخص و اعلان‌های قابل توزیع» همچنان باز است.
## ثبت مجوز اصلی پروژه — PR #52 ادغام شد (2026-12-17)

- مالک پروژه تأیید کرد که Payam System اختیار لازم برای انتشار کد اختصاصی دفترکار تحت GNU AGPL-3.0-or-later را دارد.
- PR #52 با روش squash در main ادغام شد؛ commit: `1e21bd25f7955ed691c5a98648080351e3db7c60`.
- فایل کامل `LICENSE` اضافه شد و شناسه `AGPL-3.0-or-later` در `daftar/src-tauri/Cargo.toml`، `daftar/package.json` و metadata بسته ریشه در `daftar/package-lock.json` ثبت/هماهنگ شد.
- بررسی‌های PR #52: SonarCloud Quality Gate، CodeQL، SBOM، Shared Validation، Codecov و تحلیل‌های Rust، JavaScript/TypeScript و Actions همگی موفق شدند. CodeRabbit طبق سیاست مخزن (کمتر از ۱۰ ستاره) بررسی خودکار انجام نداد.
- فایل مجوز در main و metadata بسته‌ها پس از ادغام دوباره بررسی شد. پس از ادغام، SBOM run 49932115039 و Shared Validation run 49932114906 هر دو با نتیجه success تأیید شدند. اجرای مستقل CodeQL روی commit ادغام در فهرست runهای بازگشتی دیده نشد؛ نتیجه سبز بررسی‌های CodeQL در خود PR جداگانه ثبت شده است.
- این مجوز فقط برای کد متعلق به پروژه است و مجوز وابستگی‌ها، فونت‌ها، آیکون‌ها، تصاویر یا سایر دارایی‌های ثالث را تغییر نمی‌دهد.
- پیش از انتشار عمومی باید متن منبع متناظر نسخه منتشرشده، اعلان‌های حقوقی رابط کاربری و تعهدات AGPL برای توزیع باینری و سرویس شبکه‌ای (از جمله بند ۱۳) بررسی و فراهم شوند. وضعیت زنده GitHub در 2026-12-17 نشان می‌دهد مخزن اکنون public است؛ برای هر باینری باید سورس متناظر همان نسخه با tag/commit دقیق قابل دسترس باشد.
- ممیزی متن مجوزهای upstream و تکمیل SBOM/license inventory همچنان باز است.

---

## ممیزی مجوزها پس از PR #52 — نتیجه موقت (2026-12-17)

- اجرای SBOM پس از ادغام PR #52 روی commit `1e21bd25f7955ed691c5a98648080351e3db7c60` موفق شد: [run 49932115039](https://github.com/payamsystem/DaftarKar-Private/actions/runs/49932115039). Artifact `daftarkar-sbom` با شناسه `17060087726` دریافت و بررسی شد.
- Shared Validation پس از ادغام موفق شد: [run 49932114906](https://github.com/payamsystem/DaftarKar-Private/actions/runs/49932114906). اجرای اعتبارسنجی مستندات با شماره 291 لغو شد، اما اجرای بعدی شماره 292 موفق شد: [run 49932182584](https://github.com/payamsystem/DaftarKar-Private/actions/runs/49932182584).
- بررسی‌های PR #52 شامل SonarCloud Quality Gate، CodeQL، SBOM، Shared Validation، Codecov و تحلیل‌های Rust، JavaScript/TypeScript و Actions موفق بودند. CodeRabbit طبق سیاست مخزن اجرا نشد. از خروجی‌های پس از ادغام، فقط SBOM و Shared Validation را سبز تأیید می‌کنیم؛ اجرای مستقل CodeQL روی commit ادغام در فهرست runهای بازگشتی دیده نشد.
- گزارش Rust اکنون 479 ردیف دارد: 478 وابستگی و بسته ریشه `daftar`؛ هر 479 ردیف metadata مجوز دارد و مجوز بسته ریشه `AGPL-3.0-or-later` است. این گزارش متن مجوزهای upstream را جمع‌آوری نمی‌کند.
- پنج crate با MPL-2.0 شناسایی شدند. `option-ext@0.2.0` از مسیر `dirs-sys@0.5.0` و `dirs@7.0.0` به Tauri می‌رسد و در کد XDG برای Unix به‌جز macOS/iOS استفاده می‌شود؛ بنابراین برای بسته‌های Linux و Android وابستگی runtime-relevant است و باید در artifact هر پلتفرم تأیید و منبع/اعلان MPL آن به دریافت‌کننده معرفی شود. چهار مورد دیگر (`cssparser`، `cssparser-macros`، `dtoa-short`، `selectors`) از مسیر `dom_query` و feature ساخت Tauri وارد graph می‌شوند و در بررسی فعلی build-time محسوب می‌شوند.
- MPL-2.0، AGPL-3.0 و نسخه‌های بعدی را در تعریف Secondary License خود می‌گنجاند؛ در فایل‌های upstream بررسی‌شده اعلان Exhibit B ناسازگاری دیده نشد. این سازگاری، تعهدهای اطلاع‌رسانی و دسترسی به منبع MPL را حذف نمی‌کند.
- CycloneDX: 568 component؛ 504 مورد فاقد metadata مجوز هستند که شامل 478 وابستگی Cargo، یک بسته ریشه Rust، 17 ارجاع Actions و 8 فایل محلی است. SPDX: 561 package و 498 مورد `NOASSERTION`. ابزار SPDX مجوز بسته ریشه Rust را تشخیص نداده، هرچند گزارش مستقل Cargo آن را ثبت کرده است.
- عبارت‌های چندمجوزی نیز تفکیک شدند: `brotli@9.0.0` وابستگی runtime فشرده‌سازی Tauri است و هر دو متن BSD-3-Clause و MIT لازم‌اند؛ `dpi@0.1.2` از مسیر Tao استفاده می‌شود و با feature پیش‌فرض `std` فقط بخش Apache-2.0 آن وارد binary می‌شود؛ `unicode-ident@1.0.26` build-time است و برای کد آن MIT انتخاب شده و Unicode-3.0 برای داده‌ها حفظ می‌شود؛ `r-efi@5.3.0/6.0.0` فقط برای backend هدف UEFI است و در artifactهای فعلی دفترکار انتظار نمی‌رود. جزئیات و منابع در `THIRD_PARTY_NOTICES.md` آمده است.
- ممیزی npm: هر 673 بسته metadata مجوز دارد؛ از 62 مورد production، 56 مورد MIT و بقیه شامل Vazirmatn با OFL-1.1، Tauri API/Notification با انتخاب MIT، Dexie با Apache-2.0، Lucide با ISC به‌علاوه MIT برای آیکون‌های Feather و tslib با 0BSD هستند. هیچ GPL/LGPL/AGPL/MPL در طبقه‌بندی production دیده نشد؛ 24 ورودی MPL مربوط به lightningcss و بسته‌های پلتفرمی آن dev-only هستند. متن و copyright notice تمام بسته‌های MIT و بسته‌بندی نهایی اعلان‌ها هنوز باید تکمیل شود.
- inventory اولیه 35 فایل تصویری مخزن تکمیل شد: بنر SVG، favicon، دو آیکون PWA، 16 فایل آیکون Tauri و 15 آیکون launcher تولیدشده Android؛ فونت برنامه از Vazirmatn با OFL-1.1 تأمین می‌شود. منبع آن‌ها به‌عنوان دارایی پروژه ثبت شد؛ هش/تطبیق مشتق‌ها و تاریخچه منشأ هنوز بررسی نشده است.
- 17 رکورد GitHub Actions پس از حذف تکرارها 12 مرجع یکتا از 8 مخزن هستند؛ مجوزهای upstream آن‌ها بررسی شد (7 MIT و یک Apache-2.0) و چهار مرجع tag-based هنوز باید به SHA کامل pin شوند. تولید Gradle dependency lock/SBOM و بررسی SDK/NDK و artifactهای واقعی همچنان لازم است.
- Android Gradle inventory اولیه انجام شد: Gradle 9.6.1، AGP 9.3.1 و Kotlin Gradle Plugin 2.2.10؛ پنج dependency مستقیم runtime با Apache-2.0 و سه dependency تست (JUnit با EPL-1.0 و AndroidX test با Apache-2.0) شناسایی شدند. Tauri 2.12، `gen/android` را با `tauri android init` تولید می‌کند و قالب جدید آن Gradle 9/Kotlin 2/targetSdk 37 دارد.
- PR #53 یک workflow دستی Android-only برای استخراج dependency graph و SBOM Gradle اضافه می‌کند؛ Shared Validation تا این لحظه همه مراحل تا قبل از Browser E2E را سبز کرده و E2E در حال اجراست. SonarCloud هنوز Security Rating C را گزارش می‌کند؛ طبق تصمیم قبلی این بدهی امنیتی جداگانه پیگیری می‌شود و تا تکمیل CI اصلی PR ادغام نمی‌شود.
- Android app روی compile/target API 37 و min API 24 است. workflow قبلی اشتباهاً SDK 37 را از کانال Canary می‌گرفت؛ اصلاح به بسته پایدار platforms;android-37 در شاخه release/android-stable-sdk-aab-2026-12 آماده شده و تا اجرای موفق workflow هنوز تأیید اجرایی نشده است. حداقل Google Play از 31 اوت 2026، API 36 است؛ API 37 همچنین آزمون رفتارهای صفحه بزرگ/تاشو را لازم می‌کند. جزئیات و منابع در `THIRD_PARTY_NOTICES.md` ثبت شده‌اند.
- بررسی امنیت زنجیره تأمین Android نیز چند مورد دارد: cargo-ndk بدون نسخه دقیق نصب می‌شود، Rust در workflow تولیدی روی stable متحرک است، Gradle Wrapper checksum ندارد و چهار action هنوز tag-based هستند. این موارد در `THIRD_PARTY_NOTICES.md` ثبت شدند؛ اصلاح workflow تولیدی باید جداگانه و پس از تطبیق با ابزارهای آخرین build موفق انجام شود.
- ارائه مجوزها به کاربر نهایی هنوز انجام نشده: صفحه About و بسته‌های توزیع به اعلان‌های مصرف‌کننده‌محور متصل نیستند. فایل ریشه `THIRD_PARTY_NOTICES.md` گزارش ممیزی است، نه notices نهایی. باید متن‌ها و اعلان‌های لازم در همه بسته‌های Web/PWA، Windows، Linux و Android (و بعداً macOS/iOS) قرار بگیرند و از بخش «درباره دفترکار» قابل مشاهده باشند. مخزن GitHub اکنون طبق وضعیت زنده API عمومی است؛ بنابراین می‌توان از URL مخزن و نسخه‌های tag/commit برای دسترسی به Corresponding Source استفاده کرد. بااین‌حال باید مطمئن شویم سورس متناظر دقیق هر باینری منتشرشده، از جمله تغییرات همان نسخه، در دسترس دریافت‌کنندگان قرار دارد.
- inventory دارایی‌ها: Vazirmatn به‌صورت محلی با OFL-1.1 و Lucide با ISC به‌علاوه MIT/Feather استفاده می‌شوند؛ favicon، بنر و آیکون اعلان Android برداری و متعلق به پروژه‌اند. منشأ فایل‌های binary آیکون PWA/دسکتاپ هنوز تأیید نشده است. صفحه دانلود عمومی سایت Google Fonts را از دامنه ثالث بارگذاری می‌کند؛ بهتر است فونت روی دامنه خودمان میزبانی یا در سیاست حریم خصوصی سایت توضیح داده شود.
- جزئیات فنی، زنجیره وابستگی و منابع در فایل ریشه `THIRD_PARTY_NOTICES.md` ثبت شده‌اند.

**وضعیت:** پس از ادغام PR #52، تولید SBOM و Shared Validation سبز است و metadata مجوز بسته ریشه اصلاح شده؛ اما inventory متن مجوزها و اعلان‌های ثالث هنوز کامل یا آماده انتشار نیست. در این مرحله build اپلیکیشن یا انتشار جدیدی اجرا نشده است.

---

## تأیید اجرای پس از ادغام PR #50 — سبز (2026-12-17)

- اجرای SBOM روی commit ادغام `e04ddc0e7d05ae817c7db436c68f57013c156244` با موفقیت کامل شد؛ job تولید SPDX، CycloneDX و inventory مجوزهای Rust موفق بود.
- Shared Validation پس از ادغام با موفقیت کامل شد؛ هر دو job مربوط به Classify changes و Shared code validation موفق بودند.
- Push on main نیز موفق شد؛ هر سه تحلیل CodeQL برای JavaScript/TypeScript، Rust و GitHub Actions موفق بودند.
- بنابراین سه اجرای پس از ادغام PR #50 همگی **سبز و completed/success** هستند. این نتیجه فقط CI و تولید گزارش را تأیید می‌کند؛ تکمیل حقوقی inventory مجوزها یا رفع رتبه امنیتی C در SonarCloud را اثبات نمی‌کند.

---

## به‌روزرسانی SBOM و فهرست مجوزهای Rust — PR #50 ادغام شد (2026-12-17)

- PR #50 با روش squash در شاخه `main` ادغام شد؛ commit ادغام: `e04ddc0e7d05ae817c7db436c68f57013c156244`.
- Workflow مستقل `.github/workflows/sbom.yml` اکنون با تغییر فایل‌های وابستگی در Pull Request نیز اجرا می‌شود و گزارش `rust-dependency-licenses.json` را کنار SPDX و CycloneDX تولید می‌کند؛ نیازی به build اپلیکیشن یا build همه پلتفرم‌ها نیست.
- اجرای موفق PR #50: SBOM و Shared Validation سبز، CodeQL سبز و Codecov سبز. CodeRabbit به‌علت سیاست مخزن با کمتر از ۱۰ ستاره بررسی خودکار نکرد.
- بررسی SonarCloud در این PR همچنان Quality Gate را با **Security Rating = C (حداقل موردنیاز A)** ناموفق اعلام کرد. این مانع به‌عنوان استثنای باز و نیازمند بررسی جداگانه ثبت می‌شود؛ ادغام PR به معنی رفع یا تأیید امنیتی این مورد نیست.
- Artifact واقعی بررسی شد: `rust-dependency-licenses.json` شامل 479 ردیف است: 478 وابستگی Rust با مقدار license اعلام‌شده و یک ردیف برای بسته ریشه `daftar` که فیلد license آن خالی است. در این گزارش 22 عبارت/شناسه مجوز متمایز دیده شد.
- این خروجی metadata اعلام‌شده crateهاست، نه متن مجوزها یا ممیزی حقوقی. فیلد `license_file` برای همه ردیف‌ها خالی است؛ بنابراین متن مجوزهای upstream، مجوزهای چندگانه/استثناها، مجوز دارایی‌ها و وابستگی‌های npm/Android/Actions همچنان باید جداگانه بررسی شوند.
- اقدام بعدی: تعیین و ثبت مجوز صحیح بسته ریشه `daftar` بر اساس تصمیم مالکیت/انتشار پروژه (بدون حدس)، بررسی متن مجوزهای crateها و تکمیل inventory همه اکوسیستم‌ها؛ سپس ارزیابی سازگاری و انتشار.
- اجرای پس از ادغام روی main برای SBOM، Shared Validation و Push on main همگی با وضعیت `completed / success` تأیید شدند (runهای 49921831152، 49921831053 و 49921829963).

**وضعیت:** تولید خودکار inventory مجوزهای اعلام‌شده Rust پیاده‌سازی و PR آن ادغام شده است؛ اما SBOM/license inventory هنوز کامل و release-ready نیست.

---

## اطلاعات من و نگهداری امن اطلاعات شخصی — پیشنهاد محصول ثبت‌شده (2026-12-17)

هدف: فراهم‌کردن بخشی مستقل و ساده با عنوان **«اطلاعات من»** برای نگهداری اطلاعات شخصی مهمی که کاربر مرتب به آن‌ها نیاز دارد؛ بدون مخلوط‌کردن این اطلاعات با اسناد و فایل‌های بایگانی. این قابلیت یک پیشنهاد برای آینده است و هنوز در برنامه پیاده‌سازی نشده است.

### دامنه اطلاعات
- **مشخصات هویتی:** مانند شماره ملی، تاریخ تولد و اطلاعات ضروری مدارک هویتی.
- **کارت‌ها و حساب‌ها:** مانند شماره کارت، شماره شبا و شماره حساب.
- **نشانی‌ها:** مانند نشانی خانه/محل کار و کد پستی؛ امکان نگهداری چند نشانی با عنوان مشخص.
- **بیمه و مدارک:** مانند شماره بیمه، گواهینامه و گذرنامه.
- **اطلاعات دلخواه:** امکان افزودن عنوان و مقدار سفارشی برای اطلاعاتی که در دسته‌های پیش‌فرض نیستند.

### تجربه کاربری پیشنهادی
- دسته‌بندی روشن، جست‌وجوی سریع و امکان افزودن/ویرایش/حذف اطلاعات.
- کپی‌کردن کنترل‌شده مقدار با یک اقدام ساده؛ نمایش ماسک‌شده اطلاعات حساس و آشکارسازی فقط با اقدام آگاهانه کاربر.
- پشتیبانی از چند کارت، حساب یا نشانی و عنوان دلخواه برای تشخیص آن‌ها.
- امکان علامت‌گذاری موارد پراستفاده و پیوند دادن هر رکورد به تصویر یا فایل مدرک در بخش «اسناد و بایگانی»؛ فایل‌ها و اطلاعات نباید بی‌دلیل تکرار یا دو نسخه مستقل و ناسازگار پیدا کنند.
- تاریخ آخرین ویرایش و امکان پشتیبان‌گیری/بازیابی مطابق سیاست امن Backup برنامه.

### امنیت و حریم خصوصی — الزام حیاتی
- داده‌های حساس باید در حالت ذخیره‌شده رمزگذاری شوند؛ اتکا به مخفی‌کردن فیلد در رابط کاربری یا رمزگذاری ساده/اختصاصیِ بدون بازبینی امنیتی کافی نیست.
- دسترسی به بخش می‌تواند با قفل جداگانه و احراز هویت مجدد محافظت شود؛ اثر انگشت/بیومتریک فقط در پلتفرم‌هایی که API رسمی و امن آن را پشتیبانی می‌کنند و با روش جایگزین امن.
- شماره ملی، کارت، شبا و سایر مقادیر حساس به‌صورت پیش‌فرض کامل نمایش داده نشوند؛ کپی و آشکارسازی باید آگاهانه باشد و در دستگاه‌های مشترک از افشای ناخواسته جلوگیری شود.
- اطلاعات این بخش بدون رضایت صریح کاربر به سرویس ابری، ابزار تحلیل، گزارش خطا یا مدل هوشمند ارسال نشوند. لاگ‌ها نباید مقدار حساس را ثبت کنند.
- رمزها، رمز یک‌بارمصرف، PIN و اطلاعات ورود حساب‌ها در دامنه این قابلیت نیستند؛ دفترکار نباید بدون طراحی و ممیزی تخصصی به‌عنوان password manager معرفی شود.
- رفتار Backup/Export، حذف، بازیابی، همگام‌سازی آینده و انتقال بین دستگاه‌ها باید از ابتدا در مدل تهدید و طراحی رمزنگاری لحاظ شود؛ رمزگذاری پایگاه داده به‌تنهایی همه خطرها (مانند دستگاه باز و نشست فعال یا فایل خروجی) را حل نمی‌کند.

### بررسی فنی پیش از پیاده‌سازی
- **Tauri Stronghold** به‌عنوان گزینه رسمی و مرتبط برای مخزن رمزگذاری‌شده بررسی شود. مستندات افزونه نمونه‌هایی برای بارگذاری مخزن، Store قابل‌خواندن برای داده‌های برنامه و Vault برای اسراری که نباید مستقیماً خوانده شوند ارائه می‌کنند.
- **Tauri Biometric** نیز برای احراز هویت بیومتریک در Android و iOS گزینه‌ای برای بررسی است؛ بیومتریک به‌تنهایی جایگزین رمزنگاری داده یا مدیریت امن کلید نیست.
- جدول پشتیبانی رسمی افزونه‌ها برای Stronghold، Windows/macOS/Linux را تا حدی پشتیبانی‌شده و Android/iOS را نامشخص/آزمایش‌نشده نشان می‌دهد؛ بنابراین سازگاری شش پلتفرم دفترکار نباید فرض شود.
- پیش از انتخاب فناوری، نسخه و API جاری، وضعیت نگهداری پروژه، محدودیت هر سیستم‌عامل، روش تولید/نگهداری/بازیابی کلید، مشتق‌سازی کلید از رمز کاربر، نمک تصادفی و مقاوم در برابر حمله، قفل خودکار، رفتار پس‌زمینه، پشتیبان‌گیری و مهاجرت داده با مستندات رسمی و Context7 بررسی شود.
- نمونه مستندات با کلید/نمک ثابت صرفاً آموزشی است و نباید عیناً در محصول استفاده شود. طراحی تولیدی باید توسط بازبینی امنیتی مستقل تأیید شود.
- برای Web/PWA باید راهکار جداگانه و محدودیت مرورگرها بررسی شود؛ Stronghold یا قابلیت native را نباید بدون اثبات سازگاری به وب تعمیم داد.

### معیارهای پذیرش و اولویت
- داده حساس در فایل پایگاه داده، فایل‌های موقت، لاگ، گزارش خطا و خروجی‌ها بدون حفاظت مناسب افشا نشود.
- قفل/بازکردن، زمان بی‌کاری، خروج از برنامه، قطع برق/کرش، تغییر یا فراموشی رمز، بازیابی Backup و انتقال دستگاه آزمون شوند.
- روی هر پلتفرم هدف، رمزنگاری و بازیابی واقعی با آزمون دستگاه انجام شود؛ موفقیت build یا CI به‌تنهایی کافی نیست.
- مجوزها حداقلی، رضایت کاربر روشن، کپی/نمایش قابل‌کنترل و دسترس‌پذیری فارسی/RTL رعایت شود.
- ابتدا ممیزی امکان‌پذیری و طراحی امنیتی انجام شود؛ سپس نمونه محدود و آزمون‌پذیر ساخته شود و تنها پس از بازبینی امنیتی به داده واقعی کاربر برسد.
- این قابلیت پس از موانع اصلی انتشار، SBOM و تکمیل license inventory و مدارک فروشگاه‌ها در برنامه محصول بررسی شود و نباید کارهای ضروری انتشار را عقب بیندازد.

**وضعیت:** مالک در 2026-12-17 درخواست ثبت این پیشنهاد را داد. این ثبت صرفاً مستندسازی چشم‌انداز است؛ هیچ صفحه، جدول پایگاه داده، رمزنگاری، افزونه Tauri، مجوز، کد اجرایی یا آزمونی اضافه/تغییر نشده و هیچ قابلیت ذخیره امنی در نسخه فعلی ادعا نمی‌شود.

---

## یکپارچگی با سیستم‌عامل‌ها و برنامه‌های دیگر — چشم‌انداز آینده مورد تأیید مالک (2026-12-17)

هدف: دفترکار علاوه بر کارکرد مستقل و آفلاین‌محور، با اجازه و کنترل کاربر بتواند با قابلیت‌های بومی سیستم‌عامل و برنامه‌های دیگر **به‌صورت دوطرفه** تبادل اطلاعات کند. این محور یک برنامه معماری و محصول مستقل است؛ فهرست زیر چشم‌انداز است، نه ادعای پشتیبانی فعلی یا تعهد به اجرای هم‌زمان.

### دامنه یکپارچگی‌های بومی

- **Android:** اعلان‌های سیستم؛ هشدار/زنگ واقعی در صورت پشتیبانی API و مجوزهای لازم؛ تقویم و یادآورها؛ مخاطبین؛ ابزارک‌ها؛ Share Sheet و دریافت متن/لینک/تصویر؛ انتخاب فایل؛ میان‌برها و بازکردن مستقیم صفحه مرتبط (deep links)؛ استفاده از قابلیت‌های صوتی سیستم در صورت دسترس‌پذیری.
- **Windows:** اعلان‌های بومی و بازکردن مورد مرتبط؛ تقویم‌ها و ارائه‌دهندگان سازگار؛ هشدارها در حد APIهای قابل‌دسترسی؛ اشتراک‌گذاری/دریافت محتوا و فایل؛ میان‌برها، اجرای سریع و در صورت امکان ابزارک یا راهکار معادل.
- **Linux:** اعلان‌های دسکتاپ؛ یکپارچگی تقویم با سرویس‌ها/محیط‌های سازگار؛ بازکردن فایل با برنامه پیش‌فرض؛ میان‌برها، اشتراک‌گذاری و دریافت محتوا. تفاوت توزیع‌ها و محیط‌هایی مانند GNOME و KDE باید مستند و آزموده شود.
- **macOS و iOS:** اعلان‌ها؛ Apple Calendar و Reminders؛ مخاطبین؛ ابزارک‌ها در نسخه‌های پشتیبانی‌شده؛ Share Sheet، Shortcuts، فایل‌ها و لینک‌های مستقیم.
- **Web/PWA:** اعلان وب و نصب‌پذیری فقط در مرورگرها/سیستم‌هایی که پشتیبانی می‌کنند؛ Web Share، انتخاب/دریافت فایل و قابلیت‌های استاندارد وب با تشخیص محدودیت مرورگر. نباید قابلیت بومی موبایل/دسکتاپ به‌اشتباه برای وب وعده داده شود.

### تبادل دوطرفه با سرویس‌ها و برنامه‌های بیرونی

- تقویم‌ها: Google Calendar، Microsoft Outlook Calendar و سرویس‌های سازگار با CalDAV؛ واردکردن رویداد و تغییرات به دفترکار و ارسال رویداد/قرار از دفترکار به سرویس بیرونی، با انتخاب تقویم و جهت همگام‌سازی.
- ایمیل: در مراحل بعد اتصال مجاز برای تبدیل ایمیل به کار، پیوند ایمیل با فرد/کار و نگهداری پیوست؛ دسترسی فقط به محدوده و مجوزی که کاربر انتخاب کرده است.
- فضای ذخیره‌سازی: Google Drive، OneDrive و سرویس‌های سازگار؛ انتخاب، واردکردن، خروجی‌گرفتن یا پیوند فایل‌ها بدون وابستگی قابلیت‌های پایه دفترکار به سرویس ابری.
- پیام‌رسان‌ها: اشتراک‌گذاری دستی کار، یادداشت، پیوند یا اطلاعات تماس از طریق سازوکار Share سیستم؛ خواندن پیام‌های خصوصی یا دسترسی پنهانی به پیام‌رسان‌ها جزو این چشم‌انداز نیست.
- چاپگر و اسناد: چاپ از سیستم‌عامل و تولید/ذخیره PDF و قالب‌های خروجی مناسب؛ Excel برای داده‌های جدولی در موارد لازم.
- قابلیت‌های عمومی: دریافت محتوا از برنامه‌های دیگر، ارسال محتوا به آن‌ها، میان‌برها و فرمان‌های سریع، اجرای خودکار با ورود کاربر فقط با رضایت او، لینک مستقیم برای بازکردن فرد/کار/یادداشت مشخص، و اتصال به دستیارها/قابلیت‌های صوتی سیستم در صورت پشتیبانی.

### تجربه کاربری و کنترل اتصال‌ها

- بخش تنظیمات با نام ساده **«اتصال به برنامه‌های دیگر»** برای مشاهده اتصال‌ها، وضعیت، مجوزها، داده‌های قابل‌خواندن/ارسال، آخرین همگام‌سازی و قطع دسترسی.
- هر اتصال باید مستقل، اختیاری و قابل لغو باشد؛ مجوز حداقلی و توضیح روشن پیش از درخواست مجوز ارائه شود.
- کاربر بتواند برای هر نوع داده و هر سرویس، دریافت، ارسال یا هر دو را جداگانه انتخاب کند؛ همگام‌سازی دوطرفه پیش‌فرض و اجباری نباشد.
- تعارض، حذف، تکرار و تغییر هم‌زمان باید با شناسه پایدار، قواعد مالکیت/نسخه و سیاست روشن حل شود؛ حذف در یک سرویس نباید بدون قاعده و تأیید باعث حذف ناخواسته در سرویس دیگر شود.
- زمان آخرین تبادل، خطاها، داده‌های در انتظار و امکان تلاش دوباره باید به زبان ساده نمایش داده شود. قطع اتصال نباید داده محلی را حذف کند.
- اعلان عادی با هشدار/زنگ واقعی متفاوت است؛ محدودیت‌های مجوز، Doze/background execution، Focus/Do Not Disturb و سیاست هر سیستم‌عامل باید صادقانه توضیح داده و آزموده شود. هیچ هشدار بحرانی بدون تضمین فنی نباید «قطعی» معرفی شود.
- هر قابلیت باید روش جایگزین درون برنامه‌ای داشته باشد تا نبود API، مجوز یا برنامه مقصد مانع استفاده از دفترکار نشود.

### اصول معماری، امنیت و آفلاین

- ایجاد یک لایه/مرکز یکپارچه‌سازی مشترک در منطق محصول و adapter جداگانه برای API و محدودیت هر پلتفرم؛ از پراکندگی منطق اتصال در صفحه‌ها و ماژول‌های تجاری پرهیز شود.
- دفترکار مرجع مستقل داده‌های خود باقی بماند (Local-first). عملیات اصلی، مشاهده و ثبت اطلاعات باید بدون اینترنت ادامه یابد؛ صف تبادل می‌تواند تغییرات مجاز را تا اتصال بعدی نگه دارد.
- همگام‌سازی بیرونی با Sync داخلی چنددستگاهی دفترکار یکی نیست؛ قراردادها، وضعیت‌ها و تعارض‌های این دو باید جدا و روشن طراحی شوند.
- استفاده از API رسمی و مجاز، OAuth/مجوزهای امن در موارد لازم، نگهداری امن tokenها در مخزن امن سیستم‌عامل، حداقل‌سازی داده، رمزنگاری انتقال و ثبت رویدادهای لازم بدون ذخیره محتوای حساس غیرضروری.
- رضایت آگاهانه، امکان لغو و حذف اتصال، سیاست نگهداری داده، مدیریت خطا و محدودیت نرخ/سهمیه سرویس‌ها باید بخشی از طراحی باشد. اطلاعات شخصی بدون اجازه صریح به سرویس ابری یا مدل هوشمند ارسال نشود.
- طراحی برای شش هدف محصول: Web/PWA، Windows، Linux، Android، macOS و iOS؛ هر مورد باید ماتریس پشتیبانی واقعی و محدودیت نسخه/سیستم‌عامل داشته باشد.

### فازبندی پیشنهادی

1. **ممیزی و زیرساخت:** بررسی سورس و قابلیت‌های موجود، تعیین APIهای واقعی هر پلتفرم، ماتریس امکان‌پذیری، مدل مجوز و قرارداد داده؛ بدون تغییر شتاب‌زده در runtime.
2. **پایه بومی:** اعلان‌های سیستم، بازکردن مستقیم مورد مرتبط، دریافت/اشتراک‌گذاری متن و فایل و ثبت وضعیت مجوزها؛ ابتدا برای پلتفرم‌های اولویت‌دار پس از موانع انتشار.
3. **تقویم و یادآوری:** ایجاد/دریافت رویداد، به‌روزرسانی و لغو دوطرفه؛ سپس بررسی هشدار/زنگ واقعی و محدودیت‌های سیستم‌عامل.
4. **افراد و فایل‌ها:** واردکردن/پیوند مخاطبین، انتخاب و تبادل فایل و پیوست‌ها، با کنترل تکراری‌ها و مجوزها.
5. **سرویس‌های بیرونی:** اتصال تقویم‌های ابری، ایمیل و فضای ذخیره‌سازی، هرکدام به‌صورت مستقل و با دامنه مجوز محدود.
6. **تجربه پیشرفته:** ابزارک‌ها، میان‌برها، اجرای خودکار اختیاری، چاپ و خودکارسازی‌های بیشتر؛ بر اساس امکان‌پذیری هر پلتفرم.
7. **تکمیل و گسترش:** آزمون سازگاری نسخه‌ها، بازیابی پس از قطع اتصال، تعارض‌ها، لغو مجوز و رفتار آفلاین؛ سپس گسترش تدریجی به سایر پلتفرم‌ها.

### معیارهای پذیرش

- ماتریس قابلیت به تفکیک سیستم‌عامل/نسخه/مرورگر و وضعیت «پشتیبانی‌شده، محدود، یا پشتیبانی‌نشده» منتشر شود.
- آزمون رفت‌وبرگشت ایجاد، ویرایش و حذف/لغو برای هر نوع اتصال و سیاست تعارض انجام شود.
- قطع اینترنت، قطع مجوز، انقضای اعتبار اتصال، نصب‌نبودن برنامه مقصد و شکست API نباید موجب از دست‌رفتن داده محلی شود.
- جلوگیری از رویداد/مخاطب تکراری، ثبت وضعیت تبادل، retry امن و امکان بازیابی/لغو عملیات لازم باشد.
- آزمون واقعی روی دستگاه/سیستم‌عامل هدف انجام شود؛ CI یا build موفق به‌تنهایی اثبات یکپارچگی بومی نیست.
- مجوزها، حریم خصوصی، امنیت token، دسترس‌پذیری، فارسی و RTL، ماوس/صفحه‌کلید/لمس و روش جایگزین بررسی شوند.

### وضعیت و اولویت

- مالک، دامنه کامل یکپارچگی‌ها و تبادل **دوطرفه** را در 2026-12-17 تأیید کرد.
- این بخش فعلاً فقط چشم‌انداز و برنامه آینده است؛ به معنی وجود اتصال‌های فوق، فعال بودن آن‌ها یا انجام آزمون نیست.
- اجرای آن پس از عبور از موانع اصلی انتشار و ممیزی کد/پلتفرم‌ها برنامه‌ریزی شود؛ کارهای ضروری انتشار Android، SBOM و license inventory و مدارک فروشگاه‌ها مقدم‌اند.
- پیش از هر پیاده‌سازی، قابلیت فعلی و API رسمی با مستندات به‌روز (از جمله Context7 در موارد مرتبط) بررسی، اثر بر معماری و داده سنجیده و فقط track لازم ساخته/آزموده شود. هیچ build همه‌پلتفرمی صرفاً برای ثبت این چشم‌انداز لازم نیست.


> **برنامه آینده — طراحی رابط کاربری و تجربه کاربری (UI/UX) — 2026-12-17:**
>
> - اتصال ابزارهای **MagicPath** و **Figma** در زمان ورود پروژه به مرحله بازطراحی UI/UX برنامه‌ریزی شده است؛ این ابزارها هنوز به حساب متصل نشده‌اند و طراحی/پیاده‌سازی جدیدی با آن‌ها انجام نشده است.
> - **MagicPath:** برای اکتشاف سریع ایده‌ها، ساخت و مقایسه نمونه‌های اولیه تعاملی و بررسی مسیرهای کاربر.
> - **Figma:** برای تثبیت طرح منتخب، طراحی Design System، رنگ‌ها، تایپوگرافی، اجزای مشترک و تحویل مشخصات قابل پیاده‌سازی.
> - دامنه طراحی: تجربه یکپارچه در Web/PWA، دسکتاپ و موبایل؛ پشتیبانی کامل از فارسی و RTL، نمایش واکنش‌گرا، حالت روشن/تاریک، دسترس‌پذیری و حفظ هویت بصری DaftarKar / Payam System.
> - **قابلیت Drag & Drop (کشیدن و رها کردن):** به‌عنوان بهبود تجربه کاربری در فاز طراحی و توسعه UI/UX بررسی و مرحله‌ای پیاده‌سازی شود؛ شروع پیشنهادی با مرتب‌سازی کارت‌های داشبورد و فهرست کارها/یادداشت‌ها، سپس در صورت نیاز انتقال کار بین وضعیت‌ها و جابه‌جایی زمان‌بندی در تقویم است. این قابلیت نباید تنها راه انجام عملیات باشد؛ کنترل‌های معمولی و دسترس‌پذیر نیز حفظ شوند.
> - **زبان ساده و نام‌گذاری فارسی در رابط کاربری:** متن قابل‌مشاهده برای کاربر باید با واژه‌های روزمره و روشن نوشته شود؛ از اصطلاحات فنی یا انگلیسی مانند «Task/تسک»، «Dashboard» و «Drag & Drop» در عنوان‌ها و دکمه‌ها استفاده نشود، مگر جایی که واقعاً لازم باشد و معادل فارسی هم کنار آن بیاید.
> - واژه‌های پیشنهادی برای طراحی: **Dashboard → خانه**؛ **Task → کار / کارها**؛ **Tasks & Planning → کارها و برنامه‌ریزی**؛ **Contacts/Customers → افراد** (مشتری، همکار، دوست و مانند آن نوع یا ویژگی یک فرد است، نه لزوماً بخش جداگانه)؛ **Notes → یادداشت‌ها**؛ **Finance → امور مالی**؛ **Archive & Documents → بایگانی و اسناد**؛ **Settings → تنظیمات**؛ **Reminder → یادآوری**؛ **Drag & Drop → کشیدن و رها کردن** (در متن راهنما، نه الزاماً عنوان یک بخش).
> - **پروژه‌ها:** عنوان مستقل «پروژه‌ها» ممکن است برای بخشی از کاربران مبهم یا اداری باشد؛ گزینه ساده‌تر برای بررسی، «کارهای چندمرحله‌ای» یا نمایش آن‌ها به‌عنوان زیرمجموعه‌ای از «کارها و برنامه‌ریزی» است. نام نهایی پس از بررسی قابلیت‌های واقعی برنامه انتخاب شود.
> - **ساختار پیشنهادی ناوبری:** خانه؛ کارها و برنامه‌ریزی؛ افراد؛ یادداشت‌ها؛ امور مالی؛ بایگانی و اسناد؛ تنظیمات. بخش‌ها و زیرمنوها باید با امکانات واقعی موجود تطبیق داده شوند؛ مشتریان و پروژه‌ها بدون دلیل روشن به گزینه‌های اصلی سایدبار تبدیل نشوند.
> - **قاعده نگارش:** جمله‌های کوتاه، فعل‌های آشنا و دستورهای روشن به‌کار بروند؛ از واژه‌هایی مثل «مدیریت»، «اطلاعات و ارتباطات» یا اصطلاحات تخصصیِ مبهم به‌عنوان عنوان عمومی پرهیز شود. اگر اصطلاح فنی اجتناب‌ناپذیر است، توضیح ساده فارسی آن در همان‌جا ارائه شود.
> - **وضعیت:** این‌ها تصمیم‌ها و پیشنهادهای محصول برای فاز بازطراحی UI/UX هستند؛ هنوز تغییر نام در کد یا رابط برنامه انجام نشده و پیش از اجرا باید فهرست واقعی صفحه‌ها، قابلیت‌ها و ترجمه‌های فعلی بررسی و با مالک بازبینی شود.
> - **الزامات پذیرش Drag & Drop:** ذخیره پایدار ترتیب و تغییرات، پشتیبانی مناسب از ماوس و لمس، نمایش واضح محل رهاسازی، امکان بازگردانی تغییر اشتباه، جلوگیری از حذف/تغییر ناخواسته و رفتار هماهنگ در Web/PWA، دسکتاپ و موبایل. پیش از اجرا، سازگاری با معماری فعلی و قابلیت آفلاین بررسی شود؛ از افزودن وابستگی یا پیچیدگی غیرضروری پرهیز شود.
> - **وضعیت:** پیشنهاد محصول ثبت شده؛ هنوز پیاده‌سازی یا آزمون فنی انجام نشده است. این مورد در اولویت طراحی UI/UX قرار می‌گیرد و نباید موانع اصلی انتشار یا کارهای ضروری فعلی را عقب بیندازد.
> - **جایگاه در اولویت‌ها:** این کار در فاز بهبود محصول و پس از عبور از موانع اصلی انتشار انجام می‌شود؛ نباید تکمیل SBOM و مجوزها، مدارک فروشگاه‌ها یا انتشار Android را به تأخیر بیندازد.
> - **معیار پذیرش:** طرح‌ها پیش از تغییر کد بازبینی و تأیید شوند؛ پیاده‌سازی مرحله‌ای باشد و منطق برنامه، ساختار داده، قابلیت آفلاین و سازگاری پلتفرم‌ها بدون نیاز واقعی تغییر نکند.
>
> **چشم‌انداز قابلیت‌های آینده محصول — 2026-12-17 (درخواست و تأیید مالک):**
>
> هدف محصول: **دفترکار برای استفاده شخصی و کسب‌وکارهای کوچک**؛ کاربر بتواند متناسب با نیازش از امکانات شخصی، کاری یا هر دو استفاده کند. همه قابلیت‌های زیر به‌عنوان چشم‌انداز آینده ثبت شده‌اند، نه تعهد به پیاده‌سازی یک‌باره.
>
> **الف) استفاده روزمره و دسترسی سریع**
> - ثبت سریع از هر بخش برنامه برای ایجاد کار، یادداشت، یادآوری، فرد یا مورد مالی، با حداقل جابه‌جایی بین صفحه‌ها.
> - صفحه «برنامه امروز» برای نمایش کارهای روز، قرارها، یادآوری‌ها و موارد عقب‌افتاده.
> - جست‌وجوی یکپارچه در کارها، یادداشت‌ها، افراد، اسناد و اطلاعات مالی.
> - کارها و یادآوری‌های تکرارشونده با الگوهای روزانه، هفتگی، ماهانه و انتخاب روزهای دلخواه.
> - علاقه‌مندی‌ها و دسترسی سریع به موارد منتخب؛ قالب‌های آماده برای ثبت‌های پرتکرار.
>
> **ب) پیوند دادن اطلاعات**
> - پرونده هر فرد شامل اطلاعات تماس، یادداشت‌ها، کارها، قرارها و سوابق مرتبط؛ نوع رابطه (مانند مشتری، همکار، دوست یا عضو خانواده) ویژگی همان فرد باشد، نه الزاماً بخش مستقل.
> - پرونده هر کار با توضیحات، چک‌لیست، فایل و تصویر پیوست، یادداشت‌ها و افراد مرتبط.
> - برچسب‌های قابل تعریف برای دسته‌بندی و یافتن اطلاعات در بخش‌های مختلف.
> - تاریخچه فعالیت‌ها برای مرور تغییرات و رویدادهای مهم؛ با رعایت حریم خصوصی و امکان کنترل/پاک‌سازی داده‌های تاریخچه.
>
> **پ) نگهداری و استفاده دوباره از اطلاعات**
> - سطل زباله با امکان بازیابی موارد حذف‌شده و سیاست روشن نگهداری/پاک‌سازی.
> - پیوست فایل و تصویر در محل‌های مرتبط، با محدودیت حجم و اعتبارسنجی نوع فایل.
> - خروجی و چاپ اطلاعات و گزارش‌ها، از جمله PDF و Excel در موارد مناسب.
> - پشتیبان‌گیری زمان‌بندی‌شده و راهنمای روشن بازیابی؛ حفظ رویکرد Local-first و کنترل فایل پشتیبان در اختیار کاربر.
>
> **ت) مرور و شناخت وضعیت**
> - گزارش‌های کاربردی روزانه/هفتگی/ماهانه برای کارها و امور مالی؛ گزارش‌ها باید قابل فهم باشند و ارقام مالی از داده‌های واقعی محاسبه شوند.
> - یادآوری‌های هوشمند و قابل تنظیم برای موعد نزدیک، کار عقب‌افتاده و مواردی که نیاز به پیگیری دارند؛ بدون اعلان‌های مزاحم یا تصمیم‌گیری خودکارِ بدون اجازه.
> - تقویم یکپارچه برای نمایش کارها، قرارها و یادآوری‌ها در کنار هم.
>
> **ث) شخصی‌سازی و تجربه کاربری**
> - داشبورد/صفحه «خانه» قابل شخصی‌سازی؛ انتخاب، مرتب‌سازی و پنهان‌کردن کارت‌ها و میان‌برها.
> - ابزارک صفحه اصلی گوشی برای نمایش برنامه امروز و ثبت سریع، در پلتفرم‌هایی که پشتیبانی می‌کنند.
> - کشیدن و رها کردن برای مرتب‌سازی کارت‌ها و فهرست‌ها و در مراحل بعد جابه‌جایی کارها در وضعیت‌ها یا تقویم؛ روش‌های معمول دکمه‌ای و دسترس‌پذیر همیشه باقی بمانند.
> - حفظ زبان ساده و روزمره فارسی، RTL، دسترس‌پذیری، نمایش واکنش‌گرا و تجربه هماهنگ در Web/PWA، دسکتاپ و موبایل.
>
> **ج) قابلیت‌های پیشرفته**
> - فرمان صوتی برای ثبت کار یا یادداشت، فقط با اجازه کاربر و با نمایش متن تشخیص‌داده‌شده پیش از ثبت.
> - دستیار هوشمند برای تبدیل درخواست‌های طبیعی مانند «فردا ساعت ۱۰ با علی تماس بگیر» به پیش‌نویس کار/یادآوری؛ پیش از ذخیره یا ارسال اعلان، کاربر نتیجه را تأیید کند. پردازش ابری یا ارسال داده شخصی بدون رضایت صریح مجاز نیست.
> - همگام‌سازی واقعی و امن بین دستگاه‌ها، شامل Backend/API، ارسال و دریافت تغییرات، مدیریت تعارض، احراز هویت، امنیت انتقال و کنترل مالکیت داده. این قابلیت با وضعیت فعلی Local-first یکسان نیست و هنوز عملیاتی نیست.
>
> **اصول معماری و پذیرش مشترک**
> - حفظ کارکرد آفلاین و ذخیره‌سازی محلی؛ امکانات پایه باید بدون اینترنت قابل استفاده بمانند. Sync فقط پس از طراحی و پیاده‌سازی کامل Backend و مدیریت تعارض وارد محصول شود.
> - حفظ سازگاری در شش هدف محصول: Web/PWA، Windows، Linux، macOS، Android و iOS؛ هر قابلیت پلتفرم‌وابسته باید محدودیت واقعی هر پلتفرم را مستند کند.
> - پشتیبانی از ماوس، صفحه‌کلید و لمس؛ روش جایگزین برای Drag & Drop؛ امکان بازگردانی عملیات اشتباه در موارد مناسب.
> - امنیت و حریم خصوصی: حداقل‌سازی داده، مجوزهای ضروری، اعتبارسنجی فایل، پشتیبان‌گیری امن، رضایت روشن برای قابلیت‌های صوتی/هوشمند و عدم افشای اطلاعات به سرویس بیرونی بدون اجازه.
> - رابط برای کاربران عادی و کسب‌وکارهای کوچک طراحی شود؛ واژه‌های ساده و مثال‌های قابل فهم، بدون اجبار همه کاربران به فعال‌کردن ماژول‌های تخصصی.
>
> **ترتیب پیشنهادی اجرا**
> 1. پس از عبور از موانع اصلی انتشار و تکمیل SBOM/license inventory و مدارک فروشگاه‌ها: بررسی موجودی واقعی ماژول‌ها و شکاف قابلیت‌ها؛ سپس ثبت سریع، برنامه امروز و جست‌وجوی یکپارچه.
> 2. مرحله بعد: تکرار کارها، پرونده افراد و کارها، برچسب‌ها، علاقه‌مندی‌ها، تاریخچه، سطل زباله و پیوست‌ها.
> 3. سپس: تقویم یکپارچه، گزارش‌ها، خروجی/چاپ، پشتیبان‌گیری زمان‌بندی‌شده، داشبورد قابل شخصی‌سازی و ابزارک‌ها.
> 4. فاز تجربه کاربری: کشیدن و رها کردن و بهبودهای طراحی با MagicPath و Figma طبق بخش UI/UX همین نقشه راه.
> 5. فاز پیشرفته: فرمان صوتی و دستیار هوشمند پس از ارزیابی حریم خصوصی، هزینه، پردازش محلی/ابری و تأیید کاربر.
> 6. همگام‌سازی چنددستگاهی به‌عنوان جریان معماری مستقل و پس از تکمیل طراحی قرارداد داده، Backend، امنیت و حل تعارض؛ این مورد با اولویت‌های فعلی انتشار تداخل ایجاد نکند.
>
> **قاعده برنامه‌ریزی:** این فهرست چشم‌انداز جامع مورد تأیید مالک است؛ به معنی شروع هم‌زمان یا وعده نسخه/تاریخ انتشار نیست. پیش از هر پیاده‌سازی، قابلیت موجود در سورس و وضعیت واقعی آن بررسی، وابستگی‌ها و اثر بر داده/آفلاین/پلتفرم‌ها ارزیابی، دامنه کوچک و معیار پذیرش تعریف و فقط track لازم آزموده شود. موانع انتشار فعلی و اولویت‌های جاری پروژه مقدم‌اند.
>
> **نتیجه زنده — 2026-12-16، اولین SBOM:**
>
> - اجرای Workflow با موفقیت انجام شد: [Run #49774239260](https://github.com/payamsystem/DaftarKar-Private/actions/runs/49774239260). دو خروجی SPDX JSON و CycloneDX JSON در artifact با نام `daftarkar-sbom` ساخته شدند.
> - خروجی اولیه 560 بسته SPDX و 567 component در CycloneDX شناسایی کرد؛ شامل npm، Cargo، ارجاع‌های GitHub Actions و یک Maven/Gradle wrapper.
> - شکاف مجوز مهم: 478 بسته Cargo، 16 ارجاع GitHub Actions و یک Maven در SPDX با `NOASSERTION` هستند؛ 504 component در CycloneDX فاقد metadata مجوزند. پس تولید SBOM موفق است اما inventory مجوزها هنوز کامل نیست.
> - گام بعد: بررسی مجوز crateهای Cargo، workflow actions، اجزای Gradle/Android SDK و دارایی‌های همراه برنامه؛ سپس اصلاح `THIRD_PARTY_NOTICES.md` بر اساس شواهد upstream.
>
> **وضعیت زنده — 2026-12-16، آماده‌سازی SBOM:**
>
> - Workflow مستقل `.github/workflows/sbom.yml` اضافه شد تا بدون build پلتفرمی، SBOM را از lockfileها و manifestهای npm، Cargo و فایل‌های قابل‌شناسایی پروژه در قالب‌های SPDX JSON و CycloneDX JSON تولید کند.
> - دامنه شناسایی‌شده شامل `daftar/package-lock.json`، `daftar/src-tauri/Cargo.lock`، `Cargo.toml` و Gradle Android است.
> - افزودن workflow و ثبت دامنه در `THIRD_PARTY_NOTICES.md` انجام شده؛ هنوز اجرای موفق و بازبینی محتوای SBOM تأیید نشده است. ممیزی مجوز دارایی‌ها/فونت‌ها و تطبیق مجوزهای platform-specific نیز باز است.
> - اجرای workflow پس از commit تغییرات آغاز می‌شود؛ نتیجه و artifact باید جداگانه بررسی شوند.
>

> **وضعیت زنده — 2026-12-16، انتشار سیاست حریم خصوصی:**
>
> - مالک پروژه تأیید کرد صفحه عمومی سیاست حریم خصوصی در `https://psqh.ir/privacy/` باز می‌شود و متن فارسی را درست نمایش می‌دهد.
> - وضعیت انتشار از نظر مشاهده توسط مالک تأیید شده است؛ بررسی مستقل HTTP/HTTPS از محیط دستیار ممکن نشد، بنابراین این مورد به‌عنوان تأیید فنی مستقل ثبت نمی‌شود.
> - گام بعد: ممیزی مجوز وابستگی‌های npm و Cargo و دارایی‌های ثالث، تولید SBOM نسخه‌دار و تکمیل `THIRD_PARTY_NOTICES.md`؛ بدون اجرای build پلتفرمی غیرضروری.
>

> **وضعیت زنده — 2026-12-16، تأیید APK تولیدی روی دستگاه واقعی:**
>
> - APK اندروید `1.1.2` (`ir.daftar.mobile`) در مسیر market ساخته و امضای Production آن با fingerprint مورد انتظار تأیید شد.
> - مالک آن را روی گوشی واقعی نصب کرد و اجرای برنامه را موفق گزارش داد.
> - آزمون‌های دستی موفق: نصب/اجرا، ماندگاری یادداشت پس از راه‌اندازی مجدد برنامه، ثبت و مشاهده یادداشت آفلاین، و ادامه کار پس از اتصال مجدد اینترنت.
> - این نتیجه به معنی آزمون جامع همه قابلیت‌ها یا انتشار در فروشگاه نیست.
> - اولویت بعدی: تکمیل موانع مشترک انتشار (Privacy Policy عمومی HTTPS و SBOM/license inventory)، سپس مدارک و فرایندهای بازار/مایکت. پیگیری حقوقی فهرست قدیمی مایکت مستقل است.
> - وضعیت‌های قدیمی‌تر پایین فایل snapshotهای تاریخی هستند و در صورت تعارض، این بخش جدیدتر ملاک است.

> **به‌روزرسانی زنده — 2026-12-15، سخت‌سازی Android ادغام شد:**
>
> - هویت محصول **DaftarKar / Payam System** و شناسه بسته `ir.daftar.mobile` حفظ شده‌اند؛ این وضعیت فنی به‌تنهایی اثبات حقوقی مالکیت فهرست قدیمی مایکت نیست.
> - PR #46 با Squash در `main` ادغام شد؛ merge commit: `15d8f6ef2f9d279f5742802c3923f47dac579ec2`. PR #44 قدیمی بسته شد و merge نشد.
> - حفاظت Environment، محدودیت اجرای market به `main`، الزام پنج Environment secret، fingerprint اجباری، جداسازی خروجی run، verifier و marker تایید APK و preflight امن smoke test وارد main شدند.
> - Shared Validation و CodeQL روی PR موفق بودند. SonarQube Cloud به‌دلیل `C Security Rating on New Code` شکست خورد؛ با تصمیم مالک، پیگیری finding دقیق به بعد موکول شد و باید به‌عنوان ریسک باز باقی بماند. CodeRabbit review در اجرای آخر paused بود و تایید محسوب نمی‌شود؛ بازبینی آن نیز deferred است.
> - Keystore تولیدی ساخته و پشتیبان‌گیری شده است؛ fingerprint گواهی: `40:D7:49:EC:FD:6D:5B:72:A9:C2:6D:64:8A:70:C1:36:5D:2A:F2:37:E8:58:34:4F:CE:40:74:10:1F:A5:64:97`. کلید خصوصی و رمز خارج از مخزن و تحت کنترل مالک باقی می‌مانند.
> - گام عملی بعدی: تنظیم Environment `android-production-signing`، پنج secret و Required reviewers در GitHub UI؛ سپس اجرای workflow market، بررسی امضای APK و نصب/ارتقا روی دستگاه واقعی. تا انجام این گام‌ها، ارسال به بازار و مایکت آماده/تاییدشده محسوب نمی‌شود.
>

# نقشه راه اجرایی DaftarKar


> **بازبینی زنده — 2026-12-14: اولویت انتشار ایرانی**
>
> - خط مبنای کد: `main` / `ecf3cef6e609f7ee61a53d72cf738eb021c9d335`.
> - اولویت انتشار: Android در بازار و مایکت؛ iOS در سیب‌اپ/سیبچه پس از تأیید روش امضا؛ Web/PWA از `https://psqh.ir`؛ Windows و Linux از کانال مستقیم سایت. مارکت‌های خارجی در فاز بعدی هستند.
> - وضعیت واقعی مخزن در این snapshot: صفر GitHub Release و صفر Actions artifact؛ سه workflow موجود و بدون workflow build/release پلتفرمی.
> - موانع P0: pipeline انتشار انتخابی پلتفرم، امضای production و versionCode اندروید، سیاست حریم خصوصی عمومی، و تعیین روش IPA قابل قبول برای مارکت‌های ایرانی.
> - P1: مواد صفحه فروشگاه، تست نصب/ارتقا روی دستگاه واقعی و ساخت Web ZIP واحد cPanel از SHA ثابت.
> - نسخه‌های پلتفرمی مستقل می‌مانند؛ برای تغییر کوچک build همه پلتفرم‌ها اجرا نمی‌شود. build جامع فقط با درخواست انتشار جامع مالک پروژه انجام می‌شود.
> - گزارش کامل و شواهد: [IRAN_MARKET_RELEASE_READINESS_2026-12-14.md](IRAN_MARKET_RELEASE_READINESS_2026-12-14.md).
> - این بررسی build یا انتشار انجام نداده است؛ آمادگی ارسال به مارکت هنوز تأیید نشده است.


- آخرین بازبینی: 2026-12-13
- وضعیت زنده پس از Merge PR #32: کد مبنای ممیزی `aec21c7e8b8e8ad3c3e1c762f5c6e775e832063d` (پس از آن فقط commitهای docs-only ثبت شده‌اند)؛ PR باز صفر؛ چهار شاخه قدیمی `security/*` هنوز باقی‌اند؛ GitHub Release صفر؛ آخرین Shared Validation موفق Run #99 / `49140847736` روی همین SHA است.
- Workflow مشترک `.github/workflows/shared-validation.yml` برای validation کد و workflow مستقل `.github/workflows/dependency-audit.yml` برای npm audit read-only وجود دارند. Run #99 تمام shared checks و ۱۸/۱۸ Browser E2E را سبز کرد؛ هیچ بسته پلتفرمی نساخت.
- مرجع کد: مخزن `payamsystem/DaftarKar-Private`، شاخه `main`.
- هویت محصول: DaftarKar؛ ناشر نمایشی: Payam System؛ دامنه ناشر درج‌شده در مستندات: `https://psqh.ir`.
- گزارش ممیزی هویت جاری: [IDENTITY_DOMAIN_AUDIT_2026-12-13.md](IDENTITY_DOMAIN_AUDIT_2026-12-13.md).

گزارش اجرای مرحله اول و خط مبنای AST/DB: [EXECUTION_STAGE_01_2026-12-13.md](EXECUTION_STAGE_01_2026-12-13.md). مرحله دوم ممیزی داده در حال اجراست؛ طبقه‌بندی دستی AST، شکاف‌های آزمون بازیابی و تصمیم‌های پیشنهادی device/workspace در [EXECUTION_STAGE_02_2026-12-13.md](EXECUTION_STAGE_02_2026-12-13.md) ثبت شده‌اند.

## 1. قواعد قطعی توسعه و انتشار

1. فقط main شاخه دائمی توسعه است. شاخه development و شاخه‌های دائمی پلتفرمی منسوخ‌اند و نباید دوباره مبنای توسعه شوند.
2. مخزن عمداً public است و باید public باقی بماند.
3. تغییرات عادی در commitهای کوچک روی main انجام می‌شوند. PR فقط وقتی لازم است که تغییر از مسیر دیگری وارد شود یا بازبینی مستقل ارزش واقعی داشته باشد.
4. هر پلتفرم release track و نسخه مستقل دارد. هر build/release باید به SHA کامل و تغییرناپذیر pin شود؛ به‌روزرسانی main به‌تنهایی پلتفرم‌ها را Sync نمی‌کند.
5. ساخت artifact، تست CI، انتشار GitHub Release و نصب روی دستگاه چهار نتیجه متفاوت‌اند و جداگانه گزارش می‌شوند.
6. workflow دستی فقط برای یک پلتفرم در هر بار اجرا شود. concurrency فعلی اجراهای main را در یک گروه قرار می‌دهد و اجرای جدید می‌تواند اجرای قبلی را لغو کند.
7. هیچ ادعای تکمیل مرحله بدون شواهد دقیق سورس، CI، artifact یا تست نصب ثبت نمی‌شود.
8. هیچ تغییری به upstream عمومی ارسال نمی‌شود.
9. تا پایان ممیزی write-path و طراحی قرارداد، Module Registry اجرایی یا Sync شبکه‌ای گسترده پیاده‌سازی نمی‌شود.

## 2. چشم‌انداز محصول

یک برنامه کسب‌وکار شخصی با معماری Modular Monolith، رابط فارسی/RTL، ذخیره‌سازی محلی و قابلیت کار آفلاین، در شش خروجی Web/PWA، Windows، Linux، macOS، Android و iOS؛ همراه با Sync دوطرفه امن بین دستگاه‌ها و Backend سازگار با cPanel.

**وضعیت واقعی فعلی:** برنامه در حالت Local-first کار می‌کند، اما Sync چنددستگاهی عملیاتی نیست. زیرساخت اولیه Dexie/Outbox وجود دارد، ولی Serviceهای اصلی هنوز به Outbox متصل نشده‌اند و Backend/API شبکه‌ای در محصول پیاده‌سازی نشده است.

## 3. نقشه وضعیت جاری

| حوزه | وضعیت واقعی | گام بعد |
|---|---|---|
| Git و سیاست شاخه | در API زنده فقط main عادی دیده شد | شاخه دائمی دیگری ایجاد نشود؛ بررسی مجدد فقط در صورت ایجاد شاخه جدید |
| CI مشترک | `shared-validation.yml` فعال؛ Run #99 `49140847736` روی commit کد `aec21c7e` موفق؛ TypeScript، ESLint، Unit/Integration، architecture/database audit، native config و Browser E2E برابر ۱۸/۱۸ سبز؛ docs-only Run #104 برای مستندات ممیزی در صف اجراست | پس از تکمیل docs-only، ادامه KAN-16؛ حفظ سیاست عدم اجرای buildهای پلتفرمی نامرتبط |
| Web | Release/Artifact فعلی وجود ندارد؛ shared CI فقط app validation است و ZIP تولید نمی‌کند | بازسازی Web-only workflow، ZIP واحد cPanel از SHA ثابت، تست deploy/refresh/offline/persistence؛ سپس Release مستقل |
| Windows | Release فعلی وجود ندارد؛ شواهد نصب قبلی تاریخی‌اند | ساخت مجدد از SHA ثابت، تست نصب/ارتقا و سپس تصمیم درباره MSIX |
| Linux | Release فعلی وجود ندارد؛ نتایج نصب قبلی در گفتگو/اسناد تاریخی‌اند | ساخت مجدد از SHA ثابت، تست نصب/ارتقا و حفظ داده روی توزیع هدف |
| Android | شناسه `ir.daftar.mobile` و نسخه پیکربندی 1.1.2 در سورس؛ Release/CI فعلی وجود ندارد | بازسازی CI، اثبات production signing و ساخت بسته فروشگاهی از SHA ثابت |
| macOS | تنظیمات پلتفرم باقی است؛ artifact/Release فعلی وجود ندارد | build مجدد و Developer ID signing/notarization پیش از انتشار عمومی |
| iOS | تنظیمات و ساختار E2E اولیه باقی است؛ artifact/IPA فعلی وجود ندارد | Apple Team، signing/provisioning، archive/export IPA و آزمون دستگاه واقعی |
| ممیزی ماژولار | AST graph موفق؛ ماتریس Read/Write و مرزبندی ماژول‌ها هنوز کامل نیست | تکمیل consumer inventory، ownership و قرارداد Essential/Optional |
| Sync محلی | Dexie schema v2 و executeLocalCommand موجود؛ Serviceهای تجاری به آن متصل نیستند | Notes pilot با commandهای واقعی و remote apply مستقل |

## 4. ترتیب اجرای کارها

### مرحله A — تکمیل ممیزی معماری و داده (اولویت فعلی)
1. ابزار AST در Run #99 روی HEAD `aec21c7e8b8e8ad3c3e1c762f5c6e775e832063d` برای ۱۶۱ فایل و ۳۰ جدول اجرا شد. هر ۳۹ ردیف dynamic/table/DB access دستی طبقه‌بندی شدند: ۳۷ ردیف production bounded به `DATA_TABLES`، `SYNCED`، `UNIQUE_KEYS`، `TrashTable` و `REFERENCES` یا helperهای Table-typed؛ ۲ ردیف test-only. ۸ متد ناشناخته فقط `subscribe/unsubscribe` در تست‌ها هستند. هیچ مورد unbounded مبتنی بر ورودی کاربر در این مجموعه دیده نشد. این گام طبقه‌بندی بسته است؛ تکمیل call graph، تمام exported Service functions و transaction/recovery semantics همچنان باز است. جزئیات در `MODULE_READ_WRITE_MATRIX.md`.
2. اتصال هر یک از ۳۰ جدول به selectorهای Store، Domain consumerها، route/page/componentها و actionهای write.
3. بررسی دقیق reset/backup/trash از نظر atomicity، rollback و recovery؛ سپس رفع/آزمون دو مرز consistency جدید F2-08 (فرم→Reminder دو مرحله‌ای) و F2-09 (pre-read پرداخت تعهد بیرون transaction).
4. تعیین تکلیف Backup portability برای `notification_state`.
5. نهایی‌کردن Essential/Optional، module IDs، data ownership و dependency manifest.
6. بازبینی همه findings قدیمی در برابر main و مشخص کردن fixed/open برای هر مورد.

**خروجی قابل قبول:** ماتریس کامل با شواهد فایل/تابع، بدون ابهام در مالک write، read consumer، transaction boundary و policy هر جدول. تا آن زمان Registry اجرایی و refactor گسترده شروع نمی‌شود.

### مرحله B — Web deployment
1. اجرای Web build بدون انتشار Release رسمی برای اعتبارسنجی ZIP واحد cPanel.
2. بررسی فایل‌های ZIP، `.htaccess`، fallback مسیرها، asset paths و cache headers.
3. تحویل ZIP فقط پس از CI موفق؛ نسخه Web موجود بازنویسی نشود.
4. پس از تأیید deploy واقعی، نسخه patch جدید و Release مستقل Web.

### مرحله C — Linux و Windows
1. ثبت دقیق توزیع و نسخه Linux و نوع بسته نصب‌شده.
2. آزمون upgrade روی داده موجود و rollback نصب.
3. آزمون Windows installer و حفظ داده در upgrade.
4. بررسی signing و checksumهای release.

### مرحله D — Sync و Backend
1. تکمیل command contract و notes pilot در local DB.
2. پیاده‌سازی device identity، workspace membership و auth.
3. API امن و سازگار با cPanel/PHP و MariaDB/MySQL.
4. Push/Pull، idempotency، retry/backoff، cursor و remote apply.
5. conflict detection/resolution و tombstones.
6. توسعه مرحله‌ای به Tasks/Projects، CRM، Reminders/Growth و در پایان Finance.

### مرحله E — موبایل و Apple
1. Android production signing و release.
2. macOS signing و notarization.
3. iOS device build، signing، IPA و TestFlight.
4. آزمون واقعی نصب/upgrade روی دستگاه‌ها.

## 5. قواعد توقف و پذیرش
- هیچ داده‌ای در upgrade یا migration نباید بدون backup قابل بازیابی از دست برود.
- هیچ release رسمی از build unsigned یا simulator-only ساخته نشود.
- Sync تا زمانی که offline mutation، reconnect، duplicate delivery، conflict و multi-device tests موفق نشده‌اند، قابلیت آماده محصول اعلام نشود.
- هیچ ماژول optional نباید با حذف UI، داده یا migration ماژول‌های Essential را خراب کند.
- هر تغییر schema باید migration افزایشی و تست ارتقا از نسخه‌های منتشرشده داشته باشد.


## 6. ممیزی فنی و چک‌لیست آمادگی فروشگاه‌ها — 2026-12-12

### دروازه‌های مشترک
- [ ] سیاست حریم خصوصی عمومی با HTTPS، بدون نیاز به ورود، منتشر شود. متن درون‌برنامه‌ای در `src/pages/about/Privacy.tsx` در تاریخ `2026-12-12` به‌روزرسانی شده و رفتار Browser/PWA، Desktop، Android و محدودیت‌های اعتبارسنجی iOS را تفکیک می‌کند؛ بااین‌حال URL عمومی HTTPS هنوز منتشر و تأیید نشده است.
- [ ] اطلاعات ناشر، راه تماس پشتیبانی، وب‌سایت، توضیح محصول، آیکون، تصاویر واقعی و metadata فارسی/انگلیسی آماده شود.
- [ ] مجوزهای هر artifact نهایی از manifest همان پلتفرم استخراج و با فرم‌های Privacy/Data Safety تطبیق داده شود؛ ادعای «بدون اینترنت» فقط برای Android و با توجه به manifest واقعی همان نسخه مطرح شود.
- [ ] ممیزی مجوز تمام وابستگی‌های npm و Cargo، فونت‌ها، آیکون‌ها و دارایی‌ها تکمیل؛ THIRD_PARTY_NOTICES و SBOM نسخه‌دار تولید شود.
- [ ] مالکیت کد اولیه MIT و حفظ متن Copyright/License و مجوزهای ثالث مستند شود؛ در این مرحله مجوز پروژه تغییر نکند.
- [ ] DaftarKar دقیقاً به‌عنوان ابزار ثبت سوابق مالی/حسابداری معرفی شود؛ خدمات بانکی، انتقال پول، وام، معامله یا سرمایه‌گذاری ادعا نشود.
- [ ] تا تکمیل Sync واقعی، هیچ فروشگاه یا تصویر تبلیغاتی وعده همگام‌سازی خودکار چنددستگاهی ندهد؛ انتقال فعلی Backup/Restore است.
- [ ] هر artifact به SHA کامل، نسخه، فایل، SHA-256 و نتیجه نصب/ارتقا متصل شود؛ Releaseهای قبلی بازنویسی نشوند.

### Android — کافه‌بازار
- [ ] حساب توسعه‌دهنده و اطلاعات ناشر تکمیل؛ هزینه و شرایط جاری از پنل رسمی در زمان ارسال کنترل شود.
- [ ] APK نهایی با کلید production امضا و fingerprint گواهی با کلید ثابت پروژه تطبیق داده شود؛ APK امضاشده با Debug Key قابل انتشار نیست.
- [ ] package `ir.daftar.mobile`، versionCode/versionName، مجوزها، نصب روی نسخه قبلی و حفظ داده بررسی شوند.
- [ ] آیکون، screenshots، توضیح فارسی، دسته‌بندی، رده‌بندی محتوا، privacy URL و پشتیبانی تکمیل شوند.
- [ ] شرایط جاری پرداخت درون‌برنامه‌ای بازار پیش از فروش دیجیتال بررسی شود.
- وضعیت فعلی: APK و Emulator CI موفق؛ امضای production و پذیرش فروشگاه اثبات نشده‌اند.

### Android — مایکت
- [ ] حساب توسعه‌دهنده، اطلاعات هویتی/آدرس و شماره تلفن تأیید شوند.
- [ ] شناسه بسته رزرو/تأیید و APK production-signed بارگذاری شود.
- [ ] مجوزهای حداقلی، privacy URL و مالکیت فکری بررسی؛ مدرک اجازه صاحب اثر در صورت درخواست آماده باشد.
- [ ] اشتراک/قابلیت دیجیتال پولی در صورت عرضه از IAP مایکت استفاده کند؛ پرداخت بیرونی برای کالای دیجیتال مبنا قرار نگیرد.
- وضعیت فعلی: APK و Emulator CI موفق؛ حساب ناشر، امضای production و submission اثبات نشده‌اند.

### Android — Google Play
- [ ] AAB با upload key تولید و Play App Signing فعال شود؛ APK موجود جای AAB را نمی‌گیرد.
- [ ] package/developer identity تأیید و Target API جاری کنترل شود؛ مقدار فعلی سورس `targetSdk=37` است.
- [ ] Privacy Policy عمومی، Data Safety، App Content، content rating و Financial Features declaration تکمیل شوند.
- [ ] برای حساب شخصی مشمول قاعده جدید: Closed Test با حداقل ۱۲ تستر که ۱۴ روز متوالی opt-in باشند و سپس درخواست Production Access انجام شود.
- [ ] فروش اشتراک/قابلیت دیجیتال مطابق Play Billing باشد.
- وضعیت فعلی: APK و Emulator CI موفق؛ AAB، کلید production، فرم‌های کنسول و در صورت شمول closed test تأیید نشده‌اند.

### Windows — Microsoft Store
- [ ] مسیر پیشنهادی MSIX است؛ تنظیم فعلی Tauri فقط NSIS تولید می‌کند.
- [ ] MSIX به‌صورت target مستقل اضافه شود؛ NSIS موجود حذف یا بازنویسی نشود.
- [ ] نصب، upgrade، uninstall/data retention، Package identity و Partner Center validation آزمایش شوند.
- [ ] listing، screenshots، age rating، privacy/support links تکمیل شوند.
- وضعیت فعلی: `windows/v1.0.0` موجود؛ Run #289 نصب و upgrade E2E با حفظ داده را موفق گذراند؛ MSIX و ارسال Store موجود نیست.

### Linux — Flathub
- [ ] maintainer انسانی تعیین و سیاست جاری Flathub پیش از submission بازبینی شود.
- [ ] Flatpak manifest، AppStream metainfo، desktop file، icon و metadata تهیه شوند.
- [ ] build از سورس، بدون network و بدون باینری prebuilt؛ XDG Portals و حداقل‌سازی permissionها بررسی شوند.
- [ ] ترجمه و metadata انگلیسی ارزیابی شود.
- [ ] میزان استفاده از AI در کد/مستندات طبق سیاست Flathub افشا شود؛ manifest نباید AI-generated یا AI-assisted باشد و submission/review باید توسط انسان انجام شود.
- وضعیت فعلی: AppImage و DEB موجود؛ Flatpak manifest و submission اثبات نشده‌اند.

### Linux — Snap Store
- [ ] `snapcraft.yaml`، نام بسته و confinement حداقلی آماده شوند.
- [ ] Snap روی Ubuntu نصب/اجرا و upgrade شود؛ classic confinement بدون تأیید قبلی انتخاب نشود.
- [ ] حساب Snapcraft و listing/channel تکمیل شوند.
- وضعیت فعلی: AppImage/DEB موجود؛ Snap package و انتشار در Snap Store اثبات نشده‌اند.

### Apple — iOS App Store
- [ ] Apple Developer Program، Team، Bundle ID، certificates و provisioning profile تنظیم شوند.
- [ ] archive/export واقعی IPA و workflow device signing ایجاد شود؛ Simulator artifact فعلی قابل ارسال نیست.
- [ ] روی iPhone واقعی آزمایش و سپس TestFlight انجام شود.
- [ ] App Store Connect، screenshots، age rating، Privacy Nutrition Labels، privacy policy و export compliance تکمیل شوند.
- [ ] Review Notes مرز bookkeeping/record-keeping با خدمات مالی تحت مجوز را روشن کند؛ ریسک Guideline 3.2.1(viii) قبل از ارسال ارزیابی شود.
- وضعیت فعلی: Simulator build/install/launch موفق؛ IPA و TestFlight موجود نیست.

### Apple — macOS
- [ ] توزیع مستقیم: Developer ID signing، Hardened Runtime، entitlements، notarization و stapling؛ Gatekeeper روی Mac واقعی آزمایش شود.
- [ ] Mac App Store: مسیر مجزای App Sandbox، entitlements، signing و App Store Connect پیاده‌سازی شود؛ DMG notarized جایگزین package فروشگاه نیست.
- [ ] listing، screenshots، privacy/support و Review Notes تکمیل شوند.
- وضعیت فعلی: Universal DMG در CI ساخته می‌شود اما unsigned/notarized است؛ مسیر sandboxed فروشگاه موجود نیست.

### ترتیب اجرا
1. Privacy policy، SBOM/license inventory، مالکیت فکری و محتوای فروشگاه‌ها.
2. اثبات production signing اندروید؛ سپس کافه‌بازار و مایکت.
3. AAB/Play App Signing و تکمیل Google Play Console.
4. MSIX برای Microsoft Store.
5. Flathub با بازبینی انسانی سیاست AI، سپس Snap.
6. macOS signing/notarization یا مسیر Mac App Store؛ سپس iOS IPA/TestFlight/App Store.

**قاعده اجرا:** این مرحله فقط مستندات را تغییر می‌دهد؛ کد برنامه، تنظیمات پلتفرم، نسخه‌ها، tagها و artifactهای منتشرشده بازسازی یا دست‌کاری نمی‌شوند.


## 7. ممیزی تکمیلی حریم خصوصی و اطلاعات توسعه‌دهنده — 2026-12-12

### یافته‌های تأییدشده در سورس فعلی

- [x] داده‌های اصلی در Dexie/IndexedDB محلی نگهداری می‌شوند؛ پایگاه داده واقعی و نمایشی از هم جدا هستند (daftar و daftar-demo).
- [x] فایل Backup از جدول‌های تجاری شامل تنظیمات، حساب‌ها، تراکنش‌ها، بدهی/مطالبات، اقساط، مشتریان، سرنخ‌ها، تعامل‌ها، پیگیری‌ها، پروژه‌ها، تسک‌ها، یادآوری‌ها، رشد، کمپین‌ها، ایده‌ها، ابزارهای AI، یادداشت‌ها، activity log و notification state خروجی می‌گیرد.
- [x] Backup کامل JSON و خروجی CSV رمزگذاری نمی‌شوند. داده‌های مشتری و اطلاعات مالی می‌توانند در این فایل‌ها وجود داشته باشند؛ فایل باید محرمانه نگهداری شود.
- [x] سه snapshot خودکار آخر در پایگاه داده محلی نگهداری می‌شود. جدول‌های داخلی Sync و تاریخچه Backup جزو جدول‌های داده‌ای Backup نیستند.
- [x] Web/PWA فایل‌های برنامه را از میزبان دریافت می‌کند و Service Worker فایل‌های JS/CSS/HTML/SVG/PNG/WOFF2 را cache می‌کند. در کد بررسی‌شده API یا client برای ارسال داده‌های تجاری به Backend پیدا نشد؛ بااین‌حال درخواست‌های فنی HTTP برای دریافت/به‌روزرسانی برنامه به میزبان می‌رسند و ممکن است در logهای میزبانی ثبت شوند.
- [x] Windows از Save dialog بومی، Android و iOS از document picker سیستم و Browser از download معمولی برای ذخیره فایل خروجی استفاده می‌کنند. انتخاب یک Cloud provider یا برنامه ثالث توسط کاربر، فایل را تحت سیاست همان سرویس قرار می‌دهد.
- [x] Tauri desktop CSP ارتباط را به self و IPC داخلی محدود می‌کند؛ capability پیش‌فرض فقط core:default است. در Cargo.toml کلاینت HTTP یا WebSocket شناخته‌شده برای Backend دیده نشد.
- [x] Android release manifest مجوز INTERNET ندارد؛ Android debug برای live reload می‌تواند آن را اضافه کند. Android cloud backup و device transfer با exclusion همه domainهای داده غیرفعال شده‌اند.
- [x] اعلان Android محلی است و از مجوز اعلان سیستم استفاده می‌کند؛ برنامه آن‌ها را فقط پس از opt-in فعال می‌کند و افق زمان‌بندی ۹۰ روز است. Web/Desktop از Notification API مرورگر استفاده می‌کنند و اعلان پس‌زمینه زمان‌بندی‌شده در آن پیاده‌سازی نشده است.
- [x] Logger حداکثر ۲۰۰ رخداد را در حافظه نگه می‌دارد و به console می‌نویسد؛ جزئیات خطا ممکن است شامل message و stack باشد. ارسال remote logging در سورس بررسی‌شده دیده نشد.
- [x] Android bridge فقط تغییر تم و بازکردن tel/mailto/http/https در برنامه سیستم را انجام می‌دهد؛ خود Bridge اطلاعات را نمی‌خواند یا ارسال نمی‌کند.

### مواردی که هنوز نباید ادعا شوند

- [x] متن Privacy درون‌برنامه‌ای به‌روزرسانی شده و `POLICY_UPDATED=2026-12-12` است؛ متن رفتار Browser/PWA، Tauri desktop/mobile و محدودیت اعتبارسنجی iOS روی دستگاه واقعی را از هم تفکیک می‌کند. انتشار URL عمومی HTTPS هنوز باز است.
- [x] صفحه About رفتار local storage و درخواست‌های فنی Web به میزبان را تفکیک می‌کند؛ ثبت احتمالی technical request logs میزبان باید در متن Privacy عمومی نیز پوشش داده شود.
- [ ] iOS فقط Simulator build دارد؛ entitlementها، permissionها، رفتار document picker و نصب روی دستگاه واقعی هنوز اعتبارسنجی نشده‌اند. برای iOS نباید ادعای privacy/permission نهایی ثبت شود.
- [ ] هنوز URL عمومی HTTPS برای Privacy Policy منتشر و قابل دسترس بودن آن تأیید نشده است. صفحه داخل برنامه به‌تنهایی جای URL عمومی فروشگاه‌ها را نمی‌گیرد.
- [x] هویت نمایشی برنامه به Payam System تغییر کرده و ارجاع به هویت قبلی و پیوند وب‌سایت خارجی از About، Privacy و آزمون‌های وابسته حذف شده است؛ نشانی تماس عمومی تا زمان انتشار رسمی نمایش داده نمی‌شود.
- [ ] ممیزی مجوزها و SDKهای ثالث برای همه dependencyهای npm/Cargo و دارایی‌ها هنوز کامل نیست؛ نتیجه جست‌وجوی محدود dependencyها جای SBOM کامل را نمی‌گیرد.

### گام اجرایی بعدی

1. هویت نمایشی Payam System در سورس و تست‌ها ثبت شده و وب‌سایت خارجی در About نمایش داده نمی‌شود؛ نشانی psqh.ir فقط به‌عنوان مقصد برنامه‌ریزی‌شده Privacy Policy استفاده می‌شود.
2. متن Privacy و About را به تفکیک Browser/PWA، Windows/Linux/macOS، Android و iOS بازنویسی کن؛ ادعاهای iOS تا آزمون دستگاه واقعی مشروط بمانند.
3. یک صفحه عمومی HTTPS برای Privacy Policy در بخش DaftarKar روی psqh.ir منتشر و URL نهایی را از مرورگر عمومی بررسی کن؛ تا آن زمان فیلد privacy URL فروشگاه‌ها باز بماند.
4. پس از تثبیت متن، ادعاها را به Data Safety/Privacy Nutrition Labels و فرم‌های هر Store نگاشت کن.
5. SBOM و license inventory مستقل npm/Cargo را تکمیل کن.

**محدوده این بازبینی:** فقط مستندات ممیزی به‌روزرسانی می‌شوند؛ کد برنامه، نسخه‌ها، تنظیمات پلتفرم، tagها، artifactها و Releaseها تغییر نمی‌کنند. جزئیات نام‌ها، دامنه‌ها و شاخه‌ها در `IDENTITY_DOMAIN_AUDIT_2026-12-13.md` ثبت شده است.


## ممیزی هویت و دامنه — 2026-12-13

گزارش مسیرها، شواهد تاریخی، وضعیت شاخه‌های باقی‌مانده و تصمیم‌های عدم حذف بدون بررسی در [گزارش ممیزی هویت و دامنه](IDENTITY_DOMAIN_AUDIT_2026-12-13.md) ثبت شده است. این گزارش بر فایل‌های فعلی main و تاریخچه قابل‌مشاهده متکی است؛ جست‌وجوی ایندکس GitHub به‌تنهایی مرجع قطعی نیست.


## نقطه کنترل مرحله دوم — اصلاح Reset تأییدشده در CI (2026-12-13)

- Reset اکنون پاک‌سازی داده‌ها و بازسازی defaults را در یک transaction انجام می‌دهد؛ snapshot پیش از transaction destructive تهیه می‌شود.
- تست‌های موفقیت Reset و rollback در شکست بازسازی defaults اضافه شدند.
- خطاهای TypeScript در commit بعدی اصلاح شدند.
- Run #69 روی SHA `6c32903be2c4f4dc4f09ac1155aaf7ae3ed9d863` سبز شد؛ typecheck، lint، unit/integration، auditهای معماری و دیتابیس، native configuration و Browser E2E موفق‌اند.
- این نقطه کنترل Release ندارد؛ هیچ artifact پلتفرمی تولید نشد.
- کارهای باقی‌مانده مرحله دوم: AST کامل تمام callsiteها، ممیزی transaction/recovery برای import/restore/trash، و تصمیم نهایی device-local/workspace در settings و notification state.

## نقطه کنترل مرحله دوم — اتمیک‌سازی Restore و Empty Trash (2026-12-13)

- [x] شکاف transaction در importBackup شناسایی شد: defaults و backup_history پس از commit داده اصلی ثبت می‌شدند.
- [x] importBackup اصلاح شد تا replace/merge، defaults در حالت لازم و backup_history در یک transaction باشند؛ snapshot حفاظتی قبل از transaction باقی می‌ماند.
- [x] شکاف partial completion در emptyTrash شناسایی شد.
- [x] emptyTrash اصلاح شد تا تمام purgeهای یک batch زیر transaction بیرونی و nested transactionهای سازگار Dexie اجرا شوند.
- [x] دو تست fault-injection برای rollback کامل Restore و emptyTrash اضافه شد.
- [ ] Run #75 روی SHA dd1a35c705514ff18fc9902228d3aa15da4f0446 باید سبز شود؛ وضعیت آخرین مشاهده pending است.
- [ ] پس از CI، بررسی exportBackupJson، snapshot retention، backup_history و سازگاری Backup format با migrationهای آتی.
- [ ] ادامه AST audit و transaction/recovery map تمام ۳۰ جدول.

این checkpoint Release ندارد؛ artifact قابل توزیع تولید نشده است.
## نقطه کنترل مرحله دوم — Backup و Snapshot و CI نهایی (2026-12-13)

- [x] تأخیر ثبت `backup_history` تا پس از اعلام موفقیت آغاز ذخیره/دانلود.
- [x] اتمیک‌سازی افزودن Snapshot و prune با حفظ سه نسخه اخیر.
- [x] تست عدم ثبت تاریخچه پیش از save، سقف سه Snapshot و rollback در شکست prune.
- [x] Run #83 روی SHA `1a12a47f8278870d367bbb2bb3a5b9ffc7e62821` سبز شد؛ تمام shared validation و Browser E2E موفق‌اند.
- [ ] اجرای npm audit مستقل با خروجی JSON و تحلیل advisoryهای گزارش اولیه ۲۱ آسیب‌پذیری؛ هیچ `npm audit fix` کورکورانه اجرا نشود.
- [ ] بررسی Backup format version 1 در برابر schema migration و backupهای قدیمی.
- [ ] تکمیل AST audit و transaction/recovery map تمام ۳۰ جدول.
- [ ] تعیین قرارداد device/workspace برای `app_settings` و `notification_state` پیش از شروع Sync.

این checkpoint Release ندارد؛ artifact پلتفرمی جدیدی تولید نشده است.
## نقطه کنترل امنیت زنجیره تأمین — آماده‌سازی npm audit (2026-12-13)

- [x] Workflow مستقل read-only برای ممیزی npm ایجاد شد؛ full و production-only را جدا گزارش می‌کند.
- [x] اجرای زمان‌بندی‌شده ماهانه و اجرای دستی تعریف شد.
- [x] هیچ dependency، package-lock، Release یا artifactی در این تغییر تغییر نکرد.
- [ ] اجرای دستی نخست از GitHub Actions و بررسی گزارش کامل advisoryها.
- [ ] دسته‌بندی یافته‌ها بر اساس production/dev، direct/transitive، شدت، مسیر dependency و fixAvailable.
- [ ] تهیه برنامه اصلاح حداقلی و اجرای جداگانه تست‌ها؛ بدون `npm audit fix --force` کورکورانه.
## نقطه کنترل امنیت npm — یافته‌ها و remediation (2026-12-13)

- [x] اجرای دستی ممیزی مستقل؛ full: 21 مورد (1 critical، 5 high، 14 moderate، 1 low).
- [x] ممیزی production-only؛ دو مورد High: `react-router@7.18.4` و `zod@3.25.76`.
- [x] بررسی lockfile و کاربردها: React Router در SPA با `createBrowserRouter`؛ Zod فقط در `backupSchema.ts` و تمام آرایه‌ها دارای سقف max.
- [x] بررسی Context7: React Router fix در 7.18.5+؛ Zod fix در 4.6.6+ و API سازگاری v3 از مسیر `zod/v3`.
- [x] ایجاد Jira Task `KAN-40` برای remediation و آزمون سازگاری.
- [x] PR #31 ادغام شد: React Router به `^7.18.5` و Zod به `^4.6.7` با مسیر سازگاری `zod/v3` ارتقا یافت.
- [x] Dedicated security validation و post-merge Shared Validation سبز شدند؛ full و production-only `npm audit` هر دو صفر آسیب‌پذیری گزارش کردند.
- [x] PR #32 ادغام شد؛ typecheck، lint، unit/integration، production build، PWA precache، Browser E2E ۱۸/۱۸ و npm audit کامل موفق شدند. استثنای Workbox به‌صورت scoped override ثبت و برای بازبینی upstream نگهداری می‌شود.

## Checkpoint — اتمیک‌سازی Reminder و پرداخت تعهد (2026-12-13)

- [x] F2-08: انتقال تنظیم Reminder موجودیت‌های مالی و کاری به aggregate service commands؛ حذف write دوم Reminder از فرم‌ها.
- [x] transaction-safe کردن setEntityReminder و اتمیک‌سازی read/derive/write در setPlanReminder.
- [x] افزودن تست‌های rollback، fault injection و regression برای مسیرهای Reminder.
- [x] F2-09: انتقال خواندن metadata تعهد به داخل transaction ثبت پرداخت در recordObligationPayment.
- [x] ادغام PR #33 در commit 92e1c8979a4dd1f5ceada42bfb1003aa2fd66691.
- [x] Post-merge Run #49146630128 سبز؛ typecheck، lint، unit/integration، architecture/database audits، native config و Browser E2E موفق.
- [ ] تکمیل ماتریس مالکیت write/read و invariants همه ۳۰ جدول؛ KAN-16 تا این مرحله بسته نشود.
- [ ] بازبینی تمام exported Service commands و callsiteهای غیرمستقیم، به‌ویژه Trash/Reset/Backup و قرارداد device/workspace.
- [ ] تکمیل بررسی سازگاری Backup format v1 با migrationها و رفتار فایل‌های Backup قدیمی.
- هیچ Release یا artifact پلتفرمی در این checkpoint تولید نشد.


## Backup integrity — F2-10 (2026-12-13)

- [x] شناسایی مسیر خطر: missing table → empty array → replace clear → حذف داده محلی.
- [x] fail-closed کردن validation برای هر جدول غایب از DATA_TABLES؛ آرایه خالی صریح معتبر می‌ماند.
- [x] افزودن regression test برای رد Backup ناقص قبل از snapshot و حفظ داده موجود.
- [ ] دریافت Shared Validation سبز، بررسی PR و merge.
- [ ] در مرحله بعد، قرارداد versioned migration برای Backup format/schema به‌صورت مستقل طراحی شود؛ این patch جایگزین migration نیست.


## Checkpoint — F2-10 محافظت از Backup ناقص (2026-12-13)

- [x] رد fail-closed فایل Backup فاقد هر جدول جاری از `DATA_TABLES`؛ آرایه خالی صریح معتبر می‌ماند.
- [x] تست regression: رد فایل ناقص قبل از snapshot/replace و حفظ داده موجود.
- [x] PR #34 با Squash Merge در commit `d5f799153f8200b96d0674d79c9333e4ef8ebfa8` ادغام شد؛ Shared Validation پیش از merge سبز بود.
- [ ] تأیید post-merge workflow.
- [ ] طراحی و تست مستقل versioned migration برای Backup format/schema و تعیین سیاست پذیرش فایل‌های قدیمی.
- [ ] تکمیل ممیزی ownership و read/write semantics همه ۳۰ جدول؛ KAN-16 باز می‌ماند.
- هیچ Release، tag یا artifact پلتفرمی تولید نشد.


## ممیزی سازگاری Backup — 2026-12-14

- [x] تفکیک قرارداد `BACKUP_FORMAT` از نسخه schema داده Backup و نسخه migration داخلی Dexie.
- [x] تأیید شد `DB_SCHEMA_VERSION=1` نسخه Dexie نیست؛ Dexie schema نسخه 2 جداول داخلی Sync را اضافه می‌کند و آن‌ها عمداً خارج از `DATA_TABLES` هستند.
- [x] رفتار validator ثبت شد: format/schema آینده رد می‌شود؛ نبود schemaVersion فعلاً با Warning پذیرفته می‌شود؛ جدول غایب رد می‌شود؛ Zod فیلد ناشناخته را strip می‌کند.
- [x] محدودیت تاریخچه: از تاریخچه قابل‌مشاهده این مخزن fixture معتبر برای Backupهای قدیمی به دست نیامد؛ بنابراین migration حدسی یا پرکردن جدول غایب اجرا نمی‌شود.
- [x] گزارش تفصیلی در `BACKUP_COMPATIBILITY_AUDIT_2026-12-14.md` ثبت شد.
- [x] تغییر نام ثابت به `BACKUP_SCHEMA_VERSION` با حفظ مقدار 1 و بدون دست‌کاری Dexie versions؛ پیاده‌سازی روی شاخه PR #35، CI در انتظار است.
- [x] افزودن تست استقلال نسخه Backup از Dexie (Backup schema=1 در برابر Dexie=2) و تثبیت رفتار legacy بدون schemaVersion؛ CI در انتظار است.
- [ ] افزودن migration واقعی فقط پس از تهیه fixture معتبر از Backup منتشرشده.
- [ ] حفظ fail-closed رفتار F2-10 و اثبات عدم snapshot/write در همه مسیرهای رد.
- [ ] ادامه ممیزی KAN-16 برای ownership و invariants همه ۳۰ جدول.

**محدوده این checkpoint:** فقط مستندات ممیزی تغییر کرده‌اند؛ هیچ runtime code، دیتابیس کاربر، dependency، Release، tag یا artifact پلتفرمی تغییر نکرده است.


## بازتطبیق تکمیلی ممیزی KAN-16 — 2026-12-14

- بازخوانی مستقیم `db.ts` و `store/data.ts` شمارش را تأیید کرد: ۳۰ جدول در Dexie؛ ۲۴ جدول در `DATA_TABLES`؛ دو جدول محلی `backup_history` و `snapshots`؛ چهار جدول داخلی Sync. `backup_history` عضو mirror فروشگاهی است، اما `snapshots` و چهار جدول Sync نیستند.
- جست‌وجوی سراسری `executeLocalCommand` در سورس main فقط تعریف helper و تست‌های آن را نشان می‌دهد؛ هیچ Service تجاری آن را فراخوانی نمی‌کند. Outbox dispatcher، transport، pull/apply و جریان اجرایی حل تعارض نیز در مسیرهای محصولی بررسی‌شده مشاهده نشد. Sync بین دستگاه‌ها همچنان قابلیت عملیاتی نیست.
- بازبینی مجدد `wipeAllData` نشان داد پاک‌سازی ۲۴ جدول و بازسازی defaults از طریق `ensureDefaultsInTransaction` در **یک transaction واحد** انجام می‌شود. snapshot قبل از آن عمداً در transaction جداگانه ثبت می‌شود تا امکان بازیابی باقی بماند.
- تست‌های موجود در `services/__tests__/audit.test.ts` هم موفقیت reset، حفظ snapshot پیش از reset و بازگشت مقدار نام مشتری seedشده، تعداد حساب‌ها و دسته‌بندی‌ها، وجود defaultAccountId در تنظیمات app و باقی‌ماندن یک snapshot را در صورت شکست ایجاد defaults بررسی می‌کند؛ این assertionها به‌تنهایی rollback تمام ۲۴ جدول را اثبات نمی‌کنند. بنابراین یادداشت‌های قدیمی درباره اجرای `ensureDefaults(getDb())` پس از `wipeAllData()` و دو commit برای reset، با سورس فعلی منطبق نیستند و باید به‌عنوان یافته تاریخی/منسوخ خوانده شوند.
- این مرحله فقط بازبینی سورس و تست‌های موجود بود؛ تست جدید یا تغییر runtime انجام نشد. هنوز تمام ۳۰ جدول و همه call graphهای فرم/صفحه به‌صورت نهایی تأیید نشده‌اند.


## Android Gradle dependency audit — 2026-12-18

- The dedicated Android Gradle dependency-audit workflow was merged in PR #53 and manually executed successfully on `main`.
- Successful run: [50158650487](https://github.com/payamsystem/DaftarKar-Private/actions/runs/50158650487), commit `21b7e2c38524254b132ca6f521c26af8551b6b89`.
- The workflow resolved Android release, debug, unit-test, and instrumented-test dependency graphs; generated two Gradle lockfiles and a CycloneDX 1.7 SBOM containing 233 components; and uploaded the reports as an artifact.
- This workflow did not build an APK/AAB, sign an app, publish a release, or upload to a store.
- Important limitation: only 1 of 233 SBOM components currently carries license metadata (232 do not). The Android dependency license review therefore remains open; a successful workflow is not legal/license clearance.
- Gradle output includes deprecated Android Gradle Plugin options and legacy variant APIs. They did not fail this run, but require a planned compatibility review before future AGP upgrades.
- Generated lockfiles and reports are currently retained in the Actions artifact, not committed as project source files.
- Next: map the Android SBOM components to authoritative license metadata, investigate unresolved entries, and decide which generated lockfiles should be version-controlled after reviewing their stability and maintenance impact.

## امنیت و مدل تهدید — 2026-12-18

- ممیزی زنده main نشان داد React Router روی `7.18.7` و Zod روی `4.6.7` قفل شده‌اند؛ React Router 7.18.7 بالاتر از نسخه‌های اصلاح‌شده 7.18.5/7.18.6 است. بااین‌حال KAN-40 هنوز فقط بر اساس نسخه lockfile قابل‌بستن نبود: `backupSchema.ts` از مسیر سازگاری `zod/v3` استفاده می‌کرد.
- PR #54 مسیر import را به API بومی Zod 4 تغییر می‌دهد و آزمون رگرسیون آرایه ۱۰هزارعضوی اضافه می‌کند؛ تا سبزشدن آزمون‌ها و npm audit، remediation کامل محسوب نمی‌شود.
- سند `daftar/docs/THREAT_MODEL.md` ریسک‌های داده محلی، Backup بدون رمزگذاری، ورودی فایل، CSP/Tauri، زنجیره ساخت و Sync آینده را با تفکیک کنترل موجود و کنترل اثبات‌نشده ثبت می‌کند.
- `SECURITY.md` اصلاح شد: مخزن عمومی است؛ متن قبلی که آن را working copy خصوصی معرفی می‌کرد نادرست بود. مسیر گزارش خصوصی فقط در صورت فعال‌بودن GitHub Private Vulnerability Reporting پیشنهاد می‌شود.
- branch protection در این بررسی قابل خواندن نبود (دسترسی API اتصال GitHub به endpoint protection محدود است) و rulesets قابل مشاهده خالی بود؛ KAN-30 همچنان باز می‌ماند.
- داده محلی رمزگذاری مستقل سراسری ندارد و فایل Backup JSON بدون رمزگذاری است؛ این دو مورد ریسک باز و نیازمند تصمیم محصولی/امنیتی هستند. Backend و Sync هنوز عملیاتی نیستند؛ آزمون امنیت API و IDOR به پیش از فعال‌سازی آن‌ها موکول است.

**وضعیت:** Threat Model اولیه مستند شد؛ بررسی و آزمون مستقل امنیتی هنوز انجام نشده است. KAN-39 و KAN-30 باز می‌مانند تا معیارهای پذیرش و دسترسی‌های لازم تکمیل شوند.

## بازبینی مجدد ممیزی داده و مالکیت جداول — 2026-12-18

- پس از تکمیل remediationهای اصلی امنیت npm، گام فعال بعدی در Jira، KAN-16 است: تکمیل مالکیت Read/Write و semantics هر ۳۰ جدول.
- بازبینی main پس از PR #54 نشان داد F2-09 (pre-read پرداخت تعهد) در PR #33 اصلاح شده و تست metadata جاری در `finance.test.ts` وجود دارد؛ یادداشت اولیه F2-09 در ماتریس snapshot تاریخی پیش از اصلاح است.
- ماتریس فعلی ۳۰ جدول را پوشش می‌دهد، اما UI consumer inventory هنوز بر SHA قدیمی‌تر است و باید مجدداً روی HEAD جاری تأیید شود.
- شکاف‌های مشخص KAN-16: آزمون rollback reset برای تمام جدول‌های داده‌دار، ماتریس کامل purge/restore، تعیین تکلیف `notification_state` در Backup و تفکیک field-level `app_settings` پیش از Sync.
- چهار جدول Sync فعلاً زیرساخت رزروشده‌اند و Sync عملیاتی نیست؛ پیاده‌سازی Backend/Sync تا بستن قرارداد داده و امنیت workspace به تعویق می‌ماند.
- هیچ build پلتفرمی یا Release برای این ممیزی لازم نیست.



## KAN-39 — کنترل ورودی Backup و مرز لینک خارجی (2026-12-18)

- [x] PR #58 با Squash در commit `cf5c69dea4ddb424dabfcf2bd92f2a1287824be0` ادغام شد؛ تست‌های `safeHref` و `externalLinkTarget` طرح‌های مجاز HTTP(S)، tel و mailto و رد javascript/data/file را پوشش می‌دهند.
- [x] CSP دسکتاپ و navigation guard موبایل در بازبینی ایستا تأیید شدند؛ این نتیجه معادل آزمون نفوذ یا اثبات نبود XSS در کل برنامه نیست.
- [x] شکاف TM-03 شناسایی شد: سقف ۵۰ MiB فقط در صفحه انتخاب فایل اعمال می‌شد، درحالی‌که `parseBackupText` مرز سرویس مشترک برای فایل انتخابی و snapshotهای محلی است.
- [ ] PR بعدی باید سقف ۵۰ MiB را در خود `parseBackupText` enforce کند و آزمون کند که ورودی بزرگ پیش از JSON.parse رد می‌شود.
- [ ] پس از CI، بررسی جداگانه سقف تعداد رکوردهای هر جدول و مصرف حافظه/CPU در validation؛ این patch به‌تنهایی fuzzing یا آزمون resource exhaustion کامل نیست.
- [ ] موارد باز بزرگ‌تر KAN-39: رمزگذاری Backup و داده محلی، CSP/DOM XSS وب، ممیزی کامل فرمان‌های native و آزمون مستقل.
- هیچ build پلتفرمی یا Release برای این مرحله لازم نیست.


## KAN-39 — آماده‌سازی CSP نسخه Web/PWA (2026-12-18)

- [x] بازبینی `daftar/index.html`، `vite.config.ts`، `public/.htaccess` و ثبت Service Worker انجام شد.
- [x] اسکریپت همگام‌سازی تم که پیش از اولین paint اجرا می‌شود از HTML داخلی خارج و به `public/theme-init.js` منتقل شد؛ اجرای هم‌زمان و بدون `async/defer` حفظ شده تا پرش تم ایجاد نشود. این تغییر یک گام آماده‌سازی برای حذف نیاز به `unsafe-inline` در `script-src` است.
- [x] بررسی سورس فعلی، وابستگی خارجی لازم برای runtime اصلی را اثبات نکرد؛ فونت اصلی از بسته محلی می‌آید. وجود URLهای کاربر برای پیوست‌ها به معنی نیاز CSP به `connect-src` خارجی نیست.
- [ ] CSP وب هنوز اعمال نشده است. پیش از enforce باید خروجی production و منابع واقعی `script/style/img/font/connect/worker` بررسی شوند؛ `style-src` ممکن است به‌دلیل style attributeهای پویا به سیاست جداگانه نیاز داشته باشد.
- [ ] هدرهای زنده `https://psqh.ir` و پیکربندی واقعی cPanel از دسترسی فعلی قابل تأیید نبودند. فایل `.htaccess` مخزن لزوماً ثابت نمی‌کند همین نسخه روی هاست فعال است.
- [ ] مرحله بعد: ایجاد مسیر گزارش CSP قابل‌دسترسی و قابل‌پایش یا انتخاب روش جمع‌آوری گزارش؛ اجرای `Content-Security-Policy-Report-Only` در محیط آزمایشی؛ رفع violationها؛ سپس enforce با تست Web/PWA و Service Worker.
- هیچ نسخه‌ای Build یا منتشر نشده و هیچ تغییری روی هاست زنده اعمال نشده است.


## اصلاح مسیر SDK اندروید و خروجی فروشگاهی — 2026-12-18

- مستندات رسمی Android Developers تأیید می‌کند Android 17 / API 37 از ۱۶ ژوئن ۲۰۲۶ منتشر شده و تنظیمات compileSdk = 37 و targetSdk = 37 پایدار هستند؛ بنابراین استفاده از sdkmanager --channel=3 و بسته android-37.0 در workflow قدیمی، انتخاب اشتباه Canary بوده است.
- workflow اندروید به بسته پایدار platforms;android-37 تغییر داده شد و ساخت هم‌زمان APK و AAB برای حالت market اضافه شد. AAB پس از ساخت با jarsigner بررسی و fingerprint گواهی آن با secret پیکربندی‌شده مقایسه می‌شود؛ checksum نیز تولید می‌شود.
- این تغییر هنوز در شاخه PR است؛ تا CI و اجرای واقعی workflow سبز نشوند، رفع مشکل یا آماده‌بودن AAB را قطعی اعلام نکنید. هیچ فایل keystore یا secret تغییر داده نشده است.
- این اصلاح به‌تنهایی تکمیل ممیزی مجوزهای ثالث، تأیید حقوقی، آزمون دستگاه، انتشار در Bazaar/Myket/Google Play یا آماده‌سازی macOS/iOS نیست.


## KAN-39 — تولید artifact مستقل Web/PWA برای ممیزی CSP (2026-12-18)

- چون Shared Validation فعلی فقط typecheck، lint، آزمون‌ها و Browser E2E را اجرا می‌کند و artifact تولیدی Web/PWA را نگه نمی‌دارد، workflow مستقل `.github/workflows/web-csp-artifact.yml` اضافه شد.
- این workflow فقط با تغییر فایل‌های مرتبط Web/PWA اجرا می‌شود؛ `npm ci` و `npm run build` را اجرا می‌کند، وجود `index.html`، bootstrap تم، manifest و Service Worker را بررسی می‌کند و فهرست فایل‌ها و SHA-256 آن‌ها را در artifact ثبت می‌کند.
- Artifact با نام مبتنی بر SHA و مهلت نگهداری ۷ روز upload می‌شود؛ هیچ Windows/Linux/Android/macOS/iOS build، امضا، Release یا deploy اجرا نمی‌شود.
- تغییر در شاخه `security/kan39-web-csp-artifact-build-2026-12` آماده PR است؛ تا CI موفق و artifact واقعی دریافت و بررسی نشود، این مرحله تکمیل‌شده محسوب نمی‌شود.
- پس از بررسی artifact، باید originها و رفتارهای script/style/font/image/worker را ثبت و Report-Only را در محیط کنترل‌شده آزمایش کنیم. CSP هنوز enforce نمی‌شود و headerهای زنده `psqh.ir`/cPanel همچنان نیازمند بررسی جداگانه‌اند.


## گیت بعدی انتشار Android — مدرک عمومی اثرانگشت گواهی (2026-12-18)

- ممیزی Android Gradle پس از ادغام PR #95 با اجرای موفق run `50367022191` تکمیل شد؛ شواهد در PR #97 به‌روزرسانی و ادغام شد.
- بازبینی workflow فروشگاهی نشان داد fingerprint گواهی APK در log چاپ و fingerprint AAB فقط با secret مقایسه می‌شد؛ هیچ مدرک عمومی مستقل در Artifact/Release ذخیره نمی‌شد.
- اصلاح پیشنهادی در PR جاری: استخراج fingerprint از APK و AAB، تطبیق دقیق دو مقدار، تولید `ANDROID-SIGNING-CERTIFICATE-SHA256.txt` و ثبت مقدار در `RELEASE-METADATA.txt`. فایل عمومی همراه Artifact و Draft Release قرار می‌گیرد؛ هیچ secret یا private keystore منتشر نمی‌شود.
- این تغییر workflow/script است و به‌خودی‌خود Build یا Release اجرا نمی‌کند. پس از ادغام، برای اثبات عملی باید یک market workflow اجرا و Artifact آن بررسی شود؛ تا آن زمان گیت fingerprint عملیاتی بسته نیست.


## گام جاری — Native secure storage (2026-12-19)

- Web session hardening در PR #112 ادغام و CI آن سبز شده است؛ Native refresh-token storage هنوز پیاده نشده.
- گام بعد: پیاده‌سازی backendهای بومی برای Windows Credential Manager، macOS/iOS Keychain و Linux Secret Service و Android Keystore با fail-closed behavior. از `keyring-core` و backendهای دقیق استفاده شود؛ از CLI feature و storeهای اضافی اجتناب شود.
- Android نیازمند بررسی دقیق Context/NDK initialization در MainActivity سفارشی است؛ هیچ permission شبکه یا Sync activation در این مرحله اضافه نشود.
- Access token فقط حافظه‌ای، refresh token فقط در OS secure store؛ logout باید credential را حذف کند. تست‌های منفی برای نبود store/DBus/permission و خطای backend لازم‌اند.
- Feature flag حساب/Sync خاموش باقی بماند؛ هیچ Build/Release/production deploy تا نیاز واقعی انجام نشود.


## Account deletion safety — dry-run audit merged (2026-12-19)

- PR #124 was squash-merged as `5dc903edd21be59a8bd6364f2500806471bccd08`; all four checks passed on head `824babd8d12a7d9fcc811c1cfb13c36b4583f051` (PHP syntax/foundation, MariaDB Sync API integration, Shared code validation, change classification).
- Added CLI-only `server/bin/account-deletion-dry-run.php` and `server/docs/ACCOUNT_DELETION_DRY_RUN.md`. The report is read-only, bounded to 1–100 candidates, reports FK reference counts and workspace/Sync provenance blockers, and always assigns `manual_policy_review_required`.
- This is an audit/reporting capability only. It does not purge, anonymize, revoke, email, write audit events, or run as cron. No production migration/deployment was performed.
- Next: design the purge policy and execution contract (legal/retention holds, backup/restore replay, email reuse, workspace disposition, audit/IP retention, locking/idempotency/retry and cPanel scheduling). Keep destructive execution blocked until policy and staging evidence are approved.


## وضعیت اجرایی KAN-16 — به‌روزرسانی 2026-12-20

- PRهای ممیزی/آزمون #168 تا #179 (به‌جز #177 که گزارش triage را تکمیل کرد) در main ادغام شده‌اند؛ PR #178 و #179 آزمون‌های تکمیلی FK، purge ویژه و rollback را اضافه کردند.
- معیارهای باقیمانده KAN-16: تطبیق کامل ۳۱ جدول با UI/Service/Backup/Reset/Sync، تکمیل ماتریس FK و rollback همه purgeهای چندجدولی، و بررسی دو export فاقد callsite شناسایی‌شده بدون حذف تا اثبات نبود مصرف‌کننده.
- MA-01..MA-03 و F2-08/F2-09 رفع شده‌اند و نباید به‌عنوان آیتم باز در نقشه راه تکرار شوند.
- پس از تکمیل شواهد و پذیرش KAN-16، مرحله KAN-32 طبق ADR آغاز می‌شود؛ تا آن زمان رفتار runtime و مرزهای ماژولار تغییر نمی‌کنند.
- Sync شبکه‌ای خاموش باقی می‌ماند؛ هیچ store submission انجام نمی‌شود و دانلود عمومی GitHub Releases فعال و دست‌نخورده است.


## KAN-16 — category/channel race coverage و app_settings boundary (2026-12-21)

- PR #188 با موفقیت ادغام شد: `5757888a7bda7061959d92c0ec7c185bf530f2a8`. Shared Validation run `50687598153` تمام شد و همه مراحل موفق بودند؛ شامل Browser E2E، production Web/PWA build، CSP Report-Only و isolated enforced-mode verification و production output inventory.
- تست‌های هم‌زمانی مرجع category برای Transaction/Project/Customer/Task و مرجع channel برای Customer/Lead create/update تکمیل شد. این گام test-only بود.
- ممیزی بعدی باید یکپارچه‌سازی نهایی ماتریس ۳۱ جدول، تکمیل FK/purge rollbackهای باقیمانده، اثبات مرز dynamic/runtime برای دو Service candidate و تعیین سیاست field-level برای Backup در `app_settings` را ادامه دهد.
- نکته مهم: D-016 مالکیت منطقی فیلدهای `app_settings` را برای Sync مشخص می‌کند، اما جدول هنوز یک رکورد فیزیکی است؛ Backup export کل رکورد را صادر می‌کند، Replace کل رکورد را جایگزین می‌کند و Merge از جایگزینی آن صرف‌نظر می‌کند. این رفتار با تفکیک منطقی Sync یکی نیست و نباید خلاف آن مستند شود.
- KAN-16 همچنان In Progress است. Sync شبکه‌ای خاموش؛ store submission متوقف؛ دانلود عمومی GitHub Releases برقرار. هیچ Release/deploy/migration یا تغییر مسیر دانلود در این گام انجام نشده است.


## گام بزرگ ممیزی یکپارچه KAN-16 — 2026-12-21

سند یکپارچه [KAN16_INTEGRATED_31_TABLE_EXIT_REVIEW_2026-12-21.md](KAN16_INTEGRATED_31_TABLE_EXIT_REVIEW_2026-12-21.md) ایجاد شد. این سند شواهد ۳۱ جدول را در یک crosswalk واحد با مالک، مصرف‌کننده/نویسنده، Store، Backup، Reset، Trash، Sync و استثناها کنار هم قرار می‌دهد و گیت خروج KAN-16 را به‌صورت قابل‌بررسی ثبت می‌کند. موارد unresolved از جمله API staging، مرز field-level برای app_settings و محدودیت اثبات مصرف‌کننده خارجی دو Service candidate صریحاً باز نگه داشته شده‌اند. این سند به‌تنهایی مجوز بستن KAN-16 یا شروع KAN-32 نیست.


## بازتطبیق نهایی سورس KAN-16 — 2026-12-21

- گزارش [KAN16_FINAL_SOURCE_RECONCILIATION_2026-12-21.md](KAN16_FINAL_SOURCE_RECONCILIATION_2026-12-21.md) سورس Dexie v4 و `trash.ts` را رابطه‌به‌رابطه تطبیق داد؛ parent FKها، روابط ویژه اقساط/رشد، تاریخچه polymorphic، category/channel writerها و رفتار Backup/Reset مستند شدند.
- در این بازبینی نقص runtime جدیدی که تغییر حدسی کد را توجیه کند پیدا نشد. تست‌های موجود rollback برای ۲۳ جدول Backup و ۲۴ جدول Reset، چرخه ۱۶ نوع Trash، purgeهای ویژه و raceهای category/channel را پوشش می‌دهند.
- تصمیم D-022 مالک درباره حذف فیلدهای device-local از Backup تصویب و پیاده‌سازی شد؛ فقط فیلدهای workspace منتقل می‌شوند و Replace/Merge تنظیمات محلی مقصد را حفظ می‌کنند.
- پذیرش Sync staging همچنان به API واقعی/محیط میزبانی‌شده نیاز دارد؛ شبکه فعال نمی‌شود. KAN-16 همچنان In Progress است.


## سیاست نهایی Backup برای app_settings — D-022 (2026-12-21)

- تصمیم مالک: گزینه دوم تصویب شد. Backup قابل‌انتقال فقط `currencyLabel`، `reminders` و `advertisingCategoryId` را منتقل می‌کند؛ ترجیحات ظاهری، اعلان‌ها و defaultهای حساب/دسته مختص دستگاه باقی می‌مانند.
- `app_settings` همچنان یک رکورد فیزیکی است و migration یا تغییر schema Dexie انجام نشده است. خروجی Backup برای حفظ سازگاری ساختاری، مقادیر خنثی/تهی برای فیلدهای محلی می‌نویسد.
- Restore در Replace تنظیمات workspace را اعمال می‌کند و ترجیحات دستگاه مقصد را نگه می‌دارد؛ defaultها با نام حساب و نوع+نام دسته به داده بازیابی‌شده نگاشت می‌شوند. اگر معادل وجود نداشته باشد، pointer تهی می‌شود. Merge نیز تنظیمات workspace را وارد می‌کند ولی local settings/default IDs را نگه می‌دارد.
- Backup schema به v3 افزایش یافت؛ نسخه‌های قدیمی 1 و 2 همچنان پذیرفته می‌شوند و مقادیر محلی آن‌ها نادیده گرفته می‌شود.
- تست‌های encrypted round-trip، legacy v2، Merge بین‌دستگاهی و حفظ/نگاشت پیش‌فرض‌ها به مجموعه regression افزوده شدند.

- PR #192 با commit `d16bfde4dad853b0922095d2149d1be0e95cee2e` ادغام شد؛ Shared Validation run #881 (`50740029838`) روی SHA نهایی PR کامل سبز است، شامل Unit/Integration، auditها، Browser E2E، Web/PWA build، CSP Report-Only و enforced-mode. هیچ Release یا store submission انجام نشد.


## Sync API — staging deployment readiness (2026-12-22)

- PR #163 added disposable MariaDB + HTTP API acceptance in CI; both `Sync API Integration` run `51028157925` and Shared Validation run `51028158053` completed successfully on main commit `cad32afd96bcdbde96ba8e5899e8da84129f6017`.
- The next implementation package adds `server/bin/staging-preflight.php`, configuration regression tests and [SYNC_STAGING_DEPLOYMENT_RUNBOOK.md](../../server/docs/SYNC_STAGING_DEPLOYMENT_RUNBOOK.md). Preflight validates PHP/PDO, DB settings, rate-limit secret length, exact HTTPS Web origin, mail sender and explicit account-deletion grace policy; optional `--check-db` executes read-only `SELECT 1`.
- Deployment remains manual and blocked until a separately owned staging hostname, isolated database/user, HTTPS, runtime secrets and controlled mail destination are provisioned. The runbook explicitly prohibits production DB reuse, production deployment, public diagnostics and committing secrets.
- This is deployment readiness, not proof of hosted staging or multi-device acceptance. Real login/refresh/replay/revocation, Sync push/pull/snapshot and native OS credential acceptance remain Not Run until an isolated staging environment and test devices are available.
- Public Sync remains disabled (`VITE_ENABLE_SYNC_ACCOUNT_UI=false`); store submissions remain paused; public GitHub Releases/downloads remain unchanged.


## Permanent API host preparation — 2026-12-22

- مالک ایجاد زیردامنه `api.psqh.ir` و پایگاه داده/کاربر مستقل را اعلام کرده است؛ نام‌های ارسالی در گفت‌وگو ثبت شده‌اند اما عمداً در مخزن عمومی تکرار نمی‌شوند. رمز عبور هرگز در چت یا GitHub قرار نمی‌گیرد.
- بازبینی واقعی سورس نشان داد طراحی قبلی نشست Web فقط same-origin بود و برای معماری دو زیردامنه کار نمی‌کرد: `credentials: same-origin`، محدودیت URL در کلاینت، رد `Sec-Fetch-Site: same-site` و نبود CORS.
- شاخه `feat/api-psqh-cross-origin-session` برای پشتیبانی محدود و دقیق از `https://psqh.ir` به `https://api.psqh.ir` ایجاد شد: CORS credentialed با allowlist دقیق، CSRF bootstrap از API، نگهداری token فقط در حافظه و پذیرش same-site همراه با رد cross-site.
- راهنمای دائمی cPanel در `server/docs/API_CPANEL_PERMANENT_DEPLOYMENT.md` اضافه شد. ساختار document root، حفاظت secrets، دسترسی دیتابیس، ترتیب Migrationهای 001 تا 009، ایمیل، proxy/IP، backup و گیت‌های عملیاتی را پوشش می‌دهد.
- این تغییر فقط آمادگی فنی است؛ feature flag عمومی خاموش می‌ماند، هیچ Migration اجرا نشده، API روی هاست آپلود/منتشر نشده و Releaseهای عمومی تغییر نمی‌کنند. پذیرش واقعی مرورگر و cPanel و تصمیم‌های retention/privacy همچنان باز هستند.


## استقرار واقعی نسخه وب — 2026-12-23

- مالک پروژه تأیید کرد نسخه وب روی `https://app.psqh.ir/dashboard` به‌طور کامل باز می‌شود و مسیرهای داخلی، نصب‌پذیری و کارکرد آفلاین را نیز بررسی کرده و همه موارد درست کار می‌کنند.
- این تأیید، پذیرش عملیاتی نسخه وب روی دامنه را ثبت می‌کند؛ CI یا بررسی HTTP به‌تنهایی جایگزین این تأیید کاربر نیست.
- معماری رسمی: `psqh.ir` وب‌سایت Payam System، `app.psqh.ir` برنامه دفترکار و `api.psqh.ir` میزبان API است.
- گام بعدی: آماده‌سازی امن API دائمی و اصلاح تمام تنظیمات مبدأ وب به `https://app.psqh.ir`. تا بسته‌شدن گیت‌های امنیت، حریم خصوصی، پشتیبان‌گیری و پذیرش میزبانی، Sync و حساب عمومی خاموش می‌مانند؛ هیچ Migration یا انتشار API با این ثبت انجام نشده است.
- دانلودهای عمومی GitHub برقرار و انتشار فروشگاهی همچنان متوقف است.


## API private-path probe checkpoint — 2026-12-24

- مالک تأیید کرد Document Root دامنه `api.psqh.ir` در cPanel دقیقاً `/home/payamsystem/daftarkar-api/server/public` است.
- هر پنج مسیر `src/`، `migrations/`، `bin/`، `private-config/bootstrap.php` و `.git/config` در مرورگر پاسخ بدنه `{"error":"not_found"}` داده‌اند.
- چون کد وضعیت HTTP (status line) هنوز جداگانه ثبت نشده، این نتیجه **owner-reported preliminary denial** است، نه PASS قطعی امنیتی. گام بعد: تأیید HTTP 403/404 از Network panel یا ابزار مرورگر؛ سپس CORS/CSRF/cookie.
- KAN-24 همچنان In Progress؛ هیچ تنظیم هاست، فایل، Migration یا رفتار Sync تغییر نکرد.


## API private-path security gate — 2026-12-24

- Owner confirmed the cPanel Document Root is exactly `/home/payamsystem/daftarkar-api/server/public`.
- Owner confirmed all five probes (`src/`, `migrations/`, `bin/`, `private-config/bootstrap.php`, `.git/config`) returned HTTP 403 or 404. The private-path exposure gate is **PASS**.
- Next KAN-24 step: browser acceptance of CORS, CSRF and refresh-cookie behavior using exact Origin `https://app.psqh.ir`. Email, auth/session and workspace isolation remain open; KAN-24 remains In Progress.


## اتصال اختیاری به API و همگام‌سازی — تصمیم اجرایی 2026-12-24

- تصمیم محصول: DaftarKar همیشه به‌صورت Local-first/Offline-first و بدون حساب/اینترنت قابل استفاده می‌ماند؛ اتصال شبکه فقط با ورود کاربر به «تنظیمات ← حساب و همگام‌سازی» یا درخواست بررسی مجدد آغاز می‌شود.
- PR در شاخه `feat/opt-in-runtime-api-connection` مرحله اول Web را اضافه می‌کند: فایل عمومی runtime config خارج از bundle، بررسی credential-free سلامت API، وضعیت اتصال و retry دستی. درخواست health فقط GET و بدون Cookie/Authorization/داده شخصی است؛ timeout برابر ۷ ثانیه و بدون polling پس‌زمینه.
- `enableAccountSync=false` باقی می‌ماند؛ سلامت API به‌تنهایی ثبت‌نام/ورود یا Sync را فعال نمی‌کند. Native network و Android permission نیز دست‌نخورده‌اند.
- گام بعد از merge/build: تنظیم `apiBaseUrl` در فایل `runtime-config.js` روی هاست برنامه و آزمون CORS دقیق `https://app.psqh.ir`؛ مقدار `enableAccountSync` باید false بماند.
- مراحل بعدی: تکمیل پذیرش CORS/CSRF/refresh-cookie و ایمیل؛ سپس auth/session، دستگاه‌ها، Notes pilot، تعارض/cursor/snapshot و پذیرش دو دستگاه. جزئیات و معیارها: [OPT_IN_API_CONNECTION_ARCHITECTURE_2026-12-24.md](OPT_IN_API_CONNECTION_ARCHITECTURE_2026-12-24.md).
- هیچ deploy، migration، حساب واقعی، purge/cron، فعال‌سازی Sync عمومی یا store submission انجام نشده؛ GitHub Releases عمومی حفظ می‌شود.


## 2026-12-24 — اصلاح بارگذاری اتصال اختیاری

- بازبینی PR #204 نشان داد runtime-config.js که در index.html بارگذاری می‌شد، هنگام startup و حتی reload آفلاین درخواست شبکه ایجاد می‌کرد؛ این رفتار با تصمیم Offline-first مغایر بود.
- اصلاح در همان شاخه انجام شد: حذف script سراسری، جایگزینی با runtime-config.json و دریافت lazy فقط هنگام بازشدن تب «حساب و همگام‌سازی» یا retry دستی. دریافت JSON دارای no-store و خطای شبکه به‌صورت امن و بدون اثر بر داده محلی مدیریت می‌شود.
- Workbox فایل runtime JSON را precache نمی‌کند و .htaccess هدر no-store دارد. مقدار enableAccountSync=false و محدودیت‌های Native/Store حفظ شده‌اند.
- PR #204 همچنان نیازمند CI سبز و بازبینی نهایی است؛ هنوز deploy یا merge را فرض نکنید.


- During the same CI pass, an existing backup-snapshot retention test exposed a real millisecond-timestamp tie: snapshots created within one millisecond were not guaranteed to be pruned chronologically. `takeSnapshot` now assigns monotonic ISO timestamps inside the existing Dexie transaction before pruning. This is a local-data integrity fix; it does not change backup retention policy (still latest three) or any server-side purge behavior.

## گام اتصال اختیاری — بسته وب پس از ادغام PR #204 (2026-12-24)

- PR #204 در commit `a1689bebc12350818724ed0d95f75edb3c193c3b` وارد main شد؛ سه workflow پس از merge موفق شدند: Shared Validation، Sync API Integration و DaftarKar Web cPanel Package.
- بسته cPanel با artifact `daftarkar-web-app-psqh` (ID: `17760915379`) از همان commit ساخته و preflight شد.
- در بسته، `runtime-config.json` با `apiBaseUrl` خالی و `enableAccountSync=false` قرار دارد؛ فایل runtime از precache خارج است و `.htaccess` آن را no-store می‌کند. API origin داخل bundle کد نشده است.
- **استقرار هنوز انجام نشده است.** مالک باید فایل ZIP داخلی را در Document Root برنامه با File Manager cPanel نصب و runtime config عمومی را فقط برای health check به `https://api.psqh.ir` تنظیم کند؛ `enableAccountSync=false` حفظ شود.
- آزمون بعدی مالک: reload آفلاین بدون درخواست شبکه در startup، سپس بازکردن Settings → Account and Sync و اجرای health check دستی؛ نتیجه و CORS از Origin دقیق `https://app.psqh.ir` ثبت شود.
- جزئیات و معیارهای پذیرش: [OPT_IN_API_WEB_DEPLOYMENT_ACCEPTANCE_2026-12-24.md](OPT_IN_API_WEB_DEPLOYMENT_ACCEPTANCE_2026-12-24.md).
- KAN-42 در In Progress می‌ماند. این گام ثبت‌نام، ورود، Sync، API deployment، migration، native network permission یا store submission را فعال نمی‌کند.

## 2026-12-24 — Web-origin API connection acceptance

- Owner verified the deployed Web client can load its public runtime configuration with `apiBaseUrl=https://api.psqh.ir` and `enableAccountSync=false`.
- Owner then opened Settings → Account and Sync; the UI reported the service available and basic connection established using the credential-free health endpoint.
- This closes the basic deployed Web-origin reachability milestone only. CORS/authentication/session/Sync acceptance remains open; both Sync gates remain disabled.


## Next acceptance milestone — browser security after CORS preflight (2026-12-25)

- Completed: production CORS preflight allow/reject gate. Exact app origin receives 204 with credentials and expected methods/headers; unrelated origin receives 403 without ACAO.
- Current milestone: browser-level CSRF bootstrap and refresh-cookie validation, then synthetic-only auth/session lifecycle and workspace isolation.
- Not accepted by preflight alone: credentialed browser requests, cookie delivery/rotation, CSRF enforcement, registration/login, email verification, or Sync.
- Safety gates unchanged: no real accounts or personal data, no public Sync activation, no migrations rerun, no purge/cron, no store submissions. GitHub Releases remain available.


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


## 2026-12-25 — Sync multi-device readiness source audit

- **Scope:** source-level audit of the existing Notes Sync implementation only. No production API calls for Push/Pull/Snapshot, no database/configuration change, no deployment, no migration, and no flag change were performed.
- **Server evidence:** `SyncService` uses workspace-scoped operation IDs and request hashes for idempotent Push; compares `base_revision` under record locks and records explicit conflicts without overwriting the server record; updates record revision, workspace sequence, change ledger and operation receipt in one transaction. Pull validates the cursor against the high-water mark and retained floor, bounds page size, and returns ordered changes.
- **Snapshot evidence:** sessions are bound to user/device/workspace; only a SHA-256 token hash is stored; the server captures a stable sequence boundary under the same workspace-state lock as Push, materializes a bounded snapshot (10,000 records / 8 MiB), enforces ordered page progress and a 30-minute expiry, and refuses finish until all pages have been read. Membership is rechecked on page and finish requests.
- **Client evidence:** Snapshot is deliberately Notes-only. The client validates session/page metadata and SHA-256 digest, stages pages in Dexie, rejects unsupported entity types and duplicate IDs, then performs a workspace-scoped atomic swap. Pending/blocked Outbox entries and unresolved conflicts are preserved/quarantined; the cursor is set to the snapshot boundary so later Pull can replay subsequent changes. Snapshot token remains memory-only; a restart requires a new session.
- **Test evidence boundary:** repository integration and contract tests cover MariaDB/HTTP/auth/Sync invariants, including membership-revocation races. The latest default-branch commit is documentation-only; its push workflows (Shared Validation and Web cPanel Package) passed, but they do not execute the Sync API Integration workflow because no `server/**` path changed. No new test run is claimed in this checkpoint.
- **Operational blockers:** Production login returned `invalid_credentials`; the response does not identify whether password or account state caused rejection. Do not retry with guessed credentials or modify the password/database manually. A dedicated isolated staging hostname/database/configuration and a reliable synthetic login path are still required for two-identity/two-device acceptance.
- **Scope limitation:** only Notes are in the current client Sync pilot. Tasks/Contacts and other product domains are not accepted for Sync. Native networking/OS credential storage are also outside this Web-only checkpoint.
- **Safety:** keep `enableAccountSync=false`, `VITE_ENABLE_SYNC_ACCOUNT_UI=false`; do not run migrations 001–009 again; no retention/purge/cron, ledger pruning, production snapshot cleanup, native network permission, public Sync activation, store submission or release change. Public GitHub Releases remain available.
- **Next execution package:** provision isolated staging with independent host/DB/secrets and backup; validate a synthetic account path there; then run the operational runbook scenarios A–G on two independent browser/device databases, record evidence, and separately assess native secure storage. KAN-24 and KAN-42 remain In Progress.


## تکمیل یکپارچه مدیریت حساب — 2026-12-25

- رابط موجود ثبت‌نام، تأیید ایمیل، ورود، بازیابی/بازنشانی گذرواژه، خروج از حساب و مشاهده/لغو دستگاه‌ها حفظ شد؛ بازنویسی مسیرهای احراز هویت انجام نشد.
- قابلیت دریافت خروجی JSON حساب به رابط تنظیمات افزوده شد و از endpoint احراز‌شده `GET /api/v1/account/export` استفاده می‌کند.
- رابط ثبت درخواست حذف حساب افزوده شد؛ گذرواژه فعلی درخواست می‌شود و تأیید نهایی همچنان به ایمیل و سیاست موجود سرور وابسته است. حذف فیزیکی/پاک‌سازی خودکار فعال نشده است.
- درخواست حذف در وب از CSRF token و credentialed cookie استفاده می‌کند؛ آزمون کلاینت برای export و CSRF-protected deletion request افزوده شد.
- این تغییرات فقط در شاخه `feat/complete-account-management` هستند؛ هنوز merge، deploy یا پذیرش production محسوب نمی‌شوند. ارسال ایمیل واقعی، تأیید حساب، نشست معتبر، آزمون end-to-end و تأیید سیاست حذف همچنان شرط پذیرش‌اند.
- حساب اختیاری و حالت local-first حفظ شده‌اند. `enableAccountSync=false` و `VITE_ENABLE_SYNC_ACCOUNT_UI=false` بدون تغییر باقی می‌مانند؛ هیچ Sync عمومی، migration، purge/cron یا انتشار فروشگاهی فعال نشده است.

 
## Account security completion package — 2026-12-25
- [x] Add authenticated change-password API; verify the current password and enforce the existing 12–72 byte policy.
- [x] Revoke all active sessions and access tokens after a password change; consume outstanding password-reset tokens.
- [x] Expose the authenticated account security-event feed, scoped to the current user and limited to the latest 50 events.
- [x] Add Account & Sync settings controls for password change and on-demand security history.
- [x] Extend client, API-contract and integration coverage.
- [ ] Validate SMTP delivery and the complete lifecycle in isolated staging; no production credential tests.
- [x] PR #207 merged after green CI (Shared Validation, Sync API Integration, API cPanel Package and Web cPanel Package).
- [ ] Validate SMTP delivery and the complete lifecycle in isolated staging; no production credential tests.
- Safety remains unchanged: account optional, local-first default; public Sync stays disabled; no production deployment or migration.


## Account profile and verified email change — 2026-12-25
- [x] Add minimal profile fields (`display_name`, `pending_email`) through additive migration 010; do not run it in production without backup and explicit deployment approval.
- [x] Add authenticated profile read/update endpoints and settings UI.
- [x] Add current-password-protected email-change request, one-time verification to the new address, atomic pending-address/token creation, single-use confirmation and global session revocation.
- [x] Include profile fields in account export; extend API contract, client and MariaDB integration coverage.
- [ ] Complete PR review/CI and merge.
- [ ] Verify real mail delivery, SPF/DKIM/DMARC and complete lifecycle in isolated staging; production email and deployment remain unverified.
- Account remains optional/local-first. Sync stays disabled; no production migration, deployment or store submission.


## 2026-12-25 — تکمیل ماژول پروفایل و تغییر ایمیل (PR #208)

- PR #208 با موفقیت در `main` ادغام شد؛ merge commit: `c46291464c7783e0e5a8c1b13ff230ea178420d9`.
- پروفایل حساب اکنون قابلیت خواندن/ویرایش نام نمایشی دارد؛ تغییر ایمیل با تأیید گذرواژه فعلی آغاز می‌شود و نشانی قبلی تا اثبات مالکیت نشانی جدید معتبر می‌ماند.
- کد تأیید یک‌بارمصرف است؛ پس از تأیید ایمیل جدید، نشست‌ها و access tokenهای قبلی باطل می‌شوند و ورود مجدد لازم است. خروجی حساب نیز فیلدهای پروفایل را شامل می‌شود.
- CI روی head نهایی PR سبز بود: Shared Validation، Sync API Integration، API cPanel Package و Web cPanel Package.
- اجرای Migration 010، ارسال واقعی ایمیل، آزمون چرخه کامل با حساب‌های واقعی و staging مستقل همچنان باز است؛ هیچ production deploy یا تغییر دیتابیس انجام نشده است.
- گیت‌ها بدون تغییر: حساب اختیاری و Local-first؛ `enableAccountSync=false` و `VITE_ENABLE_SYNC_ACCOUNT_UI=false`؛ بدون purge/cron، انتشار فروشگاهی یا تغییر Release.


## 2026-12-25 — Production account rollout plan
- The owner chose rollout on the existing Production environment instead of provisioning a separate staging environment. This changes the intended operational path; it does not waive backup, schema inspection, migration review, or explicit stop conditions.
- Added `server/docs/PRODUCTION_ACCOUNT_ROLLOUT_RUNBOOK_2026-12-25.md` covering read-only inventory, verified backup, one-time migration 010, API/Web deployment, real-inbox acceptance, rollback, and safety gates.
- For merge commit `c46291464c7783e0e5a8c1b13ff230ea178420d9`, Shared Validation, Sync API Integration, API cPanel Package, and Web cPanel Package push workflows all completed successfully. Web package job and artifact upload succeeded (run `51736865985`). This is build/package evidence, not proof of Production deployment.
- Production backup/schema review, migration 010, API/Web deployment, live email delivery, and owner-operated real-account acceptance remain pending. Current connected tools do not expose cPanel or the production database console.
- Preserve `enableAccountSync=false` and `VITE_ENABLE_SYNC_ACCOUNT_UI=false`; no Sync activation, purge/cron, store submission, or release change is authorized.

## 2026-12-25 — Web account and Notes Sync activation

- Owner explicitly requested activation of the Web account and Notes Sync entry points.
- PR #215 changes the public runtime config to `apiBaseUrl=https://api.psqh.ir` and `enableAccountSync=true`, with a unit test for the explicit runtime gate.
- The Account and Sync screen remains the only point that fetches runtime config. The app remains local/offline-first; no startup API call or automatic personal-data transfer is introduced.
- Notes transfer still requires account authentication, workspace selection and explicit consent/action. Native clients remain disabled.
- This activation does not bypass email verification or configure SMTP. Real mailbox delivery and production account lifecycle still need owner-controlled acceptance. No migrations, purge/cron or store submissions.

## Unified package handoff — 2026-12-25

- Unified archive: `DaftarKar-ONE-PACK-Production-Account-Sync-Enabled-2026-12-25.zip`.
- SHA-256: `6f367d5685a9aef92fc9970dfb679dfe8e7d23c7cb3bc2cfe163c9f03701f2b0`; 158 files; ZIP integrity and every internal SHA-256 entry verified.
- The package reuses the already CI-built PR #214 Web/API artifacts (Web artifact `17868314256`, API artifact `17869234127`) and changes only the public runtime config plus package manifest/README/checksum files. Compiled Web assets and API source are unchanged from those CI artifacts; runtime config is now `apiBaseUrl=https://api.psqh.ir`, `enableAccountSync=true`.
- Private host configuration and SMTP credentials remain excluded; the existing host private config must be preserved. No migrations are to be executed; Migration 010 is already applied.
- PR #215 merged as `05b8e2da3b42a577c5ab47bf530c673b443d4364`. No new Actions run/artifact was returned for PR #215, so this package is a controlled repackaging of prior CI artifacts, not a new CI build. Do not claim a fresh full test suite for PR #215.
- Host deployment and real mailbox/account lifecycle are not claimed. SMTP must be configured privately and real delivery verified in an owner-controlled inbox.

## 2026-12-26 — CI/CD cost reduction

- Web and API cPanel deployment-package workflows are now manual-dispatch only. Deployment archives are release/deployment artifacts, not per-commit validation, so ordinary code changes and PR updates no longer build and upload these packages automatically.
- Shared Validation remains the primary application-code validation workflow; dependency audit, SBOM, third-party notices, and Sync API integration retain their narrow change-based triggers. No tests were run for this workflow-only change, and no deployment package was built.
- Sync remains disabled; PR #219 remains a draft implementation branch.

## 2026-12-26 — Full-App Sync workspace ownership foundation

- Added optional `workspaceId` metadata to the shared local `BaseEntity` contract so every business domain record can be explicitly local-only (`null`) or assigned to a workspace.
- Added Dexie schema version 5 to index workspace ownership across all 21 canonical Sync entity tables. The upgrade preserves existing records and explicitly initializes missing ownership to `null`; it does not infer a workspace or enable Sync.
- Kept `app_settings`, activity history, notification state, backups and protocol stores outside the canonical entity scope.
- This is a local data-model foundation only. It does not yet wire every domain mutation into the Outbox, implement generic server Push/Pull, or enable production Sync. No tests were run for this implementation slice by the owner's explicit preference; no CI run was intentionally triggered.
- Expanded the API Sync entity allow-list to all 21 canonical business entities while retaining the legacy `contact` type for backward compatibility. Updated the static API contract assertion; no test command was run.

## 2026-12-26 — Outbox integration: Ideas and AI tools

- Connected Idea create, edit and status changes to the transaction-aware local command path. When an explicitly scoped workspace has Sync consent enabled, the business row and immutable Outbox snapshot commit atomically; otherwise the operation remains local-only.
- Connected AI tool create, edit and favorite changes using the same rules.
- Added explicit optional `workspaceId` inputs for new Ideas and AI tools. Existing records retain null/local-only scope; edits cannot silently move a record between workspaces.
- Added per-record `serverRevision` metadata to the shared base entity contract and use it as the optimistic-concurrency base revision for updates.
- This slice does not yet include Idea-to-Project/Task conversions, Projects, Tasks, CRM, Finance, Growth, Marketing, Reminders, or server-side generic payload validation. No tests or CI were run, as instructed.


## 2026-12-26 — Project and task Outbox integration

- Project and Task create/update operations now persist the domain record and its Outbox operation atomically when the record has an explicit Workspace and Sync consent is enabled.
- Project status/progress/archive changes and Task status/priority/snooze/reorder changes use the same command path and current server revision as the optimistic-concurrency base.
- Workspace ownership is explicitly supplied on create, preserved on update, and cannot be changed through edit forms. Project/customer/category/idea/task relationships are checked against the same Workspace for scoped records.
- Project notes are created as scoped Note entities when their parent project belongs to a Workspace. Idea-to-Project and Idea-to-Task conversions queue both the converted entity and the updated Idea in the same local transaction.
- Existing records without a Workspace remain local-only. Relative reminders and activity history remain device-local side effects; no production Sync flag was enabled.
- No tests, CI, deployment, SQL migration, or Production operation was performed, per owner instruction. PR #219 remains Draft.


### Follow-up implementation detail — 2026-12-26

- Project and Task validators now receive the persisted Workspace scope during both create and edit, so relationship checks are evaluated against the actual scope rather than an omitted form field. This closes the form-payload gap while retaining the no-cross-workspace-reference rule.
- GitHub PR #219 remains Draft; current feature head after this correction: `d65d7fb3de329f7895b1da293b51d0207b2a84f2`.
- No test/CI execution, deployment, merge, or Production data/configuration change was performed.


## 2026-12-26 — CRM Outbox integration

- Customer and Lead create/edit operations now use the transactional Outbox when an explicit Workspace has Sync consent enabled. Customer archive/restore and Lead status changes are also queued with their current server revision.
- Interaction create/delete is wired; creating an interaction also queues any derived customer last-contact and lead last-contact/status updates.
- Follow-up create/edit/complete/snooze/cancel is wired. Completing a follow-up queues related customer/lead contact-date changes and can create a separately queued next follow-up. Closing a Lead queues cancellation of its active follow-ups.
- Lead-to-Customer conversion queues the Lead, new Customer, and each moved FollowUp/Interaction as related operations inside the same local transaction. Workspace scope is inherited and cross-workspace references are rejected for CRM campaign/channel/category and follow-up relationships.
- Legacy/local-only records remain local-only; no Workspace is assigned automatically. Reminder/Activity local state remains outside the Sync entity set.
- Implementation is on PR #219 Draft. No tests, CI, deployment, SQL migration, Production data/configuration change, or Sync activation was performed.


## 2026-12-26 — Finance Outbox integration

- Account create/edit/activation and Transaction create/edit/soft-delete/restore now use the transactional Outbox for explicitly scoped records. Account hard-delete is blocked for Workspace-scoped accounts until server tombstone support is complete; local-only account deletion retains its existing safety checks.
- Obligation create/edit/cancel and InstallmentPlan create/edit/cancel are wired. Generated installments are emitted as separate dependent-domain records in the same local transaction; individual installment due-date changes are queued.
- Obligation and installment payments inherit the owning Workspace and create a queued Transaction. Payment validation checks account/category/customer/project/campaign/obligation/installment references against the same Workspace.
- Structural changes to a scoped InstallmentPlan are intentionally blocked while generated installment tombstones are not yet supported; users can still edit an individual installment due date.
- Local-only records remain local-only; no Workspace is auto-assigned. Reminder and activity metadata remain local-only. Production Sync remains disabled.
- No tests/CI, deployment, SQL migration, Production data/configuration change, or merge was performed. PR #219 remains Draft.


## 2026-12-26 — Growth, Marketing and Category Outbox integration

- GrowthActivity and GrowthGoal create/edit/activation/progress mutations are queued with revision bases. Resolving a GrowthActivity queues the updated schedule and each generated GrowthOccurrence in the same local transaction. Undoing a scoped occurrence is blocked until tombstone support exists.
- Marketing Channel and Campaign create/edit operations are queued. Channel hard-delete is blocked for Workspace-scoped channels until tombstone support exists; deactivation remains available. Campaign channel references must share the same Workspace.
- Category create/reactivation, edit/archive, reorder and safe archival are queued. Physical deletion of an unused Workspace-scoped category is blocked until tombstone support exists. AppSettings remain device-local and excluded from Sync.
- Existing local-only records remain local-only; no Workspace assignment is inferred. Production Sync remains disabled.
- No tests/CI, deployment, SQL migration, Production data/configuration change or merge was performed. PR #219 remains Draft.


## 2026-12-26 — Reminder Outbox integration

- Reminder create/edit/complete/dismiss/reactivate/snooze/soft-delete now use the transactional Outbox for explicitly scoped records. Reminder Workspace ownership is inherited from its linked task/project/obligation/installment plan/follow-up/customer/lead/growth activity or explicitly supplied for a standalone reminder.
- Relative reminders created/updated by project, task, obligation and installment-plan flows now queue their own Reminder records. Plan reminder advancement and due-date alignment are also queued.
- `notifiedAt` is excluded from wire serialization because notification delivery state is device-local. `markReminderNotified` remains a local-only write.
- Growth, Marketing and Category mutations are also connected: generated GrowthOccurrences are queued; scoped hard-deletes/undo requiring tombstones are blocked; AppSettings remain local-only.
- No tests/CI, deployment, SQL migration, Production data/configuration change or Sync activation was performed. PR #219 remains Draft.


## 2026-12-26 — Server Sync DTO validation

- `SyncService::push` now accepts schema versions 1 and 2. Version 1 remains backward-compatible with the existing Notes client; version 2 requires entity-specific minimum fields and stable record identity/timestamps.
- Added per-entity top-level field allowlists for all 21 canonical entities, recursive JSON depth/node/string limits, primitive field type checks, finite numeric validation, UUID validation for record identity and foreign-key-shaped fields, and bounded payload bytes.
- The Push endpoint maps DTO validation failures to 4xx responses instead of reporting them as generic server outages. The API entity allow-list retains legacy `contact` compatibility.
- Scope boundary: this is server-side DTO validation only. It does not yet implement generic client Push/Pull, server-side foreign-record existence checks, multi-entity bootstrap/restore, or tombstone/conflict lifecycle completion.
- No tests/CI, deployment, SQL migration, Production data/configuration change or Sync activation was performed. PR #219 remains Draft.


## 2026-12-26 — Generic Workspace Push/Pull client

- Added `daftar/src/sync/workspace-client.ts` with explicit `enableWorkspaceSync`/`disableWorkspaceSync` gates and a bounded generic `syncWorkspaceOnce` for the canonical 21 entity types.
- Push converts immutable Outbox entity snapshots to the canonical snake_case wire DTO, uses schema v2, base revisions and operation IDs, and handles accepted/conflict/rejected responses. Accepted writes update local server revisions and rebase later pending writes that shared the accepted base revision. Retries use bounded exponential backoff; a pass processes at most 100 queued operations.
- Pull applies remote records across all canonical stores in a bounded transaction, preserves pending/blocked local edits as conflicts, quarantines Workspace-scope collisions, and advances the cursor only after the page applies successfully.
- The generic client is not yet wired into AccountSync UI; existing Notes Sync remains separate. Generic snapshot/bootstrap/restore and generic conflict resolution UI are not implemented. A stale cursor fails closed rather than invoking Notes-only restore.
- No tests/CI, deployment, SQL migration, Production data/configuration change or Sync activation was performed. PR #219 remains Draft.


### Final implementation refinements — 2026-12-26

- Corrected scoped Category archival to queue the complete Category snapshot rather than a status string. Existing local-only Category ownership is preserved on reactivation.
- Reminder command creation now rejects stale/racing snapshots instead of emitting an empty or mismatched Outbox record.
- Generic Workspace transport now narrows the authenticated session before checking the bound device; permanently invalid DTO responses are blocked, and accepted revisions rebase only queued operations sharing the same base revision.
- These are source changes only. No tests/CI, deployment, SQL migration, Production data/configuration change, or Sync activation was performed.


## 2026-12-26 — Full Workspace Snapshot, bootstrap and conflict handling

- Added generic all-entity Snapshot restore in `sync/workspace-snapshot-client.ts`: immutable server pages, SHA-256 page digest verification, bounded staging, full-page validation before live writes, and one atomic local apply transaction across all 21 business stores.
- Snapshot restore never auto-assigns local-only records, never deletes local records merely because they are absent remotely, and quarantines pending edits, Workspace ID collisions and local unique-index collisions. Missing remote records are preserved as explicit blocked conflicts.
- Generic Pull automatically falls back to Snapshot restore when the server reports `resync_required`.
- Added generic conflict resolution for complete same-Workspace snapshots: keep local with the current server revision and requeue, or use the remote snapshot. Cross-Workspace and unique-index collisions require manual remapping.
- Added server-side same-Workspace foreign-reference checks for canonical DTOs. Missing parents return retryable 409 so dependency operations can arrive first. Circular optional back-references are intentionally not used as hard prerequisites.
- Added explicit all-entity bootstrap queueing. New records use the selected Workspace by default; explicit `workspaceId: null` remains device-local. Local-only records are not imported implicitly.
- Added a local-only `syncDirty` marker for changes made while Sync consent is off. Re-enabling consent queues explicitly Workspace-scoped dirty/never-synced records; no network request occurs until Sync Now.
- AccountSync UI now exposes Full Workspace Sync, manual Snapshot restore, all-entity conflict inventory and safe conflict choices. Logout clears selected Workspace scope.
- Remaining: full end-to-end multi-device acceptance, server-side per-device tombstone acknowledgement/retention, and review of unresolved entity-specific relationship semantics. Legacy `contact` Pull/Snapshot compatibility now uses a strict fail-closed Customer projection. Production Sync remains disabled.
- No tests/CI, deployment, SQL migration or Production DB/configuration change was performed.

- Backup validation now round-trips Workspace ownership, server revision and the local dirty marker for all business entity stores; older backups without these fields remain compatible and local-only by default.
- Generic Pull and Snapshot accept legacy `contact` only through a strict read-only Customer projection; ambiguous/unknown payloads fail closed, and local Customer ID collisions become manual-remap conflicts.


## 2026-12-26 — Local Tombstone ledger integration

- Added `daftar/src/sync/tombstones.ts` with deterministic Workspace/entity keys and explicit local-stage/server-acknowledge transitions.
- Workspace-scoped soft-delete commands now stage a local tombstone in the same Dexie transaction as the business mutation and Outbox operation. Local-first edits made while consent is off also retain the tombstone for a later explicit bootstrap.
- Accepted Push records the server revision and acknowledgement timestamp. A successfully synchronized restore clears the matching local tombstone.
- Incremental Pull and full Snapshot restore reconcile the local tombstone ledger with server-observed deletion/restore state; business rows remain present and are never physically purged by this flow.
- No server migration or API endpoint was added. Per-device server acknowledgement and a formal retention policy remain open; no tombstone pruning, cron, purge, hard-delete enablement, deployment or Sync activation is authorized.
- PR #219 remains Draft. No tests or CI were run, as explicitly requested.

## 2026-12-26 — Legacy contact read compatibility

- Added `normalizeIncomingSyncEntity` in the canonical registry. Legacy `contact` records are projected to canonical `customer` during Pull and Snapshot restore only; the server record is not rewritten and no migration is performed.
- Supported aliases are explicit: `full_name/fullName/name` or `first_name + last_name`; `mobile/phone/phone_number`; `phone2/secondary_phone`; `business_name/business/company`; plus the canonical CRM fields and timestamps.
- Unknown fields, conflicting aliases, missing name/created timestamp, invalid field types and invalid reference IDs fail closed. A Pull page/cursor is not advanced after such a failure.
- Existing local Customer ID collisions are preserved as `legacy_contact_customer_collision` conflicts and require manual remapping; Snapshot duplicate canonical identities fail closed.
- No server migration, automatic rewrite, deletion, tests/CI, deployment or Sync activation. PR #219 remains Draft.



## CI repair update — 2026-12-26

- Merged PR #220 (`8f46c019f503ad350de4e76bd3faaacb1e638d8b`) to fix Sync TypeScript validation failures and remove unused snapshot declarations.
- The isolated MariaDB integration fixture now applies migration 011 (`sync_device_acknowledgements`) before exercising SyncService acknowledgement behavior. This is test-database-only; migration 011 remains unapplied to Production.
- PR #220 is merged. A new workflow run for the merge commit has not appeared in the connected GitHub Actions results yet; do not mark validation green until actual run results are available.
- Production deployment/configuration was not changed; Production Sync remains disabled.


## 2026-12-26 — CI regression repair (PR #221)

- Merged PR #221 (be3dd4010c3cb76e01f1f3decad1d834516830a7) to repair the eight failures reported by Shared Validation run #1029.
- Payment transaction creation now advances the linked installment-plan reminder inside the existing write transaction; reminder update failure therefore aborts the payment write instead of leaving a partially committed ledger entry.
- setIdeaStatus preserves its Promise<void> API contract. Migration tests now expect Dexie schema version 5, and the backup dangling-reference test constructs the invalid reference in the imported backup payload rather than creating an invalid live reminder.
- Shared Validation run #1035 was queued on the merge commit at the time of this update. Do not mark the unit/integration suite green until the completed run and all test results are inspected.
- No production migration, deployment, runtime configuration change, or Sync activation was performed. Production Sync remains disabled.

## 2026-12-27 — macOS and Snapshot Cleanup reconciliation

- [x] Add a manually dispatched universal macOS DMG build path; retain `publish_release=false` by default and protected Apple signing/notarization gates. Only a GitHub draft can be created by the explicit manual option; store publication remains paused.
- [x] Replace incompatible historical Snapshot Cleanup assumptions with a CLI aligned to migration 009 in main; read-only dry-run by default, bounded explicit execution, and FK cascade for snapshot items.
- [ ] Review/merge the focused PR; configure protected Apple environment secrets only when the owner is ready for signed release acceptance.
- [ ] Reconcile PR #205 documentation with current main and complete PR #223 native platform acceptance; neither PR is auto-merged by this change.
- [ ] Retire the two obsolete Snapshot refs after merge; delete obsolete non-release branches only through the existing guarded cleanup workflow. Release namespace retirement remains a separate controlled operation.

---


## 2026-12-27 — Sync acceptance documentation reconciliation

- [x] Correct PR #205's stale Notes-only statement against the 21-entity Full-App Sync source now in main.
- [x] Separate source implementation from Production acceptance; keep `enableAccountSync=false` and Migration 011 unapplied in Production.
- [ ] Complete real mailbox registration/verification/login/refresh/logout/device-revocation acceptance using an owner-approved test identity.
- [ ] Complete physical two-device Workspace isolation, conflict, offline/reconnect, Snapshot resume/replay/restore acceptance.
- [ ] Complete Windows/Linux/macOS/Android/iOS native CORS/CSP and OS credential-store acceptance; fail closed if Linux Secret Service is unavailable.
- [ ] Complete backup/restore rehearsal, independent security review and explicit owner approval before any Production Sync activation.
- [ ] After this reconciled documentation PR is merged, close PR #205 as superseded and retire its branch via guarded cleanup.

---




## 2026-12-27 — Commercial release and branch retirement

- [x] Preserve commercial runbook and correct public downloads availability claims.
- [x] Add universal macOS DMG build as a manual-only option; keep artifact-only default and protected signing environment requirements explicit.
- [x] Add exact-allowlist manual retirement workflow for reviewed Release refs.
- [ ] Run the non-release Safe cleanup workflow with the exact reviewed list after this PR merges and all open-PR preflights pass.
- [ ] Run the dedicated Release retirement workflow only after this PR merges, confirming all five refs and branch protection status.
- [ ] Resolve PR #223 account-login/Sync-gate and native runtime-config blockers; complete physical device/OS credential-store acceptance.



## 2026-12-27 — Final branch reconciliation state

- [x] Extract and merge universal macOS manual build with explicit signing/notarization gates; no automatic publishing.
- [x] Add schema-aligned Snapshot Cleanup CLI; read-only dry-run by default, explicit bounded `--execute` only.
- [x] Reconcile PR #205 docs and close PR #205 as superseded; preserve PR #223 for native fixes/acceptance.
- [x] Extract commercial runbook and correct public downloads page; add exact-allowlist Release retirement workflow.
- [ ] Operator: run Safe manual cleanup for the ten reviewed non-release refs after refreshing open-PR state.
- [ ] Operator: run dedicated Release retirement workflow for the five exact allowlisted refs after confirming none are protected or used by open PRs.
- [ ] Resolve PR #223 account-login/Sync gate, packaged runtime config and physical OS credential-store/device acceptance.

---

## 2026-12-27 — Native Account login mainline reconciliation

- [x] Recreate a clean branch directly from current main instead of rebasing/merging PR #223's divergent history.
- [x] Port native account-client initialization while preserving mainline Account/Sync consent props and separate Workspace Sync gate.
- [x] Add exact Tauri CSP/CORS origins, omit cookie credentials for native clients, and add Android INTERNET permission for explicit account requests.
- [x] Reconcile in-app and public privacy policy language; add native CORS contract/HTTP assertions.
- [ ] Review replacement PR; keep it Draft until source review and owner-operated acceptance plan are complete.
- [ ] Run focused tests/CI only when requested, then perform Windows/Linux/macOS/Android/iOS packaged and physical-device credential-store acceptance.
- [ ] Keep Production Workspace Sync disabled until two-device acceptance, independent security review and explicit owner authorization.
- [ ] After replacement PR acceptance, close PR #223 as superseded and retire its branch with the guarded cleanup workflow.

- [x] Open replacement Draft PR #238 from a clean branch based on main (0 behind; GitHub mergeable=true at last read).
- [ ] Review and accept PR #238; keep physical-device and secure-store acceptance open.
