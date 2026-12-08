# وضعیت فعلی پروژه DaftarKar

- آخرین بازبینی: 2026-12-08
- مخزن: `payamsystem/DaftarKar-Private` (خصوصی)
- شاخه مرجع توسعه: `development`
- Commit مرجع بررسی کد: `a0cba28718c37d9c3004c4f69c9ebdc76fa9ad1b` (head جاری PR #6)
- Commit فعلی main: `163db5fd29e59826c62046814055918e23dba53d`
- اختلاف شاخه‌ها: development پانزده commit جلوتر، صفر commit عقب‌تر
- PR جاری: [#6 — Document project status and audit modular architecture](https://github.com/payamsystem/DaftarKar-Private/pull/6)
- وضعیت PR #6: باز، قابل Merge از نظر GitHub در آخرین بررسی، اما عمداً هنوز Merge نشده است.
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
| PR #6 | باز و Merge نشده |
| Windows CI روی head اولیه PR #6 | موفق؛ Run ID: `48001592439` |
| Android CI روی head اولیه PR #6 | موفق؛ Run ID: `48001592450` |
| Windows CI روی head `910ac75` | موفق؛ Run ID: `48015797249`؛ شامل تست اصلاح‌شده Backup/Wipe/Restore |
| CI روی head جاری `a0cba28` | workflowهای Windows و Android پس از آخرین commitها دوباره اجرا می‌شوند؛ نتیجه نهایی باید روی همین head تأیید شود |
| main | بدون تغییر نسبت به merge commit شماره ۵ |
| development | شامل ۱۳ commit مستندات، اصلاح workflow، تست E2E و اصلاح/تست Trash پس از main |
| upstream عمومی | هیچ push، PR یا sync انجام نشده است |

موفقیت Run `48015797249` مربوط به head `910ac75` است و فقط Windows را پوشش می‌دهد. پس از اصلاح purge در سرویس Trash و به‌روزرسانی اسناد مرحله، workflowها برای head جاری `a0cba28` دوباره اجرا می‌شوند و نتیجه نهایی آن‌ها هنوز در دست نیست. Merge فقط پس از موفقیت هر دو workflow روی head نهایی انجام می‌شود. این گزارش به معنی Merge شدن PR یا اجرای تست دستی روی دستگاه کاربر نیست.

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
