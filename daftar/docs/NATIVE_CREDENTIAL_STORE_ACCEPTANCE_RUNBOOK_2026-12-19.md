# Native Credential Store Acceptance Runbook

تاریخ: 2026-12-30  
وضعیت: برنامه آزمون؛ پذیرش واقعی هنوز انجام نشده است.

## دامنه

پلتفرم‌های هدف: Android، Windows و Linux. در Web/PWA، refresh token فقط در cookie امن HttpOnly نگهداری می‌شود.

| پلتفرم | مخزن امن مورد انتظار |
|---|---|
| Android | Android Keystore / encrypted SharedPreferences |
| Windows | Windows Credential Manager |
| Linux | Secret Service روی D-Bus |

## مرزهای ایمنی

- فقط از API آزمایشی مجزا و حساب‌های ساختگی استفاده شود.
- هیچ توکن، رمز، کد بازیابی، keystore یا secret در چت، لاگ، screenshot یا artifact ثبت نشود.
- شکست مخزن امن باید fail-closed باشد؛ ذخیره در فایل، localStorage یا preferences جایگزین مجاز نیست.
- Production Workspace Sync خاموش بماند.
- هیچ migration، استقرار Production یا انتشار عمومی از این runbook مجاز نمی‌شود.

## سناریوهای هر سیستم‌عامل

1. ثبت‌نام/ورود و ذخیره refresh token در مخزن امن سیستم‌عامل.
2. بستن کامل برنامه و اجرای مجدد؛ restore نشست فقط از مخزن امن.
3. Refresh rotation؛ ذخیره توکن جدید پیش از پذیرش نشست.
4. رد توکن قدیمی و رفتار 401/revocation.
5. Logout؛ حذف credential محلی حتی در صورت قطع API.
6. غیرفعال‌بودن/در دسترس نبودن مخزن امن؛ عدم ایجاد نشست و نمایش خطای غیرحساس.
7. بررسی اینکه هیچ token خامی در localStorage، IndexedDB، فایل یا لاگ وجود ندارد.

## شواهد لازم

برای هر سیستم‌عامل، نسخه برنامه، commit SHA، مدل دستگاه/نسخه OS، شناسه اجرای CI، نتیجه هر سناریو و وضعیت امضای بسته ثبت شود. از ثبت هرگونه secret یا داده واقعی کاربر خودداری شود.

تا تکمیل آزمون‌های واقعی Android، Windows و Linux، این مسیرها صرفاً از نظر سورس و تست‌های خودکار ارزیابی‌شده‌اند؛ پذیرش عملیاتی اعلام نشود.
