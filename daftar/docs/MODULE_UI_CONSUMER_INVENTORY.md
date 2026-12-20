## بازتطبیق نهایی جدول‌های فاقد Zustand read — 2026-12-21

این بخش بر جدول «هفت جدول داخلی» و هر نتیجه تاریخی پایین‌تر مقدم است. Artifact اجرای Shared Validation روی commit PR #186 شامل ۱۸۴ فایل TS/TSX، ۳۱ جدول، ۳۲۰ read callsite قابل‌حل، ۲۵ جدول دارای read، ۶ جدول بدون read استاتیک، ۲ دسترسی پویا، یک whole-store subscription و صفر parse error بود. PR #186 با commit نهایی bfefb92962c04dfe282da137bdc958938a1e5e89 ادغام شد.

| جدول | دلیل صفر بودن Zustand read | مصرف‌کننده/مسیر واقعی تأییدشده | Store / Backup / Reset |
|---|---|---|---|
| snapshots | عمداً خارج از Store عمومی است | services/backup.ts: takeSnapshot، listSnapshots، restoreSnapshot؛ حداکثر ۳ snapshot محلی نگه‌داری می‌شود. | خارج از DATA_TABLES، BACKUP_TABLES و Sync؛ wipeAllData آن را پاک نمی‌کند. |
| sync_state | read از Zustand نیست؛ دسترسی مستقیم Dexie است | sync/notes-client.ts و sync/snapshot-client.ts وضعیت رضایت/دستگاه/cursor را می‌خوانند و به‌روزرسانی می‌کنند؛ pages/settings/AccountSync.tsx وضعیت را مستقیم می‌خواند. | Device-local؛ خارج از Store، Backup و Reset تجاری. |
| sync_outbox | زیرساخت command و Notes Sync است، نه Store UI | sync/commands.ts برای ثبت command؛ sync/notes-client.ts برای bootstrap، push، retry و مدیریت عملیات؛ sync/snapshot-client.ts برای محافظت از عملیات pending/blocked و collision. | Device-local؛ خارج از Store، Backup و Reset تجاری. |
| sync_conflicts | UI آن را مستقیم از Dexie می‌خواند، نه از Zustand | pages/settings/AccountSync.tsx فهرست تعارض‌های حل‌نشده را مستقیم می‌خواند؛ notes-client.ts و snapshot-client.ts تعارض را ایجاد/به‌روزرسانی/حل می‌کنند. | Device-local؛ خارج از Store، Backup و Reset تجاری. |
| sync_tombstones | مصرف عملیاتی خواندن/نوشتن پیدا نشد | فقط در schema/type و فهرست جدول‌های transaction در snapshot-client.ts دیده شد؛ transaction scope به‌تنهایی اثبات read/write نیست. مسیر ساخت tombstone برای hard-deleteهای عمومی وجود ندارد. | زیرساخت رزروشده؛ خارج از Store، Backup و Reset تجاری. |
| snapshot_staging | داده موقت Sync است و نباید در Store عمومی نمایش داده شود | sync/snapshot-client.ts::resyncNotesFromSnapshot: پاک‌سازی staging قدیمی، bulkPut صفحه‌ها، شمارش و مرتب‌سازی session، سپس حذف staging در transaction نهایی و finally. | Device-local موقت؛ خارج از Store، Backup و Reset تجاری. |

دو dynamic access گزارش‌شده در store/data.ts خطوط ۸۱ و ۹۷، پارامتر جدول generic در useById(table) و useAlive(table) هستند؛ نوع generic آن‌ها به DataTableName محدود است و در runtime به جداول DATA_TABLES مربوط می‌شود. این موارد جدول جدید یا consumer گمشده‌ای برای شش جدول داخلی ایجاد نمی‌کنند.

**محدودیت تفسیر:** ابزار UI read-consumer، selectorهای Zustand و helperهای شناخته‌شده را می‌شمارد؛ direct Dexie reads در آن منظور نمی‌شود. بنابراین صفر بودن read callsite استاتیک برای sync_state، sync_conflicts و snapshots با مصرف مستقیم Dexie تناقض ندارد. نتیجهٔ این تطبیق، dead-table بودن هیچ‌یک از این شش جدول را ادعا نمی‌کند.

