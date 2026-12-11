# ممیزی مسیرهای خواندن و نوشتن جداول — فاز دوم

- وضعیت: پیش‌نویس ممیزی ایستا؛ بدون تغییر runtime
- مبنای کد: شاخه `main` در Merge commit مربوط به PR #9، برابر با `f42a049366bac4fbe4d3d4af451a3472db63269f`
- دامنه: ۳۰ جدول Dexie، سرویس‌های دامنه، لایه Store، Backup و زیرساخت Sync
- محدودیت: این ماتریس مالکیت write و وابستگی‌های بین‌جدولی را در سطح سرویس مشخص می‌کند. استخراج کامل همه مصرف‌کننده‌های UI و callsiteهای غیرمستقیم هنوز ادامه دارد؛ بنابراین این سند قرارداد نهایی ماژول‌ها نیست.

## وضعیت پس از بازبینی سورس جاری — 2026-12-12

این بازبینی، یافته‌های قدیمی را با فایل‌های فعلی `main` تطبیق داد. صرف وجود تست یا transaction به‌تنهایی به معنی فعال بودن Sync نیست.

| یافته | وضعیت فعلی در سورس | شواهد فعلی | نتیجه |
|---|---|---|---|
| F2-01 حذف Category | اصلاح شده | `settings.ts::deleteCategory` اکنون usage check، حذف/آرشیو و پاک‌سازی `app_settings` را در یک Dexie read-write transaction شامل تمام جدول‌های مرجع اجرا می‌کند. | متن قدیمی F2-01 دیگر توصیف کد فعلی نیست. تست rollback و رقابت create/update در `write-path-regressions.test.ts` موجود است. |
| F2-02 همگام‌سازی Reminder اقساط | اصلاح شده در مسیرهای بررسی‌شده | `obligations.ts`: `updateInstallmentPlan`، `updateInstallmentDueDate` و `payInstallment` هرکدام `reminders` را در scope تراکنش قرار می‌دهند و `syncPlanReminder` را داخل همان تراکنش اجرا می‌کنند. | تست‌های rollback برای شکست reminder در فایل regression موجودند. همه callsiteهای غیرمستقیم هنوز نیازمند AST audit هستند. |
| F2-03 validation و write مرجع | نمونه‌های ثبت‌شده اصلاح شده‌اند؛ بررسی کامل باقی است | `growth.ts` create/update با `categories` و `growth_activities` transaction دارند؛ `marketing.ts` create/update کمپین با channel و campaign در transaction است؛ `content.ts` create/update Idea و AI tool نیز category و مقصد را در transaction بررسی می‌کنند. | ادعای رفع کامل تمام reference raceها نمی‌شود؛ direct DB access و مسیرهای update/delete باید در AST audit پوشش داده شوند. |
| F2-04 Sync end-to-end | باز و مسدودکننده ادعای Sync | `executeLocalCommand` تنها helper محلی transactional است؛ سرویس‌های تجاری به آن متصل نیستند و transport/pull/conflict flow در محصول حاضر نیست. | Sync عملیاتی وجود ندارد؛ نباید روی دستگاه دوم یا سرور به‌عنوان قابلیت موجود معرفی شود. |
| F2-05 notification_state | تعیین تکلیف نشده | جدول در schema و backup هست، اما scheduler از localStorage استفاده می‌کند و مصرف‌کننده مستقیم شناخته‌شده نیست. | حذف یا مهاجرت ممنوع تا بررسی callsite و سازگاری backup تمام شود. |
| F2-06 تبدیل Idea و Note | اصلاح شده | `content.ts` اکنون تبدیل Idea به Project/Task را در transaction بیرونی شامل جدول‌های nested service انجام می‌دهد؛ `createNote` نیز Note و Activity Log را در یک transaction می‌نویسد. | تست rollback برای شکست log/back-reference در `write-path-regressions.test.ts` موجود است. |
| F2-07 وابستگی Domain به Store | باز، کم‌اولویت | `domain/calendar.ts` و `domain/search.ts` هنوز type-only از `store/data.ts` نوع می‌گیرند. | refactor قرارداد read model پس از تکمیل AST و consumer inventory انجام شود. |

