# گراف وابستگی ماژول‌ها و سرویس‌ها

- تاریخ بررسی: 2026-12-08
- Commit مبنای سورس: `c84a8af53faa7de3e0eb71a6c187e9f37b703b17`
- شاخه: `audit/module-phase1`
- وضعیت: گراف شواهدیِ دور دوم؛ ابزار AST برای تمام فایل‌های TS/TSX اضافه شده و اجرای CI/بازبینی خروجی آن در انتظار است.
- گزارش تکمیلی: [MODULE_PHASE1_DETAILED_AUDIT.md](MODULE_PHASE1_DETAILED_AUDIT.md)

## 1. Service-to-Service edges تأییدشده

| مبدأ | مقصد | شاهد در سورس | نکته معماری |
|---|---|---|---|
| content | projects | `convertIdeaToProject/Task`، `createProject/createTask` | عملیات چندحوزه‌ای و غیراتمیک در وضعیت فعلی |
| projects | reminders | `syncRelativeReminders` | Reminder provider/contract لازم |
| finance | reminders | `syncPlanReminder` و `syncInstallmentReminders` | side effect یادآوری باید قابل بازسازی باشد |
| obligations | finance | `createTransaction` در ثبت پرداخت | command پرداخت چنددامنه‌ای |
| obligations | reminders | `syncPlanReminder`, `syncRelativeReminders` | مرز transaction/commit روشن شود |
| trash | finance | `restoreTransaction` | منطق restore مالی در مالک Finance باقی بماند |

## 2. وابستگی UI و FormHost به Serviceها

- `routes.tsx` → page components (lazy import)؛ Routeها هنوز Registry-driven نیستند.
- page components → `store/data.ts` و `openForm`؛ بیشتر CRUD از طریق فرم‌ها انجام می‌شود.
- `FormHost.tsx` → FinanceForms, CrmForms, WorkForms, MoreForms, ViewModals؛ `REGISTRY` فرم‌ها را با `FormType` ثابت نگاشت می‌کند.
- FinanceForms → finance/obligations/reminders services؛ CrmForms → crm services؛ WorkForms → projects/reminders services؛ MoreForms → growth/marketing/content services.
- Notes/Ideas/AiTools، Tasks، Reminders و Dashboard بخشی از عملیات را مستقیم از Serviceها اجرا می‌کنند.
- `Overlays.tsx` برای علامت‌گذاری اعلان خوانده‌شده از `services/notificationState.ts` استفاده می‌کند؛ write از Service layer عبور می‌کند.
- `AppShell`، ReminderWatcher و NativeBridge را hard-code می‌کند؛ `boot.ts` نیز DB/defaults/seed/liveQuery را بدون Module Registry مقداردهی می‌کند.

این Form Registry محلی، Module Registry کل برنامه نیست.

## 3. وابستگی‌های خدمات زیرساختی

| مبدأ | مقصد/محدوده | شاهد |
|---|---|---|
| settings | Finance, Work, CRM, Growth, Knowledge | `categoryUsage` هشت جدول را می‌شمارد |
| backup | ۲۳ جدول `BACKUP_TABLES` برای فایل قابل‌انتقال؛ ۲۴ جدول `DATA_TABLES` برای Reset | export/import/merge و wipe محلی؛ `notification_state` فقط در Reset |
| trash | چند حوزه | REFERENCES و child cleanup در purge |
| base | DB و lib | دسترسی مشترک به Dexie، validation و logActivity |

## 4. Domain/read-model edges

- `attention` → crm, growth, links, obligations, projects, reminders, tasks
- `links` → crm, growth, obligations, projects, tasks
- `calendar` → tasks, crm, projects, obligations, reminders, links؛ وابستگی `TablesState` به store فقط type-only است.
- `notificationPlan` → attention, crm, growth, links, obligations, projects, reminders, tasks
- `reports` → finance, projects
- `search` → store/data (type-only), labels؛ query روی CRM/Work/Finance/Knowledge/Reminders اجرا می‌شود.

این لایه‌ها read model و policy helper هستند؛ نباید مالک mutation حوزه‌ها شوند.

## 5. گراف مفهومی فعلی

```mermaid
flowchart LR
  content --> projects
  projects --> reminders
  finance --> reminders
  obligations --> finance
  obligations --> reminders
  trash --> finance
  settings --> categories
  settings --> finance
  settings --> crm
  settings --> work
  settings --> growth
  settings --> knowledge
  calendar --> crm
  calendar --> work
  calendar --> finance
  calendar --> reminders
  attention --> crm
  attention --> work
  attention --> finance
  attention --> growth
  attention --> reminders
  reports --> finance
  reports --> work
  backup --> allDataTables
```

این شکل وابستگی‌های دامنه‌ای را خلاصه می‌کند؛ تمام importهای utility، type-only و UI در آن نمایش داده نشده‌اند.

## 6. چرخه‌ها و محدودیت استنتاج

- در importهای مستقیمِ فایل‌های Service و Domain که در این دور خوانده شدند، چرخه service↔service آشکاری مشاهده نشد.
- این مشاهده اثبات نبود cycle در کل مخزن نیست؛ صفحات، components، hooks، platform، test و dynamic imports هنوز به‌صورت AST کامل تحلیل نشده‌اند.
- import graph کامل باید type-only، runtime، dynamic import و re-export را جدا کند و resolution alias `@/*` را با `tsconfig.app.json` انجام دهد.

## 7. تمرکزهای معماری

