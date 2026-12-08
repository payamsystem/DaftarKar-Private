# ممیزی معماری ماژولار DaftarKar

- تاریخ بازبینی: 2026-12-08
- شاخه بررسی‌شده: `development`
- Commit مبنای سورس: `c84a8af53faa7de3e0eb71a6c187e9f37b703b17`
- نوع بررسی: تحلیل ایستای سورس، routeها، سرویس‌ها، schema و اسناد Sync؛ نه آزمون runtime
- وضعیت: ممیزی دور دوم انجام شده؛ ریسک‌های transaction/write-path و مرزبندی پیشنهادی در `MODULE_PHASE1_DETAILED_AUDIT.md` ثبت شده‌اند. AST کامل کل مخزن و تصمیم‌های نهایی محصول هنوز باز هستند.

## خلاصه مدیریتی

DaftarKar در وضعیت فعلی **Modular Monolith با تفکیک نسبی بر اساس حوزه** است. صفحات، domain logic و سرویس‌های داده تا حدی از هم جدا شده‌اند، اما هنوز معماری ماژول مستقل یا پلاگینی وجود ندارد.

در سورس فعلی Module Registry، manifest استاندارد، lifecycle contract، dependency resolver یا سازوکار فعال/غیرفعال‌سازی ماژول‌ها مشاهده نشده است. پیشنهاد معماری همچنان **Modular Monolith با Registry ایستای زمان build** است.

## شواهد ساختاری

| موضوع | مشاهده در سورس |
|---|---|
| Bootstrap | `src/App.tsx` برنامه را راه‌اندازی می‌کند و `boot()` را اجرا می‌کند. |
| Routing | routeها در `src/app/routes.tsx` متمرکزند؛ Registry ماژولی وجود ندارد. |
| Navigation | `src/components/layout/nav.tsx` دارای `NAV_GROUPS` ثابت است. |
| Application shell | `AppShell.tsx` پوسته، overlayها، اعلان‌ها و فرم host را ترکیب می‌کند. |
| Database | همه جدول‌ها در کلاس مرکزی `DaftarDB` و `src/db/db.ts` تعریف شده‌اند. |
| State | `src/store/data.ts` جدول‌ها را با Dexie liveQuery به Zustand store مرکزی mirror می‌کند. |
| Platform | `src/platform/` adapterهای محیط، فایل، lifecycle و notification را دارد. |
| Sync | `src/sync/` قراردادهای محلی و helper اتمیک Outbox را دارد؛ adapter تجاری هر ماژول هنوز موجود نیست. |

## نقشه مسئولیت فعلی

| حوزه | فایل‌ها/بخش‌های اصلی | نکته |
|---|---|---|
| هسته و پوسته | `app/`, `App.tsx`, `components/layout/` | boot، shell، route و navigation |
| مالی | `services/finance.ts`, `services/obligations.ts`, `domain/finance.ts`, `domain/obligations.ts` | حساب، تراکنش، مطالبات، بدهی، اقساط |
| CRM | `services/crm.ts`, `domain/crm.ts` | مشتری، سرنخ، تعامل، پیگیری |
| کار و پروژه | `services/projects.ts`, `domain/projects.ts`, `domain/tasks.ts` | پروژه و تسک |
| یادآوری | `services/reminders.ts`, `domain/reminders.ts`, `platform/notifications.ts` | معنای یادآوری در کنار اعلان device-local |
| رشد | `services/growth.ts`, `domain/growth.ts` | فعالیت‌ها، رخدادها و اهداف |
| تبلیغات | `services/marketing.ts`, `domain/advertising.ts` | نام فایل با نام دامنه یکسان نیست |
| دانش و محتوا | `services/content.ts`, صفحات Notes/Ideas/AiTools | سه مفهوم مستقل در یک service |
| نماهای تجمیعی | Calendar، Attention، Dashboard، Reports | read model چندحوزه‌ای؛ مالک داده دامنه‌ای نیستند |
| خدمات مشترک | Settings، Categories، Backup، Trash، Notifications، Sync | نیازمند قراردادهای cross-cutting |

