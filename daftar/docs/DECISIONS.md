# دفتر تصمیمات معماری و محصول DaftarKar

این سند دفتر ثبت تصمیمات است؛ وضعیت هر تصمیم صریحاً مشخص می‌شود تا پیشنهاد، تصمیم پذیرفته‌شده و قابلیت پیاده‌سازی‌شده با هم اشتباه نشوند. تصمیم جدید باید تاریخ، دلیل، پیامد و اسناد مرتبط داشته باشد.

## تصمیم‌های پذیرفته‌شده

### D-001 — کدبیس چندپلتفرمی واحد
- وضعیت: پذیرفته‌شده
- تصمیم: یک کدبیس مشترک برای Web/PWA، Windows، Linux، macOS، Android و iOS هدف‌گذاری می‌شود.
- دلیل: حفظ رفتار و منطق دامنه مشترک و کاهش پراکندگی نگهداری.
- پیامد: adapterهای platform-specific باید پشت مرز مشخص بمانند؛ پشتیبانی هر پلتفرم تا زمان build/test واقعی، «تأییدشده» تلقی نمی‌شود.
- مرجع: `PROJECT_STATUS.md`, `ROADMAP.md`.

### D-002 — Local-first و Offline-first
- وضعیت: پذیرفته‌شده
- تصمیم: داده اصلی روی دستگاه با Dexie/IndexedDB نگهداری می‌شود؛ نبود اینترنت نباید عملیات اصلی را متوقف کند.
- پیامد: Sync باید asynchronous، idempotent و مقاوم به retry باشد؛ UI به شبکه وابستگی مستقیم ندارد.
- مرجع: `ARCHITECTURE_SYNC.md`, `SYNC_PROTOCOL.md`.

### D-003 — Backend سازگار با cPanel
- وضعیت: پذیرفته‌شده
- تصمیم: مسیر Backend هدف PHP REST و MySQL/MariaDB است؛ Node daemon یا WebSocket دائمی پیش‌فرض معماری نیست.
- دلیل: محدودیت و مدل میزبانی موردنظر پروژه.
- پیامد: Push/Pull با HTTP، cursor، revision، idempotency و retry طراحی می‌شود.
- مرجع: `SYNC_PROTOCOL.md`, `ROADMAP.md`.

### D-004 — Modular Monolith به‌جای Runtime Plugin System
- وضعیت: پذیرفته‌شده به‌عنوان جهت معماری
- تصمیم: معماری هدف Modular Monolith با Static Module Registry در زمان build است؛ نصب و اجرای کد افزونه ناشناس در runtime و microfrontend در محدوده فعلی نیست.
- دلیل: مرزبندی و قابلیت enable/disable بدون پیچیدگی و سطح حمله plugin runtime.
- پیامد: manifestها compile-time هستند؛ dependency graph، schema ownership و provider registration باید اعتبارسنجی شوند.
- مرجع: `MODULE_CONTRACT_PROPOSAL.md`, `MODULE_BOUNDARIES.md`.

### D-005 — یک Dexie Database و یک زنجیره Migration مرکزی
- وضعیت: پذیرفته‌شده
- تصمیم: در شروع ماژولار کردن، جدول‌ها و migrationها در یک دیتابیس Dexie و یک زنجیره نسخه مرکزی باقی می‌مانند؛ مالکیت منطقی به هر ماژول تخصیص می‌یابد.
- دلیل: سازگاری و مهاجرت داده نصب‌های موجود.
- پیامد: هر migration باید owner، نسخه مقصد، upgrade test و اثر Backup/Restore داشته باشد.
- مرجع: `MODULE_DATA_OWNERSHIP.md`, `MODULE_CONTRACT_PROPOSAL.md`.

