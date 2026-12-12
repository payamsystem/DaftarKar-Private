# ممیزی مسیرهای خواندن و نوشتن جداول — فاز دوم

- وضعیت: پیش‌نویس ممیزی ایستا؛ بدون تغییر runtime
- مبنای کد: شاخه `main` در commit `7332c47d042c51f1cafad6ba0bca65657149f339`؛ بررسی فایل‌های جاری سرویس‌ها در همین SHA انجام شده است.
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
| F2-05 notification_state | مصرف فعال؛ سیاست Backup/Sync حل‌نشده | `Overlays.tsx::markRead` با `getDb().notification_state.bulkPut` می‌نویسد؛ `Overlays.tsx` از `useData` آن را می‌خواند؛ جدول در `DATA_TABLES` و Backup است. | جدول dead نیست؛ Device Local بودن Sync با قابل‌انتقال بودن Backup تناقض سیاستی دارد و باید تصمیم‌گیری شود. |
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
| `reminders` | `services/reminders.ts`؛ همگام‌سازی از finance/obligations/projects/tasks؛ Trash | `domain/notificationPlan.ts`، صفحه Reminder، تقویم و Dashboard | یک جدول با چند مالک فراخواننده؛ مسیرهای `updateInstallmentPlan`، `updateInstallmentDueDate` و `payInstallment` به‌روزرسانی Reminder را در transaction والد انجام می‌دهند؛ تمام callsiteها هنوز ممیزی نشده‌اند. |
| `growth_activities` | `services/growth.ts`؛ seed | دسته رشد، رخدادها و داشبورد/گزارش رشد | resolve/undo activity و occurrence اتمیک‌اند؛ create/update و active toggle تک‌جدولی‌اند. |
| `growth_occurrences` | `services/growth.ts`؛ purge فعالیت در Trash | تاریخچه و محاسبات نرخ انجام/روند رشد | undo حذف فیزیکی دارد؛ برای Sync آینده tombstone/command لازم است. |
| `growth_goals` | `services/growth.ts`؛ seed | داشبورد و گزارش رشد | increment داخل تراکنش انجام می‌شود؛ create/update تک‌جدولی‌اند. |
| `advertising_channels` | `services/marketing.ts`، `db/defaults.ts`؛ seed | کمپین، Lead و Customer؛ صفحات کانال/بازاریابی | حذف کانال check usage و delete را در یک تراکنش انجام می‌دهد؛ حذف فیزیکی است. |
| `advertising_campaigns` | `services/marketing.ts`؛ seed | تراکنش، Lead، Customer و گزارش بازاریابی | در Trash soft-delete/restore می‌شود؛ ارتباط هزینه و درآمد باید حفظ شود. |
| `ideas` | `services/content.ts`؛ seed | Task، Project و Note از طریق ideaId/projectId/taskId | تبدیل Idea به Project/Task در transaction بیرونی شامل ساخت مقصد و back-reference انجام می‌شود؛ regression rollback موجود است. |
| `ai_tools` | `services/content.ts`؛ seed | صفحه ابزارها، دسته AI و جست‌وجو | create/update و اعتبارسنجی category در transaction مشترک‌اند؛ URL duplicate check در validation است، اما unique index مستقل وجود ندارد. |
| `notes` | `services/content.ts`؛ `services/projects.ts` برای یادداشت پروژه؛ seed | مشتری، پروژه، ایده، جست‌وجو و Knowledge UI | `createNote`، Note و Activity Log را در یک transaction می‌نویسد؛ یادداشت پروژه نیز با پروژه و activity log در transaction مربوط ساخته می‌شود. |
| `activity_log` | `services/base.ts::logActivity`؛ فراخوانی از سرویس‌های CRM/Finance/Projects/Obligations/Trash | Timeline مشتری/پروژه/سرنخ و جزئیات موجودیت | نوشتن باید در scope تراکنش فراخواننده باشد؛ log محلی audit معتبر server-side نیست. |
| `notification_state` | `components/layout/Overlays.tsx::markRead` با `getDb().notification_state.bulkPut`؛ خواندن از `useData` در `NotificationsPanel` | وضعیت خواندن اعلان‌ها در پنل اعلان؛ `store/data.ts` آن را از `DATA_TABLES` به liveQuery متصل می‌کند | جدول فعال و Device Local از نظر Sync است، اما عضو `DATA_TABLES` و قابل‌انتقال در Backup فعلی است؛ تصمیم Backup portability باز است. زمان‌بندی اعلان‌ها در localStorage جداگانه نگهداری می‌شود. |
| `backup_history` | `services/backup.ts` در export/import | `store/data.ts` آن را برای نمایش وضعیت بارگذاری می‌کند | در schema ثبت شده و در `SYNCED` store است؛ عمداً عضو `DATA_TABLES` backup نیست. |
| `snapshots` | `services/backup.ts` در take/list/restore و پاک‌سازی snapshotهای قدیمی | صفحه Backup و بازیابی محلی | Device Local؛ در `DATA_TABLES` و `SYNCED` نیست و نباید Workspace Sync شود. |
| `sync_state` | schema داخلی؛ write path محصولی فعال در سرویس‌های تجاری پیدا نشد | metadata دستگاه/workspace و cursor طبق type | وجود schema به معنی فعال بودن Sync نیست. |
| `sync_outbox` | فقط helper زیرساختی `sync/commands.ts::executeLocalCommand` | عملیات محلی منتظر ارسال؛ مصرف‌کننده شبکه‌ای/dispatcher در محصول پیدا نشد | helper transactional آماده است، اما سرویس‌های تجاری هنوز به آن متصل نیستند. |
| `sync_conflicts` | schema/type؛ مسیر write فعال پیدا نشد | طراحی تعارض و snapshotهای محلی/remote | زیرساخت رزروشده؛ conflict resolution اجرایی وجود ندارد. |
| `sync_tombstones` | schema/type؛ مسیر write فعال پیدا نشد | حذف معنایی موجودیت‌ها در Sync آینده | تا وقتی commandهای حذف به آن متصل نشوند، hard-deleteها برای Sync قابل مشاهده نیستند. |

