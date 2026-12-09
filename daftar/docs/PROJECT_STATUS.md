# وضعیت فعلی پروژه DaftarKar

- آخرین بازبینی: 2026-12-09
- مخزن مرجع: `payamsystem/DaftarKar-Private`
- شاخه توسعه: `development`
- آخرین Merge: PR #7، commit `85fb3ed490255b52a1b19e140c8672aabb726af0`
- وضعیت شاخه‌ها پس از Merge PR #7: `main` و `development` یکسان؛ compare برابر `identical`، ahead=0 و behind=0.
- PRهای باز در لحظه شروع این مرحله: صفر.
- PR جاری: [#8 — Optimize CI with shared verification for Windows and Android](https://github.com/payamsystem/DaftarKar-Private/pull/8)، باز و در انتظار CI.
- مرحله جاری محصول: مرحله ۱، ممیزی ماژولار؛ هنوز چند تصمیم و ماتریس read/write باز است.
- مرحله جاری مهندسی: بهینه‌سازی CI در PR مستقل، بدون کاهش پوشش تست.

## خلاصه اجرایی

DaftarKar یک برنامه Offline-first با React/TypeScript/Vite، Dexie/IndexedDB و Tauri 2 است. هدف شش خروجی Web/PWA، Windows، Linux، macOS، Android و iOS است. زیرساخت اولیه Sync محلی شامل schema و helper اتمیک Outbox وجود دارد، اما Sync شبکه‌ای، Backend و Module Registry هنوز پیاده‌سازی نشده‌اند.

## Git و نقاط عطف

| مورد | وضعیت |
|---|---|
| PRهای #1 تا #7 | ادغام‌شده |
| PR #7 | ادغام‌شده؛ ممیزی تفصیلی ماژولار و AST dependency analyzer |
| Merge commit PR #7 | `85fb3ed490255b52a1b19e140c8672aabb726af0` |
| PR #7 head | `51b2d98c94f24dde289900f9c01570e5e413be18` |
| CI ویندوز و اندروید PR #7 | هر دو در تصویر GitHub ارسالی مالک، تمام checkهای نمایش‌داده‌شده سبز بودند؛ PR سپس Merge شد |
| همگام‌سازی development | fast-forward امن از `51b2d98c...` به `85fb3ed4...` انجام شد |
| مقایسه شاخه‌ها | `main...development`: `identical`, ahead=0, behind=0 |
| PRهای باز پس از Merge #7 | صفر |
| شاخه بهینه‌سازی CI | `ci/shared-verification`، بر پایه development همگام‌شده |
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

## بهینه‌سازی CI — کار جاری

دو workflow مستقل قبلی، بررسی‌های عمومی TypeScript/AST/lint/unit/browser E2E/web build را دوبار اجرا می‌کردند. Baseline تقریبی PR #7: Windows حدود ۱۵ دقیقه و Android حدود ۴۲ دقیقه.

روی شاخه `ci/shared-verification`:
- workflowها در یک orchestrator ادغام شده‌اند.
- job مشترک `verify` یک بار بررسی‌های عمومی را اجرا می‌کند.
- jobهای Windows و Android به موفقیت `verify` وابسته‌اند.
- Android device job پس از APK build اجرا می‌شود.
- Gradle cache برای Android فعال شده؛ Rust cache در Android به دلیل سابقه فشار فضای دیسک اضافه نشده است.
- تست‌های قبلی عمداً حذف نشده‌اند؛ تست واقعی installer/upgrade Windows و APK/emulator Android حفظ شده‌اند.
- فایل مستقل `daftar-android.yml` حذف شده و تنظیمات آن در workflow مشترک منتقل شده است.

جزئیات طراحی و معیارهای پذیرش: [CI_OPTIMIZATION.md](CI_OPTIMIZATION.md).

**وضعیت فعلی:** PR #8 ساخته شده است. روی head `cf65ba3b369b46242041ad0099967d9772b4cb8a`، job مشترک verify با Run `48331750938` شروع شده و در آخرین بررسی، setup-node در حال اجرا و مراحل بعدی pending بودند. Windows/Android هنوز به‌دلیل وابستگی به verify آغاز نشده‌اند. کاهش زمان یا سلامت نهایی workflow جدید هنوز ادعا نمی‌شود.

## قواعد گزارش پیشرفت

در هر مرحله باید این موارد جدا ثبت شوند:
1. تغییر فایل در برابر طراحی صرف.
2. Commit و Push.
3. PR باز یا Merge شده.
4. workflow اجراشده و نتیجه هر job روی SHA دقیق.
5. تست‌های موفق، ناموفق و اجرا‌نشده.
6. ریسک‌ها و کارهای باقی‌مانده.

برای نقشه راه کامل به [ROADMAP.md](ROADMAP.md) و برای تاریخچه به [CHANGELOG.md](CHANGELOG.md) مراجعه کنید.
