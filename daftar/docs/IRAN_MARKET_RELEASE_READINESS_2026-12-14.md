## CURRENT ADDENDUM — 2026-12-18

این گزارش در 2026-12-14 تهیه شده بود؛ snapshot اصلی وضعیت همان تاریخ را نشان می‌دهد و دیگر وضعیت Release فعلی نیست.
- Release جامع all-platforms/v1.1.2 منتشر شده و APK/AAB تولیدی Android با checksum/metadata و نیز Web/Windows/Linux assets را دارد.
- Workflow بازار Android امضای APK/AAB و fingerprint را پیش از خروجی بررسی می‌کند؛ اطلاعات کلید و secret نباید در اسناد عمومی درج شوند.
- انتشار GitHub به معنی بارگذاری یا تأیید کافه‌بازار/مایکت نیست. وضعیت submission/review هر فروشگاه فقط پس از اقدام واقعی ثبت شود.
- پیش از submission: Privacy Policy عمومی، متن معرفی و screenshots فارسی، هویت ناشر Payam System، پشتیبانی، versionCode، permission inventory، checksum و نصب/upgrade روی دستگاه واقعی کنترل شوند.
- نصب موفق یک APK تولیدی 1.1.2 روی دستگاه واقعی قبلاً تأیید شده؛ build دقیق Release جامع و همه سناریوهای پذیرش باید جداگانه آزموده شوند.
- Windows Authenticode، macOS/iOS signing و تأیید فروشگاه‌ها هنوز تکمیل‌شده محسوب نمی‌شوند.

---

# آمادگی انتشار در مارکت‌های ایرانی / Iranian Marketplace Release Readiness

**تاریخ بررسی / Review date:** 2026-12-14  
**مخزن / Repository:** `payamsystem/DaftarKar-Private`  
**شاخه مبنا / Baseline:** `main`  
**SHA مبنا / Baseline SHA:** `ecf3cef6e609f7ee61a53d72cf738eb021c9d335`  
**دامنه / Scope:** مارکت‌های ایرانی؛ انتشار بین‌المللی در این مرحله خارج از دامنه است.

---

## خلاصه اجرایی / Executive summary

**وضعیت فعلی: آماده ارسال به مارکت نیست؛ آماده ورود به مرحله رفع موانع انتشار است.**

در snapshot زنده مخزن، GitHub Releases خالی و تعداد Actions artifacts برابر صفر است. در `.github/workflows` فقط سه workflow زیر وجود دارد: `dependency-audit.yml`، `security-dependency-remediation.yml` و `shared-validation.yml`. هیچ workflow ساخت/انتشار پلتفرمی در `main` وجود ندارد؛ بنابراین مستندات تاریخی که از `daftar.yml` یا انتشار خودکار پلتفرم‌ها صحبت می‌کنند، وضعیت جاری را توصیف نمی‌کنند.

**Current status: not ready for store submission; ready to begin release-blocker remediation.**

The live repository snapshot has no GitHub Releases and zero Actions artifacts. The only workflows on `main` are `dependency-audit.yml`, `security-dependency-remediation.yml`, and `shared-validation.yml`. There is no platform build/release workflow on `main`; historical references to `daftar.yml` or automated platform publishing do not describe the current repository state.

## 1. شواهد خط مبنا / Baseline evidence

| مورد / Item | نتیجه / Finding |
|---|---|
| شاخه / Branch | `main` at `ecf3cef6e609f7ee61a53d72cf738eb021c9d335` |
| GitHub Releases | صفر در API زمان بررسی |
| Actions artifacts | صفر در API زمان بررسی |
| Workflowهای موجود | سه مورد؛ هیچ build/release پلتفرمی |
| Web/desktop config | نسخه `1.0.0` در package/Tauri اصلی |
| Android config | شناسه `ir.daftar.mobile`، نسخه `1.1.2`، حداقل API 24 |
| iOS config | شناسه `ir.daftar.mobile`، نسخه `1.1.2` |
| Windows | خروجی Tauri برابر NSIS |
| Linux | خروجی Tauri برابر AppImage و DEB |
| macOS | خروجی Tauri برابر DMG؛ فعلاً خارج از اولویت مارکت ایرانی |

نسخه‌های مستقل پلتفرم‌ها طبق سیاست موجود هستند؛ تفاوت 1.0.0 و 1.1.2 به‌تنهایی خطا نیست و نباید بدون برنامه مهاجرت یکسان‌سازی شود.

Platform versions are intentionally independent under the existing release policy. The 1.0.0 versus 1.1.2 difference is not by itself a defect and must not be normalized without a versioning plan.

## 2. Android — بازار و مایکت / Cafe Bazaar and Myket

### شواهد مثبت / Positive evidence
- شناسه بسته: `ir.daftar.mobile`.
- حداقل Android: API 24.
- `targetSdk` فعلی در Gradle برابر 37 است؛ پذیرش آن باید با الزامات جاری هر مارکت تطبیق داده شود.
- Manifest نسخه اصلی مجوز `INTERNET` ندارد؛ یادداشت داخل Manifest می‌گوید نسخه انتشار کاملاً محلی است. مجوز اعلان از plugin وارد می‌شود.
- آیکون‌های عمومی 192×192 و 512×512 در `public` وجود دارند.
- فرمان ساخت APK و اسکریپت جمع‌آوری/هش فایل در `package.json` موجود است.

