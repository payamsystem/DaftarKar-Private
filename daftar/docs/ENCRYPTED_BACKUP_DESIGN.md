# طراحی پشتیبان رمزگذاری‌شده دفترکار / DaftarKar Encrypted Backup Design

## Runbook پذیرش عملیاتی آفلاین

راهنمای اجرای دستی encrypted Backup، Replace/Merge، حفظ تنظیمات محلی D-022، Snapshot restore و crash-recovery در [BACKUP_OFFLINE_OPERATIONAL_ACCEPTANCE_RUNBOOK_2026-12-21.md](BACKUP_OFFLINE_OPERATIONAL_ACCEPTANCE_RUNBOOK_2026-12-21.md) ثبت شده است. این سند هنوز اجرا نشده و جایگزین پذیرش Sync staging یا آزمون Native Credential Store نیست.

تاریخ: 2026-12-18
وضعیت: **پیاده‌سازی PR #74 در main ادغام شده است؛ benchmark دستگاه‌های حداقل Android/iOS و تثبیت KDF هنوز باز است**
دامنه: فایل قابل‌انتقال Backup؛ نه رمزگذاری پایگاه داده یا Snapshotهای محلی.

## 1. هدف و مرز امنیتی

فایل Backup ممکن است شامل اطلاعات مالی، مشخصات تماس مشتریان، یادداشت‌ها، پروژه‌ها و تنظیمات باشد. هدف این طرح آن است که فایل خروجی، حتی اگر در فضای ابری یا رسانه قابل‌حمل نامطمئن قرار گرفت، بدون گذرواژه قابل خواندن یا دست‌کاری معتبر نباشد.

این طرح فقط از **فایل خروجی قابل‌انتقال** محافظت می‌کند. موارد زیر خارج از دامنه این مرحله‌اند و نباید رمزگذاری‌شده تلقی شوند:

- پایگاه داده جاری IndexedDB/Dexie؛
- Snapshotهای خودکار که اکنون به‌صورت JSON در IndexedDB ذخیره می‌شوند؛
- داده‌های بازشده در حافظه برنامه یا دستگاهی که قفل آن باز است؛
- امنیت حساب سیستم‌عامل، بدافزار روی دستگاه یا بازیابی گذرواژه گم‌شده.

رمزگذاری DB و Snapshot محلی به طراحی جداگانه مدیریت کلید و recovery نیاز دارد؛ در این مرحله هیچ migration یا تغییر Dexie انجام نمی‌شود.

## 2. وضعیت فعلی که باید حفظ شود

- فایل فعلی یک JSON با app ID، format=1، schemaVersion=3، زمان خروجی، mode، counts و جدول‌های BACKUP_TABLES است.
- BACKUP_FORMAT، BACKUP_SCHEMA_VERSION و نسخه‌های migration داخلی Dexie سه مفهوم مستقل‌اند؛ رمزگذاری نباید این قراردادها را با هم ادغام کند.
- parseBackupText سقف 50 MiB را در مرز سرویس enforce می‌کند؛ validator جدول‌های غایب، ردیف‌ها، شناسه‌ها، ارتباط‌ها و چند invariant مالی را بررسی می‌کند.
- Restore فقط پس از اعتبارسنجی و تأیید کاربر انجام می‌شود؛ importBackup پیش از تغییر داده Snapshot می‌گیرد و Replace/Merge را در transaction انجام می‌دهد.
- فایل‌های JSON قدیمی باید همچنان بدون گذرواژه قابل Import باشند. هیچ مهاجرت خودکاری برای داده‌های قدیمی حدس زده نمی‌شود.
- D-022: `app_settings` همچنان یک رکورد فیزیکی است، اما export فقط `currencyLabel`، `reminders` و `advertisingCategoryId` را به‌عنوان workspace settings حمل می‌کند. کلیدهای local برای سازگاری schema با مقدار خنثی/تهی serialize می‌شوند؛ در Replace/Merge تنظیمات محلی مقصد حفظ می‌شوند و Replace defaultهای حساب/دسته را با هویت معنایی به داده بازیابی‌شده نگاشت می‌کند.
- پیاده‌سازی D-022 در PR #192 با commit `d16bfde4dad853b0922095d2149d1be0e95cee2e` ادغام شد؛ Shared Validation run #881 (`50740029838`) شامل تست‌ها، Browser E2E، Web/PWA build و CSP Report-Only/enforced موفق شد.
- از PR #168، `BACKUP_SCHEMA_VERSION=2` برای خروج `notification_state` از فایل قابل‌انتقال استفاده شد. با D-022، نسخه جاری به 3 افزایش یافته است: فقط تنظیمات workspace از `app_settings` منتقل می‌شوند؛ ترجیحات و defaultهای device-local مقصد حفظ می‌شوند. validator نسخه‌های 1 و 2 را همچنان می‌پذیرد اما مقادیر device-local آن‌ها را نادیده می‌گیرد و هشدار می‌دهد؛ نسخه‌های جدیدتر از نسخه برنامه fail-closed رد می‌شوند.

