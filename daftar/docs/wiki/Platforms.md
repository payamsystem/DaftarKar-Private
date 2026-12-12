# پلتفرم‌ها و انتشار

هدف محصول شش خروجی است: Web/PWA، Windows، Linux، Android، macOS و iOS. وجود کد مشترک یا تنظیمات build به‌تنهایی به معنی آماده بودن انتشار هر پلتفرم نیست.

## وضعیت انتشار تأییدشده — 2026-12-12

| پلتفرم | وضعیت ثبت‌شده | مانع/گام مهم |
|---|---|---|
| Web/PWA | `web/v1.0.0` منتشر شده؛ ZIP استقرار cPanel در Run #289 اعتبارسنجی شده است. Release وب هنوز immutable نیست. | برای انتشار بعدی، ابتدا immutability را در GitHub فعال و وضعیت Release را دوباره بررسی کنید. |
| Windows | `windows/v1.0.0` منتشر و immutable؛ نصب، ارتقا و حفظ داده در Run #289 موفق | آزمون دستی مالک و بسته MSIX فروشگاهی باقی است. |
| Linux | `linux/v1.0.0` منتشر و immutable؛ AppImage/DEB و Debian smoke test در Run #280 موفق | ثبت دقیق توزیع/نوع بسته نصب‌شده توسط مالک و آزمون ارتقا/سازگاری توزیع‌ها باقی است. |
| Android | APK و emulator CI موفق؛ نسخه پیکربندی‌شده 1.1.2 | امضای production و بسته فروشگاهی |
| macOS | DMG آزمایشی ساخته می‌شود؛ بدون امضا و notarization | Developer ID signing و notarization یا مسیر Mac App Store |
| iOS | Simulator build/install/launch؛ IPA واقعی وجود ندارد | signing، provisioning، IPA و آزمون دستگاه واقعی |

**وضعیت مجوز:** PR شماره 25 برای تغییر هویت و مجوز پیشنهادی باز و Draft است؛ تا زمان ادغام، این تغییر در `main` اعمال نشده است.

## تفاوت چهار مرحله

1. **Build:** تولید فایل خروجی.
2. **CI / تست:** بررسی خودکار رفتار و ساخت.
3. **Release:** انتشار artifact با نسخه و checksum مشخص.
4. **نصب واقعی:** نصب و بررسی روی دستگاه یا سیستم‌عامل هدف.

موفقیت یکی، موفقیت سه مرحله دیگر را ثابت نمی‌کند.

## راهنماهای پلتفرم

- [Web](../platforms/WEB_USER_GUIDE.md) · [توسعه](../platforms/WEB_DEVELOPER_GUIDE.md)
- [Windows](../platforms/WINDOWS_USER_GUIDE.md) · [توسعه](../platforms/WINDOWS_DEVELOPER_GUIDE.md)
- [Linux](../platforms/LINUX_USER_GUIDE.md) · [توسعه](../platforms/LINUX_DEVELOPER_GUIDE.md)
- [Android](../platforms/ANDROID_USER_GUIDE.md) · [توسعه](../platforms/ANDROID_DEVELOPER_GUIDE.md)
- [macOS](../platforms/MACOS_USER_GUIDE.md) · [توسعه](../platforms/MACOS_DEVELOPER_GUIDE.md)
- [iOS](../platforms/IOS_USER_GUIDE.md) · [توسعه](../platforms/IOS_DEVELOPER_GUIDE.md)

برای وضعیت زنده و شناسه دقیق Runها، [PROJECT_STATUS.md](../PROJECT_STATUS.md) و [GitHub Releases](https://github.com/payamsystem/DaftarKar-Private/releases) را مرجع قرار دهید.
