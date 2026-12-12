# وضعیت واقعی پروژه DaftarKar

- تاریخ snapshot: 2026-12-12
- مخزن مرجع: payamsystem/DaftarKar-Private
- شاخه مرجع: main
- snapshot وضعیت: 2026-12-12؛ HEAD کد روی `main`: `de90065dba32002e5a08d9e0db39e7485c29ecb8`؛ کد Linux منتشرشده از SHA `ba1ee57bb621fe0a8c9660aab5cc9bceffe7ee09`؛ CI کامل Run #287 / `48957624532` برای HEAD موفق است.
- وضعیت کلی: توسعه فعال؛ Web، Windows و Linux Release رسمی دارند؛ Android، macOS و iOS هنوز Release عمومی کامل ندارند؛ Sync شبکه‌ای و Backend پیاده‌سازی نشده‌اند.

> این سند وضعیت را در لحظه snapshot ثبت می‌کند. Runهای در حال اجرا ممکن است پس از این commit نتیجه جدیدی تولید کنند؛ نتیجه باید با شناسه Run و SHA دقیق به‌روزرسانی شود.

## 1. خلاصه اجرایی

DaftarKar یک برنامه React/TypeScript/Vite با Dexie/IndexedDB و Tauri 2 است. هدف، شش خروجی Web/PWA، Windows، Linux، macOS، Android و iOS با معماری Local-first و Sync امن بین دستگاه‌هاست.

**قابلیت واقعی فعلی:** داده‌ها به‌صورت محلی نگهداری می‌شوند. کاربر کارکرد Web (refresh مسیرها، ماندگاری یادداشت پس از ورود مجدد و offline/reconnect) را روی دامنه آزمایشی گزارش کرده و در 2026-12-12 نیز نصب واقعی Linux، ایجاد یادداشت، بستن کامل برنامه، اجرای مجدد و باقی‌ماندن یادداشت را تأیید کرده است. توزیع Linux و نوع بسته نصب‌شده در گزارش کاربر مشخص نشده‌اند. SHA دقیق build نصب‌شده روی دامنه یا دستگاه Linux تطبیق داده نشده است. Sync شبکه‌ای، Backend عملیاتی، Push/Pull و conflict resolution وجود ندارند.

## 2. Git، مخزن و شاخه‌ها

| مورد | وضعیت |
|---|---|
| مخزن | payamsystem/DaftarKar-Private |
| Visibility | public؛ تصمیم عمدی مالک |
| شاخه دائمی توسعه | main |
| HEAD در snapshot | de90065dba32002e5a08d9e0db39e7485c29ecb8 |
| شاخه‌های موجود | ۱۹ شاخه در آخرین فهرست زنده: main و ۱۸ شاخه قدیمی |
| شاخه development | هنوز در GitHub موجود است، اما دیگر شاخه توسعه نیست |
| PRهای باز | در بررسی‌های اخیر صفر؛ پیش از تغییر بعدی دوباره بررسی شود |
| upstream قدیمی | Tigerir43/DaftarKar؛ هیچ تغییری به آن ارسال نمی‌شود |

ممیزی محتوایی ۱۸ شاخه قدیمی در BRANCH_AUDIT_2026-12-12.md ثبت شده است. اتصال GitHub فعلی عملیات حذف branch/ref را ارائه نمی‌کند؛ بنابراین شاخه‌ها هنوز حذف فیزیکی نشده‌اند. تا زمان پاک‌سازی، هیچ توسعه‌ای روی آن‌ها انجام نشود.

## 3. CI و وضعیت اجرای Linux

### آخرین اجرای زنده هنگام snapshot

- آخرین commit کد در snapshot: `de90065dba32002e5a08d9e0db39e7485c29ecb8`؛ Run #287 / `48957624532` برای همین SHA با نتیجه success کامل شد.
- در Run #287، typecheck، AST import audit، lint، تست‌های واحد، Browser E2E دسکتاپ/موبایل، build وب، بررسی rewrite rules و بسته‌بندی ZIP واحد cPanel همگی موفق شدند.
- Run #284 / 48957125177 برای commit `7332c47d042c51f1cafad6ba0bca65657149f339` با نتیجه success کامل شد؛ اعتبارسنجی مستندات موفق بود.
- Run #281 / 48956301623 در 2026-12-12 با نتیجه success کامل شد؛ docs-only validation موفق بود.
- Run #280 در 2026-12-12 با نتیجه success کامل شد.
- Classifier و Shared checks موفق شدند.
- Linux desktop (AppImage + Debian) موفق شد؛ بسته‌ها ساخته شدند و Debian smoke test موفق بود.
- Publish versioned platform release موفق شد و Release `linux/v1.0.0` ایجاد شد.
- سایر پلتفرم‌ها skip شدند، چون فقط Linux انتخاب شده بود.
- Run #271 همچنان یک اجرای قدیمی و لغوشده پیش از build است؛ Run #280 اجرای نهایی موفق است.

مالک ثبت secret مخزن RELEASE_TOKEN را تأیید کرده است. کارکرد آن در Run #280 با انتشار موفق Linux اثبات شد.

