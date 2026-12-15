# دفتر کار برای اندروید

نسخه اندروید همان برنامه «دفتر کار» است: همان رابط فارسی، همان منطق مالی و همان پایگاه داده محلی، درون یک برنامه واقعی اندروید (Tauri 2 + WebView سیستم). هیچ حساب کاربری، سرور یا اینترنتی لازم نیست.

| | |
|---|---|
| نام برنامه | دفتر کار (DaftarKar) |
| ناشر فنی | Payam System |
| شناسه بسته | `ir.daftar.mobile` (شناسه نسخه ویندوز `ir.daftar.desktop` می‌ماند) |
| نسخه | `1.1.2` (کد نسخه `1001002`) |
| حداقل اندروید | ۷٫۰ (API 24) |
| معماری‌ها | APK یکپارچه: arm64-v8a، armeabi-v7a، x86، x86_64 |
| مجوزها | فقط اعلان (`POST_NOTIFICATIONS`) — بدون اینترنت، بدون دسترسی به حافظه و بدون اجرای خودکار پس از روشن‌شدن گوشی |

> نسخه ویندوز (`1.0.0`، شناسه `ir.daftar.desktop`) تغییری نکرده است. شناسه و شماره نسخه اندروید جداگانه در `src-tauri/tauri.android.conf.json` نگه‌داری می‌شود و فقط هنگام ساخت اندروید اعمال می‌شود.

---

## نصب روی گوشی

1. فایل `Daftar-1.1.2-android.apk` را به گوشی منتقل کنید (کابل، بلوتوث، پیام‌رسان) یا از صفحه Releases پروژه در GitHub دانلود کنید.
2. فایل را از «مدیریت فایل» یا «دانلودها» باز کنید.
3. اگر اندروید پرسید، فقط به **همان برنامه‌ای که فایل را باز کرده** (مثلاً Files یا مرورگر) اجازه «نصب برنامه‌های ناشناس» بدهید. لازم نیست هیچ تنظیم امنیتی سراسری را خاموش کنید.
4. «نصب» را بزنید.
5. برنامه **دفتر کار** را از فهرست برنامه‌ها باز کنید.
6. بعد از وارد کردن اطلاعات مهم، یک **پشتیبان** بگیرید (پایین‌تر توضیح داده شده).

چون برنامه خارج از Google Play توزیع می‌شود، اندروید (یا Play Protect) ممکن است هشدار «منبع ناشناس» نشان دهد. این هشدار برای هر برنامه‌ای که از Play نصب نشود طبیعی است. درستی فایل را می‌توانید با مقایسه SHA-256 آن با مقدار منتشرشده در یادداشت انتشار بررسی کنید.

**به‌روزرسانی:** فایل نسخه جدید را روی همان نصب قبلی نصب کنید؛ داده‌ها سر جایشان می‌مانند. برنامه را برای به‌روزرسانی **حذف نکنید** — حذف برنامه، داده‌های آن را هم پاک می‌کند.

---

## داده‌ها کجا هستند؟

- همه اطلاعات در پایگاه داده محلی برنامه (IndexedDB درون WebView، در پوشه خصوصی برنامه) ذخیره می‌شود و با بستن برنامه، توقف اجباری، خاموش و روشن کردن گوشی و نصب نسخه جدید باقی می‌ماند.
- داده‌های ویندوز و اندروید **جدا** هستند و به‌صورت خودکار همگام نمی‌شوند. انتقال بین دو دستگاه فقط با فایل پشتیبان انجام می‌شود.
- پشتیبان‌گیری خودکار گوگل و انتقال دستگاه‌به‌دستگاه برای این برنامه **خاموش** است تا اطلاعات مالی بدون اطلاع شما از گوشی خارج نشود. یعنی با تعویض گوشی یا حذف برنامه، تنها راه برگرداندن اطلاعات فایل پشتیبانی است که خودتان گرفته‌اید.
- داده‌ها **رمزگذاری جداگانه ندارند**؛ فقط با قفل صفحه و رمزگذاری خود اندروید محافظت می‌شوند. فایل پشتیبان هم یک فایل متنی JSON است — آن را مثل یک سند محرمانه نگه دارید.