### محدودیت اعتبار این بازبینی
- این تطبیق، بررسی هدفمند فایل‌های مرتبط با F2-01 تا F2-07 است، نه اجرای کامل تست‌ها روی همین commit.
- تست‌های regression در repository موجودند؛ اجرای آن‌ها باید در یک CI مربوط به تغییر کد انجام شود، نه با اجرای docs-only.
- وضعیت F2-03 فقط درباره نمونه‌های نام‌برده‌شده در جدول است و جایگزین اسکن AST تمام مسیرهای write نیست.

## ۱. روش و قواعد تفسیر

1. schema واقعی از `src/db/db.ts` استخراج شد؛ نوع TypeScript به‌تنهایی وجود جدول را اثبات نمی‌کند.
2. مسیرهای write از سرویس‌های `src/services`، bootstrap/defaults، seed و Backup بررسی شدند.
3. تراکنش Dexie فقط وقتی اتمیک تلقی شده که تمام جدول‌های تغییرکرده در scope تراکنش حضور داشته باشند.
4. خواندن‌های مشتق‌شده در `src/domain` و مصرف UI از Store باید در دور تکمیلی به صفحه و selector مشخص متصل شوند.
5. جداول Sync داخلی از جداول کسب‌وکار جدا هستند و صرف وجود schema به معنی فعال بودن Sync نیست.

## ۲. ماتریس ۳۰ جدول

