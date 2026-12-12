# تاریخچه تغییرات DaftarKar

این سند تاریخچه تجمعی کارهای انجام‌شده در مخزن خصوصی است. هر ردیف باید با PR، commit یا شواهد قابل بررسی همراه باشد. این سند وضعیت لحظه‌ای نیست؛ برای وضعیت جاری به [PROJECT_STATUS.md](PROJECT_STATUS.md) مراجعه کنید.

## تغییرات مهندسی

### PR #7 — ممیزی تفصیلی ماژولار و ابزار AST
- وضعیت: ادغام‌شده.
- PR: [#7](https://github.com/payamsystem/DaftarKar-Private/pull/7).
- head نهایی: `51b2d98c94f24dde289900f9c01570e5e413be18`.
- Merge commit: `85fb3ed490255b52a1b19e140c8672aabb726af0`.
- خروجی: ابزار `scripts/audit-module-architecture.mjs`، فرمان `npm run audit:modules` و گزارش تفصیلی ممیزی ماژولار؛ بدون تغییر runtime محصول، DB schema یا migration.
- AST: ۱۵۸ فایل (۱۴۶ production و ۱۲ test)، ۱۲۲۹ edge داخلی؛ ۱۰۹۱ runtime، ۹۷ type-only، ۴۱ dynamic؛ گراف runtime تولید ۱۰۳۹ edge؛ بدون runtime cycle، parse error یا unresolved local import. هفت import asset/resource از گراف TS کنار گذاشته شدند.
- CI نهایی: تصویر GitHub ارسالی مالک، checkهای Windows و Android را سبز نشان می‌داد؛ PR پس از آن با موفقیت Merge شد.
- پس از Merge، شاخه `development` با Fast-forward امن به Merge commit منتقل شد؛ compare نهایی `main...development` برابر `identical` با ahead=0 و behind=0 بود.
- [مشاهده Merge commit](https://github.com/payamsystem/DaftarKar-Private/commit/85fb3ed490255b52a1b19e140c8672aabb726af0)

### PR #8 — بهینه‌سازی CI با job مشترک
- وضعیت: ادغام‌شده.
- PR: [#8 — Optimize CI with shared verification for Windows and Android](https://github.com/payamsystem/DaftarKar-Private/pull/8).
- head نهایی: `a1fcedb264dc7b03cf92d66d47f642cf70ca077f`.
- Merge commit: `ca6c306bd95282df7a0128a0df6b1ae0e4c722e5`.
- تغییر: workflow مشترک `.github/workflows/daftar.yml`، یک job برای typecheck/AST/lint/unit/browser E2E/web build، دو مسیر platform موازی و Android device job پس از build/artifact.
- Gradle cache فعال شد؛ Rust cache اندروید به‌دلیل ریسک فضای دیسک فعال نشد.
- تمام چهار job در Run `48331939874` موفق شدند؛ Windows installer و upgrade، Android universal/debug APK، identity/signature و emulator suite حفظ و سبز ماندند.
- شاخه development با fast-forward امن به Merge commit منتقل شد؛ compare برابر `identical`, ahead=0, behind=0.

### اندازه‌گیری زمان اجرای CI پس از PR #8
- Baseline تقریبی PR #7: Windows≈15m و Android≈42m.
- Run `48331939874`: verify=5m19s؛ Windows=8m08s؛ Android build=17m17s؛ emulator=7m42s.
- کل elapsed از آغاز verify تا پایان آخرین job=30m24s؛ در این اجرای مشخص از baseline تقریبی کوتاه‌تر بود.
- این مقایسه به صف runner و cache وابسته است؛ cache hit/miss از داده خلاصه قابل اثبات نبود و برای نتیجه پایدار چند run دیگر لازم است.
- هیچ suite تستی برای کاهش زمان حذف نشد.

### پیگیری‌های باز CI
- ارزیابی انتقال universal APK به post-merge/release با حفظ smoke test و کنترل امضا.
- بررسی required checks مربوط به PR و release با توجه به دسترسی مدیریتی.
- اندازه‌گیری cache hit/miss و فضای دیسک در چند run دیگر پیش از هر تغییر در Rust cache Android.

### PR #6 — مستندات پروژه و ممیزی معماری ماژولار
- وضعیت: ادغام‌شده.
- شاخه: `development` → `main`.
- Merge commit: `c84a8af53faa7de3e0eb71a6c187e9f37b703b17`.
- خروجی: README به‌روز، فهرست مستندات، وضعیت پروژه، نقشه راه، تاریخچه تغییرات، ممیزی ماژولار، مالکیت ۳۰ جدول، گراف وابستگی، مرزبندی پیشنهادی و طرح قرارداد ماژول.
- اصلاحات workflow: حذف trigger شاخه قدیمی، افزودن push trigger برای development و یکسان‌سازی concurrency groupها.
- اصلاح تست E2E دسکتاپ: assertion از toast گذرا به بسته‌شدن dialog تأیید تغییر کرد؛ تست پاک‌سازی و بازیابی Backup را بررسی می‌کند.
- اصلاح Trash: purge مشتری/سرنخ فقط follow-up و interaction متعلق به همان والد و بدون والد جایگزین را حذف می‌کند؛ orphanهای مستقل حفظ می‌شوند.
- CI روی head نهایی `85d429e2e41f51a959f62675d4572a586fd200e7`: Windows Run `48026475225` و Android Run `48026475331` هر دو success.
- پس از Merge، شاخه development با Fast-forward امن به main همگام شد؛ compare نهایی `main...development` برابر `identical` با ahead=0 و behind=0 بود.
- هیچ تغییری به upstream عمومی `Tigerir43/DaftarKar` ارسال نشد.
- [مشاهده PR #6](https://github.com/payamsystem/DaftarKar-Private/pull/6)
- [مشاهده Merge commit](https://github.com/payamsystem/DaftarKar-Private/commit/c84a8af53faa7de3e0eb71a6c187e9f37b703b17)

### PR #5 — زیرساخت فرمان محلی اتمیک Sync
- وضعیت: ادغام‌شده.
- Merge commit: `163db5fd29e59826c62046814055918e23dba53d`.
- خروجی: helper `executeLocalCommand` برای انجام mutation محلی و درج Outbox در یک تراکنش Dexie؛ اعتبارسنجی ورودی و rollback در شکست.
- تست‌ها: موفقیت اتمیک، rollback mutation، شناسه operation تکراری، payload نامعتبر، base revision نامعتبر و dependency تکراری.
- CI: workflowهای ویندوز و اندروید PR موفق؛ شامل build و آزمون‌های نصب/اجرا.
- محدودیت: هیچ سرویس تجاری هنوز به این helper متصل نشده و Sync شبکه‌ای وجود ندارد.
- [مشاهده Merge commit](https://github.com/payamsystem/DaftarKar-Private/commit/163db5fd29e59826c62046814055918e23dba53d)

### PR #4 — تثبیت Android emulator
- وضعیت: ادغام‌شده.
- Merge commit: `1e023f906856547d7782a406432a19c8f6f2759e`.
- خروجی: جایگزینی پیکربندی emulator پرهزینه/ناپایدار با AOSP و منابع کمتر.
- نتیجه گزارش‌شده: ۱۴ تست device/emulator موفق.
- محدودیت: موفقیت emulator معادل آزمون همه دستگاه‌های واقعی نیست.

### PR #3 — بهبود Android CI
- وضعیت: ادغام‌شده.
- Merge commit: `489934f859e2b7702226ec805cd92f2a0ef4c1ca`.
- خروجی: پاک‌سازی فضای runner و اجرای workflow اندروید روی PR.
- نکته تاریخی: پیکربندی اولیه Google APIs به مشکل Google Play Services/ANR خورد؛ در PR #4 اصلاح شد.

### PR #2 — اصلاح تست Dexie query
- وضعیت: ادغام‌شده.
- Merge commit: `364d8cd2606ba1914ffd822c74662851fa41c6f3`.
- خروجی: اصلاح استفاده از `.count()` بعد از `.equals()` در تست TypeScript.
- نتیجه گزارش‌شده: typecheck، lint، unit، browser E2E و web build موفق.

### PR #1 — جداول اولیه Sync
- وضعیت: ادغام‌شده.
- Merge commit: `b140d1b442a3d95d5e8b99d591daf738f999f2ec`.
- خروجی: migration افزایشی Dexie برای جداول داخلی Sync و تست schema.

## قواعد ثبت آینده

برای هر PR جدید ثبت شود:
- هدف و دلیل تغییر
- فایل‌ها/حوزه‌های تحت تأثیر
- migration و اثر بر داده‌های قبلی
- تست‌ها و workflowها با نتیجه واقعی
- لینک PR و SHA کامل merge commit
- تصمیمات و ریسک‌های باز
- اثر تغییر بر مرحله و نقشه راه


### فاز دوم ممیزی — ماتریس Read/Write جداول
- وضعیت: PR #10 ادغام‌شده؛ CI روی head دقیق موفق؛ ماتریس همچنان پیش‌نویس ممیزی است.
- افزوده‌شده: `MODULE_READ_WRITE_MATRIX.md` با فهرست ۳۰ جدول Dexie، مالک write شناسایی‌شده، وابستگی‌های بین‌جدولی، transaction scope و موارد باز.
- یافته‌های اولیه: F2-01 حذف Category و app_settings غیراتمیک؛ F2-02 چند مسیر همگام‌سازی Reminder پس از commit؛ F2-03 چند مسیر validation-reference/write بدون مرز transaction مشترک؛ F2-04 نبود Sync end-to-end؛ F2-05 ابهام در استفاده از notification_state.
- هیچ فایل runtime، schema، migration یا تستی تغییر نکرده است.
- اصلاح دقت گزارش: backup_history و snapshots در schema واقعی ثبت شده‌اند؛ ادعای اولیه نبود آن‌ها ناشی از خروجی ناقص بود و پس گرفته شد.


### 2026-12-10 — PR #10: ماتریس اولیه Read/Write فاز دوم
- PR: [#10](https://github.com/payamsystem/DaftarKar-Private/pull/10)
- Merge commit: `9669fed981602ba0da9239f6cc6c090db8085405`.
- Head بررسی‌شده: `1d307f3cd37d240c07e5285910a572365e4b2465`.
- CI: Run #113 / `48415900891`؛ چهار job verify، Windows، Android APK/Rust و Android emulator همگی success.
- دامنه: ۶ فایل مستنداتی، ۲۷۲ خط اضافه؛ هیچ runtime/schema/migration/test تغییر نکرد.
- پس از Merge، `development` با fast-forward امن به main منتقل شد؛ compare نهایی identical و تعداد PRهای باز صفر بود.
- ادامه: تکمیل AST read-consumer/direct-DB audit و شواهد FK/delete/restore/Backup پیش از هر refactor اجرایی.


### بهینه‌سازی CI مبتنی بر مسیر — نسخه دوم
- شاخه جدید ci/path-aware-validation-v2 از main فعلی ساخته شد تا تاریخچه واگرا و Workflow معیوب نسخه قبلی وارد نشود.
- Triggerهای سطح Workflow بدون paths هستند؛ تصمیم Skip در job طبقه‌بندی fail-closed انجام می‌شود.
- سناریوهای classifier برای docs-only، Android-only، Desktop-only، shared، dependency/workflow، development push، feature/main push، manual/empty diff و مسیر ناشناخته اضافه شدند.
- وضعیت: در انتظار اجرای PR و تأیید واقعی GitHub Actions؛ صرفه‌جویی زمانی هنوز اندازه‌گیری نشده است.

---

## 2026-12-11 — PR #14 و ممیزی کلی

- PR #14 برای انتقال تاریخچهٔ همگام‌سازی‌شدهٔ `development` به `main` ادغام شد؛ commit `2c7a3fac8dbed87a9b54c59f08864f48cf4bf38a`.
- `development` با fast-forward امن به همان commit منتقل شد؛ مقایسهٔ شاخه‌ها `identical`، ahead=0 و behind=0.
- Run `48751704843` / #129 روی پنج Job موفق شد؛ ۱۰ سناریوی classifier و تمام مراحل verify، Windows و Android موفق بودند.
- ممیزی سورس نشان داد Outbox helper اتمیک است، اما Serviceهای تجاری هنوز به آن متصل نیستند؛ Push/Pull، Backend و conflict resolution عملیاتی نیستند.
- مشخص شد `DB_SCHEMA_VERSION` در Backup استفاده می‌شود و نمایندهٔ نسخهٔ فرمت Backup است، نه نسخهٔ Dexie.
- گزارش شواهد و ریسک‌ها در `DEEP_AUDIT_2026-12-11.md` ثبت شد؛ این دور هیچ runtime code یا schema را تغییر نداد.

## 2026-12-12 — تثبیت سیاست شاخه واحد و release مستقل پلتفرم‌ها

- نقشه راه و دفتر تصمیمات با تصمیم جاری مالک هم‌راستا شدند: فقط `main` شاخه توسعه است و مخزن عمداً عمومی می‌ماند.
- سیاست قدیمی `development` و همگام‌سازی خودکار آن به‌عنوان تاریخچه منسوخ علامت‌گذاری شد.
- release trackهای پلتفرم مستقل‌اند؛ هر پلتفرم فقط با دستور صریح مالک و از SHA مشخص Sync یا منتشر می‌شود.
- هیچ کد اجرایی، schema، داده یا artifact انتشار در این تغییر مستنداتی تغییر نکرد.

## 2026-12-12 — اولین انتشار رسمی Web و تأیید مجدد iOS Simulator

- Web Release: [web/v1.0.0](https://github.com/payamsystem/DaftarKar-Private/releases/tag/web/v1.0.0).
- Source SHA: 92d11e53ea0cd3030667f24cef9058682f81f813.
- Workflow Run: [48905027170](https://github.com/payamsystem/DaftarKar-Private/actions/runs/48905027170). classifier، shared checks، artifact وب و job انتشار موفق شدند؛ jobهای native لغو شدند و نتیجهٔ کلی Run cancelled بود.
- Release شامل bundle وب، SHA256SUMS.txt و RELEASE-METADATA.txt است.
- iOS Simulator: [Run 48905338368](https://github.com/payamsystem/DaftarKar-Private/actions/runs/48905338368) با نتیجه success؛ ساخت، نصب و launch موفق و artifact daftar-ios-simulator ذخیره شد.
- Runهای دستی #242 تا #245 لغو شدند؛ این اجراها موفقیت ساخت پلتفرم محسوب نمی‌شوند.
- محدودیت‌های انتشار حفظ شدند: Android نیازمند signing production، macOS نیازمند signing/notarization و iOS نیازمند device build/signing است.


## 2026-12-12 — کشف و ثبت Gate تغییرناپذیری GitHub Releases

- پس از انتشار Web، شیء Release از GitHub API بازخوانی شد؛ مقدار immutable=false بود.
- نتیجه: انتشار Web رسمی است و checksum دارد، اما قفل تغییرناپذیری GitHub روی آن اعمال نشده است.
- سیاست و Roadmap اصلاح شد تا انتشارهای بعدی تا فعال‌سازی Settings → Releases → Enable release immutability متوقف بمانند.
- نام Job انتشار در Workflow از «Publish immutable platform release» به «Publish versioned platform release» تغییر یافت؛ منطق build و انتشار در این تغییر رفتاری عوض نشد.

## 2026-12-12 — بسته‌بندی یک‌فایلی خروجی Web برای cPanel

- Workflow در commit `1866a56d48db4d554fa35460fc1516a4bc0ad8d7` تغییر کرد.
- به‌جای بارگذاری مستقیم پوشه `dist/` به‌عنوان artifact، کل محتوای deployable به `Daftar-Web-Site.zip` تبدیل می‌شود.
- کنترل می‌شود که `index.html` و `.htaccess` داخل ZIP باشند؛ سپس فقط ZIP به‌عنوان artifact وب ذخیره می‌شود.
- در GitHub Release، checksum و metadata کنار ZIP باقی می‌مانند؛ برای آپلود سایت روی cPanel فقط فایل ZIP نیاز است.
- انتشار قبلی `web/v1.0.0` دست‌نخورده باقی می‌ماند؛ تغییر برای buildهای بعدی است.


### 2026-12-12 — راهنماهای شش پلتفرم و README دو زبانه
- ۱۲ راهنمای مجزا برای کاربری و توسعه/برنامه‌نویسی Web، Windows، Linux، Android، macOS و iOS اضافه شد.
- README فارسی و انگلیسی جداگانه اضافه شد و README اصلی به‌عنوان صفحه انتخاب زبان بازنویسی شد.
- فهرست مستندات بازسازی شد تا راهنمای هر پلتفرم، اسناد معماری و وضعیت جاری در یک نقطه قابل دسترس باشند.
- وضعیت واقعی انتشار شفاف شد: Windows Release منتشرشده؛ Linux build و smoke test موفق ولی Release با خطای دسترسی 403؛ Web ZIP نیازمند CI؛ Android نیازمند production signing؛ macOS بدون signing/notarization؛ iOS فقط Simulator.
- Commit: `bcdc943c5456ce08884730ef1cbe24dcb0f4deef`.
- Docs-only CI: Run `48950320805` موفق؛ build پلتفرم‌ها عمداً اجرا نشدند.


## 2026-12-12 — یکپارچه‌سازی ROADMAP و PROJECT_STATUS بر اساس شواهد زنده

- ROADMAP.md به‌صورت یک نقشه راه جاری و واحد بازنویسی شد؛ ارجاعات متناقض تاریخی درباره توسعه روی development، وضعیت منسوخ پلتفرم‌ها و مراحل قدیمی حذف شدند.
- PROJECT_STATUS.md از نو به‌عنوان snapshot قابل ممیزی بازنویسی شد؛ وضعیت هر پلتفرم، نسخه، SHA انتشار، immutability، محدودیت‌ها و وضعیت Sync از هم تفکیک شدند.
- وضعیت Run #271 هنگام بازبینی ثبت شد: classifier و shared checks موفق؛ Linux build در حال اجرا؛ نتیجه Release هنوز نامعلوم.
- وضعیت secret RELEASE_TOKEN به‌صورت «ثبت‌شدن توسط مالک تأیید شده، اما کارکرد آن هنوز با Release موفق اثبات نشده» ثبت شد.
- این تغییرات مستنداتی‌اند و runtime، schema، داده یا artifact را تغییر نمی‌دهند.
- مبنای بازبینی: main در commit f13d1011758a8d11213222379dbe477a96afd72b و شواهد GitHub Actions/Release در 2026-12-12.


## 2026-12-12 — اصلاح snapshot پس از نتیجه CI مستندات

- Run #271 با نتیجه cancelled پایان یافت؛ push مستندات به main به‌دلیل concurrency مشترک push و workflow_dispatch، اجرای دستی Linux را پیش از npm ci و پیش از build متوقف کرد. این Run نه build تازه تولید کرد و نه Release.
- Run #272 شکست docs-only داشت، چون git diff --check یک خط خالی اضافه در انتهای ROADMAP را گزارش کرد؛ انتهای فایل اصلاح شد.
- Run #273 نیز با push بعدی و همان سیاست concurrency لغو شد.
- Run #274 با نتیجه success پایان یافت و بررسی whitespace برای commit مستندات موفق بود.
- نتیجه: Linux همچنان Release رسمی تأییدشده ندارد. پس از اتمام commitهای مستنداتی، باید یک workflow_dispatch تازه برای Linux اجرا شود.
- نکته عملیاتی: تا پایان اجرای دستی پلتفرم، از push کردن commitهای جدید به main خودداری شود؛ concurrency فعلی آن‌ها را در یک گروه قرار می‌دهد.


## 2026-12-12 — تکمیل اصلاحات مستندات و اعتبارسنجی نهایی

- Run #275 و #276 به‌علت pushهای متوالی مستندات و concurrency مشترک لغو شدند؛ این Runها ساخت پلتفرمی انجام ندادند.
- Run #277 با نتیجه success پایان یافت؛ classifier و git diff --check موفق بودند و ساخت پلتفرم‌ها طبق docs-only بودن تغییرات skip شد.
- snapshot نهایی PROJECT_STATUS اکنون Run #271 را cancelled پیش از build ثبت می‌کند؛ Linux Release همچنان منتشرشده محسوب نمی‌شود.
- اجرای دستی Linux باید پس از اتمام commitهای مستنداتی دوباره از GitHub Actions آغاز شود.


## 2026-12-12 — تأیید CI آخرین snapshot مستندات

- Commit نهایی یکپارچه‌سازی مستندات در Run #278 / 48954981381 بررسی شد.
- Classifier و Shared checks موفق شدند؛ jobهای پلتفرمی به‌درستی به‌دلیل docs-only بودن تغییرات skip شدند.
- این Run تأییدکننده مستندات است و هیچ ادعایی درباره build یا Release لینوکس ایجاد نمی‌کند.


## 2026-12-12 — انتشار رسمی Linux v1.0.0

- Run #280 / 48955138268 با نتیجه success پایان یافت.
- Source SHA انتشار: `ba1ee57bb621fe0a8c9660aab5cc9bceffe7ee09`.
- Release: `linux/v1.0.0`؛ انتشار رسمی و non-prerelease.
- Release API مقدار `immutable=true` را برگرداند.
- دارایی‌ها:
  - `daftar-kar_1.0.0_amd64.AppImage` — 81,119,736 bytes
  - `daftar-kar_1.0.0_amd64.deb` — 2,526,150 bytes
  - `RELEASE-METADATA.txt`
  - `SHA256SUMS.txt`
- Classifier، Shared checks، Linux desktop build، Debian smoke test و job انتشار موفق شدند.
- secret اختصاصی `RELEASE_TOKEN` برای ایجاد این Release به‌درستی کار کرد.
- مرحله بعد از انتشار: آزمون نصب/ارتقا و استفاده واقعی روی توزیع‌های Linux هدف؛ CI موفق به‌تنهایی جای تست دستگاه واقعی را نمی‌گیرد.


## 2026-12-12 — آزمون نصب واقعی Linux و ماندگاری یادداشت

- مالک گزارش کرد که نسخه Linux را نصب کرده و برنامه به‌خوبی اجرا می‌شود.
- یک یادداشت در برنامه ایجاد شد؛ برنامه به‌طور کامل بسته و دوباره اجرا شد؛ یادداشت پس از اجرای مجدد همچنان موجود بود.
- این نتیجه به‌عنوان آزمون دستی گزارش‌شده توسط مالک ثبت می‌شود، نه نتیجه CI یا آزمون مستقل اجراشده توسط دستیار.
- نام توزیع/نسخه Linux و نوع بسته نصب‌شده در گزارش مشخص نبود؛ آزمون ارتقا و سازگاری توزیع‌های دیگر همچنان باز است.
- این آزمون فقط persistence محلی را تأیید می‌کند و Sync چنددستگاهی را اثبات نمی‌کند.
- پس از ثبت این وضعیت، Run #281 / 48956301623 برای commit مستندات قبلی با نتیجه success تأیید شد.


## 2026-12-12 — همگام‌سازی ممیزی Read/Write با سورس فعلی

- آخرین commit مستندات پیش از این اصلاح: `7332c47d042c51f1cafad6ba0bca65657149f339`؛ Run #284 / 48957125177 برای آن commit با نتیجه success تأیید شد.
- ممیزی فایل‌های جاری `settings.ts`، `obligations.ts` و `content.ts` نشان داد یافته‌های اولیه F2-01، F2-02 و F2-06 در مسیرهای نام‌برده اصلاح شده‌اند؛ متن‌های قدیمی ماتریس با وضعیت فعلی جایگزین شدند.
- مسیرهای create/update نمونه در Growth، Marketing، Ideas و AI Tools نیز با transaction مشترک validation/write مستند شدند؛ این موضوع جایگزین ممیزی کامل سایر callsiteها نیست.
- مبنای ماتریس به SHA فعلی main به‌روزرسانی شد و Run #284 به سابقه وضعیت افزوده شد.
- این تغییر صرفاً مستنداتی است؛ هیچ runtime code یا رفتار محصول تغییر نکرده است.


## 2026-12-12 — تکمیل بررسی direct DB access و notification_state

- بازبینی فایل‌های جاری در main، برخلاف برداشت اولیه ماتریس، وجود مصرف فعال `notification_state` را تأیید کرد: `Overlays.tsx::markRead` مستقیم bulkPut می‌کند و `NotificationsPanel` از Store می‌خواند.
- این جدول از نظر Sync باید Device Local بماند، اما در `DATA_TABLES` و Backup فعلی قرار دارد؛ سیاست Backup portability هنوز تصمیم‌گیری نشده است.
- مسیر مستقیم DB در `Settings.tsx` برای `wipeAllData()` سپس `ensureDefaults(getDb())` نیز دوباره تأیید شد؛ هر دو مسیر در ماتریس ثبت شدند.
- این تغییر مستنداتی است و runtime code را تغییر نمی‌دهد. مبنای بررسی: `0ab9b60063dd5e9cb9ff3a29bde7844f5e148dfa`.


## 2026-12-12 — متمرکزسازی write وضعیت خواندن اعلان‌ها

- مسیر مستقیم `getDb().notification_state.bulkPut` از `Overlays.tsx` حذف شد و به `services/notificationState.ts::markNotificationsRead` منتقل شد.
- برای service تست واحد اضافه شد: ثبت چند کلید، deduplicate، به‌روزرسانی timestamp و ورودی خالی.
- خواندن از Store بدون تغییر باقی ماند؛ سیاست Device Local در برابر Backup portability هنوز باز است و عمداً تغییر داده نشد.
- تغییرات روی main با CI کامل مربوط به سورس اعتبارسنجی خواهند شد؛ مبنای قبل از تغییر: `52022a69add0df051d1a63c9dda742a7746485bb`.
