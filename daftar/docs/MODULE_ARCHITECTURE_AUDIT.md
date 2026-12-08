# ممیزی معماری ماژولار DaftarKar

- تاریخ: 2026-12-08
- شاخه بررسی‌شده: `development`
- Commit: `163db5fd29e59826c62046814055918e23dba53d`
- نوع بررسی: خواندن سورس و تحلیل ایستای importها، routeها، سرویس‌ها و schema؛ نه آزمون runtime
- وضعیت: ممیزی اولیه؛ برای تصمیم اجرایی باید dependency graph و مالکیت داده‌ها کامل شود.

## خلاصه مدیریتی

DaftarKar در وضعیت فعلی **Modular Monolith با تفکیک نسبی بر اساس حوزه** است. صفحات، domain logic و سرویس‌های داده تا حدی از هم جدا شده‌اند، اما هنوز معماری ماژول مستقل یا پلاگینی وجود ندارد.

در سورس فعلی هیچ Module Registry، manifest استاندارد، قرارداد lifecycle، dependency resolver یا سازوکار فعال/غیرفعال‌سازی ماژول‌ها مشاهده نشد. بنابراین خاموش‌کردن یک بخش از طریق تنظیمات، بدون تغییر کد و کنترل وابستگی‌ها، در حال حاضر قابلیت پشتیبانی‌شده‌ای نیست.

پیشنهاد معماری: **یک Modular Monolith با Registry ایستای زمان build**. فعلاً به microfrontend، بارگذاری افزونه دلخواه یا نصب پلاگین runtime نیاز نداریم.

## شواهد مستقیم در سورس

| موضوع | مشاهده |
|---|---|
| Bootstrap | `src/App.tsx` برنامه را راه‌اندازی می‌کند و `boot()` را اجرا می‌کند. |
| Routing | تمام routeها در `src/app/routes.tsx` ثبت شده‌اند؛ lazy loading وجود دارد اما registry ماژولی وجود ندارد. |
| Navigation | `src/components/layout/nav.tsx` دارای `NAV_GROUPS` ثابت است. |
| Application shell | `AppShell.tsx` منوی سراسری، overlayها، اعلان‌ها، فرم میزبان و قابلیت‌های عمومی را کنار هم نگه می‌دارد. |
| Database | همه جدول‌های کسب‌وکار و Sync در یک کلاس `DaftarDB` و فایل `src/db/db.ts` تعریف شده‌اند. |
| State | `src/store/data.ts` تمام جدول‌های داده را با Dexie `liveQuery` در یک Zustand store مرکزی mirror می‌کند. |
| Services | سرویس‌ها بر اساس حوزه جدا شده‌اند، اما برخی سرویس‌ها مستقیماً سرویس‌های حوزه‌های دیگر را فراخوانی می‌کنند. |
| Domain | محاسبات حوزه‌ای جدا هستند، ولی view-modelهای Calendar، Attention، Dashboard و Reports چند حوزه را تجمیع می‌کنند. |
| Platform | `src/platform/` لایه‌ای جدا برای محیط، فایل، lifecycle و notification دارد؛ این جداسازی باید حفظ و تقویت شود. |
| Sync | `src/sync/` فقط قراردادهای محلی و helper اتمیک Outbox را دارد؛ adapter مستقل هر ماژول هنوز وجود ندارد. |

## نقشه مسئولیت فعلی

