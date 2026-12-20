# مسیر یکپارچه آماده‌سازی انتشار تجاری دفتر کار

تاریخ مبنا: 2026-12-20  
مخزن مرجع: `payamsystem/DaftarKar-Private`  
دامنه رسمی: https://psqh.ir/

این سند سه جریان انتشار را در یک مسیر تصمیم‌گیری جمع می‌کند، اما نسخه‌های مستقل پلتفرم را به‌زور یکسان نمی‌کند. هیچ Release عمومی، ارسال فروشگاهی یا امضای ساختگی از روی Merge انجام نمی‌شود.

## وضعیت واقعی مبنا

| کانال | وضعیت قابل اتکا | مانع باقیمانده |
|---|---|---|
| Web/PWA | ZIP وب در Release جامع `all-platforms/v1.1.2` موجود است؛ استقرار cPanel و آزمون‌های قبلی کاربر ثبت شده‌اند | پذیرش مجدد artifact دقیق و کنترل زنده پاسخ‌های دامنه/هدرهای CSP |
| Windows | نصب‌کننده در Release جامع موجود است؛ workflow جدید می‌تواند Authenticode را با گواهی واقعی اعمال و بررسی کند | گواهی Code Signing معتبر Payam System و اجرای موفق مسیر امضا |
| Linux | AppImage و DEB در Release جامع موجودند | پذیرش نصب/ارتقا روی توزیع‌های هدف و artifact دقیق |
| Android | APK/AAB نسخه 1.1.2 در Release جامع و بسته listing فارسی/انگلیسی موجود است؛ workflow بازار امضا و fingerprint را بررسی می‌کند | اجرای مجدد market workflow روی main، تصاویر واقعی، اطلاعات حساب ناشر و submission/review مستقل Bazaar و Myket |
| macOS | مسیر ساخت universal DMG به workflow انتشار اضافه شده است | Developer ID Application certificate، App-specific password، Team ID، notarization موفق و آزمون نصب روی Mac |
| iOS | فقط Simulator قابل اثبات است | خارج از این سه جریان؛ device signing و App Store مسیر جداگانه می‌خواهد |

## گام ۱ — نسخه نامزد و بسته محصول

1. کد فقط از `main` منتشر شود؛ SHA دقیق هر خروجی در `RELEASE-METADATA.txt` ثبت شود.
2. نسخه‌ها مستقل باقی بمانند: Web/desktop فعلاً خط 1.0.0 و Android خط 1.1.2. یکسان‌سازی عدد نسخه بدون migration و بررسی سازگاری انجام نشود.
3. Workflow **MVP platform release** فقط یک پلتفرم را در هر اجرا می‌سازد:
   - Web: نسخه مطابق `package.json` و Tauri config؛ ZIP واحد cPanel شامل `.htaccess` و checksum.
   - Windows: NSIS installer؛ در artifact-only می‌تواند unsigned باشد و metadata صریحاً آن را اعلام می‌کند.
   - Linux: AppImage و DEB.
   - macOS: universal DMG روی macOS runner؛ artifact-only بدون گواهی صرفاً آزمایشی است.
4. هر خروجی باید فایل اصلی، `SHA256SUMS.txt` و `RELEASE-METADATA.txt` داشته باشد.
5. تگ‌های قبلی و Releaseهای immutable بازنویسی نشوند. برای اصلاح، نسخه جدید منتشر شود.
6. Sync در این قطار انتشار غیرفعال می‌ماند؛ هیچ API یا secret آزمایشی فرض نمی‌شود.

## گام ۲ — Android و بازارهای ایرانی

### بسته فنی
- Workflow: `.github/workflows/android-market-release.yml`
- حالت مجاز برای ارسال: `mode=market` روی `main` با Environment محافظت‌شده `android-production-signing`.
- خروجی مورد انتظار: APK و AAB تولیدی، checksum، metadata، fingerprint عمومی گواهی.
- APK و AAB باید با همان گواهی production مورد انتظار امضا شوند؛ keystore موجود را تعویض یا بازتولید نکنید.
- هیچ‌یک از اجرای Debug/test به‌عنوان بسته فروشگاهی معرفی نشود.

### اطلاعات فروشگاه
- متن آماده: [STORE_LISTING.md](../marketplace/android/STORE_LISTING.md)
- شناسه بسته: `ir.daftar.mobile`؛ نسخه مبنا: `1.1.2`.
- وب‌سایت و Privacy Policy: `https://psqh.ir/` و `https://psqh.ir/privacy/`.
- مجوز فعلی: `POST_NOTIFICATIONS`؛ APK فعلی مجوز INTERNET ندارد و Sync شبکه‌ای ارائه نمی‌کند.
- تصاویر باید از نسخه نهایی واقعی گرفته شوند؛ تصویر نمونه یا ساختگی پذیرفته نیست.
- نام برند در اپ «Payam System» است، اما نام ناشر در Bazaar/Myket از مالکیت و مدارک حساب پنل می‌آید. اگر پنل نام شخصی مانند «سجاد» نشان می‌دهد، اصلاح باید توسط مالک حساب در پنل رسمی انجام شود؛ تغییر کد این مورد را حل نمی‌کند.