### D-006 — ثبت Outbox با Command صریح، نه Dexie Global Hooks
- وضعیت: پذیرفته‌شده
- تصمیم: تغییر محلی و Outbox در یک transaction از طریق command/repository صریح ثبت می‌شوند؛ Dexie global hooks مسیر عمومی ثبت Sync نیستند.
- دلیل: عملیات چندجدولی، remote apply، backup/defaults و عملیات دامنه‌ای semantics متفاوت دارند.
- پیامد: هر Service mutation باید به command دامنه‌ای نگاشت شود؛ remote apply نباید Outbox بسازد.
- مرجع: `SYNC_WRITE_PATH_AUDIT.md`, `SYNC_PROTOCOL.md`.

### D-007 — داده مالی با Last-Write-Wins عمومی حل نمی‌شود
- وضعیت: پذیرفته‌شده
- تصمیم: Finance و Obligations در مراحل پایانی Sync قرار می‌گیرند و قواعد تعارض دامنه‌ای، revision و اعتبارسنجی سرور لازم دارند.
- دلیل: جلوگیری از از دست رفتن پرداخت، مانده و تاریخچه مالی.
- مرجع: `SYNC_ENTITY_MATRIX.md`, `ROADMAP.md`.

### D-008 — واردکردن Backup پس از فعال‌شدن Sync، workflow مستقل است
- وضعیت: پذیرفته‌شده برای طراحی آینده
- تصمیم: Backup import/merge/wipe نباید به‌صورت CRUD ردیفی کور وارد Outbox شود؛ باید import/bootstrap session کنترل‌شده باشد.
- پیامد: validation، conflict handling و audit باید برای کل session تعریف شوند.
- مرجع: `SYNC_WRITE_PATH_AUDIT.md`, `ARCHITECTURE_SYNC.md`.

### D-009 — محدوده Sync نسخه نخست برای داده‌های اصلی Workspace
- وضعیت: پذیرفته‌شده در اسناد معماری
- تصمیم: Notes و AI tools در محدوده Workspace Sync هستند؛ Activity Log معتبر سمت سرور تولید می‌شود؛ Reminder معنایی مشترک است اما زمان/مجوز اعلان Device Local می‌ماند؛ پیوست‌های باینری در pilot یادداشت‌ها محلی می‌مانند.
- پیامد: داده‌های device-local و workspace باید از هم جدا شوند.
- مرجع: `SYNC_ENTITY_MATRIX.md`, `SYNC_SCOPE_AND_PLATFORM_AUDIT.md`.

### D-010 — گردش‌کار GitHub خصوصی
- وضعیت: پذیرفته‌شده
- تصمیم: توسعه فقط در `payamsystem/DaftarKar-Private` انجام می‌شود؛ تغییرات روی `development` و از طریق PR به `main` می‌روند. upstream عمومی `Tigerir43/DaftarKar` نباید تغییر کند.
- تصمیم Merge: مالک پروژه اجازه دائمی داده است که PR پس از موفقیت CI روی head دقیق، قابل Merge بودن و نبود ریسک حل‌نشده، بدون درخواست اجازه مجدد ادغام شود.
- پیامد: CI ناموفق، تعارض یا خطر داده مانع Merge است؛ پس از Merge شاخه development با Fast-forward امن همگام می‌شود.
- مرجع: `CHANGELOG.md`, `ROADMAP.md`.

## پیشنهادهای در انتظار تصویب مالک محصول

### P-001 — Essential و Optional
- وضعیت: پیشنهاد؛ هنوز تصویب نشده
- پیشنهاد: Core runtime و Reminder capability همیشه فعال باشند؛ Dashboard و Calendar به‌عنوان surfaceهای اصلی Core باقی بمانند؛ Finance، CRM، Work، Growth، Advertising، Knowledge و Reports قابلیت غیرفعال‌سازی امن داشته باشند.
- دلیل: Dashboard و Calendar مالک داده نیستند و باید با providerهای فعال کار کنند؛ Reminder capability برای سررسیدها و اعلان‌ها نقش عمومی دارد.
- نیاز به تصمیم: آیا Dashboard/Calendar/Reminders در نسخه محصول همیشه اجباری باشند؟

