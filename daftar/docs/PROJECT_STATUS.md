# وضعیت فعلی پروژه DaftarKar

- آخرین بازبینی: 2026-12-09
- مخزن مرجع: `payamsystem/DaftarKar-Private`
- شاخه توسعه: `development`
- آخرین Merge: PR #8، commit `ca6c306bd95282df7a0128a0df6b1ae0e4c722e5`.
- وضعیت شاخه‌ها پس از Merge PR #8: `main` و `development` یکسان؛ compare برابر `identical`، ahead=0 و behind=0.
- PRهای باز در لحظه شروع این مرحله: صفر.
- PRهای #1 تا #8 ادغام شده‌اند؛ در آخرین بررسی هیچ PR بازی وجود نداشت.
- مرحله جاری محصول: مرحله ۱، ممیزی ماژولار؛ هنوز چند تصمیم و ماتریس read/write باز است.
- مرحله جاری مهندسی: پایش چند اجرای بعدی CI و ادامه ممیزی مرزهای ماژولار؛ هیچ تستی برای کاهش زمان حذف نشده است.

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
| Web/PWA | Vite PWA و Service Worker در سورس وجود دارد؛ استقرار واقعی و آزمون جامع مرورگرهای هدف باقی است |
| Windows | Tauri 2؛ CI شامل installer، نصب، shortcut، اجرای برنامه بسته‌بندی‌شده، persistence، backup/restore و upgrade |
| Android | Tauri 2؛ CI شامل APK universal چهار ABI، APK debug برای emulator، کنترل identity/signature و device suite |
| Linux | build/package و تست نصب/ارتقا تأیید نشده |
| macOS | build، signing و notarization تأیید نشده |
| iOS | build/signing روی macOS/Xcode تأیید نشده |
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

## وضعیت بهینه‌سازی CI مبتنی بر مسیر

- شاخه پیاده‌سازی: `ci/path-aware-validation`.
- هدف: جلوگیری از اجرای ساخت ویندوز و Android برای تغییرات صرفاً مستنداتی و جلوگیری از ساخت پلتفرم نامرتبط برای تغییرات واقعاً انحصاری یک پلتفرم.
- طراحی: طبقه‌بندی از diff واقعی Git، fail-closed در وضعیت مبهم، حفظ نام jobهای اصلی و حفظ اجرای دستی کامل.
- وضعیت تست: تا زمان اجرای PR و مشاهده نتیجه همه سناریوها، این تغییر آزمایشی محسوب می‌شود و هنوز به‌عنوان بهینه‌سازی تأییدشده ثبت نمی‌شود.
- محدودیت: اتصال GitHub نتوانست Branch Protection کلاسیک را بخواند؛ نام checkهای اصلی حفظ شده‌اند تا ریسک تغییر required check کاهش یابد.