### ارسال و پذیرش
1. مالک حساب در هر فروشگاه اطلاعات هویتی/حقوقی، نام نمایشی ناشر، ایمیل و تلفن پشتیبانی را تکمیل و تطبیق دهد.
2. privacy URL را در حالت ناشناس و بدون ورود بازبینی کند.
3. screenshots واقعی، دسته‌بندی، قیمت و مناطق انتشار را تعیین کند.
4. APK/AAB همان اجرای market را دریافت و checksum، package ID، versionCode، permission inventory و fingerprint را با پنل تطبیق دهد.
5. ارسال Bazaar و Myket جداگانه انجام شود و نتیجه review هرکدام مستقل ثبت گردد. ایجاد GitHub Release به‌معنی ارسال یا تأیید فروشگاه نیست.

## گام ۳ — امضای Windows و macOS

### Windows Authenticode
در GitHub Environment با نام `desktop-production-signing` این secrets را ثبت کنید:
- `DAFTARKAR_WINDOWS_CERTIFICATE_BASE64`: فایل PFX واقعی، Base64 شده.
- `DAFTARKAR_WINDOWS_CERTIFICATE_PASSWORD`: رمز PFX.

Workflow گواهی را موقتاً روی runner وارد می‌کند، installerهای EXE را با SHA-256 و timestamp امضا می‌کند و با SignTool اعتبارسنجی می‌کند. فایل موقت گواهی پس از کار حذف می‌شود. در نبود گواهی، artifact-only خروجی unsigned و metadata شفاف می‌دهد؛ اما ساخت Draft/Release عمومی متوقف می‌شود.

### macOS Developer ID و notarization
در همان Environment این secrets را ثبت کنید:
- `DAFTARKAR_APPLE_CERTIFICATE`: گواهی Developer ID Application به‌صورت Base64.
- `DAFTARKAR_APPLE_CERTIFICATE_PASSWORD`
- `DAFTARKAR_APPLE_SIGNING_IDENTITY`
- `DAFTARKAR_APPLE_ID`
- `DAFTARKAR_APPLE_APP_SPECIFIC_PASSWORD`
- `DAFTARKAR_APPLE_TEAM_ID`

Workflow روی macOS universal DMG می‌سازد، امضای برنامه را بررسی می‌کند، DMG را با `notarytool` ارسال می‌کند و پس از پذیرش، ticket را staple و validate می‌کند. نبود هر credential باعث می‌شود artifact-only unsigned بماند؛ Draft/Release عمومی fail-closed است.

### محافظت
- Environment `desktop-production-signing` را با Required reviewers و محدودیت branch روی `main` محافظت کنید.
- Environment `desktop-build` برای buildهای artifact-only بدون secrets استفاده می‌شود.
- هیچ گواهی خصوصی، PFX، keystore یا password در repository، workflow log، issue یا سند ثبت نشود.
- خرید/تمدید گواهی یا حساب Developer باید به نام مالک واقعی و با کنترل مستقیم او باشد؛ این کار از داخل GitHub قابل جعل یا تکمیل نیست.

## معیار پایان این سه جریان

- [ ] نسخه نامزد هر پلتفرم از SHA مشخص و با checksum قابل دریافت تولید شده باشد.
- [ ] Web ZIP روی cPanel با همان artifact تست شده باشد.
- [ ] Windows installer با Authenticode معتبر امضا و روی دستگاه واقعی نصب/ارتقا شده باشد.
- [ ] Android APK/AAB تولیدی fingerprint تأییدشده داشته باشد و هر دو فروشگاه نتیجه submission/review مشخص داشته باشند.
- [ ] macOS DMG با Developer ID امضا، notarize و روی Mac واقعی نصب شده باشد.
- [ ] هیچ وضعیت CI، Artifact، Release یا فروشگاهی فراتر از شواهد واقعی «تکمیل‌شده» اعلام نشود.

**محدودیت بیرونی:** تا زمانی که گواهی Windows، حساب/گواهی Apple و دسترسی مالک حساب‌های Bazaar/Myket فراهم نباشد، این مسیر از نظر فنی آماده است اما توزیع تجاری آن کانال‌ها تکمیل‌شده محسوب نمی‌شود.