### P-002 — مرز Knowledge
- وضعیت: پیشنهاد؛ هنوز تصویب نشده
- پیشنهاد نسخه اول: یک ماژول Knowledge با سه سرویس داخلی مستقل (Notes، Ideas و AI Tools)؛ مرزها برای تفکیک احتمالی آینده حفظ شوند.
- نیاز به تصمیم: آیا این سه مورد جداگانه قابل فعال/غیرفعال‌سازی باشند؟

### P-003 — Category Taxonomy
- وضعیت: پیشنهاد؛ هنوز تصویب نشده
- پیشنهاد: جدول مشترک categories در Core بماند، اما هر ماژول category kindهای خود را از طریق manifest ثبت کند.
- نیاز به تصمیم: آیا category namespace بر اساس module id تعریف شود؟

### P-004 — Backup portability برای notification_state
- وضعیت: نیازمند تصمیم
- مسئله: `notification_state` در ماتریس Sync، Device Local است اما در `DATA_TABLES` و Backup فعلی قرار دارد.
- گزینه پیشنهادی: از Backup قابل انتقال بین دستگاه‌ها خارج شود یا در export با policy صریح و قابل انتخاب مدیریت شود.
- تا زمان تصمیم: رفتار فعلی کد تغییر نمی‌کند.

### P-005 — تفکیک app_settings
- وضعیت: پیشنهاد
- پیشنهاد: تنظیمات ترکیبی فعلی به workspace settings و device preferences تفکیک مفهومی شود؛ migration فیزیکی فقط پس از mapping کامل فیلدها.
- مرجع: `SYNC_ENTITY_MATRIX.md`.

## قواعد تغییر تصمیم

- تصمیم پذیرفته‌شده فقط با ADR جدید و ذکر دلیل تغییر می‌کند؛ متن تاریخی حذف نمی‌شود.
- پیشنهادها تا تصویب صریح، مجوز پیاده‌سازی destructive یا migration نیستند.
- هر تغییر تصمیم باید به `PROJECT_STATUS.md`, `ROADMAP.md` و اسناد دامنه‌ای مرتبط منعکس شود.


### D-011 — اجرای بررسی‌های مشترک CI فقط یک بار
- وضعیت: پذیرفته‌شده، پیاده‌سازی‌شده و ادغام‌شده در PR #8.
- تصمیم: بررسی‌های مشترک TypeScript شامل typecheck، AST audit، lint، unit، browser E2E و web build در یک job واحد اجرا شوند؛ jobهای Windows و Android پس از موفقیت آن به‌صورت موازی اجرا شوند.
- دلیل: این مراحل در دو workflow جداگانه تکرار می‌شدند و baseline تقریبی PR #7 برابر Windows حدود ۱۵ دقیقه و Android حدود ۴۲ دقیقه بود.
- پیامد: یک workflow ارکستراتور مسئول verify و دو مسیر پلتفرمی است؛ Android emulator فقط پس از build و upload artifact اجرا می‌شود.
- محدودیت: npm install همچنان در jobهای platform که به Tauri/Playwright نیاز دارند باقی می‌ماند؛ انتقال node_modules به‌صورت artifact بدون اندازه‌گیری توجیه نشده است.
- مرجع: `CI_OPTIMIZATION.md`, `PROJECT_STATUS.md`.

