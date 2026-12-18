## Backup قابل‌انتقال — طراحی رمزگذاری (2026-12-18)

- PR #74 در main ادغام شده و فقط فایل خروجی قابل‌انتقال را با گذرواژه رمزگذاری می‌کند؛ این تصمیم به معنی رمزگذاری IndexedDB، Snapshotهای خودکار یا حافظه دستگاه نیست.
- طرح پیشنهادی از Argon2id v1.3 برای مشتق‌سازی کلید و AES-256-GCM برای محرمانگی و صحت‌سنجی استفاده می‌کند. salt و IV تصادفی‌اند و metadata header با AAD احراز اصالت می‌شود.
- پارامترهای KDF از فایل ورودی آزادانه پذیرفته نمی‌شوند؛ نسخه/پارامترهای ناشناخته قبل از اجرای KDF رد می‌شوند تا از resource exhaustion جلوگیری شود.
- فایل‌های plaintext قدیمی باید همچنان قابل Import باشند؛ encrypted container نسخه مستقل دارد و payload پس از decrypt از همان validator فعلی عبور می‌کند.
- گذرواژه یا کلید مشتق‌شده ذخیره یا log نمی‌شود. گذرواژه گم‌شده قابل بازیابی نیست. خطای گذرواژه اشتباه و فایل tampered با پیام عمومی نمایش داده می‌شود.
- KDF profile فعلی هنوز provisional است؛ benchmark CI روی x64/ARM64 جای benchmark روی WebView و دستگاه‌های حداقل Android/iOS را نمی‌گیرد. محدودیت حافظه، سقف فایل و fail-closed بودن crypto.subtle باید روی دستگاه‌های هدف تأیید شوند.
- **ریسک باز:** DB/IndexedDB و Snapshotهای محلی همچنان رمزگذاری سراسری ندارند؛ این موضوع با encrypted portable Backup حل نمی‌شود. پیاده‌سازی Backup رمزگذاری‌شده در PR #74 ادغام شده است؛ با این حال هیچ DB encryption یا migration برای IndexedDB/Snapshotهای محلی انجام نشده است.

---

## Web/PWA — نتیجه آزمون CSP ایزوله (2026-12-18)

- PR #67 در main ادغام شد (commit fcdb726309b837550646eab139cf5f061350a94c). build تولیدی وب در Playwright با هدر Report-Only و سپس با همان سیاست در حالت Enforce، روی preview ایزوله CI آزمایش شد؛ هر دو اجرا موفق بودند.
- آزمون همه routeهای برنامه، same-origin network requests، Service Worker registration/control و offline reload را پوشش داد؛ هیچ violation و هیچ درخواست خارجی ثبت نشد. این آزمون، پاسخ واقعی cPanel یا سایت زنده را پوشش نمی‌دهد.
- Zod 4.6.7 با z.config({ jitless: true }) در bootstrap برنامه پیکربندی می‌شود تا مسیر JIT مبتنی بر new Function استفاده نشود؛ سیاست به unsafe-eval نیاز ندارد.
- Sonner 2.0.8 یک stylesheet ثابت را در عنصر style تزریق می‌کند و React در چند مؤلفه style attribute پویا تولید می‌کند. سیاست کاندید به همین دلیل inline styleها را مجاز می‌کند؛ inline script و unsafe-eval همچنان ممنوع‌اند. این مصالحه باید در threat review حفظ شود و در صورت استخراج CSS/حذف style props پویا محدودتر شود.
- سیاست کاندید script-src 'self'، connect-src 'self'، worker-src 'self'، object-src 'none'، base-uri 'self'، frame-ancestors 'none' و form-action 'self' دارد؛ منابع تصویر self data: blob: و فونت self data: هستند.
- artifact بررسی‌شده 116 فایل دارد؛ .htaccess موجود و تمام 115 رکورد SHA256 معتبرند.
- ریسک باز TM-04: فایل public/.htaccess در مخزن هنوز CSP/security header اعمال نمی‌کند و headerهای واقعی cPanel/psqh.ir بررسی نشده‌اند. هیچ تغییر یا deploy زنده انجام نشده است. تا بررسی response header واقعی و Report-Only قابل پایش روی هاست، CSP production را فعال‌شده تلقی نکنید.