**گیت عملیاتی:** وجود Notes Sync client و کد API در repository به معنی پذیرش عملیاتی نیست. تا فراهم‌شدن API آزمایشی و پذیرش مستقل، Sync شبکه‌ای فعال نمی‌شود؛ این ممیزی هیچ تنظیم، اتصال یا داده‌ای را برای فعال‌سازی Sync تغییر نداده است.

---

# فهرست مصرف‌کننده‌های UI و Store برای جداول Dexie

> وضعیت تکمیلی 2026-12-21: ابزار AST مستقل برای callsiteهای Zustand در `UI_READ_CONSUMER_AUDIT_2026-12-21.md` اضافه شده است. این inventory صفحه‌ای همچنان snapshot است و به‌تنهایی فهرست کامل callsiteها محسوب نمی‌شود.
تاریخ بازبینی ساختاری: 2026-12-20
مبنای schema جاری: `daftar/src/db/db.ts`، Dexie version 4؛ ۳۱ جدول
وضعیت: فهرست مصرف‌کننده‌های صفحه‌ای زیر snapshot تاریخی است و ادعای تکمیل تمام callsiteهای UI/Service ندارد؛ برای آمار AST و ownership به گزارش‌های 2026-12-20 ارجاع شود.

## 1. روش و دامنه
- schema از `src/db/db.ts` استخراج شد.
- ۲۴ جدول کسب‌وکار/داده اصلی در `DATA_TABLES` قرار دارند و توسط `src/store/data.ts` با Dexie `liveQuery` به Zustand منتقل می‌شوند.
- هفت جدول خارج از `DATA_TABLES` عبارت‌اند از `backup_history`، `snapshots`، چهار جدول `sync_*` و `snapshot_staging`.
- صفحه‌های اصلی، فرم‌ها، لایه Overlay، Hookهای مشتق و Domainهای مصرف‌کننده به‌صورت ایستا بررسی شدند.
- «مصرف‌کننده صفحه‌ای» یعنی فایل UI در selector خود مستقیماً جدول را از Store انتخاب کرده یا داده آن را از Hook/Domain مرتبط دریافت می‌کند. این فهرست، فهرست callsiteهای تمام کامپوننت‌های مشترک نیست و نباید به‌عنوان شمارش کامل read queryها تلقی شود.
- همه مصرف‌های UI محلی‌اند؛ وجود Store/liveQuery به معنی Sync بین دستگاه‌ها نیست.

## 2. مصرف‌کننده‌های صفحه‌ای ۲۴ جدول اصلی

