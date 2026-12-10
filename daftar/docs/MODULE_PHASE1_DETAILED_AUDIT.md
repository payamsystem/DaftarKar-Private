# ممیزی تفصیلی مرحله اول — مرز ماژول‌ها، وابستگی‌ها و مسیرهای تغییر داده

- تاریخ بررسی: 2026-12-08
- مرجع: `payamsystem/DaftarKar-Private`
- Commit مبنای سورس: `c84a8af53faa7de3e0eb71a6c187e9f37b703b17` (Merge PR #6)
- شاخه کاری این گزارش: `audit/module-phase1`
- نوع بررسی: تحلیل ایستای سورس GitHub؛ بدون اجرای build/test جدید در این مرحله
- وضعیت: یافته‌های این دور ثبت شده‌اند؛ ابزار AST روی ۱۵۸ فایل اجرا شده و نتیجه آن در ادامه همین گزارش آمده است. تکمیل ماتریس read/write و تصویب نهایی Essential/Optional هنوز باز است.

## 1. دامنه و روش

فایل‌های زیر مستقیماً بررسی شدند:
- bootstrap و routing: `App.tsx`, `app/routes.tsx`, `components/layout/AppShell.tsx`, `components/layout/nav.tsx`
- persistence و state: `db/db.ts`, `store/data.ts`
- سرویس‌های اصلی: `base.ts`, `content.ts`, `crm.ts`, `finance.ts`, `obligations.ts`, `projects.ts`, `reminders.ts`, `growth.ts`, `marketing.ts`, `settings.ts`, `trash.ts`, `backup.ts`
- domain read models: `attention.ts`, `calendar.ts`, `links.ts`, `notificationPlan.ts`, `reports.ts`, `search.ts` و domainهای حوزه‌ای مرتبط
- مستندات Sync، مالکیت داده و قرارداد پیشنهادی ماژول‌ها

بررسی اولیه importها و دسترسی‌های جدول با خواندن فایل‌ها انجام شد؛ سپس ابزار AST سراسری روی ۱۵۸ فایل TS/TSX اجرا شد. شمارش writeها همچنان static و مبتنی بر فراخوانی‌های قابل مشاهده است، نه trace زمان اجرا. ابزار AST هیچ چرخه runtime در گراف تحلیل‌پذیر گزارش نکرد؛ این نتیجه استقلال کامل ماژول‌ها یا نبود وابستگی رفتاری پنهان را اثبات نمی‌کند.

## 1.1 نتیجه ممیزی AST سراسری

- ۱۵۸ فایل: ۱۴۶ production و ۱۲ test
- ۱۲۲۹ edge داخلی: ۱۰۹۱ runtime، ۹۷ type-only و ۴۱ dynamic
- گراف runtime تولید: ۱۰۳۹ edge
- بدون SCC/runtime cycle، parse error یا unresolved local import در خروجی ابزار
- ۷ import asset/resource از گراف TypeScript کنار گذاشته شدند
- جزئیات و تکرارپذیری اجرا در `MODULE_DEPENDENCY_GRAPH.md` و اسکریپت `scripts/audit-module-architecture.mjs` ثبت شده است.

این نتیجه فقط imports قابل تحلیل ایستا را پوشش می‌دهد؛ ماتریس کامل read/write و وابستگی‌های زمان اجرا همچنان نیازمند بررسی جداگانه‌اند.

## 2. تصویر معماری واقعی

معماری فعلی یک Modular Monolith با جداسازی نسبی است، نه سیستم plugin مستقل:
- Routeها در `app/routes.tsx` یک آرایه مرکزی‌اند و صفحه‌ها lazy-load می‌شوند.
- Navigation در `NAV_GROUPS` ثابت تعریف شده است.
- `AppShell` میزبان پوسته، overlayها، اعلان‌ها و فرم‌های سراسری است.
- `DaftarDB` مالک runtime واحد Dexie و تمام ۳۰ جدول است؛ دو نسخه schema فعلی Dexie برابر ۱ و ۲ هستند.
- `DATA_TABLES` شامل ۲۴ جدول کسب‌وکار است.
- Zustand store در `store/data.ts` با liveQuery، ۲۴ جدول به‌علاوه `backup_history` را mirror می‌کند؛ `snapshots` و چهار جدول `sync_*` در این store نیستند.
- هیچ Module Registry، manifest اجرایی، resolver وابستگی یا enable/disable واقعی در سورس مشاهده نشد.
- `app/boot.ts` دیتابیس را باز می‌کند، default/demo data را آماده می‌کند و `startDataSync` را اجرا می‌کند؛ bootstrap فعلی registry یا lifecycle ماژول ندارد.
- `AppShell` میزبان ثابت `FormHost`، `ConfirmHost`، `NotificationsPanel`، `ReminderWatcher`، `SearchDialog`، `Shortcuts` و `NativeBridge` است؛ این contributionها هنوز قابل ثبت/حذف توسط manifest نیستند.
- `hooks/useDerived.ts` read modelهای memoized مانند Attention، Reminder guard، balances و obligation totals را از چند حوزه می‌سازد.
- helper اتمیک `executeLocalCommand` در لایه Sync وجود دارد، اما سرویس‌های تجاری بررسی‌شده هنوز از آن استفاده نمی‌کنند.

## 3. وابستگی‌های مستقیم تأییدشده

### Service → Service

| مبدأ | مقصد | علت | ریسک/اقدام |
|---|---|---|---|
| content | projects | تبدیل Idea به Project یا Task | orchestration باید command واحد و اتمیک شود |
| projects | reminders | تغییر موعد پروژه/تسک و همگام‌سازی reminder | قرارداد Reminder provider لازم است |
| finance | reminders | به‌روزرسانی یادآوری اقساط پس از تغییر تراکنش | side effect و transaction boundary باید روشن باشد |
| obligations | finance | ثبت پرداخت با ساخت Transaction | command پرداخت باید مالکیت Finance/Obligations را روشن کند |
| obligations | reminders | تنظیم یادآوری طرح اقساط | اثر پس از commit باید صریح و قابل retry باشد |
| trash | finance | بازیابی تراکنش از مسیر اعتبارسنجی Finance | جهت وابستگی فعلی قابل قبول‌تر از نوشتن مستقیم در جدول مالی است |
| settings | چند حوزه | شمارش استفاده از Category در ۸ جدول | registry-based usage provider لازم است |
| backup | همه DATA_TABLES | export/import/wipe متمرکز | مشارکت schema/validator هر ماژول در قرارداد backup لازم است |

### Domain/read model → Domain

- `attention` از CRM، Growth، Links، Obligations، Projects، Reminders و Tasks استفاده می‌کند.
- `links` قواعد معتبر بودن لینک‌های entity را از CRM، Growth، Obligations، Projects و Tasks جمع می‌کند.
- `calendar` از Tasks، CRM، Projects، Obligations، Reminders و Links داده می‌گیرد؛ `TablesState` را به‌صورت type-only از store می‌شناسد.
- `notificationPlan` از Attention، CRM، Growth، Links، Obligations، Projects، Reminders و Tasks استفاده می‌کند.
- `reports` از Finance و Projects استفاده می‌کند.
- `search` روی داده‌های CRM، Work، Finance، Knowledge و Reminders جست‌وجو می‌کند و typeهای store را مصرف می‌کند.

این‌ها read modelهای تجمیعی‌اند؛ مالکیت mutation هیچ‌یک از جدول‌های حوزه‌ای نباید به این فایل‌ها منتقل شود.

## 4. مسیر UI، فرم‌ها و محل واقعی فراخوانی Serviceها

- `routes.tsx` صفحه‌ها را به‌صورت lazy route ثبت می‌کند؛ صفحه‌ها عمدتاً state را از `store/data.ts` می‌خوانند و برای فرم‌ها از `openForm` استفاده می‌کنند.
- `components/forms/FormHost.tsx` یک `REGISTRY: Record<FormType, ComponentType<...>>` ثابت دارد و ۲۴ نوع فرم/نمایش را به componentها متصل می‌کند. این یک registry محدود برای فرم‌هاست، نه Module Registry برنامه.
- فرم‌های `CrmForms.tsx`, `FinanceForms.tsx`, `WorkForms.tsx` و `MoreForms.tsx` مستقیماً Serviceهای دامنه را فراخوانی می‌کنند؛ در نتیجه بسیاری از صفحه‌ها Service را مستقیم import نمی‌کنند، اما مسیر write از طریق FormHost و form registry به Service می‌رسد.
- صفحه‌های Notes، Ideas و AI Tools مستقیماً بخشی از `content.ts` را import می‌کنند؛ Tasks مستقیماً `moveTask` را از Projects می‌گیرد؛ Reminders و Dashboard نیز عملیات Reminder را مستقیماً اجرا می‌کنند.
- Dashboard همچنین `updateSettings` را صدا می‌زند؛ بنابراین Dashboard صرفاً read-only نیست و تعدادی action سریع دارد. در معماری هدف باید read model و command/action از هم جدا شوند.
- `AppShell` میزبان FormHost است و فرم‌های باز را به شکل stack نگه می‌دارد؛ بازکردن فرم تو در تو باید در طراحی module activation و lifecycle حفظ شود.
- در `Overlays.tsx` تابع `markRead` مستقیماً `getDb().notification_state.bulkPut` را از UI اجرا می‌کند؛ این مسیر از Service و command layer عبور نمی‌کند. چون این جدول Device Local است، Outbox لازم ندارد، اما مالکیت و validation آن باید در یک local notification-state repository/service متمرکز شود.

**پیامد:** تحلیل وابستگی صرفاً از imports صفحات، write path واقعی را کامل نشان نمی‌دهد. برای Registry آینده، form typeها، form componentها و Service commandها باید از manifestهای ماژول‌ها جمع‌آوری شوند؛ FormHost باید فقط host مشترک باقی بماند.

## 5. مسیرهای چندجدولی و یافته‌های مهم

### MA-01 — تبدیل Idea به Project/Task اتمیک نیست
در `content.ts`، `convertIdeaToProject` ابتدا `createProject` را اجرا می‌کند و سپس جداگانه `ideas.update` را انجام می‌دهد. `convertIdeaToTask` نیز همین الگو را دارد. شکست مرحله دوم می‌تواند Project/Task ایجادشده اما Idea تبدیل‌نشده باقی بگذارد؛ retry نیز امکان ساخت مورد تکراری دارد.
**پیشنهاد:** application command واحد با transaction scope صریح روی ideas، projects/tasks و activity_log؛ یا طراحی جبران‌سازی idempotent در صورتی که مرز transaction واقعاً قابل اشتراک نباشد.

### MA-02 — پرداخت تعهد/قسط چندمرحله‌ای است
`recordObligationPayment` و `payInstallment` ابتدا اطلاعات والد را می‌خوانند و سپس `createTransaction` را فراخوانی می‌کنند. در پرداخت قسط، `syncPlanReminder` نیز بعد از ایجاد تراکنش اجرا می‌شود. در نتیجه همه مراحل در یک transaction دامنه‌ای واحد قرار ندارند.
**پیشنهاد:** command پرداخت با اعتبارسنجی مجدد والد، ثبت تراکنش و ثبت وضعیت Outbox به‌صورت اتمیک؛ reminder مشتق‌شده یا داخل همان command با scope صریح، یا با job قابل retry و invariant قابل بازسازی مدیریت شود.

### MA-03 — تغییر ساختاری طرح اقساط و Reminder دو commit منطقی دارد
`updateInstallmentPlan` طرح و اقساط را در transaction تغییر می‌دهد، سپس خارج از transaction `syncPlanReminder` را اجرا می‌کند. اگر همگام‌سازی reminder شکست بخورد، طرح ذخیره شده ولی reminder ممکن است قدیمی بماند.
**پیشنهاد:** مشخص‌کردن reminder به‌عنوان projection قابل بازسازی و افزودن retry/reconciliation؛ در Sync نباید آن را command مستقل و ناسازگار تلقی کرد.

### MA-04 — حذف Category دارای فاصله بررسی تا حذف است
`categoryUsage` هشت جدول را می‌شمارد. `deleteCategory` ابتدا این شمارش را انجام می‌دهد و سپس در صورت عدم استفاده، Category و چند مقدار در `app_settings` را جداگانه تغییر می‌دهد؛ این عملیات در یک transaction مشترک نیست.
**ریسک:** race بین شمارش و حذف یا شکست در به‌روزرسانی تنظیمات می‌تواند وضعیت نیمه‌کاره بسازد.
**پیشنهاد:** transaction واحد برای بررسی نهایی usage، حذف/آرشیو و پاک‌سازی defaultها؛ providerهای usage باید در registry ثبت شوند.

### MA-05 — Restore عمومی از مالکیت دامنه عبور نمی‌کند
`trash.restore` برای Transaction به `restoreTransaction` می‌رود، اما برای بقیه جدول‌ها مستقیماً `deletedAt` را null می‌کند. رفتار اعتبارسنجی و side effectها بین موجودیت‌ها یکسان نیست.
**پیشنهاد:** هر ماژول restore handler داشته باشد؛ Trash فقط orchestration کند. restore باید FK، والد فعال، Reminder و activity semantics را بررسی کند.

### MA-06 — Hard deleteها با Sync آینده سازگار نیستند
- `growth.undoOccurrence` رکورد occurrence و برخی siblingهای missed را فیزیکی حذف می‌کند.
- `marketing.deleteChannel` در صورت نبود مصرف‌کننده، channel را فیزیکی حذف می‌کند.
- `settings.deleteCategory` نیز در حالت بدون استفاده، category را فیزیکی حذف می‌کند.
این رفتارها در برنامه local فعلی قابل فهم‌اند، اما برای Sync به tombstone/command معنایی یا سیاست نگهداری نیاز دارند.
**پیشنهاد:** پیش از اتصال این حوزه‌ها به Outbox، semantics حذف/undo و tombstone برای هر کدام تعریف شود.

### MA-07 — Trash purge چندحوزه‌ای اما transaction-aware است
`purge` جدول والد، مراجع، installments، transactions، reminders، growth_occurrences، follow_ups و interactions را در یک Dexie transaction می‌گیرد؛ FKها را null می‌کند و فقط childهای متعلق به همان والد را حذف می‌کند. اصلاح اخیر capture کردن شناسه follow-up/interaction پیش از detach را انجام می‌دهد.
**وضعیت:** باگ orphanهای مستقل در PR #6 رفع شده و تست رگرسیون دارد. این منطق باید به policyهای حذف ماژول‌ها تبدیل شود، نه اینکه برای هر ماژول در Trash مرکزی تکثیر شود.

### MA-08 — Backup/Restore یک workflow زیرساختی سراسری است
`backup.ts` روی `DATA_TABLES` export/import/replace/merge/wipe انجام می‌دهد. اعتبارسنجی FK و invariantهای مالی در همان سرویس مرکزی تعریف شده‌اند.
**پیشنهاد:** هسته فقط envelope، ترتیب و orchestration را نگه دارد؛ هر ماژول schema validator، FK rules، export/import adapter و نسخه سازگاری خودش را ارائه کند. Import پس از فعال‌شدن Sync باید bootstrap/import session باشد، نه CRUD ردیفی Outbox.

## 5. ماتریس شمارش writeهای مستقیم

شمارش static از فراخوانی‌های مستقیم قابل مشاهده در فایل‌هاست؛ helperها، مسیرهای غیرمستقیم و رفتار runtime می‌توانند تعداد واقعی عملیات را تغییر دهند.

| فایل | write calls | Dexie transactions | حوزه/ریسک غالب |
|---|---:|---:|---|
| content.ts | 11 | 0 | سه مفهوم مستقل و تبدیل بین حوزه‌ای |
| crm.ts | 22 | 10 | تبدیل Lead، history و follow-up |
| finance.ts | 10 | 7 | تراکنش و اثر بر اقساط/Reminder |
| obligations.ts | 10 | 4 | پرداخت و بازسازی اقساط |
| projects.ts | 12 | 10 | Project/Task و Reminder |
| reminders.ts | 13 | 1 | داده معنایی و وضعیت اعلان مخلوط |
| growth.ts | 11 | 3 | occurrence و hard-delete در undo |
| marketing.ts | 5 | 3 | channel/campaign و hard-delete |
| settings.ts | 7 | 4 | Category cross-domain و settings |
| trash.ts | 10 | 2 | restore/purge چندحوزه‌ای |
| backup.ts | 11 | 3 | import/merge/wipe سراسری |
| base.ts | 1 | 0 | logActivity مشترک |

این جدول با شمارش‌های قبلی `SYNC_WRITE_PATH_AUDIT.md` هم‌راستا است؛ شمارش‌ها فقط فایل‌های Service را پوشش می‌دهند و writeهای مستقیم UI (از جمله `notification_state` در `Overlays.tsx`)، bootstrap/defaults، store و دسترسی‌های غیرمستقیم را شامل نمی‌شوند؛ بنابراین معیار پوشش کامل runtime نیستند.

## 6. بازبینی مالکیت ۳۰ جدول

- Core/Infrastructure: `app_settings` (نیازمند split)، `categories` (shared taxonomy)، `activity_log`، `notification_state`، `backup_history`، `snapshots` و چهار جدول `sync_*`.
- Finance: `accounts`, `transactions`, `obligations`, `installment_plans`, `installments`.
- CRM: `customers`, `leads`, `interactions`, `follow_ups`.
- Work: `projects`, `tasks`.
- Reminders: `reminders` با entityType/entityId چندریختی.
- Growth: `growth_activities`, `growth_occurrences`, `growth_goals`.
- Advertising: `advertising_channels`, `advertising_campaigns`.
- Knowledge پیشنهادی: `ideas`, `ai_tools`, `notes`.

مجموع ۳۰ جدول: ۲۴ جدول `DATA_TABLES` + دو جدول محلی Backup/Recovery + چهار جدول Sync. `store/data.ts`، ۲۵ جدول (۲۴ + backup_history) را mirror می‌کند.

### نکات FK و رابطه
- `reminders` رابطه polymorphic دارد و FK واقعی Dexie برای تمام entityها ندارد؛ registry باید type guard/handler را نگه دارد.
- `activity_log` نیز ارجاع‌های چندحوزه‌ای دارد و به عنوان جدول Core/Activity باقی می‌ماند.
- `categories` در چند حوزه استفاده می‌شود؛ نوع `kind` namespace کافی و قوی برای ownership مستقل ماژول نیست مگر قرارداد ثبت category kindها اضافه شود.
- `app_settings` ترکیبی از ترجیحات دستگاه و تنظیمات workspace است؛ پیش از Sync باید split مفهومی/فیزیکی شود.
- `notification_state` در ماتریس Sync، Device Local است اما در `DATA_TABLES` قرار دارد و همراه Backup export/import و wipe می‌شود. این یک ناسازگاری سیاستی واقعی است و باید با تصمیم محصول حل شود؛ در این PR رفتار فعلی تغییر نمی‌کند.
- `backup_history` و `snapshots` Device Local هستند و در Backup قابل انتقال فعلی قرار ندارند.
- `DB_SCHEMA_VERSION = 1` در backup به‌عنوان compatibility version نوشته/اعتبارسنجی می‌شود؛ Dexie schema تا version 2 تعریف شده است. این دو version نباید یکی شوند.

## 7. مرزبندی پیشنهادی و Essential/Optional

این بخش پیشنهاد معماری است، نه تصمیم نهایی محصول.

### همیشه فعال / هسته ضروری
- Core runtime: boot، shell، platform adapters، DB coordinator، settings، logging، recovery/backup orchestration، Sync primitives و module registry.
- Reminder capability: موتور معنایی یادآوری و اتصال به اعلان محلی؛ چون موعدها باید مستقل از فعال‌بودن یک حوزه قابل نمایش باشند.
- Dashboard و Calendar به‌عنوان **سطوح اصلی تجربه و read modelهای تجمیعی** پیشنهاد می‌شوند که همیشه در دسترس باشند؛ اما مالک داده و ماژول تجاری مستقل نیستند. اگر یک حوزه خاموش باشد، provider آن حذف و صفحه با داده باقی‌مانده کار می‌کند.

### ماژول‌های تجاری قابل غیرفعال‌سازی
- Finance
- CRM
- Work (Projects/Tasks)
- Growth
- Advertising
- Knowledge (درون آن Notes، Ideas و AI Tools می‌توانند زیرماژول مستقل شوند)
- Reports به‌عنوان ماژول/سطح اختیاری تجمیعی

فعال‌سازی/غیرفعال‌سازی باید dependency guard داشته باشد، داده را پاک نکند، deep-link را کنترل کند و job/providerها را unregister کند. وابستگی سخت ماژول اختیاری به ماژول خاموش باید یا مانع خاموش‌سازی شود یا با fallback صریح مدیریت شود.

### تصمیمات باز برای مالک محصول
1. آیا Dashboard و Calendar باید همیشه در UI باقی بمانند؟ پیشنهاد این گزارش: بله، به‌عنوان سطح Core.
2. آیا Reminders باید همیشه فعال باشد؟ پیشنهاد: بله، اما providerهای حوزه‌ای اختیاری باشند.
3. آیا Notes، Ideas و AI Tools سه زیرماژول مستقل باشند یا یک Knowledge module با سه capability؟
4. آیا Reports با خاموش شدن همه providerها مخفی شود یا صفحه empty-state داشته باشد؟
5. آیا categories مشترک در Core بمانند یا هر ماژول namespace/provider اختصاصی داشته باشد؟

## 8. گام‌های لازم پیش از پایان مرحله اول

- [x] ابزار AST برای importهای runtime، type-only، dynamic، re-export و cycle detection ساخته شد: `scripts/audit-module-architecture.mjs`؛ فرمان `npm run audit:modules` به هر دو workflow CI افزوده شد.
- [x] بررسی خروجی اجرای ابزار در CI روی head PR #7؛ بدون parse error، unresolved local import، dynamic import غیر literal یا runtime cycle.
- [ ] تولید گزارش reproducible از graph و اضافه‌کردن boundary test برای ممنوعیت import داخلی.
- [ ] تکمیل جدول read/write ownership برای هر ۳۰ جدول، شامل page consumers و indirect calls.
- [ ] مرور تمام توابع exportشده در سرویس‌ها برای delete/restore/purge و transaction scope.
- [ ] تصمیم محصولی نهایی Essential/Optional و مرز Knowledge.
- [ ] تصمیم درباره Backup portability برای notification_state و rename/semantics نسخه backup.
- [ ] ثبت تصمیمات نهایی در سند DECISIONS و تصویب Module Contract.
- [ ] هیچ refactor runtime یا Module Registry تا عبور معیارهای فوق انجام نشود.

## 9. وضعیت ابزار تحلیل AST

ابزار از TypeScript compiler API استفاده می‌کند، resolution مسیرهای `@/*` را از `tsconfig.app.json` می‌گیرد، importهای type-only/runtime/dynamic/re-export را تفکیک می‌کند و SCCهای گراف runtime را گزارش می‌دهد. همه فایل‌های TS/TSX در گزارش importها شمرده می‌شوند، اما فایل‌های تست از گراف چرخه‌های runtime محصول کنار گذاشته می‌شوند تا وابستگی تست‌ها با معماری برنامه اشتباه نشود. ابزار در PR #7 به هر دو workflow متصل و روی head بررسی‌شده اجرا شد. خروجی واقعی: ۱۵۸ فایل (۱۴۶ production و ۱۲ test)، ۱۲۲۹ edge داخلی (۱۰۹۱ runtime، ۹۷ type-only و ۴۱ dynamic)، گراف runtime تولید با ۱۰۳۹ edge و بدون SCC/runtime cycle. هفت import asset/resource از گراف TS کنار گذاشته شدند. این نتیجه گراف importهای تحلیل‌پذیر را تأیید می‌کند، اما به‌تنهایی مالکیت کامل read/write یا استقلال runtime ماژول‌ها را اثبات نمی‌کند.

## 10. نتیجه

در این دور، معماری فعلی و چند ریسک مهم write-path تأیید شد. هنوز برای ادعای «گراف کامل» یا «ماژولار مستقل» شواهد کافی نداریم. قدم درست بعدی، تکمیل استخراج AST و ماتریس کامل مسیرهای نوشتن/خواندن است؛ نه شروع refactor یا ساخت Registry.


## 11. یافته CI در PR #7 و برنامه بهینه‌سازی

روی head `59715874a1c9060b816c1cd0a0aa0a0a7a0dbfdd`، Windows run `48045938744` و Android run `48045938609` هر دو completed/success شدند؛ همه jobها موفق بودند. Windows شامل بررسی عمومی و installer/packaged-app E2E بود؛ Android شامل checks/APK و نصب/اجرای emulator بود.

مدت کل مشاهده‌شده تقریبی: Windows حدود ۱۵ دقیقه؛ Android حدود ۴۲ دقیقه. عوامل هزینه عبارت‌اند از تکرار بررسی‌های عمومی در دو workflow، ساخت APK universal و APK جداگانه emulator، و اجرای device suite. تست Windows installer، launch، persistence، backup/restore، data location و upgrade پوشش باارزشی دارد و باید حفظ شود.

پیشنهاد (هنوز اجرا نشده): job مشترک بررسی‌های عمومی، cache مطمئن npm/Gradle/Rust، جداسازی APK PR از APK release، حفظ تست‌های نصب/ارتقای Windows و smoke/device testهای ضروری Android، path filters محافظه‌کارانه و ثبت زمان قبل/بعد. این تغییرات در PR مستقل انجام می‌شوند؛ افزودن AST audit در PR #7 بهینه‌سازی زمان CI محسوب نمی‌شود.


## 12. ادامه ممیزی — ماتریس Read/Write فاز دوم

پس از ادغام PR #9، ممیزی مسیرهای واقعی خواندن و نوشتن آغاز شد. گزارش تفصیلی ۳۰ جدول در [MODULE_READ_WRITE_MATRIX.md](MODULE_READ_WRITE_MATRIX.md) ثبت شده است. این سند وضعیت پیش‌نویس دارد و تا تکمیل consumerهای UI و بررسی AST، ممیزی نهایی تلقی نمی‌شود.

یافته‌های تأییدشده این دور: حذف Category و اصلاح تنظیمات وابسته اتمیک نیست؛ در چند مسیر اقساط/پرداخت، sync کردن Reminder پس از commit انجام می‌شود؛ بعضی createها validation مرجع و insert را در مرز واحد قرار نمی‌دهند؛ جداول Sync داخلی هنوز مسیر end-to-end عملیاتی ندارند؛ و جدول notification_state در برابر localStorage scheduler نیازمند تعیین تکلیف است.

نکته اصلاحی: بررسی کامل schema در db.ts تأیید کرد backup_history و snapshots در Dexie ثبت شده‌اند؛ گزارش اولیه ناقص بود و ادعای نبود این دو جدول پس گرفته شد.
