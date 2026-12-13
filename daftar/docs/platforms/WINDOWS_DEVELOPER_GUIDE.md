# راهنمای توسعه و برنامه‌نویسی نسخه ویندوز

 > وضعیت زنده در 2026-12-13: Workflow مشترک فقط روی Linux اجرا می‌شود؛ ساخت installer و packaged-app E2E ویندوز فعلاً خودکار نیست.

## معماری مشترک
Daftar از React، TypeScript، Vite، Dexie/IndexedDB و Tauri 2 استفاده می‌کند. منطق مشترک باید در services/domain بماند؛ کد اختصاصی سیستم‌عامل در src/platform و لایه native نگهداری شود.

## پیش‌نیازها و دستورات
Node.js 22، npm، Rust stable و toolchain ویندوز/Tauri لازم است. در daftar: npm ci؛ cargo test --manifest-path src-tauri/Cargo.toml؛ npm run desktop:build؛ npm run test:desktop. خروجی NSIS در src-tauri/target/release/bundle/nsis است. این فرمان‌ها ساخت محلی را انجام می‌دهند. Workflow مشترک فعلی نصب، میانبرها، E2E بسته‌بندی‌شده یا upgrade ویندوز را نمی‌سنجد.

## تنظیمات مرجع
- نسخه وب/دسکتاپ: daftar/package.json
- تنظیم پایه Tauri: daftar/src-tauri/tauri.conf.json
- تنظیمات پلتفرم: daftar/src-tauri/tauri.conf.json
- گردش‌کار CI: .github/workflows/shared-validation.yml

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
