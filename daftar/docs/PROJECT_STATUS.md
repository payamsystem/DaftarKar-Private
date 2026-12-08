# وضعیت پروژه و نقشه راه DaftarKar

- تاریخ بازبینی: 2026-12-08
- مرجع سورس: شاخه `development`
- Commit مبنا: `163db5fd29e59826c62046814055918e23dba53d`
- مخزن توسعه: `payamsystem/DaftarKar-Private`
- وضعیت: در حال توسعه؛ Sync شبکه‌ای و معماری پلاگینی هنوز عملیاتی نیستند.

## هدف محصول

DaftarKar یک برنامه محلی‌محور برای مدیریت کسب‌وکار شخصی است. جهت‌گیری محصول:

- یک کدبیس مشترک و تجربه یکپارچه برای Web/PWA، Windows، Linux، macOS، Android و iOS
- کارکرد اصلی بدون اینترنت و نگهداری محلی داده‌ها
- Sync دوطرفه و امن پس از اتصال، با حفظ قابلیت Offline-first
- ماژول‌های مستقل از نظر مسئولیت، قرارداد و چرخه عمر
- حفظ داده در ارتقا، نصب مجدد، backup/restore و تعویض دستگاه
- Backend مبتنی بر PHP REST و MySQL/MariaDB متناسب با میزبانی cPanel؛ بدون نیاز به Node daemon دائمی

## وضعیت فعلی قابلیت‌ها

| حوزه | وضعیت سورس/CI | آنچه هنوز اثبات نشده |
|---|---|---|
| Web/PWA | Vite PWA و Service Worker در سورس وجود دارد | استقرار واقعی، سناریوهای مرورگر و Sync شبکه‌ای چنددستگاهی |
| Windows | Tauri 2 و workflow ساخت installer وجود دارد | انتشار عمومی و پشتیبانی نسخه‌های مختلف Windows در محیط کاربر |
| Android | Tauri 2، workflow APK و تست emulator وجود دارد | انتشار/امضای نهایی و سازگاری تمام دستگاه‌های واقعی |
| Linux | هنوز workflow و بسته‌بندی تأییدشده ندارد | build، نصب، ارتقا، فایل و اعلان |
| macOS | هدف آینده Tauri است | build، signing/notarization و آزمون واقعی |
| iOS | پیکربندی و CI تأییدشده ندارد | تشخیص پلتفرم، فایل، Keychain، اعلان و build/signing روی macOS |
| Local-first | Dexie/IndexedDB و داده محلی موجود است | آزمون جامع تمام سناریوهای بازیابی در همه پلتفرم‌ها |
| Sync محلی | جداول Dexie نسخه 2 و helper اتمیک Outbox موجودند | device identity، workspace context، remote apply و اتصال سرویس‌های دامنه |
| Backend | طراحی PHP REST/MySQL مستند شده | API، schema سرور، احراز هویت، مجوزها و استقرار cPanel |
| ماژولار بودن | جداسازی نسبی صفحات، سرویس‌ها و domainها | Registry، قرارداد، مالکیت schema و فعال/غیرفعال‌سازی مستقل |

## وضعیت Sync با جزئیات

### انجام‌شده

- اسناد معماری، پروتکل، ماتریس داده و ممیزی مسیرهای نوشتن ایجاد شده‌اند.
- Dexie schema version 2 چهار جدول داخلی `sync_state`, `sync_outbox`, `sync_conflicts`, `sync_tombstones` را اضافه می‌کند.
- `executeLocalCommand` می‌تواند mutation محلی و درج Outbox را در یک تراکنش Dexie انجام دهد.
- تست‌های helper برای موفقیت، rollback، شناسه تکراری و اعتبارسنجی payload/revision/dependency نوشته شده‌اند.

### انجام‌نشده

- هیچ Service تجاری هنوز به `executeLocalCommand` متصل نیست.
- هیچ دستگاه یا workspace واقعی ثبت و مدیریت نمی‌شود.
- هنوز Sync engine، شبکه، API، حساب کاربری یا backend عملیاتی وجود ندارد.
- remote apply و حل تعارض در محصول پیاده‌سازی نشده‌اند.
- داده مالی هنوز نباید وارد صف Sync شود.

## وضعیت Git و CI در زمان بازبینی

- `main` و `development` هر دو روی Commit `163db5f` قرار دارند.
- PRهای 1 تا 5 ادغام شده‌اند؛ در زمان بازبینی PR بازی وجود نداشت.
- Windows/verification workflow روی merge commit موفق بوده است: [Run 47991410016](https://github.com/payamsystem/DaftarKar-Private/actions/runs/47991410016).
- Android workflow روی merge commit موفق بوده است: [Run 47991410038](https://github.com/payamsystem/DaftarKar-Private/actions/runs/47991410038).
- شاخه `feature/android-app` عمداً در این بازبینی حذف نشده؛ workflow فعلی هنوز آن را به‌عنوان شاخه trigger می‌شناسد.
- هیچ تغییری به مخزن عمومی upstream ارسال نمی‌شود.

## نقشه راه اجرایی

### مرحله 1 — پاک‌سازی مستندات و ممیزی معماری ماژولار
- [x] ثبت وضعیت پروژه و نقشه راه
- [x] ایجاد فهرست مرکزی مستندات
- [x] ممیزی اولیه مرزهای فعلی ماژول‌ها
- [ ] تکمیل dependency graph و مالکیت تمام جدول‌ها/فیلدها
- [ ] تصمیم درباره ماژول‌های ضروری و اختیاری
- [ ] تصویب قرارداد Module Registry و migration ownership

### مرحله 2 — تثبیت هسته ماژولار
- ایجاد registry ایستا درون برنامه (بدون نصب افزونه runtime)
- انتقال تدریجی route و navigation به تعریف ماژول‌ها
- قرارداد عمومی سرویس‌ها و وابستگی‌ها
- قابلیت disable امن بدون حذف داده
- تست‌های جلوگیری از import مستقیم بین ماژول‌ها

### مرحله 3 — تکمیل زیرساخت محلی Sync
- device identity پایدار
- workspace محلی و انتخاب workspace فعال
- Notes به‌عنوان pilot با create/update/pin/soft-delete
- remote apply بدون تولید Outbox مجدد
- تست رابطه‌های اختیاری و پیوست‌های local-only

### مرحله 4 — Backend روی cPanel
- بررسی نسخه واقعی PHP و MySQL/MariaDB و محدودیت‌های هاست
- طراحی schema و migration سرور
- API نسخه‌بندی‌شده، احراز هویت، نشست و مدیریت دستگاه
- Push/Pull، cursor، idempotency، revision و audit سمت سرور

### مرحله 5 — گسترش Sync دامنه‌ای
- Ideas و AI tools
- Projects و Tasks
- CRM
- Reminders و Growth
- Finance و Obligations در آخر و با قواعد تعارض تخصصی

### مرحله 6 — تکمیل شش پلتفرم و انتشار
- workflowهای Linux/macOS/iOS
- آزمون نصب، ارتقا، backup/restore و نگهداری داده
- آزمون offline/reconnect و چنددستگاهی
- امنیت، امضا و فرایند انتشار

## معیار گزارش وضعیت

هر گزارش پیشرفت باید این موارد را جدا کند:
1. فایل‌ها تغییر کرده‌اند یا فقط طراحی شده‌اند؟
2. Commit و Push انجام شده؟
3. کدام workflowها واقعاً اجرا شده‌اند؟
4. کدام تست‌ها موفق/ناموفق/اجرا‌نشده‌اند؟
5. چه چیزی هنوز نیازمند تأیید یا تست دستی است؟
