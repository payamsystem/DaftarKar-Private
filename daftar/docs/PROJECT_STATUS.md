# وضعیت واقعی پروژه DaftarKar

- تاریخ snapshot: 2026-12-12
- مخزن مرجع: payamsystem/DaftarKar-Private
- شاخه مرجع: main
- snapshot وضعیت: 2026-12-12؛ کد Linux منتشرشده از SHA `ba1ee57bb621fe0a8c9660aab5cc9bceffe7ee09`؛ آخرین commit مستندات پیش از این به‌روزرسانی `7332c47d042c51f1cafad6ba0bca65657149f339`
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
| HEAD در snapshot | 7332c47d042c51f1cafad6ba0bca65657149f339 |
| شاخه‌های موجود | ۱۹ شاخه در آخرین فهرست زنده: main و ۱۸ شاخه قدیمی |
| شاخه development | هنوز در GitHub موجود است، اما دیگر شاخه توسعه نیست |
| PRهای باز | در بررسی‌های اخیر صفر؛ پیش از تغییر بعدی دوباره بررسی شود |
| upstream قدیمی | Tigerir43/DaftarKar؛ هیچ تغییری به آن ارسال نمی‌شود |

ممیزی محتوایی ۱۸ شاخه قدیمی در BRANCH_AUDIT_2026-12-12.md ثبت شده است. اتصال GitHub فعلی عملیات حذف branch/ref را ارائه نمی‌کند؛ بنابراین شاخه‌ها هنوز حذف فیزیکی نشده‌اند. تا زمان پاک‌سازی، هیچ توسعه‌ای روی آن‌ها انجام نشود.

## 3. CI و وضعیت اجرای Linux

### آخرین اجرای زنده هنگام snapshot

- آخرین commit مستندات پیش از این ثبت: `7332c47d042c51f1cafad6ba0bca65657149f339`.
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
| #284 / 48957125177 | success | docs-only؛ commit `7332c47d042c51f1cafad6ba0bca65657149f339`؛ classifier و shared validation موفق |
|---|---|---|
| #278 / 48954981381 | success | docs-only؛ classifier و shared checks موفق؛ ساخت پلتفرم‌ها skip |
| #280 / 48955138268 | success | workflow_dispatch برای Linux؛ build، Debian smoke test و Release موفق |
| #279 / 48955031650 | success | docs-only؛ classifier و git diff --check موفق؛ build پلتفرم‌ها skip |
| #277 / 48954876693 | success | docs-only؛ classifier و git diff --check موفق؛ build پلتفرم‌ها skip |
| #276 / 48954873848 | cancelled | push بعدی، اجرای قبلی را به‌علت concurrency لغو کرد |
| #275 / 48954870713 | cancelled | push بعدی، اجرای قبلی را به‌علت concurrency لغو کرد |
| #274 / 48954747708 | success | بررسی docs-only؛ git diff --check موفق |
| #273 / 48954743818 | cancelled | push بعدی، اجرای قبلی را به‌علت concurrency لغو کرد |
| #272 / 48954692685 | failure | git diff --check یک خط خالی اضافه در انتهای ROADMAP را گزارش کرد؛ در commit اصلاحی حذف شد |
| #271 / 48954294148 | cancelled | Push مستندات، اجرای دستی Linux را پیش از شروع build لغو کرد |
| #270 / 48953639680 | success | push روی commit f13d101؛ بررسی‌های مستندات |
| #269 / 48953626791 | cancelled | push commit 35db4f؛ اجرای هم‌زمان جایگزین شد |
| #268 / 48952765375 | failure | Linux build و Debian smoke test موفق؛ فقط Release به‌علت 403 شکست خورد |
| #266 / 48950569152 | success | docs-only؛ classifier و checks موفق، ساخت پلتفرم‌ها skip |
| #257 / 48947764189 | success | Windows installer و packaged-app E2E موفق |
| #262 / 48948953370 | failure | Linux AppImage/DEB و Debian smoke test موفق؛ Release 403 |

در Run #268، GITHUB_TOKEN با Contents: write نیز نتوانست Release روی commit pinشده را ایجاد کند، چون workflow target نسبت به default branch تفاوت داشت و GitHub مجوز Workflows: write می‌خواست. راهکار اعمال‌شده: secret اختصاصی RELEASE_TOKEN با Contents و Workflows write محدود به همین مخزن.

