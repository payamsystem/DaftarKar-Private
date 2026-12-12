# پلتفرم‌ها و انتشار

هدف محصول شش خروجی است: Web/PWA، Windows، Linux، Android، macOS و iOS. وجود کد مشترک یا تنظیمات build به‌تنهایی به معنی آماده بودن انتشار هر پلتفرم نیست.

## وضعیت اعلام‌شده در اسناد پروژه

| پلتفرم | وضعیت ثبت‌شده | مانع/گام مهم |
|---|---|---|
| Web/PWA | ZIP استقرار cPanel در workflow تعریف شده؛ تأیید بسته جدید نیازمند اجرای CI است | بررسی ZIP، مسیرها، fallback و استقرار منطبق با SHA |
| Windows | نسخه 1.0.0 منتشر شده و نصب/E2E گزارش شده | آزمون ارتقا و انتخاب قالب مناسب فروشگاه |
| Linux | AppImage و DEB ساخته و smoke-test شده‌اند؛ مالک نصب و ماندگاری داده را گزارش کرده | بررسی ارتقا، توزیع‌های هدف و انتشار |
| Android | نسخه پیکربندی‌شده 1.1.2 | امضای production و بسته فروشگاهی |
| macOS | DMG آزمایشی | امضای Developer ID و notarization یا مسیر Mac App Store |
| iOS | Simulator؛ IPA واقعی در وضعیت ثبت‌شده وجود ندارد | signing، provisioning، IPA و آزمون دستگاه واقعی |

**توجه:** این جدول خلاصه‌ای از مستندات فعلی است و ممکن است با پیشرفت پروژه تغییر کند. برای وضعیت دقیق و تازه، [PROJECT_STATUS.md](../PROJECT_STATUS.md) و [ROADMAP.md](../ROADMAP.md) مرجع هستند.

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