- Route: `src/app/routes.tsx` — تعریف مرکزی و ثابت.
- Navigation: `src/components/layout/nav.tsx` — `NAV_GROUPS` ثابت.
- Database: `src/db/db.ts` — تمام ۳۰ جدول در یک Dexie class.
- Store: `src/store/data.ts` — mirror کردن ۲۴ جدول + `backup_history`.
- Trash: orchestration چندحوزه‌ای و FK detach.
- Backup: export/import سراسری و schema validation متمرکز.
- Sync: `executeLocalCommand` وجود دارد اما Serviceهای تجاری بررسی‌شده هنوز به آن متصل نیستند.

## 8. استخراج خودکار و اقدامات باقی‌مانده

- [x] ابزار AST در `scripts/audit-module-architecture.mjs` اضافه شد؛ از TypeScript compiler API و تنظیمات `tsconfig.app.json` برای resolution aliasها استفاده می‌کند.
- [x] فرمان `npm run audit:modules` به package scripts اضافه شد.
- [x] اجرای فرمان به Windows و Android CI افزوده شد؛ هر دو workflow روی head PR #7 موفق شدند.
- [x] بازبینی خروجی CI: ۱۵۸ فایل، ۱۲۲۹ edge داخلی، ۱۰۳۹ runtime edge تولید و بدون runtime cycle یا خطای resolution.
- [x] تفکیک edgeهای runtime، type-only، dynamic و re-export در ابزار و گزارش CI.
- [x] SCC/cycle detection برای runtime graph؛ ممنوعیت import بین ماژول‌ها هنوز پیاده‌سازی نشده است.
- [ ] read/write edges برای page، service، domain و store.
- [ ] boundary tests و نگهداری خودکار graph در CI.


## 9. نتیجه واقعی اجرای AST در PR #7

روی head اولیه PR #7، ابزار ۱۵۸ فایل (۱۴۶ production و ۱۲ test) و ۱۲۲۹ edge داخلی را استخراج کرد: ۱۰۹۱ runtime، ۹۷ type-only و ۴۱ dynamic. گراف runtime تولید ۱۰۳۹ edge دارد. هیچ runtime SCC/cycle، parse error، unresolved local import یا dynamic import غیر literal گزارش نشد؛ هفت import asset/resource خارج از گراف TS نگه داشته شدند. این نتیجه با موفقیت هر دو workflow Windows و Android تأیید شد. هنوز تشخیص importهای ممنوع بر اساس مالکیت ماژول، read/write edgeها و boundary test خودکار ساخته نشده است.


## بازتطبیق پس از اصلاحات main — 2026-12-14

این بخش بر وضعیت فعلی main اولویت دارد؛ بخش‌های پیشین این فایل‌ها، گزارش تاریخی زمان نگارش خود هستند.

- یافته F2-08 و F2-09 در PR #33 رفع شده‌اند؛ شرح قدیمی «دو commit مستقل فرم و Reminder» و «pre-read تعهد خارج transaction» دیگر وضعیت فعلی سورس نیست.
- `wipeAllData` در `services/backup.ts` ابتدا Snapshot محلی می‌گیرد و سپس پاک‌سازی همه `DATA_TABLES` و ساخت defaults را در یک transaction انجام می‌دهد. تست `rolls back the entire reset when default initialization fails` در `services/__tests__/audit.test.ts` بازگشت نام مشتری seedشده، تعداد حساب‌ها و دسته‌بندی‌ها، وجود defaultAccountId در تنظیمات app و باقی‌ماندن یک snapshot را بررسی می‌کند؛ این assertionها به‌تنهایی rollback تمام ۲۴ جدول را اثبات نمی‌کنند؛ snapshot پیشین عمداً بیرون transaction باقی می‌ماند.
- `importBackup` نیز در transaction واحد خود، Replace/Merge، بازسازی defaults در حالت Replace بدون تنظیمات و درج `backup_history` را انجام می‌دهد. Snapshot پیش از restore جداگانه است و برای undo باقی می‌ماند.
- `emptyTrash` همه purgeهای batch را زیر transaction بیرونی اجرا می‌کند؛ failure وسط batch باید کل batch را rollback کند. این رفتار با تست `rolls back every purge in emptyTrash when a later item fails` در `services/__tests__/audit.test.ts` پوشش داده شده است: شکست حذف مورد دوم باید soft-delete مورد اول و FKهای تراکنش را rollback کند.
- `Overlays.tsx` دیگر مستقیماً `notification_state` را نمی‌نویسد؛ write از `services/notificationState.ts::markNotificationsRead` انجام می‌شود و Store مسیر read است.
- Sync همچنان صرفاً زیرساخت محلی است؛ هیچ Service تجاری از `executeLocalCommand` استفاده نمی‌کند.

این تطبیق از سورس main و تست‌های موجود انجام شد؛ برای این اصلاحیه تست جدید یا تغییر runtime انجام نشده است.


## بازبینی جاری KAN-16 — 2026-12-20

- Schema جاری Dexie v4 شامل ۳۱ جدول است؛ `snapshot_staging` پنجمین جدول زیرساخت Sync و خارج از `DATA_TABLES`/Backup است.
- `notification_state` از نظر runtime در Service نوشته و از Store خوانده می‌شود؛ طبق D-015 باید در فایل قابل‌انتقال Backup نباشد. اجرای این سیاست در PR #168 انجام شده و منتظر CI است.
- `AccountSync.tsx` مسیر مستقیم DB در UI برای وضعیت و تعارض‌های Sync است؛ تمام فرم‌های دامنه همچنان از Serviceهای مالک حوزه استفاده می‌کنند.
