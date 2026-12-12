# راهنمای macOS و iOS

آخرین تأیید CI: 2026-12-12  
مخزن: `payamsystem/DaftarKar-Private`  
شاخه: `main`  
سورس تأییدشده: `4b2f7b12176a48c181ced4b4dcc8fa4f9cb71177`  
Workflow run: [48901620208](https://github.com/payamsystem/DaftarKar-Private/actions/runs/48901620208)

## macOS

- ابزار بسته‌بندی: Tauri 2
- Runner: `macos-15`
- معماری‌ها: `aarch64-apple-darwin` و `x86_64-apple-darwin`
- خروجی: DMG یونیورسال
- تست‌های Rust: موفق
- ساخت برنامه و DMG: موفق
- بررسی وجود و جمع‌آوری DMG: موفق
- Artifact: `daftar-macos-desktop`

**محدودیت انتشار:** DMG فعلی امضا و notarize نشده است. بنابراین فقط خروجی اعتبارسنجی CI است و نباید به‌عنوان نسخه عمومی قابل توزیع منتشر شود. انتشار رسمی macOS تا زمان پیاده‌سازی امضای Developer ID و notarization و تأیید آن‌ها در CI مسدود است.

## iOS

- ابزار: Tauri 2 و Xcode
- Runner: `macos-15`
- Target: `aarch64-apple-ios-sim`
- خروجی: برنامه مخصوص iOS Simulator
- تست‌های Rust: موفق
- تولید پروژه native: موفق
- Build شبیه‌ساز: موفق
- نصب و اجرای واقعی با `xcrun simctl`: موفق
- Artifact: `daftar-ios-simulator`

**محدودیت انتشار:** این خروجی برنامه شبیه‌ساز است؛ IPA قابل نصب روی دستگاه واقعی یا بسته App Store نیست. برای انتشار روی دستگاه و App Store باید Apple Developer Team، گواهی امضا، provisioning profile و فرایند archive/export و اعتبارسنجی دستگاه واقعی اضافه و آزمایش شوند. در حال حاضر iOS در وضعیت «اعتبارسنجی شبیه‌ساز» است و انتشار رسمی آن فعال نیست.

## دریافت Artifactهای CI

در صفحه [Workflow run 48901620208](https://github.com/payamsystem/DaftarKar-Private/actions/runs/48901620208)، بخش Artifacts شامل این دو مورد است:

- `daftar-macos-desktop`
- `daftar-ios-simulator`

Artifactها موقت‌اند و در زمان ثبت این سند تاریخ انقضای آن‌ها 2026-12-26 است. برای دریافت، وارد حساب GitHub دارای دسترسی به مخزن شوید و از بخش Artifacts همان Run دانلود کنید.

## سیاست انتشار

- هر پلتفرم نسخه و commit مستقل و immutable دارد.
- ساخت موفق CI به‌تنهایی به معنی انتشار رسمی نیست.
- macOS تا تکمیل signing/notarization منتشر نمی‌شود.
- iOS Simulator هرگز به‌عنوان IPA یا نسخه App Store معرفی نمی‌شود.
- این Run فقط Apple targets و بررسی‌های مشترک را اجرا کرد؛ Windows، Linux و Android در این Run عمداً Skip شدند و درباره آن‌ها نتیجه جدیدی صادر نمی‌کند.


## اجرای مجدد iOS Simulator — 2026-12-12

- Workflow: [Run 48905338368](https://github.com/payamsystem/DaftarKar-Private/actions/runs/48905338368)
- Source SHA: 92d11e53ea0cd3030667f24cef9058682f81f813
- نتیجهٔ کلی Run: success.
- Jobهای shared checks و iOS Simulator build + launch smoke test: success.
- Job iOS پروژه را برای Simulator ساخت، نصب کرد و با simctl اجرا کرد.
- Artifact: daftar-ios-simulator، حجم حدود 2.38 MB، انقضا 2026-12-26.
- سایر پلتفرم‌ها در این Run عمداً Skip شدند؛ این اجرا تأیید تازه‌ای برای Windows، Linux، Android یا macOS نیست.
- این خروجی IPA دستگاه واقعی، archive امضاشده یا بسته App Store نیست.


## تست شخصی iPhone بدون انتشار عمومی — 2026-12-12

نداشتن عضویت پولی Apple Developer لزوماً تست شخصی را ناممکن نمی‌کند. اگر مالک پروژه Mac و Xcode داشته باشد، می‌تواند Apple ID عادی را در Xcode اضافه کند، برای Target برنامه گزینهٔ Automatically manage signing را فعال کند و Personal Team را انتخاب کند؛ سپس برنامه را مستقیماً روی iPhone متصل‌شده اجرا کند.

- این روش برای توسعه و تست شخصی است، نه App Store یا TestFlight.
- Xcode باید provisioning متناسب با دستگاه و Team را بسازد؛ اگر Bundle Identifier در آن Team تکراری باشد، باید پس از بررسی همهٔ تنظیمات iOS شناسهٔ یکتا انتخاب شود.
- IPA فقط وقتی نصب‌پذیر است که export با موفقیت امضا و provisioning شده باشد. فایل Simulator ZIP به‌هیچ‌وجه جایگزین IPA نیست.
- برای دستورهای مرحله‌به‌مرحله به راهنمای [کاربری iOS](platforms/IOS_USER_GUIDE.md) و [توسعه iOS](platforms/IOS_DEVELOPER_GUIDE.md) مراجعه شود.
- CI فعلی فقط Simulator را build/install/launch می‌کند؛ برای ساخت روی دستگاه واقعی به Mac/Xcode و signing متعلق به مالک نیاز است. هیچ credential یا certificate اپل در مخزن قرار داده نمی‌شود.
