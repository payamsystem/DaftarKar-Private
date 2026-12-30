# سیاست جاری پلتفرم و انتشار DaftarKar

تاریخ تصمیم: 2026-12-30

## دامنه و اولویت

1. Web/PWA
2. Android
3. Windows
4. Linux

macOS و iOS خارج از دامنه محصول‌اند. تنظیمات، کد، تست، CI، مستندات راهنما، انتشار و پشتیبانی اختصاصی آن‌ها نباید در مسیر فعال پروژه باقی بماند.

## قواعد انتشار

- Web/PWA: بسته cPanel با SPA fallback، offline support و checksum.
- Android: APK/AAB با امضای production؛ ارسال فروشگاهی تا تصمیم بعدی متوقف است.
- Windows: NSIS؛ تا پذیرش Authenticode unsigned محسوب شود.
- Linux: AppImage و DEB.
- ساخت Web/Windows/Linux فقط با workflow دستی انتخاب پلتفرم انجام می‌شود.
- Android workflow مستقل دارد.
- هیچ انتشار عمومی خودکار مجاز نیست؛ Draft و انتشار عمومی دو مرحله جدا هستند.
- نسخه تاریخی `all-platforms/v1.1.2` immutable است و نباید تغییر کند.

## پذیرش

- تست‌های مشترک Web/PWA، Android، Windows و Linux باید سبز باشند.
- مخزن امن توکن‌ها برای Android Keystore، Windows Credential Manager و Linux Secret Service پذیرفته شود.
- Refresh token در وب فقط در HttpOnly Secure cookie بماند.
- Production Workspace Sync خاموش بماند؛ این سیاست مجوز تغییر محیط Production یا اجرای migration نیست.

## English

Supported platforms, in priority order: Web/PWA, Android, Windows, Linux. Apple platforms are out of scope and must not remain in active build, test, release, documentation, or support paths. Production Workspace Sync remains disabled.
