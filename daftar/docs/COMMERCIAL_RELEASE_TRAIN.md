# مسیر عملیاتی انتشار تجاری DaftarKar

تاریخ بازبینی: 2026-12-27  
مخزن مرجع: `payamsystem/DaftarKar-Private`  
وب‌سایت رسمی: https://psqh.ir/

## خلاصه وضعیت

این سند مسیرهای انتشار را مشخص می‌کند، اما وجود Workflow یا GitHub Release به‌معنی تأیید توزیع در همه کانال‌ها نیست. نسخه‌های Web/desktop و Android مستقل می‌مانند و نسخه‌ها به‌زور یکسان نمی‌شوند.

| پلتفرم | وضعیت واقعی | محدودیت/مانع |
|---|---|---|
| Web/PWA | ZIP وب در Release جامع `all-platforms/v1.1.2` موجود است | پذیرش مجدد artifact دقیق و بررسی استقرار/هدرهای CSP قبل از هر تغییر سایت |
| Windows | نصب‌کننده در Release جامع موجود است؛ unsigned | Authenticode هنوز در Workflow فعلی پیاده‌سازی نشده است |
| Linux | AppImage و DEB در Release جامع موجودند | پذیرش نصب و ارتقا روی توزیع‌های هدف |
| Android | APK/AAB نسخه 1.1.2 در Release جامع و listing آماده موجود است | ارسال فروشگاهی تا اطلاع ثانوی متوقف است |
| macOS | Workflow دستی Universal DMG اضافه شده است؛ هنوز بسته عمومی وجود ندارد | Developer ID، notarization موفق و پذیرش روی Mac |
| iOS | فقط Simulator قابل اثبات است | امضای دستگاه و App Store مسیر جداگانه می‌خواهند |

## 1. نسخه نامزد و بسته محصول

1. منبع انتشار فقط `main` باشد؛ SHA دقیق خروجی در `RELEASE-METADATA.txt` ثبت شود.
2. نسخه‌ها مستقل بمانند: Web/desktop خط 1.0.0 و Android خط 1.1.2، تا وقتی انتقال نسخه با بررسی سازگاری تصویب شود.
3. Workflow `.github/workflows/mvp-platform-release.yml` فقط با `workflow_dispatch` اجرا می‌شود و در هر اجرا یک پلتفرم می‌سازد:
   - Web: ZIP واحد cPanel شامل `index.html` و `.htaccess` و checksum.
   - Windows: NSIS installer؛ در حال حاضر unsigned و ممکن است SmartScreen هشدار دهد.
   - Linux: AppImage و DEB.
   - macOS: Universal DMG روی runner مک؛ Artifact-only بدون گواهی صرفاً آزمایشی است.
4. هر خروجی باید فایل اصلی، `SHA256SUMS.txt` و `RELEASE-METADATA.txt` داشته باشد.
5. تگ‌های قبلی و Releaseهای immutable بازنویسی نشوند؛ برای اصلاح، نسخه جدید بسازید.
6. Sync خارج از قطار انتشار می‌ماند؛ هیچ API یا secret آزمایشی فرض نمی‌شود.
7. `publish_release` به‌صورت پیش‌فرض `false` است. حالت عادی فقط Artifact تولید می‌کند. انتخاب صریح `true` یک GitHub Draft Release می‌سازد، نه انتشار عمومی خودکار.

## 2. Android و فروشگاه‌ها

### بسته فنی
- Workflow مستقل: `.github/workflows/android-market-release.yml`.
- شناسه بسته: `ir.daftar.mobile`؛ نسخه مبنا: `1.1.2`.
- APK و AAB باید با گواهی production مورد انتظار امضا شوند؛ keystore موجود را تعویض یا بازتولید نکنید.
- APK/AAB تولیدی را با checksum، package ID، versionCode، permission inventory و fingerprint بررسی کنید.

### وضعیت فعلی فروشگاه
- متن آماده معرفی: [STORE_LISTING.md](../marketplace/android/STORE_LISTING.md).
- وب‌سایت و Privacy Policy: `https://psqh.ir/` و `https://psqh.ir/privacy/`.
- ارسال، انتشار و پیگیری review در کافه‌بازار، مایکت و سایر فروشگاه‌ها برای تمام نسخه‌ها تا اطلاع ثانوی متوقف است.
- GitHub Releases و دانلود عمومی همچنان مجاز و در دسترس‌اند. وجود APK/AAB در GitHub به‌معنی ارسال یا تأیید فروشگاه نیست.
- پس از لغو توقف، مالک حساب باید هویت ناشر، ایمیل/تلفن پشتیبانی، تصاویر واقعی و privacy URL را در پنل رسمی تأیید کند و هر فروشگاه جداگانه ثبت شود.

