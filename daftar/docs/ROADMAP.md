# نقشه راه اجرایی DaftarKar

- آخرین بازبینی: 2026-12-12
- مرجع کد: مخزن payamsystem/DaftarKar-Private، شاخه main
- مبنای وضعیت کد: commit `de90065dba32002e5a08d9e0db39e7485c29ecb8`؛ Run #287 / `48957624532` برای این SHA موفق؛ شواهد زنده Releases و گزارش نصب واقعی Linux در 2026-12-12
- وضعیت سند: نقشه راه جاری؛ بخش‌های تاریخی قدیمی که با این سند تعارض داشته‌اند از این نسخه حذف شده‌اند. تاریخچه جزئی در CHANGELOG و گزارش‌های ممیزی مستقل نگهداری می‌شود.

## 1. قواعد قطعی توسعه و انتشار

1. فقط main شاخه دائمی توسعه است. شاخه development و شاخه‌های دائمی پلتفرمی منسوخ‌اند و نباید دوباره مبنای توسعه شوند.
2. مخزن عمداً public است و باید public باقی بماند.
3. تغییرات عادی در commitهای کوچک روی main انجام می‌شوند. PR فقط وقتی لازم است که تغییر از مسیر دیگری وارد شود یا بازبینی مستقل ارزش واقعی داشته باشد.
4. هر پلتفرم release track و نسخه مستقل دارد. هر build/release باید به SHA کامل و تغییرناپذیر pin شود؛ به‌روزرسانی main به‌تنهایی پلتفرم‌ها را Sync نمی‌کند.
5. ساخت artifact، تست CI، انتشار GitHub Release و نصب روی دستگاه چهار نتیجه متفاوت‌اند و جداگانه گزارش می‌شوند.
6. workflow دستی فقط برای یک پلتفرم در هر بار اجرا شود. concurrency فعلی اجراهای main را در یک گروه قرار می‌دهد و اجرای جدید می‌تواند اجرای قبلی را لغو کند.
7. هیچ ادعای تکمیل مرحله بدون شواهد دقیق سورس، CI، artifact یا تست نصب ثبت نمی‌شود.
8. هیچ تغییری به upstream عمومی Tigerir43/DaftarKar ارسال نمی‌شود.
9. تا پایان ممیزی write-path و طراحی قرارداد، Module Registry اجرایی یا Sync شبکه‌ای گسترده پیاده‌سازی نمی‌شود.

## 2. چشم‌انداز محصول

یک برنامه کسب‌وکار شخصی با معماری Modular Monolith، رابط فارسی/RTL، ذخیره‌سازی محلی و قابلیت کار آفلاین، در شش خروجی Web/PWA، Windows، Linux، macOS، Android و iOS؛ همراه با Sync دوطرفه امن بین دستگاه‌ها و Backend سازگار با cPanel.

**وضعیت واقعی فعلی:** برنامه در حالت Local-first کار می‌کند، اما Sync چنددستگاهی عملیاتی نیست. زیرساخت اولیه Dexie/Outbox وجود دارد، ولی Serviceهای اصلی هنوز به Outbox متصل نشده‌اند و Backend/API شبکه‌ای در محصول پیاده‌سازی نشده است.

## 3. نقشه وضعیت جاری

| حوزه | وضعیت واقعی | گام بعد |
|---|---|---|
| Git و سیاست شاخه | main تنها شاخه دائمی مورد توافق؛ ۱۸ شاخه قدیمی هنوز در GitHub موجودند | پاک‌سازی فیزیکی شاخه‌های قدیمی فقط پس از کنترل نهایی؛ ابزار فعلی امکان حذف ref ندارد |
| CI مشترک | classifier و shared checks روی Run #271 موفق | حفظ fail-closed و پایش اجرای پلتفرم‌ها |
| Web | web/v1.0.0 منتشر؛ Release فعلی immutable=false | اجرای Web build برای اعتبارسنجی ZIP تک‌فایلی cPanel؛ سپس نسخه بعدی با SHA جدید |
| Windows | windows/v1.0.0 منتشر و immutable=true؛ installer و packaged-app E2E موفق | آزمون نصب/ارتقا روی دستگاه واقعی و حفظ مسیر نسخه‌های بعد |
| Linux | linux/v1.0.0 منتشر و immutable=true؛ Run #280 موفق؛ AppImage و DEB و Debian smoke test موفق؛ مالک نصب و persistence پس از بستن/بازکردن را روی دستگاه واقعی تأیید کرد | ثبت توزیع و نوع بسته، آزمون ارتقا و اجرای روزمره روی توزیع‌های هدف |
| Android | APK و emulator CI قبلاً موفق؛ نسخه پیکربندی‌شده موبایل 1.1.2 | اثبات signing production؛ سپس Release مستقل |
| macOS | Universal DMG در CI ساخته شده؛ unsigned و بدون notarization | امضا و notarization واقعی |
| iOS | build/install/launch روی Simulator موفق | build و signing دستگاه واقعی؛ IPA و مسیر TestFlight/App Store |
| ممیزی ماژولار | AST graph موفق؛ ماتریس Read/Write و مرزبندی ماژول‌ها هنوز کامل نیست | تکمیل consumer inventory، ownership و قرارداد Essential/Optional |
| Sync محلی | Dexie schema v2 و executeLocalCommand موجود؛ Serviceهای تجاری به آن متصل نیستند | Notes pilot با commandهای واقعی و remote apply مستقل |

## 4. ترتیب اجرای کارها

### مرحله A — تکمیل ممیزی معماری و داده (اولویت فعلی)
1. اجرای اولیه و اعتبارسنجی ابزار AST جدید برای تمام Dexie read/writeها، direct accessها، dynamic table access و transaction scopeها؛ سپس رفع false positive/negativeهای کشف‌شده.
2. اتصال هر یک از ۳۰ جدول به selectorهای Store، Domain consumerها، route/page/componentها و actionهای write.
3. بررسی دقیق reset/backup/trash از نظر atomicity، rollback و recovery.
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
