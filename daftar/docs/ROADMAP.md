# نقشه راه مرحله‌ای DaftarKar

- نسخه سند: 1
- آخرین بازبینی: 2026-12-12
- مرجع: مخزن عمومیِ عمدی `payamsystem/DaftarKar-Private`
- وضعیت: نقشه راه زنده؛ هر تغییر مسیر باید در CHANGELOG و DECISIONS ثبت شود.

## قواعد جاری و لازم‌الاجرا — بازبینی 2026-12-12

این بخش بر هر عبارت قدیمی‌تر و متناقض در تاریخچه همین سند اولویت دارد:

- تنها شاخه دائمی توسعه `main` است؛ هیچ توسعه جدیدی روی `development` یا شاخه پلتفرمی انجام نمی‌شود.
- تمام تغییرات عادی مستقیماً روی `main` و در commitهای کوچک و قابل بازبینی ثبت می‌شوند؛ PR فقط در صورت نیاز واقعی به بازبینی/ادغام از مخزن بیرونی استفاده می‌شود.
- مخزن `payamsystem/DaftarKar-Private` عمداً عمومی است و باید عمومی باقی بماند.
- پلتفرم‌ها release track مستقل دارند؛ هر release به SHA تغییرناپذیر pin می‌شود. هیچ پلتفرمی خودکار به آخرین `main` منتقل نمی‌شود.
- Sync یک پلتفرم فقط با دستور صریح مالک و از طریق workflow دستی انجام می‌شود؛ ساخت artifact به‌تنهایی به معنی انتشار یا Sync نیست.
- سیاست قبلیِ توسعه روی `development` و fast-forward کردن آن پس از Merge، تاریخی و منسوخ است.
- وضعیت واقعی کد و CI بر چک‌باکس‌ها یا متن تاریخی این نقشه راه مقدم است؛ مرحله‌ای که شواهد کامل ندارد باز می‌ماند.

## چشم‌انداز نهایی

ساخت یک برنامه کسب‌وکار شخصی Offline-first با شش خروجی Web، Windows، Linux، macOS، Android و iOS؛ داده محلی قابل اعتماد؛ Sync دوطرفه و امن؛ backend سازگار با cPanel؛ و معماری Modular Monolith با قراردادهای روشن و امکان فعال/غیرفعال‌سازی امن ماژول‌ها.

## قواعد عبور بین مراحل

- مرحله فقط وقتی تکمیل است که معیارهای پذیرش آن ثبت و شواهد تست/بازبینی موجود باشد.
- «طراحی شد»، «کد نوشته شد»، «Commit شد»، «CI موفق شد» و «در main ادغام شد» وضعیت‌های جدا هستند.
- تغییرات جدید فقط روی `main` انجام می‌شوند؛ شاخه `development` دیگر شاخه کاری نیست.
- طبق اجازه دائمی مالک پروژه، PR فقط پس از سبزشدن CI روی head دقیق، قابل Merge بودن و نبود ریسک حل‌نشده، بدون درخواست تأیید مجدد ادغام می‌شود؛ در صورت شکست تست/تعارض/ریسک داده، Merge متوقف می‌ماند.
- تا پیش از اتمام توسعه و بازبینی، تست دستی از کاربر درخواست نمی‌شود.
- هیچ تغییری به upstream عمومی `Tigerir43/DaftarKar` ارسال نمی‌شود.

## تاریخچه مراحل و نقاط عطف گذشته

