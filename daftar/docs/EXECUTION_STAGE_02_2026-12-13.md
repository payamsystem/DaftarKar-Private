# گزارش آغاز مرحله دوم — تثبیت خط مبنا و ممیزی مسیرهای داده
تاریخ: 2026-12-13

## 1. هدف مرحله
مرحله دوم بر تکمیل ممیزی معماری داده متمرکز است. پیش از هر refactor، اتصال Outbox یا پیاده‌سازی Sync شبکه‌ای باید مالکیت جدول‌ها، مسیرهای read/write، تراکنش‌ها و رفتار بازیابی داده با شواهد سورس روشن شود.

## 2. Snapshot زنده GitHub
این Snapshot مستقیماً از GitHub REST API خوانده شد:
- مخزن: `payamsystem/DaftarKar-Private`
- Default branch: `main`
- HEAD در آغاز ممیزی: `ad376c032333b5ad33eadb92d3b067cac27399ce`
- Visibility: Public؛ مخزن Archived نیست.
- شاخه‌های عادی: فقط `main`
- Pull Request باز: صفر
- GitHub Release: صفر
- Git Tag: صفر
- GitHub Actions workflow runs: تعداد ۵۱
- آخرین Run در این Snapshot: #51 / `49111993242`، نتیجه `success`، روی SHA بالا؛ تغییرات docs-only بوده و shared-code job عمداً Skip شده است.
- Workflow موجود: فقط `.github/workflows/shared-validation.yml`.
- این Workflow برای تغییرات کد، typecheck، lint، unit/integration، audit معماری، audit دیتابیس، اعتبارسنجی config بومی و Browser E2E را روی Linux اجرا می‌کند. برای تغییرات مستنداتی فقط classifier و diff whitespace check اجرا می‌شود.
- Workflow مستقل build/release برای هیچ‌یک از شش پلتفرم فعلاً وجود ندارد.

## 3. اصلاحات مستنداتی انجام‌شده در آغاز مرحله
پس از تطبیق اسناد با وضعیت زنده:
- `ROADMAP.md` در commit `c88cd43c7a863fef93a38ea311869a5f35502588` به‌روزرسانی شد.
- `PROJECT_STATUS.md` در commit `95b247d9658ffc34d97992f88bdf377af7b9d7a7` به‌روزرسانی شد.
- SHA آخرین docs-only CI و شماره Run به مقادیر زنده اصلاح شد.
- مقدار Publisher دسکتاپ از فایل واقعی `daftar/src-tauri/tauri.conf.json` دوباره بررسی شد و برابر `Payam System` است؛ گزارش baseline قدیمی که این مورد را باز می‌دانست دیگر معتبر نیست.
- وجود `.github/workflows/shared-validation.yml` مستقیماً تأیید شد؛ گزارش baseline قدیمی که حذف بودن Workflow را می‌گفت، متعلق به Snapshot قبل از بازسازی CI است.
- فایل ریشه `LICENSE` در main وجود ندارد.
- `THIRD_PARTY_NOTICES.md` موجود است، اما خودش صریحاً ناقص بودن فهرست را اعلام می‌کند.

## 4. خط مبنای فنی موجود
طبق گزارش مرحله اول و ماتریس Read/Write:
- اسکن AST قبلی ۱۶۱ فایل TS/TSX و ۳۰ جدول Dexie را پوشش داده است.
- در اجرای ثبت‌شده، صفر متد ناشناخته و صفر خطای parse گزارش شده؛ ۳۳ دسترسی پویا/ارجاع جدول/ایندکس برای طبقه‌بندی دستی باقی مانده است.
- ماتریس `MODULE_READ_WRITE_MATRIX.md` برای هر ۳۰ جدول مالک‌های نوشتن و مصرف‌کننده‌های مهم را به‌صورت اولیه ثبت کرده، اما consumer inventory کامل UI/selector/page و callsiteهای غیرمستقیم هنوز نهایی نیست.
- `backup.ts` و `trash.ts` مسیرهای حساس چندجدولی هستند و باید از نظر atomicity، rollback، recovery و referential integrity بررسی شوند.
- `notification_state` از نظر Sync دستگاهی طبقه‌بندی شده، اما در Backup فعلی قابل‌انتقال است؛ سیاست آن هنوز حل نشده است.
- `app_settings` داده ترکیبی دستگاه/workspace دارد و مرزبندی فیلدهای آن برای Sync باید تعیین شود.
- Outbox و helper محلی وجود دارند، اما Serviceهای تجاری به آن متصل نیستند؛ Push/Pull، remote apply و conflict resolution عملیاتی وجود ندارند.

