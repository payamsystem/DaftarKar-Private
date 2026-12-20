# ماتریس اولیه مالکیت داده و جدول‌های DaftarKar

- تاریخ بررسی اولیه: 2026-12-08؛ بازتطبیق با main: 2026-12-13
- شاخه مرجع فعلی: `main`
- Commit مبنای بازتطبیق: `2158370ae7cf00fbd97a19addd112ff108c81fae`
- گزارش اجرای AST و وضعیت زنده: `EXECUTION_STAGE_01_2026-12-13.md`
- منبع schema: `daftar/src/db/db.ts`
- وضعیت: تطبیق دور دوم با schema، FKهای Backup و مسیرهای Service انجام شد؛ مالکیت پیشنهادی است و تا تصویب مرحله ۱ قرارداد اجرایی محسوب نمی‌شود. گزارش مسیرهای حساس در `MODULE_PHASE1_DETAILED_AUDIT.md` است.

## قواعد

1. هر جدول دقیقاً یک مالک منطقی اصلی دارد؛ مصرف‌کنندگان دیگر از قرارداد عمومی استفاده می‌کنند.
2. مالکیت منطقی ماژول‌ها به معنی ساخت دیتابیس مستقل نیست؛ Dexie در نسخه فعلی یک دیتابیس و migration chain مرکزی دارد.
3. foreign key مالکیت جدول مرجع را منتقل نمی‌کند.
4. جداول cross-cutting مثل activity، backup و sync باید owner مشخص داشته باشند، حتی اگر چند ماژول از آن‌ها استفاده کنند.
5. هیچ جدول یا داده‌ای صرفاً با خاموش‌کردن ماژول حذف نمی‌شود.
6. این نگاشت باید با تمام مسیرهای write/delete/restore و FKها تطبیق داده شود.

## شمارش schema فعلی

کلاس `DaftarDB` در HEAD فعلی ۳۱ جدول تعریف می‌کند:
- ۲۴ جدول در `DATA_TABLES` هستند؛ Store آن‌ها را mirror می‌کند و Reset محلی آن‌ها را پاک می‌کند.
- ۲۳ جدول در `BACKUP_TABLES` هستند و در فایل قابل‌انتقال Backup صادر/وارد می‌شوند.
- `notification_state` در `DATA_TABLES` باقی می‌ماند، اما به‌دلیل Device Local بودن از `BACKUP_TABLES` خارج شده است؛ Restore وضعیت دستگاه مقصد را حفظ می‌کند و Reset آن را پاک می‌کند.
- `backup_history` و `snapshots` دو جدول محلی خارج از `DATA_TABLES` هستند.
- چهار جدول Sync به‌علاوه `snapshot_staging` پنج جدول زیرساختی Sync هستند و در Backup تجاری وارد نمی‌شوند.

## نگاشت پیشنهادی ۳۱ جدول

| جدول | مالک منطقی پیشنهادی | مصرف‌کننده/رابطه مهم | طبقه‌بندی اولیه |
|---|---|---|---|
| `app_settings` | core / preferences | تنظیمات عمومی؛ ترکیبی از ترجیحات دستگاه و workspace | Split؛ نیازمند تفکیک |
| `categories` | core / taxonomy | Finance، CRM، Work، Growth، Advertising، Knowledge | Shared taxonomy؛ namespace بر اساس kind |
| `accounts` | finance | transactions، پرداخت‌ها | Workspace Sync |
| `transactions` | finance | accounts، categories، customers، projects، campaigns، obligations، installments | Workspace Sync؛ حساس مالی |
| `obligations` | finance | customers، projects، transactions | Workspace Sync؛ حساس مالی |
| `installment_plans` | finance | customers، projects، installments | Workspace Sync؛ حساس مالی |
| `installments` | finance | installment_plans و transactions | Workspace Sync؛ child پایدار |
| `customers` | crm | leads، finance، projects، follow-ups، notes | Workspace Sync |
| `leads` | crm | customers، interactions، follow_ups | Workspace Sync |
| `interactions` | crm | customers و leads | Workspace Sync |
| `follow_ups` | crm | customers، leads، reminders | Workspace Sync |
| `projects` | work | customers، tasks، finance، notes، ideas | Workspace Sync |
| `tasks` | work | projects، customers، categories، ideas، reminders | Workspace Sync |
| `reminders` | reminders | ارجاع چندریختی به task/project/obligation/installment/follow-up/customer/lead/growth | Split؛ معنا مشترک، زمان‌بندی اعلان محلی |
| `growth_activities` | growth | categories، growth_occurrences | Workspace Sync |
| `growth_occurrences` | growth | growth_activities | Workspace Sync؛ child/history |
| `growth_goals` | growth | گزارش‌ها و dashboard | Workspace Sync |
| `advertising_channels` | advertising | advertising_campaigns و CRM | Workspace Sync |
| `advertising_campaigns` | advertising | advertising_channels، customers، transactions | Workspace Sync |
| `ideas` | knowledge | categories، projects، tasks، notes | Workspace Sync |
| `ai_tools` | knowledge | categories و notes/دانش ابزار | Workspace Sync پیشنهادی |
| `notes` | knowledge | categories، customers، projects، ideas | Workspace Sync |
| `activity_log` | core / activity | همه حوزه‌ها؛ ثبت رخدادهای محلی و نمایش تاریخچه | محلی فعلی؛ audit معتبر آینده server-authoritative |
| `notification_state` | core / device notifications | وضعیت خواندن/نمایش اعلان‌ها | Device Local؛ خارج از Backup قابل‌انتقال، پاک‌شونده در Reset |
| `backup_history` | core / backup | تاریخچه export/import محلی | Device Local؛ خارج از DATA_TABLES |
| `snapshots` | core / recovery | snapshotهای بازیابی محلی | Device Local؛ خارج از DATA_TABLES |
| `sync_state` | core / sync | workspace/device cursor و وضعیت sync | Device Local؛ زیرساخت |
| `sync_outbox` | core / sync | commandهای محلی منتظر ارسال | Device Local؛ زیرساخت |
| `sync_conflicts` | core / sync | تعارض‌های دریافتی/حل‌نشده | Device Local؛ زیرساخت |
| `sync_tombstones` | core / sync | حذف‌های ثبت‌شده برای انتشار | Device Local؛ زیرساخت |
| `snapshot_staging` | core / sync | صفحات Snapshot موقت و immutable برای بازسازی Notes workspace | Device Local؛ staging موقت Sync، خارج از Backup و Store عمومی |