## پشتیبان‌گیری و بازیابی

**تهیه پشتیبان:** تنظیمات ← پشتیبان‌گیری ← «دانلود فایل پشتیبان». صفحه انتخاب محل ذخیره اندروید باز می‌شود؛ هر جایی را می‌توانید انتخاب کنید (دانلودها، کارت حافظه، Google Drive و…). برنامه هیچ مجوز دسترسی به حافظه نمی‌گیرد.

**بازیابی:** تنظیمات ← پشتیبان‌گیری ← «انتخاب فایل پشتیبان». فایل پیش از اعمال بررسی می‌شود و خطاها به فارسی نشان داده می‌شوند. سپس یکی را انتخاب می‌کنید:

- **جایگزینی کامل** — داده‌های فعلی با محتوای فایل جایگزین می‌شود.
- **ادغام با داده فعلی** — رکوردهای فایل به داده‌های موجود اضافه می‌شوند؛ شناسه‌های تکراری و ارتباط‌ها اصلاح می‌شوند.

پیش از هر بازیابی، برنامه یک **نسخه خودکار** از وضعیت فعلی نگه می‌دارد (۳ نسخه آخر در همان صفحه) تا اگر نتیجه دلخواه نبود برگردید.

**انتقال بین ویندوز و اندروید:** قالب فایل پشتیبان در هر دو یکی است. در ویندوز پشتیبان بگیرید، فایل را به گوشی بفرستید و در اندروید بازیابی کنید (و برعکس).

**خروجی CSV:** همان صفحه ← «خروجی اکسل (CSV)». فایل با کدگذاری UTF-8 و نشانه BOM ساخته می‌شود تا متن فارسی در اکسل و Google Sheets درست دیده شود؛ مبالغ به‌صورت عدد صحیح تومان نوشته می‌شوند.

## اعلان‌ها

اعلان‌ها پیش‌فرض خاموش‌اند. از کارت روی داشبورد، صفحه «یادآوری‌ها» یا تنظیمات ← یادآوری‌ها روشن می‌شوند؛ اندروید فقط همان لحظه اجازه می‌خواهد.

بعد از فعال‌سازی، این موارد حتی وقتی برنامه بسته است اعلام می‌شوند (بدون اینترنت):

- سررسید مطالبات و بدهی‌ها و اقساط پرداخت‌نشده (چند روز قبل، طبق تنظیمات، و در روز سررسید)
- پیگیری مشتریان و سرنخ‌ها (در ساعت تعیین‌شده)
- موعد تحویل پروژه‌ها و موعد تسک‌ها
- فعالیت‌های رشد کسب‌وکار
- یادآوری‌هایی که خودتان ساخته‌اید (در ساعت دقیق خودشان)

هر تغییری در داده‌ها فهرست اعلان‌های زمان‌بندی‌شده را همان لحظه هماهنگ می‌کند: مورد پرداخت‌شده، انجام‌شده، لغوشده یا حذف‌شده دیگر اعلان نمی‌دهد؛ با پرداخت یک قسط، اعلان قسط بعدی باقی می‌ماند؛ با تغییر تاریخ، اعلان قبلی لغو و اعلان جدید جایگزین می‌شود.

**محدودیت‌ها:**

- **بعد از خاموش و روشن شدن گوشی، یک بار برنامه را باز کنید.** اندروید با راه‌اندازی مجدد، زنگ‌های زمان‌بندی‌شده برنامه‌ها را پاک می‌کند و دفتر کار آن‌ها را با هر بار باز شدن دوباره ثبت می‌کند. تا وقتی برنامه بعد از روشن شدن گوشی باز نشده، اعلانی نمی‌رسد.
- برنامه مجوز «زنگ دقیق» نمی‌گیرد، پس اندروید ممکن است اعلان را **چند دقیقه دیرتر** از ساعت تعیین‌شده نشان دهد (در حالت صرفه‌جویی باتری بیشتر).
- حداکثر ۶۰ اعلانِ نزدیک‌تر و تا ۹۰ روز آینده زمان‌بندی می‌شود؛ با هر بار باز کردن برنامه فهرست تازه می‌شود.
- بعضی گوشی‌ها (شیائومی، هواوی، سامسونگ، اوپو و…) برنامه‌های پس‌زمینه را سخت‌گیرانه می‌بندند. اگر اعلان‌ها نمی‌رسند، در تنظیمات گوشی «بهینه‌سازی باتری» را برای دفتر کار بردارید و «اجرای خودکار / Autostart» را روشن کنید.
- اگر برنامه را از تنظیمات اندروید «توقف اجباری» کنید، اعلان‌های آن تا باز کردن دوباره برنامه متوقف می‌شود.

