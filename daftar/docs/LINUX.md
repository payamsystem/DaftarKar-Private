# ساخت و انتشار نسخه Linux

## هدف و محدوده

این سند راهنمای ساخت نسخه دسکتاپ Linux برای Daftar است. خروجی‌های هدف در فاز نخست:

- **AppImage** برای اجرای قابل‌حمل روی توزیع‌های رایج Linux.
- **Debian package (.deb)** برای نصب روی Ubuntu و توزیع‌های مبتنی بر Debian.

نسخه Linux از همان frontend، Rust/Tauri و پایگاه داده محلی برنامه استفاده می‌کند. این بسته‌بندی به‌تنهایی Sync شبکه‌ای، حساب کاربری یا Backend اضافه نمی‌کند.

## تنظیمات Tauri

فایل `src-tauri/tauri.linux.conf.json` فقط هدف‌های بسته‌بندی Linux را override می‌کند. فایل اصلی `tauri.conf.json` همچنان هدف NSIS ویندوز را نگه می‌دارد. Tauri 2 فایل پلتفرمی Linux را به‌صورت خودکار با تنظیم اصلی ادغام می‌کند.

## پیش‌نیازهای ساخت روی Ubuntu

```bash
sudo apt-get update
sudo apt-get install -y \
  build-essential curl \
  libayatana-appindicator3-dev \
  libgtk-3-dev librsvg2-dev libssl-dev libwebkit2gtk-4.1-dev
```

همچنین Node.js 22+، npm و Rust stable لازم است.

## ساخت محلی

از پوشه `daftar`:

```bash
npm ci
cargo test --manifest-path src-tauri/Cargo.toml
npm run desktop:build
```

خروجی‌ها در مسیرهای زیر قرار می‌گیرند:

- `src-tauri/target/release/bundle/appimage/*.AppImage`
- `src-tauri/target/release/bundle/deb/*.deb`

## GitHub Actions

Job مستقل Linux روی `ubuntu-22.04` اجرا می‌شود و شامل نصب وابستگی‌های Tauri، تست Rust، ساخت هر دو بسته، کنترل وجود فایل‌ها، تولید SHA-256 و smoke test نصب بسته Debian در محیط مجازی X است.

Artifact با نام `daftar-linux-desktop` و مدت نگهداری ۱۴ روز منتشر می‌شود. در Pull Requestهای صرفاً Web، Android یا مستندات، ساخت Linux اجرا نمی‌شود؛ تغییرات Rust و تنظیمات Linux آن را فعال می‌کنند.

## نصب و آزمون دستی انتشار

### Debian / Ubuntu

```bash
sudo apt install ./Daftar*.deb
```

### AppImage

```bash
chmod +x ./Daftar*.AppImage
./Daftar*.AppImage
```

در بعضی توزیع‌ها برای اجرای AppImage ممکن است FUSE 2 لازم باشد. اگر سیستم FUSE را پشتیبانی نکند، بسته را با روش سازگار توزیع خود اجرا کنید؛ متغیر `APPIMAGE_EXTRACT_AND_RUN=1` برای عیب‌یابی در دسترس است.

پس از دریافت artifact، این موارد باید روی یک Linux واقعی بررسی شوند:

1. نصب و اجرای برنامه از منوی برنامه‌ها.
2. ساخت و ویرایش یادداشت، بستن برنامه و بازکردن مجدد.
3. بررسی باقی‌ماندن داده پس از راه‌اندازی مجدد سیستم.
4. قطع اینترنت و کار با داده‌های محلی.
5. ساخت و بازیابی Backup.
6. حذف نسخه قبلی و نصب نسخه جدید بدون از دست‌رفتن داده‌ها.

## محدودیت‌های شناخته‌شده

- CI روی Ubuntu، موفقیت ساخت و smoke test اولیه را می‌سنجد؛ سازگاری با تمام توزیع‌ها و محیط‌های دسکتاپ را تضمین نمی‌کند.
- AppImage لزوماً WebKitGTK سیستم را داخل خود بسته‌بندی نمی‌کند؛ وابستگی runtime توزیع باید بررسی شود.
- امضای بسته، مخزن APT و به‌روزرسانی خودکار Linux در این مرحله پیاده‌سازی نشده‌اند.
- Sync بین دستگاه‌ها همچنان خارج از محدوده این بسته‌بندی و نیازمند Backend و Sync engine است.
