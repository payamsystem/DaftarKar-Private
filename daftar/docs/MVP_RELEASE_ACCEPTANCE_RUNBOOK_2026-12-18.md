# اجرای پذیرش Release جامع MVP — 2026-12-18
# Unified MVP Release Acceptance Runbook

## دامنه

این runbook فقط برای پذیرش artifactهای Release منتشرشده زیر است:

- Release: [DaftarKar v1.1.2 — All Platforms](https://github.com/payamsystem/DaftarKar-Private/releases/tag/all-platforms/v1.1.2)
- Tag: `all-platforms/v1.1.2`
- وضعیت: Published و immutable
- محتوا: 16 asset بارگذاری‌شده
- نسخه‌ها: Android 1.1.2؛ Web/Windows/Linux 1.0.0

**قانون شواهد:** نتیجه تست نسخه قبلی یا artifact هم‌نام را به Release فعلی تعمیم ندهید. برای هر نتیجه، نام فایل دقیق، SHA-256، commit سازنده در صورت دسترس، سیستم‌عامل/دستگاه، تاریخ و نتیجه ثبت شود. این runbook هیچ تستی را از پیش موفق فرض نمی‌کند.

## وضعیت شواهد قبلی (پیش از این Release)

| پلتفرم | شواهد قبلی ثبت‌شده | محدودیت |
|---|---|---|
| Web/PWA | استقرار cPanel و آزمون refresh داشبورد/route، حفظ Note، offline open و reconnect/reopen گزارش شده است | تطبیق ZIP همین Release و checksum با نسخه مستقر هنوز لازم است |
| Windows | نصب نسخه 1.0.0 و آزمون E2E بسته‌بندی قبلاً موفق گزارش شده است | تطبیق installer همین Release و آزمون مجدد persistence/reinstall لازم است؛ Authenticode تأیید نشده |
| Linux | نصب واقعی build قبلی، ساخت Note و حفظ آن پس از بستن/بازکردن برنامه گزارش شده است | تطبیق AppImage/DEB همین Release و آزمون ارتقا روی توزیع هدف لازم است |
| Android | APK تولیدی 1.1.2 قبلاً روی گوشی نصب و اجرا شده است | تطبیق دقیق APK این Release با checksum و certificate fingerprint لازم است؛ AAB جداگانه برای مسیر فروشگاه است |

## چک‌لیست مشترک همه پلتفرم‌ها

برای هر artifact، موارد زیر را ثبت کنید:

- [ ] فایل از صفحه Release رسمی دریافت شده است.
- [ ] نام و اندازه فایل با Release مطابقت دارد.
- [ ] SHA-256 فایل محاسبه و با manifest/checksum همان پلتفرم تطبیق داده شده است.
- [ ] نسخه برنامه و شناسه پلتفرم ثبت شده است.
- [ ] دستگاه/سیستم‌عامل و نسخه آن ثبت شده است.
- [ ] برنامه بدون خطای startup اجرا می‌شود.
- [ ] یک رکورد آزمایشی ساخته و ویرایش شده است.
- [ ] برنامه بسته و دوباره باز شده؛ رکورد باقی مانده است.
- [ ] سناریوی آفلاین و بازگشت اتصال، در جایی که قابل اعمال است، بررسی شده است.
- [ ] حذف نرم، بازیابی از Trash و Backup/Restore بررسی شده‌اند.
- [ ] محدودیت‌ها، screenshot/log و نتیجه نهایی ثبت شده‌اند.

## Web/PWA — `DaftarKar-1.0.0-web.zip`

- [ ] ZIP دقیق Release دریافت و SHA-256 تأیید شد.
- [ ] روی staging یا مقصد کنترل‌شده استخراج و deploy شد؛ پیش از تغییر سایت اصلی، backup/rollback آماده باشد.
- [ ] صفحه اصلی و داشبورد باز می‌شوند.
- [ ] refresh روی route داخلی بدون 404 انجام می‌شود.
- [ ] Service Worker نصب/کنترل را به دست می‌گیرد.
- [ ] پس از یک بار بارگذاری آنلاین، برنامه در حالت offline باز می‌شود.
- [ ] ایجاد/ویرایش Note در IndexedDB پس از reload باقی می‌ماند.
- [ ] پس از reconnect و reload، برنامه بدون خطا کار می‌کند.
- [ ] response headers واقعی دامنه مقصد ثبت شد؛ CSP در این مرحله صرفاً با مشاهده preview CI تأیید نمی‌شود.

## Windows — `_1.0.0_x64-setup.exe`

- [ ] installer دقیق Release دریافت و SHA-256 تأیید شد.
- [ ] نصب per-user و اجرای برنامه موفق است.
- [ ] یک Note و یک رکورد مالی آزمایشی ساخته شد.
- [ ] پس از بستن کامل برنامه و اجرای مجدد، داده‌ها باقی ماندند.
- [ ] نصب نسخه روی نصب قبلی، بدون انتخاب حذف داده، persistence را حفظ کرد.
- [ ] Uninstaller و رفتار گزینه حذف داده بررسی شد.
- [ ] وضعیت امضای Authenticode با ابزار معتبر بررسی و نتیجه ثبت شد؛ فعلاً امضای معتبر Windows ادعا نشده است.

## Linux — `daftar-kar_1.0.0_amd64.AppImage` و `daftar-kar_1.0.0_amd64.deb`

- [ ] AppImage دریافت و SHA-256 تأیید شد.
- [ ] AppImage روی توزیع/نسخه هدف اجرا شد.
- [ ] DEB دریافت و SHA-256 تأیید شد.
- [ ] نصب DEB و اجرای برنامه موفق بود.
- [ ] یک Note ساخته شد؛ پس از بستن و بازکردن برنامه باقی ماند.
- [ ] ارتقا/نصب مجدد بدون حذف داده آزمایش شد.
- [ ] محدودیت‌های وابستگی‌های سیستم‌عامل و مجوز اجرا ثبت شدند.

## Android — `Daftar-1.1.2-android.apk` و `Daftar-1.1.2-android.aab`

- [ ] APK دقیق Release دریافت و SHA-256 تأیید شد.
- [ ] package id برابر `ir.daftar.mobile` است.
- [ ] گواهی APK و SHA-256 certificate fingerprint با fingerprint مورد انتظار تولیدی تطبیق داده شد.
- [ ] نصب و اجرای dashboard موفق است.
- [ ] برنامه force-stop و دوباره اجرا شد؛ داده آزمایشی باقی ماند.
- [ ] مجوزهای درخواستی و رفتار Notification بررسی شدند.
- [ ] در صورت وجود نسخه قبلی نصب‌شده، upgrade بدون حذف داده آزمایش شد.
- [ ] AAB فقط با ابزار/مسیر معتبر بررسی یا در کنسول فروشگاه به‌صورت internal test بارگذاری شد؛ AAB را با APK نصب‌پذیر یکی نگیرید.
- [ ] هیچ submission یا تأیید Bazaar/Myket/Google Play تا زمان انجام واقعی ثبت نشود.

## فرم ثبت نتیجه هر artifact

| فیلد | مقدار |
|---|---|
| پلتفرم و artifact filename | — |
| Release tag | all-platforms/v1.1.2 |
| SHA-256 محاسبه‌شده | — |
| App version / package id | — |
| Source commit (اگر قابل استخراج است) | — |
| دستگاه و OS version | — |
| تاریخ آزمون | — |
| نتیجه (Pass/Fail/Blocked/Not run) | — |
| لینک screenshot/log یا توضیح خطا | — |
| آزمون‌کننده | — |

## معیار خروج KAN-31 / MVP acceptance

- هر چهار پلتفرم MVP باید برای artifact دقیق Release نتیجه قابل ردیابی داشته باشند.
- Pass فقط با evidence واقعی ثبت شود؛ «کد موجود»، «CI سبز»، «artifact منتشرشده» یا نصب نسخه دیگری به‌تنهایی Pass نیست.
- شکست‌ها به bug/task مستقل با گام بازتولید، اثر داده‌ای و معیار پذیرش تبدیل شوند.
- فروشگاه‌ها، macOS/iOS، Backend/Sync و Module Registry خارج از پذیرش این Release هستند و در فازهای بعدی باقی می‌مانند.