| جدول | صفحه‌ها/مصرف‌کننده‌های UI مشاهده‌شده | مسیرهای مشترک و نکته |
|---|---|---|
| `app_settings` | Dashboard، Reminders، FollowUps، Overlays، Settings | از `useSettings` در `store/data.ts` خوانده می‌شود؛ فرم‌های CRM، Finance و Work نیز تنظیمات را برای مقدارهای پیش‌فرض مصرف می‌کنند. |
| `categories` | AiTools، Ideas، Notes، Customers، GrowthActivities، GrowthDashboard، Transactions، FinanceOverview، Categories، Dashboard، CustomerDetail، ProjectDetail، Tasks، Projects، Campaigns، Channels، Forms | گزینه‌های دسته در فرم‌ها از `useCategoryOptions` و صفحات تنظیمات ساخته می‌شوند؛ گزارش‌ها نیز دسته را برای گروه‌بندی مالی مصرف می‌کنند. |
| `accounts` | Accounts، FinanceOverview، Transactions، Dashboard، CustomerDetail، ProjectDetail، CampaignDetail، FinancialReport | FinanceForms و ViewModals برای انتخاب حساب و نمایش جزئیات نیز آن را می‌خوانند؛ محاسبه موجودی در `useDerived.ts` انجام می‌شود. |
| `transactions` | Transactions، FinanceOverview، Dashboard، Accounts، CustomerDetail، ProjectDetail، CampaignDetail، AdOverview، CustomersReport، FinancialReport، MarketingReport، Backup | FinanceForms، ViewModals، `useDerived.ts` و Domainهای finance/advertising/reports مصرف‌کننده‌های مشترک‌اند. |
| `obligations` | Obligations، CustomerDetail، ProjectDetail، FinanceOverview، Dashboard، FinancialReport | FinanceForms و ViewModals برای ویرایش/پرداخت و `useDerived.ts` برای محاسبه مانده‌ها آن را مصرف می‌کنند. |
| `installment_plans` | Installments، CustomerDetail، ProjectDetail، Obligations، FinanceOverview، Dashboard، FinancialReport | FinanceForms و ViewModals؛ خلاصه طرح در `domain/obligations.ts` ساخته می‌شود. |
| `installments` | Installments، CustomerDetail، ProjectDetail، Obligations، FinanceOverview، Dashboard، FinancialReport | FinanceForms و ViewModals؛ محاسبه پرداخت‌شده/مانده در `useDerived.ts` و `domain/obligations.ts`. |
| `customers` | Customers، CustomerDetail، Leads/FollowUps، Dashboard، Tasks، Projects، Notes، Transactions، Campaigns، AdOverview، MarketingReport، CustomersReport، ProjectDetail | CRM/Finance/Work forms، Comboboxها و Domainهای CRM/Advertising/Reports نیز مصرف‌کننده‌اند. |
| `leads` | Leads، LeadDetail، FollowUps، Dashboard، Customers، AdOverview، Campaigns، CustomerDetail | CrmForms، Overlay global search/attention و Hookهای پیگیری نیز آن را مصرف می‌کنند. |
| `interactions` | CustomerDetail، LeadDetail | CrmForms برای ایجاد Interaction؛ CRM service و Trash برای نوشتن/حذف. |
| `follow_ups` | FollowUps، CustomerDetail، LeadDetail، Leads، Customers، Dashboard، Calendar | CrmForms، `useLiveFollowUps` در `useDerived.ts` و Domainهای CRM/Calendar؛ Reminderهای مرتبط باید جداگانه از جدول reminders ردیابی شوند. |
| `projects` | Projects، ProjectDetail، Dashboard، Tasks، CustomerDetail، Calendar، Notes، Transactions، Obligations، FinanceOverview، CustomersReport، ProjectsReport | WorkForms، FinanceForms، CRM forms، Domainهای projects/calendar/reports و Hookهای مشتق. |
| `tasks` | Tasks، ProjectDetail، Dashboard، Calendar، CustomerDetail، Projects، Search Overlay | WorkForms، Domainهای tasks/calendar/search و Trash. |
| `reminders` | Reminders، Dashboard، Calendar، Overlays | WorkForms، FinanceForms، CrmForms، `useReminderGuard` و Domainهای reminders/calendar/attention؛ اعلان سیستم نیز از Hook مربوط استفاده می‌کند. |
| `growth_activities` | GrowthActivities، GrowthDashboard، GrowthHistory، GrowthReport، Dashboard، Calendar | MoreForms، Domainهای growth/calendar و Trash. |
| `growth_occurrences` | GrowthActivities، GrowthDashboard، GrowthHistory، GrowthReport | MoreForms/سرویس Growth برای ثبت occurrence و Trash برای purge تاریخچه. |
| `growth_goals` | GrowthDashboard | MoreForms و Growth service؛ جدول در داشبورد رشد مصرف مستقیم دارد. |
| `advertising_channels` | Channels، Campaigns، CampaignDetail، AdOverview، Leads، Customers، LeadDetail، CustomerDetail، MarketingReport، CustomersReport | MoreForms و CrmForms؛ حذف/ویرایش از Marketing service. |
| `advertising_campaigns` | Campaigns، CampaignDetail، AdOverview، Leads، LeadDetail، Customers، CustomerDetail، MarketingReport | MoreForms، FinanceForms و Domain advertising؛ تراکنش‌ها و CRM به کمپین ارجاع دارند. |
| `ideas` | Ideas، ProjectDetail/Tasks در مسیرهای تبدیل و پیوند | MoreForms، Domain search و Content service؛ ارتباط Idea به Task/Project/Note باید هنگام Sync حفظ شود. |
| `ai_tools` | AiTools، Global Search Overlay | MoreForms و Content service؛ دسته‌بندی از categories. |
| `notes` | Notes، CustomerDetail، ProjectDetail، Global Search Overlay | MoreForms و Content service؛ یادداشت می‌تواند به مشتری، پروژه یا ایده متصل باشد. |
| `activity_log` | CustomerDetail، LeadDetail، ProjectDetail (Timeline) | ثبت از Base/Domain serviceها؛ Timeline نمایش‌دهنده است. Activity log محلی، جایگزین Audit server-side نیست. |
| `notification_state` | Overlays (وضعیت خوانده‌شدن اعلان‌ها) | `services/notificationState.ts` write را انجام می‌دهد؛ جدول در Store و Reset محلی از `DATA_TABLES` می‌آید، اما طبق D-015 از Backup قابل‌انتقال خارج است. |