## 4. وضعیت Release پلتفرم‌ها

| پلتفرم | نسخه پیکربندی‌شده | وضعیت Release | نتیجه واقعی و محدودیت |
|---|---:|---|---|
| Web | 1.0.0 | منتشرشده: web/v1.0.0 | source SHA: 92d11e53ea0cd3030667f24cef9058682f81f813؛ API مقدار immutable=false گزارش می‌کند؛ بسته ZIP جدید cPanel هنوز باید در build مستقل اعتبارسنجی شود |
| Windows | 1.0.0 | منتشرشده: windows/v1.0.0 | source SHA: ba1ee57bb621fe0a8c9660aab5cc9bceffe7ee09؛ Run #257 موفق؛ installer و packaged-app E2E موفق؛ immutable=true |
| Linux | 1.0.0 | منتشرشده: linux/v1.0.0 | Run #280 موفق؛ source SHA: ba1ee57bb621fe0a8c9660aab5cc9bceffe7ee09؛ AppImage و DEB و Debian smoke test موفق؛ immutable=true |
| Android | 1.1.2 | Release عمومی جدید تأیید نشده | APK و emulator CI قبلاً موفق؛ production signing باید اثبات شود |
| macOS | 1.0.0 | Release عمومی ندارد | Universal DMG در CI ساخته شده، اما unsigned و بدون notarization است |
| iOS | 1.1.2 | Release عمومی ندارد | Simulator build/install/launch موفق؛ IPA دستگاه واقعی و signing وجود ندارد |

### جزئیات اثبات‌شده Windows

- Run: 48947764189
- Source SHA: ba1ee57bb621fe0a8c9660aab5cc9bceffe7ee09
- Release asset: Daftar.Setup.1.0.0.exe
- SHA256 asset: 62e751b0921f79f976300472d74a82e78fccc8ee06d7ea1f144d8bb7c1946eb0
- Release API: immutable=true

### جزئیات Web

- Release: web/v1.0.0
- Source SHA: 92d11e53ea0cd3030667f24cef9058682f81f813
- Release دارای assetهای build، RELEASE-METADATA.txt و SHA256SUMS.txt است.
- immutable=false؛ این Release با فعال‌سازی بعدی immutability به‌صورت retroactive قفل نمی‌شود.
- تغییر جدید Workflow بسته deployable را در Daftar-Web-Site.zip می‌سازد و وجود index.html و .htaccess را داخل ZIP بررسی می‌کند؛ این مسیر هنوز به اجرای Web build موفق نیاز دارد.

## 5. نسخه‌ها و معماری فنی

- React 19، TypeScript، Vite، Dexie 4، Zustand و Tauri 2.
- نسخه daftar/package.json و Tauri desktop: 1.0.0.
- نسخه تنظیمات Android/iOS: 1.1.2.
- تفاوت نسخه‌ها عمدی است؛ نسخه پیکربندی‌شده به‌تنهایی اثبات Release نیست.
- دیتابیس محلی Dexie دارای ۳۰ جدول در ممیزی فعلی است.
- Dexie schema version 2 شامل sync_state، sync_outbox، sync_conflicts و sync_tombstones است.
- AST audit روی ۱۵۸ فایل TS/TSX، ۱۲۲۹ edge داخلی گزارش کرده و runtime cycle، unresolved local import یا parse error پیدا نکرده است. این نتیجه به معنی استقلال کامل ماژول‌ها نیست.
- Module Registry و enable/disable واقعی هنوز وجود ندارد.

## 6. ممیزی Read/Write و ماژول‌ها

### اصلاحات هدفمند موجود در main
- حذف Category و پاک‌سازی تنظیمات در transaction مشترک با regression tests.
- مسیرهای بررسی‌شده تغییر طرح/موعد/پرداخت قسط و همگام‌سازی Reminder در transaction مشترک.
- مسیرهای نمونه validation و write در Growth، Marketing، Idea و AI tools اتمیک‌تر شده‌اند.
- تبدیل Idea به Project/Task و ایجاد Note همراه Activity Log در transaction بیرونی قرار گرفته‌اند.

