# وضعیت واقعی پروژه DaftarKar

- تاریخ بازبینی: 2026-12-12
- مخزن مرجع: payamsystem/DaftarKar-Private
- شاخه پایدار: `main` — HEAD زنده هنگام بازبینی: `62c092b7bc17515d575b6466203dc4ef80baaef7`
- شاخه تغییرات هویت و مجوز: `branding/payamsystem-license-transition` — PR #25 باز و Draft؛ HEAD پیش از این commit: `88c49630ed93e9182b1dbccfbf7c1dbdac7ab2c6`. تغییرات این PR هنوز در main اعمال نشده‌اند و مجوز main همچنان MIT است.
- مبنای ممیزی فنی قبلی: commit `e74fd33f3118e1ed90b38ca4f929144d935e76e5` و Run #290 / `48963309593`. این شناسه‌ها مبنای ممیزی‌اند، نه HEAD فعلی main.
- وضعیت کلی: Web، Windows و Linux Release رسمی دارند؛ Android هنوز Release عمومی مستقل تأییدشده ندارد؛ macOS unsigned/notarized و iOS Simulator-only هستند؛ Sync شبکه‌ای و Backend عملیاتی وجود ندارند.
- اجرای خودکار PR: در آخرین بررسی Run #311 روی commit قبلی in_progress و Run #312 روی HEAD قبلی pending بودند. این اجراها خودکار بر اثر push به PR ایجاد شدند؛ تست یا build دستی جدیدی از طرف این بازبینی آغاز نشده است.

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
| HEAD زنده main هنگام بازبینی | 62c092b7bc17515d575b6466203dc4ef80baaef7 |
| شاخه‌های موجود | ۴ شاخه در snapshot این سند: main، audit/privacy-policy-platforms، branding/payamsystem-license-transition، docs/privacy-policy-cross-platform |
| شاخه‌های قدیمی حذف‌شده | ۸ شاخه پس از مقایسه محتوا با main حذف شدند؛ حذف ref باعث حذف commitهای قابل‌دسترسی از main نشده است |
| PRهای باز | PR #25 باز و Draft؛ شاخه branding/payamsystem-license-transition به main |
| upstream قدیمی | Tigerir43/DaftarKar؛ هیچ تغییری به آن ارسال نمی‌شود |

ممیزی محتوایی شاخه‌های قدیمی در BRANCH_AUDIT_2026-12-12.md ثبت شده است. در بازبینی زنده 2026-12-12، هشت شاخه بدون commit اختصاصی پس از مقایسه با main حذف شدند. شاخه audit/privacy-policy-platforms به‌دلیل سه commit اختصاصی حفظ شده و تغییرات منتخب آن در PR #26 بازبینی می‌شوند. شاخه branding/payamsystem-license-transition میزبان PR #25 است؛ docs/privacy-policy-cross-platform میزبان PR #26 است. هیچ‌یک از این PRها هنوز ادغام نشده‌اند.

## 3. CI و وضعیت اجرای Linux

### آخرین اجرای زنده هنگام snapshot

- آخرین commit کد در snapshot: `34971e2c49df69013c5999fcf7b08f61cb0e189d`؛ Run #289 / `48959717938` برای همین SHA با نتیجه success کامل شد.
- در Run #289، typecheck، AST import audit، ممیزی AST دسترسی‌های Dexie، lint، تست‌های واحد، Browser E2E دسکتاپ/موبایل، Web build و ZIP واحد cPanel موفق شدند؛ Windows install/upgrade E2E، Linux AppImage/DEB و Debian smoke test، Android APK/emulator، macOS DMG و iOS Simulator نیز موفق شدند.
- Run #284 / 48957125177 برای commit `7332c47d042c51f1cafad6ba0bca65657149f339` با نتیجه success کامل شد؛ اعتبارسنجی مستندات موفق بود.
- Run #281 / 48956301623 در 2026-12-12 با نتیجه success کامل شد؛ docs-only validation موفق بود.
- Run #280 در 2026-12-12 با نتیجه success کامل شد.
- Classifier و Shared checks موفق شدند.
- Linux desktop (AppImage + Debian) موفق شد؛ بسته‌ها ساخته شدند و Debian smoke test موفق بود.
- Run #289 تمام buildهای پلتفرمی را موفق گذراند؛ Job انتشار در همین Run عمداً Skip شد و Release جدیدی ایجاد نکرد.
- سایر پلتفرم‌ها skip شدند، چون فقط Linux انتخاب شده بود.
- Run #271 همچنان یک اجرای قدیمی و لغوشده پیش از build است؛ Run #280 اجرای نهایی موفق است.

