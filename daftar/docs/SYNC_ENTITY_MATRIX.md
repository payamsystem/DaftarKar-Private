# ماتریس موجودیت‌ها برای همگام‌سازی DaftarKar

- وضعیت: پیش‌نویس ممیزی؛ طبقه‌بندی اولیه بر اساس سورس شاخه development
- تاریخ: 2026-12-07
- این سند قرارداد نهایی API یا schema سرور نیست.

## راهنمای دسته‌بندی

- **Workspace Sync**: داده مشترک فضای کاری و قابل دسترسی از دستگاه‌های مجاز.
- **Device Local**: داده مختص همان دستگاه و خارج از Sync.
- **Split / Review**: جدول فعلی ترکیبی است یا سیاست نهایی آن به بررسی دامنه نیاز دارد.
- **Derived / Child**: داده وابسته یا مشتق‌شده که باید با قواعد والد و ترتیب مشخص همگام شود.

## ماتریس اولیه

| جدول فعلی | طبقه‌بندی اولیه | سیاست / نکته مهم |
|---|---|---|
| `categories` | Workspace Sync | دسته‌بندی‌های کسب‌وکار مشترک؛ حذف فیزیکی فعلی باید به tombstone یا غیرفعال‌سازی نسخه‌دار تبدیل شود. |
| `accounts` | Workspace Sync | حساب‌های مالی و موجودی افتتاحیه مشترک؛ حذف حساب دارای سابقه ممنوع/محدود بماند. |
| `transactions` | Workspace Sync — حساس مالی | ثبت و اصلاح باید revision-aware و server-validated باشد؛ حذف بی‌صدای تراکنش ممنوع. |
| `obligations` | Workspace Sync — حساس مالی | مانده از پرداخت‌های معتبر محاسبه شود؛ وضعیت پرداخت با تراکنش‌ها سازگار بماند. |
| `installment_plans` | Workspace Sync — حساس مالی | تغییر ساختاری طرح پس از پرداخت محدود است؛ عملیات تغییر ساختاری باید اتمیک باشد. |
| `installments` | Derived / Child + Workspace Sync | به طرح وابسته است ولی شناسه آن در تراکنش‌ها استفاده می‌شود و تاریخ سررسید قابل ویرایش است؛ بنابراین باید به‌عنوان رکورد پایدار Sync شود، نه صرفاً بازتولید بی‌قیدوشرط. |
| `customers` | Workspace Sync | روابط CRM و سوابق وابسته باید با tombstone و restore هماهنگ شوند. |
| `leads` | Workspace Sync | تبدیل Lead به Customer یک عملیات چندرکوردی و اتمیک است. |
| `interactions` | Workspace Sync | سابقه ارتباطی؛ حذف نرم و ارتباط با مشتری/سرنخ حفظ شود. |
| `follow_ups` | Workspace Sync | وضعیت، تعویق و تکمیل باید revision-aware باشد. |
| `projects` | Workspace Sync | پیوست‌ها فعلاً به شکل metadata/link در رکورد هستند؛ فایل واقعی هنوز قرارداد ذخیره‌سازی جدا می‌خواهد. |
| `tasks` | Workspace Sync | ترتیب و وضعیت باید در تعارض هم‌زمان بررسی شود؛ ترتیب محلی/کانبان ممکن است نیازمند سیاست جدا باشد. |
| `reminders` | Split / Review | محتوای یادآوری و وضعیت انجام آن می‌تواند workspace-shared باشد؛ زمان‌بندی اعلان سیستم و زمان آخرین اعلان باید device-local بماند. |
| `growth_activities` | Workspace Sync | فعالیت و برنامه آن مشترک است؛ حذف نرم و تغییر nextDueDate باید اتمیک باشد. |
| `growth_occurrences` | Derived / Child + Workspace Sync | تاریخچه انجام/رد/از دست‌رفتن رخداد، داده واقعی است و باید Sync شود؛ undo فعلی hard-delete دارد و باید tombstone/undo operation تولید کند. |
| `growth_goals` | Workspace Sync | هدف و پیشرفت آن مشترک است؛ سیاست به‌روزرسانی هم‌زمان currentValue بررسی شود. |
| `advertising_channels` | Workspace Sync | کانال‌های مشترک؛ حذف فیزیکی فعلی باید به tombstone یا غیرفعال‌سازی تبدیل شود. |
| `advertising_campaigns` | Workspace Sync | کمپین و هزینه‌های مرتبط با تراکنش‌ها باید سازگار بمانند. |
| `ideas` | Workspace Sync | تبدیل ایده به پروژه یا تسک عملیات چندرکوردی است. |
| `ai_tools` | Workspace Sync (پیشنهادی) | فهرست شخصی ابزارها احتمالاً بخشی از workspace است؛ در ممیزی محصول نهایی تأیید شود. |
| `notes` | Workspace Sync | یادداشت‌ها و ارتباط با مشتری/پروژه/ایده مشترک باشند؛ فایل پیوست واقعی نیازمند بررسی جداگانه است. |
| `activity_log` | Workspace Sync (پیشنهادی) | تاریخچه رویدادهای کسب‌وکار برای همه دستگاه‌ها مفید است؛ actor_user_id و device_id باید اضافه شود. متن پیام نباید تنها منبع حقیقت باشد. |
| `app_settings` | Split | رکورد فعلی ترکیبی است؛ نباید یک‌جا Sync شود. به workspace_settings و device_preferences تفکیک مفهومی/فیزیکی شود. |
| `notification_state` | Device Local | وضعیت خواندن/نمایش اعلان‌ها و وضعیت‌های محلی اعلان نباید بین دستگاه‌ها کپی شود. |
| `backup_history` | Device Local | تاریخچه فایل‌های پشتیبان و عملیات محلی؛ در Sync قرار نگیرد. |
| `snapshots` | Device Local | snapshotهای بازیابی محلی؛ در Sync قرار نگیرد. |

