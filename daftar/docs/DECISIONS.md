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

### D-010 — گردش‌کار GitHub و شاخه توسعه واحد
- وضعیت: پذیرفته‌شده و لازم‌الاجرا
- تصمیم:
  - مخزن فعال `payamsystem/DaftarKar-Private` است و عمداً public باقی می‌ماند.
  - تنها شاخه دائمی توسعه `main` است؛ شاخه‌های قدیمی پس از ممیزی قابل حذف‌اند و شاخه توسعه موازی نگهداری نمی‌شود.
  - تمام تغییرات جدید فقط روی `main` انجام می‌شوند؛ برای پلتفرم‌ها شاخه توسعه جدا ساخته نمی‌شود.
  - هر پلتفرم release track مستقل و SHA انتشار immutable دارد.
  - هیچ پلتفرمی خودکار با main به‌روز نمی‌شود؛ Sync هر پلتفرم فقط با درخواست صریح مالک انجام می‌شود.
  - artifact آزمایشی، Release رسمی و Sync پلتفرم سه رویداد جدا هستند.
- دلیل: جلوگیری از واگرایی شاخه‌ها و جلوگیری از تغییر ناخواسته نسخه‌های نصب‌شده/منتشرشده پلتفرم‌ها.
- پیامد: workflow باید پلتفرم و source SHA را صریح بگیرد؛ Release رسمی فقط با درخواست صریح و پس از موفقیت تست‌های همان پلتفرم انجام می‌شود.
- محدودیت اجرایی فعلی: اتصال GitHub موجود عملیات حذف ref و dispatch دستی را expose نمی‌کند؛ این محدودیت ابزار است، نه مجوز حساب.
- مرجع: `PLATFORM_RELEASE_POLICY.md`, `ROADMAP.md`, `PROJECT_STATUS.md`.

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
- وضعیت: تصویب و پیاده‌سازی شد؛ تصمیم اجرایی در D-022 ثبت شده است.
- مرجع مالکیت فیلدها: D-016؛ مرجع سیاست Backup: D-022.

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

## ADR-2026-12-20 — قرارداد محصول و مرزهای ماژولار نسخه شخصی

- وضعیت: **تصویب‌شده برای معماری و محصول محلی؛ پیاده‌سازی runtime منوط به تکمیل KAN-16 است.**
- دامنه: نسخه شخصی، local-first و offline-first؛ هیچ تصمیم این ADR مجوز فعال‌سازی Sync شبکه‌ای یا انتقال خودکار داده نیست.

### تصمیم‌های نهایی P-001 تا P-005

#### D-012 — Essential و Optional
- Core runtime، ذخیره‌سازی محلی، تنظیمات دستگاه، Backup/Restore، Trash و Reminder capability ضروری‌اند و قابل غیرفعال‌سازی نیستند.
- Dashboard و Calendar سطح‌های تجمیعی Core هستند؛ همیشه در دسترس می‌مانند، اما محتوای آن‌ها فقط از providerهای ماژول‌های فعال تشکیل می‌شود. نبود provider باید به empty/degraded state سالم منجر شود، نه خطا.
- Finance، CRM، Work، Growth، Advertising، Knowledge و Reports ماژول‌های دامنه‌ای اختیاری‌اند. غیرفعال‌سازی آن‌ها فقط دسترسی و اجرای قابلیت را متوقف می‌کند؛ داده، schema، تاریخچه و Backup حذف نمی‌شوند.
- دلیل: برنامه شخصی باید هسته سبک و پایدار داشته باشد، بدون آنکه داده کاربر با خاموش‌کردن یک حوزه از بین برود.

#### D-013 — مرز ماژول Knowledge
- Notes، Ideas و AI Tools در نسخه نخست یک ماژول knowledge با سه سرویس داخلی مستقل می‌مانند.
- فعال/غیرفعال‌سازی در سطح کل Knowledge انجام می‌شود؛ جداسازی مستقل سه سرویس به آینده موکول است و تا آن زمان نباید dependency یا migration جداگانه برای آن‌ها ساخته شود.
- دلیل: اشتراک دسته‌بندی و ارجاع‌های Notes/Ideas به پروژه و تسک، هزینه جداسازی زودهنگام را توجیه نمی‌کند.

