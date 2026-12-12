# وضعیت فعلی پروژه DaftarKar

- آخرین بازبینی: 2026-12-12
- مخزن مرجع: `payamsystem/DaftarKar-Private`
- شاخه مرجع توسعه: `main` (تنها شاخه دائمیِ مورد توافق؛ ۱۸ شاخه قدیمی هنوز در GitHub موجودند و حذف فیزیکی آن‌ها از این اتصال ممکن نیست)
- آخرین Merge: PR #24، commit `c04170ac28e5581f163c73f4e21fb7efa453e146` (Linux AppImage/DEB).
- وضعیت شاخه‌ها: ۱۹ شاخه (۱۸ شاخه قدیمی و main) ممیزی شدند؛ ۹ شاخه فقط عقب‌تر از main هستند و ۹ شاخه commitهای تاریخی منحصربه‌فرد اما تغییرات محتوایی منسوخ/جایگزین‌شده دارند. حذف فیزیکی هنوز انجام نشده است؛ جزئیات در `BRANCH_AUDIT_2026-12-12.md`.
- تصمیم ممیزی: ابزار آزمایشی `validate-doc-links.mjs` در شاخه `ci/path-aware-validation` بررسی و به‌دلیل پوشش ناقص syntax لینک‌های Markdown و نبود مصرف‌کننده فعال، کنار گذاشته شد؛ وارد main نمی‌شود.
- PRهای باز در بررسی زنده: صفر.
- تصمیم مالک دربارهٔ دسترسی مخزن: عمومی (`public`) باقی بماند؛ این وضعیت عمدی است و نباید به‌عنوان اقدام امنیتیِ باز یا نیازمند تغییر گزارش شود.
- PRهای #1 تا #14 ادغام شده‌اند؛ PR #14 صرفاً همگام‌سازی تاریخچه بود.
- سابقه CI: Run #200 یک اجرای قدیمی docs-only بود. اجرای جدیدتر مستندات در Run #263 با classifier و shared checks موفق شد؛ build پلتفرم‌ها عمداً skip شدند. اجرای دستی Linux در Run #262 نیز بسته‌های AppImage/DEB را ساخت و smoke test Debian را گذراند.
- محدودیت‌های فعلی CI: `workflow_dispatch` با انتخاب پلتفرم و SHA pin‌شده در عمل آزمایش شده است؛ اتصال GitHub فعلی امکان شروع مستقیم dispatch یا حذف branch/ref را نمی‌دهد. ساخت Release لینوکس در Run #262 به‌دلیل خطای 403 مجوز integration شکست خورد.
- وضعیت Release: Web `web/v1.0.0` و Windows `windows/v1.0.0` منتشر شده‌اند. Linux artifact ساخته و smoke-test شده اما Release با 403 مجوز ناموفق است. Android Release به امضای production وابسته است. macOS DMG بدون امضا/Notarization و iOS Simulator-only هستند و انتشار عمومی ندارند.

## خلاصه اجرایی

DaftarKar یک برنامه Offline-first با React/TypeScript/Vite، Dexie/IndexedDB و Tauri 2 است. هدف شش خروجی Web/PWA، Windows، Linux، macOS، Android و iOS است. زیرساخت اولیه Sync محلی شامل schema و helper اتمیک Outbox وجود دارد، اما Sync شبکه‌ای، Backend و Module Registry هنوز پیاده‌سازی نشده‌اند.

## Git و نقاط عطف

| مورد | وضعیت |
|---|---|
| PRهای #1 تا #8 | ادغام‌شده |
| PR #7 | ادغام‌شده؛ ممیزی تفصیلی ماژولار و AST dependency analyzer |
| Merge commit PR #7 | `85fb3ed490255b52a1b19e140c8672aabb726af0` |
| PR #8 | ادغام‌شده؛ CI مشترک برای verify، Windows و Android |
| Merge commit PR #8 | `ca6c306bd95282df7a0128a0df6b1ae0e4c722e5` |
| PR #7 head | `51b2d98c94f24dde289900f9c01570e5e413be18` |
| CI ویندوز و اندروید PR #7 | هر دو در تصویر GitHub ارسالی مالک، تمام checkهای نمایش‌داده‌شده سبز بودند؛ PR سپس Merge شد |
| همگام‌سازی پس از PR #7 | fast-forward امن از `51b2d98c...` به `85fb3ed4...` انجام شد |
| همگام‌سازی پس از PR #8 | fast-forward امن از `85fb3ed4...` به `ca6c306b...` انجام شد |
| مقایسه شاخه‌ها | `main...development`: `identical`, ahead=0, behind=0 |
| PRهای باز پس از Merge #8 | صفر |
| شاخه پیاده‌سازی CI | `ci/shared-verification` در PR #8 ادغام شد؛ تغییرات اکنون در main و development هستند |
| upstream عمومی | هیچ تغییری به `Tigerir43/DaftarKar` ارسال نمی‌شود |