### موانع انتشار / Release blockers
1. **امضای production اثبات نشده است.** `build.gradle.kts` در نبود keystore به‌صورت fallback از debug signing استفاده می‌کند. چنین APKای نباید به‌عنوان نسخه فروشگاهی منتشر شود. Pipeline انتشار باید در نبود کلید production صریحاً fail شود، نه اینکه APK آزمایشی را Release کند.
2. **کلید انتشار و نگهداری امن آن تأیید نشده است.** کلید باید خارج از مخزن و در اختیار مالک باقی بماند؛ نسخه پشتیبان امن آن ضروری است. هیچ کلید یا رمزی نباید در Git ثبت شود.
3. **versionCode باید در خروجی واقعی بررسی شود.** Gradle در صورت نبود مقدار تولیدشده `tauri.android.versionCode` مقدار پیش‌فرض 1 دارد؛ پیش از اولین انتشار و هر ارتقا باید مقدار نهایی در APK کنترل شود.
4. **فایل نهایی و امضا هنوز در CI جاری تولید نشده‌اند.** در snapshot فعلی workflow پلتفرمی وجود ندارد.
5. **آزمون دستگاه واقعی لازم است.** emulator/CI جایگزین تست نصب، ارتقا، اعلان‌ها، بازیابی backup و حفظ داده روی چند گوشی واقعی نیست.
6. **بسته فروشگاهی باید از الزامات روز بازار و مایکت عبور کند.** نوع فایل پذیرفته‌شده، target API، اطلاعات توسعه‌دهنده، دسته‌بندی، قیمت‌گذاری، سیاست محتوا و فرایند بررسی باید در پنل رسمی همان مارکت تأیید شوند؛ این سند هیچ الزام متغیر مارکت را بدون تأیید رسمی قطعی فرض نمی‌کند.

### بسته اطلاعات فروشگاه / Store listing package
- نام فارسی و انگلیسی، توضیح کوتاه و کامل، دسته‌بندی و کلیدواژه‌ها.
- آیکون نهایی و تصاویر واقعی از برنامه؛ تصویر تبلیغاتی/اسکرین‌شات اختصاصی فروشگاهی هنوز در شواهد مخزن تأیید نشده است.
- راه تماس پشتیبانی و وب‌سایت رسمی.
- سیاست حریم خصوصی عمومی با URL قابل دسترسی.
- توضیح شفاف درباره ذخیره‌سازی محلی، نبود حساب کاربری، نبود Sync شبکه‌ای، نبود مجوز اینترنت در نسخه Android فعلی، داده‌های حساس مالی/مشتری، اعلان‌ها و backupهای رمزگذاری‌نشده.

## 3. iOS — سیب‌اپ، سیبچه و سایر مارکت‌های ایرانی

- تنظیمات iOS در مخزن موجود است، اما شواهد فعلی فقط build/install/launch شبیه‌ساز در اجرای تاریخی را نشان می‌دهد؛ IPA نصب‌پذیر روی دستگاه واقعی یا archive امضاشده در وضعیت فعلی مخزن وجود ندارد.
- `APPLE.md` به‌درستی Simulator artifact را از IPA دستگاه واقعی تفکیک می‌کند؛ بااین‌حال workflow و artifact تاریخی نباید به‌عنوان خروجی فعلی تلقی شوند.
- پیش از پیاده‌سازی مسیر انتشار باید از هر مارکت ایرانی به‌صورت مستقیم و کتبی تأیید شود: نوع IPA/Archive قابل قبول، روش امضا، نیاز یا عدم نیاز به Apple Developer Team، provisioning، ثبت UDID یا روش جایگزین، تمدید گواهی، و روند به‌روزرسانی.
- Enterprise certificate برای توزیع عمومی راه‌حل قابل اتکایی نیست و نباید مبنای طراحی قرار گیرد.
- تا زمان دریافت الزامات واقعی فروشگاه، هیچ هزینه Apple Developer و هیچ گواهی‌ای خریداری نمی‌شود.

## 4. Web و وب‌سایت رسمی / Web and official website

- کاربر پیش‌تر استقرار cPanel و تست‌های refresh مسیر، ماندگاری داده و offline را موفق اعلام کرده است؛ این سابقه تست دستی است و به معنی وجود artifact فعلی نیست.
- صفحه `site/downloads/index.html` وجود دارد، اما در زمان بررسی Release و فایل دانلودی فعالی برای پیوندهای آن وجود ندارد.
- سیاست حریم خصوصی درون‌برنامه‌ای در `src/pages/about/Privacy.tsx` وجود دارد؛ در درخت فعلی `site` صفحه مستقل و عمومی Privacy Policy شناسایی نشد.
- پیش از ارسال به مارکت‌ها، نسخه عمومی و قابل دسترس سیاست حریم خصوصی باید روی دامنه رسمی `https://psqh.ir` منتشر و لینک آن در صفحه فروشگاه‌ها ثبت شود.
- ZIP واحد cPanel باید از build مشخص و SHA ثابت تولید و جداگانه تست شود.