## 3. تصمیم پیشنهادی رمزنگاری

### 3.1 قالب بیرونی مستقل

یک encrypted container با نسخه مستقل تعریف شود؛ نسخه container با BACKUP_FORMAT و BACKUP_SCHEMA_VERSION اشتباه نشود.

نمونه ساختار مفهومی (فقط قالب طراحی، نه کد اجرایی):

    {
      "app": "daftar-business-manager",
      "container": "daftar-encrypted-backup",
      "containerVersion": 1,
      "cipher": {
        "name": "AES-256-GCM",
        "tagLength": 128,
        "iv": "<base64url>"
      },
      "kdf": {
        "name": "Argon2id",
        "version": 19,
        "memoryKiB": 19456,
        "iterations": 2,
        "parallelism": 1,
        "keyLength": 32,
        "salt": "<base64url>"
      },
      "ciphertext": "<base64url>"
    }

- داده‌های اصلی Backup، از جمله exportedAt، mode، counts و تمام جدول‌ها، فقط داخل ciphertext قرار می‌گیرند؛ metadata حساس در header بیرونی افشا نشود.
- plaintext رمزگشایی‌شده همان Backup JSON جاری با format/schema version خودش است؛ در نتیجه validator فعلی پس از decrypt دوباره استفاده می‌شود.
- containerVersion مستقل از نسخه ساختار payload افزایش می‌یابد.
- نسخه‌های ناشناخته container، cipher یا KDF رد شوند؛ fallback یا حدس الگوریتم ممنوع است.

### 3.2 KDF گذرواژه

**پیشنهاد اولیه: Argon2id نسخه 1.3** با پیاده‌سازی async از @noble/hashes:

- memoryKiB = 19456 (19 MiB)
- iterations = 2
- parallelism = 1
- keyLength = 32 bytes
- salt = 16 bytes تصادفی برای هر فایل
- version = 0x13

این پارامترها یکی از حداقل پروفایل‌های پیشنهادی OWASP برای Argon2id هستند؛ RFC 9106 مشخصات و پروفایل‌های قوی‌تری هم دارد. چون پیاده‌سازی JavaScript می‌تواند از native کندتر باشد، **این پارامترها تا benchmark روی دستگاه‌های هدف قطعی نیستند**. پیش از merge پیاده‌سازی باید زمان و مصرف حافظه روی Web، Android حداقل پشتیبانی‌شده و iOS هدف اندازه‌گیری شود؛ در صورت نیاز پارامتر قوی‌تر یا پروفایل سازگار دیگری با نسخه KDF مستقل انتخاب شود.

- API پیشنهادی async: argon2idAsync از @noble/hashes/argon2.js؛ کتابخانه pure JavaScript است و به WebAssembly یا unsafe-eval وابسته نیست.
- همه پارامترهای KDF باید پیش از اجرای KDF با allowlist نسخه‌دار اعتبارسنجی شوند. مقادیر دلخواه داخل فایل نباید بتوانند مصرف RAM/CPU را به 1 GiB یا بیشتر افزایش دهند.
- برای هر فایل salt تازه با crypto.getRandomValues تولید شود؛ Math.random ممنوع است.
- گذرواژه با NFC به UTF-8 تبدیل شود؛ trim نشود. پیشنهاد UX: حداقل 12 نویسه Unicode، سقف 1024 بایت UTF-8، و توصیه عبارت عبور چندکلمه‌ای. مقدار نهایی باید در هر دو مسیر export/import دقیقاً یکسان پردازش شود.
- گذرواژه، salt-derived key یا CryptoKey در localStorage، IndexedDB، backup_history، log یا telemetry ذخیره نشود. پاک‌سازی bufferها با fill(0) فقط best-effort است و نباید ادعای پاک‌سازی قطعی حافظه JavaScript شود.

