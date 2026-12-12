# دفتر کار | Daftar

برنامه‌ای فارسی و راست‌به‌چپ برای مدیریت کسب‌وکار شخصی، با هدف پشتیبانی از وب، ویندوز، لینوکس، اندروید، macOS و iOS و معماری Local-First.

> **شفافیت وضعیت:** وجود قابلیت در رابط یا مستندات به معنی تکمیل آن نیست. همگام‌سازی آنلاین چنددستگاهی هنوز سرویس عملیاتی کامل نیست و داده نسخه‌ها خودکار Sync نمی‌شود.

## وضعیت پلتفرم‌ها — 2026-12-12
| پلتفرم | وضعیت |
|---|---|
| Web/PWA | ZIP مخصوص cPanel به workflow اضافه شده؛ اجرای CI برای تأیید بسته جدید لازم است |
| Windows | نصب‌کننده 1.0.0 منتشر شده؛ تست نصب و E2E موفق |
| Linux | AppImage و DEB در Run #262 ساخته و smoke-test شدند؛ ساخت Release رسمی با خطای مجوز GitHub 403 متوقف شد |
| Android | نسخه تنظیم‌شده 1.1.2؛ انتشار عمومی نیازمند امضای production |
| macOS | DMG آزمایشی؛ بدون امضا و Notarization |
| iOS | فقط Simulator؛ IPA واقعی وجود ندارد |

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

کد اختصاصی پروژه DaftarKar که متعلق به Payam System است، تحت مجوز GNU Affero General Public License نسخه ۳ یا هر نسخه بعدی (AGPL-3.0-or-later) منتشر می‌شود. مجوزها و اعلان‌های اجزای شخص ثالث مستقل‌اند و باید مطابق متن اصلی خود حفظ شوند. فهرست کامل وابستگی‌ها و اعلان‌های شخص ثالث باید در `THIRD_PARTY_NOTICES.md` نگهداری شود.

توسعه‌دهنده و ناشر پروژه: پیام سیستم (Payam System) — https://psqh.ir