### بازمانده‌ها
- ماتریس MODULE_READ_WRITE_MATRIX.md هنوز پیش‌نویس است و پوشش کامل همه UI consumers و direct DB access را ندارد.
- تمام service exports و callsiteهای غیرمستقیم بررسی نهایی نشده‌اند.
- notification_state مصرف فعال دارد (خواندن در NotificationsPanel و نوشتن مستقیم در Overlays.tsx)؛ اما Device Local بودن Sync با عضویت در DATA_TABLES/Backup نیازمند تصمیم سیاستی است.
- write وضعیت خواندن اعلان‌ها به `services/notificationState.ts` منتقل شد؛ read همچنان از Store انجام می‌شود.
- مرز Backup compatibility version با Dexie schema version تعیین تکلیف نشده است.
- Essential/Optional، شناسه‌های ماژول و قرارداد Registry تصویب نهایی نشده‌اند.

نتیجه: فاز ممیزی معماری باز است؛ Registry و refactor بزرگ هنوز شروع نمی‌شود.

## 7. وضعیت Sync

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

**وضعیت محصول: Local-first و قابل استفاده آفلاین؛ نه synchronized multi-device.**

### آزمون واقعی Linux توسط مالک
- مالک در 2026-12-12 نصب برنامه روی Linux را گزارش کرد.
- برنامه اجرا شد؛ یک یادداشت ایجاد شد؛ برنامه بسته و دوباره باز شد؛ یادداشت پس از اجرای مجدد باقی مانده بود.
- این گزارش، آزمون نصب و persistence پایه روی یک دستگاه واقعی را تأیید می‌کند.
- نام توزیع، نسخه سیستم‌عامل، نوع بسته (AppImage/DEB) و نسخه دقیق نصب‌شده اعلام نشده‌اند؛ بنابراین آزمون ارتقا و سازگاری چند توزیع هنوز باز است.
- این آزمون، Sync بین دستگاه‌ها را اثبات نمی‌کند.

## 8. Backend و میزبانی

- PHP REST API و MySQL/MariaDB روی cPanel هنوز پیاده‌سازی نشده‌اند.
- schema سرور، auth/session، workspace membership، device registry، audit و endpointهای Sync باید طراحی و تست شوند.
- دامنه آزمایشی Web قبلاً توسط مالک تست شده است؛ SHA دقیق نسخه مستقر هنوز با Release تطبیق داده نشده است.

## 9. اولویت‌های اجرایی بعدی

1. تکمیل AST و consumer inventory برای direct DB access، read consumers و write pathها؛ سپس تصمیم‌های Essential/Optional و migration ownership.
2. اجرای Web build آزمایشی با publish_release=false برای اعتبارسنجی Daftar-Web-Site.zip؛ نسخه web/v1.0.0 را overwrite نکن.
3. دریافت اطلاعات توزیع/نسخه Linux و نوع بسته نصب‌شده؛ سپس آزمون ارتقا از نسخه قبلی و ثبت نتیجه روی توزیع‌های هدف.
4. اجرای Notes pilot روی Outbox محلی و تست remote apply بدون شبکه.
5. پس از اثبات pilot، طراحی و پیاده‌سازی Backend امن PHP/MySQL روی cPanel.
6. سپس گسترش Sync حوزه‌ای؛ Finance در آخر.
7. تکمیل Android production signing، macOS signing/notarization و iOS device signing.
8. آزمون واقعی نصب/ارتقا و persistence در همه پلتفرم‌ها.

## 10. اسناد مرجع

- ROADMAP.md — فازها، معیارهای پذیرش و اولویت‌ها.
- PLATFORM_RELEASE_POLICY.md — سیاست SHA pin، Release و مجوزها.
- CHANGELOG.md — تاریخچه commitها و تغییرات.
- DECISIONS.md — تصمیمات معماری و محصول.
- MODULE_READ_WRITE_MATRIX.md — ممیزی ۳۰ جدول.
- MODULE_PHASE1_DETAILED_AUDIT.md — مرز ماژول‌ها و AST.
- DEEP_AUDIT_2026-12-11.md — ممیزی عمیق تاریخی.
- BRANCH_AUDIT_2026-12-12.md — ممیزی شاخه‌های قدیمی.
- SYNC_PROTOCOL.md — قرارداد پیشنهادی، هنوز اجرا نشده.