| جدول | مالک نوشتن اصلی / مسیرهای write شناسایی‌شده | خواندن و وابستگی‌های مهم | وضعیت / نکته |
|---|---|---|---|
| `app_settings` | `services/settings.ts`، `db/defaults.ts`؛ حذف حساب در `services/finance.ts` مقدار پیش‌فرض را اصلاح می‌کند؛ Backup import/replace | `store/data.ts` و `useSettings`؛ تنظیمات فرم‌ها، اعلان و ظاهر | جدول ترکیبی workspace/device؛ تفکیک فیلدها در Sync matrix پیشنهاد شده است. |
| `categories` | `services/settings.ts`، `db/defaults.ts`، seed غیرمستقیم از defaults؛ Backup | اعتبارسنجی Finance، Projects/Tasks، Growth، Ideas/Notes/AI tools؛ گزارش‌ها و برچسب‌ها | `deleteCategory` در سورس جاری check استفاده، حذف/آرشیو و پاک‌سازی تنظیمات را در transaction واحد انجام می‌دهد؛ تست regression دارد. |
| `accounts` | `services/finance.ts`، `db/defaults.ts`؛ seed حساب‌های نمایشی را update/create می‌کند؛ Backup | مانده و تراکنش‌ها، گزارش مالی، فرم‌های پرداخت | حذف حساب دارای تراکنش در تراکنش چندجدولی محافظت شده است. |
| `transactions` | `services/finance.ts`؛ پرداخت تعهد و قسط از مسیر `obligations.ts` با فراخوانی finance؛ Backup | مانده حساب، تعهد/اقساط، پروژه/مشتری، کمپین و گزارش‌ها | soft-delete و restore از سرویس finance؛ تغییرات مرتبط با اقساط در بعضی مسیرها reminder را نیز sync می‌کند. |
| `obligations` | `services/obligations.ts`؛ seed | `domain/obligations.ts`، پرداخت‌ها از `transactions`، مشتری/پروژه، Reminder و گزارش مالی | create/update چندجدولی؛ تغییر cancel فعلاً تک‌جدولی است. |
| `installment_plans` | `services/obligations.ts`؛ seed | `installments`، `transactions`، مشتری/پروژه و Reminder | تغییر ساختاری پس از پرداخت محدود شده؛ حذف دائمی از مسیر Trash childها را پاک می‌کند. |
| `installments` | `services/obligations.ts`؛ `services/trash.ts` در purge؛ seed | `transactions` از طریق installmentId، محاسبات پرداخت و Reminder طرح | شناسه قسط در تراکنش استفاده می‌شود؛ بازسازی ساختاری فقط وقتی پرداختی وجود ندارد مجاز است. |
| `customers` | `services/crm.ts`؛ تبدیل Lead در همان سرویس؛ seed | CRM، پروژه، تراکنش، تعهد، یادداشت، پیگیری، تعامل و گزارش‌ها | تبدیل Lead به Customer در تراکنش چندجدولی انجام می‌شود؛ purge ارجاع‌ها را detach می‌کند. |
| `leads` | `services/crm.ts`؛ seed | CRM، کمپین/کانال، تعامل، پیگیری و مشتری تبدیل‌شده | تبدیل به Customer چندجدولی و transactional است؛ campaign/channel deletion باید ارجاع را رعایت کند. |
| `interactions` | `services/crm.ts`؛ seed | تاریخچه مشتری/سرنخ و Timeline | حذف نرم interaction یک update تک‌جدولی است؛ purge مشتری/سرنخ تاریخچه orphan را بررسی می‌کند. |
| `follow_ups` | `services/crm.ts`؛ seed | صفحه پیگیری، مشتری/سرنخ، تاریخچه و سطل بازیافت | create/complete در تراکنش چندجدولی؛ snooze/cancel و برخی updateها تک‌جدولی‌اند. |
| `projects` | `services/projects.ts`؛ seed | مشتری، دسته نوع خدمت، تسک، تراکنش، تعهد، یادداشت، Reminder و گزارش | create/update/status تراکنش چندجدولی دارند؛ progress و بعضی تغییرات ساده تک‌جدولی‌اند. |
| `tasks` | `services/projects.ts`؛ seed | پروژه/مشتری/ایده/دسته، Reminder و گزارش | create/update و تغییرات وضعیت در تراکنش‌اند؛ priority تک‌جدولی است. |
| `reminders` | `services/reminders.ts`؛ همگام‌سازی از finance/obligations/projects/tasks؛ Trash | `domain/notificationPlan.ts`، صفحه Reminder، تقویم و Dashboard | یک جدول با چند مالک فراخواننده؛ برخی تغییرات والد و Reminder در یک تراکنش قرار دارند و برخی پس از commit انجام می‌شوند (F2-02). |
| `growth_activities` | `services/growth.ts`؛ seed | دسته رشد، رخدادها و داشبورد/گزارش رشد | resolve/undo activity و occurrence اتمیک‌اند؛ create/update و active toggle تک‌جدولی‌اند. |
| `growth_occurrences` | `services/growth.ts`؛ purge فعالیت در Trash | تاریخچه و محاسبات نرخ انجام/روند رشد | undo حذف فیزیکی دارد؛ برای Sync آینده tombstone/command لازم است. |
| `growth_goals` | `services/growth.ts`؛ seed | داشبورد و گزارش رشد | increment داخل تراکنش انجام می‌شود؛ create/update تک‌جدولی‌اند. |
| `advertising_channels` | `services/marketing.ts`، `db/defaults.ts`؛ seed | کمپین، Lead و Customer؛ صفحات کانال/بازاریابی | حذف کانال check usage و delete را در یک تراکنش انجام می‌دهد؛ حذف فیزیکی است. |
| `advertising_campaigns` | `services/marketing.ts`؛ seed | تراکنش، Lead، Customer و گزارش بازاریابی | در Trash soft-delete/restore می‌شود؛ ارتباط هزینه و درآمد باید حفظ شود. |
| `ideas` | `services/content.ts`؛ seed | Task، Project و Note از طریق ideaId/projectId/taskId | تبدیل Idea به Project/Task هنوز command اتمیک واحد ندارد (یافته قبلی). |
| `ai_tools` | `services/content.ts`؛ seed | صفحه ابزارها، دسته AI و جست‌وجو | تشخیص تکراری بودن URL و insert/update در مسیر create یک مرز اتمیک/unique index مشترک ندارد. |
| `notes` | `services/content.ts`؛ `services/projects.ts` برای یادداشت پروژه؛ seed | مشتری، پروژه، ایده، جست‌وجو و Knowledge UI | چند مسیر ایجاد؛ یادداشت پروژه با پروژه و activity log در یک تراکنش ساخته می‌شود. |
| `activity_log` | `services/base.ts::logActivity`؛ فراخوانی از سرویس‌های CRM/Finance/Projects/Obligations/Trash | Timeline مشتری/پروژه/سرنخ و جزئیات موجودیت | نوشتن باید در scope تراکنش فراخواننده باشد؛ log محلی audit معتبر server-side نیست. |
| `notification_state` | مسیر write/read فعال در اسکن فعلی پیدا نشد؛ فقط schema و type شناسایی شد | در `DATA_TABLES` و Backup قرار دارد؛ زمان‌بندی فعلی platform از localStorage با کلید `daftar.notifications.scheduled` استفاده می‌کند | نامزد جدول بلااستفاده/باقی‌مانده است؛ پیش از حذف یا تغییر، جست‌وجوی callsite و سازگاری Backup تکمیل شود. |
| `backup_history` | `services/backup.ts` در export/import | `store/data.ts` آن را برای نمایش وضعیت بارگذاری می‌کند | در schema ثبت شده و در `SYNCED` store است؛ عمداً عضو `DATA_TABLES` backup نیست. |
| `snapshots` | `services/backup.ts` در take/list/restore و پاک‌سازی snapshotهای قدیمی | صفحه Backup و بازیابی محلی | Device Local؛ در `DATA_TABLES` و `SYNCED` نیست و نباید Workspace Sync شود. |
| `sync_state` | schema داخلی؛ write path محصولی فعال در سرویس‌های تجاری پیدا نشد | metadata دستگاه/workspace و cursor طبق type | وجود schema به معنی فعال بودن Sync نیست. |
| `sync_outbox` | فقط helper زیرساختی `sync/commands.ts::executeLocalCommand` | عملیات محلی منتظر ارسال؛ مصرف‌کننده شبکه‌ای/dispatcher در محصول پیدا نشد | helper transactional آماده است، اما سرویس‌های تجاری هنوز به آن متصل نیستند. |
| `sync_conflicts` | schema/type؛ مسیر write فعال پیدا نشد | طراحی تعارض و snapshotهای محلی/remote | زیرساخت رزروشده؛ conflict resolution اجرایی وجود ندارد. |
| `sync_tombstones` | schema/type؛ مسیر write فعال پیدا نشد | حذف معنایی موجودیت‌ها در Sync آینده | تا وقتی commandهای حذف به آن متصل نشوند، hard-deleteها برای Sync قابل مشاهده نیستند. |

