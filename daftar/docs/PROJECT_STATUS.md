## وضعیت جاری پروژه و دامنه قطعی پلتفرم‌ها — 2026-12-30

- ترتیب پلتفرم‌های تحت پشتیبانی: **Web/PWA، Android، Windows، Linux**. macOS و iOS از دامنه فعال ساخت، تست، انتشار و پشتیبانی حذف شده‌اند.
- PR #238 در شاخه `feat/native-account-login-mainline-2026-12-27` باز و Draft است؛ head فعلی `7599e85898549985b7e207c31ed6fa511b0da295`، شامل 49 فایل تغییر، و هنوز merge نشده است.
- CI روی head فعلی PR #238 (commit `7599e858...`):
  - Shared Validation run #1153: **success**؛ TypeScript، ESLint، unit/integration، معماری، ممیزی DB و Browser E2E، Web/PWA build و CSP.
  - Sync API Integration run #262: **success**؛ MariaDB واقعی + API موقت HTTP و سناریوهای integration.
  - Native credential backend validation run #57: **success**؛ Linux و Windows compile/tests. این‌ها Mock Store tests هستند و پذیرش واقعی سیستم‌عامل محسوب نمی‌شوند.
  - Mobile credential lockfile bootstrap run #36: **success**.
  - Android Gradle dependency audit run #38: **success**؛ dependency graph، Tauri Gradle integration و SBOM resolve شدند. این workflow APK/AAB نمی‌سازد و امضا نمی‌کند.
  - Software Bill of Materials run #139 و Third-party notice bundle audit run #44: **success**.
- بنابراین همه workflowهای مشاهده‌شده برای head فعلی موفق‌اند؛ اجرای لغوشده SBOM قدیمی، با اجرای موفق جدید جایگزین شده است.
- کد PR #238 حذف Apple targets و وابستگی‌های فعال، محدودسازی شناسه platform به چهار هدف و single-flight refresh را شامل می‌شود.
- گیت‌های باقی‌مانده برای پذیرش: Web واقعی (cookie/CSRF/login/refresh/logout و ایمیل)، Android واقعی (Keystore و نصب/اجرای اپ)، Windows Credential Manager و Linux Secret Service. تست Mock یا CI جایگزین این پذیرش‌ها نیست.
- PR #223 تا پذیرش و تعیین تکلیف PR #238 باز می‌ماند؛ PR #238 نیز Draft می‌ماند.
- Release تاریخی `all-platforms/v1.1.2` immutable است؛ هیچ tag یا artifact تاریخی تغییر نمی‌کند.
- Production Workspace Sync خاموش می‌ماند. هیچ migration، deployment، تغییر Production، release یا submission فروشگاهی انجام نشده است.
- گام بعد طبق Roadmap: اجرای پذیرش مالک‌محور حساب و secure store روی چهار پلتفرم؛ پس از آن آماده‌سازی Staging مستقل Full-App Sync و پذیرش دو دستگاهی، بدون فعال‌سازی Production Sync.

---

## 2026-12-26 — Full-App Sync acknowledgement test merged

- PR #222 merged to `main` as `af9210aadf4ef3dbe411476e42a0075900d7c3b1`.
- Added and executed the two-device acknowledgement integration scenario: device cursors advance independently; the safe floor is the minimum; duplicate acknowledgement is idempotent; regressions and ahead-of-server cursors are rejected.
- Sync API Integration #193: **success**. Unit/Integration and static checks in Shared Validation #1038: **success**; Browser E2E and Web/PWA CSP/build stages were still in progress at the last status check.
- Auth lifecycle integration includes pending registration, email verification, login, refresh rotation, password recovery/reset and revocation of existing sessions. Real SMTP delivery is not proven by synthetic mailer tests.
- Production Sync remains disabled. Migration 011 is not applied to Production. No deployment, real two-device run, six-platform acceptance, real inbox delivery or final owner security approval is claimed.

---

## 2026-12-26 — Full-App Sync acceptance test expansion

- Confirmed PR #219 is merged to `main`; the full 21-entity protocol, atomic Snapshot restore, conflict resolution and per-device acknowledgement implementation are present in source.
- Added a MariaDB integration scenario for two separately authenticated devices and their independent acknowledgement watermarks, including safe-floor behavior, idempotent retry, monotonicity and ahead-of-server rejection. Added static contract checks for the authenticated acknowledgement route and Migration 011.
- Existing server integration coverage includes registration, pending-email activation, login/session creation, password recovery with one-time token hashes, password reset and revocation of existing sessions. Real provider email delivery is not proven by synthetic mailer tests.
- Validation status at update time: Shared Validation #1035 — TypeScript, ESLint, Unit/Integration tests and static audits succeeded; Browser E2E plus production build/CSP stages were still running. Final workflow status remains pending.
- Production Sync remains disabled (`enableAccountSync=false`). Migration 011 remains unapplied to Production. No deployment, database mutation, real account operation, SMTP inbox verification, physical two-device run or six-platform acceptance is claimed.

---

## Authoritative Full-App Sync delivery status — 2026-12-26

This status supersedes older PR-state and validation statements below. PR #219 is **MERGED** into `main` by squash commit `2330b478bd33c1b9e8956b5993f8e5f70cbd0d5d`.

- Delivered source: canonical 21-entity registry, Workspace ownership, domain Outbox wiring, generic Push/Pull, all-entity Snapshot staging/restore, conflict handling, local tombstones, strict legacy `contact` to `customer` projection, and authenticated per-device acknowledgement.
- Migration `server/migrations/011_sync_device_acknowledgements.sql` is merged as source only. It has **not** been applied to Production.
- Production Sync remains disabled. No Production database, host configuration, deployment, account, or user data was changed.
- Automated tests and CI have **not** run. The available connected GitHub actions operations in this execution do not expose workflow dispatch or direct test execution, and no local repository runner is available. The merge itself is confirmed; validation is not.
- Still required before Production: run automated test suite and CI, resolve failures, verify backup and actual target schema, obtain owner approval for Migration 011 in an approved environment, then complete two-device and four-platform acceptance (Web/PWA, Android, Windows, Linux), including credential-store and network-permission behavior.
- Owner acceptance runbook: `server/docs/FULL_APP_SYNC_OWNER_ACCEPTANCE_RUNBOOK_2026-12-26.md`.
- Merge is not deployment approval and does not authorize enabling Sync.

---

## Full-App Sync implementation checkpoint — 2026-12-26