نگاشت پیشنهادی تمام ۳۰ جدول در [MODULE_DATA_OWNERSHIP.md](MODULE_DATA_OWNERSHIP.md) و وابستگی‌های مشاهده‌شده در [MODULE_DEPENDENCY_GRAPH.md](MODULE_DEPENDENCY_GRAPH.md) آمده است.

## یافته‌ها

### M1 — Route و navigation به‌صورت مرکزی و دستی نگهداری می‌شوند
Routeها و منو در دو فایل جداگانه تعریف شده‌اند. هنوز منبع حقیقت واحدی برای metadata ماژول وجود ندارد. نتیجه: فعال/غیرفعال‌سازی قابل اتکا نیست.

### M2 — سرویس‌ها مرز مالکیت سخت‌گیرانه ندارند
نمونه‌های تأییدشده:
- `content.ts` برای تبدیل ایده به پروژه یا تسک، `projects.ts` را صدا می‌زند.
- `projects.ts` عملیات یادآوری تسک را با `reminders.ts` هماهنگ می‌کند.
- `finance.ts` با `reminders.ts` و domain obligations ارتباط دارد.
- `obligations.ts` برای ثبت پرداخت از `finance.ts` و برای سررسید از `reminders.ts` استفاده می‌کند.
- `trash.ts` بازیابی تراکنش را به `finance.ts` واگذار می‌کند و purge چند جدول را مستقیم مدیریت می‌کند.
- `settings.ts` برای شمارش مصرف دسته‌بندی، هشت جدول متعلق به حوزه‌های مختلف را مستقیم می‌خواند.

این وابستگی‌ها الزاماً باگ نیستند؛ اما باید جهت‌دار، صریح و قابل تست شوند. گراف اولیه دستی است و هنوز چرخه import خودکار/کامل استخراج نشده است.

### M3 — فایل content.ts چند حوزه مستقل را تجمیع کرده است
Ideas، AI Tools و Notes مدل داده و چرخه عمر متفاوت دارند. پیشنهاد اولیه، سرویس‌های مستقل و قراردادهای بین‌حوزه‌ای است؛ تصمیم نهایی پس از بررسی UI و write path گرفته می‌شود.

### M4 — لایه داده مالکیت ماژولی ندارد
تمام جدول‌ها و migrationهای Dexie در یک کلاس مرکزی تعریف شده‌اند. این ساختار می‌تواند حفظ شود، اما هر جدول و migration باید مالک منطقی مشخص داشته باشد.

### M5 — Store مرکزی همه جدول‌ها را mirror می‌کند
این الگو برای UI مفید است اما مرز دسترسی ماژول را مخفی می‌کند. در گام اول شکستن store لازم نیست؛ APIهای selector و read model عمومی و محدود لازم‌اند.

### M6 — نماهای تجمیعی به چند ماژول وابسته‌اند
Dashboard، Calendar، Attention و Reports باید مصرف‌کننده read-only providerهای حوزه‌ها باشند. با غیرفعال‌شدن یک حوزه، باید بدون خطا و با کاهش محتوای قابل توضیح کار کنند.

### M7 — طبقه‌بندی Device Local با سیاست backup هم‌راستا نیست
در `SYNC_ENTITY_MATRIX.md`، `notification_state`، Device Local طبقه‌بندی شده است. در عین حال:
- `db.ts` آن را در `DATA_TABLES` قرار می‌دهد.
- `backup.ts` تمام `DATA_TABLES` را export می‌کند و در import نیز آن‌ها را replace/merge می‌کند.
- `wipeAllData()` همین فهرست را پاک می‌کند.
- `backup_history` و `snapshots` خارج از `DATA_TABLES` هستند.

پس وضعیت notification_state در backup قابل انتقال است، هرچند از نظر Sync باید device-local بماند. Backup و Sync دو سیاست متفاوت‌اند. باید تصمیم بگیریم backup قابل انتقال بین دستگاه‌ها باشد یا notification_state از آن مستثنا شود. تا آن زمان رفتار فعلی را تغییر نمی‌دهیم.

