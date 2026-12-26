# CURRENT RELEASE POLICY — 2026-12-18

این بخش مرجع فعلی است؛ snapshotهای پایین‌تر برای تاریخچه حفظ شده‌اند.

## Unified Release
- GitHub Release all-platforms/v1.1.2 در 2026-12-18 منتشر و immutable است: https://github.com/payamsystem/DaftarKar-Private/releases/tag/all-platforms/v1.1.2
- مخزن public است؛ Release برای عموم قابل مشاهده است.
- 16 asset: Android APK/AAB و checksum/metadata، Windows installer، Linux AppImage/DEB، Web ZIP و metadata/checksum.
- نسخه‌ها: Android 1.1.2؛ Web/Windows/Linux 1.0.0.
- نام asset ویندوز _1.0.0_x64-setup.exe است و به‌علت immutable بودن قابل اصلاح نیست؛ نام‌گذاری در workflow انتشار بعدی باید اصلاح شود.
- Windows Authenticode تأیید نشده؛ macOS/iOS در Release نیستند. GitHub Release معادل پذیرش Bazaar/Myket/Google Play نیست.

## Active release workflows
- .github/workflows/mvp-platform-release.yml: اجرای دستی و انتخاب یک پلتفرم Web/Windows/Linux؛ artifact-only پیش‌فرض، Draft فقط با انتخاب صریح.
- .github/workflows/android-market-release.yml: بسته بازار Android؛ امضای production در Environment محافظت‌شده و بررسی APK/AAB؛ submission فروشگاهی دستی است.
- .github/workflows/android-draft-from-artifact.yml: Draft از Artifact قبلی Android بدون rebuild.
- .github/workflows/unified-all-platforms-release.yml: تجمیع tagهای android/v1.1.2، windows/v1.0.0، linux/v1.0.0 و web/v1.0.0 در Release جامع.
- push/merge عادی نباید Release عمومی بسازد. Build انتخابی و Full Release فقط با قصد صریح.
- Release منتشرشده immutable است؛ tag و asset را بازنویسی نکنید. اصلاح خطا با نسخه/tag جدید.

## Mandatory gates for future releases
1. Privacy Policy عمومی و لینک قابل دسترس در محصول/فروشگاه.
2. dependency/license audit، SBOM، THIRD_PARTY_NOTICES و provenance.
3. Android package identity، permissions، signature، fingerprint و checksum؛ هیچ secret/keystore در repo/log/chat.
4. response headers زنده psqh.ir/cPanel؛ CSP ابتدا Report-Only و سپس Enforce.
5. Windows Authenticode فقط پس از تهیه و اعتبارسنجی گواهی واقعی.
6. برای هر فروشگاه listing، screenshots، privacy disclosures، developer identity، version code و نتیجه review جداگانه.
7. Apple signing، notarization/entitlements و تست دستگاه واقعی؛ Simulator کافی نیست.

## State vocabulary
Implemented ≠ CI-verified ≠ built ≠ installed/tested ≠ released ≠ accepted by a store.
Source SHA و checksum هر artifact باید مشخص باشد. Artifact منقضی را از تاریخچه موفقیت فرض نکنید. Full Release فقط وقتی تمام source tags و artifactها آماده‌اند.

---