| نقطه عطف | خروجی | وضعیت |
|---|---|---|
| پایه پروژه | کدبیس React/TypeScript/Vite، Dexie/IndexedDB و Tauri 2 برای Web/Desktop/Android | موجود در سورس؛ ممیزی کامل همه پلتفرم‌ها ادامه دارد |
| Sync-1 / PR #1 | افزودن جداول داخلی Sync با Dexie schema v2 و تست schema | ادغام‌شده؛ `b140d1b` |
| Sync-2 / PR #2 | اصلاح تست Dexie query و خطای TypeScript مربوط به `.count()` | ادغام‌شده؛ `364d8cd` |
| Android CI / PR #3 | پاک‌سازی فضای runner و اجرای workflow اندروید روی PR | ادغام‌شده؛ `489934f` |
| Android emulator / PR #4 | تغییر emulator به AOSP کم‌مصرف و تثبیت تست دستگاه | ادغام‌شده؛ `1e023f9`؛ ۱۴ تست device/emulator در گزارش همان مرحله موفق |
| Sync command / PR #5 | helper اتمیک `executeLocalCommand` و تست rollback/validation | ادغام‌شده؛ `163db5f`؛ CI ویندوز و اندروید PR موفق |
| مستندات و ممیزی / PR #6 | README، فهرست مستندات، وضعیت، نقشه راه، تاریخچه، مالکیت داده، گراف وابستگی، اصلاح workflowها و رفع باگ Trash | ادغام‌شده؛ Merge commit `c84a8af`; Windows Run `48026475225` و Android Run `48026475331` روی head نهایی موفق |
| ممیزی AST / PR #7 | ممیزی تفصیلی ماژولار، ابزار AST و اصلاح مستندات بر اساس خروجی واقعی | ادغام‌شده؛ Merge commit `85fb3ed490255b52a1b19e140c8672aabb726af0`; Windows و Android checks روی head نهایی سبز |

SHA کامل و شرح هر نقطه عطف در [CHANGELOG.md](CHANGELOG.md) ثبت شده است.

## مرحله ۱ — پاک‌سازی مستندات و ممیزی معماری ماژولار

**وضعیت: در حال انجام**

### هدف
قبل از refactor یا ساخت Registry، مرزهای واقعی کد، مالکیت داده‌ها و وابستگی‌ها را بفهمیم تا تغییر معماری باعث شکستن قابلیت‌های موجود نشود.

### کارهای انجام‌شده
- [x] فهرست مرکزی مستندات
- [x] بازنویسی ساختار README و اصلاح triggerهای workflow
- [x] ثبت وضعیت پروژه و نقشه راه اولیه
- [x] ممیزی اولیه route، navigation، store، database و services
- [x] پیشنهاد مرزبندی و Module Contract
- [x] PR #6 ادغام شد؛ Windows و Android CI روی head نهایی هر دو موفق شدند؛ شاخه‌های main/development همگام شدند

### کارهای باقی‌مانده
- [x] مرور دور دوم importهای مستقیم Serviceها و Domainهای تجمیعی؛ گراف شواهدی به‌روز شد
- [x] ابزار AST import graph با TypeScript compiler API ساخته و به Windows/Android CI متصل شد؛ نتیجه خروجی در PR #7 ادغام‌شده ثبت شده است
- [x] استخراج AST importها بین ۱۵۸ فایل TS/TSX، شامل type-only/dynamic/re-export و cycle detection؛ CI روی head PR #7 بدون parse error، unresolved import یا runtime cycle موفق شد
- [x] تطبیق اولیه ۳۰ جدول با schema، FKها، DATA_TABLES و store mirror
- [ ] تکمیل ماتریس read/write و page consumers برای تمام جدول‌ها
- [x] ممیزی اولیه delete/restore/purge و عملیات چندجدولی؛ یک باگ حذف ناخواسته orphanهای مستقل در purge مشتری/سرنخ اصلاح و تست رگرسیون شد
- [x] دور دوم مسیرهای حساس تبدیل Idea، پرداخت اقساط/تعهد، تغییر طرح اقساط، Category، Trash/Restore، Growth undo و حذف Channel بررسی شد
- [ ] تکمیل مرور تمام توابع exportشده و edge caseهای باقی‌مانده
- [ ] تصمیم نهایی درباره قابل‌انتقال بودن notification_state در backup/reset (رفتار فعلی بدون تغییر باقی می‌ماند)
- [ ] روشن‌کردن مرز DB schema version و backup compatibility version
- [ ] تصویب پیشنهاد Essential/Optional؛ Dashboard و Calendar به‌عنوان surfaceهای Core، Reminder capability ضروری و providerهای حوزه‌ای اختیاری پیشنهاد شده‌اند
- [ ] تصویب شناسه ثابت ماژول‌ها و تصمیم درباره Knowledge در برابر زیرماژول‌های Notes/Ideas/AI Tools
- [ ] نهایی‌سازی قرارداد Module Registry، migration ownership و dependency rules بر اساس یافته‌های دور دوم

