# نقشه راه اجرایی DaftarKar

- آخرین بازبینی: 2026-12-12
- مرجع کد: مخزن payamsystem/DaftarKar-Private، شاخه main
- مبنای ممیزی فنی: commit `e74fd33f3118e1ed90b38ca4f929144d935e76e5` و Run #290؛ این شناسه‌ها مبنای تاریخی ممیزی‌اند، نه HEAD فعلی مخزن.
- وضعیت Git هنگام بازبینی: `main` روی `62c092b7bc17515d575b6466203dc4ef80baaef7`؛ PR #25 از شاخه `branding/payamsystem-license-transition` باز و Draft است و تغییرات پیشنهادی هویت/مجوز هنوز در main اعمال نشده‌اند.
- آخرین HEAD شاخه PR پیش از این commit مستنداتی: `88c49630ed93e9182b1dbccfbf7c1dbdac7ab2c6`. Runهای خودکار #311 و #312 در آخرین بررسی به‌ترتیب in_progress و pending بودند؛ این بازبینی هیچ تست یا build دستی را آغاز نکرده است.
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
| Git و سیاست شاخه | main تنها شاخه دائمی؛ هشت شاخه قدیمی پس از مقایسه با main حذف شده‌اند؛ سه شاخه موضوعی/PR باقی مانده‌اند | تغییرات شاخه حریم خصوصی در PR #26 و تغییرات هویت/مجوز در PR #25 در انتظار بازبینی‌اند؛ هیچ‌کدام هنوز merge نشده‌اند |
| CI مشترک | Run #290: Shared checks، AST Dexie audit، lint، unit، browser E2E، Web و ZIP، Windows/Linux/macOS موفق؛ Run #292 docs-only موفق | iOS Simulator و Android emulator و Release در #290 لغو شدند؛ برای تأیید همه پلتفرم‌ها اجرای کامل مستقل لازم است |
| Web | web/v1.0.0 منتشر؛ Run #289 ساخت ZIP واحد cPanel را موفق اعتبارسنجی کرد؛ Release موجود immutable=false | فعال‌سازی release immutability در تنظیمات GitHub پیش از انتشار بعدی؛ تطبیق استقرار دامنه با SHA |
| Windows | windows/v1.0.0 منتشر؛ Run #289 نصب، E2E و نصب روی نسخه موجود با حفظ داده را موفق گذراند | آزمون دستی روی دستگاه مالک و انتخاب بسته MSIX برای Microsoft Store |
| Linux | linux/v1.0.0 منتشر و immutable=true؛ Run #280 موفق؛ AppImage و DEB و Debian smoke test موفق؛ مالک نصب و persistence پس از بستن/بازکردن را روی دستگاه واقعی تأیید کرد | ثبت توزیع و نوع بسته، آزمون ارتقا و اجرای روزمره روی توزیع‌های هدف |
| Android | APK و emulator CI در Run #289 موفق؛ شناسه `ir.daftar.mobile`، نسخه 1.1.2 و targetSdk 37 | خواندن گواهی خروجی و اثبات تطبیق با کلید production؛ سپس AAB/APK فروشگاهی و Release مستقل |
| macOS | Universal DMG در Run #289 ساخته شده؛ unsigned و بدون notarization | Developer ID signing، Hardened Runtime، notarization؛ یا مسیر جداگانه Mac App Store با Sandbox |
| iOS | build/install/launch روی Simulator در Run #289 موفق؛ IPA تولید نشده | Apple Team، signing/provisioning، archive/export IPA و آزمون دستگاه واقعی؛ سپس TestFlight/App Store |
| ممیزی ماژولار | AST graph موفق؛ ماتریس Read/Write و مرزبندی ماژول‌ها هنوز کامل نیست | تکمیل consumer inventory، ownership و قرارداد Essential/Optional |
| Sync محلی | Dexie schema v2 و executeLocalCommand موجود؛ Serviceهای تجاری به آن متصل نیستند | Notes pilot با commandهای واقعی و remote apply مستقل |

## 4. ترتیب اجرای کارها

### مرحله A — تکمیل ممیزی معماری و داده (اولویت فعلی)
1. ابزار AST در Run #290 برای ۱۶۱ فایل و ۳۰ جدول اجرا شد؛ ۰ متد ناشناخته و ۰ parse error داشت. ۳۳ dynamic/indexed access گزارش شد که بخش زیادی از آن‌ها bounded به DATA_TABLES/SYNCED/TrashTable/REFERENCES هستند؛ بهبود تفکیک bounded از unbounded و بررسی دستی موارد باقی‌مانده ادامه یابد.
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


## 6. ممیزی فنی و چک‌لیست آمادگی فروشگاه‌ها — 2026-12-12

