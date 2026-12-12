# نقشه راه اجرایی DaftarKar

- آخرین بازبینی: 2026-12-12
- مرجع کد: مخزن payamsystem/DaftarKar-Private، شاخه main
- مبنای وضعیت کد: commit `7332c47d042c51f1cafad6ba0bca65657149f339`؛ شواهد زنده GitHub Actions و Releases و گزارش نصب واقعی Linux در 2026-12-12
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
| Linux | <badge>linux/v1.0.0 منتشر و immutable=true</badge>؛ Run #280 موفق؛ AppImage و DEB و Debian smoke test موفق؛ مالک نصب و persistence پس از بستن/بازکردن را روی دستگاه واقعی تأیید کرد | ثبت توزیع و نوع بسته، آزمون ارتقا و اجرای روزمره روی توزیع‌های هدف |
| Android | APK و emulator CI قبلاً موفق؛ نسخه پیکربندی‌شده موبایل 1.1.2 | اثبات signing production؛ سپس Release مستقل |
| macOS | Universal DMG در CI ساخته شده؛ unsigned و بدون notarization | امضا و notarization واقعی |
| iOS | build/install/launch روی Simulator موفق | build و signing دستگاه واقعی؛ IPA و مسیر TestFlight/App Store |
| ممیزی ماژولار | AST graph موفق؛ ماتریس Read/Write و مرزبندی ماژول‌ها هنوز کامل نیست | تکمیل consumer inventory، ownership و قرارداد Essential/Optional |
| Sync محلی | Dexie schema v2 و executeLocalCommand موجود؛ Serviceهای تجاری به آن متصل نیستند | Notes pilot با commandهای واقعی و remote apply مستقل |
| Backend | PHP REST و MySQL/MariaDB هنوز ساخته نشده‌اند | بررسی محدودیت هاست و طراحی auth/workspace/device |
| Sync شبکه‌ای | Push/Pull، retry، idempotency و conflict resolution عملیاتی نیست | فقط پس از تکمیل pilot محلی و Backend |
| استقرار cPanel | کاربر تست‌های دستی Web را روی دامنه آزمایشی گزارش کرده؛ SHA دقیق deployment اثبات نشده | دریافت و نصب ZIP حاصل از build تأییدشده و ثبت SHA استقرار |

## 4. فازهای اجرایی

### فاز A — پاک‌سازی اسناد و ممیزی معماری
**وضعیت: در حال انجام؛ این فاز هنوز بسته نیست.**

انجام‌شده:
- [x] AST import graph برای ۱۵۸ فایل TS/TSX؛ بدون parse error، unresolved local import یا runtime cycle در گزارش ابزار.
- [x] تطبیق اولیه ۳۰ جدول Dexie با schema، FKها و store mirror.
- [x] بررسی هدفمند مسیرهای حساس Category، Reminder اقساط، تبدیل Idea/Note و چند مسیر write اتمیک؛ اصلاحات و regression tests در main ثبت شده‌اند.
- [x] گزارش تفصیلی در MODULE_PHASE1_DETAILED_AUDIT.md و ماتریس در MODULE_READ_WRITE_MATRIX.md.

باز:
- [ ] تکمیل read consumers و direct DB access برای همه صفحه‌ها/کامپوننت‌ها.
- [ ] تکمیل مرور تمام service exports و callsiteهای غیرمستقیم.
- [ ] تعیین تکلیف سیاست Backup قابل‌انتقال برای `notification_state` که Device Local از نظر Sync است؛ جدول مصرف فعال UI دارد و فعلاً در `DATA_TABLES`/Backup قرار گرفته است.
- [x] انتقال write وضعیت خواندن اعلان‌ها از UI به `services/notificationState.ts` با تست واحد؛ سیاست Backup قابل‌انتقال همچنان باز است.
- [ ] تفکیک و نام‌گذاری قطعی Dexie schema version و Backup compatibility version.
- [ ] تصویب Essential/Optional، شناسه‌های پایدار ماژول‌ها و مالکیت migrationها.
- [ ] نهایی‌سازی قرارداد Module Registry، dependency rules و رفتار نماهای تجمیعی در حالت خاموش بودن ماژول.