| حوزه فعلی | فایل‌های اصلی | مسئولیت/ملاحظه |
|---|---|---|
| هسته و پوسته برنامه | `app/`, `App.tsx`, `components/layout/` | boot، shell، route و navigation سراسری |
| مالی | `services/finance.ts`, `services/obligations.ts`, `domain/finance.ts`, `domain/obligations.ts`, `pages/finance/` | حساب، تراکنش، مطالبات، بدهی، اقساط |
| CRM | `services/crm.ts`, `domain/crm.ts`, `pages/crm/` | مشتری، سرنخ، تعامل، پیگیری |
| کار و پروژه | `services/projects.ts`, `domain/projects.ts`, `domain/tasks.ts`, `pages/projects/`, `pages/Tasks.tsx` | پروژه و تسک |
| یادآوری | `services/reminders.ts`, `domain/reminders.ts`, `platform/notifications.ts` | معنای یادآوری در کنار زمان‌بندی device-local |
| رشد | `services/growth.ts`, `domain/growth.ts`, `pages/growth/` | فعالیت‌ها، رخدادها و اهداف |
| تبلیغات | `services/marketing.ts`, `domain/advertising.ts`, `pages/advertising/` | کانال و کمپین تبلیغاتی |
| دانش و محتوا | `services/content.ts`, `pages/Notes.tsx`, `pages/Ideas.tsx`, `pages/AiTools.tsx` | سه مفهوم متفاوت در یک فایل service |
| تقویم و توجه | `domain/calendar.ts`, `domain/attention.ts`, `pages/Calendar.tsx` | نماهای تجمیعی و read-only از چند حوزه |
| گزارش‌ها | `domain/reports.ts`, `pages/reports/` | read model چندحوزه‌ای |
| تنظیمات و دسته‌ها | `services/settings.ts`, `pages/settings/` | تنظیمات و دسته‌های مشترک |
| پشتیبان‌گیری و سطل | `services/backup.ts`, `services/trash.ts` | عملیات cross-cutting روی چند جدول |
| Sync | `sync/` | زیرساخت مشترک، نه یک ماژول تجاری |

این جدول بیانگر ساختار فعلی است و هنوز مالکیت رسمی schema یا قراردادهای public API را ایجاد نمی‌کند.

## یافته‌های مهم و ریسک‌ها

### M1 — Route و navigation به‌صورت مرکزی و دستی نگهداری می‌شوند

Routeها و منو در دو فایل مجزا تعریف شده‌اند. اضافه/حذف یک حوزه می‌تواند نیازمند تغییر چند نقطه باشد و هنوز منبع حقیقت واحدی برای metadata ماژول وجود ندارد.

**اثر:** فعال/غیرفعال‌سازی و نصب‌پذیری مستقل قابل اتکا نیست.

### M2 — سرویس‌ها مرز مالکیت سخت‌گیرانه ندارند

نمونه‌های مشاهده‌شده:
- `content.ts` برای تبدیل ایده به پروژه یا تسک، `projects.ts` را صدا می‌زند.
- `projects.ts` عملیات یادآوری تسک را از `reminders.ts` هماهنگ می‌کند.
- `finance.ts` با منطق یادآوری و محاسبات تعهدات در ارتباط است.
- `obligations.ts` برای ثبت پرداخت از `finance.ts` استفاده می‌کند.
- `trash.ts` عملیات مالی و روابط وابسته را می‌شناسد.

این وابستگی‌ها لزوماً باگ نیستند؛ اما باید به قراردادهای صریح و جهت‌دار تبدیل شوند. سرویس یک ماژول نباید جزئیات داخلی ماژول دیگر را مستقیماً مدیریت کند.

### M3 — فایل content.ts چند حوزه مستقل را مالک شده است

ایده‌ها، ابزارهای AI و یادداشت‌ها در یک سرویس قرار دارند؛ درحالی‌که مدل داده، چرخه عمر و نیازهای Sync آن‌ها متفاوت است.

**پیشنهاد:** در زمان refactor، به سه سرویس مستقل تقسیم شوند و از یک API عمومی برای ارجاع‌های بین‌حوزه‌ای استفاده کنند.

### M4 — لایه داده مالکیت ماژولی ندارد

تمام جدول‌ها، schema versioning و migrationها در یک کلاس Dexie تعریف شده‌اند. این برای یک دیتابیس مشترک طبیعی است، اما مسئولیت تغییر هر جدول باید به یک ماژول مشخص واگذار شود.

**پیشنهاد:** migration فیزیکی همچنان مرکزی بماند، ولی هر migration با مالک ماژول و نسخه قرارداد ثبت شود.

### M5 — Store مرکزی همه جدول‌ها را در حافظه mirror می‌کند

این الگو برای همگام ماندن UI مفید است، ولی مرز دسترسی و مالکیت ماژول را مخفی می‌کند. خاموش کردن یک ماژول در UI به‌تنهایی مانع بارگذاری داده یا اجرای سرویس‌های آن نمی‌شود.