مالک ثبت secret مخزن RELEASE_TOKEN را تأیید کرده است. کارکرد آن در Run #280 با انتشار موفق Linux اثبات شد.

### سابقه نزدیک CI

| Run | نتیجه | شواهد |
|---|---|---|
| #289 / 48959717938 | success | commit `34971e2c49df69013c5999fcf7b08f61cb0e189d`؛ shared checks و buildهای Web، Windows، Linux، Android، macOS و iOS Simulator موفق؛ انتشار Skip |
| #284 / 48957125177 | success | docs-only؛ commit `7332c47d042c51f1cafad6ba0bca65657149f339`؛ classifier و shared validation موفق |
| #280 / 48955138268 | success | workflow_dispatch برای Linux؛ build، Debian smoke test و Release موفق |

## 4. انتشار پلتفرم‌ها

### Web
- `web/v1.0.0` منتشر شده است.
- بسته‌بندی CI اکنون ZIP واحد قابل آپلود روی cPanel را می‌سازد و محتوای آن را بررسی می‌کند.
- Run #287 ساخت ZIP را با موفقیت اعتبارسنجی کرد؛ این نتیجه به‌تنهایی به معنی انتشار نسخه جدید یا آپلود روی دامنه نیست.
- Release فعلی Web طبق بررسی قبلی immutable نبود؛ برای نسخه بعدی باید immutability پیش از انتشار دوباره بررسی شود.

### Windows
- `windows/v1.0.0` منتشر شده است؛ در Run #289 نصب بی‌صدا، packaged-app E2E، upgrade روی نصب قبلی و حفظ داده موفق بود.
- آزمون دستی روی دستگاه مالک و بسته MSIX فروشگاهی هنوز ثبت نشده است.

### Linux
- `linux/v1.0.0` منتشر شده است؛ AppImage و DEB ساخته شدند و Debian smoke test موفق بود.
- کاربر نصب واقعی، ایجاد یادداشت و ماندگاری آن پس از بستن کامل و اجرای مجدد را تأیید کرده است.
- توزیع، نسخه سیستم‌عامل و نوع بسته‌ای که کاربر نصب کرده هنوز ثبت نشده‌اند؛ تست upgrade و compatibility چند توزیع باقی است.

### Android
- APK و emulator CI در Run #289 موفق؛ نسخه 1.1.2، شناسه `ir.daftar.mobile`، `minSdk=24` و `targetSdk=37`.
- workflow در صورت نبودن signing secrets می‌تواند APK را با Debug Key بسازد؛ نتیجه success به‌تنهایی اثبات امضای production نیست.
- Release عمومی فقط پس از اثبات signing production مجاز است.

### macOS
- Universal DMG در CI ساخته شده؛ unsigned و بدون notarization است.
- برای نصب قابل اعتماد روی دستگاه‌های دیگر، signing و notarization واقعی لازم است.

### iOS
- build/install/launch روی Simulator موفق است.
- Simulator build، IPA واقعی یا انتشار TestFlight/App Store نیست؛ signing دستگاه واقعی باقی است.

## 5. ممیزی ماژولار

- AST import graph در CI موفق است و unresolved local import یا runtime cycle ثبت نشده است.
- ابزار AST دسترسی Dexie در Run #290 با موفقیت اجرا شد: ۱۶۱ فایل TS/TSX، ۳۰ جدول شناسایی‌شده، صفر متد ناشناخته و صفر خطای parse.
- ابزار ۳۳ مورد dynamic/indexed access را برای بازبینی گزارش کرد؛ بررسی سورس نشان داد بسیاری از آن‌ها به مجموعه‌های محدود `DATA_TABLES`، `SYNCED`، `TrashTable` و نگاشت `REFERENCES` وابسته‌اند. ابزار هنوز این bounded accessها را به‌طور خودکار از dynamic نامحدود جدا نمی‌کند.
- در Run #290، Shared checks، lint، تست‌های واحد، Browser E2E، Web build/ZIP و Windows/Linux/macOS build موفق شدند؛ iOS Simulator، Android emulator و Release job لغو شدند. این Run را نباید سبز کامل همه پلتفرم‌ها دانست.
- این اسکن، مالکیت داده یا read/write consumerها را به‌تنهایی اثبات نمی‌کند.
- write مستقیم وضعیت اعلان‌ها از `Overlays.tsx` به `services/notificationState.ts` منتقل شده و Run #287 موفق است.
- `notification_state` مصرف فعال دارد؛ read از Store و write از Service است. تناقض Device Local در Sync در برابر قابل‌انتقال بودن در Backup هنوز تصمیم‌گیری نشده است.
- مسیر reset در `Settings.tsx`، `wipeAllData()` و سپس `ensureDefaults(getDb())` را در دو مرز commit اجرا می‌کند؛ failure/recovery این مسیر باید در ممیزی و تست جداگانه پوشش داده شود.
- مرز Backup compatibility version با Dexie schema version تعیین تکلیف نشده است.
- Essential/Optional، شناسه‌های ماژول و قرارداد Registry تصویب نهایی نشده‌اند.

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


