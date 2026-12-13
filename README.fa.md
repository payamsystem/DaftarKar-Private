![DaftarKar — دفتر کار](assets/daftarkar-banner.svg)

# دفتر کار | DaftarKar

**فضای کاری شخصی برای مدیریت کسب‌وکار؛ فارسی، راست‌به‌چپ و Local‑First.**

دفتر کار ابزارهای مالی، مشتریان، پروژه‌ها، کارها و گزارش‌ها را در یک برنامه گرد هم می‌آورد. برنامه برای استفادهٔ یک نفر طراحی شده، بدون ثبت‌نام باز می‌شود و داده‌های اصلی را به‌صورت محلی نگه می‌دارد.

[![CI](https://github.com/payamsystem/DaftarKar-Private/actions/workflows/shared-validation.yml/badge.svg?branch=main)](https://github.com/payamsystem/DaftarKar-Private/actions/workflows/shared-validation.yml)
![Web](https://img.shields.io/badge/Web-PWA-2563eb) ![Windows](https://img.shields.io/badge/Windows-Tauri-2563eb) ![Linux](https://img.shields.io/badge/Linux-Tauri-2563eb) ![Android](https://img.shields.io/badge/Android-Tauri-16a34a) ![macOS](https://img.shields.io/badge/macOS-Experimental-f59e0b) ![iOS](https://img.shields.io/badge/iOS-Personal%20Test-f59e0b) ![Publisher](https://img.shields.io/badge/Publisher-Payam%20System-0f172a)

## قابلیت‌ها

- **مالی:** حساب‌ها، درآمد و هزینه، جریان نقدی، مطالبات و بدهی‌ها، اقساط و دسته‌بندی‌ها.
- **مشتریان:** مشتریان، سرنخ‌ها، تعامل‌ها، پیگیری‌ها و تبدیل سرنخ به مشتری.
- **کار و پروژه:** پروژه‌ها، تسک‌ها، اولویت‌ها، موعدها و نمای کانبان.
- **یادآوری و تقویم:** یادآورها، رویدادها، سررسیدها و تقویم شمسی.
- **رشد کسب‌وکار:** اهداف، فعالیت‌های رشد، کانال‌ها و کمپین‌های تبلیغاتی.
- **مدیریت دانش:** ایده‌ها، ابزارهای هوش مصنوعی، یادداشت‌ها، جست‌وجو و گزارش‌ها.
- **پشتیبان‌گیری:** خروجی و بازیابی داده با اعتبارسنجی ساختار فایل.

## وضعیت پلتفرم‌ها

> وضعیت ساخت، تست و انتشار سه موضوع جدا هستند. جدول زیر وضعیت فعلی را نشان می‌دهد، نه وعدهٔ انتشار عمومی.

| پلتفرم | وضعیت فنی | نکتهٔ مهم |
|---|---|---|
| Web / PWA | سورس برنامه و قابلیت کار آفلاین موجود است | بسته‌بندی ZIP برای cPanel فعلاً فعال نیست |
| Windows | تنظیمات Tauri و سورس آزمون دسکتاپ باقی است | در حال حاضر CI نصب‌کننده یا Release تولید نمی‌کند |
| Linux | تنظیمات Tauri و اسکریپت‌های بسته‌بندی باقی است | در حال حاضر Build یا Release فعال نیست |
| Android | تنظیمات Tauri و سورس آزمون باقی است | Build فعلی APK نداریم؛ امضای production همچنان الزامی است |
| macOS | تنظیمات Tauri باقی است | Build فعلی DMG نداریم؛ signing و notarization لازم است |
| iOS | تنظیمات و زیرساخت اولیه Simulator باقی است | Artifact فعلی Simulator یا IPA نداریم؛ امضای دستگاه لازم است |

## دریافت نسخه‌ها

[صفحهٔ راهنمای دریافت و نصب DaftarKar](site/downloads/index.html) · [GitHub Releases](https://github.com/payamsystem/DaftarKar-Private/releases) · [وضعیت بررسی‌های مشترک CI](https://github.com/payamsystem/DaftarKar-Private/actions/workflows/shared-validation.yml)

| پلتفرم | نام فایل |
|---|---|
| Web | Web-DaftarKar-vX.Y.Z.zip |
| Windows | Windows-DaftarKar-vX.Y.Z.exe |
| Linux | Linux-DaftarKar-vX.Y.Z.AppImage |
| Android | Android-DaftarKar-vX.Y.Z.apk |
| macOS | macOS-DaftarKar-vX.Y.Z.dmg |
| iOS | خروجی Simulator برای CI؛ بستهٔ دستگاه واقعی پس از امضای Xcode |

قاعدهٔ هدف انتشار، یک فایل اصلی برای هر پلتفرم است. در وضعیت فعلی هیچ Release، Tag یا Artifact پلتفرمی در مخزن وجود ندارد. فقط اعتبارسنجی مشترک Linux فعال است و فایل نصب یا Artifact پلتفرمی تولید نمی‌کند. Workflow ساخت هر پلتفرم جداگانه و هنگام آمادگی همان پلتفرم بازسازی خواهد شد.

## حریم خصوصی و کار آفلاین

- داده‌های کاری در پایگاه دادهٔ محلی مرورگر/محیط برنامه ذخیره می‌شوند.
- پس از بارگذاری اولیه، نسخهٔ Web/PWA برای کار آفلاین طراحی شده است.
- دادهٔ کسب‌وکار برای عملکرد روزمره به سرور خارجی ارسال نمی‌شود.
- همگام‌سازی آنلاین چنددستگاهی هنوز سرویس عملیاتی کامل نیست؛ تا تکمیل آن، انتقال بین نصب‌ها با Backup/Restore انجام می‌شود.
- فایل پشتیبان ممکن است حاوی اطلاعات مالی و مشتریان باشد؛ آن را محرمانه نگه دارید.

## فناوری و معماری

- **رابط:** React 19، TypeScript، Vite و Tailwind CSS 4
- **پوستهٔ دسکتاپ و موبایل:** Tauri 2 و Rust
- **ذخیره‌سازی محلی:** Dexie و IndexedDB
- **معماری:** database، services، domain، store و platform
- **زبان:** فارسی، RTL و نمایش تاریخ شمسی
- **فونت برنامه:** Vazirmatn به‌صورت وابستگی محلی پروژه

~~~mermaid
flowchart TD
  UI[React UI] --> S[Services]
  S --> D[Domain rules]
  S --> DB[(Dexie / IndexedDB)]
  UI --> ST[Reactive Store]
  DB --> ST
  UI --> P[Platform adapters]
  P --> T[Tauri / Native OS]
  DB -. future transport .-> SY[Sync layer]
~~~

## شروع توسعه

نیازمندی‌ها: Node.js 22، npm و برای نسخه‌های Native ابزارهای توسعهٔ همان سیستم‌عامل.

~~~bash
git clone https://github.com/payamsystem/DaftarKar-Private.git
cd DaftarKar-Private/daftar
npm ci
npm run dev
~~~

برای بررسی محلی:

~~~bash
npm run typecheck
npm run lint
npm test
npm run build
npm run audit:modules
npm run audit:database
~~~

## مستندات

- [فهرست جامع مستندات](daftar/docs/README.md)
- [نقشهٔ راه](daftar/docs/ROADMAP.md) · [وضعیت پروژه](daftar/docs/PROJECT_STATUS.md)
- [معماری ماژول‌ها](daftar/docs/MODULE_BOUNDARIES.md) · [معماری Sync](daftar/docs/ARCHITECTURE_SYNC.md)
- [سیاست انتشار](daftar/docs/PLATFORM_RELEASE_POLICY.md)
- [استقرار Web روی cPanel](daftar/docs/WEB_DEPLOYMENT_CPANEL.md)
- [راهنمای macOS و iOS](daftar/docs/APPLE.md)

## سازنده

**Payam System**