---

# مدل تهدید و ریسک امنیتی دفتر کار

- تاریخ بازبینی: 2026-12-18
- نسخه مبنا: شاخه `main` در زمان ایجاد این سند
- وضعیت: ارزیابی اولیه مبتنی بر کد و اسناد؛ آزمون نفوذ یا ارزیابی مستقل انجام نشده است.
- دامنه: Web/PWA، Windows، Linux، Android، macOS، iOS، فایل‌های Backup و زنجیره ساخت/انتشار.
- اسناد مرتبط: `SECURITY.md`، `ANDROID.md`، `ARCHITECTURE_SYNC.md`، `SYNC_PROTOCOL.md`، `SYNC_SCOPE_AND_PLATFORM_AUDIT.md`.

## بازبینی کد و تصمیم‌های امنیتی — 2026-12-18

### XSS و رندر محتوای کاربر
- بازبینی ایستای شاخه `main` روی commit `f1cc0aa21b00f559028a5176670aa0644c5266ee` و جست‌وجوی کد برای `dangerouslySetInnerHTML`، `innerHTML`، `outerHTML`، `insertAdjacentHTML`، `DOMParser`، `window.open` و الگوهای اجرای پویا، sink مستقیم شناخته‌شده‌ای در کد برنامه نشان نداد.
- متن یادداشت‌ها و داده‌های نمایشی از طریق JSX/React رندر می‌شوند؛ React در حالت عادی متن را escape می‌کند. این نتیجه ممیزی ایستا است، نه آزمون نفوذ یا اثبات نبود XSS در تمام مسیرها و وابستگی‌ها.
- helperهای لینک و مرز خروج Android schemeهای پشتیبانی‌نشده را رد می‌کنند و تست رگرسیون دارند.
- **شکاف باقی‌مانده:** CSP در `tauri.conf.json` برای WebView تعریف شده، اما `daftar/public/.htaccess` برای Web/PWA هیچ CSP یا header امنیتی اعمال نمی‌کند. سیاست واقعی میزبان cPanel نیز از سورس قابل اثبات نیست؛ باید قبل از بستن TM-04 در محیط زنده بررسی و سپس header سازگار با خروجی production اضافه شود.

### Web/PWA — ممیزی منبع‌های CSP پس از PR #61
- PR #61 در commit `3d5eff7cee4a1d26719a0c647d281e9384f12af0` ادغام شد و اسکریپت synchronous تم را از HTML inline به `/theme-init.js` هم‌مبدأ منتقل کرد.
- ثبت Service Worker با `vite-plugin-pwa`/Workbox و `virtual:pwa-register` در build تولیدی وب انجام می‌شود؛ Workbox فایل‌های build را cache و navigation را به `/index.html` fallback می‌کند.
- فونت Vazirmatn از dependency محلی بسته‌بندی می‌شود. در source review، inline styleهای React در نمودارها و مؤلفه‌های رابط مشاهده شد؛ بنابراین سیاست سخت‌گیرانه style باید با این الگوها سازگار شود، نه اینکه بدون آزمون enforce شود.
- لینک‌های خارجی WhatsApp/Instagram مقصدهای navigation کاربرند و به‌تنهایی مجوز `connect-src` خارجی را توجیه نمی‌کنند. فهرست نهایی originها باید از artifact و DevTools Network استخراج شود.
- `public/.htaccess` هنوز CSP یا security header تعریف نمی‌کند؛ هدرهای واقعی cPanel تأیید نشده‌اند. تا تکمیل بررسی artifact، آزمون Report-Only و regression آفلاین، CSP روی وب enforce نشود.