**پیشنهاد:** APIهای selector و read model عمومی و محدود برای هر ماژول تعریف شود؛ شکستن کامل store فعلی در گام اول لازم نیست.

### M6 — نماهای تجمیعی به چند ماژول وابسته‌اند

Dashboard، Calendar، Attention و Reports داده‌های چند حوزه را می‌خوانند. این‌ها نباید مالک داده‌های دامنه‌ای باشند؛ باید مصرف‌کننده read-only قراردادهای ماژول‌ها باشند و هنگام غیرفعال بودن یک حوزه، graceful degradation داشته باشند.

### M7 — ناسازگاری در طبقه‌بندی داده‌های local و backup

در `SYNC_ENTITY_MATRIX.md`، جدول `notification_state` به‌عنوان Device Local معرفی شده است؛ اما `DATA_TABLES` در `db.ts` آن را در مجموعه داده‌های backup/reset قرار می‌دهد. همچنین `backup_history` و `snapshots` خارج از این فهرست‌اند.

**اثر:** سیاست Sync، backup و reset کاملاً هم‌راستا نیست. این مورد باید قبل از اتصال هر ماژول به Sync تعیین تکلیف شود؛ فعلاً رفتار backup تغییر داده نشود.

### M8 — مفهوم schema version نیازمند نام‌گذاری روشن است

Dexie در سورس دو نسخه schema دارد، درحالی‌که ثابت `DB_SCHEMA_VERSION` مقدار 1 دارد. این ثابت ممکن است نسخه قالب backup باشد، نه نسخه واقعی Dexie. محل مصرف آن باید بررسی و نام‌گذاری دقیق شود؛ نباید صرفاً عدد آن تغییر کند.

### M9 — نام‌گذاری حوزه تبلیغات یکدست نیست

داده‌ها و صفحه‌ها advertising هستند، ولی سرویس `marketing.ts` نام دارد و گزارش‌ها نیز marketing نامیده می‌شوند. باید در قرارداد ماژول یک شناسه ثابت و مستقل از نام فایل انتخاب شود.

## اصول معماری پیشنهادی

1. یک هسته مشترک کوچک برای DB، platform، settings، notification scheduling، Sync، logging و module registry.
2. هر ماژول مالک منطق دامنه، سرویس‌های mutation، routeها، navigation metadata، تنظیمات و adapter Sync خود باشد.
3. ماژول‌ها از public contract استفاده کنند؛ import مستقیم از implementation داخلی یکدیگر ممنوع شود.
4. نماهای Dashboard/Calendar/Attention/Reports فقط از read modelهای عمومی استفاده کنند.
5. خاموش‌کردن ماژول نباید جدول یا داده آن را حذف کند.
6. ماژول ضروری قابل خاموش‌کردن نباشد؛ ماژول اختیاری با dependency guard خاموش شود.
7. migrationهای Dexie به‌صورت مرکزی و افزایشی باقی بمانند، با مالکیت ثبت‌شده برای هر تغییر.
8. Sync commandها باید در همان ماژول دامنه تعریف شوند؛ موتور مرکزی فقط انتقال، retry، cursor و conflict envelope را مدیریت کند.
9. ابتدا Registry ایستا و compile-time؛ نصب افزونه از فایل یا marketplace خارج از محدوده فعلی است.

## ترتیب ادامه ممیزی

- [ ] استخراج dependency graph کامل importها بین services/domain/pages/components.
- [ ] تعیین مالک اصلی و مصرف‌کنندگان هر جدول و foreign key.
- [ ] ممیزی تمام مسیرهای حذف، restore، تبدیل و عملیات چندجدولی.
- [ ] تعیین ماژول‌های Essential و Optional با معیارهای محصولی.
- [ ] نهایی‌کردن قرارداد و migration ownership پیش از refactor کد.

## محدودیت بررسی

این سند حاصل تحلیل ایستای فایل‌های خوانده‌شده در GitHub است. تست runtime، build جدید یا تحلیل خودکار کامل import graph در این مرحله اجرا نشده است. موارد پیشنهادشده هنوز پیاده‌سازی نشده‌اند.