## تفکیک پیشنهادی AppSettings

| فیلد فعلی | طبقه‌بندی پیشنهادی | توضیح |
|---|---|---|
| currencyLabel | Workspace | واحد/عنوان پول مورد استفاده فضای کاری |
| reminders | Workspace | پیش‌فرض‌های محاسبه سررسید و یادآوری مشترک |
| advertisingCategoryId | Workspace | قاعده کسب‌وکار برای دسته هزینه تبلیغات |
| theme | Device | ترجیح ظاهری هر دستگاه |
| digitStyle | Device | ترجیح نمایش ارقام هر دستگاه |
| dateFormat | Device | ترجیح نمایش تاریخ هر دستگاه |
| density | Device | تراکم رابط هر دستگاه |
| fontScale | Device | اندازه قلم هر دستگاه |
| systemNotifications | Device | اجازه و ترجیح اعلان سیستم برای هر دستگاه |
| onboardingDismissed | Device | وضعیت راهنمای اولیه همان دستگاه |
| defaultAccountId | Device یا User Preference | ممکن است حساب پیش‌فرض موبایل با دسکتاپ فرق کند؛ نیازمند تصمیم محصولی |
| defaultIncomeCategoryId | Device یا User Preference | ترجیح ورود اطلاعات؛ بررسی شود که در تمام دستگاه‌ها مشترک باشد یا نه |
| defaultExpenseCategoryId | Device یا User Preference | ترجیح ورود اطلاعات؛ بررسی شود که در تمام دستگاه‌ها مشترک باشد یا نه |

## مواردی که در کد فعلی مانع Sync خام هستند

1. **حذف فیزیکی:** `categories`, `advertising_channels`, `growth_occurrences` و چند مسیر purge/undo رکورد را واقعاً حذف می‌کنند. change feed بدون tombstone این حذف‌ها را نمی‌بیند.
2. **تغییر چندجدولی:** تبدیل Lead به Customer، پرداخت‌ها، ایجاد/ویرایش طرح اقساط و حذف دائمی والدها چند رکورد را تغییر می‌دهند. باید به command اتمیک تبدیل شوند.
3. **بازسازی اقساط:** شناسه‌های قسط هنگام تغییر ساختار طرح دوباره ساخته می‌شوند. باید اثر این کار بر تراکنش‌ها، cursor و سایر دستگاه‌ها در یک command واحد تعریف شود.
4. **پیش‌فرض‌های دستگاه:** `ensureDefaults` برای هر دیتابیس محلی UUIDهای مستقل برای دسته‌ها، کانال‌ها و حساب‌های اولیه تولید می‌کند. در onboarding فضای کاری، seed باید فقط یک بار در workspace ساخته و سپس به دستگاه‌های دیگر توزیع شود.
5. **پشتیبان:** `DATA_TABLES` فعلی `notification_state` را در backup می‌گنجاند، در حالی که این داده device-local است. سیاست backup و Sync دو مفهوم جدا هستند؛ این مورد باید در طراحی نسخه بعدی backup بررسی شود.
6. **نسخه‌گذاری:** جدول‌های فعلی فیلد revision یا server sequence ندارند. افزودن این metadata باید با migration Dexie افزایشی و سازگار با backup انجام شود.

## پرسش‌های باز برای بستن ماتریس

- آیا AI tools و notes باید برای تمام اعضای workspace مشترک باشند یا قابلیت private-per-user لازم است؟
- آیا reminders به‌صورت مشترک Sync شوند اما زمان اعلان، مجوز و آخرین اعلان برای هر دستگاه جدا باشد؟ (پیشنهاد: بله.)
- آیا Activity Log برای همه اعضای workspace قابل مشاهده باشد؟ آیا باید actor و دستگاه ثبت شود؟
- آیا default account/category ترجیح هر دستگاه باشد یا ترجیح کاربر؟
- فایل‌های واقعی پیوست کجا نگهداری شوند و چه محدودیت حجمی برای cPanel داریم؟

## قاعده

هیچ جدول یا فیلدی صرفاً به این دلیل که در `DATA_TABLES` فعلی قرار دارد، خودکار وارد Sync نمی‌شود. دامنه، مالکیت، حساسیت، روابط و سیاست حذف آن باید مشخص باشد.