## کار با برنامه روی گوشی

- **نوار پایین:** داشبورد، مالی، مشتریان، پروژه‌ها و «بیشتر» (تسک‌ها، تقویم، یادآوری‌ها، رشد، تبلیغات، ایده‌ها، ابزارهای هوش مصنوعی، یادداشت‌ها، گزارش‌ها، تنظیمات، درباره ما).
- **دکمه +** برای ثبت سریع هر چیز.
- **تماس، واتساپ، ایمیل و پیوندها** در برنامه‌های خود گوشی باز می‌شوند (شماره‌گیر، واتساپ، مرورگر). دفتر کار خودش تماس نمی‌گیرد و به اینترنت وصل نمی‌شود.
- **درباره ما و حریم خصوصی:** «بیشتر ← درباره ما» هویت توسعه‌دهنده (پیام سیستم / Payam System) و نسخه نصب‌شده را نشان می‌دهد؛ وب‌سایت خارجی در برنامه نمایش داده نمی‌شود. از همان صفحه (یا پایین صفحه تنظیمات) به «سیاست حریم خصوصی دفتر کار» می‌رسید. متن سیاست در `src/pages/about/Privacy.tsx` است و باید با هر تغییر در ذخیره‌سازی، مجوزها یا ارتباط برنامه با بیرون همراه با تاریخ `POLICY_UPDATED` به‌روز شود.
- **دکمه بازگشت اندروید:** اول پنجره یا فرم باز را می‌بندد؛ اگر در فرم چیزی نوشته باشید قبل از بستن می‌پرسد. بعد صفحه‌به‌صفحه برمی‌گردد و در داشبورد با دو بار زدن از برنامه خارج می‌شود.

---

## ساخت از روی سورس

### پیش‌نیازها

- Node.js 22 یا جدیدتر، Rust (stable)
- JDK 17
- Android SDK (Platform و Build-Tools مطابق `compileSdk` در `src-tauri/gen/android/app/build.gradle.kts`) و Android NDK
- برای Android 17 / API 37، بسته Platform در کانال Canary با شناسه `platforms;android-37.0` منتشر می‌شود؛ در CI باید SDK Manager با `--channel=3` اجرا شود.
- در پروژه Android تولیدشده توسط Tauri، Gradle Configuration Cache فعلاً غیرفعال است؛ اجرای Release با آن فعال، به‌دلیل ارجاع‌های script/task غیرقابل‌ذخیره در چندین task اندروید شکست می‌خورد. پس از ارتقای سازگار Tauri/Android Gradle Plugin می‌توان دوباره آن را ارزیابی کرد.
- متغیرهای محیطی `JAVA_HOME`، `ANDROID_HOME` و `NDK_HOME`
- هدف‌های Rust:

```bash
rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android
```

> سرورهای دانلود اندروید گوگل (`dl.google.com`) از بعضی شبکه‌ها در دسترس نیستند؛ در آن صورت نصب SDK و ساخت محلی ممکن نیست. اگر اتصال ناپایدار است و `sdkmanager` روی فایل‌های بزرگ (NDK، تصویر شبیه‌ساز) متوقف می‌شود، همان فایل‌ها را مستقیم از `dl.google.com` بگیرید و با checksum فهرست رسمی (`repository2-3.xml`) مقایسه کنید.
>
> در ویندوزی که Visual Studio Build Tools ندارد، Rust را با زنجیره GNU اجرا کنید: `$env:RUSTUP_TOOLCHAIN = "stable-x86_64-pc-windows-gnu"` (و هدف‌های اندروید را برای همان زنجیره نصب کنید).

### ساخت APK (ویندوز PowerShell)

