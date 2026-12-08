# گراف اولیه وابستگی ماژول‌ها و سرویس‌ها

- تاریخ بررسی: 2026-12-08
- شاخه: `development`
- Commit مبنای مشاهده سورس: `8d3ab8277a3c4d9338b48839d9da75290b2e372b`
- روش: بررسی importهای ابتدای فایل‌ها و مسیرهای orchestration شناخته‌شده
- وضعیت: گراف اولیه دستی؛ هنوز خروجی تحلیل AST کل مخزن نیست و کامل تلقی نمی‌شود.

## وابستگی مستقیم سرویس‌ها

| مبدأ | مقصد | شاهد/دلیل | ارزیابی |
|---|---|---|---|
| `content.ts` | `projects.ts` | تبدیل ایده به پروژه یا تسک از طریق `createProject/createTask` | وابستگی دامنه‌ای؛ نیازمند application command یا contract |
| `projects.ts` | `reminders.ts` | همگام‌سازی یادآوری‌های مرتبط با پروژه/تسک | قرارداد Reminder target لازم است |
| `finance.ts` | `reminders.ts` | همگام‌سازی یادآوری سررسید طرح/پرداخت | قرارداد Reminder لازم است |
| `obligations.ts` | `finance.ts` | ثبت پرداخت تعهد از طریق `createTransaction` | عملیات چنددامنه‌ای؛ باید command اتمیک و مرز تراکنش روشن داشته باشد |
| `obligations.ts` | `reminders.ts` | ایجاد/به‌روزرسانی یادآوری سررسید | قرارداد Reminder لازم است |
| `trash.ts` | `finance.ts` | بازیابی تراکنش با `restoreTransaction` | بازیابی مالی باید از مالک Finance عبور کند؛ جهت وابستگی باید بازبینی شود |
| `settings.ts` | جداول چند حوزه | `categoryUsage` مستقیماً transactions/projects/customers/growth_activities/ai_tools/ideas/notes/tasks را می‌خواند | وابستگی cross-cutting؛ پیشنهاد: usage providerهای ثبت‌شده در registry |
| `backup.ts` | همه جداول `DATA_TABLES` | export/import/wipe با تراکنش روی فهرست مرکزی جداول | سرویس زیرساختی؛ نیازمند مشارکت قرارداد backup ماژول‌ها |

نکته: `finance.ts` توابع `domain/obligations.ts` را import می‌کند؛ این وابستگی به domain است، نه import مستقیم `services/obligations.ts`. در شواهد بررسی‌شده، چرخه مستقیم finance-service ↔ obligations-service تأیید نشده است.

## وابستگی نماهای تجمیعی

| مبدأ | حوزه‌های مصرف‌شده | نقش |
|---|---|---|
| `domain/calendar.ts` | tasks، crm/follow-ups، projects، obligations/installments، reminders، links | ساخت رویدادهای تقویم از چند حوزه |
| `domain/attention.ts` | crm، growth، obligations، projects، reminders، tasks | محاسبه فهرست موارد نیازمند توجه |
| `domain/reports.ts` | finance، projects | read model گزارش |
| `pages/Dashboard.tsx` | store مرکزی، finance، obligations، projects، tasks، crm، growth، advertising، attention، reminders و settings | داشبورد تجمیعی با عملیات سریع چندحوزه‌ای |
| `AppShell.tsx` | store/settings، derived hooks، navigation، فرم‌ها، overlayها و NativeBridge | پوسته سراسری و میزبان قابلیت‌های مشترک |

این نماها نباید مالک داده‌های دامنه‌ای شوند. در معماری هدف، هر حوزه باید provider/read model عمومی ارائه کند و نماهای تجمیعی فقط providerهای ماژول‌های فعال را مصرف کنند.

## نقاط تمرکز زیرساختی