## ۳. یافته‌های تأییدشده در write path

### F2-01 — حذف Category یک عملیات چندجدولی اتمیک نیست

در `services/settings.ts::deleteCategory`:
1. `categoryUsage(id)` بیرون از تراکنش و با چند query اجرا می‌شود.
2. اگر استفاده‌ای پیدا نشود، `categories.delete(id)` اجرا می‌شود.
3. سپس `app_settings` خوانده و default categoryها و advertisingCategoryId جداگانه null می‌شوند.
4. هیچ تراکنش مشترکی برای category و app_settings وجود ندارد.

**اثر:** در صورت شکست بین مراحل، تنظیمات می‌تواند به شناسه دسته حذف‌شده اشاره کند؛ check usage نیز از delete اتمیک جداست.  
**شدت:** متوسط در اپ تک‌کاربره محلی؛ بالاتر در سناریوی multi-tab/concurrent یا هنگام اتصال Sync.  
**پیشنهاد:** یک transaction شامل categories، app_settings و تمام جدول‌های مرجع مورد استفاده در usage check؛ check و delete/update داخل همان transaction انجام شود. قبل از اصلاح، coverage و تست rollback افزوده شود.

### F2-02 — به‌روزرسانی Reminder والد در چند مسیر پس از commit انجام می‌شود

موارد مشاهده‌شده:
- `updateInstallmentPlan`: تغییر plan/installments در transaction؛ سپس `syncPlanReminder(id)` پس از پایان transaction.
- `updateInstallmentDueDate`: ابتدا خواندن installment، سپس update قسط و سپس sync Reminder؛ این سه مرحله transaction واحد ندارند.
- `payInstallment`: create transaction در transaction مالی انجام می‌شود؛ سپس `syncPlanReminder` جداگانه فراخوانی می‌شود.
- `setEntityReminder` و `syncRelativeReminders` به‌صورت عمومی عملیات Reminder را انجام می‌دهند؛ atomicity آن‌ها وابسته به scope تراکنش فراخواننده است.

