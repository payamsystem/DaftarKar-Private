# Notes Sync و Full Snapshot Resync — راهنمای پذیرش عملیاتی

تاریخ: 2026-12-19  
دامنه: Notes Sync، چند Workspace، دو دستگاه، بازیابی Snapshot و قطع/وصل شبکه  
وضعیت: **راهنمای اجرای staging؛ آزمون روی سرویس تولیدی یا فعال‌سازی عمومی انجام نشده است.**

## 1. وضعیت پیاده‌سازی و شواهد خودکار

- PR #104 تا #147 هسته API، هویت/دستگاه، Workspace membership، Outbox، conflict، workspace isolation و Full Snapshot Resync را به مخزن رسانده‌اند.
- PR #145 سمت سرور Snapshot را اضافه کرد: sessionهای محدود به user/device/workspace، token hash، snapshot boundary، صفحات ترتیبی، digest و finish/abort.
- PR #147 سمت کلاینت را اضافه کرد: Dexie v4 staging، اعتبارسنجی canonical SHA-256، Notes-only fail-closed، جایگزینی اتمیک فقط در Workspace انتخاب‌شده، حفظ local-only/سایر Workspaceها، quarantine برخوردها، حفظ Outbox/conflicts، tombstone و Pull replay از snapshot sequence.
- آزمون‌های کلاینت در Vitest، رفتارهای atomic swap، digest failure، Outbox collision، tombstone، local-only و cross-workspace collision را پوشش می‌دهند.
- آزمون MariaDB، مرز immutable Snapshot، Push پس از boundary، page retry، page order، token mismatch و Pull replay را پوشش می‌دهد. بستهٔ عملیاتی جاری، abort، expiry و membership revocation را نیز به تست MariaDB اضافه می‌کند.
- CI موفق، شواهد اجرای خودکار در محیط موقت است؛ جایگزین پذیرش staging، دستگاه واقعی یا دو دستگاه نیست.

## 2. قواعد ایمنی پیش از staging

1. فقط از API و دیتابیس **staging مجزا و قابل حذف** استفاده شود؛ هیچ‌یک از endpointهای این Runbook روی Production اجرا نشوند.
2. از حساب‌ها، ایمیل‌ها، یادداشت‌ها و دستگاه‌های آزمایشی استفاده شود؛ داده واقعی مشتری یا کاربر وارد نشود.
3. قبل از شروع، نسخه برنامه و API، commit SHA، schema/migration version، origin، TLS، CSP و لاگ‌های سرور ثبت شوند.
4. feature flag عمومی همچنان `VITE_ENABLE_SYNC_ACCOUNT_UI=false` بماند؛ برای staging فقط یک build/configuration آزمایشی و محدود با API آزمایشی استفاده شود. هرگز این تنظیم را برای Production تغییر ندهید.
5. هیچ migration تولیدی، pruning/compaction، پاک‌سازی ledger، زمان‌بندی purge یا انتشار Release در این آزمون انجام نشود.
6. هیچ Snapshot token، access token، refresh token یا credential در گزارش/اسکرین‌شات ثبت نشود.

## 3. توپولوژی آزمایش

- حساب آزمایشی A، مالک Workspace «Alpha» و عضو Workspace «Beta».
- حساب آزمایشی B، عضو Workspace «Alpha» با نقش محدودتر.
- دستگاه A1 و A2 برای حساب A؛ دستگاه B1 برای حساب B.
- حداقل سه یادداشت با شناسه‌های مستقل:
  - یادداشت Alpha که از A1 ایجاد و به A2 می‌رسد.
  - یادداشت Beta که نباید در Alpha دیده یا overwrite شود.
  - یادداشت local-only که تا رضایت/Bootstrap صریح نباید ارسال شود.
- یک یادداشت دارای Outbox pending و یک tombstone برای آزمون conflict و حذف نرم.
- هر دستگاه با نصب تمیز و دیتابیس مستقل؛ از کپی کردن IndexedDB بین دستگاه‌ها خودداری شود.

## 4. سناریوهای پذیرش مرحله‌ای

