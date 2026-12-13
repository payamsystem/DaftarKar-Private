# مرزبندی پیشنهادی ماژول‌های DaftarKar

- تاریخ: 2026-12-08
- وضعیت: پیشنهاد معماری؛ تا زمان تأیید و تکمیل ممیزی، قرارداد نهایی محسوب نمی‌شود.

## قواعد تعیین مرز

- یک ماژول باید مالک یک قابلیت و داده مشخص باشد؛ صرف داشتن صفحه جدا کافی نیست.
- هر جدول یک مالک اصلی دارد. سایر ماژول‌ها فقط از طریق قراردادهای تعریف‌شده به آن دسترسی می‌گیرند.
- رابطه foreign key به معنی مالکیت مشترک نیست.
- قابلیت‌های تجمیعی مانند تقویم و داشبورد مالک داده دامنه‌ای نیستند.
- Settings، Backup، Trash، Notifications و Sync خدمات مشترک هسته‌اند؛ عملیات آن‌ها ممکن است روی چند ماژول اثر بگذارد، اما نباید منطق داخلی هر ماژول را کپی کنند.

## ماژول‌های پیشنهادی

| شناسه پیشنهادی | نام | مالکیت اصلی | وضعیت اولیه |
|---|---|---|---|
| `core` | هسته | boot، module registry، DB runtime، platform adapters، تنظیمات دستگاه، event contracts | ضروری |
| `finance` | مالی | accounts، transactions، obligations، installment_plans، installments | اختیاری در محصول نهایی؛ وابستگی به هسته |
| `crm` | مشتریان و CRM | customers، leads، interactions، follow_ups | اختیاری |
| `work` | پروژه و کارها | projects، tasks | اختیاری |
| `reminders` | یادآوری | reminders و هماهنگی درخواست اعلان؛ خود اعلان سیستم device-local است | ضروری پیشنهادی |
| `growth` | رشد | growth_activities، growth_occurrences، growth_goals | اختیاری |
| `advertising` | تبلیغات | advertising_channels، advertising_campaigns | اختیاری |
| `knowledge` | دانش و محتوا | notes، ideas، ai_tools | اختیاری؛ در نسخه اول یک ماژول با سه سرویس داخلی مستقل؛ تفکیک آینده باز است |
| `calendar` | تقویم | هیچ جدول دامنه‌ای؛ تجمیع رویدادهای ماژول‌های فعال | سطح Core ضروری پیشنهادی، با قابلیت کاهش محتوا |
| `dashboard` | داشبورد | هیچ جدول دامنه‌ای؛ read model و actionهای سریع | سطح Core ضروری پیشنهادی، با قابلیت کاهش محتوا |
| `reports` | گزارش‌ها | هیچ جدول اصلی؛ read modelهای محاسباتی | اختیاری |

## خدمات cross-cutting هسته

| خدمت | مسئولیت | نکته مرزی |
|---|---|---|
| Settings | تنظیمات دستگاه و workspace | app_settings فعلی باید به ترجیحات device و تنظیمات workspace تفکیک مفهومی شود. |
| Categories | دسته‌های مشترک | مالکیت دسته‌ها باید بر اساس kind و قرارداد مصرف‌کننده تعیین شود؛ دسته خاموش‌شده نباید داده تاریخی را بشکند. |
| Backup/Restore | snapshot، export/import و validation | workflowهای چندماژولی؛ نباید CRUD خام ردیف‌ها را به Sync تبدیل کند. |
| Trash | soft-delete، restore و purge | حذف رابطه‌ای باید از commandهای مالک داده استفاده کند. |
| Activity/Audit | ثبت فعالیت | activity_log فعلی محلی است؛ audit معتبر Sync در آینده باید سمت سرور تولید شود. |
| Notifications | برنامه‌ریزی و ارسال اعلان | محتوا ممکن است مشترک باشد؛ مجوز و زمان ارسال device-local است. |
| Sync | Outbox، transport، cursor، retry و conflict envelope | command و قواعد دامنه در مالک ماژول می‌ماند. |