همچنین `platform/notifications.ts` امضای برنامه‌ریزی اعلان‌ها را جداگانه در localStorage با کلید `daftar.notifications.scheduled` نگه می‌دارد؛ این storage را نباید با جدول `notification_state` یکی فرض کرد.

### M8 — DB_SCHEMA_VERSION با نسخه Dexie یکی نیست
`DaftarDB` دو schema version با `this.version(1)` و `this.version(2)` تعریف می‌کند. ثابت `DB_SCHEMA_VERSION` مقدار 1 دارد و در `backup.ts` به‌عنوان `schemaVersion` فایل backup نوشته و اعتبارسنجی می‌شود. بنابراین این ثابت در عمل نسخه سازگاری schema فایل backup است، نه نسخه جاری Dexie. نام فعلی مبهم است؛ تغییر نام یا مقدار باید با سازگاری فایل‌های backup قدیمی و تست migration انجام شود. عدد آن را نباید خودسرانه به 2 تغییر داد.

### M9 — نام‌گذاری حوزه تبلیغات یکدست نیست
جداول و صفحات advertising هستند، ولی service `marketing.ts` نام دارد. شناسه ماژول باید ثابت و مستقل از نام فایل انتخاب شود.

### M11 — پاک‌سازی سطل بازیافت می‌توانست داده‌های مستقل را حذف کند
در مسیر قبلی `purge()`، پس از حذف مشتری یا سرنخ، تمام `follow_ups` و `interactions` فاقد هر دو شناسه والد از جدول حذف می‌شدند. چون schema هر دو FK را nullable تعریف می‌کند، این شرط می‌توانست رکوردهای از قبل بدون والد و بی‌ارتباط با مورد در حال حذف را نیز پاک کند.

اصلاح انجام‌شده:
- پیش از null کردن FKها، فقط شناسه‌های سوابقی جمع‌آوری می‌شوند که به همان مشتری/سرنخ در حال purge متصل‌اند و والد جایگزین ندارند.
- فقط همان شناسه‌ها حذف می‌شوند؛ orphanهای از قبل موجود و سوابقی که هنوز والد دیگر دارند حفظ می‌شوند.
- تست بازگشتی در `services/__tests__/audit.test.ts` اضافه شده است.

این تغییر رفتار عمومی حذف دائمی را محدودتر و قابل پیش‌بینی‌تر می‌کند؛ داده مالی و سایر وابستگی‌ها تغییر نمی‌کنند.

### M10 — جداول دیتابیس، داده پشتیبان و داده Sync سه مجموعه متفاوت‌اند
۳۰ جدول در Dexie تعریف شده‌اند؛ ۲۴ جدول در `DATA_TABLES` هستند؛ چهار جدول `sync_*` و دو جدول `backup_history/snapshots` خارج از آن قرار دارند. مستندات باید این سه مفهوم را جدا نگه دارند و هیچ‌کدام را به‌طور خودکار معادل دیگری فرض نکنند.

## اصول معماری پیشنهادی

1. یک هسته مشترک کوچک برای DB runtime، platform، settings، notification scheduling، Sync، logging و registry.
2. هر ماژول مالک منطق دامنه، mutationها، route metadata، navigation، تنظیمات و adapter Sync خود باشد.
3. ماژول‌ها از public contract استفاده کنند؛ import مستقیم implementation داخلی یکدیگر ممنوع شود.
4. نماهای Dashboard/Calendar/Attention/Reports فقط read modelهای عمومی را مصرف کنند.
5. خاموش‌کردن ماژول نباید داده یا schema آن را حذف کند.
6. ماژول ضروری قابل خاموش‌کردن نباشد؛ ماژول اختیاری با dependency guard خاموش شود.
7. migrationهای Dexie مرکزی و افزایشی بمانند، با مالکیت ثبت‌شده.
8. commandهای دامنه در مالک ماژول تعریف شوند؛ orchestration چندماژولی صریح باشد.
9. ابتدا Registry ایستا و compile-time؛ نصب افزونه runtime خارج از محدوده فعلی است.