### سابقه نزدیک CI

| Run | نتیجه | شواهد |
|---|---|---|
| #287 / 48957624532 | success | commit `de90065dba32002e5a08d9e0db39e7485c29ecb8`؛ typecheck، AST import audit، lint، unit، Browser E2E، Web build و cPanel ZIP موفق |
| #284 / 48957125177 | success | docs-only؛ commit `7332c47d042c51f1cafad6ba0bca65657149f339`؛ classifier و shared validation موفق |
| #280 / 48955138268 | success | workflow_dispatch برای Linux؛ build، Debian smoke test و Release موفق |

## 4. انتشار پلتفرم‌ها

### Web
- `web/v1.0.0` منتشر شده است.
- بسته‌بندی CI اکنون ZIP واحد قابل آپلود روی cPanel را می‌سازد و محتوای آن را بررسی می‌کند.
- Run #287 ساخت ZIP را با موفقیت اعتبارسنجی کرد؛ این نتیجه به‌تنهایی به معنی انتشار نسخه جدید یا آپلود روی دامنه نیست.
- Release فعلی Web طبق بررسی قبلی immutable نبود؛ برای نسخه بعدی باید immutability پیش از انتشار دوباره بررسی شود.

### Windows
- `windows/v1.0.0` منتشر شده است؛ installer و packaged-app E2E موفق بوده‌اند.
- نصب/ارتقای واقعی روی دستگاه کاربر هنوز جداگانه ثبت نشده است.

### Linux
- `linux/v1.0.0` منتشر شده است؛ AppImage و DEB ساخته شدند و Debian smoke test موفق بود.
- کاربر نصب واقعی، ایجاد یادداشت و ماندگاری آن پس از بستن کامل و اجرای مجدد را تأیید کرده است.
- توزیع، نسخه سیستم‌عامل و نوع بسته‌ای که کاربر نصب کرده هنوز ثبت نشده‌اند؛ تست upgrade و compatibility چند توزیع باقی است.

### Android
- APK و emulator CI قبلاً موفق؛ نسخه پیکربندی‌شده موبایل 1.1.2.
- Release عمومی فقط پس از اثبات signing production مجاز است.

### macOS
- Universal DMG در CI ساخته شده؛ unsigned و بدون notarization است.
- برای نصب قابل اعتماد روی دستگاه‌های دیگر، signing و notarization واقعی لازم است.

### iOS
- build/install/launch روی Simulator موفق است.
- Simulator build، IPA واقعی یا انتشار TestFlight/App Store نیست؛ signing دستگاه واقعی باقی است.

## 5. ممیزی ماژولار

- AST import graph در CI موفق است و unresolved local import یا runtime cycle ثبت نشده است.
- این اسکن، مالکیت داده یا read/write consumerها را اثبات نمی‌کند.
- write مستقیم وضعیت اعلان‌ها از `Overlays.tsx` به `services/notificationState.ts` منتقل شده و Run #287 موفق است.
- `notification_state` مصرف فعال دارد؛ read از Store و write از Service است. تناقض Device Local در Sync در برابر قابل‌انتقال بودن در Backup هنوز تصمیم‌گیری نشده است.
- مسیر reset در `Settings.tsx)، `wipeAllData()` و سپس `ensureDefaults(getDb())` را در دو مرز commit اجرا می‌کند؛ failure/recovery این مسیر باید در ممیزی و تست جداگانه پوشش داده شود.
- مرز Backup compatibility version با Dexie schema version تعیین تکلیف نشده است.
- Essential/Optional، شناسه‌های ماژول و قرارداد Registry تصویب نهایی نشده‌اند.

نتیجه: فاز ممیزی معماری باز است؛ Registry و refactor بزرگ هنوز شروع نمی‌شود.

## 6. وضعیت Sync

### پیاده‌سازی‌شده
- Dexie sync schema version 2.
- executeLocalCommand برای اجرای mutation و درج Outbox در یک transaction.
- تست helper برای success، rollback، duplicate operation و validation.

### پیاده‌سازی‌نشده
- اتصال Serviceهای تجاری به executeLocalCommand.
- device identity و workspace context واقعی.
- transport شبکه‌ای، Push/Pull API و Backend cPanel.
- remote apply، cursor advancement، retry scheduler و conflict resolver.
- Sync عملیاتی بین دستگاه‌ها و Sync داده مالی.

**وضعیت محصول: Local-first و قابل استفاده آفلاین؛ نه synchronized چنددستگاهی.**

## 7. گام بعدی قطعی

1. تکمیل AST inventory تمام Dexie read/writeها، direct accessها، dynamic table access و transaction scopeها.
2. اتصال ۳۰ جدول به selectorها، route/page/componentها و domain read modelهای واقعی.
3. تعیین تکلیف reset/backup failure recovery و سیاست Backup portability برای notification_state.
4. تصویب Essential/Optional، مالکیت داده و module IDs؛ سپس طراحی قرارداد Module Registry.
5. پس از تثبیت قراردادها، اجرای Notes Sync pilot و سپس Backend/API سازگار با cPanel.
