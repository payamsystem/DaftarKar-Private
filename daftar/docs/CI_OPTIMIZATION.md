# بهینه‌سازی GitHub Actions

> یادداشت تاریخی: Workflowهای توصیف‌شده در این سند (`daftar.yml` و `daftar-android.yml`) در پاک‌سازی مخزن حذف شده‌اند. وضعیت اجرایی زنده از 2026-12-13 فقط شامل `shared-validation.yml` است؛ این فایل مستندات طراحی قبلی را به‌عنوان Workflow فعال معرفی نمی‌کند.


- آخرین بازبینی: 2026-12-09
- مخزن مرجع: `payamsystem/DaftarKar-Private`
- PR پیاده‌سازی: [#8 — Optimize CI with shared verification for Windows and Android](https://github.com/payamsystem/DaftarKar-Private/pull/8)

## هدف و خط مبنا

در PR #7 زمان تقریبی Windows حدود ۱۵ دقیقه و Android حدود ۴۲ دقیقه بود. بخش قابل توجهی از بررسی‌های TypeScript، AST، lint، unit، browser E2E و web build در دو workflow جداگانه تکرار می‌شد.

هدف این تغییر کاهش اجرای تکراری است، نه کاهش سطح اطمینان یا حذف آزمون.

## معماری جدید در این PR

دو workflow مستقل قبلی در یک workflow ارکستراتور `.github/workflows/daftar.yml` ادغام شدند و فایل `.github/workflows/daftar-android.yml` حذف شد.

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

## نتیجهٔ پیاده‌سازی و اعتبارسنجی

- [x] baseline و workflowهای موجود بررسی شدند.
- [x] workflow مشترک در `.github/workflows/daftar.yml` پیاده‌سازی و workflow تکراری Android حذف شد.
- [x] job مشترک verify و وابستگی Windows/Android به آن اضافه شد.
- [x] Gradle dependency cache برای Android فعال شد؛ Rust cache اندروید عمداً به‌دلیل سابقه فشار فضای دیسک اضافه نشد.
- [x] تمام چهار job روی head نهایی `a1fcedb264dc7b03cf92d66d47f642cf70ca077f` موفق شدند؛ Run `48331939874`.
- [x] Windows installer، نصب، shortcut، اجرای برنامه، persistence، backup/restore و upgrade موفق شدند.
- [x] Android universal/debug APK، کنترل هویت/نسخه/مجوز/امضا و emulator suite موفق شدند.
- [x] PR #8 در Merge commit `ca6c306bd95282df7a0128a0df6b1ae0e4c722e5` ادغام شد.
- [x] `development` با fast-forward امن همگام شد؛ compare با `main` برابر `identical`، ahead=0 و behind=0.

## زمان واقعی اجرای PR #8

Run `48331939874`، روی head نهایی فوق:

| Job | شروع تا پایان | مدت |
|---|---|---:|
| `verify` | 15:05:48–15:11:07 UTC | 5m 19s |
| Windows installer + packaged E2E | 15:11:10–15:19:18 UTC | 8m 08s |
| Android Rust + APK build | 15:11:10–15:28:27 UTC | 17m 17s |
| Android emulator/device | 15:28:30–15:36:12 UTC | 7m 42s |

کل زمان سپری‌شده از شروع verify تا پایان آخرین job: **30m 24s**. در مقایسه با baseline تقریبی PR #7 (Windows حدود 15 دقیقه، Android حدود 42 دقیقه)، مسیر جدید در این اجرای مشخص سریع‌تر تمام شد؛ مقایسه تقریبی است و به صف runner، cache و اجرای موازی وابسته است. زمان cache hit/miss از خلاصه jobها قابل اثبات نبود و ادعای صرفه‌جویی مشخص ناشی از cache نمی‌شود.

## کارهای بعدی، خارج از PR #8

- ارزیابی انتقال universal APK به post-merge/release با حفظ smoke test و کنترل امضا.
- بررسی جداکردن required checks مربوط به PR و release؛ نیازمند بررسی تنظیمات branch protection و مجوز مدیریتی.
- اندازه‌گیری cache hit/miss و فضای runner در چند اجرای بعدی پیش از هر تغییر در Rust cache اندروید.
- حفظ path filtering محافظه‌کارانه و تمام suiteهای تست؛ هیچ تستی برای سریع‌ترشدن حذف نشود.


## بهینه‌سازی اجرای CI بر اساس دامنه تغییر — نسخه دوم

این پیاده‌سازی روی آخرین main ساخته شده و جایگزین شاخه آزمایشی قبلی است.

- Triggerهای سطح Workflow دیگر paths ندارند؛ بنابراین تغییر فایل‌های خارج از فیلتر باعث Pending ماندن Checkهای اجباری نمی‌شود.
- Job سبک changes diff واقعی را طبقه‌بندی می‌کند و تست‌های مستقل classifier را اجرا می‌کند.
- Markdown-only: فقط بررسی whitespace تغییرات مستندات با git diff --check؛ نصب npm، تست‌های برنامه، web build و ساخت پلتفرم‌ها اجرا نمی‌شوند.
- Android-only (src-tauri/gen/android/**، تنظیم Android و android-e2e/**): verify مشترک + Android APK/device؛ Windows skip.
- Desktop E2E-only: verify مشترک + Windows installer/E2E؛ Android skip.
- کد مشترک، Rust مشترک، dependency/lockfile، Tauri عمومی، Workflow یا مسیر ناشناخته: تمام مسیرهای پلتفرمی مربوط اجرا می‌شوند.
- Push روی development: verify مشترک اجرا می‌شود و buildهای پلتفرمی به PR مربوط به main واگذار می‌شوند؛ push روی main، feature branch و PRها مسیر پلتفرمی لازم را حفظ می‌کنند.
- SHA پایه نامعتبر، diff خالی یا اجرای دستی: fail-closed و اجرای کامل.
- نام jobهای اصلی verify، windows، build و device حفظ شده است؛ job جدید changes فقط طبقه‌بندی و آزمون‌های classifier را انجام می‌دهد.

### وضعیت پذیرش

کد و سناریوهای unit-test ثبت شده‌اند؛ تا پیش از موفقیت Actions روی PR و مشاهده jobهای واقعاً skipped/run شده، این نسخه هنوز تأیید نهایی عملیاتی ندارد. پس از CI باید دست‌کم سناریوهای docs-only، Android-only، Desktop-only و shared بررسی و زمان واقعی ثبت شود. هیچ suite تستی حذف نشده است.
