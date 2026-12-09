# بهینه‌سازی GitHub Actions

- آخرین بازبینی: 2026-12-09
- مخزن مرجع: `payamsystem/DaftarKar-Private`
- PR پیاده‌سازی: [#8 — Optimize CI with shared verification for Windows and Android](https://github.com/payamsystem/DaftarKar-Private/pull/8)

## هدف و خط مبنا

در PR #7 زمان تقریبی Windows حدود ۱۵ دقیقه و Android حدود ۴۲ دقیقه بود. بخش قابل توجهی از بررسی‌های TypeScript، AST، lint، unit، browser E2E و web build در دو workflow جداگانه تکرار می‌شد.

هدف این تغییر کاهش اجرای تکراری است، نه کاهش سطح اطمینان یا حذف آزمون.

## معماری جدید در این PR

دو workflow مستقل قبلی در یک workflow ارکستراتور `.github/workflows/daftar.yml` ادغام می‌شوند و فایل `.github/workflows/daftar-android.yml` حذف می‌شود.

ترتیب jobها:

1. `verify`: یک بار اجرا برای typecheck، AST module audit، lint، unit tests، browser E2E (desktop و phone-sized) و web build.
2. `windows`: پس از موفقیت `verify`، ساخت installer و اجرای Rust tests، نصب واقعی، بررسی shortcut و uninstall entry، اجرای برنامه بسته‌بندی‌شده، persistence، backup/restore و upgrade test.
3. `build`: هم‌زمان با Windows و پس از موفقیت `verify`، Rust host tests، ساخت universal APK و APK قابل اجرای emulator، و بررسی package/version/minSdk/ABI/permissions/signature.
4. `device`: پس از موفقیت `build`، اجرای release APK smoke test و full Android device suite روی emulator AOSP.

هر دو platform job به `verify` وابسته‌اند؛ بنابراین تست‌های مشترک در یک run فقط یک بار انجام می‌شوند. Windows و Android همچنان مستقل و موازی اجرا می‌شوند.

## مواردی که عمداً حفظ شده‌اند

- Typecheck، AST audit، lint، unit، browser E2E و web build.
- Rust unit tests در مسیر Windows و Android.
- Windows installer build، نصب، shortcutها، uninstall registration، packaged-app launch، persistence، backup/restore و upgrade.
- Android universal APK برای چهار ABI، APK جداگانه debug برای emulator، کنترل هویت/نسخه/مجوزها/امضا، release smoke test و full device suite.
- دسترسی secrets امضای release فقط روی `main`; buildهای branch/PR همچنان TESTING و debug-signed می‌مانند.
- timeoutها و پاک‌سازی فضای runner Android.
- concurrency cancellation برای جلوگیری از مصرف runner روی commitهای منسوخ.

## Cache و محدودیت‌های runner

- npm cache از قبل با `actions/setup-node@v4` و `daftar/package-lock.json` فعال بود و در jobهای لازم حفظ می‌شود.
- Gradle dependency cache با `actions/setup-java@v4 cache: gradle` برای job ساخت Android افزوده شد.
- Rust cache در Windows حفظ می‌شود.
- Rust cache در Android عمداً اضافه نشده؛ تجربه قبلی نشان داده post-job cache finalization روی runner کم‌فضا می‌تواند پس از ساخت APK باعث شکست شود. بازنگری آن نیازمند اندازه‌گیری فضای دیسک و اثبات fallback امن است.

## Triggerها و مسیرها

- push روی `development`، `feature/android-app` و `main`.
- pull request به `main`.
- `workflow_dispatch` برای اجرای دستی.
- path filter شامل `daftar/**` و `.github/workflows/**` است؛ تغییر هر workflow باعث اجرای بررسی‌ها می‌شود و تغییرات برنامه نیز تمام jobهای مرتبط را فعال می‌کند.
- روی push مستقیم development، Windows installer job مطابق رفتار قبلی اجرا نمی‌شود؛ در PR به main و main push اجرا می‌شود. Android build/device طبق رفتار قبلی روی development و PR نیز اجرا می‌شود.

## موارد خارج از این تغییر

- انتقال universal/release APK به post-merge یا release؛ فعلاً هر دو APK و همه کنترل‌هایشان حفظ شده‌اند تا ابتدا خط لوله مشترک تثبیت شود.
- تغییر required status checks در تنظیمات مخزن؛ این PR فقط تعریف workflow را تغییر می‌دهد.
- فعال‌کردن Rust cache در Android.
- حذف یا سبک‌کردن تست‌ها.

## معیار پذیرش

- GitHub Actions روی PR جدید، job مشترک `verify` را دقیقاً یک بار اجرا کند.
- Windows و Android فقط پس از موفقیت `verify` شروع شوند.
- Android device فقط پس از موفقیت APK build شروع شود و artifact صحیح را دریافت کند.
- امضای release فقط در main و artifactهای branch/PR با هشدار TESTING باقی بمانند.
- تمام تست‌های پیشین در jobهای مربوطه حضور داشته باشند.
- Windows installer و packaged-app E2E، Android APK identity/signature و emulator tests موفق شوند.
- هیچ path trigger یا مسیر دستی اجرای workflow از دست نرود.
- زمان واقعی قبل/بعد، صف runner، cache hit/miss و زمان هر job در CHANGELOG ثبت شود.

## وضعیت

- [x] baseline و workflowهای موجود بررسی شدند.
- [x] workflow مشترک طراحی و روی شاخه PR پیاده‌سازی شد.
- [x] job مشترک verify و وابستگی Windows/Android به آن اضافه شد.
- [x] cache Gradle برای Android فعال شد.
- [x] بازبینی اولیه YAML و diff؛ PR #8 ساخته شد.
- [x] اجرای CI روی PR آغاز شد؛ job مشترک verify در Run `48331750938` شروع شد و در آخرین poll در حال اجرا بود.
- [ ] تکمیل همه jobها روی آخرین head و رفع هر خطا.
- [ ] مقایسه زمان واقعی و ثبت نتیجه نهایی.
- [ ] Merge و همگام‌سازی development با main پس از سبزشدن همه jobها.