#### D-014 — Category taxonomy و namespace
- جدول categories زیرساخت مشترک Core باقی می‌ماند؛ مالکیت نوع‌ها (kind) در manifest ماژول ثبت می‌شود.
- namespace منطقی هر دسته از نگاشت ثابت kind به moduleId به دست می‌آید؛ شناسه و داده فعلی دسته‌ها تغییر نمی‌کند و در نسخه فعلی ستون یا migration جدیدی برای moduleId اضافه نمی‌شود.
- ثبت kind ناشناخته یا kind متعلق به ماژول غیرفعال برای ایجاد/ویرایش جدید باید توسط قرارداد ماژول رد شود؛ خواندن و حفظ داده تاریخی همچنان مجاز است.
- دلیل: حفظ سازگاری Backup و نصب‌های موجود و جلوگیری از categoryهای یتیم.

#### D-015 — سیاست Backup برای notification_state
- notification_state داده device-local است و در Backup قابل‌انتقال بین دستگاه‌ها صادر نمی‌شود؛ وضعیت خوانده‌شدن/نمایش اعلان‌ها روی دستگاه مقصد از نو ساخته می‌شود.
- در Restore نیز داده notification_state فایل ورودی اعمال نمی‌شود و وضعیت محلی دستگاه مقصد حفظ/بازسازی می‌شود.
- تا زمان تغییر نسخه Backup، validator باید با فایل‌های قدیمی سازگار بماند؛ حذف کلید از فایل قدیمی نباید باعث حذف داده تجاری شود.
- دلیل: انتقال وضعیت اعلان یک دستگاه به دستگاه دیگر تجربه نادرست و اطلاعات غیرضروری ایجاد می‌کند.

#### D-016 — تفکیک مفهومی app_settings
- فیلدهای workspace-scoped: currencyLabel، reminders و advertisingCategoryId.
- فیلدهای device preferences: theme، digitStyle، dateFormat، density، fontScale، systemNotifications و onboardingDismissed.
- فیلدهای پیش‌فرض ورود اطلاعات (defaultAccountId، defaultIncomeCategoryId، defaultExpenseCategoryId) در نسخه شخصی device-local می‌مانند تا هر دستگاه بتواند پیش‌فرض متفاوت داشته باشد.
- این تفکیک فعلاً قراردادی/مفهومی است؛ schema فعلی و رکورد app_settings دست‌نخورده می‌ماند. مهاجرت فیزیکی فقط با mapping کامل، Dexie upgrade، سازگاری Backup قدیمی و تست حفظ داده مجاز است.
- دلیل: جلوگیری از Sync ناخواسته ترجیحات نمایش و جلوگیری از شکستن نصب‌های موجود.

### تصمیم‌های تکمیلی P-006 تا P-011

#### D-017 — استفاده محلی بدون حساب
- برنامه در حالت شخصی بدون ثبت‌نام، ورود، اتصال Workspace یا اینترنت باید کامل کار کند.
- هر قابلیت شبکه‌ای آینده opt-in مستقل و شفاف است؛ هیچ داده محلی بدون انتخاب صریح کاربر ارسال نمی‌شود. فعال‌سازی حساب یا Sync نباید شرط استفاده از Finance، CRM، Work، Notes یا Backup محلی شود.

#### D-018 — جداسازی Demo و داده واقعی
- Demo باید در پایگاه داده/فضای ذخیره‌سازی جدا اجرا شود؛ ورود یا خروج از Demo نباید داده واقعی را seed، پاک یا overwrite کند.
- پاک‌سازی Demo فقط دیتابیس Demo را هدف می‌گیرد. مهاجرت داده واقعی به Workspace یا cloud از این تصمیم نتیجه نمی‌شود.

#### D-019 — سیاست Backup محلی
- Backup رمزگذاری‌شده با گذرواژه، مسیر پیشنهادی و ترجیحی برای جابه‌جایی/نگهداری داده حساس است؛ فایل رمزگذاری‌نشده فقط با هشدار روشن درباره حساسیت داده و مسئولیت نگهداری در دسترس می‌ماند.
- گذرواژه Backup قابل بازیابی از طرف برنامه نیست؛ پیش از Restore اعتبارسنجی کامل انجام می‌شود و فایل نامعتبر نباید هیچ write یا snapshot جانبی ایجاد کند.
- Backup محلی هیچ‌گاه خودکار به سرور، فضای ابری یا سرویس ثالث بارگذاری نمی‌شود.

