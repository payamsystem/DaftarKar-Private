# وضعیت فعلی پروژه DaftarKar

- آخرین بازبینی: 2026-12-08
- مخزن: `payamsystem/DaftarKar-Private` (خصوصی)
- شاخه مرجع توسعه: `development`
- Commit مبنای کد برای دور دوم ممیزی: `c84a8af53faa7de3e0eb71a6c187e9f37b703b17` (Merge PR #6)؛ تغییرات ممیزی فعلی در PR #7 روی development هستند.
- Commit فعلی main: `c84a8af53faa7de3e0eb71a6c187e9f37b703b17`
- اختلاف شاخه‌ها: پس از PR #6 دو شاخه یکسان بودند؛ اکنون development شامل تغییرات PR #7 و جلوتر از main است.
- آخرین PR بسته‌شده: [#6 — Document project status and audit modular architecture](https://github.com/payamsystem/DaftarKar-Private/pull/6)
- PR جاری: [#7 — Complete phase-one module audit and add AST dependency analyzer](https://github.com/payamsystem/DaftarKar-Private/pull/7)؛ باز و در انتظار CI نهایی.
- وضعیت PR #6: ادغام‌شده؛ Merge commit `c84a8af53faa7de3e0eb71a6c187e9f37b703b17`.
- وضعیت مرحله: **مرحله ۱ — پاک‌سازی مستندات و ممیزی معماری ماژولار؛ در حال انجام**
- این سند snapshot وضعیت در زمان آخرین بازبینی است؛ پیش از هر مرحله جدید باید refresh شود.

## خلاصه اجرایی

پروژه در حال حرکت از یک Modular Monolith با جداسازی نسبی حوزه‌ها به یک Modular Monolith با قراردادها و مرزهای روشن است. زیرساخت محلی اولیه Sync ایجاد شده، اما Sync شبکه‌ای، backend و Module Registry هنوز عملیاتی نیستند.

## هدف محصول

- یک کدبیس مشترک برای Web/PWA، Windows، Linux، macOS، Android و iOS.
- کارکرد اصلی بدون اینترنت و نگهداری محلی داده‌ها (Offline-first).
- Sync دوطرفه و امن پس از اتصال، با حفظ امکان کار آفلاین.
- ماژول‌های مستقل از نظر مسئولیت، قرارداد و چرخه عمر.
- حفظ داده در ارتقا، نصب مجدد، backup/restore و تعویض دستگاه.
- Backend مبتنی بر PHP REST و MySQL/MariaDB متناسب با میزبانی cPanel؛ بدون نیاز به Node daemon دائمی.

## وضعیت Git و CI

| مورد | وضعیت تأییدشده |
|---|---|
| PRهای ۱ تا ۵ | ادغام‌شده در main |
| PR #6 | ادغام‌شده؛ Merge commit `c84a8af` |
| PR #7 | باز؛ ممیزی دور دوم، دفتر تصمیمات و ابزار AST؛ CI نهایی باید روی head جاری موفق شود |
| Windows CI روی head اولیه PR #6 | موفق؛ Run ID: `48001592439` |
| Android CI روی head اولیه PR #6 | موفق؛ Run ID: `48001592450` |
| Windows CI روی head `910ac75` | موفق؛ Run ID: `48015797249`؛ شامل تست اصلاح‌شده Backup/Wipe/Restore |
| Windows CI روی head نهایی PR #6 | موفق؛ Run ID: `48026475225` |
| Android CI روی head نهایی PR #6 | موفق؛ Run ID: `48026475331` |
| main | روی `c84a8af53faa7de3e0eb71a6c187e9f37b703b17`؛ مبنای PR #7 |
| development | شامل PR #7؛ ahead از main؛ merge فقط پس از موفقیت CI روی head نهایی |
| همگام‌سازی پس از PR #6 | انجام شد؛ compare در آن زمان identical بود. PR #7 تغییرات جدیدی روی development دارد |
| upstream عمومی | هیچ push، PR یا sync انجام نشده است |

روی head نهایی PR #6 (`85d429e2e41f51a959f62675d4572a586fd200e7`)، Windows Run `48026475225` و Android Run `48026475331` هر دو success شدند. PR #6 با Merge commit `c84a8af53faa7de3e0eb71a6c187e9f37b703b17` ادغام و development با fast-forward امن همگام شد. PR #7 اکنون روی development باز است؛ نتیجه CI آن باید روی آخرین head دوباره تأیید شود. CI به‌تنهایی تست دستی روی دستگاه واقعی کاربر محسوب نمی‌شود.

## وضعیت قابلیت‌ها

| حوزه | وضعیت سورس/CI | آنچه هنوز اثبات نشده |
|---|---|---|
| Web/PWA | Vite PWA و Service Worker در سورس وجود دارد | استقرار واقعی و آزمون جامع مرورگرهای هدف |
| Windows | Tauri 2 و workflow ساخت installer؛ CI نصب و E2E بسته‌بندی‌شده موفق | انتشار عمومی و آزمون روی محیط واقعی کاربر |
| Android | Tauri 2، workflow APK و تست emulator؛ PR #6 موفق | انتشار/امضای نهایی و سازگاری تمام دستگاه‌های واقعی |
| Linux | workflow و بسته‌بندی تأییدشده ندارد | build، نصب، ارتقا، فایل و اعلان |
| macOS | هدف آینده Tauri است | build، signing/notarization و آزمون واقعی |
| iOS | پیکربندی و CI تأییدشده ندارد | build/signing روی macOS و آزمون قابلیت‌ها |
| Local-first | Dexie/IndexedDB و داده محلی موجود است | آزمون جامع بازیابی در همه پلتفرم‌ها |
| Sync محلی | Dexie schema version 2 و helper اتمیک Outbox موجودند | device identity، workspace context، remote apply و اتصال سرویس‌های دامنه |
| Backend | طراحی PHP REST/MySQL مستند شده | API، schema سرور، احراز هویت، مجوزها و استقرار cPanel |
| ماژولار بودن | جداسازی نسبی صفحات، سرویس‌ها و domainها | Registry، قرارداد، مالکیت schema و فعال/غیرفعال‌سازی مستقل |

## وضعیت Sync

### پیاده‌سازی‌شده
- اسناد معماری، پروتکل، ماتریس داده و ممیزی مسیرهای نوشتن.
- Dexie schema version 2 شامل چهار جدول داخلی `sync_state`, `sync_outbox`, `sync_conflicts`, `sync_tombstones`.
- تابع `executeLocalCommand` برای اجرای mutation محلی و درج Outbox در یک تراکنش Dexie.
- تست‌های helper برای موفقیت، rollback، شناسه تکراری و اعتبارسنجی payload/revision/dependency.

### هنوز پیاده‌سازی‌نشده
- هیچ Service تجاری به `executeLocalCommand` متصل نیست.
- device identity و workspace واقعی مدیریت نمی‌شوند.
- Sync engine شبکه‌ای، API، حساب کاربری یا backend عملیاتی وجود ندارد.
- remote apply و حل تعارض در محصول پیاده‌سازی نشده‌اند.
- داده مالی هنوز نباید وارد صف Sync شود.

## یافته‌های فعلی ممیزی ماژولار

1. Routeها و navigation در نقاط مرکزی و ثابت تعریف شده‌اند؛ Registry وجود ندارد.
2. سرویس‌ها چند وابستگی مستقیم بین حوزه‌ای دارند.
3. `content.ts` سه مفهوم Notes، Ideas و AI Tools را تجمیع می‌کند.
4. مالکیت رسمی ۳۰ جدول هنوز تعریف نشده؛ سند اولیه مالکیت اکنون اضافه شده است.
5. Dashboard، Calendar، Attention و Reports نماهای چندحوزه‌ای هستند و باید مصرف‌کننده قراردادهای read-only باشند.
6. `notification_state` در ماتریس Sync، Device Local است اما در `DATA_TABLES` و مسیر backup/reset قرار دارد؛ سیاست آن باز است.
7. `DB_SCHEMA_VERSION` در backup به‌کار می‌رود و نباید با نسخه Dexie اشتباه گرفته شود.
8. نام حوزه advertising و فایل `marketing.ts` یکدست نیست.
9. purge مشتری/سرنخ می‌توانست سوابق از قبل بدون والد را حذف کند؛ منطق آن اصلاح و تست رگرسیون اضافه شده است.

## نقشه راه کوتاه

- **مرحله ۱ — جاری:** ممیزی کامل dependencyها، مالکیت جدول‌ها، روابط، عملیات چندجدولی، Essential/Optional و قرارداد Registry.
- **مرحله ۲ — آینده:** تثبیت هسته ماژولار و Static Module Registry با حفظ رفتار فعلی.
- **مرحله ۳ — آینده:** تکمیل device identity/workspace و اجرای Notes به‌عنوان pilot محلی Sync.
- **مرحله ۴ — آینده:** طراحی و ساخت PHP REST/MySQL روی cPanel.
- **مرحله ۵ — آینده:** گسترش Sync به حوزه‌ها با مالی در آخر.
- **مرحله ۶ — آینده:** تکمیل CI و انتشار شش پلتفرم.

جزئیات، وابستگی‌ها و معیار عبور در [ROADMAP.md](ROADMAP.md) است.

## قواعد گزارش پیشرفت

در هر گزارش باید این موارد جدا باشند:
1. تغییر فایل در برابر طراحی صرف.
2. Commit و Push.
3. PR باز یا Merge شده.
4. workflow اجراشده و نتیجه هر job.
5. تست‌های موفق، ناموفق و اجرا‌نشده.
6. ریسک‌ها و کارهای باقی‌مانده.


## آخرین ممیزی معماری (دور دوم)

- گزارش تفصیلی: [MODULE_PHASE1_DETAILED_AUDIT.md](MODULE_PHASE1_DETAILED_AUDIT.md)
- گراف وابستگی: [MODULE_DEPENDENCY_GRAPH.md](MODULE_DEPENDENCY_GRAPH.md)
- PR #6 ادغام شده و CI هر دو پلتفرم روی head نهایی موفق بوده است.
- یافته‌های جدید: تبدیل Idea به Project/Task اتمیک نیست؛ پرداخت‌ها و Reminderها چندمرحله‌ای‌اند؛ حذف Category بین بررسی usage و mutation تراکنشی نیست؛ Restore عمومی به handler مالک دامنه واگذار نشده؛ چند Hard Delete برای Sync آینده نیازمند tombstone هستند.
- مرحله ۱ هنوز باز است؛ AST کامل و تصمیم‌های Essential/Optional و Backup portability باقی مانده‌اند.


## آخرین وضعیت CI و ممیزی AST — PR #7

- PR #7: [Expand phase-one module audit and add AST dependency analyzer](https://github.com/payamsystem/DaftarKar-Private/pull/7)، در زمان ثبت این گزارش باز است.
- head بررسی‌شده: `59715874a1c9060b816c1cd0a0aa0a0a7a0dbfdd`.
- Windows run `48045938744`: completed/success؛ job بررسی‌های عمومی و job installer/packaged-app E2E هر دو موفق.
- Android run `48045938609`: completed/success؛ job checks/APK و job نصب و اجرای emulator هر دو موفق.
- AST: ۱۵۸ فایل (۱۴۶ production و ۱۲ test)، ۱۲۲۹ edge داخلی؛ ۱۰۹۱ runtime، ۹۷ type-only و ۴۱ dynamic؛ گراف runtime تولید ۱۰۳۹ edge؛ بدون parse error، unresolved local import یا runtime cycle. هفت import asset/resource از گراف TS کنار گذاشته شدند.
- CI موفق، معادل تست روی دستگاه واقعی کاربر یا انتشار نهایی نیست.

## زمان CI و برنامه بهینه‌سازی

Baseline مشاهده‌شده برای PR #7: Windows حدود ۱۵ دقیقه و Android حدود ۴۲ دقیقه. بخشی از بررسی‌های عمومی در دو workflow تکرار می‌شوند؛ Android علاوه بر آن APK universal، APK قابل اجرای emulator و device suite دارد. زمان‌ها تقریبی‌اند.

هیچ بهینه‌سازی CI هنوز اعمال نشده است. برنامه شامل job مشترک بررسی‌های عمومی، cache مقاوم npm/Gradle/Rust، تفکیک APK تست PR از خروجی release، حفظ کامل تست نصب/ارتقا Windows و path filtering محافظه‌کارانه است. این کار در PR جداگانه انجام می‌شود.