```powershell
cd daftar
npm ci
$env:JAVA_HOME    = "C:\path\to\jdk-17"
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:NDK_HOME     = "$env:ANDROID_HOME\ndk\<version>"
$env:DAFTAR_ANDROID_RUN_ID = [guid]::NewGuid().ToString("N")
$env:DAFTAR_ANDROID_MODE = "test"
npm run android:build -- --debug
npm run android:collect -- --debug
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$buildTools = Get-ChildItem "$env:ANDROID_HOME\build-tools" -Directory | Sort-Object Name -Descending | Select-Object -First 1
$env:PATH = "$($buildTools.FullName);$env:PATH"
node scripts/verify-android-release.mjs
Remove-Item Env:DAFTAR_ANDROID_RUN_ID, Env:DAFTAR_ANDROID_MODE
```

در لینوکس و macOS، از ریشه مخزن این بلوک را اجرا کنید؛ مسیرهای JDK، SDK و NDK را با مسیر نصب خودتان جایگزین کنید. همان run ID تا پایان collect و verify حفظ می‌شود:
```bash
cd daftar
export JAVA_HOME="/path/to/jdk-17"
export ANDROID_HOME="$HOME/Android/Sdk"
export NDK_HOME="$ANDROID_HOME/ndk/<version>"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/build-tools/<version>:$PATH"
export DAFTAR_ANDROID_RUN_ID="$(node -p 'require("crypto").randomUUID()')"
export DAFTAR_ANDROID_MODE=test
npm ci
npm run android:build -- --debug
npm run android:collect -- --debug
node scripts/verify-android-release.mjs
unset DAFTAR_ANDROID_RUN_ID DAFTAR_ANDROID_MODE
```

هر اجرا پوشه مستقل خودش را در `android-release/<run-id>/` دارد. اجرای build دیگری را در همان checkout تا پایان collect متوقف نگه دارید تا خروجی Gradle با APK اجرای جاری جابه‌جا نشود.

```
daftar/android-release/<run-id>/Daftar-1.1.2-android-debug.apk
daftar/android-release/<run-id>/Daftar-1.1.2-android-debug.sha256
```

پوشه `android-release/` در git ثبت نمی‌شود.

### امضای نسخه انتشار

اندروید فقط APK امضاشده را نصب می‌کند و **هر به‌روزرسانی باید با همان کلید نسخه قبلی امضا شده باشد**. اگر کلید یا رمز آن را گم کنید، دیگر نمی‌توانید به‌روزرسانی منتشر کنید: کاربران باید برنامه را حذف و دوباره نصب کنند (و داده‌ها را از پشتیبان برگردانند). کلید انتشار را فقط **یک بار** بسازید و برای همیشه نگه دارید.

نسخه Debug با کلید آزمایشی اندروید امضا می‌شود و نامش `…-android-debug.apk` است؛ این خروجی **فقط برای آزمایش** است. نوع Release هرگز به کلید Debug برنمی‌گردد: اگر کلید انتشار تنظیم نباشد، taskهای Release پیش از ساخت متوقف می‌شوند؛ هیچ خروجی Release بدون امضا تولید نمی‌شود.

#### ۱. ساخت کلید (یک بار، روی کامپیوتر خودتان)

`keytool` همراه JDK است. پوشه‌ای **بیرون از مخزن** بسازید و کلید را آنجا بسازید (PowerShell):

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.android" | Out-Null
keytool -genkeypair -v -keystore "$env:USERPROFILE\.android\daftarkar-upload.p12" -storetype PKCS12 -alias daftarkar-upload -keyalg RSA -keysize 4096 -validity 10000 -dname "CN=DaftarKar, O=Payam System, C=IR"
```

`keytool` رمز را از خودتان می‌پرسد (چیزی در خط فرمان یا تاریخچه نمی‌ماند). یک رمز قوی و تصادفی از نرم‌افزار مدیریت رمز انتخاب کنید. در قالب PKCS12 رمز کلید همان رمز keystore است.

اثر انگشت گواهی را یادداشت کنید:

```powershell
keytool -list -v -keystore "$env:USERPROFILE\.android\daftarkar-upload.p12" -alias daftarkar-upload | Select-String "SHA256"
```

#### ۲. نگه‌داری امن

- فایل `daftarkar-upload.p12` و رمز آن را در **دست‌کم دو جای جدا** نگه دارید (مثلاً نرم‌افزار مدیریت رمز + یک حافظه خارجی رمزگذاری‌شده).
- هرگز آن را در مخزن، پیام‌رسان، ایمیل یا issue نگذارید. الگوهای `*.jks` و `*.keystore` در `.gitignore` هستند؛ فایل کلید را اصلاً داخل پوشه پروژه نگذارید.

#### ۳. تنظیم secretها در GitHub

متن base64 فایل کلید را در کلیپ‌بورد بگذارید (روی دیسک نوشته نمی‌شود):

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$env:USERPROFILE\.android\daftarkar-upload.p12")) | Set-Clipboard
```