### Native / Tauri و Android
- فرمان سفارشی Rust تنها `save_file` است؛ از دیالوگ ذخیره‌سازی سیستم‌عامل استفاده می‌کند و مسیر فایل را مستقیماً از صفحه دریافت نمی‌کند. capability دسکتاپ فقط `core:default` و capability اندروید علاوه بر آن مجوزهای اعلان و خروج برنامه را دارد؛ مجوز گسترده فایل‌سیستم در capability مشاهده نشد.
- Android release manifest بررسی‌شده فاقد `INTERNET` است، `allowBackup=false` دارد و فقط `POST_NOTIFICATIONS` را به‌عنوان مجوز عادی نگه می‌دارد؛ این نتیجه باید برای هر artifact نهایی دوباره تأیید شود.
- پل `DaftarAndroid` با `addJavascriptInterface` دو متد محدود دارد: تغییر تم و بازکردن مقصدهای `tel:`، `mailto:` و `http(s):`. چون این پل در WebView به JavaScript صفحه ارائه می‌شود، مرز navigation باید فقط originهای واقعی برنامه را بپذیرد.
- **یافته و اصلاح PR #60 (ادغام‌شده):** تابع `stays_in_app` اکنون پذیرش را به `http(s)://tauri.localhost`، `tauri://localhost` و دقیقاً `about:blank` محدود می‌کند و برای `data:`، `blob:` و `tauri://evil.example` تست منفی دارد. PR #60 در commit `8d9e4df` با CI سبز ادغام شد.
- آزمون نفوذ مستقل، بررسی کامل entitlementهای iOS و آزمون روی دستگاه واقعی iOS انجام نشده است.

### رمزگذاری داده محلی و Backup
- Backup JSON و CSV بدون رمزگذاری مستقل برنامه صادر می‌شوند؛ داده IndexedDB/Dexie نیز در وضعیت فعلی رمزگذاری application-level اثبات‌شده ندارد. حفاظت فعلی به امنیت حساب و دستگاه/مرورگر وابسته است.
- **تصمیم این مرحله: عدم افزودن رمزنگاری شتاب‌زده یا migration دیتابیس.** رمزگذاری کل DB بر جست‌وجو، indexها، راه‌اندازی، قفل/بازگشایی، بازیابی، چندپلتفرمی‌بودن و انتقال دستگاه اثر می‌گذارد؛ تغییر بدون طراحی کلید و recovery می‌تواند باعث از دست‌رفتن غیرقابل‌بازیابی داده شود.
- مسیر پیشنهادی برای طراحی جداگانه: ابتدا قالب Backup رمزگذاری‌شده با گذرواژه و KDF استاندارد و رمزنگاری authenticated، همراه با حفظ امکان import پشتیبان‌های قدیمی؛ سپس طرح مستقل رمزگذاری DB با adapter امن هر پلتفرم و UX بازیابی. الگوریتم، پارامترها و کتابخانه تا بررسی نسخه‌های پشتیبانی‌شده و آزمون سازگاری انتخاب نهایی نشده‌اند.
- تا آن زمان، Backup/CSV باید محرمانه تلقی و خارج از محل امن به اشتراک گذاشته نشوند.

### دامنه و محدودیت ممیزی
- این بازبینی static source/configuration review است؛ penetration test، fuzzing کامل، ارزیابی مستقل یا تأیید همه artifactهای منتشرشده انجام نشده است.
- TM-04 برای CSP وب، TM-01/TM-02 برای طراحی رمزگذاری، و آزمون iOS/Backend آینده همچنان باز می‌مانند.

## 1. خلاصه اجرایی و مرز ادعا

دفتر کار در وضعیت فعلی یک برنامه local-first است. داده‌های کسب‌وکار در پایگاه داده محلی Dexie/IndexedDB نگهداری می‌شوند. ورود کاربر، حساب ابری، Backend عملیاتی و Sync چنددستگاهی هنوز پیاده‌سازی نشده‌اند. بنابراین این سند بین کنترل‌های موجود، تصمیم‌های معماری آینده و موارد اثبات‌نشده تمایز می‌گذارد.