معیار خروج: تمام جدول‌ها مالک و مصرف‌کننده مشخص داشته باشند؛ عملیات چندجدولی، Backup/Restore/Trash و وابستگی‌ها با شواهد کد و تست پوشش داده شوند؛ تصمیم‌های معماری ثبت شوند. تا آن زمان refactor بزرگ runtime متوقف می‌ماند.

### فاز B — تثبیت هسته ماژولار
**وضعیت: شروع نشده؛ وابسته به خروج فاز A.**

- [ ] تعریف Static Module Registry و manifestهای type-safe.
- [ ] افزودن shadow registry بدون تغییر رفتار کاربر.
- [ ] اعتبارسنجی ID تکراری، dependency ناشناخته و cycle.
- [ ] تعریف APIهای عمومی command و read model.
- [ ] انتقال تدریجی route/navigation و contributionهای AppShell.
- [ ] تعریف migration ownership با زنجیره مرکزی Dexie.
- [ ] تست معماری برای جلوگیری از import داخلی غیرمجاز.
- [ ] enable/disable امن بدون حذف داده و با dependency guard.

معیار خروج: Registry بدون تغییر رفتار موجود کار کند؛ خاموش‌کردن ماژول اختیاری داده را پاک نکند و route، deep-link و jobهای پس‌زمینه را کنترل کند.

### فاز C — Sync محلی و Notes pilot
**وضعیت: زیرساخت پایه موجود؛ pilot عملیاتی شروع نشده است.**

موجود:
- Dexie schema version 2 با sync_state، sync_outbox، sync_conflicts و sync_tombstones.
- executeLocalCommand برای mutation محلی و درج Outbox در یک transaction.
- تست‌های helper برای success، rollback، duplicate operation و validation.

باز:
- [ ] device identity پایدار و workspace context واقعی.
- [ ] تفکیک کامل demo data از real data در مسیرهای Sync.
- [ ] ممیزی نهایی Notes، Trash/Restore و Backup.
- [ ] اتصال create/update/pin/soft-delete یادداشت به commandهای Outbox.
- [ ] پشتیبانی و اعتبارسنجی referenceهای اختیاری.
- [ ] remote apply مستقل از local command و بدون تولید Outbox.
- [ ] idempotency و تست delete/restore و rollback در مسیرهای واقعی.
- [ ] پیوست‌ها در pilot به‌صورت device-local باقی بمانند، مگر تصمیم جداگانه ثبت شود.

معیار خروج: عملیات واقعی Notes Outbox صحیح بسازد؛ شکست mutation و Outbox با هم rollback شوند؛ remote apply صف جدید نسازد؛ داده و پیوست ناخواسته منتقل نشوند.

### فاز D — Backend امن روی cPanel
**وضعیت: شروع نشده؛ طراحی پیشنهادی موجود است، پیاده‌سازی عملیاتی وجود ندارد.**

- [ ] ثبت نسخه واقعی PHP و MySQL/MariaDB و محدودیت‌های هاست.
- [ ] طراحی users، workspaces، memberships، devices و sessions.
- [ ] PHP REST API نسخه‌بندی‌شده.
- [ ] احراز هویت، session/token rotation و مجوز workspace.
- [ ] Push/Pull با cursor، revision، idempotency و retry.
- [ ] audit log، rate limit، validation، CSRF/CORS و کنترل دسترسی.
- [ ] migration و backup پایگاه داده سرور.
- [ ] تست امنیت و بازیابی روی staging.

معیار خروج: یک workspace و دستگاه ثبت‌شده بتوانند Push/Pull امن و تکرارپذیر انجام دهند؛ درخواست تکراری داده مضاعف نسازد و دسترسی غیرمجاز رد شود.

### فاز E — گسترش Sync حوزه‌ای
**وضعیت: آینده؛ تا اثبات Notes pilot شروع نشود.**

ترتیب پیشنهادی:
1. Notes
2. Ideas و AI Tools
3. Projects و Tasks
4. CRM
5. Reminders و Growth
6. Advertising
7. Finance و Obligations در آخر

هر حوزه نیازمند commandهای دامنه‌ای، ownership، tombstone، restore، revision، remote apply و تست تعارض مستقل است. داده مالی با last-write-wins عمومی حل نمی‌شود.

### فاز F — تکمیل پلتفرم‌ها و انتشار قابل اتکا
**وضعیت: در حال انجام؛ هیچ‌گاه صرفاً با build CI بسته نمی‌شود.**