در GitHub: **Settings ← Environments ← New environment**، محیط `android-production-signing` را بسازید؛ فقط شاخه `main` را برای deployment مجاز کنید و Required reviewers را فعال کنید. در صورت امکان Prevent self-review را هم روشن کنید. چهار secret کلید و `DAFTARKAR_ANDROID_PROD_CERT_SHA256` را به‌عنوان **Environment secrets** همین محیط ثبت کنید، نه Repository secrets. محیط `android-test` به secret نیاز ندارد. سپس این موارد را بسازید:

| نام secret | مقدار |
|---|---|
| `DAFTARKAR_ANDROID_PROD_KEYSTORE_BASE64` | متن base64 بالا |
| `DAFTARKAR_ANDROID_PROD_KEYSTORE_PASSWORD` | رمز keystore |
| `DAFTARKAR_ANDROID_PROD_KEY_ALIAS` | `daftarkar-upload` |
| `DAFTARKAR_ANDROID_PROD_KEY_PASSWORD` | همان رمز keystore (PKCS12) |
| `DAFTARKAR_ANDROID_PROD_CERT_SHA256` | اثر انگشت SHA-256 گواهی از مرحله ۱؛ در مسیر market اجباری است |

بعد از ذخیره، کلیپ‌بورد را پاک کنید. GitHub مقدار secret را دوباره نشان نمی‌دهد. Job مربوط به market قبل از شروع Runner مشمول تأیید محیط می‌شود و علاوه بر آن فقط `refs/heads/main` را می‌پذیرد. Secretهای Production نباید در سطح Repository تعریف شوند.

#### ۴. رفتار مسیر انتشار در CI

Workflow مستقل `.github/workflows/android-market-release.yml` فقط با اجرای دستی فعال می‌شود و دو حالت دارد. حالت اجرا به‌عنوان متغیر محیطی به اسکریپت بررسی Node داده می‌شود؛ هیچ ورودی workflow مستقیماً داخل متن Shell قرار نمی‌گیرد.

- **test:** با variant واقعی Debug و بدون secret ساخت APK آزمایشی را می‌سازد. خروجی باید پسوند `-debug.apk` داشته باشد و فقط برای نصب و بررسی داخلی است.
- **market:** فقط روی `main` اجرا می‌شود و از محیط محافظت‌شده `android-production-signing` استفاده می‌کند؛ تأیید Required reviewers پیش از اجرای job لازم است. پنج secret شامل fingerprint اجباری‌اند. فایل کلید موقتاً در runner ساخته می‌شود و رمز/alias فقط از environment به Gradle می‌رسند؛ مقادیر حساس در فایل properties نوشته نمی‌شوند. با متغیر `DAFTAR_REQUIRE_RELEASE_SIGNING=true` ساخت fail-closed می‌شود. نبودن فایل کلید، ناقص بودن تنظیمات یا اشتباه بودن رمز/alias باعث توقف build می‌شود.