## 3. macOS Developer ID و notarization

Workflow دستی در `.github/workflows/mvp-platform-release.yml` از target `universal-apple-darwin` استفاده می‌کند.

برای مسیر صریح Draft، GitHub Environment محافظت‌شده `desktop-production-signing` باید Required reviewers و محدودیت branch روی `main` داشته باشد. Secretهای زیر فقط در همان Environment ذخیره شوند:

- `DAFTARKAR_APPLE_CERTIFICATE`: گواهی Developer ID Application به‌صورت Base64 از فایل `.p12`.
- `DAFTARKAR_APPLE_CERTIFICATE_PASSWORD`.
- `DAFTARKAR_APPLE_SIGNING_IDENTITY`.
- `DAFTARKAR_APPLE_ID`.
- `DAFTARKAR_APPLE_APP_SPECIFIC_PASSWORD`.
- `DAFTARKAR_APPLE_TEAM_ID`.

Tauri v2 این environment variables را هنگام build برای امضا و notarization مصرف می‌کند. Workflow پس از build امضای برنامه، Team ID، Gatekeeper assessment و stapled ticket فایل DMG را بررسی می‌کند. نبود هر credential باید قبل از build انتشار fail-closed شود.

در حالت `publish_release=false`، Apple secrets به runner داده نمی‌شوند و خروجی macOS unsigned باقی می‌ماند. چنین Artifactی فقط برای آزمایش کنترل‌شده است و نباید به‌عنوان بسته عمومی معرفی شود.

مراجع رسمی:
- https://v2.tauri.app/reference/environment-variables/
- https://v2.tauri.app/distribute/sign/macos/

## 4. Windows Authenticode

- نصب‌کننده فعلی Windows در Release جامع unsigned است.
- این مسیر عملیاتی هنوز امضای Authenticode را در Workflow فعلی پیاده‌سازی نکرده است؛ تا زمان اضافه‌شدن کد امضا/اعتبارسنجی و اجرای موفق با گواهی واقعی، هیچ ادعای signed بودن مطرح نشود.
- گواهی PFX و رمز آن نباید در مخزن، Issue، لاگ یا مستندات ذخیره شوند.

## 5. محافظ‌های امنیتی و پذیرش

- هیچ گواهی خصوصی، PFX، keystore، رمز یا فایل `.p12` در repository یا issue قرار نگیرد.
- خرید/تمدید گواهی یا حساب Developer باید توسط مالک واقعی و با کنترل مستقیم او انجام شود.
- GitHub Draft Release با انتشار عمومی یکسان نیست؛ انتشار عمومی فقط پس از بازبینی metadata/checksum و تصمیم صریح مالک مجاز است.
- App Store، Bazaar و Myket فعلاً متوقف‌اند؛ این سند مجوز ارسال مجدد ایجاد نمی‌کند.
- Production Sync غیرفعال می‌ماند؛ انتشار برنامه به‌معنی مجوز فعال‌سازی Sync یا اجرای Migration نیست.

## 6. معیار پایان

- [ ] SHA و checksum هر artifact قابل تطبیق باشد.
- [ ] Web ZIP دقیقاً روی محیط هدف و با هدرهای مورد انتظار پذیرفته شود.
- [ ] Windows installer با Authenticode معتبر امضا و روی دستگاه واقعی نصب/ارتقا شود.
- [ ] Android APK/AAB fingerprint تأییدشده داشته باشد؛ submission/review فروشگاه فقط پس از لغو توقف و جداگانه ثبت شود.
- [ ] macOS DMG با Developer ID امضا و notarize شود و روی Mac واقعی نصب شود.
- [ ] iOS device signing و App Store جداگانه پذیرفته شود.
- [ ] هیچ وضعیت CI، Artifact، Release یا فروشگاهی فراتر از شواهد واقعی «تکمیل‌شده» اعلام نشود.

---

## English summary

- Platform version lines remain independent. Current GitHub Release `all-platforms/v1.1.2` contains Web, Windows, Linux and Android assets.
- The MVP platform workflow is manual-only. `publish_release=false` is the default and produces an artifact only; explicit `true` creates a draft, not an automatic public release.
- macOS universal DMG is now buildable manually. Tauri v2 performs Developer ID signing/notarization only when protected Environment credentials are explicitly provided; real Mac acceptance is still required.
- Windows remains unsigned because Authenticode signing is not implemented in the current workflow.
- Bazaar/Myket/App Store submissions and publication are paused until further notice. GitHub Releases and public downloads remain available.
- Production Sync remains disabled and is outside this release train.