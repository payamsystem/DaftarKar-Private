# راهنمای توسعه و برنامه‌نویسی نسخه اندروید

 > وضعیت زنده در 2026-12-13: نسخه تنظیم‌شده در سورس 1.1.2 است؛ Workflow ساخت APK و آزمون Emulator در مخزن فعلی وجود ندارد. انتشار عمومی همچنان فقط پس از اثبات امضای production مجاز است.

## معماری مشترک
Daftar از React، TypeScript، Vite، Dexie/IndexedDB و Tauri 2 استفاده می‌کند. منطق مشترک باید در services/domain بماند؛ کد اختصاصی سیستم‌عامل در src/platform و لایه native نگهداری شود.

## پیش‌نیازها و دستورات
Node.js 22، npm، Rust stable، Android SDK/NDK و JDK مطابق Tauri لازم‌اند. در daftar: npm ci؛ npm run android:build؛ npm run test:android (با emulator و تنظیمات E2E). Workflow مشترک فعلی APK یا Emulator را نمی‌سازد. انتشار رسمی فقط با تأیید signing production؛ APK آزمایشی را Release عمومی نکنید.

## تنظیمات مرجع
- نسخه وب/دسکتاپ: daftar/package.json
- تنظیم پایه Tauri: daftar/src-tauri/tauri.conf.json
- تنظیمات پلتفرم: daftar/src-tauri/tauri.android.conf.json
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
