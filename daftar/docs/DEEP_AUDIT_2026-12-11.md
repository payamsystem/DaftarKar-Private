# ممیزی کلی وضعیت پروژه — 2026-12-11

- مخزن مرجع: `payamsystem/DaftarKar-Private`
- commit مبنا: `2c7a3fac8dbed87a9b54c59f08864f48cf4bf38a`
- شاخه‌های `main` و `development`: یکسان، ahead=0 و behind=0
- دامنه این دور: وضعیت Git/CI، زیرساخت Sync محلی، مسیرهای نوشتن Serviceها، schema/backup و خروجی‌های پلتفرمی.
- نوع بررسی: خواندن مستقیم سورس و GitHub Actions؛ این سند به‌تنهایی ادعای تست runtime محلی یا Sync واقعی ندارد.

## 1. وضعیت Git و CI تأییدشده

- PR #14 با صفر فایل تغییرکرده صرفاً برای همگام‌سازی تاریخچه ادغام شد.
- Merge commit: `2c7a3fac8dbed87a9b54c59f08864f48cf4bf38a`.
- شاخه `development` با fast-forward امن به همین commit منتقل شد؛ force update انجام نشد.
- Run `48751704843` (Run #129) پنج Job موفق داشت:
  1. Classify changed files
  2. Typecheck · lint · unit · browser E2E · web build
  3. Windows installer + packaged-app E2E
  4. Rust tests · Android APK
  5. Install and run on an Android emulator
- Job طبقه‌بندی تغییرات، هر ۱۰ سناریوی تست `classify-ci-changes.test.mjs` را اجرا کرد و موفق شد.
- در Job verify، مراحل typecheck، AST module audit، lint، npm test، Playwright browser E2E و web build همگی success بودند.
- این Run تأییدکنندهٔ همین commit و مسیرهای Windows/Android است؛ به‌معنی تست Linux/macOS/iOS یا Sync شبکه‌ای نیست.

## 2. Sync محلی — شواهد سورس

### موجود است
- `daftar/src/sync/commands.ts`: تابع `executeLocalCommand` تغییر محلی را با درج Outbox در یک تراکنش Dexie اجرا می‌کند.
- فهرست جدول‌های تراکنش از `input.tables` به‌علاوهٔ `sync_outbox` ساخته می‌شود؛ مسئولیت اعلام تمام جدول‌های کسب‌وکار لمس‌شده بر عهدهٔ فراخواننده است.
- payload، base revision و dependencyها پیش از تراکنش اعتبارسنجی می‌شوند.
- `daftar/src/sync/__tests__/commands.test.ts` پنج سناریو را پوشش می‌دهد: موفقیت، rollback خطای mutation، شناسهٔ عملیات تکراری، payload چرخه‌ای و revision/dependency نامعتبر.
- `daftar/src/db/db.ts` در Dexie version 2 چهار جدول `sync_state`, `sync_outbox`, `sync_conflicts`, `sync_tombstones` را اضافه می‌کند؛ migration قبلی version 1 جدا نگه داشته شده است.

### هنوز عملیاتی نیست
- در ۱۰ فایل Service کسب‌وکار بررسی‌شده، callsite برای `executeLocalCommand` یا نوشتن مستقیم در جداول Sync پیدا نشد.
- بنابراین helper اتمیک فعلاً زیرساخت آزمایشی/محلی است و mutationهای معمول برنامه را به Outbox متصل نمی‌کند.
- در کد بررسی‌شده dispatcher شبکه‌ای، Push/Pull API، remote apply، cursor advancement، retry scheduler یا conflict resolver وجود ندارد.
- جداول conflict و tombstone schema/type دارند، اما مسیر اجرایی ثبت/حل تعارض و ثبت حذف هنوز وصل نشده است.
- `SyncOutboxOperation` وضعیت‌های `pending` و `blocked` و فیلدهای attempts/nextAttemptAt دارد؛ مصرف‌کننده‌ای برای پردازش آن در محصول پیدا نشد.
- مدل‌های اصلی کسب‌وکار فعلاً revision سروری/محلی پایدار ندارند؛ پروتکل revision-based تا افزودن metadata و قرارداد سرور قابل اجرا نیست.
- device identity و workspace context واقعی هنوز پیاده‌سازی نشده‌اند.

**نتیجه:** نباید Sync دوطرفه یا چنددستگاهی را قابلیت آمادهٔ محصول معرفی کرد. پیش از اتصال Serviceها باید commandهای دامنه‌ای، جدول‌های تراکنش، payload versioning، رفتار delete/restore و عملیات remote-apply مشخص شوند.

## 3. DB schema و Backup

- Dexie schema در `db.ts` نسخهٔ 1 و 2 دارد؛ نسخهٔ 2 جداول Sync را اضافه کرده و نسخهٔ 1 نباید بازنویسی شود.
- ثابت `DB_SCHEMA_VERSION = 1` در همان فایل توسط `services/backup.ts` برای فیلد `schemaVersion` فایل پشتیبان استفاده می‌شود؛ این ثابت در عمل نسخهٔ فرمت Backup است، نه شمارهٔ migration داخلی Dexie.
- بنابراین اختلاف عدد 1 با Dexie version 2 به‌تنهایی باگ migration اثبات‌شده نیست؛ اما نام `DB_SCHEMA_VERSION` مبهم است و باید در تغییر مستقل و همراه تست سازگاری به نامی مانند `BACKUP_SCHEMA_VERSION` تبدیل یا صریحاً مستند شود.
- `DATA_TABLES` داده‌های کسب‌وکار و `notification_state` را برای Backup/reset فهرست می‌کند؛ جدول‌های Sync، `backup_history` و `snapshots` در آن نیستند.
- در ماتریس موجودیت‌ها، `notification_state` Device Local طبقه‌بندی شده است؛ حضور آن در Backup محلی لزوماً به‌معنی Workspace Sync نیست و این دو سیاست باید جدا بمانند.

## 4. پلتفرم‌ها و Backend

- سورس مشترک React/TypeScript، Vite، Dexie/IndexedDB و Tauri 2 است.
- `platform/env.ts` فعلاً browser، Android و desktop shell را از هم تشخیص می‌دهد؛ Linux و macOS به‌عنوان هدف‌های جداگانه تشخیص داده نمی‌شوند.
- `tauri.conf.json` هدف بسته‌بندی دسکتاپ NSIS را مشخص می‌کند.
- workflow فعلی فقط jobهای اختصاصی Windows و Android دارد؛ job ساخت/نصب Linux، macOS یا iOS در آن وجود ندارد.
- در ریشهٔ مخزن، سورس Backend PHP/MySQL قابل مشاهده نیست؛ معماری PHP REST روی cPanel هنوز طرح هدف است، نه سرویس عملیاتی.
- در نتیجه Web، Windows و Android مسیر CI قابل‌مشاهده دارند؛ Linux/macOS/iOS و Backend/cPanel هنوز به پیاده‌سازی و آزمون پذیرش نیاز دارند.

## 5. ریسک‌ها و کارهای بعدی

| اولویت | کار | شرط شروع |
|---|---|---|
| P0 | تثبیت قرارداد command و اتصال pilot Notes | مشخص‌شدن workspace/device identity و payload version |
| P0 | طراحی remote apply بدون تولید Outbox مجدد | تست idempotency و تراکنش pull/cursor |
| P1 | tombstone و restore semantics | ماتریس حذف/restore برای همهٔ موجودیت‌ها |
| P1 | ممیزی نهایی read/write و transaction scope | تکمیل UI consumerها و direct DB access scan |
| P1 | تعیین تکلیف revision و نام‌گذاری نسخهٔ Backup | تست migration و سازگاری Backup قدیمی |
| P1 | پیاده‌سازی Backend PHP REST/MySQL سازگار با cPanel | قرارداد API و مدل امنیتی workspace/device |
| P2 | تکمیل Linux/macOS/iOS | runner، signing، packaging و تست نصب واقعی |
| P2 | محافظت شاخه‌ها و required checks | تعیین دقیق status checkهای اجباری پس از تثبیت نام Jobها |

## 6. محدودیت این ممیزی

- این دور، بازبینی ایستای سورس و وضعیت CI است؛ تست دستی روی دستگاه‌های کاربر انجام نشده است.
- ممیزی کامل تمام read consumerهای UI، تمام edge caseهای Backup/Restore و تمام پلتفرم‌ها هنوز بسته نشده است.
- هیچ runtime code یا schema در این مرحله تغییر نکرده است.

## 7. یافته‌های جزئی‌تر مسیرهای نوشتن — بازبینی مستقیم Serviceها

این موارد با خواندن مجدد کد فعلی `main` تأیید شدند. آن‌ها الزاماً به معنی خرابی فعلی داده نیستند؛ ریسک اصلی در توقف بین مراحل، اجرای هم‌زمان چند tab و آماده‌سازی برای Sync است.

### F2-01 — حذف Category و پاک‌سازی تنظیمات در یک تراکنش نیست

در `services/settings.ts::deleteCategory`:
- `categoryUsage` هشت جدول را بیرون از تراکنش بررسی می‌کند.
- در مسیر استفاده‌شده، archive با تراکنش فقط روی `categories` انجام می‌شود.
- در مسیر بدون استفاده، category حذف می‌شود و سپس `app_settings` جداگانه خوانده و در صورت لزوم اصلاح می‌شود.
- بنابراین بررسی usage، حذف/آرشیو و پاک‌سازی default categoryها اتمیک نیستند؛ هم‌زمانی یا توقف بین مراحل می‌تواند race یا تنظیمات stale ایجاد کند.

**اصلاح پیشنهادی:** transaction واحد شامل `categories`، `app_settings` و تمام جدول‌های usage؛ خواندن usage و تصمیم delete/archive داخل همان transaction.

### F2-02 — به‌روزرسانی Reminder طرح اقساط پس از commit انجام می‌شود

در `services/obligations.ts`:
- `updateInstallmentPlan` طرح و اقساط را در transaction تغییر می‌دهد، اما `syncPlanReminder` پس از پایان transaction اجرا می‌شود.
- `updateInstallmentDueDate` خواندن قسط، تغییر تاریخ و sync یادآوری را در transaction مشترک قرار نمی‌دهد.
- `payInstallment` پرداخت را از مسیر `createTransaction` ثبت می‌کند و سپس Reminder را جداگانه sync می‌کند.
- اگر مرحلهٔ sync یادآوری شکست بخورد یا برنامه بین دو مرحله متوقف شود، Reminder می‌تواند از قسط بعدی عقب بماند.

**نکته مثبت:** در `updateObligation` و `updateProject`، تغییر Reminder مرتبط در transaction دامنه قرار گرفته است؛ این الگو برای مسیر اقساط باید مبنا قرار گیرد.

### F2-03 — تبدیل Idea به Project/Task یک command اتمیک واحد نیست

در `services/content.ts`:
- تبدیل ابتدا Idea را خارج از transaction می‌خواند.
- Project یا Task از Service مستقل و transaction خودش ساخته می‌شود.
- سپس Idea جداگانه به شناسهٔ خروجی متصل و status آن تغییر می‌کند.
- در تبدیل به Project، activity log نیز مرحله‌ای جداگانه است.

**اثر:** شکست پس از ساخت Project/Task و پیش از اتصال Idea می‌تواند موجودیت یتیم بسازد؛ retry ممکن است موجودیت تکراری ایجاد کند. برای Sync، تبدیل باید یک command چندجدولی با یک operation ID باشد.

### F2-04 — ایجاد Note و Activity Log هم‌مرز نیستند

در `services/content.ts::createNote`:
- اعتبارسنجی category/customer/project/idea قبل از write و خارج از transaction انجام می‌شود.
- Note ابتدا درج می‌شود؛ اگر به Project متصل باشد، Activity Log در فراخوانی جداگانه درج می‌شود.
- در صورت شکست log، Note باقی می‌ماند اما تاریخچهٔ مرتبط ثبت نمی‌شود.

**نکته مثبت:** مسیر `projects.ts::addProjectNote` ایجاد Note و Activity Log را در یک transaction انجام می‌دهد؛ دو مسیر ایجاد Note باید از نظر قرارداد و رفتار یکسان شوند.

### F2-05 — اعتبارسنجی و درج Idea/AI Tool اتمیک نیست

- `createIdea` دسته را در `validateIdea` می‌خواند و سپس Idea را جداگانه درج می‌کند.
- `createAiTool` دسته و URL تکراری را بیرون از transaction بررسی می‌کند و سپس درج می‌کند.
- در schema فعلی برای URL ابزار AI unique index وجود ندارد؛ دو درخواست هم‌زمان می‌توانند از بررسی duplicate عبور کنند.

**اصلاح پیشنهادی:** validation و write در transaction مناسب؛ برای URL، پس از پاک‌سازی duplicateهای موجود و تصمیم درباره soft-delete، unique strategy صریح طراحی شود. افزودن unique index بدون مهاجرت داده ممنوع است.

### F2-06 — شکاف پوشش تست برای همین مسیرها

فایل‌های فعلی Service test شامل `android.test.ts`، `audit.test.ts`، `crm-projects.test.ts`، `finance.test.ts` و `growth-backup.test.ts` هستند. در `audit.test.ts` سناریوهای مالی و `payInstallment` پوشش‌هایی دارند، اما تست مستقیم برای موارد زیر در این اسکن پیدا نشد:
- `deleteCategory`
- `convertIdeaToProject` و `convertIdeaToTask`
- `createAiTool`
- `createNote`
- `updateInstallmentPlan` و `updateInstallmentDueDate`

این‌ها باید قبل از refactor یا اتصال Sync با تست rollback، failure injection و retry تکمیل شوند.

## 8. ترتیب اصلاح پیشنهادی

1. تست‌های regression و failure injection برای Category، Idea conversion، Note logging و Reminder اقساط.
2. ایجاد commandهای اتمیک برای Idea conversion و Note creation؛ یک command باید تمام جدول‌های لمس‌شده را در Outbox ثبت کند.
3. یکپارچه‌سازی Reminder اقساط در transaction مربوط به plan/payment/date.
4. اصلاح Category deletion با check usage داخل transaction.
5. طراحی uniqueness ابزار AI پس از بررسی دادهٔ موجود.
6. تنها پس از تثبیت این مسیرها، Notes به‌عنوان pilot محدود Sync انتخاب شود؛ Finance همچنان آخرین حوزه برای اتصال خواهد بود.