این سند گواهی امنیت، آزمون نفوذ، تأیید رمزنگاری داده در سطح برنامه یا تضمین ایمنی همه پلتفرم‌ها نیست. وضعیت هر کنترل باید با آزمون مربوطه اثبات شود.

## 2. دارایی‌های مورد حفاظت

| دارایی | حساسیت | محل/وضعیت فعلی |
|---|---|---|
| اطلاعات مالی، تراکنش‌ها، حساب‌ها و بدهی‌ها | بسیار بالا | ذخیره‌سازی محلی Dexie/IndexedDB |
| اطلاعات مشتریان، تماس‌ها و تعاملات | بالا | ذخیره‌سازی محلی |
| پروژه‌ها، تسک‌ها، یادداشت‌ها و اسناد پیوست | متوسط تا بالا | ذخیره‌سازی محلی؛ بسته به محتوا |
| تنظیمات و وضعیت اعلان‌ها | متوسط | ذخیره‌سازی محلی |
| فایل Backup و CSV | بسیار بالا | فایل قابل خروج از دستگاه؛ Backup فعلی JSON بدون رمزگذاری مستقل |
| کلید امضای Android و اسرار CI | بحرانی | اسرار/Environment گیت‌هاب؛ نباید در کد یا log ظاهر شوند |
| کد منبع، وابستگی‌ها و artifact انتشار | بالا | مخزن GitHub و زنجیره CI |
| هویت، نشست و داده Sync | آینده | هنوز Backend و حساب عملیاتی وجود ندارد |

## 3. کاربران و مهاجمان مورد بررسی

- کاربر عادی که دستگاه یا فایل Backup او گم، سرقت یا در اختیار فرد دیگری قرار می‌گیرد.
- مهاجم محلی با دسترسی محدود به حساب سیستم‌عامل یا فایل‌های خروجی.
- مهاجم وب که تلاش می‌کند از ورودی، URL، محتوای ذخیره‌شده یا وابستگی آسیب‌پذیر به اجرای کد یا دسترسی داده برسد.
- فایل Backup دست‌کاری‌شده یا بسیار بزرگ که برای مصرف حافظه/CPU یا دورزدن اعتبارسنجی ساخته شده است.
- وابستگی، Action، ابزار ساخت یا artifact آلوده در زنجیره تأمین.
- در معماری آینده: کاربر احرازنشده، عضو workspace دیگر، دستگاه لغوشده، مهاجم بین‌راهی یا مهاجم دارای توکن سرقت‌شده.

## 4. مرزهای اعتماد و جریان داده

1. **رابط کاربری و ورودی کاربر:** داده فرم‌ها، جست‌وجو، URLها و فایل‌های انتخاب‌شده ورودی غیرقابل‌اعتماد هستند.
2. **Web/PWA و مرورگر:** مبدأ وب، Service Worker، IndexedDB و فایل‌های دانلودی تحت سیاست‌های مرورگر و امنیت origin قرار دارند.
3. **Tauri WebView و پل Native:** هر فرمان native مرز اعتماد است. قابلیت‌ها باید حداقلی باشند و ورودی فرمان‌ها اعتبارسنجی شود.
4. **ذخیره‌سازی محلی سیستم‌عامل:** حفاظت آن به حساب سیستم‌عامل، رمزگذاری دستگاه و سیاست Backup سیستم‌عامل وابسته است؛ رمزگذاری مستقل برنامه در وضعیت فعلی اثبات نشده است.
5. **فایل‌سیستم و Backup:** فایل انتخاب‌شده ممکن است مخرب، ناقص، افشاگر یا بسیار بزرگ باشد. خروجی Backup نیز داده حساس را به خارج از پایگاه داده منتقل می‌کند.
6. **GitHub و CI:** کد، lockfile، Actions، secrets، امضا و artifactها مرز اعتماد زنجیره ساخت هستند.
7. **Backend/Sync آینده:** تا زمان پیاده‌سازی، این مرز عملیاتی نیست. طراحی باید احراز هویت، workspace authorization، TLS، session revocation و اعتبارسنجی سمت سرور را پیش‌شرط کند.