## ۳. یافته‌های write path و وضعیت اصلاحات

### F2-01 — حذف Category (یافته تاریخی؛ اصلاح‌شده در main)

در بررسی اولیه، usage check و پاک‌سازی تنظیمات بیرون از یک transaction مشترک بودند. این وضعیت در سورس فعلی اصلاح شده است.

شواهد فعلی در `services/settings.ts::deleteCategory`:
- یک read-write transaction شامل `categories`، `app_settings` و تمام جدول‌های مرجع مورد استفاده در usage check باز می‌شود.
- خواندن دسته، محاسبه usage، archive یا delete و پاک‌سازی تنظیمات داخل همان transaction انجام می‌شوند.
- تست‌های rollback و رقابت create/update در `write-path-regressions.test.ts` وجود دارند.

**وضعیت فعلی:** ریسک ثبت‌شده F2-01 در مسیر نام‌برده رفع شده؛ سایر مسیرهای حذف دسته باید در inventory نهایی پوشش داده شوند.

### F2-02 — به‌روزرسانی Reminder والد (یافته تاریخی؛ اصلاح‌شده در مسیرهای بررسی‌شده)

در بررسی اولیه، بعضی عملیات قسط و پرداخت پس از commit اصلی، Reminder را جداگانه به‌روزرسانی می‌کردند. سورس فعلی این مرز را در مسیرهای بررسی‌شده یکپارچه کرده است.

شواهد فعلی در `services/obligations.ts`:
- `updateInstallmentPlan`، `updateInstallmentDueDate` و `payInstallment` هرکدام transactionای دارند که جدول‌های اقساط/طرح، جدول‌های لازم برای ثبت پرداخت و `reminders` را دربر می‌گیرد.
- `syncPlanReminder` داخل callback همان transaction اجرا می‌شود.
- تست‌های rollback برای شکست reminder در `write-path-regressions.test.ts` موجودند.

**وضعیت فعلی:** F2-02 در سه مسیر نام‌برده اصلاح شده است؛ تمام callsiteهای غیرمستقیم و عملیات لغو/حذف طرح هنوز باید در ممیزی نهایی مرور شوند.

### F2-03 — اعتبارسنجی و نوشتن رکوردهای دارای reference (نمونه‌های اولیه اصلاح‌شده)