## ترتیب ادامه ممیزی

- [ ] dependency graph کامل importها بین services/domain/pages/components؛ گراف اولیه در سند مستقل ثبت شده است.
- [ ] تطبیق مالکیت پیشنهادی جدول‌ها با تمام write pathها و FKها.
- [ ] ممیزی حذف، restore، purge، تبدیل‌ها و عملیات چندجدولی.
- [ ] تصمیم درباره notification_state و backup قابل انتقال.
- [ ] تعیین Essential/Optional با معیارهای محصولی.
- [ ] نهایی‌سازی قرارداد Registry و migration ownership.

## محدودیت

این بررسی ایستا و مبتنی بر فایل‌های خوانده‌شده در GitHub است. در این مرحله build یا تست runtime جدیدی برای ممیزی معماری اجرا نشده است. موارد پیشنهادی هنوز پیاده‌سازی نشده‌اند.


## یافته‌های تکمیلی دور دوم (2026-12-08)

گزارش تفصیلی و شواهد هر مورد در [MODULE_PHASE1_DETAILED_AUDIT.md](MODULE_PHASE1_DETAILED_AUDIT.md) ثبت شده است.

### M12 — تبدیل ایده به پروژه/تسک اتمیک نیست
در `content.ts`، ایجاد پروژه/تسک از مسیر `projects.ts` و سپس به‌روزرسانی `ideas` در دو مرحله انجام می‌شود. شکست مرحله دوم می‌تواند موجودیت یتیم یا تکرار در retry ایجاد کند. نیازمند application command اتمیک و idempotent است.

### M13 — عملیات پرداخت و یادآوری چندمرحله‌ای است
ثبت پرداخت تعهد/قسط از `obligations.ts` به `createTransaction` در Finance می‌رود؛ به‌روزرسانی Reminder نیز در بعضی مسیرها بعد از commit انجام می‌شود. باید مشخص شود Reminder projection قابل بازسازی است یا بخشی از command اتمیک.

### M14 — حذف دسته‌بندی دارای race و مرز تراکنش ناقص است
`categoryUsage` هشت جدول را می‌شمارد؛ `deleteCategory` سپس Category و defaultهای تنظیمات را جداگانه تغییر می‌دهد. بررسی نهایی usage و حذف باید transaction واحد باشد و providerهای usage از Registry دریافت شوند.

### M15 — Restore عمومی از handler مالک دامنه عبور نمی‌کند
فقط Transaction از `restoreTransaction` عبور می‌کند؛ restore بقیه موجودیت‌ها در Trash مستقیماً `deletedAt` را null می‌کند. هر ماژول باید restore handler و قواعد FK/side-effect داشته باشد.

### M16 — چند مسیر Hard Delete برای Sync آینده نیازمند tombstone هستند
`growth.undoOccurrence`، `marketing.deleteChannel` و حذف Category در صورت عدم استفاده، حذف فیزیکی دارند. این رفتارها باید قبل از اتصال ماژول مربوط به Sync به command/tombstone معنایی تبدیل شوند.

### M17 — شمارش writeهای مستقیم با ممیزی قبلی هم‌راستا شد
شمارش static در سرویس‌های اصلی: content 11، CRM 22، Finance 10، Obligations 10، Projects 12، Reminders 13، Growth 11، Marketing 5، Settings 7، Trash 10، Backup 11 و Base 1. این تعدادها call-siteهای قابل مشاهده‌اند، نه trace کامل runtime.

### M18 — تفکیک surface از domain module ضروری است
Dashboard و Calendar read model/surface هستند، نه مالک داده مستقل. پیشنهاد دور دوم: Core، Reminder capability و surfaceهای Dashboard/Calendar همیشه حاضر باشند؛ providerهای حوزه‌ای اختیاری و قابل حذف از aggregation باشند. این پیشنهاد تا تأیید مالک محصول تصمیم نهایی نیست.


