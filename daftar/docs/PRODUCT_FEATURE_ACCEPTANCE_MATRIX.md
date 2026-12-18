## 9. الحاقیه وضعیت جاری — 2026-12-18

این الحاقیه بر snapshot اولیه این سند اولویت دارد؛ جزئیات قبلی برای حفظ سابقه ممیزی باقی مانده‌اند.

### شواهد انتشار جاری
- Release جامع GitHub: [DaftarKar v1.1.2 — All Platforms](https://github.com/payamsystem/DaftarKar-Private/releases/tag/all-platforms/v1.1.2)، tag برابر `all-platforms/v1.1.2`، منتشرشده و immutable.
- 16 asset با وضعیت uploaded: Android APK/AAB و checksum/metadata، Windows installer، Linux AppImage/DEB و Web ZIP به‌همراه فایل‌های metadata/checksum پلتفرمی.
- نسخه‌ها در همان Release یکسان نیستند: Android 1.1.2 و Web/Windows/Linux 1.0.0.
- Release در مخزن عمومی منتشر شده؛ این وضعیت معادل ارسال یا تأیید Bazaar/Myket/Google Play نیست.
- نام فایل Windows در Release فعلی نامناسب است و Windows Authenticode تأیید نشده؛ اصلاح نام فقط در Release بعدی ممکن است.
- macOS/iOS در Release فعلی بسته ندارند.

### Workflow و تست — مرزبندی شواهد
- workflowهای انتخابی MVP برای Web/Windows/Linux، workflow بسته بازار Android، ساخت Draft از Artifact قبلی Android و workflow تجمیع Release در مخزن موجودند.
- تست‌های unit/integration، browser E2E، desktop packaged E2E و Android emulator E2E در سورس تعریف شده‌اند؛ وجود تست در repository به‌تنهایی به معنی اجرای موفق آن روی artifact منتشرشده نیست.
- نصب واقعی یک APK تولیدی 1.1.2 قبلاً تأیید شده؛ آن تأیید را بدون تطبیق checksum به APK موجود در Release جامع تعمیم ندهید.
- Release فعلی برای Web/Windows/Linux/Android ساخته شده است، اما پذیرش نهایی و قابل ردیابی هر artifact باید شامل نسخه، source commit، checksum، دستگاه/محیط و نتیجه تست باشد.

### کارهای باز برای تکمیل KAN-31
1. برای هر قابلیت حوزه‌های مالی، تعهدات، CRM، پروژه/تسک، تقویم/یادآور، Growth، Advertising، Knowledge، Search، Trash، Backup و Settings یک مسیر UI → service → DB و نام تست واقعی ثبت شود.
2. مواردی که فقط کد یا تست دارند، «کد موجود» یا «CI موجود» بمانند؛ تنها با evidence همان artifact به «پذیرش قبلی/تأییدشده» ارتقا یابند.
3. سناریوهای پذیرش دستگاهی هر چهار پلتفرم MVP، از جمله restart، offline، create/edit/delete/restore و backup round-trip، با شناسه build/checksum ثبت شوند.
4. شکاف‌های واقعی به Jira task مستقل تبدیل شوند؛ از بازنویسی قابلیت‌های سالم خودداری شود.

### تصمیمات اجرایی
- PR #76 در main ادغام شده و guardهای missing/recycled دیگر در وضعیت «در حال اصلاح» نیستند.
- PR #74 در main ادغام شده و encrypted portable Backup پیاده‌سازی شده است؛ KDF هنوز نیازمند benchmark دستگاهی است و دیتابیس محلی/IndexedDB رمزگذاری نشده.
- Sync شبکه‌ای و Backend/Workspace هنوز تحویل عملیاتی نیستند؛ Outbox/schema را Sync کامل تلقی نکنید.
- KAN-31 و Epic والد KAN-38 همچنان In Progress هستند تا ماتریس به evidence واقعی هر قابلیت و پلتفرم متصل شود.

---

# ماتریس قابلیت‌های محصول و پذیرش MVP
# Product Feature & MVP Acceptance Matrix

تاریخ بازبینی: 2026-12-18
مبنای بررسی: `main` در commit `a07657729c26b2cca9cc08d4faf4e66a06f20722` و مستندات/ساختار کد فعلی.

> این سند ممیزی اولیه ایستا است؛ وجود کد یا تست، به‌تنهایی اثبات پذیرش نهایی کاربر یا عملکرد روی همه دستگاه‌ها نیست. وضعیت‌ها عمداً بین «کد موجود»، «CI تأییدشده» و «پذیرش واقعی» تفکیک شده‌اند.

## 1. تعریف محصول اولیه / MVP definition

**MVP هدف:** دفترکار به‌عنوان برنامه مدیریت کسب‌وکار شخصی، فارسی، RTL، محلی و offline-first؛ بدون نیاز به ثبت‌نام یا حساب کاربری، با ذخیره‌سازی محلی، داده نمایشی جدا، Backup/Restore و استفاده روزمره در چهار مسیر تحویل اول: Web/PWA، Windows، Linux و Android.

**خارج از شرط انتشار اولیه MVP:** Backend و همگام‌سازی ابری چنددستگاهی، نصب‌پذیری macOS/iOS، marketplace افزونه‌ها و Module Registry کامل. این موارد از نقشه راه حذف نمی‌شوند؛ به فاز بعد از تحویل محصول محلی منتقل می‌شوند.

**MVP goal:** A Persian RTL, local-first, offline-capable personal business manager with no sign-in requirement, local persistence, isolated demo data, and backup/restore. Initial delivery targets Web/PWA, Windows, Linux, and Android. Cloud sync and the remaining Apple platforms stay on the roadmap but are not prerequisites for the first local-product release.

## 2. راهنمای وضعیت / Status legend

| وضعیت | معنی |
|---|---|
| کد موجود | UI/Service/DB در سورس فعلی دیده می‌شود؛ پذیرش کامل هنوز ادعا نمی‌شود. |
| CI موجود | برای مسیرهای مرتبط تست خودکار در پروژه تعریف شده؛ نتیجه باید به commit مشخص متصل شود. |
| پذیرش قبلی | شواهد نصب/استفاده واقعی در تاریخچه پروژه وجود دارد؛ پیش از انتشار نسخه جدید باید روی همان نسخه بازبینی شود. |
| نیازمند پذیرش | کد وجود دارد، اما آزمون هدفمند کاربر/دستگاه/هاست لازم است. |
| فاز بعد | عمداً خارج از MVP اول است؛ از نقشه راه حذف نشده است. |
| نیازمند تصمیم | قرارداد یا سیاست محصول هنوز نهایی نشده است. |

## 3. ماتریس حوزه‌های اصلی / Core feature matrix

| حوزه | قابلیت‌های قابل مشاهده در محصول | شواهد اصلی کد | وضعیت فعلی | حداقل پذیرش MVP |
|---|---|---|---|---|
| مالی / Finance | حساب‌ها، درآمد و هزینه، انتقال بین حساب‌ها، مانده و جریان نقدی، دسته‌بندی و گزارش‌ها | `pages/finance/`, `services/finance.ts`, `db/types.ts` | کد موجود؛ تست‌های سرویس در پروژه وجود دارند | ثبت درآمد/هزینه، انتقال، بررسی مانده و گزارش پس از reload |
| تعهدات و اقساط / Obligations | طلب/بدهی، طرح اقساط، پرداخت جزئی/کامل، سررسید و اتصال به Reminder | `services/obligations.ts`, Finance UI | کد موجود؛ transaction و regression coverage بخشی از مسیرها را پوشش می‌دهد | ایجاد تعهد، پرداخت، بررسی مانده و عدم ایجاد رکورد ناقص |
| CRM | مشتری، سرنخ، تبدیل Lead به Customer، تعامل و پیگیری | `pages/crm/`, `services/crm.ts` | کد موجود؛ پذیرش دستی جاری لازم است | ایجاد Lead، تبدیل به Customer، ثبت تعامل و پیگیری |
| پروژه و کار / Projects & Tasks | پروژه، تسک، وضعیت، اولویت، Kanban/List، Today/Upcoming و ارتباط با مشتری | `pages/projects/`, `pages/Tasks.tsx`, `services/projects.ts` | کد موجود؛ مسیرهای E2E قبلی در مخزن تعریف شده‌اند | ساخت پروژه و تسک، تغییر وضعیت و مشاهده در داشبورد/تقویم |
| تقویم و یادآور / Calendar & Reminders | تقویم شمسی، Reminderهای محلی، سررسید و اعلان | `pages/Calendar.tsx`, `pages/Reminders.tsx`, `services/reminders.ts` | کد موجود؛ مجوز و رفتار اعلان به پلتفرم وابسته است | ساخت Reminder، نمایش سررسید و بررسی اعلان روی دستگاه هدف |
| رشد / Growth | فعالیت تکرارشونده، ثبت occurrence، هدف، تاریخچه و گزارش رشد | `pages/growth/`, `services/growth.ts` | کد موجود؛ guardهای missing/recycled در PR #76 ادغام شده‌اند ادغام شده‌اند؛ پذیرش سناریوهای کامل هنوز لازم است | ثبت/تکمیل فعالیت و حفظ تاریخچه پس از reload |
| تبلیغات / Advertising | کانال و کمپین، شاخص‌های هزینه/بازده، ارتباط با Lead و Customer | `pages/advertising/`, `services/marketing.ts` | کد موجود؛ guardهای missing/recycled در PR #76 | ساخت کانال/کمپین و مشاهده ارتباط در گزارش‌ها |
| دانش / Knowledge | Ideas، Notes و AI Tools | `pages/Ideas.tsx`, `pages/Notes.tsx`, `pages/AiTools.tsx`, `services/content.ts` | کد موجود؛ guardهای رکورد حذف‌شده در PR #76 | ساخت/ویرایش/جست‌وجو، سنجاق Note و تغییر وضعیت Idea |
| جست‌وجو و داشبورد / Search & Dashboard | داشبورد، جست‌وجوی سراسری، خلاصه‌ها و دسترسی سریع | `pages/Dashboard.tsx`, components/overlays, domain/search | کد موجود؛ Browser E2E در پروژه تعریف شده | جست‌وجوی یک رکورد از چند حوزه و بازکردن مقصد درست |
| سطل بازیافت / Trash | حذف نرم، بازیابی و پاک‌سازی | `services/trash.ts`, Settings/Trash UI | کد موجود؛ مسیرهای Backup/Trash قبلاً CI-verified شده‌اند | حذف، بازیابی و حذف نهایی بدون آسیب به روابط |
| Backup/Restore | خروجی JSON و encrypted container، اعتبارسنجی، Import/Restore، Snapshot و تاریخچه | `services/backup.ts`, `pages/settings/Backup.tsx` | کد موجود؛ مسیرهای اصلی Backup/Restore و تست‌های رمزگذاری در CI تعریف شده‌اند؛ پذیرش دستگاهی KDF باز است | خروجی، پاک‌سازی آزمایشی، بازیابی و مقایسه رکوردها |
| پشتیبان رمزگذاری‌شده / Encrypted Backup | Argon2id + AES-256-GCM، رمزگذاری و رمزگشایی فایل با گذرواژه | `services/backupEncryption.ts`, `pages/settings/Backup.tsx` | کد به UI متصل و تست واحد موجود؛ پروفایل KDF هنوز provisional | round-trip روی دستگاه واقعی و سنجش زمان/حافظه؛ گذرواژه گم‌شده قابل بازیابی نیست |
| Demo data | داده نمایشی جدا از داده واقعی | `db/seed.ts`, `db/defaults.ts`, README | کد موجود؛ جداسازی دیتابیس مستند شده | ورود به Demo و خروج از آن بدون تغییر داده واقعی |
| تنظیمات و حریم خصوصی / Settings & Privacy | تنظیمات محلی، حالت برنامه، پاک‌سازی و صفحه اطلاعات | `pages/settings/`, `services/settings.ts` | کد موجود؛ پذیرش نهایی وابسته به نسخه/پلتفرم | تغییر تنظیم، restart و حفظ مقدار؛ تأیید پاک‌سازی کنترل‌شده |

## 4. پلتفرم‌ها / Platform delivery

| پلتفرم | شواهد موجود | وضعیت برای MVP |
|---|---|---|
| Web/PWA | Web ZIP نسخه 1.0.0 در Release جامع all-platforms/v1.1.2؛ استقرار cPanel و offline/refresh قبلاً بررسی شده‌اند | بسته منتشر شده؛ پذیرش کامل همین artifact و CSP زنده psqh.ir هنوز باید ثبت شود |
| Windows | installer نسخه 1.0.0 در Release جامع؛ نام asset فعلی `_1.0.0_x64-setup.exe` است | بسته منتشر شده؛ Authenticode تأیید نشده و persistence روی همین artifact باید ثبت شود |
| Linux | AppImage و DEB نسخه 1.0.0 در Release جامع | بسته منتشر شده؛ smoke test نصب/ارتقا روی artifact فعلی باید ثبت شود |
| Android | APK و AAB نسخه 1.1.2 با checksum/metadata در Release جامع؛ نصب واقعی یک APK تولیدی 1.1.2 قبلاً تأیید شده است | signature/fingerprint در workflow کنترل می‌شود؛ تطبیق نصب دستگاه با artifact دقیق Release و submission فروشگاهی جداست |
| macOS | در Release جامع فعلی بسته ندارد | فاز بعد؛ build/sign/notarization و تست دستگاه لازم است |
| iOS | در Release جامع فعلی بسته ندارد | فاز بعد؛ device signing و تست واقعی لازم است |

## 5. قابلیت‌های خارج از MVP اول / Deferred, not removed

| قابلیت | وضعیت واقعی | شرط ورود به فاز بعد |
|---|---|---|
| Backend و هویت Workspace/Device | در محصول عملیاتی نیست | طراحی و اجرای API، auth، token lifecycle و کنترل دسترسی |
| Sync شبکه‌ای | Outbox/schema/helper وجود دارد، اما transport، push/pull و conflict resolution end-to-end عملیاتی نیست | ابتدا Notes به‌عنوان pilot، سپس گسترش مرحله‌ای |
| Static Module Registry | قرارداد و اسناد طراحی وجود دارند؛ registry runtime هنوز پیاده نشده | تکمیل KAN-16 و KAN-17 و تصمیم Essential/Optional |
| macOS و iOS | تحویل نهایی و پذیرش دستگاهی باز است | build، امضا/Notarization یا provisioning و آزمون دستگاه |
| رمزگذاری کامل دیتابیس محلی | انجام نشده | طراحی مستقل key management، recovery، search و migration |
| آزمون نفوذ و ممیزی جامع | کامل نشده | پس از تثبیت MVP و قبل از فعال‌سازی Backend/Sync عمومی |
| CSP روی هاست زنده | CI preview آزمایش شده؛ headerهای psqh.ir/cPanel تأیید نشده | مشاهده response headers و Report-Only قابل پایش قبل از Enforce |

## 6. ترتیب تحویل / Delivery sequence

1. **اکنون — Product inventory:** تکمیل این ماتریس و ثبت فقط شکاف‌های واقعی (KAN-31).
2. **Data integrity:** ادغام اصلاح guardهای رکوردهای missing/recycled پس از CI سبز (PR #76)؛ حفظ smoke/regressionهای مربوط به داده.
3. **MVP readiness:** بازبینی سریع جریان‌های اصلی در Web/PWA، Windows، Linux و Android؛ بدون اجرای مجدد build همه پلتفرم‌ها برای تغییرات نامرتبط.
4. **Release follow-up:** Release جامع `all-platforms/v1.1.2` در 2026-12-18 منتشر و immutable شده است (16 assets). کار باقی‌مانده پذیرش همان artifactها، store submission و اصلاح نام Windows در انتشار بعدی است؛ Release فعلی را بازنویسی نکنید.
5. **Phase 2:** macOS/iOS و سپس Backend/Sync و Module Registry.
6. **Post-MVP hardening:** آزمون جامع، penetration test، CSP زنده، تکمیل KAN-16/17 و benchmark دستگاهی رمزگذاری.

## 7. حداقل gateهای غیرقابل حذف / Minimum non-negotiable gates

برای رسیدن سریع‌تر به محصول، تست جامع همه پلتفرم‌ها را به بعد منتقل می‌کنیم؛ اما این موارد پیش از انتشار MVP حذف نمی‌شوند:

- CI هدفمند برای کد تغییرکرده و build قابل تولید.
- حفظ داده پس از restart و نبود خرابی/حذف ناخواسته در عملیات اصلی.
- حداقل smoke test برای create/edit/delete/restore و Backup/Restore.
- صحت artifact، نسخه، checksum و امکان دریافت سورس متناظر.
- عدم انتشار با secret یا کلید امضا افشاشده؛ عدم تغییر بی‌دلیل signing configuration.
- اعلام صادقانه محدودیت‌ها: Sync ابری و macOS/iOS تا زمان تکمیل، قابلیت تحویل‌شده محسوب نمی‌شوند.

## 8. مالکیت و به‌روزرسانی / Ownership

- Jira: KAN-38 (Product/UX) و KAN-31 (Feature acceptance matrix).
- ماتریس فقط با شواهد UI/Service/DB و نام تست/CI به‌روزرسانی شود.
- «کد موجود» را به «تأییدشده» ارتقا ندهید مگر نتیجه CI یا پذیرش واقعی همان نسخه ثبت شده باشد.
- این سند مبنای اولویت‌بندی MVP است؛ نقشه نهایی شش پلتفرم و Sync همچنان برقرار است.