**اثر:** اگر مرحله Reminder شکست بخورد یا برنامه بین commit و sync متوقف شود، تاریخ/وضعیت Reminder می‌تواند از موعد یا قسط بعدی عقب بماند. این ناسازگاری در اجرای بعدی ممکن است با فراخوانی sync اصلاح شود، اما تضمین commit واحد وجود ندارد.  
**شدت:** متوسط؛ داده اصلی مالی حفظ می‌شود اما اعلان/نمایش سررسید ممکن است stale بماند.  
**پیشنهاد:** عملیات تغییر قسط/پرداخت و محاسبه Reminder در یک command با جدول‌های کامل در transaction اجرا شود؛ تست شکست بین mutation و reminder اضافه شود.

### F2-03 — اعتبارسنجی و نوشتن بعضی رکوردهای دارای reference در مرز تراکنش واحد نیست

نمونه‌های شناسایی‌شده:
- `createGrowthActivity`: دسته رشد خوانده/اعتبارسنجی می‌شود و سپس activity جداگانه اضافه می‌شود.
- `createCampaign`: اعتبارسنجی channel و insert campaign در مسیر مجزا انجام می‌شود.
- `createIdea` و بعضی مسیرهای Content: اعتبارسنجی category و write باید جداگانه از نظر atomicity بررسی شوند.
- `createAiTool`: بررسی URL تکراری و insert در مرز واحد با unique index انجام نمی‌شود.

**اثر:** در حالت multi-tab یا اجرای هم‌زمان می‌توان race بین reference validation و write داشت؛ برای URL ابزار AI نیز امکان عبور هم‌زمان از duplicate check وجود دارد.  
**شدت:** پایین تا متوسط در وضعیت فعلی تک‌کاربره؛ برای Sync و چند دستگاه کافی نیست.  
**پیشنهاد:** validation و mutation در transaction شامل هر دو جدول، و افزودن unique index فقط پس از بررسی داده‌های تکراری موجود.

### F2-04 — جداول Sync رزرو شده‌اند، اما مسیر end-to-end وجود ندارد

- `executeLocalCommand` mutation و درج Outbox را اتمیک انجام می‌دهد.
- در سرویس‌های تجاری بررسی‌شده callsiteای که این helper را به writeهای Finance/CRM/Projects و غیره وصل کند پیدا نشد.
- مسیر ارسال شبکه‌ای، دریافت remote changes و conflict resolution اجرایی در این اسکن پیدا نشد.
- `sync_conflicts` و `sync_tombstones` فعلاً schema/type دارند و مسیر write فعال مشخصی ندارند.

**نتیجه:** هیچ ادعایی مبنی بر Sync عملیاتی از این ممیزی حاصل نمی‌شود.

### F2-05 — notification_state در برابر ذخیره‌سازی واقعی اعلان‌ها نیازمند تعیین تکلیف است

- جدول `notification_state` در schema و `DATA_TABLES` وجود دارد و در Backup وارد می‌شود.
- interface آن فقط `key` و `readAt` است.
- scheduler پلتفرم امضاهای اعلان زمان‌بندی‌شده را در localStorage با کلید `daftar.notifications.scheduled` نگه می‌دارد.
- در اسکن فعلی callsite فعالی برای جدول `notification_state` پیدا نشد.

**نتیجه:** این دو ذخیره‌سازی هم‌معنا نیستند. پیش از هر تغییر باید مصرف‌کننده‌های جدول و معنای داده آن روشن شود؛ انتقال یا حذف آن بدون بررسی سازگاری Backup ممنوع است.

## ۴. نکات مثبت و مرزهای اتمیک تأییدشده