### M19 — مسیر write صفحه‌ها از FormHost و Form Registry عبور می‌کند
صفحه‌ها عموماً داده را از Zustand store می‌خوانند و با `openForm` درخواست فرم می‌دهند. `FormHost.tsx` دارای `REGISTRY` ثابت از `FormType` به componentهای فرم است؛ فرم‌های چهار فایل Finance/CRM/Work/More مستقیماً Serviceها را فراخوانی می‌کنند. این registry فقط برای فرم‌هاست و جایگزین Module Registry نیست. تحلیل page imports به‌تنهایی تمام write path را نشان نمی‌دهد؛ در طراحی آینده، form definitions و actions باید به manifest ماژول‌ها متصل شوند و FormHost نقش host مشترک را نگه دارد.

### M20 — UI یک مسیر write مستقیم خارج از Service دارد
در `components/layout/Overlays.tsx`، تابع `markRead` مستقیماً `getDb().notification_state.bulkPut` را اجرا می‌کند. این جدول Device Local است و Outbox لازم ندارد، اما write path باید از repository/service محلی مشخص عبور کند. بنابراین شمارش writeهای Service در M17 کل writeهای برنامه نیست. همچنین boot و AppShell چند provider سراسری را به‌صورت ثابت راه‌اندازی می‌کنند و `useDerived` read modelهای چندحوزه‌ای را مرکزی نگه می‌دارد.

## وضعیت تکمیل ممیزی

- [x] مرور مجدد route، nav، DB و store در سورس main پس از Merge PR #6.
- [x] مرور importهای مستقیم Service و Domainهای تجمیعیِ فهرست‌شده در گزارش تفصیلی.
- [x] مرور مسیرهای حساس تبدیل Idea، پرداخت، طرح اقساط، Category، Trash/Restore، Growth undo و Campaign channel.
- [x] AST روی ۱۵۸ فایل TS/TSX اجرا شد؛ تفکیک runtime/type-only/dynamic/re-export و SCC detection انجام شد. نتیجه CI: ۱۲۲۹ edge، ۱۰۳۹ runtime edge تولید، بدون parse error، unresolved local import یا runtime cycle. این ابزار هنوز boundary violation و read/write ownership را تحلیل نمی‌کند.
- [ ] ماتریس جامع read/write و page consumers برای تمام ۳۰ جدول.
- [ ] تصمیم محصولی نهایی Essential/Optional، Knowledge submodules و backup portability.


### M19 — مسیر write صفحه‌ها از FormHost و Form Registry عبور می‌کند
صفحه‌ها عموماً داده را از Zustand store می‌خوانند و با `openForm` درخواست فرم می‌دهند. `FormHost.tsx` دارای `REGISTRY` ثابت از `FormType` به componentهای فرم است؛ فرم‌های چهار فایل Finance/CRM/Work/More مستقیماً Serviceها را فراخوانی می‌کنند. این registry فقط برای فرم‌هاست و جایگزین Module Registry نیست. تحلیل page imports به‌تنهایی تمام write path را نشان نمی‌دهد؛ در طراحی آینده، form definitions و actions باید به manifest ماژول‌ها متصل شوند و FormHost نقش host مشترک را نگه دارد.


### M21 — نتیجه واقعی AST در CI
ابزار روی head PR #7 با ۱۵۸ فایل (۱۴۶ production و ۱۲ test)، ۱۲۲۹ edge داخلی (۱۰۹۱ runtime، ۹۷ type-only و ۴۱ dynamic) اجرا شد. گراف runtime تولید ۱۰۳۹ edge داشت و هیچ SCC/runtime cycle، parse error یا unresolved local import گزارش نشد. هفت import asset/resource به‌عنوان منبع غیر TypeScript از گراف TS کنار گذاشته شدند. این خروجی ممیزی import graph است؛ ماتریس read/write و مرزهای معماری هنوز کامل نیستند.