یافته‌های اولیه شامل جدا بودن validation از write در چند سرویس بود. در سورس فعلی، مسیرهای نام‌برده‌شده transaction مشترک دارند:
- `createGrowthActivity` و `updateGrowthActivity`: جدول‌های `categories` و `growth_activities`.
- `createCampaign` و `updateCampaign`: جدول‌های `advertising_channels` و `advertising_campaigns`.
- `createIdea` و `updateIdea`: جدول‌های `categories` و `ideas`.
- `createAiTool` و `updateAiTool`: جدول‌های `categories` و `ai_tools`؛ بررسی URL تکراری نیز در مسیر validation فراخوانی می‌شود.

**محدودیت:** این اصلاحات فقط مسیرهای نام‌برده را پوشش می‌دهند. نبود unique index مستقل برای URL ابزار AI باید به‌عنوان محدودیت جداگانه ثبت شود؛ اسکن کامل تمام write pathها و direct DB access هنوز تمام نشده است.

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

**دسترسی مستقیم خارج از service:** دو مسیر production در سورس فعلی تأیید شدند:
- `components/layout/Overlays.tsx::markRead` مستقیماً `getDb().notification_state.bulkPut` را اجرا می‌کند؛ خواندن همان جدول از `useData` در `NotificationsPanel` انجام می‌شود. چون جدول Device Local است Outbox لازم ندارد، اما مالکیت write باید در local repository/service مشخص شود.
- `pages/settings/Settings.tsx` پس از `wipeAllData()`، تابع `ensureDefaults(getDb())` را مستقیم فراخوانی می‌کند. این orchestration پاک‌سازی و بازسازی در دو مرز commit است؛ اگر بازسازی defaults شکست بخورد، دیتابیس پاک شده ولی بدون defaults می‌ماند. snapshot پیش از پاک‌سازی امکان بازیابی را فراهم می‌کند؛ رفتار شکست باید در تست UX/rollback پوشش داده شود.

### نتیجه موقت لایه UI

در صفحات و فرم‌های بررسی‌شده، الگوی غالب «Store برای read، service برای write» است. موارد استثنا و مسیرهای bootstrap باید با AST روی تمام TS/TSX تأیید شوند؛ این مشاهده هنوز اثبات نبود direct DB access در کل برنامه نیست.


### F2-06 — تبدیل Idea و ایجاد Note (یافته تاریخی؛ اصلاح‌شده در main)

در بررسی اولیه، تبدیل ایده و ثبت Activity Log در چند commit جدا انجام می‌شد. سورس فعلی مسیرهای اصلی را اتمیک کرده است.

شواهد فعلی در `services/content.ts`:
- `convertIdeaToProject` یک transaction بیرونی شامل `ideas`، `projects`، `customers`، `categories`، `activity_log` و `reminders` دارد؛ فراخوانی تو‌در‌توی `createProject` در همان transaction اجرا می‌شود.
- `convertIdeaToTask` نیز transaction بیرونی با جدول‌های لازم برای ساخت Task و ثبت back-reference در Idea دارد.
- `createNote` درج Note و Activity Log را در یک transaction شامل `notes`، جدول‌های مرجع و `activity_log` انجام می‌دهد.
- regression tests برای rollback در `write-path-regressions.test.ts` موجودند.

**وضعیت فعلی:** F2-06 در سه مسیر نام‌برده اصلاح شده است؛ بررسی سایر مسیرهای تبدیل/حذف و تمام callsiteهای غیرمستقیم همچنان در دامنه ممیزی باقی است.

### F2-07 — Domain read model به نوع Store وابسته است

در `domain/calendar.ts` و `domain/search.ts`، نوع `TablesState` به‌صورت type-only از `store/data.ts` import شده است.

**اثر:** این وابستگی در runtime bundle ایجاد نمی‌کند، اما جهت مرز معماری را برعکس می‌کند: Domain برای تعریف ورودی read model به جزئیات Zustand/Store متصل شده است. این موضوع باعث سخت‌تر شدن تست مستقل domain و تعویض لایه persistence/read adapter می‌شود.  
**شدت:** پایین تا متوسط؛ type-only است و چرخه runtime ایجاد نمی‌کند.  
**پیشنهاد:** قرارداد داده لازم برای هر read model در خود domain یا یک لایه application contract تعریف شود؛ Store فقط adapter آن قرارداد باشد. این refactor باید پس از مشخص‌شدن تمام consumerها و با تست type/runtime انجام شود.