### معیار پذیرش مرحله
- تمام جدول‌ها مالک مشخص و مصرف‌کننده‌های شناخته‌شده داشته باشند.
- dependency graph و چرخه‌های احتمالی مستند شوند.
- رفتار Backup/Restore/Trash با مالکیت ماژول‌ها سازگار باشد.
- Essential/Optional و رفتار degraded نماهای تجمیعی تصمیم‌گیری شده باشد.
- قرارداد Registry با شواهد سورس و بدون فرض‌سازی تصویب شود.
- هیچ refactor runtime قبل از این نقطه انجام نشود. گزارش دور دوم در `MODULE_PHASE1_DETAILED_AUDIT.md` مرجع تصمیم‌گیری است.

## مرحله ۲ — تثبیت هسته ماژولار

**وضعیت: آینده؛ شروع نشده**

- [ ] طراحی نهایی Static Module Registry و Manifestهای type-safe
- [ ] ثبت ماژول‌ها بدون تغییر رفتار فعلی (shadow registry)
- [ ] اعتبارسنجی شناسه تکراری، dependency ناشناخته و چرخه وابستگی
- [ ] تعریف APIهای عمومی برای query/read model و commandهای حوزه‌ای
- [ ] انتقال تدریجی route و navigation به Registry
- [ ] تعیین owner برای migrationها با زنجیره مرکزی Dexie
- [ ] تست معماری برای جلوگیری از import داخلی غیرمجاز
- [ ] پیاده‌سازی enable/disable امن بدون حذف داده و با dependency guard
- [ ] حفظ قابلیت‌های عمومی Dashboard/Calendar با providerهای ماژول‌های فعال

### معیار پذیرش
Registry بدون تغییر رفتار قابل مشاهده برنامه کار کند؛ ماژول ضروری خاموش نشود؛ خاموش‌کردن ماژول اختیاری داده را پاک نکند؛ deep-link و jobهای پس‌زمینه نیز کنترل شوند.

## مرحله ۳ — تکمیل زیرساخت محلی Sync و Notes pilot

**وضعیت: آینده؛ شروع نشده**

- [ ] device identity پایدار و تست پایداری آن پس از restart/reinstall
- [ ] workspace context محلی و انتخاب workspace فعال
- [ ] تفکیک روشن داده demo و real در تمام مسیرهای Sync
- [ ] بررسی کامل Notes، Trash/Restore و Backup قبل از تغییر مسیرهای نوشتن
- [ ] اتصال create/update/pin/soft-delete یادداشت به `executeLocalCommand`
- [ ] پشتیبانی از categoryId/customerId/projectId/ideaId اختیاری
- [ ] نگهداری attachment binary به‌صورت device-local در نسخه pilot
- [ ] remote apply مستقل از local command و بدون تولید Outbox
- [ ] تست atomicity، rollback، idempotency، optional references و delete/restore

### معیار پذیرش
Notes روی چند عملیات واقعی Outbox درست بسازد؛ شکست هر mutation، Outbox را هم rollback کند؛ remote apply صف جدید نسازد؛ پیوست‌ها ناخواسته Sync نشوند.

## مرحله ۴ — Backend و API روی cPanel

**وضعیت: آینده؛ شروع نشده**

- [ ] ثبت نسخه واقعی PHP و MySQL/MariaDB و محدودیت‌های هاست
- [ ] طراحی schema سرور با تفکیک user/workspace/membership/device
- [ ] API نسخه‌بندی‌شده PHP REST
- [ ] احراز هویت، session/token rotation و مجوز workspace
- [ ] endpointهای Push/Pull با cursor، revision، idempotency و retry
- [ ] ثبت audit سمت سرور و actor/device
- [ ] rate limit، validation، CSRF/CORS و کنترل دسترسی
- [ ] migration و backup پایگاه داده سرور
- [ ] تست امنیت و بازیابی روی محیط staging

