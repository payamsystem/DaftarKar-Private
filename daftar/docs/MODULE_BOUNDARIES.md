# مرزبندی ماژول‌های DaftarKar

- تاریخ: 2026-12-20
- وضعیت: تصمیم‌های محصولی تصویب شده؛ اجرای runtime تا تکمیل KAN-16 متوقف است.

## مدل قطعی نسخه شخصی

| سطح | ماژول/قابلیت | وضعیت | قاعده |
|---|---|---|---|
| Core runtime | core | ضروری | boot، DB، platform adapters، device preferences و registry |
| Core capability | reminders | ضروری | قابلیت یادآوری همیشه فعال؛ زمان/مجوز اعلان device-local |
| Core surfaces | dashboard، calendar | ضروری | سطح‌های تجمیعی بدون مالکیت جدول؛ در نبود provider حالت خالی سالم |
| Domain | finance، crm، work، growth، advertising، knowledge، reports | اختیاری | disable بدون حذف داده، schema، تاریخچه یا Backup |
| Knowledge internals | notes، ideas، ai_tools | سرویس‌های داخلی | یک ماژول knowledge؛ در نسخه اول toggle مستقل ندارند |
| Shared taxonomy | categories | Core-owned | kindها در manifest مالک ماژول ثبت می‌شوند؛ نگاشت kind به moduleId |
| Cross-cutting | settings، backup، trash، notifications، activity، sync infrastructure | Core-owned | سرویس‌های مشترک؛ Sync شبکه‌ای در نسخه شخصی خاموش و opt-in آینده |

## قرارداد مالکیت داده

- هر جدول دقیقاً یک owner منطقی دارد؛ foreign key مالکیت را منتقل نمی‌کند.
- Dexie فعلاً یک دیتابیس و یک زنجیره migration مرکزی دارد.
- categories جدول مشترک Core است؛ هر kind فقط توسط ماژول مالک تعریف و ایجاد می‌شود.
- app_settings از نظر قرارداد به workspace settings و device preferences تفکیک می‌شود، اما schema فعلی تا mapping و migration آزموده‌شده تغییر نمی‌کند.
- notification_state device-local است و در Backup قابل‌انتقال وارد/اعمال نمی‌شود.
- هیچ disable یا enable ماژولی حق پاک‌کردن داده، اجرای migration معکوس یا بازنویسی Backup را ندارد.

## روابط و رفتار degraded

- Dashboard و Calendar فقط از providerهای ماژول‌های فعال read می‌کنند و مالک mutation نیستند.
- Reports فقط providerهای فعال را نمایش می‌دهد؛ گزارش ناقص باید دامنه پوشش خود را روشن کند.
- Reminder targetهای حوزه‌ای از قرارداد type-safe استفاده می‌کنند؛ نبود ماژول مالک باید به وضعیت غیرقابل‌اجرا/قابل‌بازیابی منجر شود، نه حذف Reminder.
- command چندماژولی در orchestration صریح Core تعریف می‌شود؛ event فقط بعد از commit منتشر می‌شود.
- خاموش‌کردن ماژول اختیاری، route/navigation/command/provider و jobهای آن را متوقف می‌کند؛ داده و جداولش حفظ می‌شوند.

## خارج از دامنه

- اجرای افزونه ناشناس در runtime، marketplace، microfrontend و دیتابیس مستقل برای هر ماژول.
- Sync خودکار یا انتقال داده بدون رضایت؛ فعال‌سازی Sync، حساب یا Workspace جزو پیش‌فرض نسخه شخصی نیست.
- ذخیره‌سازی ابری پیوست‌ها و telemetry حاوی داده شخصی.

## گیت اجرا

KAN-17 از نظر تصمیم محصولی با ADR-2026-12-20 تکمیل می‌شود. KAN-16 همچنان پیش‌نیاز فنی KAN-32 است؛ تا پایان ممیزی Read/Write و تثبیت تست‌های rollback، Module Registry runtime یا migration فیزیکی اجرا نمی‌شود.