## 5. کنترل‌های مشاهده‌شده در کد/مستندات

- برنامه به‌صورت local-first طراحی شده و برای کار عادی به حساب یا Backend نیاز ندارد.
- در مستند Android تصریح شده که برنامه مجوز INTERNET و دسترسی گسترده حافظه درخواست نمی‌کند؛ این ادعا باید در هر artifact اندروید با manifest نهایی بازبینی شود.
- قابلیت Tauri پیش‌فرض مشاهده‌شده فقط `core:default` را اعلام می‌کند؛ فرمان‌ها و capabilityهای هر پلتفرم باید جداگانه ممیزی شوند.
- CSP دسکتاپ محدودکننده تعریف شده است: `default-src 'self'`، محدودیت script، `object-src 'none'` و `frame-ancestors 'none'`. سیاست Web/PWA و headerهای cPanel باید جداگانه تأیید شوند.
- واردکردن Backup پیش از اعمال داده، JSON را parse و envelope، نسخه، جدول‌ها، schema ردیف‌ها و روابط را بررسی می‌کند. فایل انتخابی در UI سقف ۵۰ MiB دارد.
- Backup فعلی JSON و بدون رمزگذاری مستقل است؛ کاربر باید آن را مانند سند محرمانه نگه دارد.
- schema ردیف‌های Backup از Zod استفاده می‌کند. مسیر import از ورودی غیرقابل‌اعتماد است؛ استفاده از API بومی Zod 4 و آزمون آرایه‌های بزرگ در PR #54 در حال بررسی است.
- CI دارای workflow مستقل ممیزی npm، SBOM و Android Gradle dependency audit است. تولید SBOM به معنی نبود آسیب‌پذیری نیست.
- اسرار امضای تولیدی Android باید فقط در GitHub Environment باقی بمانند؛ مقدار secret هرگز در مستندات، خروجی workflow یا log چاپ نشود.

## 6. ثبت تهدیدها و ریسک‌های باقیمانده