### A. احراز هویت، عضویت و جداسازی Workspace
1. A1 و A2 با حساب A وارد شوند و فهرست عضویت‌های فعال را دریافت کنند.
2. B1 با حساب B وارد شود.
3. در A1، Alpha انتخاب و Sync برای Alpha به‌صورت آزمایشی opt-in شود؛ Beta به‌صورت مستقل انتخاب/opt-in شود.
4. یادداشت Alpha فقط در Alpha و یادداشت Beta فقط در Beta قرار گیرد.
5. در A2 فقط Alpha فعال شود و بررسی شود هیچ داده Beta به A2 materialize نمی‌شود.
6. انتظار: server membership authority باقی بماند؛ UI selection به‌تنهایی مجوز دسترسی ایجاد نکند.

### B. همگام‌سازی دو دستگاه و Outbox
1. در A1 یک Note جدید و سپس یک ویرایش ایجاد کنید؛ Sync Now را اجرا کنید.
2. A2 همان Workspace را Sync کند.
3. در A2 ویرایش محلی انجام دهید؛ قبل از ارسال، A1 نسخه دیگری را Push کند.
4. Sync A2 را اجرا کنید.
5. انتظار: تعارض به‌صورت صریح ثبت شود؛ داده pending overwrite نشود؛ حل تعارض فقط با انتخاب کاربر و Sync Now بعدی انجام شود.
6. یادداشت‌های Workspace دیگر و local-only در هر دو دستگاه دست‌نخورده بمانند.

### C. Full Snapshot پس از stale cursor
1. فقط در دیتابیس staging، با fixture مورد تأیید تیم، retained floor را جلو ببرید تا cursor دستگاه A2 عمداً stale شود. این کار روی Production ممنوع است.
2. Sync Now در A2 باید پاسخ `409 resync_required` را به مسیر Snapshot هدایت کند.
3. Snapshot باید در صفحات ترتیبی دانلود شود؛ page digest و metadata بررسی شوند.
4. هم‌زمان پس از ثبت Snapshot boundary، از A1 یک Push جدید انجام دهید.
5. پس از commit محلی A2، Pull باید تغییر پس از boundary را replay کند.
6. انتظار: Snapshot فقط داده تا boundary را بازسازی کند؛ تغییر بعد از boundary از دست نرود؛ cursor از مرز معتبر جلوتر نرود.

### D. قطع و وصل شبکه
1. هنگام دریافت Snapshot، شبکه را پس از دریافت حداقل یک صفحه قطع کنید.
2. انتظار: هیچ تغییر جزئی روی Notes زنده یا cursor رخ ندهد؛ staging آن session پاک شود و abort best-effort انجام شود.
3. شبکه را وصل کنید و Sync Now را دوباره اجرا کنید.
4. انتظار: یک session تازه ساخته شود و Snapshot کامل از ابتدا دریافت شود.
5. محدودیت فعلی: token فقط در حافظه است؛ resume پس از reload/restart پشتیبانی نمی‌شود. این رفتار فعلی و آگاهانه است، نه شکست آزمون.

### E. لغو عضویت حین Snapshot
1. B1 به Workspace Alpha دسترسی داشته باشد و Snapshot را شروع کند.
2. از حساب مالک، عضویت B را در staging لغو کنید.
3. B1 دریافت صفحه بعدی یا finish را امتحان کند.
4. انتظار: سرور `workspace_forbidden` برگرداند؛ Snapshot commit نشود؛ داده محلی B1 و cursor آن دست‌نخورده بمانند.

### E2. رقابت واقعی لغو عضویت با Push/Pull در حال اجرا (آزمون خودکار MariaDB)
1. آزمون یک تراکنش مستقل باز می‌کند و ردیف عضویت Workspace را قفل می‌کند.
2. یک پردازش مستقل با نشست معتبر، Pull یا Push را آغاز می‌کند.
3. در حالی که عملیات Sync پشت قفل عضویت منتظر است، تراکنش آزمون وضعیت عضویت را به revoked تغییر داده و commit می‌کند.
4. انتظار: هر دو عملیات Pull و Push باید پس از آزادشدن قفل با `workspace_forbidden` رد شوند؛ هیچ Push پس از commit لغو عضویت ثبت نشود.
5. این آزمون، race بین بررسی مجوز و خواندن/نوشتن داده را پوشش می‌دهد و جایگزین پذیرش staging چنددستگاهی یا آزمون بار نیست.

### F. Tombstone و برخورد شناسه
1. یک Note را در دستگاه A1 soft-delete کنید و Sync کنید.
2. در A2 stale-cursor Snapshot اجرا کنید.
3. انتظار: tombstone در Snapshot به‌صورت Note حذف‌شده حفظ شود و Pull بعد از boundary نیز اعمال شود.
4. برای برخورد شناسه، در A2 یک local-only Note با شناسه برابر یک Note سرور در fixture آزمایشی قرار دهید.
5. انتظار: local-only Note overwrite یا به Workspace دیگر منتقل نشود؛ conflict و Outbox blocked قابل مشاهده و قابل حل باقی بمانند.