### P-006 — بهینه‌سازی زمان و هزینه GitHub Actions
- وضعیت: بخش اصلی پیشنهاد در PR #8 اجرا و Merge شد؛ موارد باقیمانده برای ارزیابی مرحله‌ای باز هستند.
- شواهد baseline: اجرای PR #7، Windows run `48045938744` حدود ۱۵ دقیقه و Android run `48045938609` حدود ۴۲ دقیقه.
- اجرای تکمیل‌شده در PR #8: ادغام دو workflow در یک orchestrator، اجرای job مشترک verify فقط یک بار، وابستگی jobهای Windows/Android به verify و فعال‌سازی Gradle cache در Android. Merge commit: `ca6c306bd95282df7a0128a0df6b1ae0e4c722e5`.
- حفظ پوشش: Windows installer/install/run/persistence/backup/restore/upgrade و Android universal/debug APK، identity/signature، release smoke و emulator suite حذف نمی‌شوند.
- Rust cache در Android فعلاً اضافه نمی‌شود؛ سابقه فشار فضای دیسک و شکست post-job cache finalization باید قبل از هر تغییر مجدد با داده بررسی شود.
- تفکیک APK تست PR از universal/release و تغییر required status checks به مرحله بعد موکول شده؛ این PR ابتدا خط لوله مشترک را تثبیت می‌کند.
- اندازه‌گیری Run `48331939874`: verify=5m19s، Windows=8m08s، Android build=17m17s، emulator=7m42s؛ کل elapsed=30m24s. این یک اجرای منفرد است و نتیجه پایدار نیازمند چند run دیگر است؛ cache hit/miss از داده فعلی اثبات نشده است.
- کارهای باقیمانده: ارزیابی انتقال universal APK به release، بررسی required checks و سنجش cache/disk در چند run دیگر.
- قاعده: پوشش تست صرفاً برای سبز یا سریع شدن workflow حذف نمی‌شود.
- مرجع: `CI_OPTIMIZATION.md`, `ROADMAP.md`, `PROJECT_STATUS.md`, `CHANGELOG.md`.



### P-007 — ممیزی Read/Write و مرز مالکیت جدول‌ها پیش از Module Registry
- وضعیت: تصمیم اجرایی برای ادامه ممیزی؛ قرارداد مالکیت نهایی هنوز تصویب نشده است.
- هر ۳۰ جدول Dexie باید مالک write، read consumerهای production، transaction scope، foreign-key/delete semantics، Backup و Sync classification مستند داشته باشند.
- صرف داشتن type/schema یا قرار گرفتن در DATA_TABLES به معنی Sync عملیاتی نیست.
- پیش از تکمیل ماتریس و تست rollback، refactor گسترده، Module Registry runtime یا اتصال سرویس‌ها به Outbox انجام نمی‌شود.
- یافته‌های اولیه و شواهد در `MODULE_READ_WRITE_MATRIX.md` نگهداری می‌شوند.
- اصلاحات runtime در PRهای مستقل و با تست‌های regression/rollback انجام خواهند شد.


### P-008 — ثبت PR #10 و همگام‌سازی شاخه‌ها
- PR #10 با موفقیت ادغام شد؛ merge commit `9669fed981602ba0da9239f6cc6c090db8085405`.
- چهار job از CI روی head دقیق PR موفق شدند؛ Run #113 / `48415900891`.
- `development` فقط با fast-forward امن و expected SHA قبلی به merge commit منتقل شد؛ force push/update انجام نشد.
- compare نهایی main و development برابر identical با ahead=0 و behind=0 است.
- تا پایان ممیزی Read/Write، ساخت Module Registry و Sync API شبکه‌ای متوقف می‌ماند.

### D-012 — طبقه‌بندی محافظه‌کارانه CI بر اساس فایل‌های تغییرکرده

- وضعیت: تصمیم اجرایی پذیرفته‌شده؛ پیاده‌سازی در انتظار CI و Merge.
- تصمیم: jobهای CI بر اساس diff واقعی دسته‌بندی شوند؛ docs-only فقط بررسی مستندات، Android-only بدون Windows، و Desktop-E2E-only بدون Android اجرا شود.
- تصمیم تکمیلی: push روی development فقط verify مشترک را اجرا کند؛ PR به main اعتبارسنجی پلتفرم‌ها را انجام دهد. push روی main همچنان artifactهای انتشار از جمله Android signed build را حفظ می‌کند.
- ایمنی: تغییرات مشترک، dependencyها، تنظیمات عمومی، Workflowها، diff نامعتبر و workflow_dispatch به اجرای کامل fail-closed منتهی می‌شوند.
- دلیل: جلوگیری از مصرف runner برای jobهای بی‌ارتباط، بدون حذف تست یا تضعیف بررسی کد مشترک.
- پیامد: jobهای اصلی نام قبلی خود را حفظ می‌کنند؛ skipped jobها باید در CI واقعی و با توجه به required checks بررسی شوند.
- مرجع: `CI_OPTIMIZATION.md`.
