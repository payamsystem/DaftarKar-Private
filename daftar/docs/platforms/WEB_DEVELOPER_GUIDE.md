# راهنمای توسعه و برنامه‌نویسی نسخه وب / PWA

> وضعیت در 2026-12-12: ZIP مخصوص cPanel به workflow افزوده شده؛ ZIP جدید هنوز باید در CI ساخته و بررسی شود.

## معماری مشترک
Daftar از React، TypeScript، Vite، Dexie/IndexedDB و Tauri 2 استفاده می‌کند. منطق مشترک باید در services/domain بماند؛ کد اختصاصی سیستم‌عامل در src/platform و لایه native نگهداری شود.

## پیش‌نیازها و دستورات
Node.js 22 و npm؛ در daftar اجرا کنید: npm ci، npm run typecheck، npm run lint، npm test، npm run build. workflow، public/.htaccess را به dist کپی و dist را به Daftar-Web-Site.zip تبدیل می‌کند. ZIP تنها پس از اجرای workflow و بررسی Artifact تأییدشده است.

## تنظیمات مرجع
- نسخه وب/دسکتاپ: daftar/package.json
- تنظیم پایه Tauri: daftar/src-tauri/tauri.conf.json
- تنظیمات پلتفرم: daftar/vite.config.ts
- گردش‌کار CI: .github/workflows/daftar.yml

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
- ../../../.github/workflows/daftar.yml