### G. Backup/Restore و بازیابی
1. در staging از A2 یک backup رمزگذاری‌شده تهیه کنید.
2. روی یک نصب آزمایشی جداگانه restore کنید.
3. Sync را با حساب/Workspace مجاز دوباره اجرا کنید.
4. انتظار: Notes محلی و scopeها حفظ شوند؛ سرور همچنان membership را بررسی کند؛ Snapshot staging نیمه‌کاره به‌عنوان داده زنده تفسیر نشود.
5. نتیجه، نسخه برنامه، شناسه تست و شواهد بدون token/PII ثبت شوند.

## 5. معیار قبولی

- تمام سناریوهای A تا G اجرا شده و نتیجه/شواهد ثبت شده باشد.
- هیچ cross-workspace leak یا overwrite رخ نداده باشد.
- هیچ local-only، pending/blocked Outbox یا conflict بدون تصمیم صریح کاربر حذف نشده باشد.
- Snapshot فقط پس از اعتبارسنجی کامل و commit اتمیک جایگزین داده زنده شود.
- Push بعد از Snapshot boundary با Pull replay شود.
- لغو عضویت، token نامعتبر، expiry و abort در سرور fail-closed باشند؛ لغو عضویت باید با Push و Pull هم‌زمان نیز serialize شود.
- خطای شبکه یا digest، Notes زنده و cursor را تغییر ندهد.
- هیچ credential یا token در logs، reports یا screenshots افشا نشده باشد.

## 6. مواردی که هنوز اثبات نشده‌اند

- اجرای end-to-end روی API staging واقعی و دو دستگاه فیزیکی.
- آزمون تعاملی Native Credential Store روی OS store واقعی.
- هم‌زمانی واقعی چند Push با materialization Snapshot تحت بار و اندازه‌گیری زمان قفل Workspace.
- restore/replay روی داده staging واقعی و بررسی retention/backup.
- Resume بین restart؛ در حال حاضر session جدید لازم است.
- پاک‌سازی سمت سرور برای Snapshot session/itemهای منقضی یا تکمیل‌شده؛ retention/cleanup job هنوز تعریف/اجرا نشده است.

## 7. ممنوعیت‌های rollout

تا بسته‌شدن معیارهای بالا و گیت‌های Privacy Policy، API origin، CSP، مجوز شبکه پلتفرم، OS-store واقعی و تأیید امنیتی:
- Sync عمومی فعال نشود.
- هیچ Production migration یا deployment انجام نشود.
- retained floor جلو برده نشود و هیچ ledger pruning/compaction اجرا نشود.
- هیچ Snapshot session/item با job دستی یا cron حذف نشود.
- هیچ Release جدیدی صرفاً برای این آزمون ساخته نشود.

## 8. محیط موقت CI (بدون API staging عمومی)

- Workflow با نام `Sync API Integration` در هر اجرای CI یک MariaDB 11.4 موقت و یک PHP HTTP API روی `127.0.0.1` ایجاد می‌کند؛ سرویس فقط در همان runner در دسترس است و پس از پایان job از بین می‌رود.
- ابتدا migrationها و آزمون‌های integration روی MariaDB اجرا می‌شوند؛ سپس آزمون HTTP از مسیر واقعی `server/public/index.php`، سلامت اتصال DB، پاسخ 404، JSON نامعتبر و رد درخواست‌های بدون احراز هویت برای Push/Pull/Snapshot را بررسی می‌کند.
- این محیط، «staging عمومی» یا endpoint قابل اتصال از گوشی نیست و هیچ آدرس یا credential دائمی ندارد. این کار پوشش HTTP واقعی را به CI اضافه می‌کند، اما آزمون دو دستگاه فیزیکی، Native Credential Store، TLS/CSP روی دامنه واقعی یا تجربه کاربری Sync را اثبات نمی‌کند.
- برای آزمون چنددستگاهی همچنان باید یک محیط میزبانی‌شده و ایزوله (مثلاً زیر دامنه staging روی هاست مستقل) فراهم شود؛ Production و `psqh.ir` نباید به‌عنوان محیط آزمایش استفاده شوند.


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