هر دو حالت فقط Android را build می‌کنند؛ workflow، پلتفرم‌های دیگر یا ارسال خودکار به بازار/مایکت را اجرا نمی‌کند. پس از ساخت، CI شناسه بسته `ir.daftar.mobile`، نسخه پیکربندی‌شده، تطابق دقیق versionCode فایل APK با مقدار تولیدشده در `tauri.properties` (و رد مقدارهای نامعتبر یا `<= 1`)، اعتبار امضای APK و SHA-256 گواهی را بررسی می‌کند. اثر انگشت گواهی باید دقیقاً با متغیر محیطی `ANDROID_SIGNING_CERT_SHA256` برابر باشد؛ نبودن fingerprint یا عدم تطابق آن build را رد می‌کند. collector ابتدا خروجی Release را با نام `-unverified.apk` نگه می‌دارد. فقط verifier پس از تطبیق fingerprint اجازه می‌دهد نام نهایی Production و checksum رسمی ساخته شوند.

artifact فقط برای ۱۴ روز در Actions نگه داشته می‌شود. حتی در حالت market، موفقیت CI به معنی تأیید نهایی مارکت نیست: نصب و ارتقا روی دستگاه واقعی، کنترل نسخه و تکمیل صفحه فروشگاه هنوز لازم است. هیچ artifact به‌طور خودکار منتشر یا در GitHub Release قرار نمی‌گیرد.

#### ۵. امضای محلی Release (اختیاری)

برای ساخت نسخه Release روی کامپیوتر خودتان، فایل keystore را در مسیر ثابت پروفایل کاربر قرار دهید و رمزها و fingerprint مورد انتظار را در همان نشست تنظیم کنید؛ هیچ فایل properties حاوی رمز ساخته نمی‌شود. خروجی collector تا زمان اجرای verifier با نام `-unverified.apk` باقی می‌ماند و نباید توزیع شود. برای هر اجرای مستقل یک run ID یکتا انتخاب کنید؛ فایل‌ها در `android-release/<run-id>/` قرار می‌گیرند:

```powershell
$env:ANDROID_KEYSTORE_PASSWORD = Read-Host "رمز keystore"
$env:ANDROID_KEY_ALIAS = "daftarkar-upload"
$env:ANDROID_KEY_PASSWORD = $env:ANDROID_KEYSTORE_PASSWORD
$env:ANDROID_SIGNING_CERT_SHA256 = "<64-character SHA-256 fingerprint>"
$env:DAFTAR_ANDROID_MODE = "market"
$env:DAFTAR_ANDROID_RUN_ID = [guid]::NewGuid().ToString("N")

npm run android:build
npm run android:collect
node scripts/verify-android-release.mjs

Remove-Item Env:ANDROID_KEYSTORE_PASSWORD, Env:ANDROID_KEY_ALIAS, Env:ANDROID_KEY_PASSWORD, Env:ANDROID_SIGNING_CERT_SHA256, Env:DAFTAR_ANDROID_MODE, Env:DAFTAR_ANDROID_RUN_ID
```

برای اجرای محلی، فایل `daftarkar-upload.p12` را به مسیر ثابت مورد انتظار Gradle با نام `daftar-release.jks` کپی کنید؛ محتوا همچنان PKCS12 است. مسیر مقصد در ویندوز `%USERPROFILE%\.android\daftar-release.jks` و در لینوکس/مک `~/.android/daftar-release.jks` است. در لینوکس/مک پیش از build/collect/verify این متغیرها را در همان نشست export کنید: `ANDROID_KEYSTORE_PASSWORD`، `ANDROID_KEY_ALIAS=daftarkar-upload`، `ANDROID_KEY_PASSWORD`، `ANDROID_SIGNING_CERT_SHA256`، `DAFTAR_ANDROID_MODE=market` و `DAFTAR_ANDROID_RUN_ID` یکتا. مسیر آخرین پوشه `build-tools` را نیز به `PATH` اضافه کنید تا `aapt` پیدا شود. همان run ID باید در هر سه مرحله ثابت بماند؛ پس از پایان همه متغیرها را unset کنید. verifier ابزارهای SDK را مستقیماً از `ANDROID_HOME`/`ANDROID_SDK_ROOT` پیدا می‌کند و `apksigner.jar` را با Java اجرا می‌کند. مقادیر رمز را در دستورهای ثبت‌شونده در shell history ننویسید. فایل keystore باید بیرون از مخزن و در چند محل امن پشتیبان‌گیری شود.

### اجرای توسعه روی گوشی یا شبیه‌ساز

```bash
npm run android:dev
```

## تست‌ها