## روابط بین ماژول‌ها

| مصرف‌کننده | نیاز به | روش مجاز پیشنهادی |
|---|---|---|
| Finance | CRM، Work، Advertising | ارجاع شناسه‌ای و query قرارداد؛ بدون نوشتن در جدول ماژول دیگر |
| CRM | Advertising، Work، Finance | شناسه‌های ارجاعی و read model عمومی |
| Work | CRM، Knowledge، Reminders | API عمومی برای مشتری/ایده و فرمان زمان‌بندی یادآوری |
| Knowledge | CRM، Work | ارجاع اختیاری به مشتری/پروژه؛ قرارداد resolve reference |
| Reminders | Work، CRM، Finance، Growth | reminder target contract؛ بدون import implementation سرویس‌ها |
| Calendar | همه ماژول‌های فعال | read-only event providerهای ثبت‌شده در registry |
| Reports | Finance، CRM، Work، Growth، Advertising | read-only reporting providers |
| Dashboard/Attention | ماژول‌های فعال | read model و attention provider؛ بدون مالکیت mutation |

## تصمیم‌هایی که هنوز باز هستند

1. آیا مالی و CRM در نسخه اول محصول ضروری‌اند یا اختیاری؟ از نظر معماری هر دو باید بتوانند اختیاری باشند، اما تصمیم محصولی نیازمند تأیید است.
2. آیا یادآوری و تقویم هر دو ضروری‌اند؟ پیشنهاد اولیه: هسته اعلان و تقویم پایه ضروری بماند؛ providerهای حوزه‌ای تنها وقتی آن حوزه فعال است ثبت شوند.
3. آیا Notes، Ideas و AI Tools یک ماژول Knowledge باشند یا سه ماژول مستقل؟ پیشنهاد نسخه اول: یک ماژول با سه سرویس داخلی مستقل؛ قابلیت تفکیک در آینده حفظ شود.
4. آیا Reports بدون Finance قابل فعال بودن است؟ پیشنهاد: هر گزارش فقط در صورت فعال بودن provider مربوط نمایش داده شود.
5. دسته‌های مشترک باید global باشند یا هر ماژول مالک دسته‌های خودش باشد؟ پیشنهاد: یک زیرساخت مشترک با namespace نوع دسته و API کنترل‌شده.

## پیشنهاد سطح‌های ضروری و اختیاری

این دسته‌بندی پیشنهاد معماری است و هنوز تصویب نهایی محصولی نشده است:
- Essential runtime: Core و Reminder capability.
- Essential surfaces: Dashboard و Calendar همیشه در UI باشند؛ محتوای آن‌ها با providerهای فعال کاهش یابد.
- Optional domains: Finance، CRM، Work، Growth، Advertising، Knowledge و Reports.
- خاموش‌کردن domain اختیاری نباید surfaceهای Core یا داده‌های تاریخی را حذف کند.

## سیاست غیرفعال‌سازی

- غیرفعال‌سازی، حذف داده یا migration معکوس انجام نمی‌دهد.
- route و منوی ماژول غیرفعال پنهان یا با صفحه «ماژول فعال نیست» جایگزین می‌شوند.
- commandهای جدید آن ماژول اجرا نمی‌شوند.
- background watcherها و providerهای تقویم/گزارش/اعلان آن ماژول unregister می‌شوند.
- داده موجود حفظ می‌شود و پس از فعال‌سازی مجدد در دسترس خواهد بود.
- اگر ماژول دیگری به آن وابسته است، registry باید غیرفعال‌سازی را رد کند یا حالت degraded مستندشده داشته باشد.
- عملیات Backup/Restore باید داده ماژول غیرفعال را حفظ کند.

این سیاست تا زمانی که migration ownership، dependency validation و tests پیاده نشده‌اند، فقط تصمیم طراحی است.
