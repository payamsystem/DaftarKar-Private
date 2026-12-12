# دفتر کار | Daftar

برنامه‌ای فارسی و راست‌به‌چپ برای مدیریت کسب‌وکار شخصی، با هدف پشتیبانی از وب، ویندوز، لینوکس، اندروید، macOS و iOS و معماری Local-First.

> **شفافیت وضعیت:** وجود قابلیت در رابط یا مستندات به معنی تکمیل آن نیست. همگام‌سازی آنلاین چنددستگاهی هنوز سرویس عملیاتی کامل نیست و داده نسخه‌ها خودکار Sync نمی‌شود.

## وضعیت پلتفرم‌ها — 2026-12-12
| پلتفرم | وضعیت |
|---|---|
| Web/PWA | نسخه `web/v1.0.0` منتشر شده؛ ZIP مخصوص cPanel در Run #289 اعتبارسنجی شده است. Release فعلی وب immutable نیست. |
| Windows | نسخه `windows/v1.0.0` منتشر و immutable شده؛ آزمون نصب، ارتقا و حفظ داده در Run #289 موفق بوده است. |
| Linux | نسخه `linux/v1.0.0` منتشر و immutable شده؛ ساخت AppImage/DEB و Debian smoke test در Run #280 موفق بوده است. |
| Android | APK و emulator CI موفق؛ انتشار عمومی هنوز نیازمند امضای production تأییدشده است. |
| macOS | خروجی DMG آزمایشی؛ بدون امضا و Notarization. |
| iOS | فقط build/install/launch در Simulator؛ IPA دستگاه واقعی وجود ندارد. |

## راهنماها
- [ویکی پروژه](daftar/docs/wiki/Home.md)
- [فهرست کامل مستندات](daftar/docs/README.md)
- [کاربری وب](daftar/docs/platforms/WEB_USER_GUIDE.md) · [توسعه وب](daftar/docs/platforms/WEB_DEVELOPER_GUIDE.md)
- [کاربری ویندوز](daftar/docs/platforms/WINDOWS_USER_GUIDE.md) · [توسعه ویندوز](daftar/docs/platforms/WINDOWS_DEVELOPER_GUIDE.md)
- [کاربری لینوکس](daftar/docs/platforms/LINUX_USER_GUIDE.md) · [توسعه لینوکس](daftar/docs/platforms/LINUX_DEVELOPER_GUIDE.md)
- [کاربری اندروید](daftar/docs/platforms/ANDROID_USER_GUIDE.md) · [توسعه اندروید](daftar/docs/platforms/ANDROID_DEVELOPER_GUIDE.md)
- [کاربری macOS](daftar/docs/platforms/MACOS_USER_GUIDE.md) · [توسعه macOS](daftar/docs/platforms/MACOS_DEVELOPER_GUIDE.md)
- [کاربری iOS](daftar/docs/platforms/IOS_USER_GUIDE.md) · [توسعه iOS](daftar/docs/platforms/IOS_DEVELOPER_GUIDE.md)

## معماری و شروع توسعه
کد برنامه در `daftar/` است: React/TypeScript/Vite برای رابط، Dexie/IndexedDB برای داده محلی، و Tauri 2/Rust برای پوسته native. مرزهای اصلی: `src/db`, `src/services`, `src/domain`, `src/store`, `src/platform`, `src/sync`.

```bash
cd daftar
npm ci
npm run typecheck
npm run lint
npm test
npm run build
```

برای ساخت native پیش‌نیازهای هر سیستم‌عامل را در راهنمای توسعه همان پلتفرم بخوانید.

## داده و Sync
ساختار Outbox یا اسناد پروتکل به معنی فعال بودن Transport، Push/Pull، حل تعارض یا Sync چنددستگاهی نیست. تا تکمیل و تست آن، انتقال داده بین نصب‌ها با Backup/Restore انجام می‌شود. فایل Backup محرمانه است.

- [GitHub Releases](https://github.com/payamsystem/DaftarKar-Private/releases)
- [GitHub Actions](https://github.com/payamsystem/DaftarKar-Private/actions)
- [وضعیت پروژه](daftar/docs/PROJECT_STATUS.md)
- [سیاست انتشار](daftar/docs/PLATFORM_RELEASE_POLICY.md)

## مالکیت و مجوز

در PR شماره 25 پیشنهاد شده است که Payam System به‌عنوان توسعه‌دهنده/ناشر معرفی شود و مجوز AGPL-3.0-or-later برای کد متعلق به پروژه و تحت کنترل Payam System اعمال شود. **این تغییر هنوز در شاخه `main` ادغام نشده است؛ تا زمان تأیید و ادغام PR، مجوز شاخه اصلی همچنان MIT است.** پیشنهاد جدید، مجوزهای MIT اعطاشده برای نسخه‌ها و کپی‌های قبلی را به‌صورت بازگشتی لغو نمی‌کند. مجوزها و اعلان‌های اجزای شخص ثالث مستقل‌اند و باید مطابق متن اصلی خود حفظ شوند. فهرست وابستگی‌ها و اعلان‌های شخص ثالث در `THIRD_PARTY_NOTICES.md` هنوز کامل نیست.

هویت توسعه‌دهنده و ناشر پیشنهادی در PR شماره 25: پیام سیستم (Payam System) — https://psqh.ir