- تبدیل Lead به Customer و انتقال follow-up/interactionها در `crm.ts` در transaction چندجدولی انجام می‌شود.
- create/update Project، Task و تغییر deadline با جدول‌های مرتبط و Reminder در transaction مناسب قرار گرفته‌اند.
- create/update/delete/restore Transaction، Activity Log و Reminderهای اقساط را در scope مالی در نظر می‌گیرد.
- create/update Installment Plan و بازسازی اقساط در یک transaction انجام می‌شود؛ محدودیت وجود پرداخت از بازنویسی تاریخچه جلوگیری می‌کند.
- resolve/undo Growth Activity و Occurrence اتمیک است.
- purge در Trash جدول والد، ارجاع‌ها، اقساط، تراکنش‌های detachشده، Reminder و تاریخچه orphan را در یک transaction واحد کنترل می‌کند.
- حذف Account و حذف Advertising Channel با check استفاده و mutation در transaction انجام می‌شود.
- backup replace/merge عملیات روی `DATA_TABLES` را در یک transaction انجام می‌دهد و snapshot پیش از restore جداگانه ساخته می‌شود.

## ۵. فهرست جداول بر اساس گروه

- **داده کسب‌وکار و Backup:** ۲۴ جدول عضو `DATA_TABLES`.
- **تاریخچه Backup:** `backup_history`؛ خارج از فایل Backup و Sync.
- **Snapshot محلی:** `snapshots`؛ خارج از `DATA_TABLES` و Sync.
- **Sync metadata:** چهار جدول `sync_state`، `sync_outbox`، `sync_conflicts` و `sync_tombstones`.
- مجموع جداول schema: ۳۰.

## ۶. کارهای باقی‌مانده برای بستن ممیزی

- [ ] استخراج کامل read consumerها در همه page/componentها و اتصال به جدول‌ها با selector و domain function دقیق.
- [ ] بررسی AST برای direct DB access خارج از services، import aliasها و دسترسی پویا به `db[table]`.
- [ ] بررسی کامل تمام exportهای سرویس‌ها، مخصوصاً delete/restore/purge و عملیات چندرکوردی.
- [ ] تکمیل جدول FK و حذف/restore برای هر ۳۰ جدول.
- [ ] بررسی اینکه `notification_state` واقعاً dead schema است یا callsite غیرمستقیم دارد.
- [ ] اضافه‌کردن تست‌های transaction rollback و race-sensitive قبل از هر refactor.
- [ ] تصمیم نهایی Essential/Optional و قرارداد Module Ownership پس از تکمیل evidence.
- [ ] هیچ Module Registry یا Sync API شبکه‌ای تا پایان ممیزی و تصویب قرارداد ساخته نشود.

## ۷. معیار خروج

ممیزی زمانی کامل تلقی می‌شود که برای هر جدول، مالک write، تمام read consumerهای production، مسیرهای غیرمستقیم، transaction scope، foreign-key/deletion semantics، Backup behavior و Sync classification با شواهد کد مشخص شده باشد. این سند در وضعیت فعلی **پیش‌نویس مرحله‌ای** است و ادعای تکمیل نهایی ندارد.


## ۸. نگاشت مصرف‌کننده‌های UI که در این دور بررسی شدند

این فهرست بر اساس importها و selectorهای صریح `useData/useSettings` در صفحات production استخراج شده است. این نگاشت، وابستگی‌های غیرمستقیم domain functionها و تمام componentهای مشترک را هنوز پوشش نمی‌دهد.