### 3.2.1 نتیجه benchmark اولیه CI (2026-12-18)

- اجرای benchmark: run 50295263140؛ artifact 17225801319؛ package دقیق @noble/hashes 2.5.0، Node v22.23.5، Linux x64، پردازنده AMD EPYC 7763 با 4 CPU منطقی.
- سه نمونه برای هر پروفایل اجرا شد:
  - OWASP baseline: 19,456 KiB / t=2 / p=1 — median برابر 133.6 ms (نمونه‌ها: 184.4، 133.6، 123.5 ms).
  - پروفایل کم‌حافظه: 12,288 KiB / t=3 / p=1 — median برابر 120.5 ms (نمونه‌ها: 120.5، 132.8، 118.3 ms).
  - پروفایل حافظه بالاتر: 47,104 KiB / t=1 / p=1 — median برابر 175.8 ms (نمونه‌ها: 175.8، 172.4، 182.0 ms).
- peak RSS کل process برابر 149,172 KiB بود؛ این مقدار حافظه کل Node process است، نه مصرف اختصاصی KDF.
- این benchmark فقط روی runner x64 انجام شده و هیچ dependency یا lockfile به پروژه اضافه نکرده؛ package در محیط CI به‌صورت موقت و نسخه دقیق دریافت شد. هیچ داده Backup خوانده یا رمزگذاری نشد.
- نتیجه فعلی: پروفایل 19 MiB/t=2/p=1 برای ادامه prototype مناسب است، اما هنوز پارامتر نهایی نیست. این اعداد قابل تعمیم به Android/iOS یا WebView دستگاه‌های ضعیف نیستند؛ پیش از تثبیت باید روی کم‌توان‌ترین دستگاه‌های هدف زمان، peak memory و وجود crypto.subtle اندازه‌گیری شود.

### 3.2.2 benchmark چندمعماری x64 و ARM64 (2026-12-18)

- PR #72 در main ادغام شد؛ commit b02d6893aaaae87687b3273c3fa6244f73855404. اجرای workflow شماره 3 / run 50295887661 روی دو runner x64 و ARM64 موفق شد.
- هر runner سه نمونه از هر profile اجرا کرد؛ package دقیق @noble/hashes 2.5.0 و Node v22.24.0:
  - x64 (AMD EPYC 9V74، چهار CPU منطقی): 19 MiB/t2/p1 = 105.4 ms؛ 12 MiB/t3/p1 = 89.5 ms؛ 46 MiB/t1/p1 = 148.9 ms. peak RSS کل process: 137,020 KiB.
  - ARM64 (چهار CPU منطقی؛ نام CPU در Node runner گزارش نشد): 19 MiB/t2/p1 = 105.8 ms؛ 12 MiB/t3/p1 = 92.4 ms؛ 46 MiB/t1/p1 = 133.5 ms. peak RSS کل process: 139,916 KiB.
- این نتیجه نسبت به benchmark اولیه x64 قابل مقایسه‌تر است، اما runnerهای 16GB و چهار هسته‌ای به هیچ وجه نماینده گوشی کم‌توان نیستند. ARM64 فقط proxy معماری است، نه Android WebView یا iOS.
- نتیجه: پروفایل 19 MiB/t2/p1 همچنان گزینه اولیه مناسب برای prototype است؛ انتخاب نهایی منوط به اندازه‌گیری روی دستگاه‌های هدف، زمان UI و peak memory واقعی است.

### 3.3 رمزگذاری و صحت‌سنجی

- الگوریتم: AES-256-GCM از Web Crypto API؛ کلید 32 بایتی مشتق‌شده از Argon2id.
- IV: 12 بایت تصادفی و تازه برای هر فایل؛ tag برابر 128 بیت.
- additionalData باید header را احراز اصالت کند: app ID، container، containerVersion، cipher، KDF، پارامترها، salt و IV. serialization باید canonical و deterministic باشد و در decrypt دقیقاً همان bytes بازسازی شوند.
- ciphertext شامل tag احراز اصالت GCM است؛ HMAC جداگانه لازم نیست.
- تغییر ciphertext، IV، salt یا هر metadata احرازاصالت‌شده باید به شکست authentication منجر شود.
- پیام UI برای گذرواژه اشتباه و فایل دست‌کاری‌شده یکسان و عمومی باشد؛ جزئیات cryptographic error به کاربر یا log افشا نشود.
- در نبود crypto.subtle یا secure context موردنیاز، عملیات fail-closed شود؛ fallback به رمزنگاری دست‌ساز یا الگوریتم ضعیف مجاز نیست.

