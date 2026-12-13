# راهنمای کاربری iOS — DaftarKar

 > وضعیت زنده در 2026-12-13: پس از پاک‌سازی مخزن، Artifact فعلی Simulator یا IPA وجود ندارد و Workflow ساخت iOS هنوز بازسازی نشده است. خروجی Simulator در صورت تولید روی iPhone واقعی نصب نمی‌شود. برای تست شخصی روی گوشی، برنامه باید با Xcode امضا شود.

## تست روی iPhone شخصی بدون عضویت پولی Apple Developer

طبق راهنمای رسمی Apple، برای نصب و آزمایش روی دستگاه شخصی، عضویت پولی Developer لازم نیست؛ Apple ID رایگان را در Xcode وارد کن تا **Personal Team** ساخته شود. این روش برای استفاده و آزمایش شخصی است، نه App Store یا TestFlight. محدودیت‌های Personal Team شامل حداکثر ۱۰ شناسهٔ App، ۳ دستگاه و ۳ برنامه روی هر دستگاه است؛ شناسه‌ها و دستگاه‌های ثبت‌شده و provisioning نصب‌ها پس از ۷ روز منقضی می‌شوند و باید برنامه را دوباره build و نصب کنی. [راهنمای رسمی Apple](https://developer.apple.com/help/account/basics/about-your-developer-account/).

### پیش‌نیازها
- یک Mac با نسخهٔ سازگار macOS
- Xcode نصب‌شده و بازشده، همراه iOS SDK
- Apple ID که در Xcode به Accounts اضافه شده باشد
- کابل USB یا اتصال بی‌سیم برای اتصال iPhone به Mac
- فعال بودن Developer Mode روی iPhone در صورت درخواست iOS

### مراحل
1. در Xcode از **Settings → Accounts** با Apple ID وارد شو.
2. مخزن را روی Mac دریافت کن و در پوشهٔ daftar دستور npm ci را اجرا کن.
3. پروژهٔ iOS را بساز: npm run tauri -- ios init.
4. پروژهٔ Xcode تولیدشده در src-tauri/gen/apple/ را باز کن.
5. Target برنامه را انتخاب کن؛ در **Signing & Capabilities** گزینهٔ **Automatically manage signing** را روشن کن.
6. در قسمت **Team**، گزینهٔ **Personal Team** مربوط به Apple ID خودت را انتخاب کن.
7. اگر Xcode خطای Bundle Identifier داد، شناسهٔ برنامه باید در حساب تو یکتا باشد؛ قبل از تغییر آن، تنظیمات و شناسهٔ موجود پروژه را بررسی کن.
8. iPhone را به‌عنوان مقصد اجرا انتخاب و از Xcode روی دستگاه Run کن. این روش برای تست مستقیم مناسب‌تر از دریافت IPA بدون امضا است.

### ساخت IPA برای تست شخصی
پس از تنظیم signing در Xcode، می‌توانی از Tauri برای export با روش debugging استفاده کنی:

~~~bash
npm run tauri -- ios build --export-method debugging
~~~

خروجی فقط در صورت موفقیت امضای Xcode و provisioning برای دستگاه قابل نصب است. مسیر دقیق فایل تولیدشده را از خروجی build و Organizer در Xcode بررسی کن؛ نام یا مسیر IPA را حدس نزن.

## وضعیت Artifact شبیه‌ساز CI
در حال حاضر Artifact با نام daftar-ios-simulator در مخزن موجود نیست. اگر در آینده تولید شد، صرفاً برای iOS Simulator خواهد بود و نباید به‌عنوان IPA آیفون نصب شود.

## داده‌ها
- داده‌های نصب‌های مختلف خودکار همگام نمی‌شوند.
- برای جابه‌جایی داده از Backup/Restore استفاده کن.
- فایل پشتیبان حاوی اطلاعات حساس کسب‌وکار است؛ آن را محرمانه نگه دار.

## محدودیت‌ها
- نصب روی دستگاه واقعی نیازمند امضا و provisioning است.
- Apple ID رایگان با Personal Team برای نصب مستقیم روی دستگاه‌های شخصی مناسب است؛ محدودیت ۷ روزه و سقف ۳ دستگاه/۳ برنامه را دارد. عضویت پولی برای توزیع و قابلیت‌هایی مانند TestFlight لازم است.
- App Store و TestFlight در محدودهٔ این مسیر آزمایشی نیستند.