- `src/db/db.ts`: همه ۳۰ جدول و نسخه‌های Dexie را در یک کلاس تعریف می‌کند.
- `src/store/data.ts`: تمام `DATA_TABLES` و `backup_history` را با liveQuery به یک Zustand store مرکزی mirror می‌کند.
- `src/app/routes.tsx`: routeهای تمام حوزه‌ها را در یک آرایه مرکزی ثبت می‌کند.
- `src/components/layout/nav.tsx`: منوی تمام حوزه‌ها را در `NAV_GROUPS` ثابت نگه می‌دارد.
- `src/services/trash.ts`: برای purge روابط بین CRM، Finance، Work، Knowledge، Growth و Reminders را در یک transaction هماهنگ می‌کند.
- `src/services/backup.ts`: عملیات backup/restore روی تمام جدول‌های `DATA_TABLES` را متمرکز می‌کند.

## ریسک‌ها و اقدام معماری پیشنهادی

1. **Cross-domain write:** تبدیل ایده، پرداخت تعهد، حذف دائمی و restore می‌توانند چند جدول یا حوزه را تغییر دهند. این‌ها باید application commandهای نام‌دار با transaction scope صریح داشته باشند.
2. **Category usage:** هسته تنظیمات برای جلوگیری از حذف دسته، به جدول‌های هشت حوزه وابسته است. ماژول جدید باید بدون تغییر دستی یک تابع مرکزی بتواند usage provider خود را ثبت کند.
3. **Trash:** حذف دائمی چند نوع parent، foreign keyها و childها را تغییر می‌دهد. مالکیت FK و سیاست soft-delete/hard-delete باید در هر ماژول تعریف شود؛ orchestration مشترک فقط ترتیب و transaction را هماهنگ کند.
4. **Backup:** export/import مرکزی لازم است، اما schema validation و سازگاری هر ماژول باید قرارداد versioned داشته باشد. داده device-local باید از backup قابل انتقال تفکیک شود.
5. **Aggregation:** Calendar، Attention، Dashboard و Reports باید در غیاب یک provider همچنان قابل استفاده بمانند و خطای یک حوزه کل برنامه را متوقف نکند.
6. **Static imports:** مسیرهای import بین صفحات و سرویس‌ها هنوز به registry یا public API محدود نشده‌اند؛ enforce کردن boundary tests پس از تکمیل graph لازم است.

## گراف مفهومی فعلی

```mermaid
flowchart LR
  content --> projects
  projects --> reminders
  finance --> reminders
  obligations --> finance
  obligations --> reminders
  trash --> finance
  settings --> finance
  settings --> crm
  settings --> work
  settings --> growth
  settings --> advertising
  settings --> knowledge
  calendar --> crm
  calendar --> work
  calendar --> finance
  calendar --> growth
  calendar --> reminders
  attention --> crm
  attention --> work
  attention --> finance
  attention --> growth
  attention --> reminders
  reports --> finance
  reports --> work
  dashboard --> attention
  dashboard --> finance
  dashboard --> crm
  dashboard --> work
  dashboard --> growth
  dashboard --> advertising
  dashboard --> reminders
  backup --> allDataTables
```

این شکل جهت وابستگی‌های مشاهده‌شده را خلاصه می‌کند؛ `allDataTables` یک مفهوم تجمیعی است، نه ماژول تجاری.

## کارهای لازم برای تکمیل گراف

- [ ] استخراج خودکار import graph از تمام فایل‌های TypeScript/TSX با AST.
- [ ] تفکیک importهای type-only، runtime و dynamic import.
- [ ] کشف چرخه‌های import واقعی و وابستگی‌های غیرمستقیم.
- [ ] افزودن write edges و read edges جداگانه.
- [ ] اتصال هر edge به آزمون یا قرارداد معماری.
- [ ] به‌روزرسانی گراف بعد از هر refactor ماژولی.

## محدودیت

این سند گراف اولیه‌ای است که از فایل‌های مشخص‌شده و خوانده‌شده در این مرحله استخراج شده است؛ نباید به‌عنوان ممیزی کامل کل مخزن یا اثبات نبود چرخه import تلقی شود.