## 4. جریان تجربه کاربر

### Export

1. گزینه اصلی «پشتیبان رمزگذاری‌شده» باشد.
2. کاربر گذرواژه را وارد و برای تأیید دوباره وارد کند؛ هشدار واضح نمایش داده شود که Payam System گذرواژه را ذخیره یا بازیابی نمی‌کند.
3. برنامه Backup JSON فعلی را تولید و پیش از رمزگذاری سقف اندازه plaintext را بررسی کند.
4. Argon2id و AES-GCM اجرا شوند؛ فایل encrypted container دانلود/ذخیره شود.
5. تاریخچه فقط metadata غیرحساس مانند نام فایل، اندازه و تعداد رکورد را ثبت کند؛ هرگز گذرواژه یا کلید را ثبت نکند.
6. خروجی plaintext فقط به‌عنوان گزینه صریح و ثانویه با هشدار «بدون رمزگذاری» باقی بماند تا سازگاری و interoperability حفظ شود.

### Import

1. parser ابتدا نوع فایل را تشخیص دهد: plaintext JSON فعلی یا encrypted container شناخته‌شده.
2. برای container رمزگذاری‌شده، ابتدا اندازه، ساختار، نسخه و allowlist پارامترهای KDF بررسی شود؛ سپس گذرواژه درخواست شود.
3. پس از decrypt موفق، plaintext به parseBackupText/validateBackup فعلی سپرده شود.
4. preview تعداد رکوردها و Warningها فقط پس از اعتبارسنجی کامل نمایش داده شود.
5. Snapshot و هرگونه write فقط بعد از تأیید صریح کاربر آغاز شود؛ decrypt یا validation نباید داده جاری را تغییر دهد.
6. فایل plaintext قدیمی بدون گذرواژه همچنان طبق رفتار فعلی Import شود.

## 5. اندازه فایل و مصرف حافظه

- سقف plaintext فعلی 50 MiB حفظ شود؛ خروجی export نیز باید همین سقف را قبل از رمزگذاری enforce کند.
- JSON + Base64 حدود یک‌سوم سربار دارد؛ برای encrypted container سقف فایل ورودی جداگانه و محدود (پیشنهاد اولیه 70 MiB) لازم است. طول ciphertext decoded نیز باید حداکثر plaintext مجاز به‌علاوه tag باشد.
- اندازه فایل قبل از File.text()/خواندن کامل بررسی شود؛ KDF فقط پس از بررسی header و اندازه مجاز اجرا شود.
- رمزگذاری whole-buffer می‌تواند چند کپی بزرگ در حافظه ایجاد کند. benchmark روی Android کم‌حافظه الزامی است. اگر مصرف حافظه/زمان نامناسب بود، قبل از implementation باید قالب chunked authenticated encryption و فایل باینری نسخه‌دار طراحی شود؛ سقف فعلی را بی‌صدا افزایش ندهید.
- در نسخه اول compression اضافه نشود؛ این کار سطح حمله decompression-bomb و پیچیدگی compatibility را افزایش می‌دهد.

## 6. آزمون‌های الزامی پیش از انتشار

- Round-trip واقعی: export encrypted → import decrypt → validate → داده‌ها دقیقاً حفظ شوند.
- Import فایل plaintext قدیمی و fixture معتبر موجود بدون تغییر رفتار.
- گذرواژه اشتباه؛ ciphertext bit-flip؛ tag ناقص؛ IV/salt/metadata تغییرکرده.
- نسخه ناشناخته container، cipher، KDF یا پارامتر KDF خارج از allowlist؛ رد شدن پیش از اجرای KDF.
- فایل بزرگ، Base64 خراب، JSON/envelope ناقص، ciphertext خالی یا بیش‌ازحد.
- تأیید عدم تغییر DB، Snapshot و backup_history در صورت شکست decrypt/validation یا لغو کاربر.
- تأیید عدم نمایش counts/exportedAt/mode/جدول‌ها در header بیرونی.
- آزمون passphrase فارسی/Unicode، NFC، فاصله‌های ابتدا/انتها و حداقل/حداکثر طول.
- اندازه‌گیری زمان KDF و peak memory روی Web، Android حداقل API/device target و iOS؛ UI در زمان KDF responsive بماند.
- آزمون روی Windows/Linux/macOS native نیز پیش از انتشار چندپلتفرمی؛ نبود crypto.subtle باید خطای روشن و fail-closed بدهد.