- [x] Web v1.0.0 و Windows v1.0.0 منتشر شده‌اند.
- [ ] اعتبارسنجی ZIP جدید Web و تطبیق SHA استقرار cPanel.
- [x] انتشار Linux v1.0.0 و تأیید assetها/checksum/immutability در Run #280.
- [x] آزمون پایه واقعی توسط مالک: نصب، اجرای برنامه، ایجاد یادداشت، بستن کامل، اجرای مجدد و ماندگاری یادداشت.
- [ ] ثبت توزیع/نسخه سیستم‌عامل و نوع بسته؛ آزمون ارتقا و سازگاری توزیع‌های هدف.
- [ ] Android production signing و Release.
- [ ] macOS signing و notarization.
- [ ] iOS device build/signing و مسیر انتشار.
- [ ] تست نصب، ارتقا، persistence، backup/restore و offline/reconnect روی دستگاه واقعی هر پلتفرم.
- [ ] آزمون چنددستگاهی پس از آماده‌شدن Sync واقعی.

## 5. سیاست CI و Release

- Workflow اصلی: .github/workflows/daftar.yml
- تغییرات push روی main با classifier مبتنی بر diff دسته‌بندی می‌شوند؛ خطای classifier باید به full validation منجر شود.
- workflow_dispatch یک پلتفرم را با source_ref کامل ۴۰ کاراکتری انتخاب می‌کند؛ source باید در main موجود باشد.
- publish_release=false فقط artifact آزمایشی تولید می‌کند.
- Releaseهای Web/Windows/Linux/Android مستقل‌اند؛ macOS به‌دلیل نبود signing/notarization و iOS به‌دلیل Simulator-only بودن فعلاً Release عمومی ندارند.
- برای Release روی commit قدیمی که workflow آن با default branch تفاوت دارد، workflow از secret مخزن RELEASE_TOKEN استفاده می‌کند. کارکرد این secret در انتشار موفق Linux در Run #280 اثبات شد.
- هر Run دستی را جداگانه اجرا کن؛ concurrency فعلی می‌تواند Run قبلی main را لغو کند.
- immutability باید از API Release با immutable=true تأیید شود. Windows v1.0.0 و Linux v1.0.0 این شرط را دارند؛ Web v1.0.0 ندارد و retroactive هم قفل نمی‌شود.

## 6. موانع و ریسک‌های اصلی

1. Sync چنددستگاهی هنوز قابلیت محصول نیست؛ معرفی آن به‌عنوان قابلیت آماده ممنوع.
2. ممیزی Read/Write و قرارداد ماژول‌ها کامل نشده؛ refactor بزرگ می‌تواند داده یا جریان‌های موجود را بشکند.
3. آزمون پایه نصب و persistence در Linux توسط مالک موفق گزارش شده؛ توزیع/نوع بسته و آزمون ارتقا هنوز ثبت نشده‌اند.
4. Web Release موجود immutable=false است؛ نسخه‌های بعدی باید پس از فعال بودن immutability منتشر شوند.
5. Android بدون امضای production نباید Release عمومی بگیرد.
6. macOS بدون signing/notarization و iOS بدون device signing نباید Release عمومی بگیرند.
7. وجود شاخه‌های قدیمی با سیاست تک‌شاخه‌ای ناسازگار است، اما حذف آن‌ها باید با حفظ commitهای منحصربه‌فرد انجام شود.
8. تست موفق CI جای تست نصب/ارتقا و استفاده واقعی روی دستگاه را نمی‌گیرد.

## 7. اسناد مرجع

- وضعیت لحظه‌ای: PROJECT_STATUS.md
- سیاست انتشار: PLATFORM_RELEASE_POLICY.md
- تاریخچه تغییرات: CHANGELOG.md
- تصمیمات معماری: DECISIONS.md
- ممیزی عمیق: DEEP_AUDIT_2026-12-11.md
- ممیزی ماژولار: MODULE_PHASE1_DETAILED_AUDIT.md
- ماتریس Read/Write: MODULE_READ_WRITE_MATRIX.md
- پروتکل پیشنهادی Sync: SYNC_PROTOCOL.md
- ممیزی شاخه‌ها: BRANCH_AUDIT_2026-12-12.md
- بهینه‌سازی CI: CI_OPTIMIZATION.md
