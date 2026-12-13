# شروع کار

## کاربران

راهنمای کاربری هر پلتفرم در اسناد اختصاصی آن قرار دارد:

- [وب](../platforms/WEB_USER_GUIDE.md)
- [ویندوز](../platforms/WINDOWS_USER_GUIDE.md)
- [لینوکس](../platforms/LINUX_USER_GUIDE.md)
- [اندروید](../platforms/ANDROID_USER_GUIDE.md)
- [macOS](../platforms/MACOS_USER_GUIDE.md)
- [iOS](../platforms/IOS_USER_GUIDE.md)

## توسعه‌دهندگان

کد برنامه در پوشه `daftar/` قرار دارد. فناوری‌های اصلی:

- React و TypeScript برای رابط کاربری
- Vite برای توسعه و بسته‌بندی Web
- Dexie و IndexedDB برای داده محلی
- Tauri 2 و Rust برای پوسته‌های Native

شروع توسعه از ریشه مخزن:

```bash
cd daftar
npm ci
npm run typecheck
npm run lint
npm test
npm run build
```

این فرمان‌ها راهنمای عمومی توسعه‌اند؛ اجرای آن‌ها در این تغییر انجام نشده است. برای پیش‌نیازهای ساخت Native، راهنمای توسعه همان پلتفرم را بخوانید.

## قواعد مهم

- رابط محصول فارسی و RTL است.
- برنامه باید در حالت آفلاین قابل استفاده باشد.
- تا تکمیل Sync واقعی، انتقال داده بین نصب‌ها با Backup/Restore انجام می‌شود.
- فایل Backup ممکن است شامل اطلاعات محرمانه کسب‌وکار باشد؛ آن را مانند داده حساس نگهداری کنید.
- فقط شاخه `main` شاخه دائمی توسعه است؛ تغییرات موضوعی در شاخه‌های کوتاه‌عمر انجام می‌شوند.

برای وضعیت واقعی و آخرین گام‌ها، [وضعیت پروژه](../PROJECT_STATUS.md) و [نقشه راه](../ROADMAP.md) را ببینید.