## 5. کارهای اجرایی مرحله دوم
### 2.1 — طبقه‌بندی دسترسی‌های پویا
برای هر یک از ۳۳ مورد ثبت‌شده:
- مسیر فایل و تابع را با سورس فعلی تطبیق بده.
- مشخص کن دسترسی bounded است یا واقعاً dynamic/unbounded.
- مشخص کن production است یا test-only.
- نوع عملیات (read/write/table reference/index/transaction) را ثبت کن.
- جدول‌های ممکن و دلیل محدود بودن دامنه را مشخص کن.
- یافته رفع‌شده، باز یا نیازمند اصلاح ابزار AST را تعیین کن.

### 2.2 — تکمیل Consumer Inventory
برای هر جدول:
- مالک اصلی write و سرویس مرجع
- همه write/delete/restore/purge و مسیرهای غیرمستقیم
- Store selector/liveQuery و مصرف‌کننده‌های UI
- route/page/componentهای مصرف‌کننده
- ارتباطات بین‌جدولی و transaction boundary
- وضعیت محلی، workspace، قابل Backup و قابل Sync

### 2.3 — ممیزی بازیابی و اتمیک بودن
به‌طور جداگانه:
- Backup export/import/merge/replace/wipe
- Trash softDelete/restore/purge/emptyTrash
- reset و بازسازی defaults
- خطا در میانه عملیات، rollback، retry و recovery پس از restart
- سازگاری Backup format با Dexie schema و نسخه‌های قبلی

### 2.4 — تصمیم‌های داده
- سیاست Backup برای `notification_state`
- تفکیک فیلدهای device-local و workspace در `app_settings`
- مالکیت و مرزهای ماژول برای تمام ۳۰ جدول
- Essential/Optional و قرارداد dependency؛ بدون اجرای Module Registry تا تصویب قرارداد

## 6. معیار خروج مرحله دوم
- همه ۳۰ جدول به read consumer و write owner مستند و قابل ردیابی باشند.
- تمام ۳۳ مورد dynamic به bounded/unbounded و production/test طبقه‌بندی شوند؛ موارد مبهم باقی‌مانده با owner و اقدام بعدی ثبت شوند.
- مسیرهای Backup/Trash/reset دارای transaction map و سناریوهای شکست/بازیابی باشند.
- تصمیم‌های notification_state و app_settings ثبت و در صورت نیاز با تست پوشش داده شوند.
- هیچ Sync شبکه‌ای یا refactor گسترده قبل از عبور از این معیارها شروع نشود.

## 7. وضعیت Release و آزمون
- در این مرحله Release ساخته نمی‌شود؛ تغییرات آغازین فقط مستنداتی‌اند و artifact قابل نصب تولید نشده است.
- دو تغییر مستنداتی باید از docs-only CI عبور کنند؛ این گزارش به‌تنهایی نتیجه CI را ادعا نمی‌کند.
- اجرای AST/تست‌های جدید روی HEAD فعلی هنوز انجام نشده است. نتایج AST قبلی صرفاً خط مبنا هستند.
- Release بعدی فقط در نقطه عطفی انجام می‌شود که artifact پلتفرمی واقعی ساخته، از SHA ثابت مشتق، checksum شده و آزمون نصب/ارتقا را گذرانده باشد.

## 8. محدودیت‌ها
- GitHub API محتوای فایل و وضعیت مخزن را تأیید می‌کند، اما اجرای محلی npm scripts یا نصب واقعی دستگاه را جایگزین نمی‌کند.
- این گزارش ادعای اجرای مجدد ۳۳ مورد AST یا تست recovery را ندارد.
- وضعیت انتشار عمومی Privacy Policy، مالکیت/منشأ کد موروثی و مجوز نهایی پروژه همچنان نیازمند بررسی مستقل است.
