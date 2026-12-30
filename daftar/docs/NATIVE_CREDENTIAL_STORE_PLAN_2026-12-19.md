# Native Credential Store Plan

آخرین تصمیم دامنه: 2026-12-30

## پلتفرم‌های پشتیبانی‌شده

ترتیب اولویت کل محصول: Web/PWA، Android، Windows، Linux.

| پلتفرم | روش ذخیره Refresh Token | وضعیت |
|---|---|---|
| Web/PWA | Secure + HttpOnly cookie؛ Access token در حافظه | مسیر وب موجود؛ پذیرش واقعی محیط Production مستقل است |
| Android | Android Keystore / encrypted SharedPreferences | backend در سورس؛ پذیرش روی دستگاه واقعی لازم است |
| Windows | Windows Credential Manager | backend در سورس؛ پذیرش واقعی لازم است |
| Linux | Secret Service روی D-Bus | backend در سورس؛ پذیرش واقعی لازم است |

## الزامات پیاده‌سازی

- شناسه سرویس و حساب ثابت و محدود باشد؛ API عمومی CRUD برای credential ارائه نشود.
- هیچ fallback به localStorage، IndexedDB، فایل یا preferences برای native refresh token مجاز نیست.
- ورود native فقط پس از ذخیره موفق refresh token نشست را فعال کند.
- Refresh rotation فقط پس از ذخیره موفق credential جدید پذیرفته شود.
- Logout در هر حال credential محلی را حذف کند، حتی اگر درخواست شبکه شکست بخورد.
- خطاهای OS به پیام ثابت و غیرحساس تبدیل شوند؛ مسیر فایل، جزئیات D-Bus و مقادیر secret در log قرار نگیرند.
- تست‌های خودکار باید ذخیره/restore/rotation/logout، failure و رقابت Refresh را پوشش دهند.

## پذیرش عملیاتی

پذیرش نهایی نیازمند اجرای سناریوهای login، persist، restart/restore، refresh rotation، revoke/401، logout و unavailable-store روی دستگاه‌های واقعی Android، Windows و Linux است. تست Mock یا compile به‌تنهایی کافی نیست.

Production Workspace Sync خاموش می‌ماند تا گیت‌های امنیتی و پذیرش مستقل تکمیل و مجوز صریح مالک دریافت شود.
