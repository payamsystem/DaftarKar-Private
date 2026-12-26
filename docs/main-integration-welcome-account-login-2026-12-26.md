# Main Integration: Welcome and Independent Account Login

Date: 2026-12-26

## Scope

This integration branch is based directly on the current `main` branch. It selectively ports the Welcome/account-entry work from `feat/afaq-account-management-integration-2026-12-26`; it does not merge the source branch's 211-commit divergent history.

## Changes

- Added the Word-style `/welcome` entry page with optional account access and offline continuation.
- Routed `/` to `/welcome`.
- Changed the PWA manifest start URL from `/dashboard` to `/welcome`.
- Added the public runtime `enableAccountLogin` flag while keeping `enableAccountSync: false`.
- Split account-login API gating from workspace-sync gating.
- Account login UI no longer depends on a successful health-check response.
- Workspace Sync controls remain hidden unless the separate sync gate is enabled.

## Safety boundaries

- No production database or migration changes.
- No live account/user data migration.
- No production sync activation; runtime config keeps it disabled.
- No secrets added.
- No tests or CI were run in accordance with the current project execution preference. Build/deployment validation remains pending.

## Follow-up

1. Review and validate the welcome/login UI on web and installed PWA.
2. Confirm account login requests against the production API without enabling workspace sync.
3. Update Jira and Confluence project records.
4. Continue integrating account-management and full-app-sync capabilities as separate, dependency-aware workstreams.

---

# یکپارچه‌سازی Main: صفحه شروع و ورود مستقل حساب

تاریخ: ۱۴۰۵/۱۰/۰۵

## محدوده

این شاخه مستقیماً از `main` ساخته شده و فقط تغییرات منتخب صفحه شروع و ورود حساب را منتقل می‌کند؛ تاریخچه واگرای ۲۱۱ کامیتی شاخه مبدأ به‌صورت یک‌جا ادغام نشده است.

## تغییرات

- افزودن صفحه شروع `/welcome` با امکان ورود اختیاری و ادامه آفلاین.
- هدایت مسیر ریشه `/` به صفحه شروع.
- تغییر نقطه شروع PWA از داشبورد به صفحه شروع.
- فعال‌کردن مستقل پرچم عمومی `enableAccountLogin` و حفظ `enableAccountSync: false`.
- جداسازی دروازه ورود حساب از همگام‌سازی Workspace.
- نمایش فرم ورود حتی در صورت ناموفق‌بودن بررسی سلامت API.
- مخفی‌ماندن کنترل‌های Sync تا فعال‌سازی پرچم مستقل آن.

## مرزهای ایمنی

- هیچ تغییری در دیتابیس Production یا Migrationها انجام نشده است.
- هیچ داده یا حساب واقعی منتقل نشده است.
- همگام‌سازی Production همچنان غیرفعال است.
- هیچ Secret جدیدی اضافه نشده است.
- طبق ترجیح فعلی پروژه، تست و CI اجرا نشده‌اند؛ اعتبارسنجی Build و استقرار باقی مانده است.

## ادامه کار

۱. بازبینی صفحه شروع و ورود در وب و PWA نصب‌شده.
۲. بررسی درخواست‌های ورود به API بدون فعال‌سازی Sync.
۳. همگام‌سازی سوابق Jira و Confluence.
۴. انتقال مرحله‌ای مدیریت حساب و Full App Sync با بررسی وابستگی‌ها.
