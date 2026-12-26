# مسیر یکپارچه آماده‌سازی انتشار تجاری دفترکار
# DaftarKar Commercial Release Readiness Track

تاریخ بازنگری: 2026-12-27  
مخزن مرجع: `payamsystem/DaftarKar-Private`  
دامنه رسمی: https://psqh.ir/

این سند مسیر انتشار پلتفرم‌ها را هماهنگ می‌کند، اما نسخه‌های مستقل را به‌زور یکسان نمی‌کند. هیچ Release عمومی، ارسال فروشگاهی یا امضای ساختگی از روی Merge انجام نمی‌شود.

## وضعیت و موانع

| کانال | وضعیت ثبت‌شده | کار باقی‌مانده |
|---|---|---|
| Web/PWA | بسته وب در Release جامع `all-platforms/v1.1.2` ثبت شده و استقرار cPanel قبلاً توسط مالک بررسی شده است | پذیرش مجدد artifact دقیق، کنترل دامنه و CSP |
| Windows | نصب‌کننده در Release جامع موجود است | گواهی واقعی Authenticode و آزمون نصب/ارتقا |
| Linux | AppImage و DEB در Release جامع موجودند | پذیرش نصب/ارتقا روی توزیع‌های هدف |
| Android | APK/AAB نسخه 1.1.2 در Release جامع موجود است | تطبیق مجدد artifact، fingerprint، مجوزها و تصاویر واقعی |
| macOS | مسیر ساخت universal DMG در workflow تعریف شده است | Developer ID، notarization و آزمون Mac واقعی |
| iOS | شواهد فعلی به Simulator محدود است | امضا و پذیرش روی دستگاه واقعی |

## سیاست انتشار و کانال‌ها

1. کد انتشار فقط از `main` و با ثبت SHA دقیق خروجی ساخته شود.
2. نسخه پلتفرم‌ها مستقل باقی بماند؛ Web/Desktop و Android بدون بررسی سازگاری و migration هم‌نسخه نمی‌شوند.
3. هر artifact باید checksum و metadata قابل ردیابی داشته باشد.
4. Releaseهای immutable بازنویسی نشوند؛ اصلاح با نسخه جدید انجام شود.
5. Sync در قطار انتشار غیرفعال می‌ماند مگر مجوز مستقل مالک صادر شود.
6. هیچ گواهی خصوصی، keystore یا password در repository، workflow log یا مستندات قرار نگیرد.

## Android — بسته فنی و فهرست فروشگاه

- بسته متن فارسی/انگلیسی در `daftar/marketplace/android/STORE_LISTING.md` نگهداری می‌شود.
- شناسه بسته ثبت‌شده: `ir.daftar.mobile`؛ نسخه مبنای سند: `1.1.2`.
- وب‌سایت و سیاست حریم خصوصی: `https://psqh.ir/` و `https://psqh.ir/privacy/`.
- نام برند محصول Payam System است؛ نام حقوقی/نمایشی ناشر در پنل فروشگاه از مالکیت و مدارک حساب تعیین می‌شود و با تغییر کد اصلاح نمی‌شود.
- متن معرفی، تصاویر و مجوزها باید با همان artifact نهایی که قرار است ارسال شود تطبیق داده شوند.

**توقف ارسال فروشگاهی:** طبق تصمیم مالک در 2026-12-27، هرگونه ارسال، انتشار یا ادامه فرایند انتشار در کافه‌بازار، مایکت و سایر App Storeها برای تمام نسخه‌ها تا اطلاع ثانوی متوقف است. این توقف شامل GitHub Releases و دانلود عمومی GitHub نمی‌شود. این سند صرفاً مواد آماده‌سازی و چک‌لیست آینده را حفظ می‌کند و مجوز ارسال محسوب نمی‌شود.

## Windows و macOS signing

### Windows Authenticode
- گواهی معتبر Payam System باید در GitHub Environment محافظت‌شده نگهداری شود.
- installer با SHA-256 و timestamp امضا و سپس اعتبارسنجی شود.
- بدون گواهی معتبر، artifact باید صریحاً unsigned معرفی شود و Release عمومی متوقف بماند.