## معماری و قابلیت‌ها

| حوزه | وضعیت |
|---|---|
| Web/PWA | Vite PWA و Service Worker در سورس وجود دارد؛ Web Release `web/v1.0.0` منتشر شده، اما ZIP تک‌فایلی cPanel در commit جدید هنوز CI نشده است |
| Windows | Tauri 2؛ `windows/v1.0.0` منتشر شده؛ installer، نصب، shortcut، اجرای برنامه بسته‌بندی‌شده، persistence، backup/restore و upgrade در CI موفق |
| Android | Tauri 2؛ CI شامل APK universal چهار ABI، APK debug برای emulator، کنترل identity/signature و device suite |
| Linux | Run #262 / `48948953370`؛ AppImage و DEB ساخته و smoke-test نصب Debian موفق؛ Release رسمی به‌دلیل 403 مجوز integration ساخته نشد |
| macOS | Universal DMG در CI ساخته شده؛ unsigned و بدون Notarization، فقط آزمایشی |
| iOS | Simulator build/install/launch در CI موفق؛ IPA دستگاه واقعی و signing انتشار وجود ندارد |
| Local-first | Dexie/IndexedDB و داده محلی موجود؛ آزمون جامع بازیابی در همه پلتفرم‌ها باقی است |
| Sync محلی | Dexie schema version 2 و `executeLocalCommand` اتمیک موجود |
| Sync شبکه‌ای | پیاده‌سازی نشده؛ Serviceهای تجاری هنوز به Outbox متصل نیستند |
| Backend | PHP REST و MySQL/MariaDB هدف معماری؛ API و استقرار cPanel ساخته نشده |
| Module Registry | هنوز وجود ندارد؛ قرارداد و مرزهای آن در حال طراحی‌اند |

## ممیزی ماژولار و AST

PR #7 ادغام‌شده:
- ابزار: `daftar/scripts/audit-module-architecture.mjs` و فرمان `npm run audit:modules`.
- ۱۵۸ فایل (۱۴۶ production و ۱۲ test)، ۱۲۲۹ edge داخلی.
- ۱۰۹۱ runtime، ۹۷ type-only و ۴۱ dynamic؛ گراف runtime تولید ۱۰۳۹ edge.
- بدون runtime cycle، parse error یا unresolved local import در خروجی گزارش‌شده؛ ۷ import asset/resource از گراف TS کنار گذاشته شدند.
- این نتیجه به معنای استقلال رفتاری کامل ماژول‌ها نیست؛ ماتریس کامل read/write و boundary enforcement هنوز باز است.
- یافته‌های حساس شامل وابستگی seed به singleton، بارگذاری liveQuery برای همه DATA_TABLES، تبدیل چندمرحله‌ای Idea، پرداخت/Reminder، Category و Trash restore عمومی است. شرح کامل در `MODULE_PHASE1_DETAILED_AUDIT.md`.

## وضعیت Sync

### پیاده‌سازی‌شده
- اسناد معماری، پروتکل، ماتریس داده و ممیزی مسیرهای نوشتن.
- Dexie schema version 2 شامل `sync_state`, `sync_outbox`, `sync_conflicts`, `sync_tombstones`.
- `executeLocalCommand` برای mutation محلی و درج Outbox در یک transaction.
- تست‌های helper برای success، rollback، duplicate operation و اعتبارسنجی payload/revision/dependency.

### هنوز پیاده‌سازی‌نشده
- اتصال Serviceهای تجاری به `executeLocalCommand`.
- device identity و workspace context واقعی.
- Sync engine شبکه‌ای، API، حساب کاربری یا backend عملیاتی.
- remote apply و conflict resolution در محصول.
- Sync داده مالی.