### معیار پذیرش
یک workspace آزمایشی با دستگاه ثبت‌شده بتواند Push/Pull امن و قابل تکرار انجام دهد؛ درخواست تکراری داده مضاعف نسازد و دسترسی خارج از workspace رد شود.

## مرحله ۵ — گسترش Sync حوزه‌ای

**وضعیت: آینده؛ شروع نشده**

ترتیب پیشنهادی:
1. Notes (pilot)
2. Ideas و AI Tools
3. Projects و Tasks
4. CRM
5. Reminders و Growth
6. Advertising
7. Finance و Obligations در آخر

برای هر حوزه باید commandهای چندجدولی، tombstone، restore، revision و قواعد تعارض خودش تعریف و تست شود. داده مالی با last-write-wins عمومی حل نمی‌شود.

### معیار پذیرش
هر حوزه پیش از فعال‌شدن Sync، ماتریس داده، مالکیت، write-path audit، adapter، remote apply و تست تعارض داشته باشد.

## مرحله ۶ — تکمیل شش پلتفرم و انتشار

**وضعیت: آینده؛ شروع نشده**

- [x] Linux AppImage/DEB build و smoke-test در CI روی commit `57c0a6ce1d16baf1a61304691c92544b5195c600`؛ نصب روی توزیع واقعی و انتشار رسمی مستقل هنوز باقی است.
- [ ] macOS build، signing و notarization (پیاده‌سازی نشده)
- [ ] iOS build و signing روی macOS/Xcode (پیاده‌سازی نشده)
- [x] Web/PWA استقرار آزمایشی روی cPanel؛ آزمون چندمرورگری کامل هنوز باقی است
- [ ] آزمون Android روی دستگاه‌های واقعی متنوع (CI emulator جای آزمون واقعی را نمی‌گیرد)
- [ ] آزمون persistence، backup/restore و migration در همه پلتفرم‌ها
- [ ] آزمون offline/reconnect و چنددستگاهی
- [ ] مستندات نصب، به‌روزرسانی، بازیابی و انتشار
- [ ] سیاست نسخه‌بندی و release channel

### معیار پذیرش
برای هر پلتفرم build قابل بازتولید، artifact معتبر، آزمون نصب/ارتقا و آزمون حفظ داده وجود داشته باشد.

## کارهای پیوسته در تمام مراحل

- امنیت و حریم خصوصی
- دسترس‌پذیری و تجربه فارسی/RTL
- کیفیت TypeScript و تست‌ها
- نگهداری اسناد و تاریخچه تصمیمات
- بررسی مجوزها و حفظ MIT License و copyright notices
- کنترل حجم و زمان CI؛ baseline و برنامه بهینه‌سازی در PR مستقل
- حفظ امکان کار آفلاین


## بهینه‌سازی CI — مرحلهٔ اجراشده در PR #8

**وضعیت: انجام‌شده و ادغام‌شده.**