## روابط مهم بین حوزه‌ها

این فهرست از indexها و FKهای تعریف‌شده در schema و اعتبارسنجی backup استخراج شده است؛ هنوز جایگزین dependency graph کامل write-path نیست.

- Finance: `transactions` به accounts و به‌صورت اختیاری به categories/customers/projects/campaigns/obligations/installments متصل است. obligations و installment_plans می‌توانند به customers/projects اشاره کنند؛ installments به plan وابسته‌اند.
- CRM: customers به categories و advertising channel/campaign و lead اشاره می‌کند؛ leads می‌توانند به channel/campaign و customer تبدیل‌شده متصل باشند؛ interactions و follow_ups به customer/lead متصل‌اند.
- Work: projects به customer و service category؛ tasks به project/customer/category/idea متصل‌اند.
- Growth: growth_activities به category و growth_occurrences به activity متصل است.
- Advertising: campaign به channel متصل است.
- Knowledge: ideas به category/project/task؛ ai_tools به category؛ notes به category/customer/project/idea متصل‌اند.
- Reminders: رابطه با حوزه‌های مختلف از طریق entityType/entityId است؛ این رابطه polymorphic است و باید در registry/provider contract کنترل شود.
- Activity: activity_log شناسه‌های entity/customer/project/lead را نگه می‌دارد و cross-cutting است.

## پرسش‌های باز برای تکمیل مرحله ۱

- [ ] آیا categories یک جدول مشترک با kind محدود می‌ماند یا namespace رسمی ماژول می‌گیرد؟
- [ ] آیا app_settings به دو فضای device_preferences و workspace_settings تفکیک می‌شود؟
- [ ] آیا notification_state باید در backup قابل انتقال باشد یا از backup قابل حمل حذف شود؟
- [ ] سیاست backup برای Outbox و تعارض‌های Sync در زمان فعال‌شدن Sync چه خواهد بود؟
- [ ] آیا Knowledge یک ماژول است یا Notes، Ideas و AI Tools سه ماژول جدا با قراردادهای مستقل‌اند؟
- [ ] آیا Calendar و Dashboard ماژول‌های ضروری هسته‌اند یا shellهای تجمیعی؟
- [ ] برای ارجاع‌های polymorphic در reminders و activity_log چه قرارداد type-safe لازم است؟

## محدودیت

این سند از schema و ساختارهای موجود در سورس استخراج شده است. مالکیت پیشنهادی هنوز با تمام سرویس‌ها، عملیات حذف/restore و مسیرهای چندجدولی تطبیق داده نشده؛ بنابراین تا پایان ممیزی نباید مبنای refactor گسترده قرار گیرد.


## نتیجه تطبیق دور دوم

- ۳۱ property/table در کلاس `DaftarDB` تأیید شد.
- `DATA_TABLES` دقیقاً ۲۴ جدول و `BACKUP_TABLES` دقیقاً ۲۳ جدول دارد؛ `backup_history` و `snapshots` بیرون از آن‌اند؛ چهار جدول `sync_*` و `snapshot_staging` پنج جدول زیرساختی خارج از Backup هستند.
- `store/data.ts`، ۲۴ جدول `DATA_TABLES` به‌علاوه `backup_history` را با liveQuery mirror می‌کند؛ `snapshots` و جداول Sync در این mirror نیستند.
- فهرست FKهای Backup با indexهای رابطه‌ای schema تطبیق داده شد؛ رابطه‌های polymorphic در `reminders` و `activity_log` باید با قرارداد Registry محافظت شوند، چون FK عادی Dexie ندارند.
- مالکیت پیشنهادی همچنان: Finance=5، CRM=4، Work=2، Reminders=1، Growth=3، Advertising=2، Knowledge=3 و Core/Infrastructure=10 جدول.
- این شمارش مالکیت، پیشنهاد منطقی است و به معنی جداسازی فیزیکی DB یا migration مستقل نیست.
- سیاست D-015 در ADR-2026-12-20 تصویب شد؛ اجرای آن در PR #168 در حال اعتبارسنجی CI است.