| صفحه / گروه صفحه | جداول خوانده‌شده به‌صورت صریح از Store | مسیرهای domain/service مهم |
|---|---|---|
| Calendar | از `useData` به‌عنوان ورودی مدل تقویم استفاده می‌کند؛ selector دقیق همه فیلدها باید در مرحله AST نهایی شود | `domain/calendar` |
| Dashboard | `useData` و `useSettings`؛ صفحه تجمیعی چندحوزه‌ای | Finance، Obligations، Projects، Tasks، CRM، Growth، Advertising، Attention و Reminders |
| Tasks | tasks، projects، customers | `domain/tasks`؛ mutation از `services/projects` |
| Reminders | reminders، app_settings | `domain/reminders`؛ `services/reminders` |
| Ideas | ideas، categories | `services/content` و Trash |
| Notes | notes، categories، customers، projects | `services/content` و Trash |
| AI Tools | ai_tools، categories | `services/content` و Trash |
| Advertising Overview / Campaigns / Channels | advertising_campaigns، advertising_channels، transactions، leads، customers؛ Overview همچنین app_settings | `domain/advertising`، `services/marketing` |
| CRM Customers | customers، transactions، projects، follow_ups، categories، advertising_channels | `domain/crm` |
| CRM Customer Detail | useData تجمیعی؛ شامل داده مشتری و ارتباط‌های مالی/پروژه‌ای/پیگیری | CRM، Obligations، Projects، Trash |
| CRM Leads | leads، follow_ups، advertising_channels | `domain/crm` و `services/crm` |
| CRM Lead Detail | leads، follow_ups، interactions، activity_log، advertising_channels، advertising_campaigns | CRM، Trash |
| CRM Follow-ups | follow_ups، customers، leads، app_settings | `domain/crm` |
| Finance Accounts | accounts، transactions، app_settings | `services/finance` و `services/settings` |
| Finance Transactions | transactions، accounts، categories، customers، projects، advertising_campaigns | Finance domain/service |
| Finance Obligations | obligations، customers، projects، installment_plans، installments | `domain/obligations` |
| Finance Installments | installment_plans، installments | `domain/obligations` |
| Finance Overview | accounts، transactions، categories، obligations، installment_plans، installments | Finance، Reports، Obligations |
| Projects list | projects، customers، tasks، transactions | Projects و Tasks domain |
| Project Detail | useData تجمیعی؛ project/task/finance/obligation/note dependencies | Projects، Obligations، Tasks، Trash |
| Growth Activities | growth_activities، growth_occurrences، categories | `domain/growth` |
| Growth Dashboard | growth_activities، growth_occurrences، growth_goals، categories | Growth domain/service و Trash |
| Growth History | growth_occurrences، growth_activities | Growth domain/service |
| Customers Report | customers، leads، projects، transactions، advertising_channels | `domain/reports` |
| Financial Report | transactions، accounts، categories، obligations، installment_plans، installments | Finance، Reports، Obligations |
| Growth Report | growth_occurrences، growth_activities | Growth و Reports |
| Marketing Report | transactions، leads، customers، advertising_campaigns، advertising_channels، app_settings | Advertising domain |
| Projects Report | projects، transactions | Projects/Reports domain |
| Backup | backup_history؛ در نمای جزئیات Store کامل برای preview/validation | `services/backup` |
| Categories Settings | categories، advertising_channels | `services/settings` و `services/marketing` |
| General Settings | app_settings، categories، accounts | settings، defaults و Backup |
| Trash | Store تجمیعی برای ساخت فهرست موارد حذف‌شده | `services/trash` |

### برداشت معماری از UI

- Dashboard و Calendar به چند حوزه وابسته‌اند و باید به‌عنوان read modelهای تجمیعی دیده شوند، نه مالک write داده.
- صفحه‌های Finance، CRM، Projects، Growth، Advertising و Knowledge عمدتاً داده را از Store می‌خوانند و mutation را از serviceهای حوزه‌ای می‌فرستند؛ این جداسازی جهت درستی دارد.
- Reports نیز read-only و تجمیعی هستند، اما مصرف چند حوزه را در سطح صفحه تثبیت می‌کنند.
- `store/data.ts` تمام `DATA_TABLES` به‌علاوه `backup_history` را به liveQuery وصل می‌کند؛ بنابراین خاموش‌کردن یک ماژول اختیاری فعلاً باعث توقف subscription/بارگذاری جدول‌های آن نمی‌شود.
- صفحات Dashboard/Calendar/Trash و بعضی Detailها باید در AST follow-up با دقت بررسی شوند؛ selectorهای تجمیعی ممکن است وابستگی‌هایی فراتر از importهای مستقیم نشان دهند.



## ۹. مصرف‌کننده‌های فرم و دسترسی مستقیم به DB

بررسی فرم‌های مشترک نشان داد mutationها عمدتاً از سرویس‌های دامنه عبور می‌کنند و فرم‌ها داده موجود را از Store می‌خوانند:

- `FinanceForms.tsx`: تراکنش، حساب، تعهد، قسط و طرح اقساط را از Store می‌خواند؛ mutation از `finance`، `obligations` و `reminders`.
- `CrmForms.tsx`: مشتری، سرنخ و پیگیری را از Store می‌خواند؛ mutation از `services/crm`.
- `WorkForms.tsx`: پروژه، تسک و Reminder را از Store می‌خواند؛ mutation از `services/projects` و `services/reminders`.
- `MoreForms.tsx`: فعالیت/هدف رشد، کانال/کمپین، ایده، AI tool و Note را از Store می‌خواند؛ mutation از سرویس‌های Growth، Marketing و Content.
- `FormHost.tsx` نقش host را دارد و در اسکن import/selector مستقیم جدول مشاهده نشد.

**دسترسی مستقیم خارج از service:** در `pages/settings/Settings.tsx`، پس از اجرای `wipeAllData()`، تابع `ensureDefaults(getDb())` مستقیم فراخوانی می‌شود. این مسیر برای بازسازی تنظیمات و seed اولیه است، نه mutation عادی فرم؛ با این حال orchestration پاک‌سازی و بازسازی در دو مرحله و دو مرز commit است. اگر بازسازی defaults شکست بخورد، دیتابیس پاک شده ولی بدون defaults باقی می‌ماند؛ snapshot پیش از پاک‌سازی امکان بازیابی را فراهم می‌کند. این مورد در بررسی UX/rollback پاک‌سازی باید تست شود.

### نتیجه موقت لایه UI

در صفحات و فرم‌های بررسی‌شده، الگوی غالب «Store برای read، service برای write» است. موارد استثنا و مسیرهای bootstrap باید با AST روی تمام TS/TSX تأیید شوند؛ این مشاهده هنوز اثبات نبود direct DB access در کل برنامه نیست.


### F2-06 — تبدیل Idea به Project/Task و ایجاد Note دارای side effect چندجدولی غیراتمیک است

شواهد در `services/content.ts`:
- `convertIdeaToProject`: ابتدا Idea خوانده می‌شود؛ `createProject` در transaction مستقل Project/Customer/Category/ActivityLog/Reminder می‌سازد؛ سپس `ideas.update` و ثبت Activity جداگانه انجام می‌شود.
- `convertIdeaToTask`: ابتدا Idea خوانده می‌شود؛ `createTask` در transaction مستقل Task/Project/Customer/Category/Idea/ActivityLog/Reminder اجرا می‌شود؛ سپس `ideas.update` جداگانه انجام می‌شود.
- `createNote`: Note اضافه می‌شود و در صورت اتصال به Project، `logActivity` جداگانه اجرا می‌شود؛ transaction مشترکی بین Note و Activity Log وجود ندارد.

**اثر:** شکست پس از ساخت Project/Task و پیش از ثبت `projectId/taskId` در Idea می‌تواند موجودیت مقصدِ بدون لینک باقی بگذارد؛ retry نیز ممکن است موجودیت تکراری بسازد. در Note نیز ممکن است Note ذخیره شود ولی Activity Log ثبت نشود.  
**شدت:** متوسط؛ در تبدیل Idea احتمال orphan/duplicate بیشتر از یک log گم‌شده است.  
**پیشنهاد:** command اتمیک `convertIdeaToProject` و `convertIdeaToTask` تعریف شود که تمام mutationها را با یک transaction و جدول‌های لازم اجرا کند؛ createNote و activity log نیز یک transaction مشترک داشته باشند. تست rollback در هر نقطه از عملیات اضافه شود.


### F2-07 — Domain read model به نوع Store وابسته است

در `domain/calendar.ts` و `domain/search.ts`، نوع `TablesState` به‌صورت type-only از `store/data.ts` import شده است.

**اثر:** این وابستگی در runtime bundle ایجاد نمی‌کند، اما جهت مرز معماری را برعکس می‌کند: Domain برای تعریف ورودی read model به جزئیات Zustand/Store متصل شده است. این موضوع باعث سخت‌تر شدن تست مستقل domain و تعویض لایه persistence/read adapter می‌شود.  
**شدت:** پایین تا متوسط؛ type-only است و چرخه runtime ایجاد نمی‌کند.  
**پیشنهاد:** قرارداد داده لازم برای هر read model در خود domain یا یک لایه application contract تعریف شود؛ Store فقط adapter آن قرارداد باشد. این refactor باید پس از مشخص‌شدن تمام consumerها و با تست type/runtime انجام شود.