- Implementation branch: `feat/full-app-sync-implementation-2026-12-26`; draft PR [#219](https://github.com/payamsystem/DaftarKar-Private/pull/219).
- Source implementation covers 21 canonical entities, explicit Workspace scope, domain Outbox mutations, generic versioned Push/Pull, atomic Snapshot restore, collision/conflict handling, local tombstone lifecycle, and strict legacy contact projection.
- Added per-device acknowledgement watermark source: migration `server/migrations/011_sync_device_acknowledgements.sql`, server service and authenticated `POST /api/v1/sync/acknowledge` endpoint, post-commit Pull acknowledgement, and post-restore Snapshot acknowledgement.
- Safe floor is the minimum acknowledgement among registered devices. It is informational only; no pruning, TTL, cron, purge, hard-delete, or acknowledgement-row cleanup is implemented.
- Migration 011 has not been applied. Do not deploy the new server code until the owner has a verified backup and has applied the migration through the approved procedure.
- No tests or CI were run, per owner instruction. No runtime, Production database, host, user data, account, or Sync flag was changed.
- Remaining acceptance: owner-operated two-device tests, all six platform acceptance, native secure credential-store/network checks, and final PR review/merge decision. The PR remains Draft.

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

## وضعیت اجرایی جاری — 2026-12-24

### زیرساخت API و دیتابیس

- <https://api.psqh.ir/api/v1/health> طبق تأیید مالک پاسخ سالم می‌دهد: `status=ok` و `database=ok`.
- نسخه PHP وب 8.3.38، افزونه `pdo_mysql` و اتصال دیتابیس از درخواست HTTP تأیید شده‌اند.
- ۹ Migration (`001` تا `009`) وارد شده‌اند و ۱۸ جدول مورد انتظار در دیتابیس دیده می‌شوند.
- این وضعیت به معنی تکمیل Backend عملیاتی یا فعال بودن Sync نیست. مسیرهای ایمیل، auth/session، CORS/CSRF/cookie، Workspace isolation، Sync push/pull، snapshot، backup/restore و سیاست‌های نگهداری هنوز پذیرش می‌خواهند.
- هیچ Migration را دوباره اجرا نکنید؛ خصوصاً `008_sync_retained_cursor_floor.sql` تکرارپذیر نیست.

### وضعیت برنامه و اولویت‌ها

- KAN-24 در وضعیت In Progress باقی می‌ماند: زیرساخت و Schema آماده‌اند؛ پذیرش انتها‌به‌انتها و تنظیمات عملیاتی باز هستند.
- KAN-16 در وضعیت In Progress باقی می‌ماند: پذیرش عملیاتی Backup/Restore و Native Credential Store واقعی هنوز کامل نیست.
- KAN-32 تا بسته‌شدن معیارهای خروج KAN-16 شروع نمی‌شود.
- Jira پروژه KAN در آخرین بازبینی ۴۱ آیتم دارد: ۷ Epic و ۳۴ کار/زیرکار؛ ۵ Done، ۱۹ In Progress و ۱۷ To Do.
- Confluence پروژه‌محور در سایت جدید هنوز مرجع رسمی متصل به Jira KAN نیست؛ مخزن GitHub منبع حقیقت فنی و Jira سایت `hassanmasnavi.atlassian.net` مرجع پیگیری کارهاست.

### گام‌های بعدی

1. تکمیل پذیرش cPanel شامل HTTPS/Document Root، Origin دقیق `https://app.psqh.ir`، CORS، CSRF، refresh cookie و ایمیل واقعی.
2. آزمون حساب کاملاً ساختگی و چرخه کامل تأیید ایمیل، ورود، refresh rotation، logout و device revocation.
3. ساخت staging مستقل با دیتابیس و secret جداگانه پیش از آزمون Sync چنددستگاهی.
4. پذیرش Notes Sync و snapshot با داده ساختگی، پس از تصویب Privacy/Retention/Backup.
5. ادامه KAN-16 و سپس KAN-32 طبق وابستگی‌های ثبت‌شده.

### وضعیت مخزن و کنترل تغییرات — بازبینی 2026-12-24

- GitHub در حال حاضر ۱۵۰ شاخه نشان می‌دهد؛ این با تصمیم D-010 مبنی بر یک شاخه دائمی `main` و شاخه‌های موقت قابل حذف پس از ممیزی، هم‌راستا نیست.
- هیچ Pull Request بازی وجود ندارد؛ آخرین PR ادغام‌شده #203 است.
- شاخه `main` در GitHub فعلاً Branch Protection فعال ندارد و Required Status Checks تنظیم نشده‌اند؛ KAN-30 همچنان باز است.
- شاخه‌ها را بدون بررسی ارتباط commitها با PRهای ادغام‌شده، releaseها و worktreeهای فعال حذف نکنید. ابتدا inventory و تصمیم نگهداری/حذف ثبت شود.

### محدودیت‌های پابرجا

- Sync عمومی خاموش: `VITE_ENABLE_SYNC_ACCOUNT_UI=false`.
- بدون API origin تولیدی در build عمومی و بدون تغییر Android INTERNET permission.
- بدون ساخت حساب واقعی، انتشار جدید یا store submission.
- GitHub Releases عمومی فعال می‌ماند؛ فقط انتشار فروشگاهی متوقف است.
- بدون purge cron یا حذف نهایی داده تا تصویب سیاست‌ها.

---

## وضعیت جاری KAN-16 — ممیزی Native Credential Store (2026-12-21)

- ممیزی ایستای Tauri IPC، capability، CSP، شناسه‌های ثابت، backendهای Windows/Linux/Android و lifecycle کلاینت انجام شد: [KAN16_NATIVE_CREDENTIAL_STATIC_AUDIT_2026-12-21.md](KAN16_NATIVE_CREDENTIAL_STATIC_AUDIT_2026-12-21.md).
- نتیجه: مرز محدود و fail-closed در سورس مشاهده شد؛ هیچ fallback به browser storage/file/preferences دیده نشد. نقص runtime جدیدی که تغییر حدسی را توجیه کند اثبات نشد.
- پذیرش واقعی OS store هنوز برای چهار پلتفرم **Not Run** است. CI فعلی فقط Mock/compile/dependency audit را ثابت می‌کند.
- تفکیک گیت‌ها: آزمون آفلاین OS store بدون API از چرخه عمر نشست/rotation/revoke جداست. دومی تا ایجاد API staging مجاز **Blocked** است. ابزار diagnostic آفلاین مستقل در برنامه وجود ندارد؛ از command موقت/تزریق JS استفاده نشود.
- KAN-16 همچنان In Progress؛ Sync UI/network خاموش (`VITE_ENABLE_SYNC_ACCOUNT_UI=false`)، بدون تغییر Android INTERNET permission، CSP/API origin، Release، deployment، migration یا store submission. دانلود عمومی GitHub Releases دست‌نخورده می‌ماند.

---

- Runbook پذیرش عملیاتی Backup/Restore آفلاین اضافه شد: [BACKUP_OFFLINE_OPERATIONAL_ACCEPTANCE_RUNBOOK_2026-12-21.md](BACKUP_OFFLINE_OPERATIONAL_ACCEPTANCE_RUNBOOK_2026-12-21.md). دامنه آن encrypted export، اعتبارسنجی/رد فایل، Replace/Merge و D-022، Snapshot restore، crash-recovery و legacy fixture است.
- وضعیت اجرا: **Not Run**؛ سند دستورالعمل است و به‌هیچ‌وجه Pass عملیاتی محسوب نمی‌شود. اجرای آن فقط با داده ساختگی و پروفایل/دستگاه آزمایشی انجام شود.
- Service candidates در PR #194 تعیین تکلیف مستند شدند و هر دو export حفظ شدند.
- باقی‌مانده KAN-16: اجرای دستی سناریوهای قابل اجرا و ثبت شواهد؛ Sync staging واقعی و Native Credential Store روی OS واقعی تا فراهم‌شدن API/دستگاه مجاز blocked یا Not Run باقی می‌مانند. KAN-16 همچنان In Progress است.
- Sync شبکه‌ای خاموش (`VITE_ENABLE_SYNC_ACCOUNT_UI=false`)، انتشار فروشگاهی متوقف و دانلود عمومی GitHub Releases برقرار است؛ هیچ Release، deploy، migration یا store submission انجام نشده است.

---

- جست‌وجوی repository-wide برای `getEntityReminderOffset` و `reorderCategories` فقط declaration و ارجاع‌های مستنداتی را نشان داد؛ هیچ code consumer یا string lookup داخل مخزن پیدا نشد.
- هر دو export عمداً حفظ شدند؛ شواهد منفی static مجوز حذف یا dead-code نامیدن آن‌ها نیست. گزارش: [KAN16_SERVICE_CANDIDATE_DISPOSITION_2026-12-21.md](KAN16_SERVICE_CANDIDATE_DISPOSITION_2026-12-21.md).
- بررسی repository-level این دو candidate بسته شد. KAN-16 همچنان In Progress است: پذیرش عملیاتی دستی backup/restore/replay/crash-recovery و Sync staging واقعی با API میزبانی‌شده باقی‌اند. مورد دوم تا فراهم‌شدن API مجاز blocked است.
- Sync شبکه‌ای خاموش (`VITE_ENABLE_SYNC_ACCOUNT_UI=false`)، انتشار فروشگاهی متوقف و دانلود عمومی GitHub Releases برقرار می‌ماند. هیچ Release، deploy، migration یا store submission انجام نشده است.

---

## وضعیت جاری KAN-16 — پس از ادغام PR #186 (2026-12-21)

- PR #186 ادغام شد: bfefb92962c04dfe282da137bdc958938a1e5e89. Shared Validation run 50686042103، Dependency Security Audit run 50686042033 و Software Bill of Materials run 50686042015 همگی success شدند.
- ممیزی UI read consumer روی ۱۸۴ فایل TS/TSX و ۳۱ جدول: ۳۲۰ read callsite، ۲۵ جدول دارای read، شش جدول بدون Zustand read، دو dynamic access، یک whole-store subscription و صفر parse error.
- شش جدول بدون Zustand read با سورس تطبیق شدند؛ snapshots در Backup recovery مصرف می‌شود؛ sync_state و sync_conflicts در Notes Sync و AccountSync UI از Dexie مستقیم خوانده می‌شوند؛ sync_outbox در command/Notes Sync مصرف می‌شود؛ snapshot_staging در Snapshot resync staging است؛ sync_tombstones فعلاً مسیر read/write عملیاتی ندارد و فقط schema-reserved است.
- دو dynamic access در store/data.ts مربوط به helperهای generic useAlive و useById و محدود به DataTableName هستند.
- اسناد UI inventory و Read/Write matrix به‌روزرسانی شده‌اند. هیچ جدول حذف یا schema/runtime تغییر نکرده است.
- **بازمانده‌های KAN-16:** پذیرش Sync staging واقعی (مسدود به‌علت نبود API)، پذیرش عملیاتی دستی/crash-recovery و حفظ تصمیم مستند درباره دو Service candidate بدون callsite. ماتریس ۳۱ جدول، FK/category/channel و سیاست field-level `app_settings` با D-022 تکمیل/تصویب شده‌اند. KAN-16 همچنان In Progress است.
- Sync شبکه‌ای خاموش و بدون API آزمایشی؛ انتشار فروشگاهی متوقف؛ دانلود عمومی GitHub Releases برقرار. هیچ Release، deploy، migration یا store submission انجام نشده است.

---

## checkpoint ممیزی UI read consumer — 2026-12-21

- PR #185 ادغام شده است: commit `731c009aaee0b6d0a991b51f549a65f9bb817f66`؛ ممیزی FormHost در CI روی ۱۸۴ فایل، ۲۴ FormType/Registry entry و ۴۶ Service call موفق شد.
- گام بعدی، ابزار AST برای selectorهای Zustand و مسیرهای `useData.getState()`، `getData()`، `useAlive()`، `useById()` و `useSettings()` است؛ این ممیزی فقط مصرف‌های استاتیک قابل‌حل را ثبت می‌کند و موارد dynamic را جدا نگه می‌دارد.
- نتیجه ابزار در Artifact هفت‌روزه CI ثبت می‌شود؛ گزارش برای هر یک از ۳۱ جدول callsite و فایل‌های مصرف‌کننده را نشان می‌دهد.
- این گزارش به‌تنهایی اثبات تمام runtime reads نیست؛ دسترسی مستقیم Dexie در audit موجود Database Access و dynamic references نیازمند triage جداگانه‌اند.
- KAN-16 همچنان In Progress است؛ هیچ تغییر runtime/schema/migration، Release، deploy، Sync activation یا store submission در این گام انجام نمی‌شود.

---

## checkpoint معتبر KAN-16 — 2026-12-21

- PR #183 ادغام شد: `4e9ac0cf3726d2e3776d32d82479317e91c4268f`؛ Shared Validation run `50676495428` کامل سبز است.
- PRهای #168 تا #183 اکنون ادغام شده‌اند. پوشش شامل ۱۶ چرخه Trash، detach/orphan handling، rollback چندجدولی پنج والد، purge ویژه اقساط/رشد و rollback CRM پس از orphan cleanup است.
- triage ۱۸ outside write تکمیل شد: ۱۰ مورد غیر Sync بدون نقص چندجدولی اثبات‌شده؛ ۸ مورد Notes Sync/Snapshot staging بدون تغییر و منوط به API آزمایشی.
- MA-01، MA-02 در مسیرهای پرداخت بررسی‌شده، MA-03، F2-08 و F2-09 Fixed هستند؛ نباید به‌عنوان کار باز گزارش شوند.
- کار باز: تطبیق کامل ۳۱ جدول با UI read consumerها و FormHost/registry/callsites؛ بررسی dynamic/runtime references و بیرون `src` برای `getEntityReminderOffset` و `reorderCategories`؛ تکمیل FK/ownership/Backup/Reset/Trash/Sync matrix، به‌ویژه روابط category/channel و مرزهای `app_settings`.
- `MODULE_UI_CONSUMER_INVENTORY.md` snapshot صفحه‌ای است و ادعای پوشش همه callsiteهای UI ندارد. دو Service candidate حذف نمی‌شوند تا نبود مصرف‌کننده غیرمستقیم اثبات شود.
- Sync شبکه‌ای خاموش است؛ انتشار فروشگاهی متوقف؛ دانلود عمومی GitHub Releases برقرار. هیچ Release، deploy یا migration در این checkpoint ایجاد نشده است.

---

## تکمیل triage اولیه outside writes — 2026-12-20

- بازبینی ۱۸ write خارج از ریشه تراکنش در main انجام شد. برای ۱۰ مورد غیر Sync، نقص چندجدولی/اتمیک از شواهد فعلی به دست نیامد: ۵ write در seed نمایشی، یک backup_history، یک growth_goals، یک notification_state و دو cancellation flag تک‌جدولی.
- ۸ مورد Sync-related (۵ مورد Notes Sync state/outbox و ۳ مورد Snapshot staging) به‌دلیل نبود API staging واقعی عمداً تغییر نکردند. stagingهای Snapshot از داده زنده جدا هستند و جایگزینی Workspace در transaction چندجدولی انجام می‌شود؛ پذیرش عملیاتی همچنان باز است.
- `reminderLinkGuard` لغو obligation/plan را در نمایش Reminder لحاظ می‌کند؛ writeهای cancellation تک‌جدولی با قرارداد فعلی سازگارند.
- گزارش کامل: [TRANSACTION_CONTEXT_AUDIT_2026-12-20.md](TRANSACTION_CONTEXT_AUDIT_2026-12-20.md).
- باقی‌مانده KAN-16: ماتریس FK و rollback همه purgeهای پرریسک، تطبیق نهایی ۳۱ جدول با UI/Service/Backup/Reset/Sync، بررسی candidateهای بدون callsite و race/partial-save در MA-01..MA-03 و F2-08. KAN-16 همچنان In Progress است.

---

## وضعیت جاری KAN-16 — به‌روزرسانی 2026-12-20 پس از PR #177

- PR #176 ممیزی بین‌رویه‌ای transaction context را اضافه کرد و در commit `e5a5a3159244a1838faa55e9d749846ccc839a71` ادغام شد. روی SHA نهایی PR، Shared Validation، SBOM و Dependency Security Audit سبز شدند.
- Artifact واقعی: ۱۸۰ فایل TS/TSX، ۳۵۷۰ function node، ۱۱۰ transaction roots، ۴۹۹ non-transaction roots، ۴۳۲۴ call edges، ۲۴۳ write sites و صفر parse errors؛ breakdown: ۱۳۵ lexical، ۷ transitive، ۸ mixed، ۱۸ outside و ۷۵ unknown. تمام unknownها test-only هستند.
- PR #177 گزارش را در `TRANSACTION_CONTEXT_AUDIT_2026-12-20.md` ثبت و triage اولیه mixed helpers را مستند کرد؛ با squash در commit `ef9e319dae20b8c863e497785e0b4ed8080a6f7b` ادغام شد. تنها check مستنداتی Classify changes موفق بود و Shared Validation به‌درستی به‌دلیل docs-only بودن تغییرات اجرا نشد.
- بازبینی callsiteهای `ensureDefaultsInTransaction`، `logActivity`، `createReminder`، `syncRelativeReminders` و `syncPlanReminder` نقص transaction boundary را اثبات نکرد؛ mixed عمدتاً ناشی از exported بودن helperهاست. قرارداد و بازبینی callsiteهای آینده باید حفظ شود.
- KAN-16 همچنان **In Progress** است. موارد باز: triage کامل ۱۸ outside writes، ماتریس FK و rollback همه purgeهای پرریسک، تطبیق ۳۱ جدول با UI read consumerها/Service callsiteها/Backup/Reset/Sync، بررسی candidateهای بدون callsite و تحلیل race/partial-save در MA-01..MA-03 و F2-08.
- هیچ runtime/schema migration، Release، tag، deploy یا تغییر دانلود عمومی GitHub Releases انجام نشد. Sync شبکه‌ای خاموش است (`VITE_ENABLE_SYNC_ACCOUNT_UI=false`) و ارسال فروشگاهی همچنان متوقف است.

گزارش تفصیلی: [TRANSACTION_CONTEXT_AUDIT_2026-12-20.md](TRANSACTION_CONTEXT_AUDIT_2026-12-20.md). بخش‌های قدیمی‌تر این فایل، تاریخچه‌اند و در تعارض با این وضعیت جاری، این بخش مرجع است.

---

## CURRENT PROJECT STATUS — 2026-12-20

### KAN-16 — اجرای واقعی ممیزی Read/Write و مالکیت داده (۲۰۲۶-۱۲-۲۰)
- بازخوانی سورس HEAD نشان داد شمارش ۳۰ جدولی اسناد قبلی پس از Dexie v4 قدیمی است: `DaftarDB` اکنون ۳۱ جدول دارد؛ `snapshot_staging` برای Snapshot Resync در Sync client استفاده می‌شود.
- `DATA_TABLES` شامل ۲۴ جدول Store/Reset است؛ `BACKUP_TABLES` جدید ۲۳ جدول قابل‌انتقال را تعریف می‌کند. `notification_state` همچنان محلی و در Reset پاک می‌شود، اما در Backup export/import شرکت نمی‌کند.
- PR #168: [اجرای D-015 برای Backup](https://github.com/payamsystem/DaftarKar-Private/pull/168). تست‌های سازگاری format-1 قدیمی، حفظ notification state دستگاه مقصد در Restore و پاک‌سازی آن در Reset اضافه شده‌اند. TypeScript و ESLint در Shared Validation موفق شده‌اند؛ Unit/Integration و سایر مراحل هنوز در حال اجرا هستند.
- `BACKUP_SCHEMA_VERSION` به ۲ افزایش یافته است؛ فایل‌های schemaVersion=1 همچنان پذیرفته می‌شوند و `notification_state` قدیمی از آن‌ها نادیده گرفته می‌شود.
- `AccountSync.tsx` مسیر مستقیم DB در UI برای خواندن `sync_state`/`sync_conflicts` و اجرای commandهای Sync است؛ صفحه/مسیر Sync شبکه‌ای همچنان خاموش و خارج از پذیرش عملیاتی است.
- KAN-16 باز می‌ماند تا تمام Service exports، مصرف‌کننده‌های FormHost/UI، FKها و ماتریس purge/restore با تست‌های واقعی نهایی شوند.
- هیچ Dexie migration، Release، tag، artifact یا ارسال فروشگاهی در PR #168 انجام نشده است.


### گیت مجوزها و اعلان‌های ثالث — بازبینی واقعی سورس
- فایل ریشه `LICENSE` در HEAD فعلی وجود دارد و متن آن مجوز `AGPL-3.0-or-later` است؛ `package.json` و `Cargo.toml` نیز همین شناسه را اعلام می‌کنند. گزارش‌های تاریخی پایین‌تر که نبودن فایل LICENSE را ثبت کرده‌اند، وضعیت قدیمی‌اند و نباید مبنای تصمیم انتشار باشند.
- `THIRD_PARTY_NOTICES.md` در ریشه مخزن وجود دارد، اما محتوای آن عمدتاً گزارش ممیزی، inventory، تفسیر scope و یافته‌های زنجیره تأمین است؛ این فایل هنوز فهرست حقوقی نهایی و آماده ارائه به کاربر نهایی نیست.
- صفحه `درباره دفتر کار` (`daftar/src/pages/about/About.tsx`) فقط معرفی برنامه/توسعه‌دهنده و پیوند Privacy را دارد؛ صفحه یا پیوند «مجوزهای متن‌باز» ندارد. آزمون About نیز همین رفتار فعلی را تثبیت می‌کند.
- بنابراین وجود LICENSE پروژه به معنی تکمیل اعلان‌های وابستگی‌ها نیست. تا استخراج متن‌های upstream، تطبیق scope با artifactهای واقعی و تولید اعلان‌های قابل توزیع، نباید THIRD_PARTY_NOTICES فعلی را به‌عنوان متن نهایی مجوزها در UI یا بسته‌ها نمایش داد.
- هیچ تغییری در مجوز پروژه، وابستگی‌ها، runtime یا بسته‌های انتشار در این گام انجام نشد؛ این یک تصحیح وضعیت بر اساس فایل‌های موجود در HEAD است.


### آخرین تغییرات محصول و شواهد قابل اتکا
- #158 ادغام شد: rollback اتمیک Backup Restore در صورت شکست، برای همه جدول‌های تحت Restore آزموده می‌شود (merge: `1498f4a2881d0b1fecc4420b6c86670f89a2f5c8`).
- #159 ادغام شد: بازیابی Backup رمزگذاری‌شده در DB مستقل آزموده شد (merge: `23c63b6c722833e16a103b9a07b0fef76e3973a0`).
- #160 ادغام شد: بررسی مجوز APK نهایی از روی خود APK با `aapt dump permissions` انجام می‌شود؛ allowlist دقیقاً `android.permission.POST_NOTIFICATIONS` است (merge: `20f4a86faa88aada46d864a2ea97c7ae8ddba1`).
- #161 ادغام شد: بسته listing برای Bazaar/Myket آماده است؛ ارسال واقعی و نتیجه بررسی فروشگاه هنوز انجام نشده (merge: `da424214b8534998750c8e9b7cf1af3bf1f07525`).
- سند `OWNERSHIP_AND_PROVENANCE.md` و دو ارجاع آن حذف شده‌اند. این حذف فقط پاک‌سازی مستندات است و هیچ مجوز یا مالکیت حقوقی را تغییر نمی‌دهد.
- پس از سه commit پاک‌سازی، Shared Validation روی HEAD فعلی `baaa165f270ff5b2ccd9a0a7a0991fd1dd35838f` در run `765` موفق شد.
- در زمان ثبت این وضعیت، PR باز و Issue باز وجود ندارد.

### مواردی که هنوز پذیرش عملیاتی محسوب نمی‌شوند
- آزمون‌های #158/#159 شواهد خودکار برای atomic rollback و encrypted restore بین DBها هستند؛ هنوز تمرین backup/restore/replay در staging واقعی ثبت نشده است.
- #160 فقط مجوزهای نهایی APK را محدود می‌کند؛ بررسی کامل اعلان‌های مجوز و متن مجوزهای کتابخانه‌های ثالث همچنان گیت جداگانه است.
- #161 بسته اطلاعات فروشگاه را آماده می‌کند؛ حساب ناشر، ارسال دستی، review و انتشار عمومی Bazaar/Myket باز هستند.
- Sync عمومی همچنان خاموش است؛ staging دو حساب/دو دستگاه، آزمون واقعی Native Credential Store و بررسی Privacy/API origin/CSP/permissionهای شبکه پیش از هر rollout لازم‌اند.
- Windows Authenticode، headerهای زنده Privacy/CSP و پذیرش کامل همه پلتفرم‌ها هنوز تأیید نشده‌اند.

### اقدام‌های اصلی بعدی
1. پذیرش واقعی Sync در staging با دو حساب و دو دستگاه و ثبت شواهد redacted.
2. اجرای backup/restore/replay drill در staging؛ نه صرفاً اتکا به تست‌های CI.
3. نهایی‌سازی اعلان‌های مجوزهای ثالث و تکمیل ممیزی خروجی‌های انتشار.
4. ارسال listing به بازارها پس از احراز آمادگی حساب ناشر و امضای نهایی.
5. بستن گیت‌های پلتفرمی با build فقط در زمان نیاز.

---


### آخرین پیشرفت یکپارچه CI و ممیزی امنیت — 2026-12-19
- PR #152، #153، #154 و #155 همگی در main ادغام شده‌اند. #152 تکرار اعتبارسنجی PHP/Sync را حذف کرد؛ #153 CSP audit را در مسیر مشترک و شرطی ادغام کرد؛ #154 Shared Validation را به تغییرات برنامه محدود کرد؛ #155 وابستگی coverage را در package.json/lockfile ثبت و نصب موقت CI را حذف کرد.
- merge commitهای قطعی: #152 `a45c990b44ec291a849750e74cd750b9bb95060f`، #154 `8e326844d3ed2db70777dcea67525f4586cf1b32`، #155 `6d48215af165c46b6305f659d251712d443ae7a1`. PR #153 نیز پیش از #154 ادغام شد.
- همه چهار check مربوط به PR #155 سبز شدند: Shared Validation، Classify changes، Dependency Security Audit و SBOM. اجرای پس از ادغام PR #156 روی main نیز در run `50517455126` با موفقیت کامل شد؛ job طبقه‌بندی تغییرات موفق و job کد به‌درستی برای تغییر مستنداتی skip شد.
- وابستگی `@vitest/coverage-v8@5.1.2` اکنون dependency ثبت‌شده است؛ Shared Validation دیگر manifest/lockfile را در زمان اجرا تغییر نمی‌دهد و نصب با `npm ci` انجام می‌شود.
- PR #156 مدل تهدید و دفتر ریسک منبع‌محور ۱۸ سناریویی را در main ثبت کرد و SECURITY.md را با وضعیت واقعی کد همسو ساخت؛ گیت‌های staging، دستگاه واقعی، سیاست retention و میزبانی زنده همچنان بازند.
- PR #143 قدیمی و صرفاً مستنداتی بسته شد؛ قابلیت‌های snapshot/full-resync و membership locking آن پیش‌تر در PRهای #141 تا #150 ادغام شده بودند و diff باقی‌مانده فقط checkpointهای منسوخ #139/#140 را بازنویسی می‌کرد.


### گام اجرایی جاری: Snapshot و atomicity لغو عضویت تکمیل شد؛ پذیرش staging/device باقی است
- PR #147 با merge commit `4b39b123274fd00a663c62f60f05fdda13696b87` و PR #148 با merge commit `9316df3acd21a3d67a65a995f29903a814d3e0bf` در main ادغام شده‌اند. پیاده‌سازی کلاینت Full Snapshot Resync و بسته تکمیلی پذیرش خودکار دیگر در انتظار merge نیستند.
- PR #150 با merge commit `d85001b385a54f777498fbbeca6e3f482f5e5ec7` نیز ادغام شد: Pull داخل transaction principal و عضویت فعال را دوباره بررسی می‌کند؛ تمام عملیات Sync ردیف membership و سپس Workspace را در ترتیب ثابت قفل می‌کنند؛ آزمون MariaDB با پردازش مستقل، revocation هم‌زمان با Push و Pull را بررسی می‌کند.
- کلاینت Dexie v4 staging دارد؛ page metadata و canonical SHA-256 digest را بررسی می‌کند؛ داده‌های زنده تا اعتبارسنجی کامل دست‌نخورده می‌مانند؛ تعویض فقط برای Workspace هدف و در تراکنش اتمیک انجام می‌شود.
- local-only Notes و Workspaceهای دیگر حفظ می‌شوند؛ برخورد شناسه به conflict قرنطینه می‌شود؛ عملیات مرتبط Outbox مسدود می‌شوند؛ tombstone حفظ می‌شود؛ cursor روی snapshot_sequence قرار می‌گیرد و Pull از همان مرز replay می‌شود.
- Snapshot token فقط در حافظه است و در localStorage/IndexedDB ذخیره نمی‌شود. پس از reload/restart، session تازه ساخته می‌شود؛ resume بین restart هنوز پشتیبانی نمی‌شود. خطای شبکه/digest پیش از commit باید داده زنده و cursor را دست‌نخورده نگه دارد.
- PR #147 تمام checkهای پیش از merge را با موفقیت گذراند؛ اجرای مجدد روی main نیز برای Shared Validation، Web CSP audit، Sync API Integration و PHP Backend Validation سبز شد.
- PR #148 تست‌های Vitest برای multi-page digest failure، offline interruption/new session، membership revocation و local-only/other-workspace collision را اضافه کرد؛ تست MariaDB نیز abort، expiry پایدار، لغو عضویت و سناریوی دو دستگاه مستقل با Push پس از Snapshot boundary و Pull replay را پوشش می‌دهد. هر پنج check پیش از merge سبز شدند.
- Runbook: `daftar/docs/SYNC_OPERATIONAL_ACCEPTANCE_RUNBOOK_2026-12-19.md` شامل سناریوهای A تا G برای multi-workspace، دو دستگاه، Outbox/conflict، Snapshot boundary و concurrent Push/replay، offline/reconnect، membership revoke، tombstone و backup/restore است.
- CI خودکار به معنی پذیرش staging یا دستگاه واقعی نیست. race لغو عضویت با Push/Pull اکنون در MariaDB و با پردازش مستقل آزموده شده؛ API staging واقعی، دو دستگاه فیزیکی، OS credential store واقعی، backup/restore واقعی و concurrency/کارایی Snapshot تحت بار هنوز اجرا/تأیید نشده‌اند.
- Migrationهای 008/009 هنوز فقط در repository هستند؛ هیچ Production migration/deployment، ledger pruning/compaction، Snapshot cleanup job یا retention scheduler اجرا نشده است.
- Sync عمومی همچنان خاموش است: `VITE_ENABLE_SYNC_ACCOUNT_UI=false`.

### آخرین تغییرات و شواهد
- #141: stale/ahead cursor guard؛ #142: Snapshot architecture contract؛ #145: server Snapshot sessions/materialization؛ #147: کلاینت Snapshot و replay؛ #148: بسته تکمیلی آزمون عملیاتی خودکار؛ #150: قفل‌گذاری اتمیک عضویت و آزمون race هم‌زمان Push/Pull.
- آزمون‌های MariaDB فعلی: Snapshot boundary، Push پس از boundary، page ordering/retry، token mismatch، Pull replay، abort/expiry، membership revoke، دو دستگاه مستقل و race لغو عضویت در برابر Push/Pull با پردازش مستقل را می‌آزماید.
- آزمون‌های Vitest فعلی: atomic workspace replacement، حفظ local-only/سایر Workspaceها، pending Outbox و conflict، tombstone، digest mismatch؛ بسته جدید multi-page failure، offline/reconnect با session تازه و membership revoke را هم می‌آزماید.
- هیچ release build یا deployment برای این بسته لازم نیست و ساخته نشده است.

### گیت‌های باقی‌مانده و اقدام بعدی
1. اجرای Runbook در staging مجزا با دو حساب و دو دستگاه فیزیکی؛ ثبت نسخه، commit SHA و شواهد redacted.
2. پذیرش واقعی Native Credential Store روی OS/device واقعی.
3. backup/restore/replay drill و اندازه‌گیری زمان قفل Workspace هنگام Snapshot تحت بار.
4. بررسی Privacy Policy عمومی، API origin، CSP connect-src و permissionهای شبکه پلتفرم قبل از هر اتصال واقعی.
5. فقط پس از قبولی staging و بررسی امنیتی، تصمیم مستقل درباره rollout؛ Sync عمومی همچنان خاموش می‌ماند.

این بخش مرجع وضعیت جاری است. موارد پایین‌تر که از گام‌های قبلی صحبت می‌کنند تاریخچه‌اند و نباید به‌عنوان وضعیت فعلی Snapshot/Sync تفسیر شوند.

### محصول و Release
- مخزن فعال: `payamsystem/DaftarKar-Private`؛ سایت رسمی `https://psqh.ir/`.
- Release immutable `all-platforms/v1.1.2` دارای ۱۶ asset است. نصب و اجرای APK تولیدی امضاشده روی دستگاه واقعی تأیید شده، اما پذیرش کامل همه پلتفرم‌ها یا تأیید فروشگاه‌ها نیست.
- باز: Windows Authenticode، submission دستی Bazaar/Myket/Google Play، URL زنده Privacy Policy، CSP/headerهای زنده، تکمیل Android THIRD_PARTY_NOTICES و آزمون‌های کامل پلتفرمی.
- Web deployment قبلی روی cPanel در آزمون‌های refresh route، ماندگاری Note، logout/login و offline/reconnect موفق گزارش شده؛ این موضوع جایگزین ممیزی headerهای زنده و پذیرش نسخه/پلتفرم جدید نیست.

### Backend و حذف حساب
- هویت، Workspace، نشست، device lifecycle، email verification/recovery، throttling، audit و Sync API pilot در سورس پیاده شده‌اند. migrationهای repository هنوز Production اجرا نشده‌اند.
- Account export و درخواست/تأیید/لغو حذف پیاده شده‌اند؛ #124 dry-run فقط‌خواندنی و #127 آزمون MariaDB عدم تغییر داده‌ها را پوشش می‌دهند.
- #126 فقط طراحی purge است. هیچ purge runner/cron، anonymization، retention job، backup replay یا عملیات حذف واقعی وجود ندارد. همه نامزدهای dry-run نیازمند بررسی دستی‌اند.
- سیاست‌های grace period، legal holds، audit/IP-HMAC retention، backup expiry/replay، email reuse، workspace/data disposition، Sync provenance و cPanel execution هنوز نیازمند تصمیم مکتوب‌اند.

### Notes Sync و Native Credential Store
- Web refresh cookie با HttpOnly/Secure/SameSite، CSRF و Origin validation پیاده شده؛ Native credential adapter و backendهای Windows/macOS/Linux/Android نیز در سورس هستند.
- #120 هسته حل تعارض را اضافه کرد و #129 UI وب را به آن متصل کرد. حفظ نسخه محلی فقط عملیات را برای Sync بعدی صف می‌کند؛ انتخاب نسخه سرور با تأیید جداگانه انجام می‌شود. هیچ ارسال خودکار یا background Sync وجود ندارد.
- #128 راهنمای آزمون واقعی OS storeها را اضافه کرد؛ CI فعلی compile/Mock/dependency evidence است و پذیرش واقعی سیستم‌عامل/دستگاه هنوز باید اجرا شود.
- Sync عمومی خاموش است؛ `VITE_ENABLE_SYNC_ACCOUNT_UI=false`. Android release manifest فعلی فاقد INTERNET permission است؛ پیش از هر اتصال شبکه باید مجوز، Privacy Policy، API origin و CSP با هم بازبینی شوند.
- Bootstrap فقط صف را آماده می‌کند و خودش HTTP نمی‌زند؛ ارسال همچنان با Sync Now جداگانه است. Bootstrap نیازمند cursor صفر است؛ چند Workspace می‌توانند مستقل opt-in شوند، زیرا هر Note به یک scope صریح bind می‌شود و Outbox با همان Workspace partition می‌شود.
- بسته اجرایی جاری در PR #139: Workspace picker در صفحه Notes، جداسازی Notes list/tags/search/global search/trash و صفحات CRM/Project، حفظ scope در فرم و Quick Add، هماهنگی scope بین تب‌ها، writeهای create/update/pin/delete/restore، Outbox مستقل و Pull collision quarantine. یادداشت Workspace به دسته یا CRM محلی لینک نمی‌شود؛ Bootstrap یادداشت‌های دارای وابستگی محلی را منتقل نمی‌کند. حذف دائمی محلی آن تا اجرای سیاست حذف سمت سرور ممنوع است.
- گیت‌های باز: CI/merge این بسته، stale-cursor/full-resync، membership revoke/concurrent race tests، staging API، آزمون واقعی OS store، دو دستگاه و offline/reconnect، privacy/network configuration. `VITE_ENABLE_SYNC_ACCOUNT_UI=false` و Sync عمومی خاموش می‌ماند.

### گام‌های بعدی به ترتیب
1. اجرای پذیرش staging و دو دستگاه واقعی طبق Runbook؛ ثبت شواهد redacted و آزمون backup/restore/replay.
2. پذیرش Native Credential Store روی OSهای واقعی و بررسی Privacy/API origin/CSP/permissionها.
3. اندازه‌گیری کارایی Snapshot و مدت قفل Workspace تحت بار کنترل‌شده؛ سپس تصمیم مستقل درباره rollout آزمایشی.
4. تعیین و انتشار Privacy Policy و آماده‌سازی API origin/CSP/permission برای هر پلتفرم.
5. آزمون دو دستگاه، offline/reconnect، conflict، tombstone، revoke و backup/restore؛ Sync عمومی تا آن زمان خاموش.
6. اخذ تصمیم‌های مکتوب retention/deletion؛ هیچ purge بدون approval و staging recovery drill.
7. ادامه بستن گیت‌های MVP و فروشگاه‌ها به‌صورت موازی و بدون buildهای غیرضروری.

این بخش مرجع وضعیت امروز است؛ snapshotهای پایین‌تر تاریخچه‌اند و نباید به‌عنوان وضعیت جاری تفسیر شوند.


- Repository: `payamsystem/DaftarKar-Private`، public، شاخه اصلی `main`.
- آخرین Release جامع: `all-platforms/v1.1.2`، منتشر و immutable، شامل 16 asset. URL: https://github.com/payamsystem/DaftarKar-Private/releases/tag/all-platforms/v1.1.2
- Windows Authenticode تأیید نشده؛ نام asset ویندوز در Release فعلی نامناسب است؛ Apple platforms از دامنه فعال پروژه حذف شده‌اند.
- Android production-signed APK قبلاً روی دستگاه واقعی نصب و اجرا شده؛ این شاهد همه قابلیت‌ها یا تمام assetهای Release را پوشش نمی‌دهد.
- PR #108 ادغام شد: کلاینت اولیه حساب و Notes Sync اختیاری، نشست حافظه‌ای، opt-in خاموش پیش‌فرض و Push/Pull محدود.
- PR #109 ادغام شد؛ merge commit `86ba8fd15ac72f599d497922d70a8249fdcebfd1`. Notes create/update/pin/soft-delete/restore به Outbox اتمیک متصل شد؛ serverRevision نگهداری می‌شود؛ Pull از overwrite یادداشت دارای عملیات pending/blocked جلوگیری می‌کند و remote conflict snapshot حفظ می‌شود. Shared Validation و Web CSP Audit روی آخرین SHA PR هر دو success شدند.
- وضعیت تاریخی #108/#109: در آن زمان داده‌های محلی workspace-partitioned نبودند و helper بیش از یک workspace opt-in را رد می‌کرد. این محدودیت در بسته اجرایی جاری با scope صریح Notes جایگزین می‌شود؛ تا ادغام و پذیرش، به‌عنوان قابلیت Production فعال تلقی نشود.
- PR #104 ادغام شد: API پایلوت Sync دارای push/pull احراز هویت‌شده، idempotency، optimistic revision، conflict snapshot و pagination است؛ MariaDB integration موفق شد.
- PR #105 ادغام شد: ثبت‌نام/ورود، Workspace مالک، enrollment دستگاه، توکن opaque، refresh rotation/replay detection، logout و لغو دستگاه؛ migration 004.
- PR #106 ادغام شد: تأیید ایمیل و بازیابی گذرواژه؛ کدهای یک‌بارمصرف و hash‌شده؛ reset همه نشست‌ها را لغو می‌کند؛ migration 005 کاربران active قدیمی بدون email_verified_at را pending می‌کند. هیچ migration تولیدی اجرا نشده است.
- PR #107 ادغام شد: IP/network throttling با HMAC و append-only security audit؛ migration 006. trusted-proxy، audit retention/backup و monitoring عملیاتی هنوز باید بررسی شوند.
- امنیت توکن: فقط SHA-256 hash در DB؛ Refresh تک‌مصرف و replay موجب لغو نشست و access tokenها می‌شود. Password hashing با `PASSWORD_DEFAULT` و rehash هنگام login؛ rate limit مبتنی بر HMAC با `AUTH_RATE_LIMIT_SECRET`.
- ارسال ایمیل فعلاً از PHP `mail()` و MTA هاست انجام می‌شود؛ sender DNS، تحویل واقعی و bounce handling هنوز تأیید نشده است.
- **وضعیت Sync:** Notes pilot در API و Outbox پیاده شده. PR #111 UI حساب/رضایت/مدیریت دستگاه را پشت feature flag خاموش اضافه کرد. PR #112 Web refresh cookie را با HttpOnly/Secure/SameSite، CSRF، Origin validation و session restoration ایمن کرد. PR #114 چرخه عمر توکن Native را به adapter محدود Tauri وصل کرد؛ PR #115 backend دسکتاپ و PR #117 backendهای Android Keystore/Encrypted SharedPreferences  را اضافه کردند. Desktop Rust tests، Android Cargo/Gradle audit و iOS ARM64 compile در CI موفق‌اند؛ آزمون تعاملی OS store واقعی و signed-device acceptance باقی‌اند. conflict resolution، bootstrap، حذف حساب/retention، API deployment، privacy gates و پذیرش واقعی دو دستگاه باقی‌اند. Sync عمومی فعال نیست.
- Android release manifest فعلی فاقد INTERNET permission است؛ قبل از فعال‌سازی ارتباط Sync روی Android باید permission و متن حریم خصوصی با هم بازبینی شوند. CSP دسکتاپ نیز connect-src فعلی را به self/IPC محدود کرده است؛ origin رسمی API هنوز تعیین/تأیید نشده است.
- Privacy Policy داخل برنامه و `site/privacy/index.html` هنوز ادعاهای قدیمی «حساب کاربری ندارد / Sync شبکه‌ای وجود ندارد» دارند و قبل از فعال‌سازی یا ارسال داده باید اصلاح و انتشار عمومی آن تأیید شود.
- Privacy Policy در کد وجود دارد، اما URL زنده `https://psqh.ir/privacy/` تأیید نشده است.
- SBOM/provenance/90-day retention در workflowها اضافه شده؛ ممیزی licenseهای مبهم Android و تکمیل notices باز است.
- CSP preview موفق است؛ CSP و headerهای زنده psqh.ir هنوز بررسی/اعمال نشده‌اند.
- CodeQL و coverage tests حفظ؛ Codecov upload حذف؛ SonarCloud فعلاً در مسیر اجرایی نیست.
- برای PRهای #108 تا #112 هیچ Build پلتفرمی، Release جدید، cPanel migration یا production deployment انجام نشده است.

### Account deletion and retention — 2026-12-19
- Self-service account deletion/export و automated purge در PHP API پیاده نشده‌اند.
- Schema عمدتاً FKهای RESTRICT دارد؛ حذف user باید با tokens/sessions/devices/memberships/workspaces/Sync ledger هماهنگ شود.
- Workspace مشترک نباید با حذف یک عضو پاک شود؛ owner transfer یا block policy لازم است. Device provenance در Sync ledger نیز ممکن است نیازمند anonymization باشد.
- auth_audit_events append-only است و user_id با ON DELETE SET NULL می‌شود؛ مدت retention و cleanup job هنوز تعریف نشده‌اند. IP-HMAC و backup retention نیز تصمیم می‌خواهند.
- سند طراحی: `server/docs/ACCOUNT_DELETION_RETENTION_DESIGN.md`. این مرحله فعلاً audit/design است؛ هیچ endpoint، destructive migration یا cron purge اضافه نشده است.

### Native credential storage — 2026-12-19
- PR #114 merged: `NativeCredentialStore` adapter uses fixed Tauri commands; native refresh token is not retained in the in-memory session. Login persists before session acceptance, rotation persists the replacement token, logout deletes local credentials, and a native refresh 401 clears the revoked credential.
- PR #115 merged: Windows Credential Manager, macOS Keychain and Linux Secret Service backends.
- PR #117 merged: Android Keystore/encrypted SharedPreferences and iOS Protected Keychain backends. Tauri 2.12.0 / tao 0.37.1 supplies Android NDK context; no custom MainActivity hook was needed.
- Fixed identifiers: `ir.payamsystem.daftar.sync` / `native-refresh-token`; generic errors; no file/localStorage/preferences fallback.
- Rust tests: 6/6 passed on Windows, macOS and Linux using the test-only Mock Store. iOS ARM64 target compile, Android Cargo/Gradle dependency audit, Shared Validation and SBOM succeeded. These are compile/mock and dependency-audit results, not real OS-store/device acceptance.
- Signed Android/iOS runtime acceptance and interactive desktop store testing remain. No APK/AAB, iOS signed build, Android INTERNET permission, production deployment or release was produced.
- `VITE_ENABLE_SYNC_ACCOUNT_UI=false` remains unchanged. Account deletion/retention, conflict resolution, bootstrap, privacy policy publication, staging and two-device acceptance remain release gates.
- Detailed implementation and pinned dependency versions: `NATIVE_CREDENTIAL_STORE_PLAN_2026-12-19.md`.

### Next milestones
1. **گام فعال — طراحی حذف حساب/Export/Retention:** تکمیل تصمیم‌های grace period، audit/IP-HMAC retention، backup expiry، email reuse و workspace ownership؛ سند `server/docs/ACCOUNT_DELETION_RETENTION_DESIGN.md`. تا تصویب سیاست، destructive migration یا purge job اجرا نشود.
2. پذیرش عملی Native secure storage روی Windows/Linux و signed Android builds: login، persist، restart/restore، refresh rotation، revoke/401، logout و unavailable-store. Backend code برای هر پنج پلتفرم در PR #115/#117 ادغام شده و compile/Mock tests موفق‌اند؛ هنوز runtime acceptance نیست.
3. اصلاح و انتشار Privacy Policy عمومی، تعیین API origin، CSP connect-src و Android INTERNET permission؛ پیش از هر ارسال داده.
4. Conflict resolution و bootstrap کنترل‌شده Notes؛ بدون upload خودکار داده‌های قدیمی و بدون prune کردن ledger فعال پیش از stale-cursor protocol.
5. عملیات Backend: MTA delivery، trusted proxy، audit retention/backup، staging، migration rehearsal و recovery drill؛ بدون production deployment تا تأیید.
6. آزمون واقعی دو دستگاه و offline/reconnect برای Notes؛ سپس تصمیم درباره بازکردن Sync به کاربران.
7. در مسیر موازی: MVP acceptance matrix و گیت‌های Privacy/Android licensing/fingerprint/CSP live/market submission را با evidence ببند.


---
---

## وضعیت تحویل MVP — 2026-12-18

- اولویت محصول MVP-first است: ابتدا نسخه محلی/offline-first قابل استفاده برای Web/PWA، Windows، Linux و Android؛ macOS/iOS و Backend/Sync در فاز بعد باقی می‌مانند.
- Jira: KAN-38، KAN-31 و KAN-15 در حال انجام‌اند؛ ماتریس قابلیت‌ها در PR #78 ادغام شد.
- PR #75 ادغام شد: مستندسازی TinyFish برای ارزیابی آینده و سیاست کاهش سربار CI.
- PR #76 ادغام شد: محافظت از mutation رکوردهای missing/recycled در Growth، Ideas، AI Tools، Notes و Marketing؛ Shared Validation و Browser E2E موفق شدند.
- PR #78 ادغام شد: ماتریس قابلیت‌ها، اولویت MVP و وضعیت فعلی Release/Workflowها.
- PR #79 ادغام شد: مرحله Upload coverage to Codecov حذف شد؛ `npm run test:coverage`، unit/integration و Browser E2E حفظ و موفق شدند.
- PR #80 ادغام شد: workflow دستی انتخابی Web/Windows/Linux و گزینه draft release اختیاری برای Android. GitHub Actions هر دو workflow را فعال شناخته است.
- پشتیبان رمزگذاری‌شده در main پیاده‌سازی و به صفحه Backup متصل است؛ تست‌های round-trip، wrong-passphrase، tamper و اعتبارسنجی envelope وجود دارند. KDF profile تا benchmark دستگاه واقعی provisional است.
- GitHub Releases فعلی خالی است؛ هنوز هیچ build یا Release جدیدی از workflowهای تازه اجرا نشده است.
- CodeQL فعال باقی مانده؛ آپلود Codecov حذف شده ولی اجرای تست پوشش کد حفظ است. SonarCloud در workflow/checkهای فعال فعلی مشاهده نمی‌شود.
- گام بعد: اجرای دستی Web/PWA با `platform=web`, `version=1.0.0`, `publish_release=false`؛ بررسی ZIP و checksum؛ سپس ساخت انتخابی Windows/Linux و Android market package. انتشار عمومی فقط پس از بازبینی draft و اقدام دستی انجام می‌شود.
- هیچ build چندپلتفرمی غیرضروری یا ارسال به فروشگاه‌ها در این checkpoint انجام نشده است.

---

## ابزارهای آینده و بهینه‌سازی زمان بازخورد (2026-12-18)

- TinyFish ثبت شد تا در فاز بعدی برای اتوماسیون مرورگر و بررسی read-only پنل cPanel/هاست `psqh.ir` و پنل‌های فاقد API ارزیابی شود. فعلاً متصل/فعال نشده و عضو CI یا وابستگی runtime نیست.
- قبل از استفاده باید مجوزهای دسترسی، امنیت نشست، نگهداری داده، محدودسازی عملیات و هزینه بررسی شود؛ رمز عبور نباید در متن گفتگو ارسال شود. هر تغییر واقعی در هاست نیازمند تأیید جداگانه است.
- درخواست مالک پروژه برای کاهش زمان تست‌ها و تعداد ابزارهای جانبی ثبت شد. رویکرد مصوب این checkpoint: حذف اجرای تکراری و buildهای بی‌ارتباط، تفکیک بررسی‌های الزامی از اطلاع‌رسانی، و اجرای تست بر اساس مسیرهای تغییرکرده.
- در زمان ثبت اولیه درخواست کاهش سربار، هنوز هیچ تست یا integration غیرفعال نشده بود. بعداً در PR #79 فقط آپلود Codecov حذف شد؛ `npm run test:coverage`، unit/integration و Browser E2E حفظ شدند و CodeQL فعال ماند. حذف کنترل‌های صحت داده و امنیت بدون جایگزین مجاز نیست.

---

## KAN-39 — benchmark Argon2id روی x64 و ARM64 موفق شد (2026-12-18)

- PR #72 ادغام شد؛ commit b02d6893aaaae87687b3273c3fa6244f73855404؛ workflow run 50295887661 هر دو job موفق.
- Median Argon2id:
  - x64: 19 MiB/t2/p1 = 105.4 ms؛ 12 MiB/t3/p1 = 89.5 ms؛ 46 MiB/t1/p1 = 148.9 ms.
  - ARM64: 19 MiB/t2/p1 = 105.8 ms؛ 12 MiB/t3/p1 = 92.4 ms؛ 46 MiB/t1/p1 = 133.5 ms.
- هر profile سه نمونه؛ peak RSS کل process به‌ترتیب 137,020 و 139,916 KiB. هیچ dependency یا lockfile به پروژه اضافه نشده است.
- این نتایج CI host هستند، نه موبایل. KDF هنوز provisional است؛ گام باز، benchmark روی دستگاه واقعی/حداقل Android و iOS و تأیید crypto.subtle در WebView است.

---

## KAN-39 — benchmark اولیه Argon2id اجرا شد (2026-12-18)

- PR #70 ادغام شد؛ commit cca1cfe546087507eed0ab94e117fdcced61a981.
- Benchmark run 50295263140 با @noble/hashes 2.5.0 روی Node v22.23.5 / AMD EPYC 7763 x64 موفق شد.
- Medianها: 19 MiB/t2/p1 = 133.6 ms؛ 12 MiB/t3/p1 = 120.5 ms؛ 46 MiB/t1/p1 = 175.8 ms؛ هرکدام سه نمونه.
- peak RSS process برابر 149,172 KiB بود. این نتیجه host CI است و benchmark واقعی Android/iOS یا WebView نیست.
- هیچ dependency/lockfile یا runtime code به پروژه اضافه نشد؛ package در CI موقت بود و داده کاربر استفاده نشد.
- KDF profile هنوز provisional است؛ گام بعدی اندازه‌گیری روی کم‌توان‌ترین Android/iOS و بررسی crypto.subtle در WebView است.

---

## KAN-39 — طرح Backup رمزگذاری‌شده مستند شد (2026-12-18)

- سند ENCRYPTED_BACKUP_DESIGN.md در شاخه کاری اضافه شد؛ هنوز runtime implementation یا dependency جدیدی وجود ندارد.
- طرح پیشنهادی: encrypted container مستقل، Argon2id + AES-256-GCM، احراز اصالت header با AAD، و حفظ Import فایل‌های JSON plaintext قدیمی.
- پروفایل KDF فقط اولیه است و پیش از تثبیت باید روی Web و دستگاه‌های کم‌توان Android/iOS benchmark شود. پارامترهای KDF از envelope فقط با allowlist پذیرفته خواهند شد.
- سقف plaintext 50 MiB حفظ می‌شود؛ سقف encrypted container و مصرف حافظه باید جداگانه تست شود.
- دیتابیس IndexedDB و Snapshotهای خودکار هنوز plaintext هستند و در دامنه این مرحله نیستند. هیچ migration یا Release انجام نشده است.
- گام باز: benchmark و prototype رمزنگاری؛ سپس پیاده‌سازی و آزمون‌های round-trip، گذرواژه اشتباه، دست‌کاری فایل، ورودی ناقص/بزرگ و سازگاری legacy.

---

## وضعیت KAN-39 — آزمون CSP در CI سبز؛ هاست زنده بررسی‌نشده (2026-12-18)

- PR #67 با commit fcdb726309b837550646eab139cf5f061350a94c در main ادغام شد.
- Web CSP Audit Artifact run 50293167988 موفق شد؛ Playwright build تولیدی را در دو حالت Report-Only و Enforce روی سرور ایزوله آزمایش کرد. همه routeها، درخواست‌های شبکه، Service Worker و reload آفلاین بررسی شدند؛ violation و درخواست خارجی صفر بود.
- Shared Validation run 50293168021، Dependency Security Audit run 50293167971 و SBOM run 50293168061 همگی موفق شدند.
- Zod JIT با jitless غیرفعال شد تا unsafe-eval لازم نباشد. CSP کاندید script را فقط به self محدود می‌کند؛ inline styles به‌دلیل Sonner و style props پویای React مجاز مانده‌اند.
- Artifact 17226175192: 116 فایل، .htaccess موجود، 115/115 checksum معتبر.
- هیچ deploy، تغییر cPanel یا اعمال header روی psqh.ir انجام نشده است. بنابراین CSP production هنوز فعال نیست و وضعیت headerهای زنده تأیید نشده.
- گام باز: بررسی headerهای واقعی هاست و اجرای Report-Only قابل پایش روی دامنه زنده. KAN-39 و TM-04 باز می‌مانند.

---

## وضعیت KAN-39 — artifact وب تأیید شد (2026-12-18)

- PR #65 با commit `fff1f95e5368bced2f13da66b4e0c98fb1f39643` در main ادغام شد؛ اصلاح workflow برای واردکردن کنترل‌شده `.htaccess` انجام شد.
- CI روی PR سبز است: Web CSP Audit Artifact و Shared Validation؛ تست‌های typecheck، lint، unit/integration، architecture/database audit، native config و Browser E2E موفق.
- artifact واقعی ZIP بررسی شد: 116 فایل؛ `.htaccess` حاضر؛ تمام 115 رکورد `SHA256SUMS` معتبر و بدون missing/mismatch.
- اجرای مستقل post-merge روی main در این بررسی هنوز مشاهده نشده؛ بنابراین نتیجه را به‌عنوان تأیید artifact تولیدشده از commit PR ثبت می‌کنیم، نه اجرای post-merge.
- هیچ deploy به psqh.ir/cPanel، تغییر header زنده، یا فعال‌سازی CSP انجام نشده است. KAN-39/TM-04 همچنان باز است تا origin/worker inventory، DevTools و CSP Report-Only در محیط کنترل‌شده تکمیل شوند.

---

## وضعیت جاری امنیت وب و KAN-39 — 2026-12-18

- PR #60 (mobile WebView navigation guard) و PR #61 (آماده‌سازی CSP وب) در main ادغام شده‌اند؛ PR #61 در commit `3d5eff7cee4a1d26719a0c647d281e9384f12af0` قرار دارد و CI خود PR سبز بود.
- ممیزی source وب: تم bootstrap هم‌مبدأ خارجی شده؛ Service Worker از vite-plugin-pwa/Workbox تولید می‌شود؛ فونت Vazirmatn محلی است؛ inline styleهای React در چند مؤلفه وجود دارند و باید پیش از CSP سخت‌گیرانه تعیین تکلیف شوند.
- CSP هنوز در `.htaccess` اعمال نشده؛ هدرهای زنده cPanel و منابع واقعی build production هنوز تأیید نشده‌اند. هیچ deploy یا تغییر هاست در این مرحله انجام نشده است.
- گام بعد: بررسی artifact واقعی Web/PWA و Network origins، سپس CSP Report-Only و regression test آفلاین/مسیرها؛ پس از شواهد کافی، enforce.
- encrypted Backup با حفظ import فایل‌های قدیمی، ارزیابی نفوذ مستقل، iOS و Backend/IDOR همچنان باز هستند. DB encryption تا طراحی recovery/key management اجرا نمی‌شود.

---

## ممیزی امنیتی KAN-39 — وضعیت 2026-12-18

- CI پس از PR #59 روی main سبز شد: Shared Validation run #361 و CodeQL push run #274؛ تحلیل‌های JavaScript/TypeScript، Rust و Actions موفق‌اند.
- ممیزی ایستای XSS در main با SHA `f1cc0aa21b00f559028a5176670aa0644c5266ee`: sinkهای مستقیم DOM شناخته‌شده در جست‌وجوی کد یافت نشدند؛ React JSX متن را escape می‌کند. این به معنی تأیید نبود XSS یا انجام penetration test نیست.
- در Web/PWA، فایل `daftar/public/.htaccess` فاقد CSP و headerهای امنیتی است؛ CSP موجود در `tauri.conf.json` فقط تنظیم WebView بومی را پوشش می‌دهد. بررسی headerهای واقعی cPanel و اعمال CSP وب هنوز باز است.
- ممیزی Native: یک فرمان سفارشی Rust یعنی `save_file`؛ capabilityهای محدود؛ Android bridge با دو متد محدود؛ release manifest بررسی‌شده فاقد INTERNET و دارای `allowBackup=false`.
- یافته: navigation guard موبایل schemeهای `data:` و `blob:` و هر `tauri:` را می‌پذیرفت. اصلاح و تست‌های منفی در شاخه `security/kan39-mobile-navigation-audit-2026-12` ثبت شده‌اند؛ هنوز روی main نیستند.
- Backup JSON/CSV و DB محلی فاقد رمزگذاری application-level تأییدشده‌اند. برای جلوگیری از شکستن داده‌های کاربران، فعلاً migration یا رمزنگاری DB انجام نشده؛ طرح encrypted Backup و سپس طراحی DB encryption/recovery به کار بعدی موکول شد.
- وضعیت KAN-39: در حال انجام؛ source audit و hardening navigation در جریان است؛ CSP وب، encrypted Backup/DB، آزمون نفوذ مستقل، iOS device testing و امنیت Backend آینده همچنان باز هستند.
- هیچ build یا release پلتفرمی در این مرحله انجام نشده است.

## نتیجه ممیزی Android Gradle — 2026-12-17

- اجرای نهایی [Android Gradle audit run 50163459167](https://github.com/payamsystem/DaftarKar-Private/actions/runs/50163459167) روی main با وضعیت `completed / success` تأیید شد؛ تمام مراحل job موفق بودند.
- Artifact `daftarkar-android-gradle-audit-2-1` با شناسه `17167390832` بررسی شد: 233 component در SBOM و 236 ردیف شواهد مجوز در CSV.
- نتیجه ردیف‌ها: 195 اعلان POM با شناسه SPDX قابل تشخیص؛ 9 اعلان مجوز با نام/URL اما بدون نگاشت قطعی SPDX؛ 26 POM بدون اعلان مجوز؛ 6 مؤلفه غیر Maven/فاقد PURL.
- موارد نامشخص عمداً حدس زده نشدند. workflow و script غنی‌سازی به main اضافه شده‌اند و audit با تغییرات مرتبط به‌طور خودکار اجرا می‌شود.
- هیچ APK/AAB، امضا یا انتشار فروشگاهی در این ممیزی تولید نشده است. این نتیجه تکمیل استخراج metadata است، نه تأیید حقوقی نهایی یا تکمیل اعلان‌های قابل مشاهده برای کاربر.

**مرحله بعد:** بررسی متن upstream برای 9 مورد نیازمند تطبیق و 26 مورد فاقد اعلان POM، سپس تکمیل notice bundle و انتقال به گام بعدی زنجیره تأمین/امنیت.
## مجوز اصلی پروژه ثبت شد — PR #52 (2026-12-17)

- مالک پروژه اختیار لازم برای انتشار کد اختصاصی دفترکار تحت GNU AGPL-3.0-or-later را تأیید کرد.
- PR #52 با squash ادغام شد: `1e21bd25f7955ed691c5a98648080351e3db7c60`.
- فایل `LICENSE` اضافه شد؛ شناسه مجوز در Cargo.toml، package.json و ریشه package-lock.json هماهنگ شد.
- همه بررسی‌های اصلی PR شامل SonarCloud، CodeQL، SBOM، Shared Validation و Codecov موفق شدند. CodeRabbit طبق سیاست مخزن بررسی خودکار نکرد.
- فایل و metadata مجوز پس از ادغام تأیید شدند. پس از merge، SBOM run 49932115039 و Shared Validation run 49932114906 هر دو موفق شدند؛ اجرای مستقل CodeQL روی commit ادغام در فهرست runهای بازگشتی دیده نشد.
- مجوز پروژه، مجوز اجزای ثالث را تغییر نمی‌دهد؛ inventory و بررسی حقوقی وابستگی‌ها/دارایی‌ها هنوز کامل نیست.
- پیش از انتشار باید منبع متناظر نسخه باینری، اعلان‌های رابط کاربری و تعهدات AGPL برای توزیع و استفاده شبکه‌ای بررسی شوند. وضعیت زنده GitHub در 2026-12-17 نشان می‌دهد مخزن اکنون public است؛ برای هر باینری باید سورس متناظر همان نسخه با tag/commit دقیق قابل دسترس باشد.

---

## ممیزی مجوزها پس از PR #52 — وضعیت جاری (2026-12-17)

- SBOM پس از merge موفق: [49932115039](https://github.com/payamsystem/DaftarKar-Private/actions/runs/49932115039)؛ artifact `daftarkar-sbom` دریافت و بررسی شد.
- Shared Validation پس از merge موفق: [49932114906](https://github.com/payamsystem/DaftarKar-Private/actions/runs/49932114906). اعتبارسنجی مستندات: run 291 لغو شد و run 292 با موفقیت پایان یافت: [49932182584](https://github.com/payamsystem/DaftarKar-Private/actions/runs/49932182584).
- گزارش `cargo-license`: 479 ردیف (478 وابستگی Rust + بسته ریشه `daftar`) و برای همه metadata مجوز موجود است؛ مجوز بسته ریشه `AGPL-3.0-or-later` ثبت شده است.
- پنج crate با MPL-2.0 شناسایی شدند. `option-ext@0.2.0` از مسیر `dirs-sys` → `dirs` → Tauri به دست می‌آید و در کد XDG برای Unix به‌جز macOS/iOS استفاده می‌شود؛ برای بسته‌های Linux/Android باید runtime-relevant تلقی و منبع دقیق/اعلان MPL آن به دریافت‌کننده معرفی شود. چهار crate دیگر از مسیر `dom_query` و feature ساخت Tauri وارد graph می‌شوند و فعلاً build-time محسوب می‌شوند.
- MPL-2.0، AGPL-3.0 و نسخه‌های بعدی را به‌عنوان Secondary License می‌شناسد؛ در فایل‌های upstream بررسی‌شده اعلان Exhibit B ناسازگاری پیدا نشد. این موضوع تعهدهای MPL برای اطلاع‌رسانی و دسترسی به source را حذف نمی‌کند.
- SBOM جدید: CycloneDX برابر 568 component (504 مورد بدون metadata مجوز؛ شامل 478 Cargo، یک بسته ریشه Rust، 17 Actions و 8 فایل محلی)؛ SPDX برابر 561 package (498 مورد `NOASSERTION`). گزارش SPDX هنوز مجوز بسته ریشه Rust را تشخیص نمی‌دهد؛ گزارش مستقل Cargo آن را ثبت کرده است.
- عبارت‌های چندمجوزی نیز تفکیک شدند: `brotli@9.0.0` وابستگی runtime فشرده‌سازی Tauri است و هر دو متن BSD-3-Clause و MIT لازم‌اند؛ `dpi@0.1.2` از مسیر Tao استفاده می‌شود و با feature پیش‌فرض `std` فقط بخش Apache-2.0 آن وارد binary می‌شود؛ `unicode-ident@1.0.26` build-time است و برای کد آن MIT انتخاب شده و Unicode-3.0 برای داده‌ها حفظ می‌شود؛ `r-efi@5.3.0/6.0.0` فقط برای backend هدف UEFI است و در artifactهای فعلی دفترکار انتظار نمی‌رود. جزئیات و منابع در `THIRD_PARTY_NOTICES.md` آمده است.
- ممیزی npm نشان داد هر 673 بسته metadata مجوز دارد؛ 62 مورد production شامل 56 MIT و وابستگی‌های خاص Vazirmatn (OFL-1.1)، Tauri API/Notification (انتخاب MIT)، Dexie (Apache-2.0)، Lucide (ISC و MIT برای آیکون‌های Feather) و tslib (0BSD) است. هیچ GPL/LGPL/AGPL/MPL در طبقه‌بندی production دیده نشد؛ 24 ورودی MPL مربوط به lightningcss dev-only است. تطبیق متن/copyright notice همه بسته‌های MIT و قرارگیری اعلان‌ها در خروجی انتشار هنوز کامل نشده است.
- 17 رکورد GitHub Actions به 12 مرجع یکتا از 8 مخزن می‌رسند؛ مجوزها بررسی شده‌اند (7 MIT و یک Apache-2.0). چهار مرجع tag-based باید در یک تغییر جداگانه به SHA کامل pin شوند.
- inventory دارایی‌ها: 35 فایل تصویری در مخزن (بنر SVG، favicon، دو آیکون PWA، 16 آیکون Tauri و 15 آیکون Android تولیدشده) ثبت شده‌اند؛ فونت برنامه Vazirmatn با OFL-1.1 است. مالکیت پروژه‌ای دارایی‌ها طبق تأیید مالک ثبت شده، اما تطبیق هش/منشأ تاریخی هنوز انجام نشده است. جزئیات در `THIRD_PARTY_NOTICES.md` آمده است.
- Android Gradle: Wrapper 9.6.1، AGP 9.3.1، Kotlin Gradle Plugin 2.2.10؛ پنج dependency مستقیم runtime با Apache-2.0 و سه dependency تست (JUnit EPL-1.0، AndroidX test Apache-2.0) ثبت شده‌اند. Tauri 2.12 پروژه `gen/android` را با `tauri android init` تولید می‌کند و قالب آن Gradle 9/Kotlin 2/targetSdk 37 دارد. PR #53 یک workflow دستی برای resolve وابستگی‌های runtime/test/buildscript، تولید lockfile موقت و SBOM افزوده است؛ workflow فقط frontend build و cargo check هدفمند arm64 را برای تولید فایل‌های Tauri اجرا می‌کند و APK/AAB نمی‌سازد.
- targetSdk/compileSdk برابر 37 و minSdk برابر 24 است. workflow قبلی SDK 37 را از کانال Canary می‌گرفت؛ اصلاح به بسته پایدار platforms;android-37 در شاخه release/android-stable-sdk-aab-2026-12 آماده شده و تا اجرای موفق workflow هنوز تأیید اجرایی نشده است. حداقل Google Play از 31 اوت 2026 API 36 است؛ target 37 نیازمند آزمون صفحه‌های بزرگ و تاشو است. جزئیات در `THIRD_PARTY_NOTICES.md` ثبت شده است.
- بررسی امنیت زنجیره تأمین Android نیز چند مورد دارد: cargo-ndk بدون نسخه دقیق نصب می‌شود، Rust در workflow تولیدی روی stable متحرک است، Gradle Wrapper checksum ندارد و چهار action هنوز tag-based هستند. این موارد در `THIRD_PARTY_NOTICES.md` ثبت شدند؛ اصلاح workflow تولیدی باید جداگانه و پس از تطبیق با ابزارهای آخرین build موفق انجام شود.
- PR #53: Shared Validation در حال اجراست؛ تا زمان این به‌روزرسانی، typecheck، lint، unit/integration tests، coverage، معماری ماژول‌ها، audit دسترسی DB و اعتبارسنجی پیکربندی native موفق بوده‌اند؛ آزمون مرورگر E2E هنوز در حال اجراست. SonarCloud روی Security Rating C در New Code شکست خورده؛ این مورد از قبل به‌عنوان بدهی امنیتی شناخته‌شده و deferred در نظر گرفته شده و merge تا تکمیل CI اصلی انجام نمی‌شود. CodeRabbit به‌علت سیاست مخزن review خودکار انجام نداده است.
- ارائه مجوزها به کاربر نهایی هنوز انجام نشده: در کد برنامه ارجاعی به `THIRD_PARTY_NOTICES.md` یا صفحه «مجوزهای متن‌باز» پیدا نشد. باید متن‌ها و اعلان‌های لازم در همه بسته‌های Web/PWA، Windows، Linux و Android (و بعداً macOS/iOS) قرار بگیرند و از بخش «درباره دفترکار» قابل مشاهده باشند. مخزن GitHub طبق وضعیت زنده API عمومی است؛ برای هر باینری باید tag/commit دقیق سورس متناظر همان نسخه مشخص و قابل دسترس باشد.
- inventory دارایی‌ها: Vazirmatn به‌صورت محلی با OFL-1.1 و Lucide با ISC به‌علاوه MIT/Feather استفاده می‌شوند؛ favicon، بنر و آیکون اعلان Android برداری و متعلق به پروژه‌اند. منشأ فایل‌های binary آیکون PWA/دسکتاپ هنوز تأیید نشده است. صفحه دانلود عمومی سایت Google Fonts را از دامنه ثالث بارگذاری می‌کند؛ بهتر است فونت روی دامنه خودمان میزبانی یا در سیاست حریم خصوصی سایت توضیح داده شود.

**نتیجه:** SBOM و Shared Validation پس از merge موفق‌اند؛ اما ممیزی حقوقی مجوزها و inventory انتشار هنوز کامل/release-ready نیست. در این مرحله build یا release جدیدی انجام نشده است.

---

## تأیید CI پس از ادغام PR #50 — 2026-12-17

- **SBOM:** موفق — تولید SPDX، CycloneDX و گزارش مجوزهای Rust تکمیل شد.
- **Shared Validation:** موفق — Classify changes و Shared code validation هر دو موفق شدند.
- **Push on main / CodeQL:** موفق — تحلیل JavaScript/TypeScript، Rust و GitHub Actions همگی موفق شدند.
- هر سه اجرای پس از ادغام روی commit `e04ddc0e7d05ae817c7db436c68f57013c156244` وضعیت نهایی `completed / success` دارند.
- این سبزشدن CI به معنی کامل‌شدن ممیزی حقوقی مجوزها یا رفع Quality Gate رتبه امنیتی C در SonarCloud نیست؛ آن موارد همچنان باز هستند.

---

## وضعیت SBOM و فهرست مجوزهای Rust — 2026-12-17

- PR #50 با squash ادغام شد: `e04ddc0e7d05ae817c7db436c68f57013c156244`.
- Workflow `.github/workflows/sbom.yml` اکنون در تغییرات وابستگی و خود workflow روی PR اجرا می‌شود و artifact سه فایل SPDX، CycloneDX و `rust-dependency-licenses.json` تولید می‌کند؛ این کار build اپلیکیشن یا پلتفرم‌ها را اجرا نمی‌کند.
- Artifact PR بررسی شد: گزارش Rust دارای 479 ردیف است؛ 478 وابستگی دارای license metadata اعلام‌شده و بسته ریشه `daftar` فاقد مقدار license در Cargo.toml است. 22 عبارت/شناسه مجوز متمایز ثبت شده است.
- `license_file` در تمام 479 ردیف خالی است؛ گزارش فقط metadata است و متن مجوزهای upstream را جمع‌آوری/تطبیق نمی‌کند. بنابراین inventory حقوقی کامل نیست و هنوز برای انتشار نهایی کافی نیست.
- بررسی‌های PR: SBOM، Shared Validation، CodeQL و Codecov موفق؛ CodeRabbit به دلیل سیاست مخزن بررسی خودکار انجام نداد.
- SonarCloud برای PR #50 همچنان Security Rating = C در کد جدید (شرط A) گزارش کرد. PR ادغام شد، اما این Quality Gate رفع نشده و باید جداگانه پیگیری شود.
- سه اجرای پس از ادغام روی main (SBOM، Shared Validation و Push on main) تکمیل و با نتیجه موفق تأیید شدند؛ جزئیات در ابتدای ROADMAP ثبت شده است.
- گام‌های بعدی: تعیین مجوز بسته ریشه فقط بر اساس تصمیم رسمی مالک؛ بررسی متن مجوزهای upstream و استثناها؛ تکمیل inventory برای npm، Android/Gradle، GitHub Actions و دارایی‌ها؛ پیگیری SonarCloud. تا آن زمان SBOM/license inventory را کامل یا release-ready تلقی نکنید.

---

## پیشنهاد آینده: «اطلاعات من» و حفاظت از داده‌های شخصی — 2026-12-17

- بخش مستقل و ساده «اطلاعات من» برای مشخصات هویتی، کارت‌ها و حساب‌ها، نشانی‌ها، کد پستی، بیمه و اطلاعات دلخواه پیشنهاد و ثبت شد؛ اسناد اسکن‌شده در «اسناد و بایگانی» نگهداری و از رکورد اطلاعات شخصی پیوند داده شوند.
- تجربه پیشنهادی: دسته‌بندی و جست‌وجو، کپی کنترل‌شده، نمایش ماسک‌شده، چند کارت/حساب/نشانی، عنوان دلخواه، موارد پراستفاده و پیوند به مدرک.
- امنیت شرط اصلی است: رمزگذاری داده در حالت ذخیره، قفل/احراز هویت مجدد، بیومتریک در صورت پشتیبانی رسمی، عدم ثبت مقادیر حساس در لاگ و عدم ارسال به سرویس ابری/تحلیل/هوش مصنوعی بدون رضایت صریح.
- رمز عبور، PIN، OTP و اطلاعات ورود حساب‌ها خارج از دامنه این قابلیت‌اند؛ دفترکار بدون طراحی و ممیزی تخصصی نباید password manager معرفی شود.
- Tauri Stronghold برای مخزن رمزگذاری‌شده و Tauri Biometric برای احراز هویت بیومتریک به‌عنوان گزینه‌های قابل بررسی ثبت شدند. پشتیبانی Stronghold برای Android/iOS در جدول رسمی نامشخص است؛ سازگاری همه پلتفرم‌ها و راهکار Web/PWA باید پیش از انتخاب اثبات شود. نمونه‌های مستندات با کلید/نمک ثابت صرفاً آموزشی‌اند و نباید در محصول استفاده شوند.
- پیش از پیاده‌سازی باید مدیریت کلید، مشتق‌سازی امن، قفل خودکار، Backup/Restore، حذف، انتقال دستگاه، محدودیت‌های سیستم‌عامل و مدل تهدید بررسی و طرح امنیتی بازبینی شود.
- **وضعیت:** پیشنهاد محصول و الزامات امنیتی مستند شده‌اند؛ در این تغییر هیچ runtime، صفحه، پایگاه داده، افزونه، رمزنگاری، مجوز، build یا تستی اضافه/تغییر نشده است. اجرا پس از موانع اصلی انتشار و تکمیل SBOM/license inventory اولویت‌بندی می‌شود.

---

## ثبت چشم‌انداز یکپارچگی سیستم‌عامل و برنامه‌های بیرونی — 2026-12-17

- مالک، یکپارچگی دفترکار با Web/PWA، Android، Windows و Linux و نیز تبادل **دوطرفه** با برنامه‌ها و سرویس‌های بیرونی را تأیید کرد.
- دامنه ثبت‌شده در ROADMAP شامل اعلان‌ها و هشدارهای بومی، تقویم/یادآورها، مخاطبین، ابزارک‌ها، Share Sheet، دریافت متن/لینک/فایل، میان‌برها و deep link، ایمیل، فضای ذخیره‌سازی، پیام‌رسان از مسیر اشتراک‌گذاری، چاپ/PDF و قابلیت‌های صوتی سیستم است.
- اتصال‌های بیرونی موردنظر شامل Google Calendar، Outlook Calendar، CalDAV، Google Drive و OneDrive و موارد ایمیلی در فازهای بعد است؛ دسترسی به پیام‌های خصوصی پیام‌رسان‌ها جزو دامنه نیست.
- معماری پیشنهادی: مرکز یکپارچه‌سازی با adapterهای پلتفرمی؛ دفترکار مرجع داده محلی باقی می‌ماند؛ اتصال‌ها اختیاری و مستقل‌اند؛ کاربر برای هر سرویس/نوع داده دریافت و ارسال را جداگانه کنترل می‌کند.
- الزامات ثبت‌شده: حداقل مجوز، رضایت آگاهانه و لغو اتصال، نگهداری امن اعتبارنامه‌ها، جلوگیری از تکرار، مدیریت تعارض و حذف، وضعیت/خطا و retry، تحمل قطع اینترنت، روش جایگزین درون برنامه‌ای و ماتریس پشتیبانی واقعی هر سیستم‌عامل.
- تفاوت اعلان عادی با زنگ/هشدار واقعی و محدودیت‌های اجرای پس‌زمینه هر سیستم‌عامل باید صریح باشد؛ قابلیت غیرقابل‌تضمین نباید وعده داده شود.
- فازبندی: ممیزی/API و قراردادها؛ اعلان و اشتراک‌گذاری؛ تقویم و یادآوری دوطرفه؛ مخاطبین و فایل‌ها؛ سرویس‌های بیرونی؛ ابزارک/میان‌بر/چاپ؛ سپس آزمون میدانی و گسترش پلتفرمی.
- وضعیت: فقط مستندسازی چشم‌انداز انجام شد؛ هیچ اتصال، API، کد runtime، تنظیم پلتفرم، مجوز، build، Release یا آزمون جدیدی در این تغییر اضافه/اجرا نشد.
- اولویت: پس از موانع اصلی انتشار، SBOM/license inventory و مدارک فروشگاه‌ها؛ پیش از اجرا، ممیزی سورس و بررسی مستندات رسمی به‌روز (Context7 در موارد مرتبط) الزامی است.
- جزئیات کامل و معیارهای پذیرش در ابتدای `daftar/docs/ROADMAP.md` آمده است.


> **چشم‌انداز قابلیت‌های آینده — ثبت درخواست مالک، 2026-12-17:**
>
> مالک پروژه تأیید کرد که همه قابلیت‌های پیشنهادی برای آینده دفترکار در چشم‌انداز محصول قرار بگیرند؛ محصول باید هم برای استفاده شخصی و هم برای کسب‌وکارهای کوچک مناسب باشد و کاربر بتواند متناسب با نیازش از امکانات استفاده کند.
>
> دامنه ثبت‌شده:
> - ثبت سریع، برنامه امروز، جست‌وجوی یکپارچه، کارها و یادآوری‌های تکرارشونده، علاقه‌مندی‌ها و قالب‌های آماده.
> - پرونده افراد و پرونده کارها با ارتباط به یادداشت‌ها، قرارها، چک‌لیست‌ها، فایل‌ها و تصاویر؛ برچسب‌گذاری و تاریخچه فعالیت‌ها.
> - سطل زباله و بازیابی، پیوست فایل/تصویر، خروجی و چاپ PDF/Excel، پشتیبان‌گیری زمان‌بندی‌شده و بازیابی.
> - تقویم یکپارچه، گزارش‌های دوره‌ای قابل فهم، یادآوری هوشمند و داشبورد قابل شخصی‌سازی.
> - ابزارک صفحه اصلی گوشی، کشیدن و رها کردن با روش جایگزین دسترس‌پذیر، فرمان صوتی و دستیار هوشمندِ نیازمند تأیید کاربر.
> - همگام‌سازی واقعی و امن چنددستگاهی با Backend، ارسال/دریافت تغییرات و حل تعارض.
>
> **وضعیت فعلی همه موارد بالا:** در این ثبت، فقط به‌عنوان چشم‌انداز و کار آینده مستند شده‌اند؛ وجود، تکمیل یا آزمون آن‌ها در نسخه جاری هنوز بررسی نشده و هیچ‌کدام صرفاً با این ثبت «پیاده‌سازی‌شده» محسوب نمی‌شوند.
>
> **اصول و محدودیت‌ها:** حفظ Local-first و کار آفلاین؛ پشتیبانی از Web/PWA، Windows، Linux، Android و iOS با توجه به محدودیت هر پلتفرم؛ زبان ساده فارسی و RTL؛ امنیت و حریم خصوصی؛ رضایت کاربر پیش از پردازش/ارسال داده در قابلیت‌های صوتی و هوشمند؛ عدم ایجاد وابستگی یا مجوز غیرضروری.
>
> **ترتیب پیشنهادی:** پس از موانع اصلی انتشار و تکمیل SBOM/license inventory و مدارک فروشگاه‌ها، ابتدا ثبت سریع/برنامه امروز/جست‌وجو؛ سپس ارتباط افراد و کارها و ابزارهای سازمان‌دهی؛ بعد تقویم، گزارش‌ها، خروجی، پشتیبان‌گیری و شخصی‌سازی؛ سپس بهبودهای Drag & Drop و ابزارک‌ها؛ و در فاز پیشرفته فرمان صوتی و دستیار هوشمند. Sync چنددستگاهی یک جریان معماری مستقل است و به طراحی کامل Backend، امنیت و حل تعارض نیاز دارد.
>
> این چشم‌انداز به معنی شروع هم‌زمان یا تعیین تاریخ انتشار نیست. پیش از هر اجرا باید سورس و قابلیت‌های موجود ممیزی، شکاف واقعی مشخص، اثر بر داده/آفلاین/پلتفرم‌ها بررسی و معیار پذیرش تعریف شود. اولویت‌های فعلی انتشار پروژه مقدم‌اند.
>
> **برنامه آینده — طراحی رابط کاربری و تجربه کاربری (UI/UX) — 2026-12-17:**
>
> - اتصال ابزارهای **MagicPath** و **Figma** در زمان ورود پروژه به مرحله بازطراحی UI/UX برنامه‌ریزی شده است؛ این ابزارها هنوز به حساب متصل نشده‌اند و طراحی/پیاده‌سازی جدیدی با آن‌ها انجام نشده است.
> - **MagicPath:** برای اکتشاف سریع ایده‌ها، ساخت و مقایسه نمونه‌های اولیه تعاملی و بررسی مسیرهای کاربر.
> - **Figma:** برای تثبیت طرح منتخب، طراحی Design System، رنگ‌ها، تایپوگرافی، اجزای مشترک و تحویل مشخصات قابل پیاده‌سازی.
> - دامنه طراحی: تجربه یکپارچه در Web/PWA، دسکتاپ و موبایل؛ پشتیبانی کامل از فارسی و RTL، نمایش واکنش‌گرا، حالت روشن/تاریک، دسترس‌پذیری و حفظ هویت بصری DaftarKar / Payam System.
> - **Drag & Drop:** به‌عنوان قابلیت پیشنهادی UI/UX برای مرتب‌سازی کارت‌های داشبورد و فهرست کارها/یادداشت‌ها و در مراحل بعد، انتقال کار بین وضعیت‌ها یا جابه‌جایی آن در تقویم ثبت شد. اجرای مرحله‌ای، با حفظ روش‌های معمول انجام عملیات و پشتیبانی از ماوس و لمس مدنظر است.
> - **زبان ساده و نام‌گذاری فارسی:** در بازطراحی آینده، نام‌ها و پیام‌های قابل‌مشاهده باید برای کاربران عادی روشن و روزمره باشند؛ از واژه‌هایی مثل «تسک» و عنوان‌های انگلیسی/فنی در رابط کاربری پرهیز شود یا معادل فارسی روشن کنارشان بیاید.
> - واژه‌های پیشنهادی: Dashboard = «خانه»؛ Task = «کار/کارها»؛ Tasks & Planning = «کارها و برنامه‌ریزی»؛ Contacts/Customers = «افراد» (مشتری، همکار و مانند آن ویژگی/نوع ارتباط فرد است، نه الزاماً بخش مستقل)؛ Notes = «یادداشت‌ها»؛ Finance = «امور مالی»؛ Archive & Documents = «بایگانی و اسناد»؛ Settings = «تنظیمات»؛ Reminder = «یادآوری»؛ Drag & Drop = «کشیدن و رها کردن».
> - عنوان «پروژه‌ها» برای بعضی کاربران ممکن است نامأنوس باشد؛ «کارهای چندمرحله‌ای» یا زیرمجموعه‌بودن آن در «کارها و برنامه‌ریزی» گزینه‌های پیشنهادی برای بررسی‌اند، نه تصمیم پیاده‌سازی‌شده.
> - ساختار پیشنهادی سایدبار: خانه؛ کارها و برنامه‌ریزی؛ افراد؛ یادداشت‌ها؛ امور مالی؛ بایگانی و اسناد؛ تنظیمات. مشتریان و پروژه‌ها بدون نیاز واقعی گزینه اصلی جداگانه نشوند.
> - قاعده متن رابط: عبارت‌های کوتاه و آشنا؛ پرهیز از عنوان‌های مبهم مانند «اطلاعات و ارتباطات» و «مدیریت امور»؛ توضیح فارسی ساده برای هر اصطلاح فنی ضروری.
> - **وضعیت:** پیشنهادهای نام‌گذاری و زبان محصول ثبت شده‌اند؛ هنوز در کد یا رابط برنامه اعمال و تست نشده‌اند. قبل از اجرا باید صفحه‌ها، ماژول‌ها و ترجمه‌های موجود بررسی و نام‌های نهایی با مالک تأیید شوند.
> - معیارهای پذیرش پیشنهادی: ذخیره پایدار تغییرات، نمایش محل رهاسازی، بازگردانی اشتباه، جلوگیری از تغییر/حذف ناخواسته، هماهنگی Web/PWA و دسکتاپ و موبایل، و حفظ رفتار آفلاین. هنوز پیاده‌سازی یا تست نشده و در اولویت طراحی UI/UX پس از موانع اصلی انتشار قرار دارد.
> - **جایگاه در اولویت‌ها:** این کار در فاز بهبود محصول و پس از عبور از موانع اصلی انتشار انجام می‌شود؛ نباید تکمیل SBOM و مجوزها، مدارک فروشگاه‌ها یا انتشار Android را به تأخیر بیندازد.
> - **معیار پذیرش:** طرح‌ها پیش از تغییر کد بازبینی و تأیید شوند؛ پیاده‌سازی مرحله‌ای باشد و منطق برنامه، ساختار داده، قابلیت آفلاین و سازگاری پلتفرم‌ها بدون نیاز واقعی تغییر نکند.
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

> **وضعیت زنده — 2026-12-16، پس از نصب و آزمون APK تولیدی روی گوشی واقعی:**
>
> - APK اندروید نسخه `1.1.2` با شناسه `ir.daftar.mobile` در workflow دستی `Android market package` با حالت `market` ساخته شد؛ بررسی امضا و تطبیق fingerprint گواهی Production موفق بود.
> - مالک پروژه فایل APK را دانلود و روی گوشی واقعی نصب کرد؛ اجرای برنامه موفق گزارش شد.
> - چهار آزمون دستی موفق: نصب و اجرا؛ ماندگاری یادداشت پس از بستن/بازکردن؛ مشاهده و ثبت یادداشت در حالت آفلاین؛ ادامه کار و باقی‌ماندن یادداشت پس از اتصال مجدد اینترنت.
> - این نتایج آزمون یک گوشی و مسیرهای مشخص‌شده را پوشش می‌دهند؛ آزمون جامع همه قابلیت‌ها/دستگاه‌ها انجام نشده است.
> - هنوز هیچ انتشار فروشگاهی در بازار، مایکت یا Google Play انجام نشده است. Privacy Policy عمومی، SBOM/license inventory و پیگیری حقوقی فهرست قدیمی مایکت همچنان از موانع انتشارند.
> - PR #48 برای غیرفعال‌کردن Gradle Configuration Cache ناسازگار ادغام شده و ساخت market پس از آن موفق بوده است.
>
> **یادداشت تاریخچه:** وضعیت‌های قدیمی‌تر پایین این فایل snapshotهای تاریخی‌اند؛ هرجا با این بخش زنده تعارض دارند، این بخش جدیدتر ملاک است.

> **وضعیت زنده — 2026-12-15، پس از ادغام سخت‌سازی Android:**
>
> - PR #46 با عنوان `fix(android): protect production signing and verify APK identity` به‌صورت Squash در `main` ادغام شد؛ merge commit: `15d8f6ef2f9d279f5742802c3923f47dac579ec2`. PR #44 که پیاده‌سازی قدیمی و superseded بود بسته شد و ادغام نشد.
> - تغییرات ادغام‌شده: Environment محافظت‌شده برای Production signing، محدودیت اجرای market به `main`، پنج secret با prefix اختصاصی Payam System، الزام fingerprint گواهی، جداسازی خروجی هر run، verifier و marker تایید APK، و جلوگیری از uninstall دستگاه تا پیش‌بررسی artifact تاییدشده.
> - Shared Validation و CodeQL روی head ادغام‌شده موفق شدند. SonarQube Cloud به‌دلیل شرط `C Security Rating on New Code` رد شد؛ بنا به تصمیم مالک برای جلو بردن برنامه، این gate فعلاً با ثبت ریسک به تعویق افتاد و باید در پیگیری امنیتی جداگانه بررسی شود. CodeRabbit در اجرای آخر review را به‌دلیل pause انجام نداد؛ این مورد نیز deferred است، نه تاییدشده.
> - Keystore تولیدی با subject `CN=DaftarKar, O=Payam System, C=IR`، alias `daftarkar-upload`، RSA-4096 و SHA256withRSA ساخته و دو نسخه پشتیبان آن توسط مالک تهیه شده است. SHA-256 فایل: `79b152f171b07772347b3e6e297286f95b573f9ec8397b3d4120b975f9fad70a`. Fingerprint گواهی: `40:D7:49:EC:FD:6D:5B:72:A9:C2:6D:64:8A:70:C1:36:5D:2A:F2:37:E8:58:34:4F:CE:40:74:10:1F:A5:64:97`.
> - پنج GitHub Environment secret هنوز تنظیم نشده‌اند و Required reviewers/Environment protection نیز باید در GitHub UI تکمیل شوند. هیچ APK امضاشده با کلید تولید، نصب روی دستگاه واقعی یا ارسال به بازار/مایکت انجام نشده است.
> - کلید خصوصی و رمز هرگز نباید در مخزن یا گفتگو قرار گیرند؛ مالک آن‌ها را مستقیماً در GitHub Environment وارد خواهد کرد. نام محصول `DaftarKar` و شناسه `ir.daftar.mobile` تغییر نکرده‌اند. موضوع انتقال حقوقی مالکیت فهرست قدیمی مایکت مستقل است.
>

# وضعیت واقعی پروژه DaftarKar


> **به‌روزرسانی زنده — 2026-12-14، خط مبنای آماده‌سازی مارکت ایرانی:**
>
> - HEAD شاخه `main`: `ecf3cef6e609f7ee61a53d72cf738eb021c9d335` (ادغام PR #41).
> - دامنه جاری انتشار: بازار و مایکت برای Android؛ سیب‌اپ/سیبچه و سایر کانال‌های معتبر ایرانی برای iOS؛ وب‌سایت رسمی برای Web/PWA و کانال مستقیم Windows/Linux. مارکت‌های خارجی به فاز آینده موکول شده‌اند.
> - در بررسی زنده GitHub API هیچ Release یا Actions artifact فعالی برنگشت. در `.github/workflows` فقط `dependency-audit.yml`، `security-dependency-remediation.yml` و `shared-validation.yml` وجود دارند؛ workflow ساخت/انتشار پلتفرمی در main دیده نشد.
> - Android: شناسه `ir.daftar.mobile`، نسخه تنظیمی 1.1.2، minSdk 24 و targetSdk 37. کد Gradle در نبود keystore به debug signing برمی‌گردد؛ تا اثبات امضای production، APK قابل ارسال به مارکت نیست. versionCode نهایی نیز باید در خروجی واقعی کنترل شود.
> - iOS: تنظیمات نسخه 1.1.2 وجود دارد، اما IPA امضاشده و تست دستگاه واقعی اثبات نشده؛ Simulator-only تاریخی معادل بسته قابل انتشار نیست.
> - سیاست حریم خصوصی درون‌برنامه‌ای وجود دارد، اما صفحه مستقل عمومی در سایت مخزن شناسایی نشد. صفحه دانلود سایت نیز به Releases خالی لینک می‌دهد؛ باید پیش از معرفی عمومی به‌روزرسانی شود.
> - جزئیات موانع، شواهد، ابزارهای بررسی‌شده و معیار پذیرش در [IRAN_MARKET_RELEASE_READINESS_2026-12-14.md](IRAN_MARKET_RELEASE_READINESS_2026-12-14.md) ثبت شده است.
> - PR #42 روی شاخه جداگانه باز است؛ Shared Validation، Codecov، SonarQubeCloud و CodeQL موفق‌اند، اما CodeRabbit هنوز findingهای inline حل‌نشده/قدیمی دارد؛ در این snapshot جزو main یا مبنای انتشار محسوب نمی‌شود.
> - این مرحله audit و مستندسازی بود؛ هیچ build، tag یا Release ساخته نشده است.
>
> این snapshot بر وضعیت زنده 2026-12-14 اولویت دارد؛ بخش‌های پایین‌تر سند snapshotهای تاریخی هستند.


> **وضعیت فعلی — 2026-12-13، پس از Merge شدن PR #32:**
>
> - مخزن فعال `payamsystem/DaftarKar-Private` و شاخه مرجع `main` است؛ کد مبنای ممیزی برابر `aec21c7e8b8e8ad3c3e1c762f5c6e775e832063d` است؛ commitهای بعدی صرفاً مستنداتی‌اند.
> - PR باز: صفر. چهار شاخه قدیمی با پیشوند `security/` هنوز در GitHub وجود دارند و طبق سیاست D-010 باید پس از بررسی نهایی پاک‌سازی شوند؛ تنها شاخه توسعه دائمی `main` است.
> - Shared Validation پس از Merge، Run #99 / `49140847736`، روی همین SHA با نتیجه `success` پایان یافت: TypeScript، ESLint، Unit/Integration، Module Architecture، Database Access، Native Config و Browser E2E همگی موفق؛ E2E برابر ۱۸/۱۸.
> - PR #31 (Production dependencies) و PR #32 (Dev/Build dependencies) ادغام شده‌اند. KAN-40 و KAN-41 در Jira وضعیت Done دارند؛ ممیزی full و production-only npm پس از remediation صفر vulnerability گزارش کرده است.
> - KAN-16 همچنان In Progress است. AST روی ۱۶۱ فایل و ۳۰ جدول اجرا شد؛ ۳۹ مورد دستی بررسی شدند (۳۷ production bounded و ۲ test-only)، ۸ متد ناشناخته همگی subscriptionهای تست بودند. بازبینی Service/Form دو مرز consistency باز F2-08 و F2-09 را نیز شناسایی کرده است؛ جزئیات در ماتریس ثبت شده‌اند.
> - workflow مشترک اعتبارسنجی و workflow مستقل read-only ممیزی وابستگی‌ها در مخزن موجودند. Run #99 هیچ artifact یا Release پلتفرمی نساخت.
> - در بررسی زنده، GitHub Release وجود نداشت. این ممیزی هیچ Release، tag یا artifact پلتفرمی ایجاد نکرد.
> - Publisher نمایشی در تنظیمات Tauri برابر `Payam System` است؛ دامنه رسمی `https://psqh.ir` است.
> - وضعیت حقوقی/مجوزها همچنان نیازمند تکمیل `THIRD_PARTY_NOTICES.md` و بازبینی منشأ کد است؛ این موضوع مستقل از بسته‌شدن KAN-40/41 است.
>
> این بخش snapshot زنده پس از PR #32 است. بخش‌های بعدی سند شامل snapshotهای تاریخی‌اند و باید با تاریخ و SHA خودشان خوانده شوند.

گزارش اجرای مرحله اول: [EXECUTION_STAGE_01_2026-12-13.md](EXECUTION_STAGE_01_2026-12-13.md). گزارش مرحله دوم در حال اجرا: [EXECUTION_STAGE_02_2026-12-13.md](EXECUTION_STAGE_02_2026-12-13.md).

## آخرین تطبیق شاخه‌ها و وضعیت مخزن — Snapshot تاریخی 2026-12-12

این بخش پس از ادغام PRهای #27 و #28 و بازبینی شاخه‌های باقی‌مانده افزوده شده و بر snapshotهای قدیمی‌تر همین سند اولویت دارد.

- PR #25 و #26 بسته شدند و ادغام نشدند؛ PR #27 و #28 در main ادغام شدند؛ تعداد PRهای باز صفر است.
- در فهرست آن تاریخ شش شاخه دیده شدند؛ شاخه `release/downloads-readme-ios-local-test` در تاریخ بعدی نیز در فهرست زنده باقی ماند و اکنون تعداد کل هفت است.
- تغییرات هویت Payam System و سیاست ZIP وب از PRهای #27 و #28 در main هستند. شاخه‌های قدیمی آن دو PR هنوز صرفاً refهای باقی‌مانده‌اند.
- بخش‌های فنی و قابل استفاده شاخه‌های حریم خصوصی و مستندات پس از تطبیق وارد main شدند: سیاست حریم خصوصی چندسکویی در برنامه، خلاصه اصلاح‌شده About، راهنمای پروژه، سند منشأ کد و اعلان‌های شخص ثالث.
- پیشنهاد AGPL-3.0-or-later از PR #25 وارد main نشده است. سند منشأ کد هیچ انتقال حقوقی یا مالکیت انحصاری کدهای موروثی را ادعا نمی‌کند.
- یادداشت تاریخی: در snapshot قدیمی این فایل ریشه `LICENSE` وجود نداشت؛ در HEAD فعلی فایل ریشه `LICENSE` موجود است و متن AGPL-3.0-or-later دارد. این واقعیت به‌تنهایی وضعیت حقوق کد موروثی یا مجوزهای ثالث را تعیین تکلیف نمی‌کند.
- `THIRD_PARTY_NOTICES.md` اضافه شده، اما صریحاً ناقص است؛ تکمیل SBOM و ممیزی دارایی‌ها هنوز باقی است.
- Releaseهای قبلی بنا به درخواست مالک حذف شده‌اند. هنوز Release جدیدی با ZIP واحد وب منتشر نشده است؛ ادغام PR #28 به‌تنهایی انتشار واقعی ZIP را اثبات نمی‌کند.
- کاربر استقرار وب آزمایشی و بررسی refresh، ماندگاری داده و کار آفلاین را گزارش کرده است؛ SHA دقیق deployment هنوز تطبیق داده نشده است.
- تغییرات جدید کد و مستندات در این بازبینی به main commit شده‌اند. نتیجه CI خودکار commitهای جدید باید جداگانه از تست دستی گزارش شود؛ تست دستی در این مرحله اجرا نشده است.

---

- تاریخ snapshot: 2026-12-12
- مخزن مرجع: payamsystem/DaftarKar-Private
- شاخه مرجع: main
- snapshot وضعیت: 2026-12-12؛ HEAD مستندات پیش از ثبت افزوده ممیزی: `72dad25934084b5a0f3815c6562d9dc95530c653`؛ آخرین تغییر کد ممیزی `e74fd33f3118e1ed90b38ca4f929144d935e76e5` است. Run #290 / `48963309593` برای آن commit در بخش Shared checks، ممیزی دیتابیس، تست‌ها، Web build/ZIP و Windows/Linux/macOS موفق شد؛ iOS Simulator، Android emulator و Release job لغو شدند. آخرین docs-only Run #292 / `48965079452` برای HEAD مستندات موفق است. Linux Release موجود از SHA `ba1ee57bb621fe0a8c9660aab5cc9bceffe7ee09` است.
- وضعیت کلی: توسعه فعال؛ Web، Windows و Linux Release رسمی دارند؛ Android، macOS و iOS هنوز Release عمومی کامل ندارند؛ Sync شبکه‌ای و Backend پیاده‌سازی نشده‌اند.

> این سند وضعیت را در لحظه snapshot ثبت می‌کند. Runهای در حال اجرا ممکن است پس از این commit نتیجه جدیدی تولید کنند؛ نتیجه باید با شناسه Run و SHA دقیق به‌روزرسانی شود.

## 1. خلاصه اجرایی

DaftarKar یک برنامه React/TypeScript/Vite با Dexie/IndexedDB و Tauri 2 است. هدف، شش خروجی Web/PWA، Windows، Linux، macOS، Android و iOS با معماری Local-first و Sync امن بین دستگاه‌هاست.

**قابلیت واقعی فعلی:** داده‌ها به‌صورت محلی نگهداری می‌شوند. کاربر کارکرد Web (refresh مسیرها، ماندگاری یادداشت پس از ورود مجدد و offline/reconnect) را روی دامنه آزمایشی گزارش کرده و در 2026-12-12 نیز نصب واقعی Linux، ایجاد یادداشت، بستن کامل برنامه، اجرای مجدد و باقی‌ماندن یادداشت را تأیید کرده است. توزیع Linux و نوع بسته نصب‌شده در گزارش کاربر مشخص نشده‌اند. SHA دقیق build نصب‌شده روی دامنه یا دستگاه Linux تطبیق داده نشده است. Sync شبکه‌ای، Backend عملیاتی، Push/Pull و conflict resolution وجود ندارند.

## 2. Git، مخزن و شاخه‌ها

| مورد | وضعیت |
|---|---|
| مخزن | payamsystem/DaftarKar-Private |
| Visibility | public؛ تصمیم عمدی مالک |
| شاخه دائمی توسعه | main |
| HEAD در snapshot | de90065dba32002e5a08d9e0db39e7485c29ecb8 |
| شاخه‌های موجود | ۱۹ شاخه در آخرین فهرست زنده: main و ۱۸ شاخه قدیمی |
| شاخه development | هنوز در GitHub موجود است، اما دیگر شاخه توسعه نیست |
| PRهای باز | در بررسی‌های اخیر صفر؛ پیش از تغییر بعدی دوباره بررسی شود |
| upstream قدیمی | ؛ هیچ تغییری به آن ارسال نمی‌شود |

ممیزی محتوایی ۱۸ شاخه قدیمی در BRANCH_AUDIT_2026-12-12.md ثبت شده است. اتصال GitHub فعلی عملیات حذف branch/ref را ارائه نمی‌کند؛ بنابراین شاخه‌ها هنوز حذف فیزیکی نشده‌اند. تا زمان پاک‌سازی، هیچ توسعه‌ای روی آن‌ها انجام نشود.

## 3. CI و وضعیت اجرای Linux

### آخرین اجرای زنده هنگام snapshot

- آخرین commit کد در snapshot: `34971e2c49df69013c5999fcf7b08f61cb0e189d`؛ Run #289 / `48959717938` برای همین SHA با نتیجه success کامل شد.
- در Run #289، typecheck، AST import audit، ممیزی AST دسترسی‌های Dexie، lint، تست‌های واحد، Browser E2E دسکتاپ/موبایل، Web build و ZIP واحد cPanel موفق شدند؛ Windows install/upgrade E2E، Linux AppImage/DEB و Debian smoke test، Android APK/emulator، macOS DMG و iOS Simulator نیز موفق شدند.
- Run #284 / 48957125177 برای commit `7332c47d042c51f1cafad6ba0bca65657149f339` با نتیجه success کامل شد؛ اعتبارسنجی مستندات موفق بود.
- Run #281 / 48956301623 در 2026-12-12 با نتیجه success کامل شد؛ docs-only validation موفق بود.
- Run #280 در 2026-12-12 با نتیجه success کامل شد.
- Classifier و Shared checks موفق شدند.
- Linux desktop (AppImage + Debian) موفق شد؛ بسته‌ها ساخته شدند و Debian smoke test موفق بود.
- Run #289 تمام buildهای پلتفرمی را موفق گذراند؛ Job انتشار در همین Run عمداً Skip شد و Release جدیدی ایجاد نکرد.
- سایر پلتفرم‌ها skip شدند، چون فقط Linux انتخاب شده بود.
- Run #271 همچنان یک اجرای قدیمی و لغوشده پیش از build است؛ Run #280 اجرای نهایی موفق است.

مالک ثبت secret مخزن RELEASE_TOKEN را تأیید کرده است. کارکرد آن در Run #280 با انتشار موفق Linux اثبات شد.

### سابقه نزدیک CI

| Run | نتیجه | شواهد |
|---|---|---|
| #289 / 48959717938 | success | commit `34971e2c49df69013c5999fcf7b08f61cb0e189d`؛ shared checks و buildهای Web، Windows، Linux، Android، macOS و iOS Simulator موفق؛ انتشار Skip |
| #284 / 48957125177 | success | docs-only؛ commit `7332c47d042c51f1cafad6ba0bca65657149f339`؛ classifier و shared validation موفق |
| #280 / 48955138268 | success | workflow_dispatch برای Linux؛ build، Debian smoke test و Release موفق |

## 4. انتشار پلتفرم‌ها

### Web
- `web/v1.0.0` منتشر شده است.
- بسته‌بندی CI اکنون ZIP واحد قابل آپلود روی cPanel را می‌سازد و محتوای آن را بررسی می‌کند.
- Run #287 ساخت ZIP را با موفقیت اعتبارسنجی کرد؛ این نتیجه به‌تنهایی به معنی انتشار نسخه جدید یا آپلود روی دامنه نیست.
- Release فعلی Web طبق بررسی قبلی immutable نبود؛ برای نسخه بعدی باید immutability پیش از انتشار دوباره بررسی شود.

### Windows
- `windows/v1.0.0` منتشر شده است؛ در Run #289 نصب بی‌صدا، packaged-app E2E، upgrade روی نصب قبلی و حفظ داده موفق بود.
- آزمون دستی روی دستگاه مالک و بسته MSIX فروشگاهی هنوز ثبت نشده است.

### Linux
- `linux/v1.0.0` منتشر شده است؛ AppImage و DEB ساخته شدند و Debian smoke test موفق بود.
- کاربر نصب واقعی، ایجاد یادداشت و ماندگاری آن پس از بستن کامل و اجرای مجدد را تأیید کرده است.
- توزیع، نسخه سیستم‌عامل و نوع بسته‌ای که کاربر نصب کرده هنوز ثبت نشده‌اند؛ تست upgrade و compatibility چند توزیع باقی است.

### Android
- APK و emulator CI در Run #289 موفق؛ نسخه 1.1.2، شناسه `ir.daftar.mobile`، `minSdk=24` و `targetSdk=37`.
- workflow در صورت نبودن signing secrets می‌تواند APK را با Debug Key بسازد؛ نتیجه success به‌تنهایی اثبات امضای production نیست.
- Release عمومی فقط پس از اثبات signing production مجاز است.

### macOS
- Universal DMG در CI ساخته شده؛ unsigned و بدون notarization است.
- برای نصب قابل اعتماد روی دستگاه‌های دیگر، signing و notarization واقعی لازم است.

### iOS
- build/install/launch روی Simulator موفق است.
- Simulator build، IPA واقعی یا انتشار TestFlight/App Store نیست؛ signing دستگاه واقعی باقی است.

## 5. ممیزی ماژولار

- AST import graph در CI موفق است و unresolved local import یا runtime cycle ثبت نشده است.
- ابزار AST دسترسی Dexie در Run #290 با موفقیت اجرا شد: ۱۶۱ فایل TS/TSX، ۳۰ جدول شناسایی‌شده، صفر متد ناشناخته و صفر خطای parse.
- ابزار ۳۳ مورد dynamic/indexed access را برای بازبینی گزارش کرد؛ بررسی سورس نشان داد بسیاری از آن‌ها به مجموعه‌های محدود `DATA_TABLES`، `SYNCED`، `TrashTable` و نگاشت `REFERENCES` وابسته‌اند. ابزار هنوز این bounded accessها را به‌طور خودکار از dynamic نامحدود جدا نمی‌کند.
- در Run #290، Shared checks، lint، تست‌های واحد، Browser E2E، Web build/ZIP و Windows/Linux/macOS build موفق شدند؛ iOS Simulator، Android emulator و Release job لغو شدند. این Run را نباید سبز کامل همه پلتفرم‌ها دانست.
- این اسکن، مالکیت داده یا read/write consumerها را به‌تنهایی اثبات نمی‌کند.
- write مستقیم وضعیت اعلان‌ها از `Overlays.tsx` به `services/notificationState.ts` منتقل شده و Run #287 موفق است.
- `notification_state` مصرف فعال دارد؛ read از Store و write از Service است. تناقض Device Local در Sync در برابر قابل‌انتقال بودن در Backup هنوز تصمیم‌گیری نشده است.
- مسیر reset در `Settings.tsx`، `wipeAllData()` و سپس `ensureDefaults(getDb())` را در دو مرز commit اجرا می‌کند؛ failure/recovery این مسیر باید در ممیزی و تست جداگانه پوشش داده شود.
- مرز Backup compatibility version با Dexie schema version تعیین تکلیف نشده است.
- Essential/Optional، شناسه‌های ماژول و قرارداد Registry تصویب نهایی نشده‌اند.

## 6. وضعیت Sync

### پیاده‌سازی‌شده
- Dexie sync schema version 2.
- executeLocalCommand برای اجرای mutation و درج Outbox در یک transaction.
- تست helper برای success، rollback، duplicate operation و validation.

### پیاده‌سازی‌نشده
- اتصال Serviceهای تجاری به executeLocalCommand.
- device identity و workspace context واقعی.
- transport شبکه‌ای، Push/Pull API و Backend cPanel.
- remote apply، cursor advancement، retry scheduler و conflict resolver.
- Sync عملیاتی بین دستگاه‌ها و Sync داده مالی.

**وضعیت محصول: Local-first و قابل استفاده آفلاین؛ نه synchronized چنددستگاهی.**

## 7. گام بعدی قطعی

1. تکمیل AST inventory تمام Dexie read/writeها، direct accessها، dynamic table access و transaction scopeها.
2. اتصال ۳۰ جدول به selectorها، route/page/componentها و domain read modelهای واقعی.
3. تعیین تکلیف reset/backup failure recovery و سیاست Backup portability برای notification_state.
4. تصویب Essential/Optional، مالکیت داده و module IDs؛ سپس طراحی قرارداد Module Registry.
5. پس از تثبیت قراردادها، اجرای Notes Sync pilot و سپس Backend/API سازگار با cPanel.


## 8. ممیزی فنی آمادگی فروشگاه‌ها — Snapshot 2026-12-12

مبنای بررسی کد: HEAD `34971e2c49df69013c5999fcf7b08f61cb0e189d` و Run [48959717938](https://github.com/payamsystem/DaftarKar-Private/actions/runs/48959717938). تمام buildهای پلتفرمی موفق شدند؛ Job انتشار Skip شد، بنابراین Release جدیدی از این Run نتیجه نمی‌شود.

### یافته‌های فنی
- [x] Package/versionهای پایه از سورس خوانده شدند: Tauri desktop `ir.daftar.desktop` نسخه `1.0.0`؛ Android `ir.daftar.mobile` نسخه `1.1.2`؛ package.json نسخه `1.0.0`.
- [x] Tauri CSP پایه تعریف شده و capability دسکتاپ فقط `core:default` را اعطا می‌کند.
- [x] Android capability جداگانه دارد و مجوزهای اعلان را محدود می‌کند.
- [ ] `src/pages/about/Privacy.tsx` مقدار `POLICY_UPDATED='2026-10-16'` دارد و متن را صریحاً بر مبنای Android معرفی می‌کند؛ برای Web/Desktop و Store declarations کافی نیست.
- [ ] ممیزی نهایی تمام مجوزهای npm/Cargo و دارایی‌ها، SBOM و THIRD_PARTY_NOTICES در این بررسی تأیید نشد.
- [ ] SHA دقیق build نصب‌شده روی دامنه آزمایشی یا دستگاه Linux با Release تطبیق داده نشده است.
- [x] Sync شبکه‌ای چنددستگاهی وجود ندارد؛ انتقال بین نصب‌ها فعلاً Backup/Restore است.

### وضعیت مقصدها
| مقصد | شواهد موجود | مانع/کار باز |
|---|---|---|
| Web/cPanel | Web build و ZIP واحد cPanel در Run #289 موفق؛ آزمون پایه دامنه قبلاً توسط کاربر انجام شده | تطبیق SHA استقرار، privacy URL، صفحات پشتیبانی و immutability انتشار بعدی |
| Windows | windows/v1.0.0؛ Run #289 نصب/ارتقا E2E با حفظ داده موفق | آزمون دستی مالک؛ MSIX فروشگاهی موجود نیست |
| Linux | linux/v1.0.0؛ AppImage/DEB و Debian smoke test موفق؛ نصب و persistence واقعی کاربر تأیید | ثبت دقیق distro/package، upgrade/rollback؛ Flathub و Snap آماده نیستند |
| کافه‌بازار | APK و Emulator CI موفق | production signing، ناشر و submission |
| مایکت | APK و Emulator CI موفق | production signing، حساب ناشر و submission |
| Google Play | targetSdk=37، package مشخص، APK و Emulator CI موفق | AAB، Play App Signing، verification، Data Safety، Financial Features declaration و در صورت شمول closed test |
| Microsoft Store | Windows installer و E2E موفق | MSIX، Package identity و Partner Center |
| Flathub | AppImage/DEB | Flatpak manifest، AppStream، desktop metadata، source/offline build، human review و AI policy |
| Snap Store | AppImage/DEB | snapcraft.yaml، confinement review، حساب Snapcraft و submission |
| macOS direct | Universal DMG در Run #289 ساخته شد | Developer ID، Hardened Runtime، notarization و Gatekeeper verification |
| Mac App Store | DMG build موجود | App Sandbox، entitlements و package فروشگاهی |
| iOS App Store | Simulator build/install/launch موفق | IPA واقعی، Apple Team، signing/provisioning، device test و TestFlight |

### چک‌لیست مشترک اجرایی
- [ ] سیاست حریم خصوصی عمومی HTTPS و پشتیبانی/تماس توسعه‌دهنده منتشر و متن درون‌برنامه‌ای با رفتار هر پلتفرم همسان شود.
- [ ] screenshots، icon، توضیحات، رده‌بندی سنی، دسته‌بندی و metadata فارسی/انگلیسی آماده شوند.
- [ ] SBOM و فهرست مجوزهای مستقیم/غیرمستقیم npm و Cargo تکمیل؛ فونت‌ها و دارایی‌ها در notices ثبت شوند.
- [ ] مالکیت/اجازه کد اولیه و حفظ MIT Copyright/License و مجوزهای ثالث بررسی شود.
- [ ] ادعاهای مالی دقیق باشند؛ ابزار ثبت سوابق است، نه ارائه‌دهنده خدمات بانکی/انتقال پول/وام/سرمایه‌گذاری.
- [ ] هیچ listing وعده Sync خودکار ندهد.
- [ ] برای هر artifact، source SHA، version، signing identity، SHA-256 و نتیجه نصب/ارتقا ثبت شود.

### چک‌لیست مقصدها

#### کافه‌بازار
- [ ] تکمیل حساب توسعه‌دهنده و اطلاعات ناشر؛ کنترل هزینه/شرایط جاری در پنل رسمی.
- [ ] APK production-signed و تطبیق fingerprint گواهی با کلید ثابت پروژه.
- [ ] کنترل package/version/permissions، نصب روی نسخه قبلی و حفظ داده.
- [ ] آیکون، screenshots، توضیح فارسی، دسته‌بندی، privacy URL و پشتیبانی.
- [ ] بررسی شرایط جاری IAP پیش از فروش دیجیتال.
- وضعیت: APK/Emulator موفق؛ امضای production و پذیرش فروشگاه اثبات نشده.

#### مایکت
- [ ] ثبت‌نام ناشر، تکمیل اطلاعات هویتی/آدرس و تأیید تلفن.
- [ ] تأیید package ID و بارگذاری APK production-signed.
- [ ] بررسی مجوزهای حداقلی، privacy URL و مالکیت فکری؛ مدرک اجازه در صورت درخواست آماده باشد.
- [ ] فروش اشتراک/قابلیت دیجیتال از IAP مایکت انجام شود.
- وضعیت: APK/Emulator موفق؛ حساب ناشر و امضای production اثبات نشده.

#### Google Play
- [ ] ساخت AAB با upload key و فعال‌سازی Play App Signing؛ APK جای AAB نیست.
- [ ] تأیید package/developer identity و Target API جاری؛ سورس فعلی targetSdk=37 است.
- [ ] Privacy Policy، Data Safety، App Content، content rating و Financial Features declaration.
- [ ] برای حساب شخصی مشمول: Closed Test با حداقل ۱۲ تستر برای ۱۴ روز متوالی و سپس درخواست Production Access.
- [ ] رعایت Play Billing برای فروش دیجیتال.
- وضعیت: AAB، signing production، فرم‌های کنسول و در صورت شمول closed test تأیید نشده‌اند.

#### Microsoft Store
- [ ] مسیر پیشنهادی MSIX است؛ Tauri فعلی فقط NSIS تولید می‌کند.
- [ ] افزودن MSIX به‌صورت target مستقل؛ NSIS موجود حفظ شود.
- [ ] تست نصب، upgrade، uninstall/data retention، Package identity و Partner Center.
- [ ] تکمیل listing، screenshots، age rating و privacy/support links.
- وضعیت: installer موجود و E2E موفق؛ MSIX و submission موجود نیست.

#### Flathub
- [ ] تعیین maintainer انسانی و بازبینی سیاست جاری Flathub.
- [ ] Flatpak manifest، AppStream metainfo، desktop file، icon و metadata.
- [ ] build از سورس، بدون network و بدون باینری prebuilt؛ بررسی XDG Portals و permissions.
- [ ] تکمیل ترجمه و metadata انگلیسی.
- [ ] افشای میزان استفاده از AI طبق سیاست Flathub؛ manifest نباید AI-generated/AI-assisted باشد و submission/review باید انسانی باشد.
- وضعیت: Flatpak manifest و submission اثبات نشده‌اند.

#### Snap Store
- [ ] snapcraft.yaml، نام بسته و confinement حداقلی.
- [ ] نصب/اجرا/upgrade روی Ubuntu؛ classic confinement بدون تأیید قبلی نباشد.
- [ ] حساب Snapcraft و listing/channel.
- وضعیت: Snap package و submission اثبات نشده‌اند.

#### iOS App Store
- [ ] Apple Developer Program، Team، Bundle ID، certificates و provisioning profile.
- [ ] archive/export واقعی IPA؛ Simulator artifact قابل ارسال نیست.
- [ ] نصب روی iPhone واقعی و سپس TestFlight.
- [ ] App Store Connect، screenshots، age rating، Privacy Nutrition Labels، privacy policy و export compliance.
- [ ] Review Notes مرز bookkeeping با خدمات مالی تحت مجوز را روشن کند؛ ریسک Guideline 3.2.1(viii) ارزیابی شود.
- وضعیت: Simulator موفق؛ IPA/TestFlight موجود نیست.

#### macOS
- [ ] توزیع مستقیم: Developer ID، Hardened Runtime، entitlements، notarization و stapling؛ Gatekeeper روی Mac واقعی.
- [ ] Mac App Store: مسیر مستقل App Sandbox، entitlements، signing و App Store Connect؛ DMG جایگزین package فروشگاه نیست.
- [ ] listing، screenshots، privacy/support و Review Notes.
- وضعیت: DMG unsigned/notarized؛ مسیر sandboxed فروشگاه موجود نیست.

### ترتیب اجرا
1. Privacy policy، SBOM/license inventory، مالکیت فکری و محتوای فروشگاه‌ها.
2. اثبات production signing اندروید؛ سپس کافه‌بازار و مایکت.
3. AAB/Play App Signing و Google Play Console.
4. MSIX برای Microsoft Store.
5. Flathub با بازبینی انسانی سیاست AI، سپس Snap.
6. macOS signing/notarization یا Mac App Store؛ سپس iOS IPA/TestFlight/App Store.

**محدوده:** این مرحله فقط مستندات را تغییر می‌دهد؛ کد، تنظیمات پلتفرم، نسخه‌ها، tagها و artifactهای منتشرشده بازسازی یا دست‌کاری نشده‌اند.


## 9. افزوده ممیزی حریم خصوصی و دامنه توسعه‌دهنده — Snapshot تاریخی 2026-12-12 (با Snapshot جدیدتر بالا تطبیق داده شود)

- HEAD مبنای ممیزی پیش از ثبت افزوده‌ها: 72dad25934084b5a0f3815c6562d9dc95530c653.
- Run #293 / 48965976285 برای HEAD فعلی با نتیجه success پایان یافت؛ Shared checks و Web E2E/build موفق بودند. Android APK، Windows، Linux، macOS، iOS Simulator و Release در این اجرای docs-only همگی Skip شدند؛ بنابراین این Run تأیید تازه‌ای برای build پلتفرم‌ها نیست.
- Backup کامل JSON از تمام جدول‌های DATA_TABLES تهیه می‌شود؛ داده‌های مالی، مشتری و پروژه را شامل می‌شود و رمزگذاری نشده است. CSV نیز plaintext است.
- Web/PWA برای دریافت و به‌روزرسانی فایل‌های برنامه به میزبان درخواست می‌فرستد و Workbox فایل‌های ثابت را cache می‌کند. ارسال داده‌های تجاری به Backend در سورس بررسی‌شده دیده نشد، اما امکان ثبت technical request logs توسط میزبان باید در Privacy توضیح داده شود.
- Windows از native save dialog، Android/iOS از system document picker و Web از browser download برای خروجی استفاده می‌کنند؛ مقصدهای ابری انتخاب‌شده توسط کاربر سرویس ثالث محسوب می‌شوند.
- Desktop CSP به self/IPC محدود است و capability پیش‌فرض فقط core:default است. Android release INTERNET permission ندارد؛ debug live reload ممکن است مجوز را اضافه کند. Android system cloud backup/device transfer خاموش است.
- اعلان Android محلی و opt-in است؛ Web/Desktop از Notification API مرورگر استفاده می‌کنند و زمان‌بندی پس‌زمینه در آن‌ها پیاده نشده است. Logger محلی در حافظه/console می‌نویسد و remote crash reporting در سورس بررسی‌شده دیده نشد.
- iOS هنوز Simulator-only است؛ permission/entitlement و رفتار واقعی روی دستگاه تأیید نشده است.
- این یافته در زمان Snapshot 2026-12-12 ثبت شده بود و با کد فعلی main منطبق نیست: `Privacy.tsx` اکنون `POLICY_UPDATED='2026-12-12'` دارد و تفاوت Browser/PWA، Tauri desktop/mobile و وضعیت اعتبارسنجی iOS را توضیح می‌دهد؛ `About.tsx` نیز local storage و درخواست‌های میزبان Web را تفکیک می‌کند.
- [x] هویت نمایشی توسعه‌دهنده در About و Privacy به Payam System تغییر کرد؛ ارجاع به هویت قبلی و پیوند وب‌سایت خارجی از رابط برنامه و آزمون‌های وابسته حذف شد. نشانی تماس عمومی تا زمان انتشار رسمی نمایش داده نمی‌شود.
- URL عمومی Privacy Policy هنوز منتشر و قابل دسترس بودن آن تأیید نشده است. مالکیت دامنه به‌تنهایی اثبات وجود صفحه Privacy نیست.

### اولویت بعدی
1. انتشار صفحه عمومی Privacy Policy روی دامنه تأییدشده و ثبت URL نهایی؛ هویت Payam System در سورس و تست‌های وابسته اصلاح شده است.
2. بازنویسی یکپارچه About/Privacy با تفکیک پلتفرم‌ها و disclosure مربوط به میزبان Web.
3. انتشار و بررسی عمومی Privacy Policy روی psqh.ir.
4. تکمیل SBOM/license inventory و نگاشت دقیق هر Store form.
5. سپس شروع مرحله تست با عبارت تأییدشده مالک؛ در این مرحله هنوز هیچ build یا Release جدیدی لازم نیست.


## 10. ممیزی هویت، دامنه و شاخه‌ها — 2026-12-13

گزارش تفصیلی در [IDENTITY_DOMAIN_AUDIT_2026-12-13.md](IDENTITY_DOMAIN_AUDIT_2026-12-13.md) قرار دارد. هیچ فایل اجرایی، تنظیم پلتفرم، نسخه، Tag، Release یا شاخه‌ای در این تغییر حذف یا بازنویسی نشده است.


## اصلاحیه وضعیت زنده — 2026-12-13 (مرجع معتبر پس از پاک‌سازی)

گزارش مستقیم وضعیت GitHub و درخت کامل مخزن در [گزارش شروع اجرای مرحله‌ای](EXECUTION_BASELINE_2026-12-13.md) ثبت شده است. این snapshot بر هر ادعای تاریخی پایین‌تر درباره شاخه‌ها، Actions، Releaseها و Tagها اولویت دارد:

- HEAD زمان بررسی: `9890403137106dbc3a513604df7592eae4389a22`؛ تنها شاخه عادی `main` است.
- تعداد PR باز، Release، Tag و Workflow Run برابر صفر است؛ پوشه `.github` و Workflowها در main وجود ندارند.
- درخت کامل مخزن 414 مورد دارد؛ سورس برنامه، تست‌ها، راهنماها و اسکریپت‌های ممیزی باقی هستند.
- وضعیت جاری: `LICENSE` ریشه موجود است؛ `THIRD_PARTY_NOTICES.md` موجود اما گزارش ممیزی ناقص است و هنوز اعلان حقوقی آماده ارائه به کاربر نهایی محسوب نمی‌شود.
- publisher دسکتاپ در `daftar/src-tauri/tauri.conf.json` هنوز `Daftar` است و باید با Payam System همسان شود.
- اجرای build/test در این snapshot انجام نشده؛ وجود تست‌ها یا نتایج CI قدیمی به‌معنی CI فعال امروز نیست.

بخش‌های پایین‌تر این فایل که به Runها، Releaseها یا شاخه‌های پیش از پاک‌سازی اشاره دارند، snapshot تاریخی‌اند و وضعیت زنده محسوب نمی‌شوند.


## وضعیت مرحله دوم — 2026-12-13

- Jira `KAN-16` به وضعیت In Progress منتقل شد.
- گزارش Run #27 بازیابی شد؛ ۳۳ ردیف AST به‌صورت اولیه به bounded/generic/test-only دسته‌بندی شدند. دو ردیف test-only است و مورد unbounded مبتنی بر ورودی کاربر در بازبینی اولیه پیدا نشد.
- تست‌های موجود backup/restore/rollback/purge مرور شدند؛ شکاف‌های fault-injection برای reset/bootstrap، post-commit history و partial completion در emptyTrash ثبت شدند.
- ناسازگاری مستندات `app_settings` و `notification_state` ثبت شد؛ هیچ تغییر runtime انجام نشده است.
- معیار خروج مرحله دوم هنوز کامل نشده: consumer inventory همه ۳۰ جدول و transaction/recovery map باید تکمیل شود. Release ساخته نشده است.


## مرحله دوم — inventory مصرف‌کننده‌های UI

- فهرست مصرف‌کننده‌های صفحه‌ای برای ۳۰ جدول ایجاد شد: `daftar/docs/MODULE_UI_CONSUMER_INVENTORY.md`.
- ۲۴ جدول اصلی از ۶ جدول داخلی تفکیک شدند؛ مسیرهای Store، Hook، Domain، Overlay و Forms نیز ثبت شدند.
- این inventory هنوز جایگزین AST کامل تمام callsiteهای ۱۶۱ فایل نیست؛ اجرای مجدد ابزار روی HEAD جاری و تطبیق نهایی همچنان باز است.
- CI docs-only Run #62 موفق است؛ تست کد/Build اجرا نشد.


## اصلاحیه وضعیت زنده — نتیجه Reset و CI در 2026-12-13

- اصلاح اتمیک Reset روی main ثبت شد؛ snapshot قبل از عملیات destructive گرفته می‌شود و پاک‌سازی داده‌ها همراه بازسازی defaults در یک transaction اجرا می‌شود.
- تست موفق Reset و تست rollback در صورت شکست ساخت defaults به `audit.test.ts` اضافه شدند.
- خطاهای TypeScript اولیه در Run #67 اصلاح شدند؛ importهای بلااستفاده Settings حذف و Hook تست با `unsubscribe` صحیح پاک‌سازی شد.
- Run #69 با نتیجه success روی SHA `6c32903be2c4f4dc4f09ac1155aaf7ae3ed9d863` تأیید شد. TypeScript، ESLint، unit/integration، معماری ماژول، دسترسی دیتابیس، native config و Browser E2E همگی موفق‌اند.
- این تأیید مربوط به CI مشترک است و به‌معنی build/release تازه برای Windows/Android/iOS/macOS/Linux نیست.
- هیچ Release یا artifact جدیدی ایجاد نشد.
- مرحله دوم همچنان باز است: AST کامل، transaction/recovery map سایر عملیات Backup/Trash، و قرارداد device/workspace هنوز باید تکمیل شوند.

## اصلاحیه وضعیت زنده — ممیزی Restore و Empty Trash (2026-12-13)

- دو شکاف اتمیک بودن در importBackup و emptyTrash شناسایی و اصلاح کد آن‌ها روی main ثبت شد.
- Restore اکنون جایگزینی/ادغام داده‌ها، بازسازی defaults و ثبت backup_history را در یک transaction انجام می‌دهد؛ snapshot حفاظتی پیش از Restore مستقل باقی می‌ماند.
- خالی‌کردن سطل بازیافت اکنون یک batch اتمیک است؛ خطای هر purge داخلی باید کل عملیات و تغییرات FK قبلی را rollback کند.
- دو fault-injection test به audit.test.ts افزوده شد؛ تست‌ها هنوز در انتظار نتیجه CI هستند.
- Run #75 / 49120544930 روی SHA dd1a35c705514ff18fc9902228d3aa15da4f0446 در آخرین بررسی pending بود؛ تا دریافت نتیجه نباید این تغییرات را تأییدشده دانست.
- مستندات فنی Dexie 4.4.6 از طریق Context7 بررسی شد؛ nested transaction باید از نظر mode و مجموعه storeها با parent سازگار باشد و خطای فرزند parent را abort می‌کند.
- Release/artifact جدیدی ساخته نشد؛ این مرحله تغییر داخلی داده و recovery است.
- ادامه کار: نتیجه CI، سپس audit مربوط به exportBackupJson/snapshot retention/history، بعد AST کامل و تصمیم‌های Backup برای notification_state و app_settings.
## اصلاحیه وضعیت زنده — Backup history، Snapshot retention و CI Run #83 (2026-12-13)

- `exportBackupJson` اکنون فقط payload/metadata را تولید می‌کند؛ ثبت `backup_history` پس از آن انجام می‌شود که لایه ذخیره‌سازی موفقیت آغاز save/download را برگرداند. در مرورگر، این تأیید به معنی تکمیل قطعی دانلود نیست.
- افزودن Snapshot و prune نسخه‌های قدیمی اکنون در یک transaction انجام می‌شود و سقف سه Snapshot حفظ می‌شود.
- سه تست برای ترتیب ثبت export history، سقف Snapshot و rollback در شکست prune اضافه شدند.
- Run #83 با شناسه `49121683317` روی SHA `1a12a47f8278870d367bbb2bb3a5b9ffc7e62821` کاملاً سبز است؛ TypeScript، ESLint، unit/integration، module/database audits، native config و Browser E2E موفق‌اند.
- Run #75 در TypeScript به‌علت import بلااستفاده شکست خورد؛ Run #79 پس از اصلاح سبز شد. Run #82 یک type signature جاافتاده را یافت که پیش از Run #83 اصلاح شد.
- گزارش اولیه نصب وابستگی‌ها ۲۱ آسیب‌پذیری (۱ critical، ۵ high، ۱۴ moderate، ۱ low) نشان داده؛ هنوز با `npm audit --json` و advisoryهای جزئی تأیید نشده است. هیچ ارتقای dependency یا audit fix انجام نشده است.
- Context7 برای Dexie nested transactions و npm audit/fixability استفاده شد.
- این تغییرات Release ندارند؛ هیچ artifact پلتفرمی تولید نشد.
- گام بعدی: گزارش مستقل و غیرتغییردهنده npm audit، تحلیل هر advisory، سپس AST کامل write/read callsiteها و قرارداد device/workspace.
## ممیزی امنیت وابستگی‌ها — آماده‌سازی (2026-12-13)

- Workflow مستقل `.github/workflows/dependency-audit.yml` اضافه شد؛ اجرای دستی و زمان‌بندی ماهانه دارد.
- خروجی full و production-only را جداگانه گزارش می‌کند؛ `npm audit --fix`، نصب dependency، اجرای install scripts، تغییر lockfile و artifact upload در آن وجود ندارد.
- اجرای دستی اول هنوز لازم است؛ نتیجه ۲۱ آسیب‌پذیری اولیه تا دریافت گزارش advisoryها قطعی تلقی نمی‌شود.
- Run #88 / `49122341603` برای Shared Validation تغییر workflow در زمان ثبت pending است.
## وضعیت امنیت وابستگی‌ها — نتیجه npm audit (2026-12-13)

- اجرای دستی Dependency Security Audit موفق شد: run `49122620321` روی SHA `4f8d50d7349e5f5ed6083aaa1703235acec1658e`.
- Full tree: 21 package vulnerability entries (1 critical, 5 high, 14 moderate, 1 low). Production-only: دو مورد High، `react-router@7.18.4` و `zod@3.25.76`؛ 19 مورد دیگر در dependencyهای غیر-production گزارش شده‌اند.
- React Router دو advisory با نسخه اصلاحی `7.18.5+` دارد؛ برنامه در حال حاضر Vite SPA با `createBrowserRouter` است و React Router Framework SSR ندارد، پس مسیرهای exploit مربوط به SSR/framework ظاهراً فعال نیستند. ارتقای patch همچنان توصیه می‌شود.
- Zod advisory در نسخه‌های زیر `4.6.6` است و نسخه 3 اصلاح‌شده‌ای منتشر نشده. تنها مصرف پروژه `backupSchema.ts` است و تمام آرایه‌های آن سقف `.max()` دارند. Zod 4 مسیر سازگاری API v3 (`zod/v3`) و backport fix را فراهم می‌کند؛ مهاجرت باید با تست schema انجام شود.
- Jira Task `KAN-40` برای remediation ساخته شد. هنوز هیچ dependency/lockfile تغییر نکرده است.
- Dev-only موارد شامل `cross-spawn` critical، `vite` و `undici` high و چند ابزار build/test moderate/low هستند؛ به‌صورت مرحله‌ای بررسی می‌شوند، نه با `npm audit fix --force`.
- گام بعدی: تغییر dependencyها روی مسیر کنترل‌شده، بازتولید package-lock با npm و اجرای تمام تست‌ها + audit مجدد.

## وضعیت زنده — PR #33 و ممیزی تراکنش‌ها (2026-12-13)

- PR #33 با عنوان fix(data): make entity reminders and obligation payments atomic با Squash Merge ادغام شد؛ commit روی main: 92e1c8979a4dd1f5ceada42bfb1003aa2fd66691.
- F2-08 رفع شد: ذخیره Reminder برای تعهد، طرح اقساط، پروژه و تسک به aggregate service منتقل شد؛ فرم‌ها دیگر دو مرحله مستقل و مستعد partial-save ندارند.
- F2-09 رفع شد: خواندن metadata تعهد در recordObligationPayment اکنون داخل transaction ثبت پرداخت انجام می‌شود.
- MA-01 تا MA-03 بر اساس مسیرهای بازبینی‌شده به‌روزرسانی شدند؛ جزئیات و محدودیت دامنه در MODULE_READ_WRITE_MATRIX.md و MODULE_PHASE1_DETAILED_AUDIT.md آمده است.
- Post-merge Shared Validation Run #49146630128 سبز است: TypeScript، ESLint، unit/integration، module architecture، database access، native config و Browser E2E.
- Jira KAN-16 به‌روزرسانی شده و همچنان In Progress است؛ ممیزی کامل ownership و semantics تمام ۳۰ جدول هنوز باز است.
- این تغییر runtime بود، اما هیچ Release، tag یا artifact پلتفرمی ساخته نشد.


## ممیزی Backup — جلوگیری از Replace با فایل ناقص (2026-12-13)

- F2-10 شناسایی شد: validator جدول‌های غایب را خالی فرض می‌کرد، در حالی که Replace همه DATA_TABLES را clear می‌کند؛ این ترکیب خطر حذف داده داشت.
- اصلاح fail-closed در شاخه fix/reject-incomplete-backups انجام شده: فایل بدون هر جدول جاری validation failure می‌گیرد؛ [] صریح همچنان برای جدول واقعاً خالی پذیرفته می‌شود.
- تست regression حفظ accounts و عدم ایجاد safety snapshot برای فایل ردشده را بررسی می‌کند.
- وضعیت تا قبل از CI/merge: در حال اعتبارسنجی؛ main هنوز شامل این اصلاح نیست.


## وضعیت زنده — PR #34 و F2-10 (2026-12-13)

- PR #34 با عنوان `fix(backup): reject incomplete backup files` با Squash Merge ادغام شد؛ commit روی main: `d5f799153f8200b96d0674d79c9333e4ef8ebfa8`.
- F2-10 رفع شد: Backup فاقد هر جدول جاری از `DATA_TABLES` پیش از snapshot/restore رد می‌شود؛ آرایه خالی صریح معتبر است. تست regression حفظ accounts و عدم ایجاد snapshot را بررسی می‌کند.
- Shared Validation پیش از merge سبز بود؛ post-merge workflow در حال بررسی است.
- KAN-16 همچنان In Progress است؛ ممیزی ownership و semantics تمام ۳۰ جدول و سازگاری Backup format v1 با migrationها هنوز باز است.
- هیچ Release، tag یا artifact پلتفرمی ساخته نشد.


## وضعیت زنده — ممیزی سازگاری Backup (2026-12-14)

- مبنای ممیزی: main در commit `d40ce424564cb253fe4528e7ee347d44f4635a93`.
- گزارش `BACKUP_COMPATIBILITY_AUDIT_2026-12-14.md` اضافه شد.
- نسخه envelope فایل `BACKUP_FORMAT=1`، نسخه schema داده Backup که فعلاً با نام مبهم `DB_SCHEMA_VERSION=1` منتشر می‌شود، و Dexie versionهای 1/2 سه مفهوم جدا هستند.
- validator فعلی فایل format/schema آینده را رد می‌کند؛ schemaVersion غایب را با Warning می‌پذیرد؛ هر جدول غایب از DATA_TABLES را رد می‌کند؛ فیلدهای ناشناخته ردیف با Zod strip می‌شوند.
- هیچ fixture معتبر تاریخی از Backup قدیمی در تاریخچه قابل‌مشاهده مخزن یافت نشد؛ بنابراین migration برای جدول/فیلدهای حدسی نوشته نشد و fail-closed رفتار F2-10 حفظ می‌شود.
- گام بعدی کنترل‌شده: rename ثابت به `BACKUP_SCHEMA_VERSION` با مقدار 1، تست قرارداد نسخه و migration، و اجرای Shared Validation. migration واقعی قدیمی فقط با fixture معتبر.
- Post-merge Shared Validation مربوط به PR #34 با Run #49150717701 روی commit `d5f799153f8200b96d0674d79c9333e4ef8ebfa8` موفق است؛ docs-only commitهای بعدی نیز Run #49150825702 را با موفقیت در مرحله classify گذرانده‌اند و shared code validation طبق سیاست docs-only skip شده است.
- این تغییرات فقط مستندات هستند؛ runtime، Release، tag و artifact پلتفرمی تغییر نکرده‌اند.


## پیاده‌سازی قرارداد نسخه Backup — شاخه PR #35 (2026-12-14)

- ثابت مبهم `DB_SCHEMA_VERSION` از `db/db.ts` حذف و `BACKUP_SCHEMA_VERSION=1` در سرویس Backup تعریف شد؛ Dexie migration versionهای 1 و 2 بدون تغییر باقی ماندند.
- تست‌ها اکنون تصریح می‌کنند نسخه Backup برابر 1 است، نسخه Dexie برابر 2 است، و internal Sync stores در Backup کسب‌وکار قرار نمی‌گیرند.
- تست legacy بدون `schemaVersion` رفتار فعلی را مستند می‌کند: فقط با حضور همه جدول‌های جاری و ردیف‌های معتبر پذیرفته می‌شود و Warning دارد؛ حذف `notification_state` همچنان رد می‌شود.
- تغییرات روی شاخه `docs/backup-compatibility-audit-2026-12-14` و PR #35 انجام شده‌اند؛ هنوز CI کامل نشده و هیچ نتیجه تستی برای این تغییرات اعلام نمی‌شود.
- migration حدسی برای Backup قدیمی اضافه نشده است؛ fixture واقعی لازم است.
- هیچ Release، tag یا platform build درخواست یا تولید نشده است.


## بازتطبیق تکمیلی ممیزی KAN-16 — 2026-12-14

- بازخوانی مستقیم `db.ts` و `store/data.ts` شمارش را تأیید کرد: ۳۰ جدول در Dexie؛ ۲۴ جدول در `DATA_TABLES`؛ دو جدول محلی `backup_history` و `snapshots`؛ چهار جدول داخلی Sync. `backup_history` عضو mirror فروشگاهی است، اما `snapshots` و چهار جدول Sync نیستند.
- جست‌وجوی سراسری `executeLocalCommand` در سورس main فقط تعریف helper و تست‌های آن را نشان می‌دهد؛ هیچ Service تجاری آن را فراخوانی نمی‌کند. Outbox dispatcher، transport، pull/apply و جریان اجرایی حل تعارض نیز در مسیرهای محصولی بررسی‌شده مشاهده نشد. Sync بین دستگاه‌ها همچنان قابلیت عملیاتی نیست.
- بازبینی مجدد `wipeAllData` نشان داد پاک‌سازی ۲۴ جدول و بازسازی defaults از طریق `ensureDefaultsInTransaction` در **یک transaction واحد** انجام می‌شود. snapshot قبل از آن عمداً در transaction جداگانه ثبت می‌شود تا امکان بازیابی باقی بماند.
- تست‌های موجود در `services/__tests__/audit.test.ts` هم موفقیت reset، حفظ snapshot پیش از reset و بازگشت مقدار نام مشتری seedشده، تعداد حساب‌ها و دسته‌بندی‌ها، وجود defaultAccountId در تنظیمات app و باقی‌ماندن یک snapshot را در صورت شکست ایجاد defaults بررسی می‌کند؛ این assertionها به‌تنهایی rollback تمام ۲۴ جدول را اثبات نمی‌کنند. بنابراین یادداشت‌های قدیمی درباره اجرای `ensureDefaults(getDb())` پس از `wipeAllData()` و دو commit برای reset، با سورس فعلی منطبق نیستند و باید به‌عنوان یافته تاریخی/منسوخ خوانده شوند.
- این مرحله فقط بازبینی سورس و تست‌های موجود بود؛ تست جدید یا تغییر runtime انجام نشد. هنوز تمام ۳۰ جدول و همه call graphهای فرم/صفحه به‌صورت نهایی تأیید نشده‌اند.


## Android Gradle dependency audit — 2026-12-18

- **Execution:** successful. GitHub Actions run [50158650487](https://github.com/payamsystem/DaftarKar-Private/actions/runs/50158650487), branch `main`, commit `21b7e2c38524254b132ca6f521c26af8551b6b89`.
- **Scope:** Android Gradle dependency resolution and inventory only; no APK/AAB build, signing, release, or store upload.
- **Outputs:** runtime/test dependency reports, two Gradle lockfiles, generated integration-file diff, and CycloneDX 1.7 SBOM with 233 components. Artifact: `daftarkar-android-gradle-audit-1-1`.
- **License metadata gap:** 1 component has license metadata; 232 components do not. Android third-party license review remains incomplete.
- **Compatibility warnings:** Gradle reported deprecated Android Gradle Plugin options and legacy variant APIs. They are non-blocking in this run but need review before future toolchain upgrades.
- **Persistence:** generated lockfiles and reports are in the Actions artifact only; they have not been committed to the repository.
- **Next work:** reconcile Android SBOM components with reliable license sources, resolve missing license records, and evaluate whether to commit stable lockfiles. Do not treat this green audit as release/legal approval.

## ممیزی امنیت و مدل تهدید — 2026-12-18

- ممیزی lockfile روی main: `react-router@7.18.7` و `zod@4.6.7`. React Router 7.18.7 از نسخه‌های اصلاح‌شده advisories اخیر بالاتر است؛ Zod 4.6.7 نیز نسخه اصلاح‌شده advisory آرایه‌های بزرگ است.
- یافته مهم کدی: `daftar/src/services/backupSchema.ts` هنوز از `zod/v3` استفاده می‌کرد؛ این مسیر سازگاری می‌تواند رفتار آسیب‌پذیر انباشت issueها را حفظ کند. PR #54 آن را به API بومی Zod 4 تغییر داده و تست آرایه ۱۰هزارعضوی افزوده است. CI در حال اجراست؛ تا مشاهده نتیجه npm audit و تست‌ها، KAN-40 بسته نیست.
- سند `daftar/docs/THREAT_MODEL.md` اضافه شد و تهدیدها/کنترل‌ها/ریسک‌های باز برای Web/PWA و پلتفرم‌های native، Backup، Tauri، CI و Sync آینده را ثبت می‌کند.
- `SECURITY.md` با وضعیت واقعی مخزن عمومی هماهنگ شد؛ متن قدیمی «private working copy» حذف شد.
- Backup فعلی JSON بدون رمزگذاری مستقل است؛ داده محلی نیز در سطح برنامه رمزگذاری سراسری اثبات نشده است. این‌ها ریسک‌های باز هستند.
- Backend/Sync هنوز پیاده‌سازی نشده؛ امنیت workspace، IDOR، token lifecycle و آزمون API باید قبل از فعال‌سازی Sync انجام شوند.
- خواندن تنظیمات branch protection از اتصال فعلی GitHub با خطای دسترسی 403 مواجه شد؛ rulesets قابل مشاهده خالی بود. بنابراین KAN-30 هنوز تأیید نشده است.

**تفکیک:** مستندسازی Threat Model انجام شده؛ آزمون نفوذ، رمزگذاری Backup/داده محلی و تأیید branch protection انجام نشده‌اند.

## ممیزی جاری مالکیت داده و جداول — 2026-12-18

- مبنای کد: main پس از PR #54، commit `7a4ae3cebba25c72db70e033750e8948620296e5`.
- شمارش schema تأیید شد: ۳۰ جدول Dexie؛ ۲۴ جدول در DATA_TABLES، دو جدول محلی Backup/Snapshot و چهار جدول داخلی Sync.
- فهرست exportهای ۱۲ فایل Service و write ownershipهای اصلی با ماتریس موجود تطبیق داده شد.
- F2-09 در سورس جاری رفع شده است: `recordObligationPayment` تعهد را داخل transaction پرداخت می‌خواند و تست `uses the current obligation metadata when recording a payment` در `finance.test.ts` این رفتار را اثبات می‌کند.
- purge/emptyTrash، import/replace/merge و wipeAllData مرز transaction مشخص دارند. تست rollback reset گسترش داده شد تا محتوای تمام ۲۴ جدول را پس از شکست initialization با وضعیت پیش از reset مقایسه کند؛ CI این تغییر در انتظار نتیجه است.
- Database Access Audit و Browser E2E در Shared Validation PR #54 موفق شدند. این نتیجه جایگزین بازبینی کامل UI consumer graph و invariants نیست.
- موارد باز: refresh فهرست مصرف‌کننده‌های صفحه/فرم روی HEAD جاری؛ تأیید CI آزمون جامع rollback reset؛ ماتریس purge/restore؛ تصمیم policy برای notification_state در Backup؛ تفکیک field-level تنظیمات؛ بازبینی نهایی FK و race-sensitive paths.
- هیچ runtime code، schema، migration، release یا platform artifact در این checkpoint تغییر نکرده است. KAN-16 همچنان In Progress می‌ماند.



## وضعیت امنیت Backup — 2026-12-18

- PR #58 ادغام شد؛ regression tests برای allowlist URL و مسیر خروج لینک Android روی main قرار دارند.
- بازبینی کد نشان داد محدودیت ۵۰ MiB در UI انتخاب فایل وجود داشت، اما تابع سرویس `parseBackupText` برای همه callerها این سقف را enforce نمی‌کرد؛ این موضوع برای snapshot restore نیز اهمیت دارد.
- شاخه `security/kan39-backup-size-guard-2026-12` محدودیت را در parser مشترک اعمال و تست ورودی بزرگ را اضافه می‌کند. تا سبزشدن CI و ادغام، این اصلاح را انجام‌شده تلقی نکنید.
- هیچ dependency، schema، migration، runtime artifact یا Release دیگری در این مرحله تغییر نکرده است.


## Web/PWA CSP preparation — 2026-12-18

- Source review covered `index.html`, Vite PWA registration/configuration, and the deployed `.htaccess` template.
- The synchronous pre-paint theme bootstrap was moved from inline HTML to `public/theme-init.js`. It remains a blocking classic script so saved theme and Android system-bar behavior are preserved while preparing for a stricter `script-src`.
- The app's primary font is bundled locally. No external runtime API or telemetry endpoint was established by the reviewed source search; this is a source review, not proof about every browser extension or hosting-layer request.
- A web CSP has **not** been enabled. Dynamic inline style behavior, production asset output, worker requirements, and actual response headers must be verified before enforcement.
- The live `psqh.ir` response headers and current cPanel deployment could not be inspected through the available connection. No live hosting change or platform release was made.
- Next: add/confirm a CSP reporting receiver or an equivalent test process, run Report-Only against the deployed web build, triage violations, then enforce only after browser/PWA/Service Worker regression tests.


## اصلاح مسیر SDK اندروید و خروجی فروشگاهی — 2026-12-18

- مستندات رسمی Android Developers تأیید می‌کند Android 17 / API 37 از ۱۶ ژوئن ۲۰۲۶ منتشر شده و تنظیمات compileSdk = 37 و targetSdk = 37 پایدار هستند؛ بنابراین استفاده از sdkmanager --channel=3 و بسته android-37.0 در workflow قدیمی، انتخاب اشتباه Canary بوده است.
- workflow اندروید به بسته پایدار platforms;android-37 تغییر داده شد و ساخت هم‌زمان APK و AAB برای حالت market اضافه شد. AAB پس از ساخت با jarsigner بررسی و fingerprint گواهی آن با secret پیکربندی‌شده مقایسه می‌شود؛ checksum نیز تولید می‌شود.
- این تغییر هنوز در شاخه PR است؛ تا CI و اجرای واقعی workflow سبز نشوند، رفع مشکل یا آماده‌بودن AAB را قطعی اعلام نکنید. هیچ فایل keystore یا secret تغییر داده نشده است.
- این اصلاح به‌تنهایی تکمیل ممیزی مجوزهای ثالث، تأیید حقوقی، آزمون دستگاه، انتشار در Bazaar/Myket/Google Play یا آماده‌سازی macOS/iOS نیست.


## KAN-39 — Web/PWA CSP artifact checkpoint (2026-12-18)

- بررسی Shared Validation نشان داد این workflow artifact تولیدی وب را upload نمی‌کند؛ بنابراین source review به‌تنهایی برای inventory دقیق assetها و worker کافی نیست.
- workflow مستقل `.github/workflows/web-csp-artifact.yml` در شاخه `security/kan39-web-csp-artifact-build-2026-12` ایجاد شد. دامنه آن فقط build وب است و با تغییر source/public/Vite/package/TypeScript config اجرا می‌شود.
- خروجی مورد انتظار: `daftar/dist` شامل index، theme bootstrap، manifest، Service Worker، Workbox و SHA256SUMS؛ artifact به‌مدت ۷ روز نگهداری می‌شود.
- وضعیت فعلی: PR و CI هنوز ایجاد/تأیید نشده‌اند؛ artifact تولید نشده و هیچ deploy یا تغییر cPanel انجام نشده است. CSP وب همچنان Report-Only/Enforce نشده است.
- پس از ادغام و دریافت artifact، asset/origin inventory و بررسی DevTools/Report-Only انجام می‌شود؛ تا آن زمان TM-04 باز می‌ماند.


## Android production signing evidence — 2026-12-18

- PR #97 refreshed Android license audit evidence and was squash-merged. Successful audit run: `50367022191`; artifact `daftarkar-android-gradle-audit-7-2` retained through 2027-03-18.
- Review found that the Android market workflow compared APK/AAB certificates to the protected expected fingerprint but did not retain a public fingerprint proof file.
- Follow-up PR adds APK/AAB fingerprint equality validation and publishes only the public SHA-256 certificate fingerprint in a dedicated evidence file and release metadata. Private keystore and secret values remain protected.
- No Android package build or marketplace submission was triggered by this documentation/code preparation. Operational proof remains pending a successful market workflow run and artifact inspection.


## Native secure storage — آغاز مرحله 2026-12-19

- PR #112 در main ادغام شده است؛ چهار Workflow نهایی آن (PHP Backend Validation، MariaDB Sync API Integration، Shared Validation و Web CSP Audit Artifact) موفق شدند. Web refresh token از JSON حذف و در HttpOnly/Secure/SameSite cookie نگهداری می‌شود؛ CSRF و Origin validation و بازیابی نشست پس از reload پیاده شده‌اند.
- بررسی `daftar/src-tauri/Cargo.toml` نشان داد هیچ وابستگی OS keyring در Native وجود ندارد؛ `SyncAccountClient` هنوز refresh token را در حافظهٔ فرایند نگه می‌دارد و ذخیره‌سازی پایدار Native پیاده نشده است.
- مسیر پیشنهادی بر اساس مستندات رسمی Keyring 4.2: استفاده مستقیم از `keyring-core` و فقط backendهای موردنیاز، نه crate سطح بالای `keyring` با feature مربوط به CLI و انبوه storeهای غیرضروری.
- Android نیازمند بررسی و پیاده‌سازی جداگانهٔ اتصال Android Keystore به context بومی برنامه است؛ `MainActivity.kt` سفارشی است. تا تأیید این مسیر، هیچ fallback فایل‌محور یا localStorage برای refresh token مجاز نیست.
- سیاست امنیتی: access token فقط در حافظه؛ refresh token فقط در store امن OS؛ نام service/account ثابت و محدود؛ حذف credential هنگام logout؛ خطا در صورت نبود یا عدم دسترسی به store؛ هیچ secret در log یا خطای قابل‌نمایش قرار نگیرد.
- در این checkpoint فقط ممیزی و مستندسازی انجام شده است؛ runtime code، dependency، lockfile، manifest/permission، build و release تغییر نکرده‌اند. Feature flag همگام‌سازی همچنان خاموش می‌ماند.
- گام اجرایی بعدی: تثبیت API و feature matrix هر backend، افزودن آزمون‌های ذخیره/خواندن/چرخش/حذف و شکست امن، سپس ادغام مرحله‌ای backendها بدون فعال‌سازی شبکه یا Sync عمومی.


## Account deletion dry-run audit — merged 2026-12-19

- PR #124 squash-merged: `5dc903edd21be59a8bd6364f2500806471bccd08`. All four required checks passed on head `824babd8d12a7d9fcc811c1cfb13c36b4583f051`.
- New CLI command: `server/bin/account-deletion-dry-run.php`; operational boundary: `server/docs/ACCOUNT_DELETION_DRY_RUN.md`.
- It selects due `deletion_pending` requests, dynamically counts direct user FK references, summarizes active workspace relationships and Sync-referenced devices, and emits a bounded report. Every candidate remains `manual_policy_review_required`; due date is not purge authorization.
- Read-only scope: no DELETE/UPDATE/DDL, email, token mutation, audit write, anonymization, cron or purge runner. The CLI has not been run against production data; no production migration or deployment occurred.
- Next major gate is a separately reviewed purge policy/execution design. Required decisions: legal holds; retention and audit/IP-HMAC windows; backup expiry and restore replay/tombstones; email reuse; shared workspace ownership/data disposition; export/attachment scope; bounded transaction and concurrency locking; retry/idempotency; and cPanel-compatible scheduling. Destructive purge remains prohibited until these gates are explicitly resolved and staging tests prove safety.


## وضعیت ممیزی داده — 2026-12-20 (پس از PR #179)

- PR #179 با commit `9d3cf422ab84a2e87633e48112a2667ba3902755` ادغام شد. Shared Validation شامل Browser E2E، Web/PWA build، CSP Report-Only، CSP Enforced روی preview ایزوله و inventory خروجی کامل و سبز بود.
- PR #178 و #179 صرفاً regression test افزودند؛ runtime/schema/migration/dependency/lockfile تغییر نکرد.
- پوشش جدید: FK detach/orphan برای parentهای اصلی، purge طرح اقساط با حفظ تراکنش و detach قسط، rollback کامل در failure injection، و purge occurrence/reminder فعالیت رشد.
- Schema جاری: ۳۱ جدول Dexie version 4؛ ۲۴ در DATA_TABLES، ۲۳ در BACKUP_TABLES و هفت جدول خارج از DATA_TABLES شامل backup_history، snapshots، چهار sync_* و snapshot_staging.
- KAN-16 هنوز In Progress است؛ تطبیق جامع UI/Service consumer graph، ماتریس نهایی FK/rollback و بررسی دو Service candidate بدون callsite باقی است. MA-01..MA-03 و F2-08/F2-09 Fixed هستند.
- هیچ Release عمومی، asset، tag، مسیر دانلود، deploy یا store submission تغییر نکرده؛ Sync شبکه‌ای خاموش است.


## KAN-16 current checkpoint — after PR #188 (2026-12-21)

- PR #188 merged successfully with squash commit `5757888a7bda7061959d92c0ec7c185bf530f2a8`. Shared Validation run `50687598153` completed with success across TypeScript, ESLint, unit/integration coverage, architecture/database/transaction/service/form/UI audits, Browser E2E, production Web/PWA build, CSP Report-Only, isolated enforced-mode verification, and output inventory.
- Added category reference race tests for Transaction, Project, Customer and Task creation versus category deletion, and channel reference race tests for Customer updates and Lead creation/updates versus channel deletion.
- `app_settings` remains a single physical row. D-016's workspace/device ownership is a logical Sync policy only: portable Backup exports the whole row, Replace restores the whole row, Merge skips the row, and Reset rebuilds defaults. Field-level Backup filtering is not implemented and must not be implied.
- KAN-16 remains In Progress. Remaining work: final 31-table crosswalk across UI/FormHost/Service/DB reads-writes and Backup/Reset/Trash/Sync; remaining high-risk FK purge/rollback evidence; dynamic/runtime and external-consumer review for `getEntityReminderOffset` and `reorderCategories`; explicit policy/compatibility decision for app_settings Backup field boundaries; Sync staging acceptance remains blocked without a test API.
- Sync network remains disabled (`VITE_ENABLE_SYNC_ACCOUNT_UI=false`); store submissions remain paused; public GitHub Releases/downloads remain available. No release, deploy, migration, store submission, or public download change occurred.


## integrated 31-table KAN-16 exit review — 2026-12-21

- سند [KAN16_INTEGRATED_31_TABLE_EXIT_REVIEW_2026-12-21.md](KAN16_INTEGRATED_31_TABLE_EXIT_REVIEW_2026-12-21.md) شواهد فعلی را برای تمام ۳۱ جدول در یک ماتریس یکپارچه تجمیع می‌کند: ownership، read/write، Store/Backup/Reset/Trash/Sync، FK/purge، transaction، FormHost و UI consumerها.
- دو Service candidate در جست‌وجوی repository-wide فقط declaration و اسناد را نشان دادند؛ چون مصرف بیرونی/reflection قابل رد قطعی نیست، حذف نمی‌شوند.
- KAN-16 همچنان In Progress است؛ سند گیت خروج و موارد مسدود/نیازمند تصمیم را مشخص می‌کند و جایگزین پذیرش staging واقعی یا تأیید مالک برای سیاست Backup نیست.


## KAN-16 — final source reconciliation (2026-12-21)

- Added [KAN16_FINAL_SOURCE_RECONCILIATION_2026-12-21.md](KAN16_FINAL_SOURCE_RECONCILIATION_2026-12-21.md) after reading current Dexie schema, Trash, Settings, Marketing, Backup and regression-test source on main.
- Direct parent FK map, installment/Growth special cleanup, polymorphic activity-log history semantics, category/channel reference writers, and 23-table Backup / 24-table Reset rollback evidence were reconciled. No additional concrete runtime defect was found in this pass.
- D-022 owner decision implemented: portable Backup carries workspace settings only; Replace/Merge preserve device-local settings and defaults, with semantic remapping during Replace.
- Real hosted Sync staging and two-device acceptance remain blocked; no network Sync activation. KAN-16 remains In Progress.


## اجرای تصمیم D-022 — Backup قابل‌انتقال (2026-12-21)

- سیاست گزینه دوم تصویب و روی branch پیاده‌سازی شد: فقط تنظیمات workspace از `app_settings` منتقل می‌شوند؛ ظاهر، اعلان‌ها و defaultهای دستگاه در مقصد باقی می‌مانند.
- Replace پیش‌فرض‌های محلی را با هویت معنایی (نام حساب؛ نوع+نام دسته) به رکوردهای مقصد نگاشت می‌کند و در نبود معادل، pointer را null می‌کند. Merge تنظیمات workspace را اعمال می‌کند و local defaults/preferences را حفظ می‌کند.
- schema نسخه Backup به 3 ارتقا یافته؛ schemaهای قدیمی 1 و 2 قابل Restore هستند اما local settings آن‌ها اعمال نمی‌شود و هشدار نمایش داده می‌شود.
- PR #192 با squash در `d16bfde4dad853b0922095d2149d1be0e95cee2e` ادغام شد. Shared Validation run #881 (`50740029838`) روی SHA نهایی `44818dd606a486f903647ce3d58e8b688976f67c` کامل success شد: TypeScript، ESLint، Unit/Integration، تمام auditهای معماری/DB/Service/Form/UI، Browser E2E، production Web/PWA build، CSP Report-Only، enforced-mode و output inventory/upload.


## وضعیت API — بسته آمادگی استقرار Staging (2026-12-22)

- PR #163 در main ادغام شد. اجرای MariaDB + HTTP API acceptance با run `51028157925` و Shared Validation با run `51028158053` هر دو روی commit `cad32afd96bcdbde96ba8e5899e8da84129f6017` موفق شدند.
- بسته جدید شامل `server/bin/staging-preflight.php` برای بررسی نسخه PHP/PDO، تنظیمات MySQL، طول secret، HTTPS origin، فرستنده ایمیل و grace period حذف حساب است. گزینه `--check-db` فقط اتصال و `SELECT 1` را اجرا می‌کند و هیچ migration یا write ندارد.
- تست‌های regression برای تنظیمات ناقص، secret کوتاه، origin غیر HTTPS/دارای path و grace period نامعتبر اضافه شدند. CI آن‌ها را اجرا می‌کند.
- Runbook استقرار دستی و پذیرش چنددستگاهی در `server/docs/SYNC_STAGING_DEPLOYMENT_RUNBOOK.md` اضافه شد. فهرست migrationهای README نیز تا 009 اصلاح شد.
- وضعیت استقرار: **Not deployed / Blocked**؛ hostname، دیتابیس/user مستقل، secrets، HTTPS و mail sink آزمایشی هنوز provision نشده‌اند. هیچ استقرار یا migration انجام نشده است.
- آزمون واقعی دو دستگاه، token rotation/replay/revocation، Sync و Native Credential Store هنوز Not Run هستند؛ CI موقت جایگزین staging میزبانی‌شده نیست.
- Sync عمومی خاموش (`VITE_ENABLE_SYNC_ACCOUNT_UI=false`)، ارسال فروشگاهی متوقف و دانلود عمومی GitHub Releases برقرار و دست‌نخورده است.


## وضعیت API دائمی — 2026-12-22

- کاربر اعلام کرد زیردامنه `api.psqh.ir` و دیتابیس/کاربر مستقل را ساخته است؛ نام‌های دیتابیس و کاربر یکسان اعلام شده‌اند. نسخه PHP، SSL و Document Root هنوز تأیید نشده‌اند. رمز عبور دریافت یا در مخزن ذخیره نشده است.
- بررسی کد، ناسازگاری قطعی معماری دو زیردامنه با Web session قبلی را مشخص کرد. در شاخه `feat/api-psqh-cross-origin-session`، CORS محدود به `APP_WEB_ORIGIN`، CSRF bootstrap مخصوص API-host cookie، `credentials: include` و same-site Fetch Metadata پیاده شده است.
- تست‌های قرارداد و HTTP برای CORS preflight، origin مجاز/غیرمجاز و CSRF bootstrap افزوده شده‌اند؛ نتیجه CI هنوز در انتظار است.
- راهنمای استقرار دائمی cPanel در `server/docs/API_CPANEL_PERMANENT_DEPLOYMENT.md` ایجاد شده است.
- وضعیت انتشار: **Not deployed**. هیچ فایل روی هاست منتشر نشده، هیچ Migration اجرا نشده و هیچ حساب واقعی ایجاد نشده است.
- `VITE_ENABLE_SYNC_ACCOUNT_UI=false` حفظ می‌شود؛ API origin عمومی در build تنظیم نشده، Android INTERNET permission تغییر نکرده، فروشگاه‌ها همچنان متوقف‌اند و دانلودهای GitHub دست‌نخورده‌اند.
- گیت‌های باز: CI سبز و بازبینی PR، تأیید نسخه PHP/SSL/Document Root و نام کامل cPanel DB/user، روش امن تزریق env به PHP-FPM، sender و تحویل ایمیل، trusted proxy، retention و backup/restore policy، و پذیرش واقعی مرورگر/چنددستگاهی.


## استقرار واقعی نسخه وب — 2026-12-23

- مالک پروژه تأیید کرد نسخه وب روی `https://app.psqh.ir/dashboard` به‌طور کامل باز می‌شود و مسیرهای داخلی، نصب‌پذیری و کارکرد آفلاین را نیز بررسی کرده و همه موارد درست کار می‌کنند.
- این تأیید، پذیرش عملیاتی نسخه وب روی دامنه را ثبت می‌کند؛ CI یا بررسی HTTP به‌تنهایی جایگزین این تأیید کاربر نیست.
- معماری رسمی: `psqh.ir` وب‌سایت Payam System، `app.psqh.ir` برنامه دفترکار و `api.psqh.ir` میزبان API است.
- گام بعدی: آماده‌سازی امن API دائمی و اصلاح تمام تنظیمات مبدأ وب به `https://app.psqh.ir`. تا بسته‌شدن گیت‌های امنیت، حریم خصوصی، پشتیبان‌گیری و پذیرش میزبانی، Sync و حساب عمومی خاموش می‌مانند؛ هیچ Migration یا انتشار API با این ثبت انجام نشده است.
- دانلودهای عمومی GitHub برقرار و انتشار فروشگاهی همچنان متوقف است.


## API private-path probe checkpoint — 2026-12-24

- **Document Root:** مالک در cPanel مسیر دقیق `/home/payamsystem/daftarkar-api/server/public` را مشاهده و تأیید کرد.
- **Private-path probes:** برای هر پنج مسیر `src/`، `migrations/`، `bin/`، `private-config/bootstrap.php` و `.git/config` بدنه پاسخ `{"error":"not_found"}` گزارش شد.
- **Confidence:** کد HTTP مستقل گزارش نشده است؛ بنابراین این یافته فعلاً preliminary است و نباید به‌عنوان تأیید قطعی 403/404 یا امنیت فایل‌ها تلقی شود. مرحله بعد ثبت status code واقعی از Network panel است.
- KAN-24 باز می‌ماند؛ CORS/CSRF/cookie، ایمیل، auth/session و workspace isolation هنوز انجام نشده‌اند. Sync عمومی خاموش و store submission متوقف می‌ماند.


## API private-path security gate — 2026-12-24

- **PASS (owner-verified):** cPanel Document Root is exactly `/home/payamsystem/daftarkar-api/server/public`; all five private-path probes returned HTTP 403 or 404.
- This closes only public private-path exposure. CORS/CSRF/refresh-cookie, email delivery, auth/session lifecycle and workspace isolation remain open.
- Next: browser-based CORS/CSRF/cookie acceptance using exact Web Origin `https://app.psqh.ir`. KAN-24 remains In Progress.


## Opt-in API connection — implementation checkpoint 2026-12-24

- Branch `feat/opt-in-runtime-api-connection` contains the first Web milestone: public runtime config, a user-triggered credential-free `GET /api/v1/health`, connection-state UI, explicit retry, PWA precache exclusion and no-store response headers for runtime config.
- Normal application startup does not initiate API requests. The check is mounted only in Settings → Account and Sync. It sends no cookies, Authorization, CSRF header or personal data and has a 7-second timeout.
- `enableAccountSync=false` is an independent gate. A healthy API only reports service availability; registration/login and Notes Sync remain unavailable until the operational/security acceptance gates are approved.
- Native account/network UI remains disabled pending signed-device and OS credential-store acceptance. No Android INTERNET permission was added.
- Not merged or deployed at this checkpoint. The cPanel application runtime config must be set after the client package is deployed; only `apiBaseUrl` may be populated, while `enableAccountSync` stays false.
- Remaining acceptance: CORS exact origin `https://app.psqh.ir`, CSRF/refresh-cookie, email delivery, synthetic account/session lifecycle, workspace isolation, staging and two-device Sync, conflict/cursor/snapshot/replay, and Privacy/Retention/Backup approval.
- No production API deployment, migration, real account, purge/cron, public Sync activation, store submission or release asset change occurred. Public GitHub Releases remain available.
- Architecture and acceptance criteria: [OPT_IN_API_CONNECTION_ARCHITECTURE_2026-12-24.md](OPT_IN_API_CONNECTION_ARCHITECTURE_2026-12-24.md).


## 2026-12-24 — وضعیت اصلاح اتصال runtime

- علت خطای E2E آفلاین در PR #204 مشخص شد: بارگذاری سراسری runtime-config.js از index.html باعث درخواست ناموفق در reload آفلاین می‌شد؛ مشکل از IndexedDB یا persistence نبود.
- کد اصلاح شد تا runtime-config.json فقط در تب Account and Sync و در retry صریح دریافت شود؛ fetch خطا را catch می‌کند، config قدیمی را پاک می‌کند و local-first را مسدود نمی‌کند.
- آزمون واحد برای lazy load، offline/missing/malformed config و خاموش‌ماندن Sync اضافه شد. نتیجه CI پس از آخرین commit هنوز باید بررسی شود.
- وضعیت فعلی: PR #204 باز و merge نشده؛ هیچ deploy انجام نشده؛ enableAccountSync=false باقی است.


- CI follow-up found and corrected a pre-existing snapshot retention ordering edge case: millisecond timestamp collisions could make the latest-three retention test nondeterministic. Snapshot timestamps are now monotonic within the transaction; no retention policy or server purge/cron behavior changed. The new commit requires a fresh complete CI run.

## Post-merge Web API connection acceptance — 2026-12-24

- PR #204 merged to `main`: `a1689bebc12350818724ed0d95f75edb3c193c3b`.
- Post-merge CI is green: Shared Validation `51567691072`, Sync API Integration `51567690883`, Web cPanel Package `51567690980`.
- Artifact `daftarkar-web-app-psqh` (ID `17760915379`) was downloaded and inspected. Its inner deployment ZIP contains `runtime-config.json`, `.htaccess`, `sw.js`, manifest and production assets.
- Package config defaults to empty API origin and `enableAccountSync=false`; runtime config is not precached and receives no-store headers. The API origin is not compiled into the JS bundle.
- **Live cPanel deployment: Not performed.** Owner must back up and replace the app document-root contents using the inner ZIP, then set `apiBaseUrl=https://api.psqh.ir` while retaining `enableAccountSync=false`.
- Owner-side offline startup and manual health/CORS checks are Not Run. Do not mark KAN-42 or KAN-24 Done based on CI/artifact inspection.
- Next evidence required: offline reload with no startup network request; manual health check from Account & Sync; exact-origin CORS result. Account registration/login, Sync, native networking and store submissions remain disabled.
- Detailed runbook: [OPT_IN_API_WEB_DEPLOYMENT_ACCEPTANCE_2026-12-24.md](OPT_IN_API_WEB_DEPLOYMENT_ACCEPTANCE_2026-12-24.md).

## Owner-reported web deployment — 2026-12-24

- Owner reports that the new cPanel web package has been uploaded and `https://app.psqh.ir/` is loading.
- This confirms the site is reachable from the owner's browser, but does not yet prove offline startup, local-data continuity, runtime-config loading, API health connectivity, or exact-origin CORS.
- Offline reload test: **Pending owner result**.
- Manual Account & Sync health check: **Pending owner result**.
- Keep `enableAccountSync=false`; do not enable registration, login or Sync based only on the site loading.

## Web deployment acceptance — optional API health check — 2026-12-24

- **OWNER-REPORTED PASS:** The deployed app at `https://app.psqh.ir` successfully loaded the public `runtime-config.json` after the owner corrected `apiBaseUrl` to `https://api.psqh.ir`.
- **OWNER-REPORTED PASS:** From Settings → Account and Sync, the app successfully completed the credential-free `GET /api/v1/health` check and displayed “service available” / “basic connection established”.
- The UI explicitly confirmed that no personal information was sent; the health request uses no cookies, token or user data.
- **Safety gates remain closed:** `enableAccountSync=false`; `VITE_ENABLE_SYNC_ACCOUNT_UI=false`; no registration, login, account creation, Sync, native networking, or store submission was enabled.
- This accepts the deployed Web client’s runtime-config loading and basic API reachability from the exact app origin. It does **not** accept CORS preflight for authenticated routes, CSRF/refresh-cookie, email delivery, auth/session lifecycle, workspace isolation, Sync push/pull, conflict recovery, backup/restore or retention.
- Next acceptance work: verify CORS and browser security behavior using synthetic test data only, then proceed to optional registration/login only after the security gate is accepted. Keep Jira KAN-42 and KAN-24 In Progress.


## CORS preflight acceptance — 2026-12-25

- Owner-provided production PowerShell captures verify the exact allowed Web Origin `https://app.psqh.ir`: preflight returned HTTP 204 with exact ACAO, credentials true, expected methods/headers, max-age 600 and Vary: Origin.
- A foreign origin `https://example.com` returned HTTP 403 `origin_rejected` with no ACAO header. The earlier DNS failure was transient; a subsequent request reached the API.
- **Scope:** preflight policy only. Browser credentialed requests, CSRF bootstrap/enforcement, refresh-cookie behavior, email, auth/session lifecycle and workspace isolation remain open. No account/data/token was sent; no settings changed.
- KAN-24 and KAN-42 remain In Progress. Sync flags remain false; no real accounts, migrations, purge/cron, deployment or store submissions.
- Next: browser DevTools acceptance of CSRF and refresh-cookie behavior using synthetic-only data. Detailed evidence: [API cPanel Acceptance Checkpoint](../../server/docs/API_CPANEL_ACCEPTANCE_CHECKPOINT_2026-12-24.md).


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

 
## 2026-12-25 — Account security implementation checkpoint
Implemented on branch `feat/account-security-controls`:
- Authenticated password change verifies the current password, applies the existing 12–72 byte policy, revokes all sessions/access tokens, and consumes outstanding password-reset tokens.
- Authenticated security history endpoint returns only the current user's latest 50 audit events; IP hashes and token material are not exposed.
- Account settings UI now offers password change and on-demand security history.
- Added client tests, server integration assertions and API contract checks.
- PR #207 merged into main (merge commit 92305282b9b55ee4ab9e51ab885fed7785cfa355) after green Shared Validation, Sync API Integration, API cPanel Package and Web cPanel Package runs. Not deployed. SMTP delivery, isolated staging lifecycle and real production session acceptance remain open.
- No production database changes, migrations, deployment, Sync activation or store submissions were performed.


## 2026-12-25 — Profile and email ownership implementation
- Branch: `feat/account-profile-email-management`; PR pending.
- Added additive migration 010 for optional display name and pending email with unique pending-email constraint.
- Added authenticated profile read/update, current-password-protected email change request, one-time email-change verification and session/access-token revocation after confirmation.
- Email address remains unchanged until the new address is verified. Pending email and token are created atomically; verification tokens are single-use and only hashes are persisted.
- Settings UI supports profile editing, requesting email change, entering the code and re-login with the new address. Account export includes profile fields.
- Integration coverage exercises profile update/export, email-change request, token hash persistence, primary-address swap, session revocation and token replay rejection.
- CI/review pending. Migration 010 is not applied to production; no deployment or live email test was performed.
- Sync remains disabled and no store submission was performed.


## 2026-12-25 — وضعیت ماژول حساب پس از ادغام PR #208

- **انجام شد در کد:** پروفایل و نام نمایشی، درخواست تغییر ایمیل با re-authentication، تأیید مالکیت نشانی جدید، ابطال همه نشست‌ها پس از تغییر ایمیل، و درج فیلدهای پروفایل در export.
- **مرجع:** PR [#208](https://github.com/payamsystem/DaftarKar-Private/pull/208)، merge commit `c46291464c7783e0e5a8c1b13ff230ea178420d9`.
- **CI head مربوط به PR:** Shared Validation، Sync API Integration، API cPanel Package و Web cPanel Package همگی success.
- **پس از ادغام:** workflowهای push روی commit ادغام‌شده آغاز شده‌اند؛ نتیجه نهایی آن‌ها باید جداگانه ثبت شود.
- **بازمانده پذیرش عملیاتی:** ایجاد staging مستقل (hostname/DB/private config)، پیکربندی sender و اثبات inbox delivery/SPF/DKIM/DMARC، اجرای Migration 010 فقط در staging پس از backup، و اجرای چرخه کامل با حساب‌ها و mailboxهای واقعی مالک.
- Migration 010 در Production اجرا نشده؛ API deploy نشده؛ هیچ حساب/ایمیل Production دستکاری یا آزمایش نشده است.
- Sync عمومی همچنان خاموش است؛ هیچ purge/cron، store submission یا release change انجام نشده است.


## 2026-12-25 — Production rollout readiness checkpoint
- Web package workflow for merge commit `c46291464c7783e0e5a8c1b13ff230ea178420d9` completed successfully, including artifact upload (run `51736865985`). API package, Shared Validation, and Sync API Integration push workflows also completed successfully.
- Created the guarded production rollout runbook at `server/docs/PRODUCTION_ACCOUNT_ROLLOUT_RUNBOOK_2026-12-25.md` in response to the owner's choice to use the existing production environment rather than create staging.
- Not performed: production backup, schema inspection, migration 010, API/Web deployment, live email verification, or real-account acceptance. These require hosting/database control access not present in the connected tools.
- Keep Sync disabled and preserve local/offline use. No destructive cleanup or store submission.


## 2026-12-25 — Authenticated SMTP transport implementation

- Added authenticated SMTP delivery for account verification, resend verification, email-change verification and password recovery. Supports STARTTLS (587) and implicit TLS (465), verifies peer/hostname certificates, and rejects cleartext SMTP authentication.
- Added private configuration allow-list entries for SMTP host, port, encryption mode, username and password. No credentials or working provider values are stored in Git.
- Legacy PHP `mail()` remains as a compatibility fallback only when SMTP_HOST is absent; successful local handoff is not inbox-delivery acceptance.
- Configuration and real-inbox acceptance instructions: [ACCOUNT_SMTP_CONFIGURATION.md](../../server/docs/ACCOUNT_SMTP_CONFIGURATION.md).
- Automated API/MariaDB tests already cover token lifecycle and account routes; this change adds the production transport implementation. Real provider delivery, sender authentication (SPF/DKIM/DMARC), and owner-operated account lifecycle remain operational acceptance items requiring the owner's provider configuration and real inbox. No credentials requested or stored. Sync remains disabled; no migrations or store submissions.


## 2026-12-25 — Unified SMTP-enabled production package assembled

- Rebuilt one combined Web + API package from successful CI artifacts for merged PR #214; source branch head: `ee6a1cd491d8dcff1e65d82920edeb7b8e72c227`; merge commit: `d927db9d562d88059c46d6e66b6f945501160869`.
- Archive: `DaftarKar-ONE-PACK-Production-SMTP-2026-12-25.zip`; SHA-256: `8963061387971f1a10fd1356db422ec69025086c9b5b13542b6f49f9e0676286`; 158 files; ZIP integrity and required paths verified.
- Includes Web artifact `17868314256` (run `51839538534`) and API artifact `17869234127` (run `51839538565`); production runtime origin is `https://api.psqh.ir` and Account Sync remains disabled.
- Includes authenticated SMTP transport (STARTTLS/implicit TLS with certificate verification), private config allow-list support, and a bundled SMTP setup guide. Local protocol tests passed for both TLS modes and Persian MIME body encoding. No SMTP or database credentials are included.
- Existing host private config is excluded and must be preserved; no migration is to be executed. Migration 010 remains already applied.
- Package assembly is complete. Provider SMTP credentials, SPF/DKIM/DMARC and actual real-inbox delivery cannot be certified from CI/local protocol tests; those require the owner's private provider configuration and inbox acceptance. No store publishing or public Sync activation.

## 2026-12-25 — Owner-requested Web account and Notes Sync activation

- The Web runtime config in source now points to `https://api.psqh.ir` and sets `enableAccountSync=true`; this supersedes earlier checkpoints that recorded the flag as false.
- The account and Notes Sync interface becomes available only after the user opens Settings → Account and Sync and the app loads the runtime config. Account registration/login remain user-initiated; Notes transfer still requires authentication, workspace selection and explicit Notes Sync consent/action.
- Local/offline use remains available without an account. No API origin is embedded in the compiled bundle; native Tauri clients remain disabled.
- No migration, SMTP secret, purge/cron, retention deletion or store submission is included. Migrations 001–010 must not be rerun.
- Production verification/recovery email delivery remains dependent on private SMTP configuration and real inbox acceptance. Health success alone is not email acceptance.
- Source change is in PR #215. Merge/build/deployment and real account lifecycle acceptance are not claimed until CI, package generation and owner-side deployment/real-inbox checks complete.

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

- `BaseEntity` now carries optional nullable `workspaceId` metadata for explicit local/workspace ownership.
- Dexie v5 indexes the ownership field across the 21 canonical business entity stores and migrates existing rows to `workspaceId: null` when absent. Existing records remain local-only; there is no automatic workspace assignment.
- This does not activate Sync or alter Production runtime flags. `app_settings`, activity history, notification state, backup data and Sync protocol stores remain outside the 21-entity registry.
- Remaining implementation: scope-aware local CRUD/Outbox integration for every entity, canonical payload validation, generic server Push/Pull and snapshot restore, dependency-safe bootstrap, conflict/tombstone lifecycle, and cross-client acceptance.
- Per owner instruction, no tests or CI were run for this code slice. PR #219 remains Draft; no merge or deployment is claimed.
- API `SyncService` now accepts all 21 canonical entity types and retains legacy `contact` for backward compatibility. The static contract assertion was updated but not executed. Server payload/domain validation and end-to-end entity handling remain unfinished.

## 2026-12-26 — Outbox integration: Ideas and AI tools

- Idea create/update/status and AI tool create/update/favorite mutations now use `executeLocalCommandForEnabledWorkspace` with the local mutation and Outbox insert in one Dexie transaction.
- Workspace assignment is explicit on create; existing records remain local-only unless already scoped. Updates preserve the existing scope and reject attempted scope changes.
- Base entities now have optional `serverRevision`; updates queue the current known revision for conflict detection.
- Conversions between Ideas and Projects/Tasks and all other service domains remain outside Outbox. The generic server API now allows the canonical entity names but still needs strict per-entity DTO/schema validation and a generic client Push/Pull implementation. Sync remains disabled in Production.
- No tests or CI were run for this code slice, per owner instruction. PR #219 remains Draft.


## 2026-12-26 — Project and task mutation coverage

- Extended the transaction-aware Outbox path to Projects and Tasks: create/edit plus project status, progress and archive controls; task status, priority, snooze and ordering controls.
- Scoped create operations initialize `serverRevision: 0`; updates carry the last known revision and preserve the original Workspace. Explicit Workspace relationship checks prevent a scoped project/task from referencing records in a different Workspace.
- Project-generated notes inherit their parent project's Workspace. Idea conversion now emits Outbox operations for the resulting Project/Task and the changed Idea atomically.
- Device-local activity and reminder state are not synchronized as side effects. Existing unscoped rows remain local-only. Sync stays disabled in Production.
- Per owner instruction, no tests or CI were run. PR #219 remains Draft and no deployment or merge is claimed.


### Implementation checkpoint correction — 2026-12-26

- Project/Task create and update validation explicitly receives the record's resolved Workspace ID. This ensures scoped relationship validation works even when an edit form omits Workspace fields, without allowing a scope change.
- Current PR #219 feature head: `d65d7fb3de329f7895b1da293b51d0207b2a84f2` (Draft, not merged).
- No tests/CI, deployment, SQL migration, or Production operation performed.


## 2026-12-26 — CRM synchronization implementation checkpoint

- Wired Customers and Leads create/edit, customer archive/restore, and lead status transitions to Outbox with optimistic base revisions and explicit Workspace scope.
- Wired Interaction create/delete and FollowUp create/edit/complete/snooze/cancel. Interaction and completion side effects that change customer/lead contact metadata are also queued.
- Lead conversion now emits related Lead, Customer, FollowUp and Interaction Outbox operations atomically; follow-up cancellation after terminal Lead statuses is queued too.
- CRM relationship validation rejects cross-Workspace campaign, channel, category, customer and lead references. Existing unscoped records remain device-local.
- No test/CI execution, deployment, database migration, Production mutation or Sync activation. PR #219 remains Draft.


## 2026-12-26 — Finance synchronization implementation checkpoint

- Wired Accounts: create/edit/active toggle. Hard deletion of a Workspace-scoped account is blocked until tombstone handling is implemented; local-only account deletion remains unchanged.
- Wired Transactions: create/edit, soft-delete and restore, with server revision bases and strict Workspace relationship validation.
- Wired Obligations and Installment Plans: create/edit/cancel; generated Installments are queued individually in the same transaction, and individual due-date updates are queued.
- Obligation/Installment payment flows now inherit the parent Workspace and create a synchronized Transaction. Structural schedule changes on scoped plans are blocked until installment tombstones are supported.
- No tests/CI, deployment, migration, Production mutation or Sync activation. PR #219 remains Draft.


## 2026-12-26 — Growth, Marketing and Category implementation checkpoint

- Growth: activity/goal create/edit/activation/increment and occurrence resolution are connected to Outbox; generated occurrences are individually queued. Undo of a scoped occurrence is blocked pending tombstones.
- Marketing: Channel and Campaign create/edit are queued; Workspace-scoped channel deletion is blocked pending tombstones; Campaign-to-Channel scope is validated.
- Categories: create/reactivate/edit/archive/reorder use Outbox; hard deletion of unused scoped categories is blocked. AppSettings remain local-only.
- No tests/CI, deployment, migration, Production mutation or Sync activation. PR #219 remains Draft.


## 2026-12-26 — Reminder and remaining business-domain implementation

- Reminder create/edit/complete/dismiss/reactivate/snooze/soft-delete now uses Outbox when scoped. Linked reminders inherit and validate the parent entity Workspace; standalone reminders may opt in explicitly.
- Relative reminder creation, date shifts and installment-plan reminder advancement are queued. Device-local `notifiedAt` is excluded from Sync; notification delivery marks remain local-only.
- Growth activities/goals/occurrences, Marketing channels/campaigns and Categories are wired for their implemented mutations. Scoped destructive operations without tombstone support are conservatively blocked.
- No tests/CI, deployment, SQL migration, Production mutation or Sync activation. PR #219 remains Draft.


## 2026-12-26 — Server-side Sync payload contract implementation

- Added schema-versioned Push payload validation: v1 remains compatible with Notes pilot payloads; v2 enforces canonical per-entity field allowlists, required minimum fields, record identity and timestamps.
- Added recursive JSON complexity/size limits, primitive field typing, numeric finite checks and UUID validation for record IDs and relation-shaped IDs. Push validation failures now return client error status codes.
- This does not yet mean generic client Push/Pull is implemented; cross-record server-side foreign-key existence validation, bootstrap/restore, tombstones, conflict resolution and retry remain open.
- No tests/CI, deployment, migration, Production mutation or Sync activation. PR #219 remains Draft.


## 2026-12-26 — Generic client transport checkpoint

- Added a protocol-v2 Workspace Sync client for all 21 registry entities. Explicit opt-in is stored per Workspace/device; the transport performs bounded Push/Pull only when account Workspace, device identity and local consent match.
- Push uses canonical serialization, base revisions, idempotency IDs, retry backoff and rebases queued operations sharing the accepted base revision. Pull applies remote rows in one page transaction, preserves pending/blocked local writes as conflicts and quarantines cross-Workspace local ID collisions.
- This transport is not yet connected to AccountSync UI. Generic snapshot/bootstrap/restore, complete conflict resolution UI and server-side foreign-record existence checks remain open. Notes-only Sync remains the currently wired UI path.
- No tests/CI, deployment, migration, Production mutation or Sync activation. PR #219 remains Draft.


### Final source-level refinement — 2026-12-26

- Corrected Category archive payload construction and prevented local Category reactivation from changing its Workspace ownership.
- Hardened Reminder Outbox mutation against stale/racing records; hardened generic client session/device checks and permanent DTO rejection handling.
- No tests/CI, deployment, migration, Production mutation or Sync activation. PR #219 remains Draft.


## 2026-12-26 — Full Workspace Snapshot/Restore and AccountSync integration

- Implemented `workspace-snapshot-client.ts` for all 21 canonical entities. It stages all pages, verifies canonical SHA-256 digests and page metadata, validates entity identity/revision/timestamps/tombstone markers, then applies the complete snapshot atomically.
- Generic Snapshot restore preserves local-only data and records missing remotely; it does not delete local records based only on absence. Pending/blocked local edits and ID/unique-index collisions are quarantined as conflicts.
- Generic Pull now triggers Snapshot restore on `resync_required`.
- Added `resolveWorkspaceConflict`: keep-local requeues against the remote revision; use-remote applies the remote record and removes its corresponding Outbox operation. Incomplete snapshots, subsequent operations and cross-Workspace/unique-index collisions fail closed.
- Added server-side foreign-record checks against `sync_records` in the same Workspace. Missing parents are retryable 409 responses; CRM/Idea optional back-reference cycles are not enforced as prerequisites.
- Added all-entity bootstrap queueing after explicit consent. Selected Workspace is the default scope for new records; explicit null remains local-only. Changes made while consent is disabled are marked locally with `syncDirty` and queued only after consent is restored.
- AccountSync now uses the generic protocol and displays conflicts for all entity types. Manual Snapshot restore is available. The old Notes-only UI flow is no longer the active AccountSync workflow.
- Outstanding: server-side per-device tombstone acknowledgement/retention and cross-platform/multi-device acceptance. Legacy `contact` now has a strict client-side read projection to Customer; unknown or ambiguous records fail closed. No tests/CI, deployment, SQL migration, Production DB/configuration change or Sync activation.
- PR #219 remains Draft and must not be merged/deployed yet.

- Backup schemas preserve `workspaceId`, `serverRevision` and `syncDirty` for all entity rows; older backups remain compatible with optional fields and are not auto-assigned to a Workspace.
- Legacy `contact` is accepted by generic Pull and Snapshot only through `normalizeIncomingSyncEntity`: explicit aliases map to Customer; unknown fields, conflicting aliases, invalid types, missing name/timestamps or incompatible IDs fail closed. Existing local Customer ID collisions are preserved as manual-remap conflicts.


## 2026-12-26 — اتصال دفتر Tombstone محلی به چرخه Full-App Sync

- ماژول جدید `src/sync/tombstones.ts` شناسه پایدار و عملیات ثبت/تأیید Tombstone را در محدوده Workspace/entity فراهم می‌کند.
- حذف نرم محلی در مسیر transactional command، چه هنگام رضایت فعال و چه هنگام خاموش بودن Sync، Tombstone با وضعیت تأییدنشده ثبت می‌کند؛ ثبت رکورد و Outbox همچنان در transaction محلی انجام می‌شود.
- Push موفق، Tombstone را با revision سرور و زمان acknowledgement علامت می‌زند؛ Push موفق برای رکورد فعال/Restore، ورودی tombstone همان رکورد را حذف می‌کند.
- Pull و Snapshot نیز دفتر محلی را با حذف/Restore مشاهده‌شده از سرور هماهنگ می‌کنند. رکورد تجاری حذف‌شده فیزیکی پاک نمی‌شود.
- هیچ retention، purge، cron، حذف تاریخچه یا پاک‌سازی tombstone قدیمی اضافه نشده است.
- مرز باقی‌مانده: acknowledgement مستقل به‌ازای هر دستگاه و سیاست نگهداری سروری هنوز پیاده‌سازی نشده؛ بنابراین حذف tombstone از سرور/دستگاه‌ها و hard-deleteهای Workspace همچنان ممنوع/مسدود است.
- تغییرات روی PR #219 Draft؛ بدون تست، CI، migration، deploy، Production DB/configuration یا فعال‌سازی Sync.

## 2026-12-26 — سازگاری کنترل‌شده contact قدیمی با Customer

- تابع `normalizeIncomingSyncEntity` در registry اضافه شد؛ رکورد قدیمی `contact` فقط در مسیر خواندن Pull/Snapshot به مدل canonical `customer` projection می‌شود و هیچ داده‌ای در سرور یا دیتابیس به‌صورت خودکار rewrite نمی‌شود.
- نگاشت محدود و صریح شامل نام، تلفن، کسب‌وکار، شهر، راه‌های ارتباطی، شناسه‌های دسته/کانال/کمپین/Lead، یادداشت، تاریخ تماس، آرشیو و timestamps است.
- نام مبهم/متعارض، فیلد ناشناخته، نوع داده ناسازگار، شناسه مرجع نامعتبر یا فقدان نام/تاریخ ثبت باعث fail-closed می‌شود؛ cursor جلو نمی‌رود و داده خام سرور باقی می‌ماند.
- برخورد ID با Customer محلی به conflict با دلیل `legacy_contact_customer_collision` تبدیل می‌شود و حل خودکار آن ممنوع است.
- هیچ migration، rewrite سرور، حذف داده، تست/CI، deploy یا فعال‌سازی Sync انجام نشد. PR #219 همچنان Draft است.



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

## 2026-12-27 — macOS build capability and Snapshot Cleanup schema alignment

- Added a manually dispatched universal macOS DMG build path on `macos-15`; no automatic trigger was added. `publish_release` defaults to false. An explicit true selection requires the protected Apple signing environment; Tauri handles signing/notarization and the workflow verifies the signature and stapled DMG before creating a GitHub draft only.
- Store submission/publication remains paused. No workflow was dispatched, no build/sign/notarization/release/deployment was performed, and no credentials were committed.
- Added `server/bin/sync-snapshot-cleanup.php` against main's migration 009 schema (`sync_snapshot_sessions.id` and cascading `sync_snapshot_items.session_id`). Dry-run is read-only by default; mutation requires explicit `--execute`. No cleanup was run and no production DB/migration/cron was touched.
- The two historical Snapshot branches are not merged. Their scripts reference incompatible `sync_snapshot_records` structures and branch-specific recovery migrations; both are superseded by the schema-aligned utility and should be retired after this PR is accepted.
- No tests or CI were run during this implementation, consistent with the current project execution preference. Source-level review only; operational acceptance remains pending.

---


## 2026-12-27 — Reconciliation of PR #205 acceptance documentation

- PR #205 is 3 commits ahead / 58 behind and documentation-only. Its Notes-only description is stale: main contains the 21-entity Full-App Sync source, Snapshot restore, conflict handling, local tombstones and per-device acknowledgement.
- Source delivery is distinct from acceptance. Production Sync remains disabled; Migration 011 remains unapplied to Production. No Production DB/configuration, deployment, cron, purge, hard-delete or user-data upload occurred.
- A prior synthetic login returned `401 invalid_credentials`; it is Not Accepted / Blocked and does not identify the exact cause. Real SMTP inbox delivery and physical two-device/native credential-store acceptance remain open.
- No staging environment is claimed. No tests/CI were run for this documentation-only reconciliation.
- Reconciled record: `daftar/docs/SYNC_PHASE_ACCEPTANCE_RECONCILIATION_2026-12-27.md`. PR #205 should be superseded, not merged unchanged.

---




## 2026-12-27 — Commercial branch extraction and retirement readiness

- The commercial branch's unique runbook, accurate downloads page and macOS capability are selectively preserved in main; no wholesale branch merge is used.
- Added `.github/workflows/retire-reviewed-release-branches.yml` with an exact five-branch allowlist, manual `workflow_dispatch`, explicit confirmation, open-PR preflight and protected-branch check.
- Non-release retirement remains through the existing Safe manual branch cleanup workflow. Exact reviewed batches are in `BRANCH_RECONCILIATION_2026-12-27.md`.
- PR #205 and duplicate PR #235 are closed; PR #223 remains open with account-login/Sync-gate and native runtime-config blockers plus physical-device acceptance pending.
- No branch was deleted, no cleanup/release workflow was dispatched, and no tests/CI, build, release, production config/database/migration/deployment or Sync activation occurred.



## 2026-12-27 — Branch reconciliation merged; retirement awaits manual dispatch

- PR #234 (`032b81a`) merged macOS manual build support and the schema-aligned Snapshot Cleanup CLI.
- PR #236 (`4aebb29`) merged corrected Sync acceptance documentation; PR #205 and duplicate PR #235 are closed as superseded.
- PR #237 (`cf454ed`) merged the commercial runbook, accurate downloads page, macOS secret-scope/Team-ID checks and dedicated exact-allowlist Release retirement workflow. PR #233 is closed as superseded.
- PR #223 remains open and preserved; native login still needs separation from the Sync gate, a packaged runtime-config strategy, and physical-device/OS credential-store acceptance.
- Ten non-release refs and five Release refs are classified in `BRANCH_RECONCILIATION_2026-12-27.md`. No branches have yet been deleted; the two cleanup workflows require explicit manual dispatch and confirmation.
- No tests/CI, workflow dispatch, build, signing, notarization, release, production DB/migration, cron, deployment or Sync activation occurred. Production Sync remains disabled.

---

## 2026-12-27 — Native Account login selectively reconciled onto mainline

- PR #223 was not rebased or merged wholesale. A clean branch `feat/native-account-login-mainline-2026-12-27` was created from main commit `ca2e23d3d276f85eacb938d3c8c456eafcd171cb`; only native Account-login/CORS/CSP/Android permission and corresponding policy/test changes were ported.
- Tauri Account and Sync screen now initializes the native account client after loading the public runtime config; Browser/PWA retains its existing web client.
- Native Account login uses the account-login gate independently; Workspace Full Sync UI still requires both the existing parent `allowWorkspaceSync` permission and `getSyncApiBaseUrl()`.
- Exact native CORS origins are `http://tauri.localhost` and `tauri://localhost`; native origins do not receive cookie credentials. Tauri CSP permits only the official API origin. Android INTERNET permission is for explicit HTTPS account requests.
- Current production config remains `enableAccountLogin=true`, `enableAccountSync=false`. No Sync data transfer, Production config change, migration, deployment, cron or release occurred.
- No tests or CI were manually initiated. Opening PR #238 automatically triggered GitHub Shared Validation and Sync API Integration; both were in progress at the last status check, and no result is claimed. Native OS credential-store, packaged binary, CORS/CSP, physical-device, email and two-device acceptance remain NOT RUN/BLOCKED. Original PR #223 remains open until the replacement PR is reviewed and accepted.
- Full scope and next gates: `daftar/docs/NATIVE_ACCOUNT_LOGIN_MAINLINE_RECONCILIATION_2026-12-27.md`.

- Replacement PR #238 is open as Draft from `feat/native-account-login-mainline-2026-12-27`; GitHub comparison reports 0 behind and mergeable=true. This is mergeability metadata only, not a validation result.
