# ممیزی دامنه پلتفرم‌های DaftarKar

تاریخ بازبینی: 2026-12-30  
مخزن مرجع: `payamsystem/DaftarKar-Private`

## اولویت پلتفرم‌ها

1. Web / PWA — اولویت اول
2. Android — اولویت دوم
3. Windows — اولویت سوم
4. Linux — اولویت چهارم

این چهار مورد تنها پلتفرم‌های هدف محصول هستند. هدف‌های Apple خارج از دامنه‌اند و نباید در پیکربندی، build، تست، CI، مستندات فعال یا انتشار باقی بمانند.

## وضعیت و الزامات

| پلتفرم | معماری و ذخیره‌سازی | پذیرش باقی‌مانده |
|---|---|---|
| Web / PWA | React/Vite، IndexedDB، Service Worker؛ Refresh cookie امن HttpOnly | build، deep-link، offline، persistence، cookie/CSRF و مرورگرهای هدف |
| Android | Tauri؛ Android Keystore/encrypted SharedPreferences؛ مجوز شبکه فقط برای درخواست حساب صریح | build امضاشده، نصب واقعی، ورود/refresh/logout و رفتار unavailable-store |
| Windows | Tauri/NSIS؛ Windows Credential Manager | build، نصب/ارتقا، ورود/refresh/logout و Credential Manager واقعی |
| Linux | Tauri؛ Secret Service روی D-Bus | build، نصب/ارتقا، ورود/refresh/logout و Secret Service واقعی |

## اصول امنیتی

- Access token فقط در حافظه بماند.
- Web refresh token فقط در Secure/HttpOnly cookie با CSRF و Origin validation نگهداری شود.
- Native refresh token فقط از طریق فرمان‌های محدود Tauri و مخزن امن OS ذخیره شود.
- در نبود مخزن امن، عملیات باید fail-closed باشد؛ fallback به localStorage، فایل یا تنظیمات معمولی ممنوع است.
- حساب کاربری مستقل از Workspace Sync است؛ فعال‌بودن ورود حساب به معنی فعال‌بودن Sync نیست.
- Production Workspace Sync خاموش باقی بماند.

## وضعیت پذیرش

کد و تست‌های خودکار جایگزین پذیرش واقعی روی دستگاه نیستند. Windows Credential Manager، Linux Secret Service و Android Keystore باید با build امضاشده/قابل نصب و حساب آزمایشی مستقل بررسی شوند. تا آن زمان PR مربوطه Draft می‌ماند.
