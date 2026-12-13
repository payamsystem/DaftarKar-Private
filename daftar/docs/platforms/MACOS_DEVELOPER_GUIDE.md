# راهنمای توسعه و برنامه‌نویسی نسخه macOS

 > وضعیت زنده در 2026-12-13: Workflow مشترک فعلی macOS build انجام نمی‌دهد. تنظیمات macOS باقی است؛ artifact یا Release جدید وجود ندارد.

## معماری مشترک
Daftar از React، TypeScript، Vite، Dexie/IndexedDB و Tauri 2 استفاده می‌کند. منطق مشترک باید در services/domain بماند؛ کد اختصاصی سیستم‌عامل در src/platform و لایه native نگهداری شود.

## پیش‌نیازها و دستورات
برای build محلی، runner/محیط macOS سازگار با targetهای aarch64-apple-darwin و x86_64-apple-darwin لازم است؛ CI فعلی این build را اجرا نمی‌کند. پیش‌نیاز: macOS، Xcode Command Line Tools، Node.js 22، npm و Rust stable. تنظیم bundle در src-tauri/tauri.macos.conf.json است. انتشار نیازمند Developer ID signing، notarization و stapling و تست مجدد CI است.

## تنظیمات مرجع
- نسخه وب/دسکتاپ: daftar/package.json
- تنظیم پایه Tauri: daftar/src-tauri/tauri.conf.json
- تنظیمات پلتفرم: daftar/src-tauri/tauri.macos.conf.json
- Workflow اعتبارسنجی مشترک: .github/workflows/shared-validation.yml (بدون macOS packaging)

## قواعد برنامه‌نویسی
1. UI مستقیماً جدول‌های Dexie را تغییر ندهد؛ مسیر نوشتن از serviceها عبور کند.
2. تغییر schema باید migration، تست و مستندات داده داشته باشد.
3. منطق محاسباتی مستقل از UI در domain قرار گیرد.
4. از داده واقعی کاربران در تست استفاده نکنید.
5. هر Build را به SHA کامل pin کنید؛ Build موفق معادل انتشار نیست.
6. وضعیت امضا، notarization، نصب روی دستگاه واقعی و نتیجه CI جداگانه ثبت شود.

## معیار پذیرش
- typecheck، lint و تست‌های مرتبط موفق باشند.
- Artifact از source SHA مشخص تولید و محتوایش بررسی شود.
- نصب و اجرا و persistence روی سیستم هدف تست شود.
- checksum و لینک workflow ثبت شوند.
- محدودیت‌های انتشار صادقانه اعلام شوند.

## مراجع
- ../README.md
- ../ARCHITECTURE_SYNC.md
- ../PLATFORM_RELEASE_POLICY.md
- ../../../.github/workflows/shared-validation.yml