PR [#8 — Optimize CI with shared verification for Windows and Android](https://github.com/payamsystem/DaftarKar-Private/pull/8) با موفقیت ادغام شد.

- Merge commit: `ca6c306bd95282df7a0128a0df6b1ae0e4c722e5`.
- Workflow مشترک `.github/workflows/daftar.yml` اکنون jobهای `verify`، `windows`، `build` و `device` را مدیریت می‌کند.
- بررسی‌های TypeScript، AST، lint، unit، browser E2E و web build فقط یک بار در هر run اجرا می‌شوند.
- Windows و Android پس از verify موازی اجرا می‌شوند؛ emulator پس از APK build اجرا می‌شود.
- Gradle cache فعال شد؛ Rust cache در Android به‌دلیل ریسک فضای دیسک عمداً فعال نشد.
- هیچ suite تستی حذف نشد؛ Windows installer/upgrade و Android APK/emulator حفظ و در CI واقعی موفق شدند.
- زمان Run `48331939874`: verify=5m19s، Windows=8m08s، Android build=17m17s، emulator=7m42s؛ کل elapsed=30m24s.
- baseline تقریبی PR #7: Windows≈15m، Android≈42m. اجرای جدید در این run سریع‌تر تمام شد، اما این مقایسه به صف و cache وابسته است و هنوز اندازه‌گیری چند-run برای نتیجه پایدار لازم است.
- شاخه `development` پس از Merge با fast-forward امن همگام شد؛ `main...development` برابر `identical`، ahead=0، behind=0.

### پیگیری‌های باز پس از PR #8

1. پس از چند run دیگر، cache hit/miss، فضای دیسک و زمان واقعی را مقایسه کن؛ پیش از آن Rust cache اندروید را تغییر نده.
2. انتقال universal APK به post-merge/release را فقط با حفظ کنترل identity/signature و smoke test بررسی کن.
3. required checks مربوط به PR و release را جداگانه بررسی کن؛ تغییر تنظیمات branch protection بدون بررسی مجوز و اثر جانبی انجام نشود.
4. هیچ تستی صرفاً برای کاهش زمان CI حذف نشود.


## فاز دوم ممیزی مالکیت داده و Read/Write — در حال انجام

- وضعیت: PR #10 ادغام شده و CI کامل روی head دقیق موفق بوده است؛ ماتریس ۳۰ جدول همچنان پیش‌نویس مرحله‌ای است و ممیزی کامل نشده است.
- سند: [MODULE_READ_WRITE_MATRIX.md](MODULE_READ_WRITE_MATRIX.md).
- دامنه بررسی‌شده: schema واقعی Dexie، سرویس‌های اصلی، Backup، Store و Sync command helper.
- یافته‌های اولیه: حذف Category با اصلاح app_settings اتمیک نیست؛ برخی تغییرات قسط/پرداخت و Reminder بین چند commit جدا انجام می‌شوند؛ چند validation مرجع و write در transaction مشترک نیست؛ جداول Sync به مسیر end-to-end وصل نشده‌اند؛ notification_state نیازمند بررسی callsite نهایی است.
- موارد تکمیلی: استخراج تمام read consumerهای UI و direct DB access با AST؛ بررسی همه delete/restore/purge؛ ماتریس FK و semantics حذف؛ تست rollback قبل از اصلاح runtime.
- تا تکمیل evidence و قرارداد ownership، Module Registry و Sync API شبکه‌ای ساخته نمی‌شود.


### به‌روزرسانی پس از PR #10 — 2026-12-10
- PR #10 با merge commit `9669fed981602ba0da9239f6cc6c090db8085405` ادغام شد.
- Run #113 / `48415900891` روی head نهایی PR با هر چهار job موفق شد.
- شاخه‌های `main` و `development` با fast-forward امن همگام شدند؛ compare نهایی `identical`، ahead=0، behind=0.
- PR باز باقی‌مانده در بررسی پس از Merge وجود نداشت.
- گام بعد: استخراج کامل read consumerها و دسترسی مستقیم DB با AST، تکمیل FK/delete/restore/Backup matrix و بررسی تمام service exports؛ سپس اولویت‌بندی اصلاحات کوچک با تست rollback.


## بهینه‌سازی CI مبتنی بر مسیر — نسخه دوم

- [x] ساخت شاخه تازه از main فعلی و کنارگذاشتن شاخه آزمایشی واگرا
- [x] حذف path filter در سطح Workflow برای جلوگیری از Pending ماندن Checkها
- [x] افزودن classifier مبتنی بر diff واقعی با رفتار fail-closed
- [x] افزودن unit test برای سناریوهای اصلی طبقه‌بندی
- [x] حفظ verify مشترک و شرطی‌کردن ساخت Windows/Android بر اساس مسیر تغییر
- [ ] اجرای PR و تأیید YAML و همه jobها در GitHub Actions
- [ ] اجرای/تأیید سناریوهای docs-only، Android-only، Desktop-only و shared
- [ ] ثبت زمان واقعی و میزان jobهای Skip شده در مقایسه با اجرای کامل

قاعده: تا قبل از سبز شدن CI و تأیید سناریوها، این بهینه‌سازی عملیاتی/نهایی محسوب نمی‌شود.

---

## بازبینی مسیر پس از PR #14 — 2026-12-11

- [x] PR #14 برای همگام‌سازی تاریخچه ادغام شد؛ commit `2c7a3fac8dbed87a9b54c59f08864f48cf4bf38a`.
- [x] شاخه `development` با fast-forward امن همگام شد؛ main و development برابر هستند.
- [x] Run #129 روی classifier، verify، Windows، Android build و Android emulator موفق شد.
- [ ] ممیزی read/write و transaction scope تمام Serviceها و UI consumerها تکمیل شود.
- [ ] قرارداد command و Outbox با Notes pilot به‌صورت محدود و تست‌شده پیاده شود؛ اتصال Finance تا تکمیل قرارداد و تست‌های مالی ممنوع بماند.
- [ ] remote apply، cursor، retry، idempotency سمت سرور و conflict handling طراحی و سپس پیاده‌سازی شوند.
- [ ] Backend PHP REST/MySQL روی cPanel ساخته و با مجوز workspace/device آزموده شود.
- [ ] Linux، macOS و iOS دارای build، signing، نصب و آزمون واقعی شوند؛ صرفاً build مشترک کافی نیست.
- [ ] نام‌گذاری Backup schema version از Dexie migration version روشن و با تست سازگاری فایل‌های قدیمی تثبیت شود.

**مرحله جاری همچنان ممیزی و تثبیت معماری است؛ Sync شبکه‌ای و Module Registry نباید پیش از بسته‌شدن معیارهای ممیزی به‌عنوان قابلیت آماده اعلام شوند.**

---

## بازبینی مرحله انتشار پلتفرم‌ها — 2026-12-12

- [x] اجرای واقعی Workflow دستی و اعتبارسنجی ورودی‌های انتشار.
- [x] ساخت و انتشار رسمی Web v1.0.0 از SHA 92d11e53ea0cd3030667f24cef9058682f81f813 همراه checksum و metadata.
- [x] ساخت، نصب و اجرای iOS Simulator در CI؛ این مورد فقط Simulator validation است، نه IPA یا App Store.
- [ ] ساخت و انتشار مستقل Windows از SHA انتخابی.
- [ ] ساخت تازه و انتشار مستقل Linux از SHA انتخابی؛ موفقیت قدیمی Run #167 به‌تنهایی Release فعلی نیست.
- [ ] اثبات signing production و سپس انتشار Android.
- [ ] تکمیل signing/notarization برای macOS؛ تا آن زمان انتشار عمومی ممنوع.
- [ ] iOS device build/signing و مسیر TestFlight/App Store.
- [ ] تطبیق SHA استقرار cPanel با Release وب؛ انتشار GitHub به‌تنهایی اثبات نمی‌کند دامنهٔ فعلی همان build را اجرا می‌کند.

**یادآوری:** Sync شبکه‌ای و Backend cPanel هنوز پیاده‌سازی نشده‌اند؛ موفقیت Release وب یا Simulator به‌معنی تکمیل قابلیت Sync یا ادغام عملیاتی همه پلتفرم‌ها نیست.


## Gate امنیت انتشار — immutability مخزن

- [ ] فعال‌سازی GitHub Repository Settings → Releases → Enable release immutability.
- [ ] تأیید مقدار immutable=true روی اولین Release جدید پس از فعال‌سازی.
- [ ] تا پیش از تأیید این تنظیم، انتشار رسمی Windows/Linux/Android انجام نشود؛ فقط artifact آزمایشی مجاز است.
- [x] ثبت اینکه web/v1.0.0 منتشر شده اما API آن immutable=false گزارش می‌کند؛ این Release با فعال‌سازی بعدی retroactively قفل نخواهد شد.
