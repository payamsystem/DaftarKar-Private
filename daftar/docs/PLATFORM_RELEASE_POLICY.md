# سیاست شاخه توسعه و نسخه‌های مستقل پلتفرم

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
| Web | `1.0.0` | Release `web/v1.0.0` روی SHA `92d11e53ea0cd3030667f24cef9058682f81f813` منتشر شده؛ ZIP استقرار cPanel در Run #289 / `48959717938` اعتبارسنجی شده | Release موجود؛ immutable=false؛ برای Release بعدی ابتدا immutability را در تنظیمات فعال کنید |
| Windows | `1.0.0` | Release `windows/v1.0.0` روی SHA `ba1ee57bb621fe0a8c9660aab5cc9bceffe7ee09` منتشر شده؛ installer و packaged-app E2E موفق | منتشرشده؛ immutable=true در GitHub API تأیید شده |
| Linux | `1.0.0` | Release `linux/v1.0.0` روی SHA `ba1ee57bb621fe0a8c9660aab5cc9bceffe7ee09` منتشر شده؛ AppImage/DEB و Debian smoke test در Run #280 موفق | منتشرشده؛ immutable=true در GitHub API تأیید شده |
| Android | `1.1.2` از Android config و workflow | APK/emulator در CIهای قبلی تأیید شده؛ امضای production باید در اجرای انتشار اثبات شود | بدون Release جدید؛ انتشار فقط با کلید production |
| macOS | `1.0.0` از config اصلی Tauri | Run [48901620208](https://github.com/payamsystem/DaftarKar-Private/actions/runs/48901620208): Universal DMG و Rust tests موفق | unsigned/notarization ندارد؛ انتشار عمومی مسدود |
| iOS | `1.1.2` از `tauri.ios.conf.json` | Run [48901620208](https://github.com/payamsystem/DaftarKar-Private/actions/runs/48901620208): Simulator build، install و launch موفق | فقط Simulator artifact؛ IPA/device/App Store وجود ندارد |

سه tag قدیمی `v1.0.0` و `v1.1.1.Android` روی commit `773cae528e7e05a47d8e4587b2ec3df6f2fea686` و `v1.1.2.Android` روی commit `bbf7205ef05d878dd60c048e7d0b90e3b534c2de` باقی می‌مانند و نباید جابه‌جا یا حذف شوند. این tagها با Releaseهای پلتفرمی جدید یکی نیستند. وضعیت Releaseهای جاری Web، Windows و Linux در جدول بالا با tagهای مستقل `web/v1.0.0`، `windows/v1.0.0` و `linux/v1.0.0` ثبت شده است؛ برای Android هنوز Release عمومی مستقل در فهرست Releaseهای مخزن تأیید نشده است.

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


## گزارش تاریخی انتشار اولیه Web — 2026-12-12 (وضعیت Windows/Linux در این بخش به‌روز نیست)

این بخش، بندهای قدیمی «سازوکار آماده، هنوز اجرا نشده» و «ابزار امکان dispatch ندارد» را به‌روزرسانی می‌کند.

- **Web v1.0.0 منتشر شد:** [web/v1.0.0](https://github.com/payamsystem/DaftarKar-Private/releases/tag/web/v1.0.0)
- Source commit: 92d11e53ea0cd3030667f24cef9058682f81f813.
- انتشار در Run [48905027170](https://github.com/payamsystem/DaftarKar-Private/actions/runs/48905027170) انجام شد؛ job انتشار، shared checks و artifact وب موفق بودند. نتیجهٔ کلی Run به‌علت لغو jobهای پلتفرم‌های دیگر cancelled است؛ فقط موفقیت Jobهای مرتبط با Web ثبت می‌شود.
- Release دارای فایل‌های build، SHA256SUMS.txt و RELEASE-METADATA.txt است. Metadata پلتفرم، نسخه، tag، source SHA و run ID را ثبت می‌کند.
- اجرای واقعی workflow_dispatch اکنون اثبات شده است؛ اتصال فعلی GitHub می‌تواند Runها را بخواند اما همچنان عملیات dispatch مستقیم را ارائه نمی‌کند. بنابراین dispatch توسط مالک از UI انجام شده و پس از آن راستی‌آزمایی از طریق اتصال انجام شد.
- iOS Simulator در Run [48905338368](https://github.com/payamsystem/DaftarKar-Private/actions/runs/48905338368) با build، install و launch موفق تأیید شد؛ این خروجی انتشار iOS یا IPA نیست.
- وضعیت در زمان آن گزارش: Windows و Linux هنوز Release رسمی جدید نداشتند. **این جمله صرفاً تاریخچه است و وضعیت جاری را نشان نمی‌دهد**؛ اکنون Windows و Linux هر دو Release مستقل v1.0.0 دارند که در جدول وضعیت جاری بالا ثبت شده‌اند.
- وضعیت Android: انتشار فقط پس از اثبات امضای production مجاز است؛ در این بررسی Release جدید Android ایجاد نشده.
- وضعیت macOS/iOS: macOS تا signing/notarization مسدود؛ iOS فقط Simulator CI و بدون مسیر IPA/App Store.


## کنترل واقعی immutability — مانع پیش از انتشارهای بعدی

بررسی شیء Release در GitHub API برای web/v1.0.0 مقدار immutable=false را نشان داد. بنابراین سیاست immutability در متن مخزن تعریف شده، اما هنوز در تنظیمات GitHub اعمال نشده است.

- برای فعال‌سازی: مخزن → Settings → Releases → Enable release immutability.
- GitHub اعلام می‌کند immutability فقط روی Releaseهای آینده اعمال می‌شود؛ web/v1.0.0 فعلی retroactively قفل نمی‌شود.
- SHA256SUMS و کنترل Workflow برای جلوگیری از تگ تکراری، به‌تنهایی تضمین قفل تگ و assetها نیستند.
- پیش از انتشار بعدی، این قابلیت باید در تنظیمات مخزن فعال شود؛ سپس immutable=true در شیء Release بعدی بررسی شود.
- برای Web، تا فعال‌سازی immutability در تنظیمات مخزن، Release رسمی بعدی متوقف بماند؛ build آزمایشی با `publish_release=false` مجاز است. Windows و Linux v1.0.0 در حال حاضر immutable هستند.
- نام Job در Workflow به Publish versioned platform release تغییر داده شد تا با وضعیت واقعی GitHub هم‌خوان باشد.

## قالب بسته وب برای استقرار cPanel — 2026-12-12

- خروجی قابل بارگذاری سایت باید یک فایل `Daftar-Web-Site.zip` باشد؛ کاربر لازم نیست ۱۱۶ فایل build را جداگانه بارگذاری کند.
- Workflow پس از build، محتویات `dist/` را با فایل‌های مخفی (از جمله `.htaccess`) در ZIP قرار می‌دهد و وجود `index.html` و `.htaccess` را داخل آرشیو کنترل می‌کند.
- Artifact وب با نام `daftar-web-dist` از این پس فقط همین ZIP را نگه می‌دارد. در GitHub Release، ZIP به‌همراه `SHA256SUMS.txt` و `RELEASE-METADATA.txt` برای صحت‌سنجی/ردیابی باقی می‌ماند؛ برای استقرار cPanel فقط ZIP لازم است.
- Release قدیمی `web/v1.0.0` بازنویسی نمی‌شود؛ تغییر از اجرای workflow روی commit جدید به بعد اعمال خواهد شد.


## گزارش تاریخی اجرای Linux و Windows — 2026-12-12 (برای وضعیت جاری به جدول ابتدای سند مراجعه شود)

- Windows `windows/v1.0.0` با موفقیت منتشر شد؛ منبع آن commit `ba1ee57bb621fe0a8c9660aab5cc9bceffe7ee09` است.
- Linux Run [48948953370](https://github.com/payamsystem/DaftarKar-Private/actions/runs/48948953370) از طریق workflow دستی بسته‌های AppImage و DEB را ساخت و smoke test نصب Debian را با موفقیت گذراند.
- ایجاد GitHub Release لینوکس در همان Run با HTTP 403 شکست خورد: `Resource not accessible by integration`. پیش از تلاش مجدد، مجوز نوشتن Release برای GITHUB_TOKEN/integration و تنظیم `permissions: contents: write` در workflow بررسی شود. تا رفع این مانع، artifact موقت CI موجود است اما Linux Release رسمی ساخته نشده است.
- اجرای مستندات [48950320805](https://github.com/payamsystem/DaftarKar-Private/actions/runs/48950320805) فقط classifier و بررسی diff مستندات را اجرا کرد؛ build پلتفرم‌ها عمداً skip شدند.
- ZIP وب جدید هنوز نیازمند اجرای Web build و بررسی Artifact است. DMG مک unsigned/notarized نیست و خروجی iOS فقط Simulator است.


## گزارش تاریخی علت خطای انتشار Linux در اجرای قبلی — 2026-12-12 (مانع رفع شده است)

این الحاقیه توضیح قبلی دربارهٔ «مجوز عمومی GITHUB_TOKEN» را اصلاح و جایگزین می‌کند.

- Run [48952765375](https://github.com/payamsystem/DaftarKar-Private/actions/runs/48952765375) (شماره 268) نشان داد shared checks، ساخت AppImage/DEB و Debian smoke test موفق‌اند؛ فقط Job انتشار با HTTP 403 شکست خورد.
- لاگ Job تأیید می‌کند GITHUB_TOKEN دارای `Contents: write` بوده و ورودی action نیز از `github.token` استفاده کرده است؛ پس تغییر secrets.GITHUB_TOKEN به github.token به‌تنهایی کافی نبود.
- مقایسهٔ source commit انتشار `ba1ee57bb621fe0a8c9660aab5cc9bceffe7ee09` با main فعلی نشان داد 9 commit جلوتر وجود دارد و `.github/workflows/daftar.yml` در این فاصله تغییر کرده است.
- طبق مستند رسمی GitHub برای ساخت Release روی target commitی که فایل‌های workflow آن نسبت به default branch متفاوت است، توکن باید مجوز Workflows: write نیز داشته باشد. GITHUB_TOKEN داخلی Actions این مجوز را نمی‌تواند دریافت کند.
- بنابراین workflow از این پس برای ایجاد Release از secret مخزن با نام `RELEASE_TOKEN` استفاده می‌کند. این باید Fine-grained Personal Access Token محدود به همین مخزن باشد و حداقل این مجوزها را داشته باشد: Contents: Read and write و Workflows: Read and write. توکن فقط در Settings → Secrets and variables → Actions → New repository secret با نام `RELEASE_TOKEN` ذخیره شود؛ هرگز در گفتگو یا فایل مخزن قرار نگیرد.
- پس از ثبت secret، اجرای Linux با همان source SHA و نسخهٔ `1.0.0` دوباره انجام شود. ساخت و تست لینوکس در اجرای قبلی موفق بوده‌اند، اما به‌دلیل وابستگی Release به artifact همان Run، اجرای دستی تازه باید build را نیز تکرار کند.
- در زمان آن اجرا، Linux «build موفق / Release رسمی ناموفق» بود. این مانع در ادامه رفع شد و Linux v1.0.0 اکنون Release رسمی دارد؛ وضعیت جاری در جدول ابتدای سند ثبت شده است.


## تصحیح وضعیت زنده انتشارها — 2026-12-12

این بخش بر تمام بندهای قدیمی‌تر همین سند که وضعیت انتشار Web، Windows یا Linux را متفاوت توصیف می‌کنند اولویت دارد. وضعیت با فهرست Releaseهای واقعی GitHub تطبیق داده شد:

| پلتفرم | Release زنده | Source commit | immutability |
|---|---|---|---|
| Web | [web/v1.0.0](https://github.com/payamsystem/DaftarKar-Private/releases/tag/web/v1.0.0) | `92d11e53ea0cd3030667f24cef9058682f81f813` | `false` |
| Windows | [windows/v1.0.0](https://github.com/payamsystem/DaftarKar-Private/releases/tag/windows/v1.0.0) | `ba1ee57bb621fe0a8c9660aab5cc9bceffe7ee09` | `true` |
| Linux | [linux/v1.0.0](https://github.com/payamsystem/DaftarKar-Private/releases/tag/linux/v1.0.0) | `ba1ee57bb621fe0a8c9660aab5cc9bceffe7ee09` | `true` |

- بنابراین ادعاهای قدیمی‌تر مبنی بر شکست انتشار Linux با 403 یا منتشرنشدن Release لینوکس دیگر وضعیت فعلی نیستند؛ Linux v1.0.0 اکنون Release عمومی واقعی دارد.
- Windows v1.0.0 و Linux v1.0.0 immutable هستند؛ Web v1.0.0 هنوز immutable نیست. فعال‌سازی immutability برای انتشارهای آینده Web باید پیش از Release بعدی انجام و دوباره از API تأیید شود.
- ZIP استقرار cPanel در Run #289 / `48959717938` اعتبارسنجی شده است. این موضوع با انتشار Web v1.0.0 یکی نیست و به‌تنهایی اثبات نمی‌کند همان ZIP روی دامنه کاربر مستقر شده است.
- Android هنوز Release عمومی اثبات‌شده در فهرست Releaseهای مخزن ندارد؛ production signing باید پیش از انتشار تأیید شود.
- macOS همچنان unsigned/notarized نیست و iOS همچنان Simulator-only است؛ هیچ‌کدام Release عمومی قابل نصب محسوب نمی‌شوند.
- این وضعیت از فهرست Releaseهای GitHub و metadata خود Releaseها خوانده شده است. Run #280 / `48955138268` منشأ انتشار Linux و Run #289 / `48959717938` منشأ اعتبارسنجی ZIP وب هستند.