### دروازه‌های مشترک
- [ ] سیاست حریم خصوصی عمومی با HTTPS، بدون نیاز به ورود، منتشر شود. متن درون‌برنامه‌ای فعلی در `src/pages/about/Privacy.tsx` تاریخ `2026-10-16` دارد و صریحاً بر مبنای Android نوشته شده؛ برای Web/Desktop و فرم‌های فروشگاه کافی نیست.
- [ ] اطلاعات ناشر، راه تماس پشتیبانی، وب‌سایت، توضیح محصول، آیکون، تصاویر واقعی و metadata فارسی/انگلیسی آماده شود.
- [ ] مجوزهای هر artifact نهایی از manifest همان پلتفرم استخراج و با فرم‌های Privacy/Data Safety تطبیق داده شود؛ ادعای «بدون اینترنت» فقط برای Android و با توجه به manifest واقعی همان نسخه مطرح شود.
- [ ] ممیزی مجوز تمام وابستگی‌های npm و Cargo، فونت‌ها، آیکون‌ها و دارایی‌ها تکمیل؛ THIRD_PARTY_NOTICES و SBOM نسخه‌دار تولید شود.
- [ ] محدوده حقوق کد پروژه و اجزای شخص ثالث مستند شود؛ پیشنهاد AGPL-3.0-or-later برای کد متعلق به پروژه در PR #25 قرار دارد، اما تا ادغام PR مجوز main همچنان MIT است. مجوزهای قبلی MIT و مجوزهای مستقل ثالث باید حفظ شوند.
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

- [ ] متن Privacy درون‌برنامه‌ای فعلی صریحاً Android-specific است و تاریخ 2026-10-16 دارد؛ ادعاهای «فقط روی همین گوشی»، «هیچ اطلاعاتی به هیچ سروری نمی‌رود» و «فقط مجوز اعلان» را نمی‌توان بدون تفکیک پلتفرم برای Web/Desktop/iOS تعمیم داد.
- [ ] صفحه About نیز در حال حاضر ادعای عمومی «فقط روی همین دستگاه» و «هیچ سروری» دارد؛ باید همراه Privacy اصلاح شود تا رفتار Web/PWA و درخواست‌های میزبانی را درست تفکیک کند.
- [ ] iOS فقط Simulator build دارد؛ entitlementها، permissionها، رفتار document picker و نصب روی دستگاه واقعی هنوز اعتبارسنجی نشده‌اند. برای iOS نباید ادعای privacy/permission نهایی ثبت شود.
- [ ] هنوز URL عمومی HTTPS برای Privacy Policy منتشر و قابل دسترس بودن آن تأیید نشده است. صفحه داخل برنامه به‌تنهایی جای URL عمومی فروشگاه‌ها را نمی‌گیرد.
- [ ] مالک دامنه psqh.ir را برای پروژه تعیین کرده است. در شاخه PR #25 مقدار توسعه‌دهنده، وب‌سایت و تست‌های وابسته به Payam System و psqh.ir تغییر کرده‌اند؛ در main این تغییر تا ادغام PR مؤثر نیست. صرف مالکیت دامنه به معنی آماده بودن URL سیاست حریم خصوصی نیست.
- [ ] ممیزی مجوزها و SDKهای ثالث برای همه dependencyهای npm/Cargo و دارایی‌ها هنوز کامل نیست؛ نتیجه جست‌وجوی محدود dependencyها جای SBOM کامل را نمی‌گیرد.

### گام اجرایی بعدی

1. تغییر هویت توسعه‌دهنده به Payam System و دامنه psqh.ir در PR #25 آماده بازبینی است؛ پس از تصمیم مالک درباره ادغام و سپس با اجازه صریح شروع تست، تست‌های unit و mobile E2E وابسته اجرا شوند.
2. متن Privacy و About را به تفکیک Browser/PWA، Windows/Linux/macOS، Android و iOS بازنویسی کن؛ ادعاهای iOS تا آزمون دستگاه واقعی مشروط بمانند.
3. یک صفحه عمومی HTTPS برای Privacy Policy در بخش DaftarKar روی psqh.ir منتشر و URL نهایی را از مرورگر عمومی بررسی کن؛ تا آن زمان فیلد privacy URL فروشگاه‌ها باز بماند.
4. پس از تثبیت متن، ادعاها را به Data Safety/Privacy Nutrition Labels و فرم‌های هر Store نگاشت کن.
5. SBOM و license inventory مستقل npm/Cargo را تکمیل کن.

**محدوده این بازبینی:** در این مرحله هیچ کد، نسخه، تنظیم پلتفرم، tag، artifact یا Release تغییر نکرده است. فقط مستندات ممیزی به‌روزرسانی می‌شوند.
