# دفتر کار — فهرست مستندات

این فایل نقطه شروع مستندات پروژه است. وضعیت واقعی سورس و CI بر متن اسناد مقدم است؛ وجود سند به معنی پیاده‌سازی کامل قابلیت نیست.

## ویکی پروژه
- [صفحه اصلی ویکی](wiki/Home.md)
- [منشأ کد و وضعیت حقوقی](OWNERSHIP_AND_PROVENANCE.md)
- [اعلان‌های اجزای شخص ثالث](../../THIRD_PARTY_NOTICES.md)

## راهنمای هر پلتفرم

| پلتفرم | کاربری | توسعه و برنامه‌نویسی |
|---|---|---|
| Web / PWA | [راهنما](platforms/WEB_USER_GUIDE.md) | [راهنما](platforms/WEB_DEVELOPER_GUIDE.md) |
| Windows | [راهنما](platforms/WINDOWS_USER_GUIDE.md) | [راهنما](platforms/WINDOWS_DEVELOPER_GUIDE.md) |
| Linux | [راهنما](platforms/LINUX_USER_GUIDE.md) | [راهنما](platforms/LINUX_DEVELOPER_GUIDE.md) |
| Android | [راهنما](platforms/ANDROID_USER_GUIDE.md) | [راهنما](platforms/ANDROID_DEVELOPER_GUIDE.md) |
| macOS | [راهنما](platforms/MACOS_USER_GUIDE.md) | [راهنما](platforms/MACOS_DEVELOPER_GUIDE.md) |
| iOS | [راهنما](platforms/IOS_USER_GUIDE.md) | [راهنما](platforms/IOS_DEVELOPER_GUIDE.md) |

## اسناد اصلی
- [وضعیت پروژه](PROJECT_STATUS.md) · [نقشه راه](ROADMAP.md) · [تاریخچه](CHANGELOG.md) · [دفتر تصمیمات](DECISIONS.md)
- [سیاست انتشار](PLATFORM_RELEASE_POLICY.md) · [معماری Sync](ARCHITECTURE_SYNC.md)
- [Android](ANDROID.md) · [Linux](LINUX.md) · [Apple](APPLE.md)
- [ممیزی معماری ماژولار](MODULE_ARCHITECTURE_AUDIT.md) · [ممیزی عمیق](DEEP_AUDIT_2026-12-11.md) · [ممیزی شاخه‌ها](BRANCH_AUDIT_2026-12-12.md)

## معماری و دستورات مشترک
کد در `daftar/` است. UI با React/TypeScript/Vite، داده محلی با Dexie/IndexedDB و پوسته native با Tauri 2/Rust ساخته می‌شود. مسیر نوشتن داده باید از serviceها عبور کند؛ منطق محاسباتی مستقل در domain و کد سیستم‌عامل در platform نگهداری شود.

با Node.js 22 از پوشه `daftar/`:

```bash
npm ci
npm run typecheck
npm run lint
npm test
npm run build
npm run audit:modules
```

## قواعد تحویل
برای هر تغییر، commit مبنا، محدوده، فایل‌های متاثر، تست‌های واقعاً اجراشده، نتیجه CI و source SHA ثبت شود. تغییر schema، قرارداد ماژول یا Sync باید مستندات متناظر را به‌روز کند. «ساخته‌شده»، «تست‌شده» و «منتشرشده» وضعیت‌های جدا هستند.

## وضعیت‌های مورد استفاده
- **پیاده‌سازی‌شده:** کد مربوط وجود دارد.
- **تست‌شده:** تست مشخص با نتیجه ثبت‌شده اجرا شده است.
- **ساخته‌شده:** artifact از SHA مشخص تولید شده است.
- **منتشرشده:** Release یا deployment قابل ارجاع وجود دارد.
- **آزمایشی:** خروجی فنی بدون تضمین توزیع عمومی.
- **طراحی‌شده:** طرح وجود دارد، اما پیاده‌سازی عملیاتی کامل نیست.
- **مسدود:** پیش‌نیاز یا دسترسی لازم فراهم نیست.

## سیاست Sync
Outbox و اسناد پروتکل به معنی Sync شبکه‌ای کامل نیستند. تا زمان عملیاتی‌شدن Transport، Push/Pull و حل تعارض، انتقال بین نصب‌ها با Backup/Restore انجام می‌شود.
