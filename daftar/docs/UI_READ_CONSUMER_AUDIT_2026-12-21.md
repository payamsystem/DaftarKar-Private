# ممیزی AST مصرف‌کننده‌های خواندن UI و Zustand

تاریخ: 2026-12-21

## هدف
این ممیزی، callsiteهای خواندن داده از Zustand را به جدول Dexie نگاشت می‌کند تا inventory صفحه‌ای قبلی با شواهد قابل بازتولید تکمیل شود.

## پوشش استاتیک
- selectorهای `useData(state => ...)` و selectorهای معرفی‌شده از طریق helperهای ساده مانند `useShallow(LINK_SELECTOR)`؛ فراخوانی بدون selector یعنی `useData()` به همه ۲۴ عضو `DATA_TABLES` و `backup_history` نگاشت می‌شود.
- `useData.getState()` و `getData()`، شامل دسترسی property و destructuring مستقیم یا از متغیر snapshot
- helperهای جدول‌محور `useAlive(table)` و `useById(table)`
- helper ثابت `useSettings()` که به `app_settings` نگاشت می‌شود
- طبقه‌بندی مصرف‌کننده به page/form/component/hook/store/service/domain/other/test

## خروجی
فرمان: `npm run audit:ui-reads`

در Shared Validation، JSON با نام `daftar-ui-read-consumers-<sha>` و retention هفت‌روزه بارگذاری می‌شود. برای هر جدول، تعداد callsiteها، نوع مصرف‌کننده و مسیر فایل‌ها ثبت می‌شود. Dynamic selectors و table arguments نامشخص جداگانه گزارش می‌شوند و به جدول خاصی نسبت داده نمی‌شوند.

## محدودیت‌ها
- این ابزار inventory استاتیک است، نه اثبات کامل رفتار runtime.
- عبور داده از توابع دلخواه، reflection، نام property ساخته‌شده با string، دسترسی بیرون `src` و callsiteهایی که checker نتواند resolve کند ممکن است پوشش داده نشوند.
- خواندن مستقیم Dexie از طریق متدهای جدول در `audit-database-access.mjs` جداگانه inventory می‌شود.
- هر جدول با صفر read callsite در این گزارش به معنی dead table نیست؛ ممکن است از direct Dexie, dynamic access, import/export, backup یا مسیرهای زیرساختی استفاده شود.
- فراخوانی `useData()` بدون selector یک subscription به کل state است؛ ابزار آن را محافظه‌کارانه به ۲۵ جدول Store (۲۴ `DATA_TABLES` به‌علاوه `backup_history`) نسبت می‌دهد. این نگاشت به معنی استفاده از تک‌تک فیلدها در runtime نیست.
- Dynamic accessها باید دستی triage شوند؛ ابزار عمداً آن‌ها را حدس نمی‌زند.

## معیار پذیرش این گام
1. استخراج دقیق ۳۱ جدول از schema؛ تغییر ناخواسته تعداد جدول‌ها باعث fail می‌شود.
2. صفر TypeScript parse error.
3. ثبت Artifact در CI.
4. حفظ جداسازی dynamic accessها و عدم ادعای پوشش کامل.