## 3. هفت جدول داخلی

| جدول | مصرف‌کننده مشاهده‌شده | وضعیت |
|---|---|---|
| `backup_history` | صفحه Backup و Store | عضو `SYNCED` در `store/data.ts` است، اما عضو `DATA_TABLES` و فایل Backup اصلی نیست؛ فقط تاریخچه محلی عملیات. |
| `snapshots` | Backup service و صفحه Backup از طریق `listSnapshots`/`restoreSnapshot` | محلی؛ snapshotهای خودکار برای بازیابی، در Store عمومی و Workspace Sync نیست. |
| `sync_state` | schema و typeهای Sync | consumer عملیاتی UI یا مسیر Sync end-to-end در بررسی فعلی پیدا نشد. |
| `sync_outbox` | `sync/commands.ts::executeLocalCommand` | فقط helper محلی command؛ سرویس‌های تجاری به آن متصل نیستند و dispatcher/transport مشاهده نشد. |
| `sync_conflicts` | schema و typeهای Sync | صفحه یا جریان conflict resolution اجرایی مشاهده نشد. |
| `sync_tombstones` | schema و typeهای Sync | صفحه یا write path تجاری متصل مشاهده نشد؛ hard-deleteهای فعلی به‌صورت خودکار tombstone نمی‌سازند. |
| `snapshot_staging` | `sync/snapshot-client.ts::resyncNotesFromSnapshot` | صفحات Snapshot را موقتاً نگه می‌دارد؛ هنگام موفقیت/خطا پاک می‌شود و در شروع بعدی داده‌های قدیمی‌تر از ۳۰ دقیقه پاک‌سازی می‌شوند؛ خارج از Store و Backup است. |

## 4. مسیرهای سراسری و وابستگی‌های مشتق
- `src/store/data.ts`: همه ۲۴ جدول `DATA_TABLES` و `backup_history` را با `liveQuery(...toArray())` در Zustand بارگذاری می‌کند؛ بنابراین تغییر جدول می‌تواند چند صفحه را هم‌زمان به‌روزرسانی کند.
- `src/hooks/useDerived.ts`: موجودی حساب، پرداخت اقساط/تعهد، پیگیری‌های زنده، attention و reminder link guard را از چند جدول ترکیب می‌کند.
- `src/domain/calendar.ts`: از `TablesState` برای ساخت رویدادهای تسک، پروژه، پیگیری، تعهد، قسط، فعالیت رشد و یادآوری استفاده می‌کند.
- `src/domain/search.ts`: مشتری، سرنخ، پروژه، تسک، تراکنش، ابزار AI و داده‌های متصل را برای جست‌وجوی سراسری به مدل نتایج تبدیل می‌کند.
- `src/components/layout/Overlays.tsx`: جست‌وجوی سراسری، attention، اعلان‌ها و notification_state را در یک نقطه ترکیب می‌کند.
- `src/components/forms/*`: فرم‌ها مسیر مهم read-before-write هستند؛ مصرف‌کننده‌ها صرفاً به صفحه‌های فهرست محدود نیستند.