| شناسه | تهدید/سناریو | اثر | کنترل فعلی/وضعیت | اقدام لازم |
|---|---|---|---|---|
| TM-01 | دسترسی فیزیکی یا حساب سیستم‌عامل دیگر به داده محلی | افشای داده مالی و مشتریان | حفاظت وابسته به OS؛ رمزگذاری مستقل برنامه اثبات نشده | تصمیم رمزگذاری at-rest، قفل برنامه/احراز مجدد و آزمون هر پلتفرم |
| TM-02 | سرقت یا اشتراک‌گذاری فایل Backup/CSV | افشای کامل داده خروجی | هشدار UI و مستندات؛ Backup بدون رمزگذاری | طراحی رمزگذاری اختیاری/اجباری Backup، مدیریت کلید و بازیابی؛ بدون ادعای امنیت تا آزمون |
| TM-03 | Backup مخرب یا بیش‌ازحد بزرگ | مصرف حافظه/CPU، crash یا داده نامعتبر | سقف ۵۰ MiB در UI و اعتبارسنجی schema؛ hardening Zod در PR #54 | محدودیت اندازه در لایه سرویس، محدودیت تعداد ردیف/آرایه و تست resource exhaustion |
| TM-04 | XSS یا محتوای تزریق‌شده در WebView | خواندن/تغییر داده محلی و اجرای عملیات | CSP دسکتاپ؛ باید sinkهای DOM و سیاست Web را ممیزی کرد | بررسی DOM XSS، HTML injection، CSP نهایی و regression test |
| TM-05 | فرمان Native بیش‌ازحد مجاز | دسترسی فایل/سیستم خارج از انتظار | capability پیش‌فرض محدود؛ بررسی کامل فرمان‌ها هنوز لازم | inventory فرمان‌ها، allowlist و تست مجوز هر پلتفرم |
| TM-06 | سوءاستفاده از file picker/deep link | خواندن فایل ناخواسته یا بازکردن مقصد مخرب | file picker محدود به انتخاب کاربر؛ deep linkها باید بررسی شوند | اعتبارسنجی نوع/اندازه/محتوا و allowlist مقصدهای خارجی |
| TM-07 | وابستگی یا GitHub Action آلوده/آسیب‌پذیر | تغییر کد یا artifact | lockfile، SBOM و audit workflow موجود | رفع هشدارهای production، pin کردن Actionها، کنترل provenance و بازبینی دوره‌ای |
| TM-08 | افشای کلید امضا یا token در CI | جعل/انتشار نسخه مخرب | secretها در GitHub Environment نگهداری می‌شوند | محدودسازی دسترسی Environment، rotation و بررسی log/artifact |
| TM-09 | انتشار artifact دست‌کاری‌شده یا اشتباه | نصب نسخه آلوده/غیرقابل‌بازگشت | workflowهای پلتفرمی و release وجود دارند | checksum، provenance، تفکیک build/test/release و rollback gate |
| TM-10 | سرقت دستگاه یا Backup سیستم‌عامل | افشای داده محلی | در Android، Backup سیستم‌عامل طبق مستند غیرفعال شده؛ سایر پلتفرم‌ها نیازمند تأیید | بررسی سیاست backup OS، پوشه خصوصی و حذف داده برای هر پلتفرم |
| TM-11 | دسترسی بین workspaceها در Sync آینده (IDOR) | افشای/تغییر داده دیگران | Backend عملیاتی وجود ندارد | استخراج workspace از هویت احراز‌شده، مجوز در هر endpoint و تست منفی cross-workspace |
| TM-12 | سرقت/بازپخش refresh token در Sync آینده | تصاحب حساب/دستگاه | هنوز پیاده‌سازی نشده | token rotation، hash سمت سرور، revocation، secure storage و آزمون replay |
| TM-13 | تعارض یا حذف مخرب داده در Sync آینده | از دست رفتن داده مالی | پروتکل هدف، tombstone و conflict handling را الزام می‌کند | تراکنش اتمیک، idempotency، conflict UI و آزمون قطع/وصل و replay |
| TM-14 | log یا telemetry حاوی اطلاعات شخصی | افشای داده | سیاست نهایی telemetry هنوز ثبت/تأیید نشده | ممنوعیت ثبت payload/توکن/اطلاعات مالی و تست redaction |

## 7. الزامات امنیتی برای Sync و Backend آینده

این موارد تا قبل از فعال‌سازی Sync باید معیار پذیرش باشند:

- HTTPS اجباری و عدم قرار دادن token در URL.
- احراز هویت و کنترل مجوز workspace در تک‌تک endpointها؛ عدم اعتماد به `workspace_id` ارسالی کلاینت.
- access token کوتاه‌عمر، refresh rotation و امکان لغو نشست/دستگاه.
- ذخیره token در Keychain/Keystore یا adapter امن پلتفرم؛ عدم استفاده از localStorage/IndexedDB برای refresh token.
- rate limit، سقف payload، pagination، schema validation و خطاهای بدون افشای جزئیات داخلی.
- idempotency، revision سمت سرور، cursor اتمیک و عدم استفاده از last-write-wins برای داده مالی.
- عدم ارسال داده به Sync، AI یا telemetry بدون رضایت روشن و قابل لغو.
- آزمون IDOR/cross-workspace، replay، revoked device، CSRF در صورت cookie auth، TLS و رفتار قطع/وصل.

## 8. آزمون‌ها و release gates پیشنهادی