| دستور | چه چیزی را می‌سنجد |
|---|---|
| `npm test` | منطق برنامه، از جمله `src/services/__tests__/android.test.ts`: برنامه‌ریزی اعلان‌ها، هماهنگ‌سازی با سیستم، دکمه بازگشت، خروجی CSV |
| `npm run test:e2e` | مرورگر: پروژه `mobile` صفحه‌های ۳۲۰ و ۳۶۰ پیکسلی، ناوبری پایین، RTL و فونت، محافظت از فرم نیمه‌کاره، کار آفلاین، ذخیره نشدن دوباره با دو بار لمس |
| `npm run test:android` | روی شبیه‌ساز/گوشی متصل: اجرا، گردش‌کار مالی، ماندگاری پس از توقف اجباری/راه‌اندازی مجدد/به‌روزرسانی، آفلاین، دکمه بازگشت، اعلان‌ها، خروجی و بازیابی پشتیبان |
| `bash android-e2e/release-smoke.sh <apk>` | نصب و اجرای APK نسخه release و بررسی مجوزها؛ مسیر باید خروجی همان اجرای فعلی باشد، مانند `android-release/<run-id>/Daftar-1.1.2-android.apk`، نه مسیر قدیمی و تخت |

`npm run test:android` داده‌های برنامه را روی دستگاه متصل تغییر می‌دهد و فقط روی شبیه‌ساز اجرا می‌شود؛ برای گوشی واقعیِ آزمایشی باید `DAFTAR_ANDROID_E2E_ALLOW_PHYSICAL=1` را تنظیم کنید. هرگز آن را روی گوشی‌ای با داده‌های واقعی اجرا نکنید.

## معماری (خلاصه برای توسعه‌دهنده)

- **یک کد، سه خروجی:** همان برنامه React در مرورگر (PWA)، ویندوز (Tauri + WebView2) و اندروید (Tauri + WebView) اجرا می‌شود. منطق کسب‌وکار (`src/domain`، `src/services`) یک نسخه دارد.
- **لایه پلتفرم** در `src/platform/`: `env.ts` (تشخیص محیط)، `files.ts` (ذخیره فایل)، `notifications.ts` (اعلان‌ها و هماهنگ‌سازی)، `lifecycle.ts` (دکمه بازگشت، خروج، صفحه‌کلید، رنگ نوارهای سیستم). صفحه‌ها و سرویس‌ها خودشان پلتفرم را بررسی نمی‌کنند.
- **Rust** (`src-tauri/src/lib.rs`): فرمان `save_file` در ویندوز با پنجره Save و در اندروید با Storage Access Framework (`content://`) می‌نویسد. افزونه تک‌نمونه فقط در دسکتاپ و افزونه‌های اعلان و فایل فقط در اندروید کامپایل می‌شوند.
- **مجوزهای Tauri:** `capabilities/default.json` (همه پلتفرم‌ها) و `capabilities/android.json` (فقط اندروید).
- **اعلان‌ها و افزونه:** برنامه فهرست اعلان‌های زمان‌بندی‌شده را خودش نگه می‌دارد (`localStorage`) و لغو را با شناسه انجام می‌دهد. فهرست «pending» خودِ افزونه اعلان (نسخه 2.5.1) روی اندروید قابل اتکا نیست و درخواست دوباره مجوزِ داده‌شده هم پاسخی برنمی‌گرداند؛ هر دو مورد روی دستگاه دیده و در `src/platform/notifications.ts` دور زده شده‌اند.
- **اسکریپت `tauri` در package.json** لازم است: وظیفه Gradle ساخت Rust را با `npm run tauri` صدا می‌زند.
- **پروژه اندروید** در `src-tauri/gen/android/` ثبت شده است. `MainActivity.kt` فاصله نوارهای سیستم و صفحه‌کلید را اعمال می‌کند و رنگ نوارها را با تم برنامه هماهنگ می‌کند.
- **مبدأ صفحه** در اندروید `http://tauri.localhost` است. پایگاه داده IndexedDB به همین مبدأ وابسته است؛ **گزینه `useHttpsScheme` و شناسه بسته را بعد از انتشار تغییر ندهید**، وگرنه داده‌های کاربران دیده نمی‌شود.