> **Current delivery snapshot — 2026-12-18 (after PR #80 merge):**
>
> - Current `main`: `3b52d8ab7ef589d0948eb8fd3552f59c4b67555c`.
> - GitHub Releases API returned an empty list; no formal GitHub Release or platform artifact has been created by the new workflows yet.
> - Active workflows: `android-gradle-audit.yml`, `android-market-release.yml`, `backup-kdf-benchmark.yml`, `dependency-audit.yml`, `mvp-platform-release.yml`, `sbom.yml`, `shared-validation.yml`, and `web-csp-artifact.yml`.
> - `mvp-platform-release.yml` is manual and builds exactly one selected platform (Web, Windows or Linux). Default is artifact-only; `publish_release=true` creates a draft release.
> - Web ZIP includes `.htaccess`, an inner file manifest and outer SHA-256 metadata. Linux builds AppImage and DEB. Windows builds NSIS; it is not Authenticode-signed and must not be presented as signed software.
> - `android-market-release.yml` keeps test and market modes separate. Market mode requires the protected production signing environment, verifies APK/AAB signatures and checksums, and can optionally create an Android draft release. Bazaar/Myket/store submission remains a separate manual step.
> - No macOS or iOS release workflow exists yet; these remain Phase 2.
> - Configured versions: package/Tauri Web+desktop `1.0.0`; Android `1.1.2`. Version lines remain independent.
> - No platform build or release runs on ordinary push/PR. Select exactly one platform through Actions. Draft releases are not public until reviewed and manually published; tags are checked for prior existence and treated as immutable.
>
> **Run instructions:**
> - Web/Windows/Linux: GitHub Actions → **MVP platform release** → Run workflow → branch `main` → select one platform → version `1.0.0` → keep `publish_release=false` for artifact-only validation. Set it to `true` only when a draft GitHub Release is wanted.
> - Android: GitHub Actions → **Android market package** → mode `market`; keep `publish_release=false` for artifact-only validation or set it to `true` to create a draft from verified production-signed APK/AAB. Production environment approval may apply.
> - Draft release publication and marketplace submission are separate manual actions.
>
>---


# سیاست شاخه توسعه و نسخه‌های مستقل پلتفرم


> **Snapshot اصلاح‌شده — 2026-12-14:**
>
> - خط مبنای main: `ecf3cef6e609f7ee61a53d72cf738eb021c9d335`.
> - API زنده GitHub در زمان بررسی: Releases خالی و Actions artifacts برابر صفر.
> - در درخت `.github/workflows` روی main فقط سه فایل `dependency-audit.yml`، `security-dependency-remediation.yml` و `shared-validation.yml` وجود دارد. `.github/workflows/daftar.yml` و workflow انتشار پلتفرمی در این شاخه موجود نیستند؛ ارجاعات پایین‌تر به آن‌ها و Runهای تاریخی باید به‌عنوان سوابق قدیمی خوانده شوند، نه قابلیت فعال فعلی.
> - نسخه‌ها: Web/desktop اصلی 1.0.0؛ Android/iOS 1.1.2. این استقلال نسخه‌ها حفظ می‌شود.
> - Android بدون keystore به debug signing fallback دارد؛ هر مسیر انتشار باید production signing را اجباری کند و در نبود آن fail شود.
> - iOS در مستندات فقط Simulator build را اثبات می‌کند؛ IPA دستگاه واقعی و امضای قابل انتشار اثبات نشده‌اند.
> - هدف جاری انتشار ایرانی است؛ بازار/مایکت، سیب‌اپ/سیبچه و وب‌سایت رسمی. انتشار بین‌المللی در فاز آینده است.
> - برای وضعیت و معیارهای پذیرش به [گزارش آمادگی مارکت ایرانی](IRAN_MARKET_RELEASE_READINESS_2026-12-14.md) مراجعه شود.
>
> هر بخش قدیمی‌تر این سند که با این snapshot تعارض دارد، تاریخی تلقی شود و مبنای تصمیم انتشار نباشد.


## وضعیت زنده پس از پاک‌سازی — 2026-12-13

- مخزن فعلی هیچ Tag، GitHub Release یا Artifact پلتفرمی ندارد.
- تنها Workflow فعال `.github/workflows/shared-validation.yml` است؛ این Workflow فقط اعتبارسنجی مشترک Linux را اجرا می‌کند و بسته نصبی نمی‌سازد.
- Workflowهای ساخت/انتشار مستقل Web، Windows، Linux، Android، macOS و iOS هنوز بازسازی نشده‌اند.
- بخش‌های پایین‌تر این سند، سوابق و طراحی تاریخی فرایندهای قبلی‌اند؛ وجود توضیح آن‌ها به معنی وجود Workflow یا Artifact در مخزن فعلی نیست.


## تصمیم قطعی

- تنها شاخه دائمی توسعه و مرجع کد، `main` است.
- کد برنامه بین پلتفرم‌ها مشترک می‌ماند؛ برای Windows، Linux، Android، macOS، iOS و Web شاخه توسعه دائمی جدا ساخته نمی‌شود.
- هر خروجی انتشار، نسخه و نقطهٔ منبع مستقل دارد. انتشار یک پلتفرم، نسخهٔ پلتفرم‌های دیگر را تغییر نمی‌دهد.
- هیچ push یا merge روی `main` نباید به‌تنهایی باعث ساخت، انتشار یا ارتقای خودکار بسته‌های پلتفرمی شود.
- به‌روزرسانی هر پلتفرم فقط با درخواست صریح مالک پروژه انجام می‌شود؛ مثلاً «Linux را Sync کن».
- نسخهٔ منتشرشده immutable است: tag و artifact آن نباید جابه‌جا یا بازنویسی شوند. بازگشت به نسخهٔ قدیمی با انتخاب همان tag/commit انجام می‌شود.

## شناسه‌گذاری نسخه‌ها

برای هر پلتفرم یک خط نسخه مستقل داریم:

- `web/vMAJOR.MINOR.PATCH`
- `windows/vMAJOR.MINOR.PATCH`
- `linux/vMAJOR.MINOR.PATCH`
- `android/vMAJOR.MINOR.PATCH`
- `macos/vMAJOR.MINOR.PATCH`
- `ios/vMAJOR.MINOR.PATCH`

هر tag باید به commit دقیق سورس اشاره کند. نام artifact باید پلتفرم و نسخه را در خود داشته باشد و همراه SHA-256 منتشر شود. شماره نسخه یک پلتفرم از شماره نسخه پلتفرم دیگر مستقل است.

## فرایند Sync یک پلتفرم

1. مالک نام پلتفرم را صریحاً اعلام می‌کند.
2. آخرین commit مشترک `main` در همان لحظه به‌عنوان source candidate ثبت می‌شود؛ سایر trackها دست‌نخورده می‌مانند.
3. فقط build و آزمون‌های مرتبط با همان پلتفرم اجرا می‌شوند، به‌علاوه بررسی‌های مشترک ضروری در صورت تغییر کد مشترک.
4. پس از موفقیت، tag مستقل همان پلتفرم روی commit دقیق ثبت و artifact، checksum، نتیجه آزمون و تاریخ انتشار نگهداری می‌شود.
5. اگر build یا آزمون شکست بخورد، نسخه قبلی آن پلتفرم همچنان نسخه فعال می‌ماند؛ tag یا artifact قبلی تغییر نمی‌کند.
6. هیچ پلتفرم دیگری به‌صورت ضمنی Sync نمی‌شود.

## CI در برابر انتشار

- بررسی‌های سبک/مشترک کد برای محافظت از `main` از انتشار پلتفرم‌ها جدا هستند.
- ساخت بسته‌های قابل نصب باید فقط از مسیر انتشار دستی/انتخاب صریح پلتفرم اجرا شود.
- اجرای دستی باید ورودی اجباری `platform` و `source_ref` داشته باشد؛ مقدار پیش‌فرضی که همه پلتفرم‌ها را بسازد مجاز نیست.
- تغییر مستندات نباید build پلتفرم‌ها را اجرا کند.
- تغییرات workflow/classifier باید با تست طبقه‌بندی و اعتبارسنجی workflow بررسی شوند؛ این تغییرات مجوز اجرای همه بسته‌ها نیستند.

## وضعیت مهاجرت فعلی — 2026-12-12

| پلتفرم | نسخه پیکربندی‌شده فعلی | وضعیت قابل اثبات | وضعیت انتشار |
|---|---:|---|---|
| Web | `1.0.0` | Release `web/v1.0.0` روی SHA `92d11e53ea0cd3030667f24cef9058682f81f813` منتشر شده؛ ZIP تک‌فایلی cPanel بعد از تغییر workflow هنوز CI نشده | Release موجود؛ بسته جدید برای cPanel در انتظار Build و تأیید |
| Windows | `1.0.0` | Release `windows/v1.0.0` روی SHA `ba1ee57bb621fe0a8c9660aab5cc9bceffe7ee09` منتشر شده؛ installer و packaged-app E2E موفق | منتشرشده؛ Release immutable گزارش شده |
| Linux | `1.0.0` | Run [48948953370](https://github.com/payamsystem/DaftarKar-Private/actions/runs/48948953370): AppImage/DEB و Debian smoke test موفق؛ ساخت Release با 403 `Resource not accessible by integration` شکست خورد | Artifact موقت CI موجود؛ Release رسمی تا رفع مجوز token متوقف |
| Android | `1.1.2` از Android config و workflow | APK/emulator در CIهای قبلی تأیید شده؛ امضای production باید در اجرای انتشار اثبات شود | بدون Release جدید؛ انتشار فقط با کلید production |
| macOS | `1.0.0` از config اصلی Tauri | Run [48901620208](https://github.com/payamsystem/DaftarKar-Private/actions/runs/48901620208): Universal DMG و Rust tests موفق | unsigned/notarization ندارد؛ انتشار عمومی مسدود |
| iOS | `1.1.2` از `tauri.ios.conf.json` | Run [48901620208](https://github.com/payamsystem/DaftarKar-Private/actions/runs/48901620208): Simulator build، install و launch موفق | فقط Simulator artifact؛ IPA/device/App Store وجود ندارد |

در مخزن سه tag تاریخی وجود دارد: `v1.0.0` و `v1.1.1.Android` هر دو به commit قدیمی `773cae528e7e05a47d8e4587b2ec3df6f2fea686` اشاره می‌کنند؛ `v1.1.2.Android` به commit قدیمی `bbf7205ef05d878dd60c048e7d0b90e3b534c2de` اشاره می‌کند. این tagها از تاریخچه قدیمی مخزن‌اند و به‌تنهایی اثبات‌کننده artifact منتشرشده یا وضعیت نصب‌های فعلی نیستند؛ جابه‌جا یا حذف نمی‌شوند. تا زمان تطبیق artifact/استقرار با commit دقیق، Web/Windows/Android همچنان legacy/unpinned محسوب می‌شوند.

## سازوکار اجرایی انتشار — workflow_dispatch آزمایش شده؛ انتشار وابسته به مجوز

- Workflow دستی در `.github/workflows/daftar.yml` اکنون ورودی‌های `platform`، `source_ref`، `publish_release` و `release_version` دارد.
- با `publish_release=false` فقط build و artifact موقت CI تولید می‌شود؛ هیچ tag یا Release ساخته نمی‌شود.
- با انتخاب صریح `publish_release=true`، پس از موفقیت آزمون‌های پلتفرم انتخابی، workflow نسخه را با نسخه داخلی برنامه تطبیق می‌دهد، وجود tag تکراری را رد می‌کند، SHA-256 و metadata می‌سازد و GitHub Release را روی همان source commit منتشر می‌کند.
- الگوی tagها: `web/vX.Y.Z`، `windows/vX.Y.Z`، `linux/vX.Y.Z` و `android/vX.Y.Z`. انتشارهای پلتفرم‌های دیگر دست‌نخورده می‌مانند.
- انتشار Android فقط با کلید امضای production مجاز است؛ APK با debug key صرفاً artifact آزمایشی است و Release نمی‌شود.
- این مسیر هنوز با یک انتشار واقعی آزمایش نشده است؛ تا آن زمان «سازوکار آماده» است، نه «انتشار انجام‌شده».
- اتصال GitHub همچنان عملیات حذف branch/ref را مستقیم ارائه نمی‌کند؛ پاک‌سازی فیزیکی شاخه‌های قدیمی باید جداگانه انجام شود.



## قواعد نگهداری

- شاخه دائمی توسعه فقط `main` است. شاخه PR موقت است و پس از Merge باید حذف شود؛ هیچ‌کدام محل توسعه بلندمدت نیستند.
- پیش از حذف هر شاخه قدیمی، اختلاف آن با `main` بررسی و هر commit منحصربه‌فرد حفظ می‌شود.
- artifactهای نسخه‌های قبلی حذف یا overwrite نمی‌شوند.
- هر Sync باید در همین سند یا changelog با platform، version، source commit، tag، artifact، checksum و نتیجه آزمون ثبت شود.


### نسخه‌های فعلی و کنترل انتشار — 2026-12-12

- نسخه Web و دسکتاپ‌های Windows/Linux/macOS از `daftar/package.json` و Tauri config اصلی برابر `1.0.0` است. Android و iOS از تنظیمات موبایل برابر `1.1.2` هستند؛ این تفاوت عمدی و مطابق استقلال نسخه‌های پلتفرمی است.
- این اعداد فقط نسخه پیکربندی‌شده سورس‌اند؛ به‌معنی انتشار یا نصب شدن آن نسخه نیستند.
- در Workflow، انتشار macOS عمداً از شرط Release خارج شده است تا DMG امضانشده منتشر نشود. iOS نیز فقط Simulator validation است و مسیر Release ندارد.
- Workflow تغییرکرده در commit `b6dd85bf7b539f496f2f0d8efded2f2c641aa8e7` بازخوانی شد و شرط انتشار فقط Web/Windows/Linux/Android را مجاز می‌کند.
- آخرین اجرای مستنداتی پس از این اصلاح، Run `48904179899` بود: classifier و whitespace validation موفق؛ تمام ساخت‌های پلتفرمی و Release عمداً Skip شدند.
- ابزار GitHub متصل به این گفتگو امکان اجرای `workflow_dispatch` یا ساخت Release را ارائه نمی‌کند؛ بنابراین انتشار واقعی هنوز اجرا نشده است. این محدودیت ابزار است، نه شکست CI یا درخواست دسترسی بیشتر.


## نتیجهٔ اولین اجرای واقعی انتشار — 2026-12-12

این بخش، بندهای قدیمی «سازوکار آماده، هنوز اجرا نشده» و «ابزار امکان dispatch ندارد» را به‌روزرسانی می‌کند.

- **Web v1.0.0 منتشر شد:** [web/v1.0.0](https://github.com/payamsystem/DaftarKar-Private/releases/tag/web/v1.0.0)
- Source commit: 92d11e53ea0cd3030667f24cef9058682f81f813.
- انتشار در Run [48905027170](https://github.com/payamsystem/DaftarKar-Private/actions/runs/48905027170) انجام شد؛ job انتشار، shared checks و artifact وب موفق بودند. نتیجهٔ کلی Run به‌علت لغو jobهای پلتفرم‌های دیگر cancelled است؛ فقط موفقیت Jobهای مرتبط با Web ثبت می‌شود.
- Release دارای فایل‌های build، SHA256SUMS.txt و RELEASE-METADATA.txt است. Metadata پلتفرم، نسخه، tag، source SHA و run ID را ثبت می‌کند.
- اجرای واقعی workflow_dispatch اکنون اثبات شده است؛ اتصال فعلی GitHub می‌تواند Runها را بخواند اما همچنان عملیات dispatch مستقیم را ارائه نمی‌کند. بنابراین dispatch توسط مالک از UI انجام شده و پس از آن راستی‌آزمایی از طریق اتصال انجام شد.
- iOS Simulator در Run [48905338368](https://github.com/payamsystem/DaftarKar-Private/actions/runs/48905338368) با build، install و launch موفق تأیید شد؛ این خروجی انتشار iOS یا IPA نیست.
- وضعیت Windows و Linux: هنوز Release رسمی جدید ندارند و به build مجزا از SHA انتخابی نیاز دارند.
- وضعیت Android: انتشار فقط پس از اثبات امضای production مجاز است؛ در این بررسی Release جدید Android ایجاد نشده.
- وضعیت macOS/iOS: macOS تا signing/notarization مسدود؛ iOS فقط Simulator CI و بدون مسیر IPA/App Store.


## کنترل واقعی immutability — مانع پیش از انتشارهای بعدی

بررسی شیء Release در GitHub API برای web/v1.0.0 مقدار immutable=false را نشان داد. بنابراین سیاست immutability در متن مخزن تعریف شده، اما هنوز در تنظیمات GitHub اعمال نشده است.

- برای فعال‌سازی: مخزن → Settings → Releases → Enable release immutability.
- GitHub اعلام می‌کند immutability فقط روی Releaseهای آینده اعمال می‌شود؛ web/v1.0.0 فعلی retroactively قفل نمی‌شود.
- SHA256SUMS و کنترل Workflow برای جلوگیری از تگ تکراری، به‌تنهایی تضمین قفل تگ و assetها نیستند.
- پیش از انتشار بعدی، این قابلیت باید در تنظیمات مخزن فعال شود؛ سپس immutable=true در شیء Release بعدی بررسی شود.
- تا آن زمان انتشار رسمی نسخه‌های بعدی متوقف است؛ build آزمایشی با publish_release=false مجاز است.
- نام Job در Workflow به Publish versioned platform release تغییر داده شد تا با وضعیت واقعی GitHub هم‌خوان باشد.

## قالب بسته وب برای استقرار cPanel — 2026-12-12

- خروجی قابل بارگذاری سایت باید یک فایل `Daftar-Web-Site.zip` باشد؛ کاربر لازم نیست ۱۱۶ فایل build را جداگانه بارگذاری کند.
- Workflow پس از build، محتویات `dist/` را با فایل‌های مخفی (از جمله `.htaccess`) در ZIP قرار می‌دهد و وجود `index.html` و `.htaccess` را داخل آرشیو کنترل می‌کند.
- Artifact وب با نام `daftar-web-dist` از این پس فقط همین ZIP را نگه می‌دارد. در GitHub Release، ZIP به‌همراه `SHA256SUMS.txt` و `RELEASE-METADATA.txt` برای صحت‌سنجی/ردیابی باقی می‌ماند؛ برای استقرار cPanel فقط ZIP لازم است.
- Release قدیمی `web/v1.0.0` بازنویسی نمی‌شود؛ تغییر از اجرای workflow روی commit جدید به بعد اعمال خواهد شد.


## الحاقیه وضعیت اجرایی — 2026-12-12

- Windows `windows/v1.0.0` با موفقیت منتشر شد؛ منبع آن commit `ba1ee57bb621fe0a8c9660aab5cc9bceffe7ee09` است.
- Linux Run [48948953370](https://github.com/payamsystem/DaftarKar-Private/actions/runs/48948953370) از طریق workflow دستی بسته‌های AppImage و DEB را ساخت و smoke test نصب Debian را با موفقیت گذراند.
- ایجاد GitHub Release لینوکس در همان Run با HTTP 403 شکست خورد: `Resource not accessible by integration`. پیش از تلاش مجدد، مجوز نوشتن Release برای GITHUB_TOKEN/integration و تنظیم `permissions: contents: write` در workflow بررسی شود. تا رفع این مانع، artifact موقت CI موجود است اما Linux Release رسمی ساخته نشده است.
- اجرای مستندات [48950320805](https://github.com/payamsystem/DaftarKar-Private/actions/runs/48950320805) فقط classifier و بررسی diff مستندات را اجرا کرد؛ build پلتفرم‌ها عمداً skip شدند.
- ZIP وب جدید هنوز نیازمند اجرای Web build و بررسی Artifact است. DMG مک unsigned/notarized نیست و خروجی iOS فقط Simulator است.


## علت قطعی خطای انتشار Linux و اصلاح احراز هویت — 2026-12-12

این الحاقیه توضیح قبلی دربارهٔ «مجوز عمومی GITHUB_TOKEN» را اصلاح و جایگزین می‌کند.

- Run [48952765375](https://github.com/payamsystem/DaftarKar-Private/actions/runs/48952765375) (شماره 268) نشان داد shared checks، ساخت AppImage/DEB و Debian smoke test موفق‌اند؛ فقط Job انتشار با HTTP 403 شکست خورد.
- لاگ Job تأیید می‌کند GITHUB_TOKEN دارای `Contents: write` بوده و ورودی action نیز از `github.token` استفاده کرده است؛ پس تغییر secrets.GITHUB_TOKEN به github.token به‌تنهایی کافی نبود.
- مقایسهٔ source commit انتشار `ba1ee57bb621fe0a8c9660aab5cc9bceffe7ee09` با main فعلی نشان داد 9 commit جلوتر وجود دارد و `.github/workflows/daftar.yml` در این فاصله تغییر کرده است.
- طبق مستند رسمی GitHub برای ساخت Release روی target commitی که فایل‌های workflow آن نسبت به default branch متفاوت است، توکن باید مجوز Workflows: write نیز داشته باشد. GITHUB_TOKEN داخلی Actions این مجوز را نمی‌تواند دریافت کند.
- بنابراین workflow از این پس برای ایجاد Release از secret مخزن با نام `RELEASE_TOKEN` استفاده می‌کند. این باید Fine-grained Personal Access Token محدود به همین مخزن باشد و حداقل این مجوزها را داشته باشد: Contents: Read and write و Workflows: Read and write. توکن فقط در Settings → Secrets and variables → Actions → New repository secret با نام `RELEASE_TOKEN` ذخیره شود؛ هرگز در گفتگو یا فایل مخزن قرار نگیرد.
- پس از ثبت secret، اجرای Linux با همان source SHA و نسخهٔ `1.0.0` دوباره انجام شود. ساخت و تست لینوکس در اجرای قبلی موفق بوده‌اند، اما به‌دلیل وابستگی Release به artifact همان Run، اجرای دستی تازه باید build را نیز تکرار کند.
- تا پیش از موفقیت انتشار و راستی‌آزمایی Release و دارایی‌های آن، Linux همچنان «build موفق / Release رسمی ناموفق» محسوب می‌شود.


## سیاست نهایی فایل‌های Release — 2026-12-12

این بخش بر توضیحات قدیمی‌تر درباره فایل‌های Release در همین سند اولویت دارد:

- عنوان Release با نام خوانای پلتفرم، نام محصول و نسخه ساخته می‌شود؛ مانند `Web DaftarKar v1.0.1`، `Windows DaftarKar v1.0.1` و `Linux DaftarKar v1.0.1`.
- نام ناشر محصول در متن Release برابر `Payam System` است. حساب GitHub ثبت‌شده به‌عنوان نویسنده انتشار، هویت حساب احراز هویت‌شده است و با متن ناشر جایگزین نمی‌شود.
- Release وب باید دقیقاً یک asset با نام `Web-DaftarKar-vX.Y.Z.zip` داشته باشد. این ZIP شامل کل خروجی deployable وب از جمله `index.html`، فایل `.htaccess` و assetهای لازم است.
- برای Release وب، metadata در متن توضیحات Release قرار می‌گیرد و SHA-256 فایل ZIP نیز در همان متن درج می‌شود؛ فایل metadata و checksum جداگانه به‌عنوان asset وب منتشر نمی‌شوند.
- Releaseهای Windows/Linux/Android/macOS دقیقاً یک فایل نصب اصلی با نام‌گذاری `Platform-DaftarKar-vX.Y.Z.ext` منتشر می‌کنند؛ iOS Simulator ZIP فقط Artifact آزمایشی CI است و به‌عنوان IPA یا Release منتشر نمی‌شود.
- Releaseهای قبلی در تاریخ 2026-12-12 توسط مالک مخزن به‌صورت دستی حذف شدند. حذف Release با حذف tagهای Git متفاوت است و این سند ادعای حذف tagهای تاریخی را ندارد.


## الحاقیهٔ اجرایی نام‌گذاری و تک‌فایلی — 2026-12-12

این الحاقیه بر نمونه‌نام‌ها و فهرست دارایی‌های قدیمی‌تر همین سند اولویت دارد:

- عنوان هر Release باید «نام پلتفرم + DaftarKar + نسخه» باشد؛ برای نمونه: Windows DaftarKar v1.0.0.
- هر Release دقیقاً یک asset اصلی دارد:
  - Web-DaftarKar-vX.Y.Z.zip
  - Windows-DaftarKar-vX.Y.Z.exe
  - Linux-DaftarKar-vX.Y.Z.AppImage
  - Android-DaftarKar-vX.Y.Z.apk
  - macOS-DaftarKar-vX.Y.Z.dmg
- فایل‌های SHA256 و metadata در متن Release درج می‌شوند و asset جداگانه نیستند.
- بسته Web فقط یک ZIP آمادهٔ استقرار cPanel است؛ ZIP سورس مخزن یا فایل‌های منفرد build به Release اضافه نمی‌شوند.
- خروجی Linux در Release فقط AppImage است؛ Debian package فقط برای اعتبارسنجی CI نگه داشته می‌شود.
- Android فقط با APK دارای امضای production و تأیید fingerprint/certificate قابل Release است. APK آزمایشی یا debug منتشر نمی‌شود.
- macOS DMG فقط به‌صورت Actions Artifact برای بررسی فنی ساخته می‌شود؛ تا پیاده‌سازی Developer ID signing و notarization، Job انتشار عمومی macOS مسدود است.
- iOS Simulator artifact فقط در Actions artifact باقی می‌ماند و هرگز به‌عنوان IPA دستگاه واقعی Release نمی‌شود. تست روی iPhone شخصی باید از Xcode و signing با Personal Team انجام شود.
- گردش‌کار انتشار باید فایل دانلودشده را به نام قطعی همان پلتفرم تغییر دهد، همهٔ فایل‌های اضافی artifact را کنار بگذارد و فقط همان فایل را به Release بدهد.
- صفحهٔ اختصاصی راهنمای دانلود در site/downloads/index.html آماده شده است. این صفحه از رابط داخلی GitHub Releases جداست؛ GitHub اجازهٔ تغییر ظاهر خود صفحهٔ Releases را نمی‌دهد. برای نمایش عمومی این صفحه باید جداگانه روی GitHub Pages یا هاست وب مستقر شود.


## کنترل دسترسی انتشار برای تست شخصی — 2026-12-12

- بررسی GitHub API در همین تغییر نشان داد مخزن payamsystem/DaftarKar-Private در حال حاضر **public** است؛ نام Private در نام مخزن به معنی private بودن تنظیم visibility نیست.
- هر GitHub Release در مخزن عمومی برای همه قابل دریافت است. صفحهٔ Releases فعلی خالی است و در این تغییر هیچ Release یا فایل نصبی منتشر نشده است.
- کاربر تأیید کرده است که مخزن عمومی باقی بماند. بنابراین ساخت بسته‌های پلتفرم و بارگذاری Artifactهای CI مجاز است؛ همهٔ این فایل‌ها برای دیگران نیز قابل دریافت‌اند. انتشار Release همچنان فقط با ورودی صریح publish_release و پس از موفقیت کنترل‌های لازم انجام می‌شود.
- صفحهٔ اختصاصی دانلود صرفاً راهنمای طراحی‌شده است و هنوز روی GitHub Pages یا دامنه مستقر نشده است.
- اگر قرار است فایل‌های نصب فقط در اختیار مالک/تسترهای مشخص باشند، مخزن باید پیش از فعال‌سازی انتشار به Private تغییر کند یا از مخزن/فضای ذخیره‌سازی خصوصی جداگانه استفاده شود. این تغییر visibility عمداً خودکار انجام نشده است.


### جلوگیری از انتشار عمومی Artifactهای CI

مخزن به انتخاب مالک عمومی باقی می‌ماند؛ بنابراین Artifactهای Actions و Release assets برای دیگران نیز قابل دریافت‌اند. Jobهای ساخت پلتفرم‌ها و ZIP وب برای CI و تست فعال هستند. انتشار Release همچنان به ورودی صریح و موفقیت کنترل‌های پلتفرم وابسته است.


## تصمیم نهایی دربارهٔ عمومی‌بودن مخزن و تست شخصی — 2026-12-12

مالک پروژه تأیید کرده است که مخزن عمومی باقی بماند. بنابراین:
- کد، GitHub Actions artifacts و Release assets برای عموم قابل مشاهده/دریافت خواهند بود.
- ساخت Web، Windows، Linux، Android، macOS و iOS Simulator در CI مجاز است.
- انتشار GitHub Release به‌صورت خودکار انجام نمی‌شود؛ ورودی `publish_release` به‌طور پیش‌فرض false است و باید برای هر پلتفرم جداگانه و پس از موفقیت jobهای مربوط فعال شود.
- Android فقط با امضای production مجاز به Release است؛ در غیر این صورت APK صرفاً Artifact تستی خواهد بود.
- macOS DMG بدون Developer ID و notarization فقط Artifact آزمایشی CI است؛ انتشار عمومی آن مسدود است.
- iOS Simulator artifact قابل نصب روی iPhone نیست. نصب شخصی روی iPhone با Xcode و Personal Team انجام می‌شود؛ هیچ IPA بدون امضای معتبر به‌عنوان فایل نصب معرفی نمی‌شود.
- هدف فعلی، ساخت خروجی‌ها برای نصب و آزمایش توسط مالک پروژه است؛ انتشار عمومی در فروشگاه‌های برنامه یا توزیع گسترده در دامنهٔ این مرحله نیست.


## macOS universal DMG workflow — 2026-12-27

- `.github/workflows/mvp-platform-release.yml` supports a manually selected `macos` target on `macos-15`, building `universal-apple-darwin` (Apple Silicon + Intel) DMG.
- The workflow has no push, pull-request or schedule trigger. `publish_release` defaults to `false`; this mode does not receive Apple signing secrets and produces an unsigned artifact for controlled testing only.
- Only an explicit `publish_release=true` for `platform=macos` selects the protected `desktop-production-signing` Environment and exposes `DAFTARKAR_APPLE_CERTIFICATE`, `DAFTARKAR_APPLE_CERTIFICATE_PASSWORD`, `DAFTARKAR_APPLE_SIGNING_IDENTITY`, `DAFTARKAR_APPLE_ID`, `DAFTARKAR_APPLE_APP_SPECIFIC_PASSWORD`, and `DAFTARKAR_APPLE_TEAM_ID` to Tauri's signing/notarization environment variables.
- Tauri CLI performs Developer ID signing and notarization during the build. A following verification step checks the app signature, Team ID, Gatekeeper assessment and stapled DMG ticket. A draft Release is blocked unless the resulting metadata confirms signing/notarization.
- A GitHub draft is created only after the explicit manual request; it is not a published Release. No automatic publishing is enabled.
- **Windows remains unsigned:** this change does not add Authenticode signing. Do not describe Windows installers as signed until a separate verified signing implementation is delivered.
- macOS is not a public download target until a real Developer ID certificate is configured, a successful notarized artifact is produced and Mac installation acceptance is recorded.
- All Bazaar/Myket/App Store submissions and publication remain paused until further notice. Existing GitHub Releases and public GitHub downloads remain available.

### Official Tauri references
- [Tauri v2 environment variables](https://v2.tauri.app/reference/environment-variables/) — Apple certificate, password, signing identity and notarization variables.
- [Tauri v2 macOS signing and notarization](https://v2.tauri.app/distribute/sign/macos/).


## خلاصه فارسی — محافظ‌های انتشار

- Workflow پلتفرم‌ها فقط با `workflow_dispatch` اجرا می‌شود؛ `publish_release` به‌صورت پیش‌فرض `false` است.
- در حالت macOS، Tauri تنها در صورت درخواست صریح انتشار و تأیید Environment محافظت‌شده، گواهی Developer ID را دریافت و امضا/notarization را انجام می‌دهد؛ سپس امضا، Team ID و ticket بررسی می‌شوند.
- Artifact-only بدون secrets امضا نشده باقی می‌ماند. انتشار Draft نیز با نبود امضا یا notarization معتبر متوقف می‌شود.
- Windows هنوز بدون امضای Authenticode است. ارسال فروشگاهی همه نسخه‌ها متوقف مانده، ولی دانلودهای GitHub برقرارند.