### هر تغییر کد
- typecheck، lint، unit/integration و coverage؛
- آزمون regression برای Backup، روابط داده و رد فایل ناقص؛
- npm audit کامل و production-only؛
- SBOM و بررسی تغییر dependency؛
- بررسی CodeQL و نتایج امنیتی CI.

### پیش از انتشار هر پلتفرم
- بازبینی manifest، permissionها، capabilityها، CSP و external origins در artifact نهایی؛
- بررسی secret leakage و checksum artifact؛
- آزمون نصب، ارتقا، restart، offline، export/import و حذف؛
- تأیید سیاست ذخیره‌سازی محلی و Backup سیستم‌عامل برای همان پلتفرم.

### پیش از فعال‌سازی Sync
- آزمون API در staging برای auth، authorization، IDOR، replay، rate limit، CSRF و token revocation؛
- آزمون مهاجرت و بازیابی Backup با fixtureهای واقعی؛
- آزمون conflict، duplicate operation، cursor و tombstone؛
- بازبینی privacy notice و رضایت صریح.

## 9. اولویت اجرایی

1. **P0:** تکمیل رفع advisoryهای production در KAN-40؛ بررسی واقعی npm audit پس از تغییر Zod.
2. **P0:** تکمیل Threat Model و ریسک‌های Backup، داده محلی، XSS و زنجیره ساخت در KAN-39.
3. **P1:** required checks، branch protection و release gates در KAN-30؛ دسترسی API به تنظیم branch protection در اتصال فعلی GitHub موجود نیست و باید از سطح مجاز مخزن تأیید شود.
4. **P1 پیش از Sync:** طراحی و آزمون امنیت Backend، workspace authorization و secure token storage.
5. **پیش از انتشار گسترده:** تصمیم رمزگذاری Backup و داده محلی، و ارائه اعلان‌های مجوز/حریم خصوصی در خود برنامه.

## 10. مواردی که هنوز اثبات نشده‌اند

- رمزگذاری مستقل داده محلی در همه پلتفرم‌ها.
- رمزگذاری فایل Backup و حفاظت کلید آن.
- نبود XSS در کل برنامه یا امنیت کامل CSP وب.
- رفتار واقعی مجوزها و manifest در تمام artifactهای نهایی.
- آزمون نفوذ، fuzzing یا ارزیابی مستقل.
- امنیت Backend/Sync؛ چون هنوز پیاده‌سازی نشده است.
- پیکربندی کامل branch protection؛ اتصال فعلی نتوانست endpoint حفاظت شاخه را بخواند.

هر مورد بالا باید پس از آزمون واقعی به‌روزرسانی شود؛ وجود این سند به‌تنهایی به معنی بسته‌شدن ریسک نیست.


## 11. Web/PWA Content Security Policy status — 2026-12-18

- The Tauri desktop CSP is a separate control and does not protect the hosted Web/PWA origin.
- The repository `.htaccess` currently configures routing and cache behavior but does not set CSP or the other security response headers.
- The inline pre-paint theme bootstrap was externalized to `public/theme-init.js` as a preparation step. The script remains synchronous to preserve first-paint theme behavior.
- Do not copy the desktop CSP blindly to the web host. The hosted app needs a policy based on its actual built assets and runtime behavior. In particular, verify dynamic style attributes, local/blob/data images, font loading, module scripts, and Service Worker/update behavior.
- `frame-ancestors` is an HTTP-header directive and cannot be relied on via a CSP meta element. `X-Frame-Options` and other headers must likewise be verified at the response layer.
- Current state: **not enforced**. The live `psqh.ir` headers and cPanel configuration were not accessible for verification. A Report-Only phase needs an observable reporting receiver or a controlled browser-test procedure before production enforcement.
- Acceptance before enforcement: no unexplained CSP violations during representative navigation, data entry, attachment preview, offline launch, SW update, and reconnect; no weakening with broad wildcards; and verified headers on the deployed origin.
