# راهنمای توسعه و برنامه‌نویسی نسخه لینوکس

 > وضعیت زنده در 2026-12-13: Workflow مشترک فعلی AppImage یا DEB نمی‌سازد. تنظیمات و دستورهای build محلی باقی‌اند؛ artifact یا Release جدید Linux وجود ندارد.

## معماری مشترک
Daftar از React، TypeScript، Vite، Dexie/IndexedDB و Tauri 2 استفاده می‌کند. منطق مشترک باید در services/domain بماند؛ کد اختصاصی سیستم‌عامل در src/platform و لایه native نگهداری شود.

## پیش‌نیازها و دستورات
Node.js 22+، npm، Rust stable و بسته‌های build-essential، libayatana-appindicator3-dev، libgtk-3-dev، librsvg2-dev، libssl-dev، libwebkit2gtk-4.1-dev لازم‌اند. در daftar: npm ci؛ cargo test --manifest-path src-tauri/Cargo.toml؛ npm run desktop:build. خروجی در target/release/bundle/appimage و deb است.

## تنظیمات مرجع
- نسخه وب/دسکتاپ: daftar/package.json
- تنظیم پایه Tauri: daftar/src-tauri/tauri.conf.json
- تنظیمات پلتفرم: daftar/src-tauri/tauri.linux.conf.json
- Workflow اعتبارسنجی مشترک: .github/workflows/shared-validation.yml (بدون Linux packaging)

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
