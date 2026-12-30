# مسیر عملیاتی انتشار DaftarKar

تاریخ تصمیم: 2026-12-30  
مخزن مرجع: `payamsystem/DaftarKar-Private`  
وب‌سایت رسمی: https://psqh.ir/

## پلتفرم‌های مورد پشتیبانی و اولویت

1. **Web / PWA** — اولویت اول و مسیر اصلی محصول.
2. **Android** — اولویت دوم.
3. **Windows** — اولویت سوم.
4. **Linux** — اولویت چهارم.

macOS و iOS از دامنه محصول، ساخت، تست، انتشار و پشتیبانی حذف شده‌اند. هیچ کار جدیدی برای آن‌ها برنامه‌ریزی نشود.

## مسیر انتشار

- Web/PWA: بسته مستقل قابل استقرار روی cPanel؛ حفظ offline-first و مسیرهای SPA.
- Android: APK/AAB با امضای production مورد انتظار؛ فروشگاه‌ها تا اطلاع ثانوی متوقف‌اند.
- Windows: نصب‌کننده NSIS؛ تا زمان پیاده‌سازی و پذیرش Authenticode، unsigned اعلام شود.
- Linux: AppImage و DEB؛ پذیرش نصب و ارتقا روی توزیع‌های هدف لازم است.
- Workflow ساخت پلتفرم دسکتاپ فقط Web، Windows و Linux را می‌پذیرد و دستی اجرا می‌شود.
- Android از workflow مستقل خود استفاده می‌کند.
- انتشار عمومی خودکار ممنوع است. Draft release فقط با انتخاب صریح و بازبینی مالک ساخته می‌شود.
- نسخه تاریخی `all-platforms/v1.1.2` immutable است و نباید بازنویسی یا حذف شود.

## کنترل‌های امنیتی و عملیاتی

- Production Workspace Sync غیرفعال باقی می‌ماند؛ این تصمیم دامنه پلتفرم‌ها مجوز فعال‌سازی Sync یا اجرای migration نیست.
- هیچ migration، استقرار Production، تغییر runtime config یا انتشار فروشگاهی از طریق این PR انجام نمی‌شود.
- Refresh token در وب فقط در cookie امن HttpOnly و در اپ‌های native فقط در مخزن امن سیستم‌عامل مربوط به Windows، Linux و Android ذخیره می‌شود.
- شکست مخزن امن native باید fail-closed باشد؛ fallback به localStorage، فایل یا تنظیمات معمولی ممنوع است.
- همه خروجی‌ها باید SHA-256 و metadata شامل commit منبع داشته باشند.

## معیار پذیرش

- [ ] Web/PWA: build، deep-link، offline و persistence.
- [ ] Android: build امضاشده، نصب واقعی، ورود/refresh/logout و رفتار مخزن امن.
- [ ] Windows: build، نصب/ارتقا و Windows Credential Manager.
- [ ] Linux: build، نصب/ارتقا و Secret Service.
- [ ] تست‌های مشترک و API برای چهار پلتفرم هدف سبز باشند.
- [ ] هیچ build، انتشار، ارسال فروشگاهی یا پذیرش Apple در CI و مستندات فعال باقی نماند.
- [ ] Production Sync همچنان خاموش بماند.

## English summary

DaftarKar supports exactly four platforms, in priority order: Web/PWA, Android, Windows, and Linux. macOS and iOS are out of scope and must not appear in active build, test, release, or support workflows. Production Workspace Sync remains disabled. The historical v1.1.2 release is immutable.