## 7. خارج از دامنه و ریسک‌های باقی‌مانده

- این طرح IndexedDB، Snapshotهای خودکار یا حافظه دستگاه را رمزگذاری نمی‌کند.
- از دست‌رفتن گذرواژه به معنی غیرقابل‌بازیابی بودن فایل است؛ recovery key یا backdoor در این نسخه وجود ندارد.
- رمزگذاری فایل از دستگاه آلوده، keylogger، گذرواژه ضعیف یا داده‌ای که هنگام بازبودن برنامه در حافظه است محافظت کامل نمی‌کند.
- این طرح Sync چنددستگاهی یا encryption-at-rest دیتابیس را پیاده‌سازی نمی‌کند.
- هیچ dependency، schema، migration، فایل کاربر، Release یا artifact در مرحله طراحی تغییر نمی‌کند.

## 8. گام‌های اجرایی و وضعیت

1. Benchmark اولیه روی runnerهای x64 و ARM64 انجام شد؛ اندازه‌گیری روی کم‌توان‌ترین Android/iOS و تأیید crypto.subtle در WebView هنوز باز است.
2. در PR #74، dependency دقیق @noble/hashes 2.5.0 اضافه شده و MIT notice آن در THIRD_PARTY_NOTICES.md ثبت شده است.
3. PR #74 encrypted container v1، helperهای Argon2id/AES-GCM و UI export/import رمزگذاری‌شده را پیاده‌سازی می‌کند؛ Import فایل‌های plaintext قدیمی حفظ شده است.
4. تست‌های unit و browser برای round-trip، Unicode/NFC، wrong-passphrase، tamper، header authentication و نسخه/KDF ناشناخته اضافه شده‌اند؛ CI نهایی PR باید سبز شود.
5. QA دستی Web/PWA، Android و Desktop، benchmark دستگاه واقعی، بررسی recovery و تأیید artifact پیش از هر Release الزامی است.

## منابع

- RFC 9106 — Argon2: https://www.rfc-editor.org/rfc/rfc9106.html
- OWASP Password Storage Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
- MDN Web Crypto API: https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API
- Noble Hashes (Argon2id async API): https://github.com/paulmillr/noble-hashes

---

# English Summary

## Decision

Design a versioned encrypted container for portable DaftarKar backups. Keep the existing plaintext JSON backup import path fully supported. Do not encrypt IndexedDB, local snapshots, or the database in this phase.

- **KDF:** Argon2id v1.3 via the async pure-JavaScript API in @noble/hashes; provisional profile 19 MiB memory, 2 iterations, parallelism 1, 32-byte output, 16-byte random salt. Benchmark on the lowest supported Android/iOS devices before freezing parameters.
- **Cipher:** AES-256-GCM via Web Crypto; 12-byte random IV and 128-bit authentication tag.
- **AAD:** Authenticate the canonical container header, including app ID, container version, cipher, KDF parameters, salt and IV.
- **Compatibility:** The decrypted payload remains the existing Backup JSON format/schema. Plaintext legacy imports continue unchanged. Unknown container/KDF/cipher versions are rejected.
- **Passphrase:** NFC-normalized UTF-8, no trimming, recommended minimum 12 Unicode characters, maximum 1024 UTF-8 bytes. Never persist or log the passphrase or derived key. Lost passphrases cannot be recovered.
- **Resource limits:** Preserve the 50 MiB plaintext cap; use a separate bounded encrypted-file cap (initially 70 MiB) and benchmark peak memory. If whole-buffer processing is too expensive on low-memory devices, design chunked authenticated encryption before implementation.
- **UX:** Encrypted export is the primary option; plaintext export remains an explicit secondary option with a clear warning. Import decrypts and validates fully before preview, snapshot, or any database write.
- **Release gate:** Round-trip, wrong-password, tamper, malformed/oversized input, legacy compatibility, no-write-on-failure, and real-device performance tests are mandatory.

**Status:** PR #74 is merged into main. Encrypted container and password-protected export/import are implemented with tests; legacy plaintext JSON import remains supported. The KDF profile is provisional pending minimum-device Android/iOS and WebView measurements. This does not encrypt IndexedDB or local snapshots.