### macOS Developer ID و notarization
- Developer ID Application certificate، Team ID و credentialهای notarization باید در Environment امن نگهداری شوند.
- برنامه امضا، notarize، staple و validate شود.
- بدون credential معتبر، خروجی فقط artifact آزمایشی است و نباید توزیع عمومی امضاشده معرفی شود.

## معیار پایان

- [ ] هر artifact از SHA مشخص و با checksum قابل دریافت باشد.
- [ ] Web ZIP با همان artifact روی cPanel پذیرفته شود.
- [ ] Windows installer با Authenticode معتبر امضا و روی دستگاه واقعی نصب/ارتقا شود.
- [ ] Android artifact و fingerprint با داده‌های انتشار تطبیق داده شوند؛ ارسال فروشگاهی همچنان تا اعلام مالک متوقف است.
- [ ] macOS DMG امضا، notarize و روی Mac واقعی نصب شود.
- [ ] وضعیت CI، Artifact، Release و Store فراتر از شواهد واقعی «تکمیل‌شده» اعلام نشود.

## محدودیت‌ها

این سند برنامه و چک‌لیست است، نه مدرک تکمیل انتشار. دسترسی و مالکیت حساب‌های فروشگاهی، گواهی‌های امضا و دستگاه‌های واقعی باید جداگانه فراهم و تأیید شوند. هیچ secret یا داده حساس نباید در GitHub/Jira/Confluence ثبت شود.

---

## English summary

Keep platform release versions independent and build from a traceable main commit. Preserve immutable releases, checksums and metadata. Production Sync remains disabled unless separately approved. Windows/macOS public signing requires real certificates and successful device acceptance. **All app-store submissions and publication activity are paused until further notice; GitHub Releases and public GitHub downloads remain allowed.** This document preserves preparation guidance only and is not authorization to submit an app.


## 2026-12-27 — Manual macOS workflow integration

- `.github/workflows/mvp-platform-release.yml` now has a manually selected `macos` target that builds a universal `aarch64-apple-darwin` + `x86_64-apple-darwin` DMG.
- The workflow remains `workflow_dispatch` only. `publish_release` defaults to `false`; an ordinary build uploads an artifact only and does not create a GitHub Release.
- Apple Developer ID signing/notarization is gated behind the explicit `publish_release=true` selection and protected GitHub Environment `desktop-production-signing`. Missing credentials fail closed before signing/publication.
- A macOS draft release is rejected unless the metadata proves Developer ID signing, notarization acceptance, stapling and validation. A draft is not a published release.
- No workflow was dispatched, no macOS artifact was built, no signing secret was inspected, and no release/tag was created by this change.
- App Store submissions/publication remain paused. GitHub public downloads remain allowed under the existing owner decision.


### Signing implementation detail
- Tauri v2 consumes the Apple signing/notarization environment variables during `tauri build`; the workflow passes Apple secrets only for the explicit macOS `publish_release=true` path.
- The build's verification step checks the resulting `.app` signature, Developer Team ID, Gatekeeper assessment and stapled DMG ticket. Artifact-only mode receives empty Apple credential variables and remains unsigned.
- Windows Authenticode is not implemented by this extraction; the current Windows installer must continue to be described as unsigned.
- Official references: https://v2.tauri.app/reference/environment-variables/ and https://v2.tauri.app/distribute/sign/macos/.

## خلاصه فارسی — وضعیت انتشار تجاری

- ساخت Universal DMG برای macOS به Workflow دستی افزوده شده است؛ اجرای عادی فقط Artifact آزمایشی می‌سازد و انتشار خودکار ندارد.
- امضای Developer ID و notarization فقط با انتخاب صریح `publish_release=true` و Environment محافظت‌شده انجام می‌شود. تا زمان اجرای موفق با گواهی واقعی و پذیرش روی Mac، macOS بسته عمومی قابل دریافت ندارد.
- نصب‌کننده Windows همچنان بدون Authenticode است؛ این تغییر امضای Windows را اضافه نمی‌کند.
- ارسال و انتشار در کافه‌بازار، مایکت و سایر فروشگاه‌ها تا اطلاع ثانوی متوقف است؛ GitHub Releases و دانلود عمومی ادامه دارند.
- هیچ Release، Artifact، Tag یا استقرار cPanel توسط این تغییر ایجاد نشده است.
