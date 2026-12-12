# راهنمای توسعه iOS — DaftarKar

> وضعیت فعلی CI: ساخت و اجرای iOS Simulator. خروجی Simulator با IPA دستگاه واقعی متفاوت است.

## پشتهٔ فنی
React، TypeScript، Vite، Dexie/IndexedDB و Tauri 2؛ منطق مشترک در services/domain و کد native در Tauri و adapterهای platform نگهداری می‌شود.

## پیش‌نیازهای توسعه
- macOS و Xcode (نسخهٔ سازگار با SDK پروژه)
- Node.js 22 و npm
- Rust stable و targetهای iOS
- iOS Simulator برای آزمون CI
- برای دستگاه واقعی: Apple ID، Xcode Personal Team یا Apple Developer Team، signing certificate و provisioning profile متناسب با روش توزیع

## ساخت Simulator
از پوشهٔ daftar/:

~~~bash
npm ci
npm run tauri -- ios init --ci
npm run tauri -- ios build --target aarch64-sim --ci
~~~

CI همین مسیر را روی runner مک اجرا می‌کند، برنامه را در Simulator نصب و launch می‌کند و Artifact با نام daftar-ios-simulator ذخیره می‌کند. این فایل ZIP یک برنامهٔ Simulator است، نه IPA.

## تست روی دستگاه شخصی
1. در Xcode با Apple ID وارد شو.
2. پروژهٔ تولیدشده در src-tauri/gen/apple/ را باز کن.
3. در Signing & Capabilities، Automatically manage signing را روشن و Personal Team را انتخاب کن.
4. دستگاه واقعی را مقصد قرار بده و از Xcode Run کن.
5. اگر Bundle Identifier قبلاً در Team ثبت شده باشد، Xcode خطای شناسهٔ تکراری می‌دهد؛ فقط پس از بررسی همهٔ پیکربندی‌های iOS شناسه را تغییر بده.

برای export یک بستهٔ debugging پس از آماده‌شدن signing:

~~~bash
npm run tauri -- ios build --export-method debugging
~~~

این فرمان به‌تنهایی signing یا provisioning ایجاد نمی‌کند. اگر Xcode نتواند archive را امضا و export کند، IPA نصب‌پذیر تولید نخواهد شد.

## تست شخصی در برابر انتشار عمومی
برای نصب مستقیم روی دستگاه شخصی، Apple می‌گوید عضویت پولی لازم نیست: Xcode با Apple ID رایگان یک Personal Team می‌سازد و signing/provisioning توسعه را مدیریت می‌کند. این روش محدودیت دارد: حداکثر ۱۰ App ID، ۳ دستگاه، ۳ برنامه روی هر دستگاه و انقضای ۷ روزهٔ App ID/device/provisioning؛ پس از انقضا باید build و نصب را تکرار کرد. [Apple Developer account overview](https://developer.apple.com/help/account/basics/about-your-developer-account/).

برای App Store یا TestFlight و توزیع به دیگران، عضویت Apple Developer Program و گواهی/پروفایل توزیع لازم است. Tauri نیز تصریح می‌کند که اجرای برنامه روی دستگاه واقعی به iOS code signing نیاز دارد؛ Simulator به signing دستگاه نیاز ندارد. [Tauri iOS code signing](https://v2.tauri.app/distribute/sign/ios/).

## پیکربندی مرجع
- نسخه وب و دسکتاپ: package.json و src-tauri/tauri.conf.json
- iOS: src-tauri/tauri.ios.conf.json
- Workflow: .github/workflows/daftar.yml

## معیار پذیرش
- CI Simulator build، install و launch موفق باشد.
- تست دستگاه واقعی فقط با signing معتبر و روی دستگاه متصل انجام شود.
- Bundle ID، نسخه، build number و source SHA ثبت شوند.
- خروجی Simulator، IPA آزمایشی و بستهٔ عمومی سه وضعیت جدا هستند.