## 5. وضعیت Windows و Linux

تنظیمات بسته‌بندی Windows (NSIS) و Linux (AppImage/DEB) در سورس وجود دارند و کاربر قبلاً نصب و کارکرد این پلتفرم‌ها را گزارش کرده است. با این حال در API فعلی Release و artifact وجود ندارد؛ برای تحویل مجدد باید build قابل ردیابی از SHA مشخص و checksum تولید شود. این پلتفرم‌ها کانال مستقیم سایت رسمی هستند، نه مانع ارسال Android/iOS به مارکت‌های ایرانی.

## 6. ابزارها و کنترل کیفیت / Tooling and quality gates

برای PR #42 روی head `defa33f20dc714b922de21fea152f596783a21ca`:
- Shared Validation: موفق؛ TypeScript، ESLint، unit/integration، معماری، ممیزی DB و Browser E2E اجرا شدند.
- Codecov patch: موفق.
- SonarQubeCloud: check موفق.
- CodeQL: JavaScript/TypeScript، Actions و Rust موفق.
- CodeRabbit: check سبز است، اما reviewهای ثبت‌شده هنوز findingهای inline حل‌نشده/قدیمی دارند؛ به‌خصوص finding معماری مربوط به مسیر بازیابی فعالیت Growth. بنابراین صرف سبز بودن check به معنی پاک شدن reviewها نیست و PR #42 در این سند ادغام‌شده فرض نمی‌شود.

ابزارهای استفاده‌شده در این بررسی: GitHub connector برای شاخه، workflow، Release، artifact و PR؛ Codecov، SonarQubeCloud، CodeQL و CodeRabbit برای بررسی‌های PR؛ Atlassian/Jira برای ثبت وضعیت؛ Context7 برای تطبیق مستندات Tauri 2 درباره امضای Android و iOS. Claude و Render در این مرحله قابلیت مستقیمی برای رفع موانع انتشار محلی/مارکت نداشتند و اقدامی به آن‌ها نسبت داده نمی‌شود.

## 7. اولویت اجرای بعدی / Next actions

| اولویت | کار | شرط پذیرش |
|---|---|---|
| P0 | بازسازی/فعال‌سازی workflow انتشار انتخابی برای هر پلتفرم | فقط پلتفرم انتخاب‌شده build شود؛ source_ref و version اجباری؛ artifact و SHA-256 ثبت شود |
| P0 | fail-closed کردن Android production signing | نبود keystore باعث توقف Release شود؛ debug-signed APK فقط test artifact باشد |
| P0 | تأیید و حفاظت از keystore و versionCode | نصب و ارتقای نسخه جدید روی نصب قبلی با همان کلید موفق باشد |
| P0 | انتشار سیاست حریم خصوصی عمومی در psqh.ir | URL HTTPS پایدار و متن منطبق با رفتار واقعی برنامه |
| P1 | آماده‌سازی مواد فروشگاهی Android | آیکون، تصاویر واقعی، توضیحات، پشتیبانی، دسته‌بندی و changelog |
| P1 | تأیید کتبی مسیر امضای iOS از سیب‌اپ/سیبچه | ورودی‌ها و روش نصب/به‌روزرسانی روشن و قابل آزمون باشد |
| P1 | تست واقعی Android و iOS | نصب، ارتقا، داده، backup/restore، اعلان و رفتار آفلاین ثبت شود |
| P2 | Web ZIP واحد cPanel و به‌روزرسانی صفحه دانلود | ZIP از SHA ثابت، تست deploy و لینک‌های فعال |
| Later | Google Play و App Store رسمی و مارکت‌های خارجی | خارج از محدوده فعلی |

## 8. محدودیت‌های این بررسی / Audit limitations

- این مرحله فقط audit و مستندسازی است؛ هیچ build، انتشار، tag، تغییر runtime یا ارسال برنامه به فروشگاه اجرا نشده است.
- نبود Release و artifact بر اساس پاسخ زنده GitHub API در زمان بررسی است؛ خروجی‌هایی که قبلاً روی دستگاه کاربر نصب شده‌اند ممکن است فایل محلی یا تاریخی باشند.
- شرایط جاری مارکت‌ها باید قبل از ارسال از پنل/پشتیبانی رسمی خودشان تأیید شود؛ مقالات ثالث جایگزین شرایط رسمی نیستند.
- هیچ Apple credential، signing key یا secret مخزن خوانده نشده است.

---

## منابع فنی / Technical references
- [Tauri 2 Android signing](https://v2.tauri.app/distribute/sign/android/)
- [Tauri 2 iOS signing](https://v2.tauri.app/distribute/sign/ios/)
- [Tauri iOS build CLI](https://v2.tauri.app/reference/cli/#tauri-ios-build)
- [Repository release policy](PLATFORM_RELEASE_POLICY.md)
- [Android guide](ANDROID.md)
- [Apple guide](APPLE.md)