## بهینه‌سازی CI — نتیجهٔ PR #8

PR [#8](https://github.com/payamsystem/DaftarKar-Private/pull/8) با Merge commit `ca6c306bd95282df7a0128a0df6b1ae0e4c722e5` ادغام شده است.

- Workflow مشترک در `.github/workflows/daftar.yml` اجرا می‌شود.
- `verify` شامل typecheck، AST audit، lint، unit، browser E2E و web build است و فقط یک بار اجرا می‌شود.
- Windows و Android پس از verify موازی اجرا می‌شوند؛ Android emulator پس از APK build و artifact upload اجرا می‌شود.
- Gradle cache فعال است؛ Rust cache در Android به‌دلیل سابقه فشار فضای runner عمداً فعال نشده است.
- تست‌های واقعی Windows installer/install/launch/persistence/backup/restore/upgrade و Android universal/debug APK, identity/signature و emulator suite حفظ شده‌اند.
- CI روی head `a1fcedb264dc7b03cf92d66d47f642cf70ca077f` در Run `48331939874` با هر چهار job موفق شد.

زمان واقعی همان run: verify=5m19s؛ Windows=8m08s؛ Android build=17m17s؛ emulator=7m42s. کل elapsed=30m24s. در قیاس با baseline تقریبی PR #7 (Windows≈15m، Android≈42m) نتیجهٔ این run سریع‌تر است، اما برای ادعای بهبود پایدار باید چند اجرای دیگر و cache hit/miss بررسی شوند.

کارهای بعدی: پایش چند run، بررسی سنجیدهٔ انتقال universal APK به release، و ارزیابی required checks؛ بدون حذف تست‌ها. جزئیات در [CI_OPTIMIZATION.md](CI_OPTIMIZATION.md) و نقشه راه آمده است.

## قواعد گزارش پیشرفت

در هر مرحله باید این موارد جدا ثبت شوند:
1. تغییر فایل در برابر طراحی صرف.
2. Commit و Push.
3. PR باز یا Merge شده.
4. workflow اجراشده و نتیجه هر job روی SHA دقیق.
5. تست‌های موفق، ناموفق و اجرا‌نشده.
6. ریسک‌ها و کارهای باقی‌مانده.

برای نقشه راه کامل به [ROADMAP.md](ROADMAP.md) و برای تاریخچه به [CHANGELOG.md](CHANGELOG.md) مراجعه کنید.


## وضعیت پس از PR #9 و ممیزی فاز دوم

- PR [#9](https://github.com/payamsystem/DaftarKar-Private/pull/9) با Merge commit `f42a049366bac4fbe4d3d4af451a3472db63269f` ادغام شد.
- `main` و `development` پس از fast-forward امن برابر (`identical`, ahead=0, behind=0) بودند؛ تعداد PRهای باز در بررسی پس از Merge صفر گزارش شد.
- ممیزی Read/Write فاز دوم در شاخه `audit/table-read-write-phase2` آغاز شده و سند پیش‌نویس `MODULE_READ_WRITE_MATRIX.md` شامل ۳۰ جدول ایجاد شده است.
- هنوز استخراج کامل page/component consumers و AST direct DB access انجام نشده؛ این فاز تکمیل نهایی محسوب نمی‌شود.
- هیچ runtime code در این فاز تغییر نکرده است؛ فقط مستندات ممیزی افزوده شده‌اند.
- یافته‌های اولیه و پیشنهادهای اصلاحی در `MODULE_READ_WRITE_MATRIX.md` ثبت شده‌اند. هیچ اصلاح runtime تا تکمیل تست‌های rollback و دامنه اثر merge نشده است.


## وضعیت قطعی پس از PR #10 — 2026-12-10

- PR [#10](https://github.com/payamsystem/DaftarKar-Private/pull/10) با موفقیت Merge شد؛ merge commit: `9669fed981602ba0da9239f6cc6c090db8085405`.
- CI روی head دقیق PR یعنی `1d307f3cd37d240c07e5285910a572365e4b2465` در Run `48415900891` (Run #113، event= pull_request) با نتیجه success پایان یافت؛ هر چهار job موفق شدند: verify، Windows packaged-app، Android APK/Rust و Android emulator.
- شاخه `development` با fast-forward امن از `f42a049366bac4fbe4d3d4af451a3472db63269f` به merge commit بالا منتقل شد؛ force update انجام نشد.
- مقایسه نهایی `main...development`: `identical`، ahead=0، behind=0؛ هر دو شاخه روی `9669fed981602ba0da9239f6cc6c090db8085405` هستند.
- تعداد PRهای باز در بررسی پس از Merge: صفر.
- PR #10 فقط مستندات ممیزی را تغییر داد؛ runtime، schema، migration و تست‌ها تغییر نکردند.
- مرحله جاری: تکمیل ممیزی Read/Write فاز دوم؛ ماتریس ۳۰ جدول همچنان پیش‌نویس مرحله‌ای است. کار بعدی، تکمیل AST read-consumer/direct-DB scan و تطبیق FK/delete/restore/Backup است.


## وضعیت بهینه‌سازی CI مبتنی بر مسیر — نسخه دوم

- شاخه: ci/path-aware-validation-v2، منشعب از main فعلی.
- Workflow-level path filters حذف شدند تا checkها به‌علت مسیرهای خارج از فیلتر معلق نمانند.
- طبقه‌بندی diff واقعی و fail-closed با unit test اضافه شده است.
- تست مشترک برای تغییرات برنامه حفظ می‌شود؛ تنها ساخت پلتفرم نامرتبط Skip می‌شود.
- وضعیت: پیاده‌سازی اولیه انجام شده؛ تأیید نهایی منوط به اجرای موفق PR و بررسی سناریوهای واقعی GitHub Actions است.

---

## وضعیت قطعی پس از PR #14 و ممیزی کلی — 2026-12-11

- PR #14 ادغام شد؛ Merge commit: `2c7a3fac8dbed87a9b54c59f08864f48cf4bf38a`.
- `development` با fast-forward امن به همان SHA منتقل شد؛ `main...development` برابر `identical`، ahead=0 و behind=0 است.
- Run `48751704843` / Run #129 پنج Job را با موفقیت گذراند؛ شامل classifier، verify، Windows، Android APK/Rust و Android emulator.
- هر ۱۰ سناریوی classifier موفق شدند؛ در verify، typecheck، AST audit، lint، unit، browser E2E و web build موفق بودند.
- Sync هنوز end-to-end نیست: helper اتمیک Outbox وجود دارد، اما Serviceهای کسب‌وکار به آن متصل نیستند و Backend/Push/Pull/remote apply/conflict resolution عملیاتی وجود ندارد.
- Dexie schema نسخه 2 است؛ `DB_SCHEMA_VERSION` فعلی در واقع نسخهٔ فرمت Backup است و با Dexie migration version یکی نیست. نام‌گذاری آن نیازمند شفاف‌سازی است.
- CI فعلی فقط Web، Windows و Android را پوشش می‌دهد؛ Linux/macOS/iOS و Backend cPanel هنوز تأیید عملیاتی نشده‌اند.
- جزئیات شواهد و اولویت‌های اصلاح در `DEEP_AUDIT_2026-12-11.md` ثبت شده است.


## شروع فاز Linux — 2026-12-11

- شاخه کاری: `feature/linux-desktop-build`، منشعب از `main`.
- ممیزی سورس: پروژه از Tauri 2 استفاده می‌کند؛ `tauri.conf.json` فعلی فقط `nsis` را هدف گرفته و dependencyهای Rust موجود برای Linux قابل ارزیابی هستند.
- تصمیم فنی: از فایل پلتفرمی `tauri.linux.conf.json` استفاده می‌شود تا هدف‌های AppImage و DEB فقط برای Linux فعال شوند و تنظیمات NSIS ویندوز تغییر نکند.
- CI: طبقه‌بندی تغییرات برای Job مستقل Linux گسترش می‌یابد؛ تغییرات Rust و Linux بسته‌بندی Linux را اجرا می‌کنند و تغییرات صرفاً Web/Android/مستندات از ساخت غیرضروری Linux عبور می‌کنند.
- وضعیت: پیاده‌سازی اولیه در شاخه کاری؛ هنوز CI روی SHA این شاخه و اجرای نصب روی توزیع Linux واقعی تأیید نشده است.
- محدودیت مدیریت پروژه: ساخت پروژه جدید در Atlassian Projects با پاسخ Access Denied مواجه شد؛ پروژه‌های Jira موجود نیز مرتبط با DaftarKar نبودند و برای جلوگیری از آمیختن کارها استفاده نشدند.


## وضعیت پس از ادغام Linux و تصمیم مستقل‌سازی نسخه‌ها — 2026-12-12

- PR [#24](https://github.com/payamsystem/DaftarKar-Private/pull/24) با موفقیت در `main` ادغام شد؛ merge commit: `c04170ac28e5581f163c73f4e21fb7efa453e146`.
- CI Run [#167](https://github.com/payamsystem/DaftarKar-Private/actions/runs/48873297583) روی head دقیق `57c0a6ce1d16baf1a61304691c92544b5195c600` با نتیجه `success` پایان یافت. این run شامل مسیرهای مشترک و ساخت‌های Windows/Android/Linux بود؛ برای Linux، AppImage و DEB ساخته و smoke-test شدند.
- سیاست جدید در `PLATFORM_RELEASE_POLICY.md` ثبت شد: یک شاخه دائمی توسعه (`main`)، شش track انتشار مستقل و Sync فقط با دستور صریح مالک.
- Releaseهای قبلی Web/Windows/Android به‌صورت حدسی pin نشده‌اند؛ commit دقیق استقرار Web و آخرین artifactهای Windows/Android باید از شواهد انتشار استخراج شوند.
- Linux فعلاً build تأییدشده دارد، نه Release دائمی؛ artifact مربوط به Actions موقتی است و tag/release مستقل هنوز ساخته نشده.
- شاخه‌های قدیمی هنوز حذف نشده‌اند. پیش از حذف باید commitهای منحصربه‌فرد هر شاخه با `main` مقایسه و حفظ شوند. ابزار فعلی اتصال GitHub عملیات حذف branch/ref و ساخت Release/tag را ارائه نمی‌کند؛ بنابراین این دو عملیات هنوز انجام‌شده محسوب نمی‌شوند.
- Workflow به‌روزرسانی شد: push فقط روی `main` trigger می‌شود و بسته‌های native را نمی‌سازد. در `workflow_dispatch` فقط پلتفرم انتخاب‌شده artifact می‌سازد؛ بررسی‌های مشترک حفظ شده‌اند و Web E2E/build فقط برای انتخاب Web اجرا می‌شود. `source_ref` باید SHA کامل ۴۰ کاراکتری از commit موجود در `main` باشد. macOS/iOS هنوز job ساخت ندارند.
- CI Run [#185](https://github.com/payamsystem/DaftarKar-Private/actions/runs/48881554038) روی commit `f3d355b5d368b22e2bfda03accb04ecc0c293389` با نتیجه `success` پایان یافت: classifier و shared checks موفق؛ ساخت Web و تمام بسته‌های native به‌درستی skip شدند.
- سازوکار انتشار رسمی دستی آماده شد: فقط با `publish_release=true` و پس از موفقیت job پلتفرم، نسخه/tag مستقل و GitHub Release همراه SHA-256 و metadata ساخته می‌شود. انتشار واقعی هنوز اجرا نشده؛ Android به کلید امضای production نیاز دارد.


## وضعیت قطعی Apple CI — 2026-12-12

این بخش آخرین وضعیت عملیاتی است و هر عبارت قدیمی‌تر در همین سند که macOS/iOS را فاقد build CI معرفی می‌کند، از این تاریخ به بعد تاریخی محسوب می‌شود.

- سورس: `4b2f7b12176a48c181ced4b4dcc8fa4f9cb71177` روی `main`.
- Workflow [Run 48901620208](https://github.com/payamsystem/DaftarKar-Private/actions/runs/48901620208) با نتیجه موفق پایان یافت.
- بررسی‌های مشترک: classifier، typecheck، AST module audit، lint و تست‌های npm همگی موفق.
- macOS: تست Rust، ساخت Universal DMG و بررسی/آپلود artifact همگی موفق؛ artifact برابر `daftar-macos-desktop`.
- iOS: تست Rust، تولید پروژه native، build برای Simulator، نصب و اجرای برنامه با `simctl` و آپلود artifact همگی موفق؛ artifact برابر `daftar-ios-simulator`.
- Windows، Linux و Android در این اجرای Apple-targeted عمداً Skip شدند؛ این Run تأیید تازه‌ای برای آن سه پلتفرم نیست.
- این دو خروجی هنوز Release رسمی نیستند. DMG امضا/notarize نشده و مسیر انتشار macOS از workflow حذف/مسدود شد. iOS فقط Simulator validation است، نه IPA دستگاه واقعی یا App Store.
- Workflow release همچنان برای Web/Windows/Linux/Android مسیر مستقل دارد؛ Android منوط به امضای production است. iOS عمداً گزینه انتشار رسمی ندارد.
- مستند جزئیات و دریافت artifactها: [APPLE.md](APPLE.md).
- اصلاح ایمنی انتشار unsigned macOS: commit `b6dd85bf7b539f496f2f0d8efded2f2c641aa8e7`.


## وضعیت پس از اجرای واقعی انتشار و iOS Simulator — 2026-12-12

این بخش، وضعیت قدیمی‌تر «انتشار هنوز اجرا نشده» و «اتصال GitHub امکان dispatch ندارد» را به‌روزرسانی می‌کند.

- مخزن روی شاخه main و commit مرجع 92d11e53ea0cd3030667f24cef9058682f81f813 است؛ مخزن عمومی باقی مانده و در بررسی زنده هیچ PR بازی وجود نداشت.
- انتشار رسمی Web انجام شد: [Release web/v1.0.0](https://github.com/payamsystem/DaftarKar-Private/releases/tag/web/v1.0.0)، روی همان SHA مرجع. متن Release، نسخه، پلتفرم، SHA و Workflow Run را ثبت کرده و فایل‌های خروجی، SHA256SUMS.txt و RELEASE-METADATA.txt دارد.
- Run انتشار Web: [48905027170](https://github.com/payamsystem/DaftarKar-Private/actions/runs/48905027170). classifier، shared checks، artifact وب و job انتشار موفق بودند؛ jobهای native در این Run لغو شدند. نتیجهٔ کلی Run را success تلقی نمی‌کنیم؛ فقط Jobهای نام‌برده موفق‌اند.
- Artifact موقت Web با نام daftar-web-dist نیز در همان Run ثبت شده است؛ انتشار رسمی به GitHub Release متصل است و موقت‌بودن artifact Actions، Release را حذف نمی‌کند.
- iOS Simulator در [Run 48905338368](https://github.com/payamsystem/DaftarKar-Private/actions/runs/48905338368) با نتیجه کلی success ساخته، نصب و اجرا شد. shared checks و iOS job موفق‌اند؛ artifact daftar-ios-simulator موجود است و تا 2026-12-26 اعتبار دارد.
- این iOS خروجی Simulator است؛ IPA دستگاه واقعی یا App Store نیست. macOS همچنان DMG بدون signing/notarization دارد و انتشار عمومی آن مسدود است.
- Windows و Linux در Run انتشار Web ساخته نشدند؛ Android نیز در این دو Run تأیید انتشار production نشده و signing واقعی همچنان gate است.
- شش اجرای دستی پیاپی ثبت شد: Runهای #241 تا #246؛ #241 انتشار Web را با موفقیت انجام داد ولی بعداً در سطح کلی cancelled شد؛ #242 تا #245 لغو شدند؛ #246 برای iOS Simulator با success تمام شد. برای پلتفرم‌های دیگر نباید این Runها را موفقیت ساخت تلقی کرد.
- وضعیت شاخه‌ها همچنان ۱۸ شاخه قدیمی به‌علاوه main است؛ PR باز صفر. سیاست توسعه فقط روی main پابرجاست، اما حذف فیزیکی شاخه‌های قدیمی از اتصال فعلی ممکن نیست.


## اصلاح وضعیت قفل تغییرناپذیری GitHub Release — 2026-12-12

- بررسی مستقیم شیء Release مربوط به web/v1.0.0 نشان داد فیلد GitHub API با مقدار immutable=false برگشته است.
- بنابراین Web v1.0.0 یک GitHub Release واقعی با ۱۱۶ asset، SHA256SUMS و metadata است، اما GitHub آن را در سطح مخزن immutable قفل نکرده است.
- وجود checksum، تگ نسخه‌دار و کنترل رد تگ تکراری در Workflow، جایگزین قفل immutability در GitHub نیست.
- فعال‌سازی Repository Settings → Releases → Enable release immutability هنوز لازم است. طبق مستندات GitHub، این تنظیم فقط بر Releaseهای آینده اثر می‌گذارد؛ web/v1.0.0 فعلی به‌صورت خودکار قفل نخواهد شد.
- تا پیش از فعال‌سازی این تنظیم، انتشار رسمی جدید برای Windows/Linux/Android انجام نمی‌شود. build و artifact آزمایشی بدون انتشار همچنان ممکن است.
- نام Job در Workflow از «Publish immutable platform release» به «Publish versioned platform release» تغییر کرد تا وضعیت واقعی را بیش از حد ادعا نکند.

## اصلاح بسته‌بندی Web برای استقرار سایت — 2026-12-12

- در commit `1866a56d48db4d554fa35460fc1516a4bc0ad8d7`، خروجی وب از مجموعه فایل‌های پراکنده به یک آرشیو `Daftar-Web-Site.zip` تبدیل شد.
- workflow وجود `index.html` و `.htaccess` را داخل ZIP بررسی می‌کند؛ بنابراین آرشیو شامل فایل rewrite لازم برای cPanel است.
- Artifact وب از این پس یک ZIP واحد است. در Release، فایل‌های checksum و metadata نیز برای ردیابی باقی می‌مانند؛ برای بارگذاری سایت فقط ZIP لازم است.
- این اصلاح روی انتشار قبلی `web/v1.0.0` اعمال نشده و در build/انتشار بعدی قابل دریافت خواهد بود.


## الحاقیه وضعیت زنده — 2026-12-12، پس از بسته مستندات پلتفرم

این الحاقیه آخرین تصویر قابل اثبات را ثبت می‌کند و موارد قدیمی‌تر بالا را در صورت تعارض اصلاح می‌کند.

- آخرین commit مستندات و راهنماها: `bcdc943c5456ce08884730ef1cbe24dcb0f4deef`.
- Run بررسی مستندات: [48950320805](https://github.com/payamsystem/DaftarKar-Private/actions/runs/48950320805)، نتیجه نهایی Shared checks و طبقه‌بندی: success؛ چون تغییرات docs-only بودند، build پلتفرم‌ها عمداً skip شدند.
- Windows: [Release windows/v1.0.0](https://github.com/payamsystem/DaftarKar-Private/releases/tag/windows/v1.0.0) روی source `ba1ee57bb621fe0a8c9660aab5cc9bceffe7ee09` منتشر شده و نصب/E2E موفق بوده است.
- Linux: [Run 48948953370](https://github.com/payamsystem/DaftarKar-Private/actions/runs/48948953370)؛ AppImage و DEB ساخته شدند، بررسی بسته‌ها و نصب/smoke test Debian موفق بود. Artifact `daftar-linux-desktop` با حجم 82,963,537 bytes در دسترس است و در 2026-12-26 منقضی می‌شود.
- Linux Release در همان Run ناموفق بود: GitHub API پاسخ 403 با پیام `Resource not accessible by integration` داد. علت ثبت‌شده در log، نداشتن مجوز لازم برای ساخت Release توسط token/integration است. بنابراین «ساخت بسته Linux موفق» است، اما «انتشار رسمی Linux انجام نشده» است. قبل از تکرار Release باید مجوز `contents: write` برای workflow/token و policy مخزن بررسی شود.
- Web: بسته‌بندی `Daftar-Web-Site.zip` در workflow وجود دارد؛ اجرای docs-only بالا Web build را اجرا نکرده، پس ZIP جدید هنوز در این commit اثبات نشده است.
- Android: نسخه پیکربندی‌شده 1.1.2 است؛ انتشار عمومی فقط پس از اثبات امضای production مجاز است.
- macOS: DMG آزمایشی بدون امضا و Notarization؛ انتشار عمومی مسدود.
- iOS: Simulator-only؛ IPA دستگاه واقعی یا App Store وجود ندارد.

**تفکیک ضروری:** ساخت artifact، تست نصب، ایجاد GitHub Release و آماده‌بودن برای توزیع عمومی چهار وضعیت جدا هستند. گزارش‌های بعدی باید هرکدام را جدا ثبت کنند.