#### D-020 — فایل‌ها و پیوست‌ها
- فایل و پیوست در نسخه شخصی device-local می‌ماند؛ ثبت metadata/link به‌تنهایی به معنی انتقال باینری نیست.
- Backup باید صریحاً اعلام کند کدام پیوست‌ها واقعاً داخل فایل پشتیبان‌اند و کدام فقط ارجاع محلی‌اند؛ Restore نباید لینک شکسته را به‌عنوان فایل بازیابی‌شده نمایش دهد.
- انتقال فایل بین دستگاه‌ها یا ذخیره‌سازی سروری خارج از دامنه این مرحله است و به قرارداد جداگانه حجم، مجوز، حذف و Backup نیاز دارد.

#### D-021 — حریم خصوصی و telemetry
- داده‌های دامنه، متن Notes، اطلاعات مشتری و داده مالی در telemetry یا log ارسال نمی‌شوند.
- telemetry شبکه‌ای خاموش/غایب است مگر با رضایت مستقل و قابل لغو؛ خطاهای محلی باید تا حد امکان بدون payload حساس ثبت شوند.
- هیچ انتقال داده، اتصال حساب یا فعال‌سازی Sync از طریق پیش‌فرض پنهان انجام نمی‌شود.

#### D-022 — سیاست قابل‌انتقال app_settings در Backup (تصویب‌شده: 2026-12-21)
- رکورد فیزیکی `app_settings` فعلاً یکپارچه می‌ماند؛ این تصمیم migration یا تغییر schema Dexie نیست.
- فقط فیلدهای workspace-scoped شامل `currencyLabel`، `reminders` و `advertisingCategoryId` از Backup صادر و در Replace/Merge اعمال می‌شوند.
- فیلدهای device-local شامل `theme`، `digitStyle`، `dateFormat`، `density`، `fontScale`، `systemNotifications`، `onboardingDismissed` و پیش‌فرض‌های `defaultAccountId`، `defaultIncomeCategoryId`، `defaultExpenseCategoryId` هرگز از فایل ورودی روی دستگاه مقصد اعمال نمی‌شوند.
- برای حفظ سازگاری ساختاری فایل، کلیدهای قدیمی device-local در خروجی با مقادیر خنثی/تهی serialize می‌شوند؛ هیچ مقدار واقعی دستگاه صادر نمی‌شود. نسخه Backup به 3 افزایش یافت؛ نسخه‌های 1 و 2 همچنان پذیرفته می‌شوند اما مقادیر محلی داخل آن‌ها نادیده گرفته و به کاربر هشدار داده می‌شود.
- Replace ترجیحات مقصد را حفظ می‌کند و پیش‌فرض‌های حساب/دسته را با نام حساب و ترکیب نوع+نام دسته به رکوردهای بازیابی‌شده نگاشت می‌کند؛ اگر مورد متناظر وجود نداشته باشد، pointer تهی می‌شود.
- Merge فیلدهای workspace را اعمال می‌کند و شناسه‌های پیش‌فرض و ترجیحات دستگاه مقصد را بدون تغییر نگه می‌دارد. Snapshotهای داخلی نیز همین مرز portable را رعایت می‌کنند.
- تغییرات با round-trip رمزگذاری‌شده، legacy schema-v2، mapping پیش‌فرض‌ها و Merge بین‌دستگاهی آزموده می‌شوند.

### گیت‌های پیاده‌سازی
- این ADR تصمیم‌های محصولی را می‌بندد اما مالکیت write، تمام read consumerها، transactionها، FK/delete/restore و invariants سی جدول را اثبات نمی‌کند.
- تا تکمیل KAN-16، Module Registry اجرایی، تغییر schema، جابه‌جایی داده یا refactor گسترده ممنوع است.
- پس از KAN-16، KAN-32 باید ابتدا manifest و registry سایه‌ای بدون تغییر رفتار بسازد؛ سپس validation graph و boundary tests؛ و در پایان انتقال تدریجی route/navigation/provider و enable/disable غیرمخرب را انجام دهد.
- هیچ بخش این ADR انتشار GitHub Release را متوقف نمی‌کند. انتشار در فروشگاه‌های نرم‌افزاری فعلاً متوقف است؛ GitHub Releases و دانلود عمومی از مخزن طبق دستور مالک فعال می‌ماند.