## 8. ممیزی فنی آمادگی فروشگاه‌ها — Snapshot 2026-12-12

مبنای بررسی کد: HEAD `34971e2c49df69013c5999fcf7b08f61cb0e189d` و Run [48959717938](https://github.com/payamsystem/DaftarKar-Private/actions/runs/48959717938). تمام buildهای پلتفرمی موفق شدند؛ Job انتشار Skip شد، بنابراین Release جدیدی از این Run نتیجه نمی‌شود.

### یافته‌های فنی
- [x] Package/versionهای پایه از سورس خوانده شدند: Tauri desktop `ir.daftar.desktop` نسخه `1.0.0`؛ Android `ir.daftar.mobile` نسخه `1.1.2`؛ package.json نسخه `1.0.0`.
- [x] Tauri CSP پایه تعریف شده و capability دسکتاپ فقط `core:default` را اعطا می‌کند.
- [x] Android capability جداگانه دارد و مجوزهای اعلان را محدود می‌کند.
- [ ] `src/pages/about/Privacy.tsx` مقدار `POLICY_UPDATED='2026-10-16'` دارد و متن را صریحاً بر مبنای Android معرفی می‌کند؛ برای Web/Desktop و Store declarations کافی نیست.
- [ ] ممیزی نهایی تمام مجوزهای npm/Cargo و دارایی‌ها، SBOM و THIRD_PARTY_NOTICES در این بررسی تأیید نشد.
- [ ] SHA دقیق build نصب‌شده روی دامنه آزمایشی یا دستگاه Linux با Release تطبیق داده نشده است.
- [x] Sync شبکه‌ای چنددستگاهی وجود ندارد؛ انتقال بین نصب‌ها فعلاً Backup/Restore است.

### وضعیت مقصدها
| مقصد | شواهد موجود | مانع/کار باز |
|---|---|---|
| Web/cPanel | Web build و ZIP واحد cPanel در Run #289 موفق؛ آزمون پایه دامنه قبلاً توسط کاربر انجام شده | تطبیق SHA استقرار، privacy URL، صفحات پشتیبانی و immutability انتشار بعدی |
| Windows | windows/v1.0.0؛ Run #289 نصب/ارتقا E2E با حفظ داده موفق | آزمون دستی مالک؛ MSIX فروشگاهی موجود نیست |
| Linux | linux/v1.0.0؛ AppImage/DEB و Debian smoke test موفق؛ نصب و persistence واقعی کاربر تأیید | ثبت دقیق distro/package، upgrade/rollback؛ Flathub و Snap آماده نیستند |
| کافه‌بازار | APK و Emulator CI موفق | production signing، ناشر و submission |
| مایکت | APK و Emulator CI موفق | production signing، حساب ناشر و submission |
| Google Play | targetSdk=37، package مشخص، APK و Emulator CI موفق | AAB، Play App Signing، verification، Data Safety، Financial Features declaration و در صورت شمول closed test |
| Microsoft Store | Windows installer و E2E موفق | MSIX، Package identity و Partner Center |
| Flathub | AppImage/DEB | Flatpak manifest، AppStream، desktop metadata، source/offline build، human review و AI policy |
| Snap Store | AppImage/DEB | snapcraft.yaml، confinement review، حساب Snapcraft و submission |
| macOS direct | Universal DMG در Run #289 ساخته شد | Developer ID، Hardened Runtime، notarization و Gatekeeper verification |
| Mac App Store | DMG build موجود | App Sandbox، entitlements و package فروشگاهی |
| iOS App Store | Simulator build/install/launch موفق | IPA واقعی، Apple Team، signing/provisioning، device test و TestFlight |

### چک‌لیست مشترک اجرایی
- [ ] سیاست حریم خصوصی عمومی HTTPS و پشتیبانی/تماس توسعه‌دهنده منتشر و متن درون‌برنامه‌ای با رفتار هر پلتفرم همسان شود.
- [ ] screenshots، icon، توضیحات، رده‌بندی سنی، دسته‌بندی و metadata فارسی/انگلیسی آماده شوند.
- [ ] SBOM و فهرست مجوزهای مستقیم/غیرمستقیم npm و Cargo تکمیل؛ فونت‌ها و دارایی‌ها در notices ثبت شوند.
- [ ] پیشنهاد AGPL-3.0-or-later برای کد متعلق به پروژه در PR #25 قرار دارد، اما هنوز در main اعمال نشده است؛ ممیزی مجوزهای ثالث و SBOM کامل همچنان باز است.
- [ ] ادعاهای مالی دقیق باشند؛ ابزار ثبت سوابق است، نه ارائه‌دهنده خدمات بانکی/انتقال پول/وام/سرمایه‌گذاری.
- [ ] هیچ listing وعده Sync خودکار ندهد.
- [ ] برای هر artifact، source SHA، version، signing identity، SHA-256 و نتیجه نصب/ارتقا ثبت شود.

### چک‌لیست مقصدها

#### کافه‌بازار
- [ ] تکمیل حساب توسعه‌دهنده و اطلاعات ناشر؛ کنترل هزینه/شرایط جاری در پنل رسمی.
- [ ] APK production-signed و تطبیق fingerprint گواهی با کلید ثابت پروژه.
- [ ] کنترل package/version/permissions، نصب روی نسخه قبلی و حفظ داده.
- [ ] آیکون، screenshots، توضیح فارسی، دسته‌بندی، privacy URL و پشتیبانی.
- [ ] بررسی شرایط جاری IAP پیش از فروش دیجیتال.
- وضعیت: APK/Emulator موفق؛ امضای production و پذیرش فروشگاه اثبات نشده.

#### مایکت
- [ ] ثبت‌نام ناشر، تکمیل اطلاعات هویتی/آدرس و تأیید تلفن.
- [ ] تأیید package ID و بارگذاری APK production-signed.
- [ ] بررسی مجوزهای حداقلی، privacy URL و مالکیت فکری؛ مدرک اجازه در صورت درخواست آماده باشد.
- [ ] فروش اشتراک/قابلیت دیجیتال از IAP مایکت انجام شود.
- وضعیت: APK/Emulator موفق؛ حساب ناشر و امضای production اثبات نشده.

#### Google Play
- [ ] ساخت AAB با upload key و فعال‌سازی Play App Signing؛ APK جای AAB نیست.
- [ ] تأیید package/developer identity و Target API جاری؛ سورس فعلی targetSdk=37 است.
- [ ] Privacy Policy، Data Safety، App Content، content rating و Financial Features declaration.
- [ ] برای حساب شخصی مشمول: Closed Test با حداقل ۱۲ تستر برای ۱۴ روز متوالی و سپس درخواست Production Access.
- [ ] رعایت Play Billing برای فروش دیجیتال.
- وضعیت: AAB، signing production، فرم‌های کنسول و در صورت شمول closed test تأیید نشده‌اند.

#### Microsoft Store
- [ ] مسیر پیشنهادی MSIX است؛ Tauri فعلی فقط NSIS تولید می‌کند.
- [ ] افزودن MSIX به‌صورت target مستقل؛ NSIS موجود حفظ شود.
- [ ] تست نصب، upgrade، uninstall/data retention، Package identity و Partner Center.
- [ ] تکمیل listing، screenshots، age rating و privacy/support links.
- وضعیت: installer موجود و E2E موفق؛ MSIX و submission موجود نیست.

#### Flathub
- [ ] تعیین maintainer انسانی و بازبینی سیاست جاری Flathub.
- [ ] Flatpak manifest، AppStream metainfo، desktop file، icon و metadata.
- [ ] build از سورس، بدون network و بدون باینری prebuilt؛ بررسی XDG Portals و permissions.
- [ ] تکمیل ترجمه و metadata انگلیسی.
- [ ] افشای میزان استفاده از AI طبق سیاست Flathub؛ manifest نباید AI-generated/AI-assisted باشد و submission/review باید انسانی باشد.
- وضعیت: Flatpak manifest و submission اثبات نشده‌اند.

#### Snap Store
- [ ] snapcraft.yaml، نام بسته و confinement حداقلی.
- [ ] نصب/اجرا/upgrade روی Ubuntu؛ classic confinement بدون تأیید قبلی نباشد.
- [ ] حساب Snapcraft و listing/channel.
- وضعیت: Snap package و submission اثبات نشده‌اند.

#### iOS App Store
- [ ] Apple Developer Program، Team، Bundle ID، certificates و provisioning profile.
- [ ] archive/export واقعی IPA؛ Simulator artifact قابل ارسال نیست.
- [ ] نصب روی iPhone واقعی و سپس TestFlight.
- [ ] App Store Connect، screenshots، age rating، Privacy Nutrition Labels، privacy policy و export compliance.
- [ ] Review Notes مرز bookkeeping با خدمات مالی تحت مجوز را روشن کند؛ ریسک Guideline 3.2.1(viii) ارزیابی شود.
- وضعیت: Simulator موفق؛ IPA/TestFlight موجود نیست.

#### macOS
- [ ] توزیع مستقیم: Developer ID، Hardened Runtime، entitlements، notarization و stapling؛ Gatekeeper روی Mac واقعی.
- [ ] Mac App Store: مسیر مستقل App Sandbox، entitlements، signing و App Store Connect؛ DMG جایگزین package فروشگاه نیست.
- [ ] listing، screenshots، privacy/support و Review Notes.
- وضعیت: DMG unsigned/notarized؛ مسیر sandboxed فروشگاه موجود نیست.

### ترتیب اجرا
1. Privacy policy، SBOM/license inventory، مالکیت فکری و محتوای فروشگاه‌ها.
2. اثبات production signing اندروید؛ سپس کافه‌بازار و مایکت.
3. AAB/Play App Signing و Google Play Console.
4. MSIX برای Microsoft Store.
5. Flathub با بازبینی انسانی سیاست AI، سپس Snap.
6. macOS signing/notarization یا Mac App Store؛ سپس iOS IPA/TestFlight/App Store.

**محدوده:** این مرحله فقط مستندات را تغییر می‌دهد؛ کد، تنظیمات پلتفرم، نسخه‌ها، tagها و artifactهای منتشرشده بازسازی یا دست‌کاری نشده‌اند.


## 9. افزوده ممیزی حریم خصوصی و دامنه توسعه‌دهنده — 2026-12-12

- HEAD مبنای ممیزی پیش از ثبت افزوده‌ها: 72dad25934084b5a0f3815c6562d9dc95530c653.
- Run #293 / 48965976285 برای HEAD فعلی با نتیجه success پایان یافت؛ Shared checks و Web E2E/build موفق بودند. Android APK، Windows، Linux، macOS، iOS Simulator و Release در این اجرای docs-only همگی Skip شدند؛ بنابراین این Run تأیید تازه‌ای برای build پلتفرم‌ها نیست.
- Backup کامل JSON از تمام جدول‌های DATA_TABLES تهیه می‌شود؛ داده‌های مالی، مشتری و پروژه را شامل می‌شود و رمزگذاری نشده است. CSV نیز plaintext است.
- Web/PWA برای دریافت و به‌روزرسانی فایل‌های برنامه به میزبان درخواست می‌فرستد و Workbox فایل‌های ثابت را cache می‌کند. ارسال داده‌های تجاری به Backend در سورس بررسی‌شده دیده نشد، اما امکان ثبت technical request logs توسط میزبان باید در Privacy توضیح داده شود.
- Windows از native save dialog، Android/iOS از system document picker و Web از browser download برای خروجی استفاده می‌کنند؛ مقصدهای ابری انتخاب‌شده توسط کاربر سرویس ثالث محسوب می‌شوند.
- Desktop CSP به self/IPC محدود است و capability پیش‌فرض فقط core:default است. Android release INTERNET permission ندارد؛ debug live reload ممکن است مجوز را اضافه کند. Android system cloud backup/device transfer خاموش است.
- اعلان Android محلی و opt-in است؛ Web/Desktop از Notification API مرورگر استفاده می‌کنند و زمان‌بندی پس‌زمینه در آن‌ها پیاده نشده است. Logger محلی در حافظه/console می‌نویسد و remote crash reporting در سورس بررسی‌شده دیده نشد.
- iOS هنوز Simulator-only است؛ permission/entitlement و رفتار واقعی روی دستگاه تأیید نشده است.
- Privacy.tsx همچنان Android-specific و دارای تاریخ 2026-10-16 است؛ About.tsx نیز ادعای کلی «فقط روی همین دستگاه» و «بدون هیچ سرور» دارد. هر دو باید پیش از استفاده به‌عنوان متن مشترک اصلاح شوند.
- مالک اعلام کرده دامنه متعلق به او psqh.ir است و بخش DaftarKar را روی آن ایجاد خواهد کرد. در شاخه branding/payamsystem-license-transition، مقدار توسعه‌دهنده و تست‌های وابسته به psqh.ir تغییر کرده‌اند؛ این تغییر تا زمان بررسی و ادغام PR شماره 25 در main مؤثر نیست.
- URL عمومی Privacy Policy هنوز منتشر و قابل دسترس بودن آن تأیید نشده است. مالکیت دامنه به‌تنهایی اثبات وجود صفحه Privacy نیست.

### اولویت بعدی
1. اصلاح دامنه توسعه‌دهنده در سورس و تمام تست‌های وابسته.
2. بازنویسی یکپارچه About/Privacy با تفکیک پلتفرم‌ها و disclosure مربوط به میزبان Web.
3. انتشار و بررسی عمومی Privacy Policy روی psqh.ir.
4. تکمیل SBOM/license inventory و نگاشت دقیق هر Store form.
5. سپس شروع مرحله تست با عبارت تأییدشده مالک؛ در این مرحله هنوز هیچ build یا Release جدیدی لازم نیست.

## تصحیح وضعیت زنده و رفع تعارض گزارش‌ها — 2026-12-12

این الحاقیه بر هر عبارت قدیمی‌تر همین سند که وضعیت انتشار Web، Windows یا Linux را متفاوت اعلام می‌کند اولویت دارد. فهرست Releaseهای واقعی GitHub و metadata آن‌ها دوباره بررسی شد:

| پلتفرم | Release زنده | Source commit | immutable |
|---|---|---|---|
| Web | [web/v1.0.0](https://github.com/payamsystem/DaftarKar-Private/releases/tag/web/v1.0.0) | 92d11e53ea0cd3030667f24cef9058682f81f813 | خیر |
| Windows | [windows/v1.0.0](https://github.com/payamsystem/DaftarKar-Private/releases/tag/windows/v1.0.0) | ba1ee57bb621fe0a8c9660aab5cc9bceffe7ee09 | بله |
| Linux | [linux/v1.0.0](https://github.com/payamsystem/DaftarKar-Private/releases/tag/linux/v1.0.0) | ba1ee57bb621fe0a8c9660aab5cc9bceffe7ee09 | بله |

- ادعاهای قدیمی‌تر درباره شکست انتشار Linux با 403 یا نبود Release رسمی Linux، فقط تاریخچه تلاش‌های قبلی هستند؛ اکنون Linux v1.0.0 منتشر شده است. منشأ آن Run #280 / 48955138268 است.
- Windows v1.0.0 و Linux v1.0.0 immutable هستند؛ Web v1.0.0 immutable نیست. برای انتشار بعدی Web، immutability باید پیشاپیش فعال و پس از انتشار از API بررسی شود.
- ZIP وب مخصوص cPanel در Run #289 / 48959717938 اعتبارسنجی شده است. این نتیجه نه انتشار نسخه جدید Web است و نه اثبات استقرار همان SHA روی دامنه کاربر.
- Android هنوز Release عمومی اثبات‌شده در فهرست Releaseهای مخزن ندارد؛ production signing همچنان پیش‌شرط انتشار است.
- macOS خروجی unsigned/notarized ندارد و iOS فقط Simulator است؛ هیچ‌کدام را نباید انتشار عمومی قابل نصب معرفی کرد.
- شناسه‌های تاریخی 72dad... و de900... مربوط به snapshotهای قبلی‌اند و نباید به‌عنوان HEAD زنده فعلی نقل شوند. HEAD زنده main هنگام این بازبینی 62c092b7bc17515d575b6466203dc4ef80baaef7 و HEAD شاخه PR پیش از commit مستنداتی 88c49630ed93e9182b1dbccfbf7c1dbdac7ab2c6 بود.
- وضعیت PR شماره 25 در زمان این بازبینی: Open و Draft، از شاخه branding/payamsystem-license-transition به main؛ هنوز Merge نشده است. مجوز شاخه اصلی همچنان MIT است. پیشنهاد AGPL-3.0-or-later و هویت Payam System هنوز در انتظار بررسی و ادغام PR است.
- این بازبینی مستندات و metadata را بررسی کرده است؛ تست، build، CI، merge یا انتشار جدیدی اجرا نشده است.