## 5. موارد باز برای تکمیل قطعی
1. استخراج callsiteهای کامل read/write از تمام ۱۶۱ فایل با AST روی SHA جاری؛ این سند inventory صفحه‌ای است و جایگزین آن نیست.
2. ثبت مسیر هر فرم و هر عملیات مستقیم در ماتریس مالکیت write؛ به‌ویژه ViewModals، FormHost و helperهای مشترک.
3. تطبیق دقیق read consumerهای ۳۱ جدول با مرزهای ماژول در `MODULE_BOUNDARIES.md` و `MODULE_DEPENDENCY_GRAPH.md`.
4. بررسی اینکه بارگذاری کامل هر جدول با `toArray()` در Store برای رشد داده و حجم بزرگ، محدودیت عملکردی ایجاد می‌کند یا نه؛ این موضوع فعلاً ریسک بالقوه است نه باگ اثبات‌شده.
5. اجرای سیاست مصوب D-015 در Backup و تکمیل بررسی field-level برای `app_settings` پیش از هر طراحی migration.

## 6. معیار پذیرش این inventory
- هر ۳۱ جدول دقیقاً یک ردیف دارد.
- مصرف‌کننده‌های UI که مستقیماً در سورس مشاهده شدند نام برده شده‌اند.
- هفت جدول زیرساختی/محلی خارج از `DATA_TABLES` از ۲۴ جدول Store/Reset تفکیک شده‌اند.
- مسیرهای Store/Hook/Domain مشترک جداگانه ثبت شده‌اند.
- مواردی که هنوز نیازمند AST کامل هستند صریحاً باز مانده‌اند؛ سند ادعای تکمیل نهایی read/write audit نمی‌کند.

## بازبینی اعتبار سند — 2026-12-18

- سند اولیه بر مبنای commit `343e0b825d159dda3211071dc81c496febe78724` تهیه شده و فهرست صفحه‌ای آن باید به‌عنوان snapshot تاریخی خوانده شود.
- Database Access Audit در Shared Validation مربوط به PR #54 روی سورس جاری تا commit آن PR موفق شد؛ این ابزار read/write accessهای Dexie را در سطح AST طبقه‌بندی می‌کند، اما فهرست صفحه‌ای و مسیرهای غیرمستقیم FormHost/registry را به‌صورت خودکار جایگزین نمی‌کند.
- برای بستن KAN-16، inventory صفحه‌ها، فرم‌ها، ViewModals، Overlayها، Hookها و Domainها باید مجدداً روی SHA جاری اجرا و به ماتریس write ownership پیوند داده شود. هیچ ادعای کامل‌بودن consumer graph در این checkpoint اضافه نمی‌شود.


## بازتطبیق schema و مرز جداول — 2026-12-20

- schema جاری Dexie version 4 دقیقاً ۳۱ جدول دارد: ۲۴ جدول `DATA_TABLES`، دو جدول محلی `backup_history` و `snapshots` و پنج جدول زیرساختی Sync شامل چهار `sync_*` و `snapshot_staging`؛ بنابراین مجموع خارج از `DATA_TABLES` برابر هفت جدول است.
- `snapshot_staging` در schema version 4 اضافه شده و برای staging صفحه‌های Snapshot استفاده می‌شود؛ عضو `DATA_TABLES`، `BACKUP_TABLES`، Store عمومی و Reset کسب‌وکار نیست.
- تیتر قدیمی «شش جدول داخلی» اشتباه بود؛ جدول زیر آن از قبل هفت ردیف داشته و اکنون عنوان با محتوا هماهنگ شده است.
- شمارش AST در Database Ownership Audit: ۱۸۰ فایل TS/TSX، ۳۱ جدول، ۶۴۹ read calls، ۲۳۷ write calls و ۵۳ dynamic accesses. Transaction Context Audit شش write اضافه از aliasهای پویا در Backup/Trash را نیز آشکار کرده و مجموع write sites را به ۲۴۳ رسانده است؛ این دو عدد دو نوع inventory با روش شمارش متفاوت‌اند و نباید با هم جمع شوند.
- PR #178 تست مستقل detach/orphan handling برای روابط FK والدهای customer/project/lead/obligation/campaign/idea/task اضافه کرد. PR #179 purge ویژه installment plan و growth activity و rollback شکست میانی را آزمود؛ هر دو ادغام و CI کامل آن‌ها موفق است.
- همچنان لازم است read consumerهای تمام فرم‌ها/کامپوننت‌های مشترک و dynamic/runtime references با callgraph تطبیق داده شوند. این سند به‌تنهایی معیار بستن KAN-16 نیست.
