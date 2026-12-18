## Android Gradle — نتیجه استخراج metadata مجوزها (2026-12-17)

منبع: [اجرای موفق Android Gradle audit](https://github.com/payamsystem/DaftarKar-Private/actions/runs/50163459167)، commit `de105ca6796a299482dacb179053efc8144d28bd`. Artifact: `daftarkar-android-gradle-audit-2-1`، شناسه `17167390832`.

- SBOM شامل 233 component است؛ CSV شامل 236 ردیف شواهد است، زیرا اعلان‌های چندگانه مجوز به‌صورت ردیف جداگانه ثبت می‌شوند.
- 195 ردیف اعلان POM به شناسه SPDX نگاشت شده‌اند.
- 9 ردیف دارای نام و/یا URL مجوز upstream هستند ولی نگاشت قطعی SPDX ندارند: سه Bouncy Castle Licence، یک مجوز سفارشی JDOM، دو LGPL 2.1 در JNA، یک MPL 1.1، یک BSD style و یک Eclipse Distribution License 1.0.
- 26 ردیف POM اعلان مجوز ندارند؛ 6 ردیف نیز غیر Maven یا فاقد PURL هستند.
- موارد سفارشی/مبهم عمداً به شناسه SPDX حدس‌زده‌شده تبدیل نشده‌اند. برای Bouncy Castle و JDOM باید متن دقیق upstream و شرایط مجوز اختصاصی بررسی شود؛ برای JNA باید انتخاب/version دقیق LGPL 2.1 با متن upstream تطبیق داده شود؛ BSD style نیز بدون متن دقیق نباید به BSD-2-Clause یا BSD-3-Clause تبدیل شود.
- این گزارش فقط metadata موجود در POMهای cache‌شده Gradle را ثبت می‌کند. نبود اعلان POM، نبود مجوز را ثابت نمی‌کند و نتیجه حاضر جایگزین بررسی متن LICENSE upstream، سازگاری حقوقی یا آزمون artifact نهایی نیست.


#### تفکیک وابستگی‌های Android بر اساس scope — بازبینی گراف runtime (2026-12-18)

منبع: artifact ممیزی Gradle از اجرای موفق پیشین [Android Gradle audit run 50163459167](https://github.com/payamsystem/DaftarKar-Private/actions/runs/50163459167)، شامل فایل‌های `android-gradle-release-runtime.txt`، `android-gradle-debug-runtime.txt`، `android-gradle-unit-test-runtime.txt`، `android-gradle-instrumented-test-runtime.txt` و `android-gradle-root-build-environment.txt`. این تفکیک بر مبنای گراف Gradle است و باید در اجرای موفق بعدی و با اسکن APK/AAB نهایی دوباره تأیید شود.

- هر 9 مورد دارای نام/URL مجوز upstream ولی نگاشت‌نشده در گزارش قبلی، فقط در `root buildEnvironment` دیده شدند و در چهار runtime/test classpath برنامه دیده نشدند: سه Bouncy Castle 1.79، ‏JDOM 2.0.6، دو JNA 5.6.0، ‏juniversalchardet 1.0.3، ‏kxml2 2.3.0 و ‏stax-ex 1.8.1. این‌ها در وضعیت فعلی وابستگی‌های ابزار ساخت/Gradle هستند، نه وابستگی‌های runtime شناخته‌شده APK. نام مجوز خام و URLهای POM آن‌ها باید در SBOM حفظ شوند؛ از روی نام یا تشابه مجوز، SPDX حدس زده نمی‌شود.
- از 26 ردیف فاقد اعلان مجوز در POM، 25 مورد فقط در `root buildEnvironment` دیده شدند و در runtime/test classpath برنامه دیده نشدند.
- تنها مورد فاقد اعلان POM که در `arm64ReleaseRuntimeClasspath` نیز دیده شد، `com.google.guava:listenablefuture:1.0` است. مستندات upstream آن را ماژول مستقل ListenableFuture معرفی می‌کند و مستندات فنی منتشرشده، مجوز آن را Apache-2.0 ثبت کرده‌اند؛ بنابراین برای اعلان محصول، Apache-2.0 و Copyright مربوط به Google/Guava باید حفظ شود. منابع: [POM نسخه 1.0 در Maven Central](https://central.sonatype.com/artifact/com.google.guava/listenablefuture/1.0)، [توضیح رسمی artifact در مستندات Apache Maven](https://maven.apache.org/components/doxia/doxia-modules/doxia-module-markdown/dependencies.html)، [نمونه اعلان مجوز upstream](https://github.com/google/guava/tree/released-all-futures/).
- نتیجه scope: از 35 ردیف مورد بررسی (9 ردیف نیازمند نگاشت SPDX و 26 ردیف بدون اعلان POM)، در اجرای مبنا فقط یک مورد به runtime انتشار Android می‌رسد؛ 34 مورد دیگر در گراف ابزار ساخت مشاهده شده‌اند. این نتیجه به معنای حذف آن‌ها از SBOM کامل نیست. قبل از بستن گیت انتشار، حضور/عدم حضور با SBOM تولیدشده از configuration انتشار و اسکن محتوای APK/AAB همان نسخه تطبیق داده شود.
- اجرای پس از ادغام PR #95 با شناسه `50367022191` در تلاش دوم با موفقیت کامل شد؛ تلاش اول صرفاً به‌دلیل HTTP 429 موقت Maven Central شکست خورده بود. اجرای موفق روی commit `70a5ec7b2f7a4f9970b816372ec08928090f99ef` انجام شد و provenance آن `run_attempt=2` و `job_status=success` را ثبت می‌کند. Artifact تازه `daftarkar-android-gradle-audit-7-2` (شناسه `17259354073`، نگهداری تا 2027-03-18) شامل SBOM با 233 component، inventory با 236 ردیف و گزارش‌های تفکیک scope است: [Android Gradle audit run 50367022191](https://github.com/payamsystem/DaftarKar-Private/actions/runs/50367022191).
- بازبینی مجدد همین Artifact، تفکیک scope بالا را تأیید کرد: 9 مورد نیازمند SPDX review و 25 مورد از 26 مورد فاقد اعلان POM فقط در `root buildEnvironment` دیده شدند؛ `com.google.guava:listenablefuture:1.0` در release runtime باقی است. برای این مورد، صفحه دقیق Maven Central مجوز Apache-2.0 و parent برابر `guava-parent:26.0-android` را نشان می‌دهد؛ POM فرزند به‌تنهایی license element ندارد، پس این یک استناد upstream/metadata است و باید اعلان Apache-2.0 و Copyright Google/Guava در بسته محصول حفظ شود. [Maven Central — listenablefuture 1.0](https://central.sonatype.com/artifact/com.google.guava/listenablefuture/1.0).
- خروجی‌های SBOM غنی‌شده، CSV و summary در artifact نگهداری شده‌اند؛ فایل‌های lock و گزارش‌ها نیز برای ممیزی قابل دریافت‌اند. workflow روی تغییرات مرتبط به‌صورت خودکار اجرا می‌شود.


# اعلان‌های اجزای شخص ثالث و فهرست مجوزها

## آخرین ممیزی تفصیلی مجوزها — SBOM پس از ادغام PR #52 (2026-12-17)

منبع اصلی: اجرای موفق [SBOM run 49932115039](https://github.com/payamsystem/DaftarKar-Private/actions/runs/49932115039) روی commit ادغام PR #52 با شناسه `1e21bd25f7955ed691c5a98648080351e3db7c60`. Artifact: `daftarkar-sbom`، شناسه `17060087726`، SHA-256: `a06682df065c332333061f9e3ee4f3f107365d6fcb5ba64fe80e1f58cda15ffe`.

### Rust / Cargo

- فایل `rust-dependency-licenses.json` شامل 479 ردیف است: 478 وابستگی Rust و بسته ریشه `daftar@1.0.0`. در این اجرای جدید، برای هر 479 ردیف مقدار مجوز اعلام‌شده وجود دارد؛ مجوز بسته ریشه `AGPL-3.0-or-later` است. در مجموع 22 عبارت/شناسه مجوز متمایز ثبت شده است.
- این گزارش metadata اعلام‌شده در manifestهاست؛ متن واقعی مجوزها و فایل‌های اعلان upstream را جمع‌آوری یا تطبیق نمی‌کند. خالی بودن فیلد `license_file` فقط یعنی manifest مقدار `license-file` ارائه نکرده است؛ به معنی نبود فایل LICENSE در بسته upstream نیست.
- پنج crate با مجوز `MPL-2.0`: `option-ext@0.2.0`، `cssparser@0.37.0`، `cssparser-macros@0.7.1`، `dtoa-short@0.3.5` و `selectors@0.38.0`.

#### ارزیابی اولیه مسیر وابستگی‌های MPL

- `option-ext@0.2.0` از مسیر `dirs-sys@0.5.0` ← `dirs@7.0.0` به وابستگی مستقیم `tauri@2.12.0` می‌رسد. `option-ext` وابستگی غیر optional در `dirs-sys` است و کد `dirs-sys` آن را در پیاده‌سازی مسیرهای XDG به‌کار می‌برد. این مسیر برای buildهای Unix به‌جز macOS/iOS فعال است؛ بنابراین در ارزیابی بسته‌های Linux و Android باید آن را وابستگی runtime-relevant در نظر گرفت و حضور دقیق آن در artifact هر پلتفرم تأیید شود. در مخزن upstream تغییری در این crate اعمال نشده است.
  - منبع: [مخزن option-ext](https://github.com/soc/option-ext)؛ [نسخه دقیق 0.2.0 در docs.rs](https://docs.rs/crate/option-ext/0.2.0)؛ [متن رسمی MPL-2.0](https://www.mozilla.org/en-US/MPL/2.0/).
- چهار crate دیگر از مسیر `dom_query@0.28.0` و قابلیت `html-manipulation-2/build-2` در `tauri-utils@2.10.1` وارد گراف وابستگی می‌شوند. بررسی manifestهای Tauri نشان می‌دهد این قابلیت در dependencyهای build/codegen فعال می‌شود؛ در نتیجه این چهار مورد در حال حاضر build-time محسوب می‌شوند، نه وابستگی runtime برنامه. با این حال در SBOM ساخت باقی می‌مانند و نباید بدون بررسی artifact نهایی از inventory حذف شوند.
- متن MPL-2.0، در تعریف «Secondary License» خود، GNU AGPL نسخه 3.0 و نسخه‌های بعدی را نام می‌برد. در فایل‌ها/اعلان‌های upstream بررسی‌شده، اعلان Exhibit B مبنی بر ناسازگاری با مجوزهای ثانویه مشاهده نشد؛ بنابراین MPL-2.0 به‌خودی‌خود مانع استفاده از AGPL-3.0-or-later برای اثر بزرگ‌تر نیست. این موضوع تعهدهای خود MPL را حذف نمی‌کند: برای `option-ext` باید اعلان مجوز و راه دسترسی به کد منبع دقیق همان نسخه برای دریافت‌کنندگان فراهم باشد. [تعریف رسمی MPL-2.0](https://www.mozilla.org/en-US/MPL/2.0/)؛ [پرسش‌های متداول رسمی Mozilla](https://www.mozilla.org/en-US/MPL/2.0/FAQ/).
- این ارزیابی، بررسی فنی اولیه است و جایگزین بررسی حقوقی نهایی یا آزمون بسته‌های واقعی انتشار نیست.

#### بررسی عبارت‌های AND و OR و دامنه واقعی

- در SPDX، `AND` یعنی رعایت همه مجوزهای عبارت و `OR` یعنی انتخاب یکی از گزینه‌های مجاز؛ تفسیر نهایی باید با متن و فایل‌های همان نسخه تطبیق داده شود. [راهنمای رسمی Cargo](https://doc.rust-lang.org/cargo/reference/manifest.html#the-license-and-license-file-fields).

- `brotli@9.0.0` — `BSD-3-Clause AND MIT`:
  - این وابستگی از مسیر `tauri-utils` وارد می‌شود. در پروژه، `tauri = { version = "2", features = [] }` است و default features غیرفعال نشده‌اند؛ فشرده‌سازی پیش‌فرض Tauri فعال است.
  - پیاده‌سازی `EmbeddedAssets::get` در Tauri برای بازکردن دارایی‌های فشرده در زمان اجرا `brotli::BrotliDecompress` را فراخوانی می‌کند؛ بنابراین این وابستگی runtime-relevant است.
  - هر دو متن `LICENSE.BSD-3-Clause` و `LICENSE.MIT` باید در اعلان‌های همراه نسخه حفظ شوند. اعلان‌های upstream شامل Copyright (c) 2016 Dropbox, Inc. و Copyright (c) 2009, 2010, 2013-2016 by the Brotli Authors هستند.
  - منابع: [نسخه دقیق 9.0.0](https://docs.rs/crate/brotli/9.0.0)؛ [مخزن upstream](https://github.com/dropbox/rust-brotli).

- `dpi@0.1.2` — `Apache-2.0 AND MIT`:
  - مسیر وابستگی: `tauri-runtime-wry` → `tao@0.37.1` → `dpi@0.1.2`. وابستگی `dpi` در manifest مربوط به `tao` default features را غیرفعال نکرده است؛ قابلیت `std` در `dpi` به‌صورت پیش‌فرض فعال می‌شود.
  - مستندات upstream تصریح می‌کند که با feature پیش‌فرض `std`، فقط کد Apache-2.0 استفاده می‌شود؛ فایل `src/libm.rs` و مجوز MIT آن فقط وقتی وارد build می‌شود که `std` غیرفعال باشد. بنابراین برای binary فعلی، Apache-2.0 مجوز کد مورد استفاده است.
  - برای inventory کامل منبع crate، هر دو فایل `LICENSE` و `LICENSE-LIBM-MIT` نگهداری و این شرط feature ثبت شود؛ اگر در آینده `std` غیرفعال شد، MIT نیز برای خروجی مربوطه لازم خواهد بود.
  - منابع: [dpi 0.1.2 و featureهای آن](https://docs.rs/crate/dpi/0.1.2)؛ [tao 0.37.1](https://docs.rs/crate/tao/0.37.1)؛ [README و توضیح مجوز dpi](https://github.com/rust-windowing/winit/tree/master/dpi).

- `unicode-ident@1.0.26` — `(MIT OR Apache-2.0) AND Unicode-3.0`:
  - برای کد crate، گزینه MIT انتخاب می‌شود؛ فایل `LICENSE-MIT` باید حفظ شود.
  - استفاده از Unicode Character Database و فایل‌های تولیدشده، مجوز جداگانه Unicode-3.0 را نیز لازم دارد؛ فایل `LICENSE-UNICODE` و اعلان Copyright © 1991-2023 Unicode, Inc. باید حفظ شود.
  - این crate از مسیر `proc-macro2` و ابزارهای macro در زمان ساخت استفاده می‌شود؛ در بررسی فعلی build-time است، نه وابستگی runtime برنامه.
  - منابع: [نسخه دقیق 1.0.26](https://docs.rs/crate/unicode-ident/1.0.26)؛ [مخزن upstream و توضیح مجوز](https://github.com/dtolnay/unicode-ident).

- `r-efi@5.3.0` و `r-efi@6.0.0` — `MIT OR Apache-2.0 OR LGPL-2.1-or-later`:
  - این نسخه‌ها از مسیر `getrandom@0.3.4` و `getrandom@0.4.3` می‌آیند؛ manifestهای upstream وابستگی `r-efi` را فقط برای `target_os = "uefi"` و backend برابر `efi_rng` فعال می‌کنند.
  - UEFI جزو پلتفرم‌های هدف فعلی دفترکار نیست؛ بنابراین این دو crate در lockfile و SBOM کامل باقی می‌مانند، اما در artifactهای فعلی Web/PWA، Windows، Linux، Android، macOS و iOS انتظار نمی‌روند.
  - برای هر build احتمالی UEFI، گزینه MIT از عبارت `OR` قابل انتخاب است تا از LGPL اجتناب شود؛ فایل `AUTHORS` در upstream متن و اعلان MIT را همراه نام مشارکت‌کنندگان دارد.
  - منابع: [getrandom 0.3.4](https://docs.rs/crate/getrandom/0.3.4)؛ [getrandom 0.4.3](https://docs.rs/crate/getrandom/0.4.3)؛ [مخزن r-efi](https://github.com/r-efi/r-efi).

**نتیجه این مرحله:** هر سه عبارت چندبخشی و دو crate دارای گزینه‌های `OR` از نظر metadata و مسیر وابستگی بررسی شدند. متن مجوزهای لازم و اعلان‌های upstream برای اجزای runtime باید در بسته نهایی/صفحه مجوزهای ثالث ارائه شود؛ صرف ثبت لینک در این سند به‌تنهایی جایگزین قرار دادن اعلان در خروجی انتشار نیست.

### npm

- `daftar/package-lock.json` شامل 674 بسته است: 63 مورد با طبقه‌بندی production و 611 مورد development. برای همه 673 بسته metadata مجوز در lockfile موجود است؛ 16 مقدار/عبارت مجوز متمایز دیده می‌شود. این metadata جایگزین بررسی متن مجوز و copyright notice هر بسته نیست.
- توزیع مجوز در 63 مورد production: 57 MIT، دو بسته با گزینه `MIT OR Apache-2.0` یا `Apache-2.0 OR MIT`، یک Apache-2.0، یک ISC، یک 0BSD و یک OFL-1.1. در این فهرست production هیچ بسته GPL/LGPL/AGPL/MPL شناسایی نشد.
- 64 مؤلفه npm در CycloneDX شامل بسته ریشه برنامه و 63 بسته production است. این طبقه‌بندی از `package-lock.json` می‌آید؛ همه این بسته‌ها الزاماً کد runtime داخل bundle نیستند. برای نمونه `@types/react` و `@types/react-dom` type-only هستند، ولی فعلاً در `dependencies` قرار گرفته‌اند، نه `devDependencies`؛ این مورد فقط به‌عنوان پاکسازی بعدی ثبت می‌شود و مانع انتشار فعلی نیست.

#### اعلان‌های مهم وابستگی‌های production

- @noble/hashes@2.5.0 — MIT:
  - برای مشتق‌سازی کلید Argon2id در فایل‌های پشتیبان رمزگذاری‌شده استفاده می‌شود؛ نسخه دقیق 2.5.0 در package.json و package-lock.json pin شده است.
  - بسته upstream وابستگی runtime دیگری ندارد. منبع: https://github.com/paulmillr/noble-hashes/tree/2.5.0
  - Copyright (c) 2022 Paul Miller (https://paulmillr.com).
  - متن مجوز MIT:

    The MIT License (MIT)

    Copyright (c) 2022 Paul Miller (https://paulmillr.com)

    Permission is hereby granted, free of charge, to any person obtaining a copy
    of this software and associated documentation files (the “Software”), to deal
    in the Software without restriction, including without limitation the rights
    to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
    copies of the Software, and to permit persons to whom the Software is
    furnished to do so, subject to the following conditions:

    The above copyright notice and this permission notice shall be included in
    all copies or substantial portions of the Software.

    THE SOFTWARE IS PROVIDED “AS IS”, WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
    IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
    FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
    AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
    LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
    OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
    THE SOFTWARE.

- `@fontsource-variable/vazirmatn@5.3.0` — `OFL-1.1`:
  - در `daftar/src/styles/index.css` مستقیماً import شده و فونت همراه برنامه توزیع می‌شود.
  - اعلان: Copyright 2015 The Vazirmatn Project Authors؛ متن OFL-1.1 در upstream موجود است و باید همراه فایل‌های فونت/اعلان‌های برنامه حفظ شود.
  - منابع: [بسته npm](https://www.npmjs.com/package/@fontsource-variable/vazirmatn)؛ [مخزن فایل‌های Fontsource](https://github.com/fontsource/font-files/tree/main/fonts/variable/vazirmatn).
- `@tauri-apps/api@2.12.0` — `Apache-2.0 OR MIT`؛ گزینه MIT انتخاب می‌شود. اعلان: Copyright (c) 2017 - Present Tauri Apps Contributors. متن `LICENSE-MIT` در مخزن Tauri موجود است.
- `@tauri-apps/plugin-notification@2.5.1` — `MIT OR Apache-2.0`؛ گزینه MIT انتخاب می‌شود. اعلان: Copyright (c) 2017 - Present Tauri Apps Contributors. متن `plugins/notification/LICENSE_MIT` در مخزن plugins-workspace موجود است.
- `dexie@4.4.6` — `Apache-2.0`: اعلان Dexie.js با Copyright (c) 2014-2017 David Fahlander در فایل `NOTICE` upstream آمده است؛ متن Apache-2.0 نیز باید حفظ شود.
- `lucide-react@1.48.0` — metadata بسته `ISC` است؛ اما فایل LICENSE خود Lucide برای آیکون‌های مشتق‌شده از Feather، مجوز MIT و Copyright (c) 2013-present Cole Bemis را نیز درج می‌کند. بنابراین هر دو متن ISC و MIT و فهرست آیکون‌های مشتق‌شده باید حفظ شوند. اعلان ISC فعلی: Copyright (c) 2026 Lucide Icons and Contributors.
- `tslib@2.8.1` — `0BSD`: فایل `LICENSE.txt` upstream شامل Copyright (c) Microsoft Corporation است.

#### وابستگی‌های development با مجوزهای متفاوت

- 24 ورودی `lightningcss` و بسته‌های باینری پلتفرمی آن، در دو نسخه 1.32.0 و 1.33.0، همگی `MPL-2.0` و با `dev=true` هستند؛ در inventory فعلی production/runtime قرار نمی‌گیرند.
- `caniuse-lite@1.0.30001812` با `CC-BY-4.0`، `argparse@2.0.1` با `Python-2.0`، `mdn-data@2.27.1` با `CC0-1.0` و `type-fest@0.16.0` با `MIT OR CC0-1.0` نیز development هستند.
- این موارد باید در SBOM کامل توسعه باقی بمانند؛ اما تا وقتی در خروجی نهایی وارد نشده‌اند، نباید با مجوزهای وابستگی‌های همراه برنامه یکی گرفته شوند.

**وضعیت این مرحله:** metadata تمام 673 بسته npm موجود است و وابستگی‌های غیرمعمول production شناسایی و مسیر/اعلان اصلی آن‌ها بررسی شده است. هنوز copyright notice و متن مجوز تمام 56 بسته MIT و نیز قرارگرفتن واقعی فایل‌های اعلان در بسته‌های انتشار به‌صورت خودکار و کامل تأیید نشده است؛ بنابراین inventory npm هم هنوز release-ready نیست.

### GitHub Actions و ابزارهای CI

- CycloneDX تعداد 17 رکورد GitHub Actions دارد که پس از حذف تکرارها به 12 مرجع action/version از 8 مخزن upstream می‌رسند.
- فایل‌های LICENSE مخازن upstream بررسی شدند: هفت action با MIT و `anchore/sbom-action` با Apache-2.0 منتشر شده‌اند. این ابزارها برای CI هستند و بخشی از برنامه/بسته‌ای که کاربر نصب می‌کند نیستند.
- چهار مرجع در workflowها هنوز با tag متحرک استفاده می‌شوند، نه commit SHA کامل: `actions/checkout@v4`، `actions/setup-node@v4`، `actions/upload-artifact@v4` و `dtolnay/rust-toolchain@stable`. در workflow انتشار Android، نسخه‌های جدید checkout، setup-node، setup-java، setup-android، rust-toolchain، upload-artifact و Codecov با SHA کامل pin شده‌اند؛ SBOM action نیز SHA کامل دارد.
- این اختلاف در درجه اول یک موضوع امنیت زنجیره تأمین و تکرارپذیری CI است، نه مانع مجوزی انتشار اپلیکیشن. پیشنهاد: pin کردن چهار مرجع tag-based به SHA کامل در یک تغییر جداگانه و قابل بازبینی. فایل LICENSE مربوط به `dtolnay/rust-toolchain` متن MIT را دارد، اما copyright holder در خود فایل درج نشده و برای inventory کامل CI باید جداگانه روشن شود.


### Android Gradle، SDK و NDK — inventory اولیه

#### ابزار ساخت و نسخه‌های مستقیم

- Gradle Wrapper: `9.6.1` از `gradle-wrapper.properties`؛ مجوز Gradle: Apache-2.0.
- Android Gradle Plugin: `com.android.tools.build:gradle:9.3.1`؛ Kotlin Gradle Plugin: `2.2.10`؛ هر دو با مجوز Apache-2.0.
- `buildSrc` نیز AGP `9.3.1` را به‌عنوان dependency دارد.
- workflow انتشار Android از JDK Temurin 17، Android SDK platform `android-37.0`، Build Tools `37.0.0` و NDK `27.2.12479018` استفاده می‌کند.
- طبق راهنمای رسمی Android، AGP 9.3 حداقل Gradle 9.5 می‌خواهد؛ Wrapper فعلی 9.6.1 است و از نظر حداقل نسخه با آن سازگار است. [راهنمای نسخه‌های AGP](https://developer.android.com/build/releases/about-agp).

#### وابستگی‌های مستقیم Android

- runtime:
  - `androidx.webkit:webkit:1.14.0` — Apache-2.0
  - `androidx.appcompat:appcompat:1.7.1` — Apache-2.0
  - `androidx.activity:activity-ktx:1.10.1` — Apache-2.0
  - `com.google.android.material:material:1.12.0` — Apache-2.0
  - `androidx.lifecycle:lifecycle-process:2.10.0` — Apache-2.0
- فقط برای تست:
  - `junit:junit:4.13.2` — EPL-1.0
  - `androidx.test.ext:junit:1.1.4` — Apache-2.0
  - `androidx.test.espresso:espresso-core:3.5.0` — Apache-2.0
- این‌ها فقط dependencyهای مستقیم ثبت‌شده در `app/build.gradle.kts` هستند؛ فهرست transitive هنوز استخراج نشده است. اسکریپت‌های `tauri.settings.gradle` و `tauri.build.gradle.kts` در مخزن موجود نیستند و هنگام build توسط Tauri تولید/اعمال می‌شوند. Context7 و مستندات Tauri تأیید می‌کنند که `tauri android init` پروژه Android را در `src-tauri/gen/android/` تولید می‌کند؛ قالب Tauri 2.12 نیز به Gradle 9، Kotlin 2 و targetSdk 37 به‌روزرسانی شده است. این با ساختار فعلی دفترکار مطابقت دارد؛ هر تغییر سفارشی در فایل‌های generated باید پس از اجرای مجدد init نیز بررسی شود. [Tauri project structure](https://github.com/tauri-apps/tauri-docs/blob/v2/src/content/docs/start/project-structure.mdx)؛ [Tauri 2.12 Android template](https://github.com/tauri-apps/tauri-docs/blob/v2/src/content/docs/blog/tauri-2.12.mdx).

#### شکاف SBOM و ریسک‌های انتشار

- در مخزن Gradle lockfile یا تنظیم `dependencyLocking` پیدا نشد. نسخه‌های مستقیم بالا pin شده‌اند، اما نسخه‌های transitive Gradle ممکن است با resolution جدید تغییر کنند.
- SBOM فعلی فقط Gradle wrapper را شناسایی کرده است؛ AGP، Kotlin plugin، AndroidX، Material، JUnit، Android SDK/Build Tools و NDK در inventory کامل فعلی SBOM نیستند.
- پیش از release باید یک گزارش/قفل وابستگی Gradle برای `releaseRuntimeClasspath`، test configurations و buildscriptها تولید شود؛ این کار باید به‌صورت audit-only انجام شود و نیازی به ساخت APK یا build سایر پلتفرم‌ها ندارد. طبق مستندات Gradle 9.6.1، ابتدا باید dependency locking برای configurationهای لازم فعال شود؛ سپس `dependencies --write-locks` یا task سفارشی که همه configurationهای resolvable را resolve کند اجرا شود. در پروژه چندماژوله، اجرای task روی root به‌تنهایی همه ماژول‌ها را قفل نمی‌کند. [Gradle dependency locking](https://docs.gradle.org/9.6.1/userguide/dependency_locking.html).
- SDK و NDK ابزار ساخت هستند و همراه APK به کاربر داده نمی‌شوند؛ بااین‌حال باید licenseهای SDK/NDK در CI پذیرفته و اجزای runtime احتمالی NDK که واقعاً داخل APK قرار می‌گیرند (مانند shared runtime libraryها) با بررسی artifact شناسایی شوند.
- `compileSdk=37`، `targetSdk=37` و `minSdk=24` در برنامه ثبت شده است. workflow برای نصب `android-37.0` از `sdkmanager --channel=3` استفاده می‌کند و توضیح workflow آن را Canary می‌نامد. از طرف دیگر، Google انتشار Android 17 را در 16 ژوئن 2026 اعلام کرده، ولی صفحه راه‌اندازی SDK هنوز عنوان «Android Cinnamon Bun Preview» دارد. این اختلاف باید با فهرست واقعی package channel در runner حل شود؛ تا آن زمان نباید فرض کنیم SDK مورد استفاده stable است.
- برای Google Play، از 31 اوت 2026 حداقل target API برای برنامه‌های جدید و به‌روزرسانی‌ها Android 16 / API 36 است؛ API 37 از نظر عددی بالاتر است، اما استفاده از SDK preview/canary باید جداگانه تأیید شود. این الزام Google Play را نباید به بازارهای دیگر مثل بازار و مایکت تعمیم داد.
- هدف‌گیری API 37 رفتارهای Android 17 برای صفحه‌های بزرگ‌تر از 600dp را فعال می‌کند؛ محدودیت‌های جهت‌گیری و تغییر اندازه باید روی تبلت و دستگاه تاشو آزموده شوند. تست فعلی روی یک گوشی فیزیکی، جایگزین این آزمون‌ها نیست.
- منابع رسمی: [Android 17 SDK setup](https://developer.android.com/about/versions/17/setup-sdk)؛ [اعلام انتشار Android 17](https://developer.android.com/blog/posts/android-17-is-here)؛ [الزام Target API در Google Play](https://support.google.com/googleplay/android-developer/answer/11926878?hl=en-en)؛ [تغییرات صفحه‌های بزرگ در API 37](https://developer.android.com/blog/posts/prepare-your-app-for-the-resizability-and-orientation-changes-in-android-17).


#### تکرارپذیری و امنیت زنجیره تأمین در workflow انتشار Android

- workflow فعلی `cargo install cargo-ndk --locked` را بدون `--version` اجرا می‌کند. گزینه `--locked` وابستگی‌های همان نسخه را ثابت می‌کند، اما خود نسخه cargo-ndk را ثابت نمی‌کند؛ در نتیجه اجرای بعدی ممکن است نسخه جدیدتری نصب کند.
- action مربوط به Rust با SHA کامل pin شده، اما مقدار `toolchain: stable` متحرک است و در مخزن `rust-toolchain.toml` یا فایل مشابهی برای pin کردن نسخه دقیق Rust پیدا نشد.
- Gradle Wrapper روی `9.6.1` ثابت است، اما `gradle-wrapper.properties` مقدار `distributionSha256Sum` ندارد. SHA-256 رسمی فایل `gradle-9.6.1-bin.zip` برابر `9c0f7faeeb306cb14e4279a3e084ca6b596894089a0638e68a07c945a32c9e14` است؛ باید قبل از افزودن آن بررسی شود که Tauri Android init فایل wrapper را بازنویسی نکند.
- چهار action tag-based که بالاتر فهرست شدند نیز mutable هستند. در workflow جدید audit-only، actionها با SHA کامل و Rust با نسخه `1.100.1` pin شده‌اند؛ این pin هنوز در workflow تولید APK اعمال نشده است.
- این موارد باعث تغییر در منطق برنامه یا APK فعلی نمی‌شوند، اما تکرارپذیری و امنیت زنجیره تأمین را کاهش می‌دهند. تغییر workflow تولیدی باید در PR جداگانه و پس از تطبیق با نسخه ابزارهای آخرین build موفق انجام شود؛ برای این مرحله هیچ APK جدیدی ساخته نشده است.



### فونت‌ها، آیکون‌ها و تصاویر همراه برنامه — inventory فایل‌ها

بررسی recursive درخت Git روی commit فعلی، 35 فایل تصویری/فونت‌مانند با پسوندهای SVG/PNG/ICO را نشان داد؛ هیچ فایل فونت مستقل TTF/OTF/WOFF در مخزن نیست. فونت برنامه از dependency npm می‌آید و در بخش npm ثبت شده است.

- دارایی‌های سطح وب:
  - `assets/daftarkar-banner.svg` — بنر برند دفترکار؛ SVG برداری سفارشی.
  - `daftar/public/favicon.svg` — نشان کوچک برنامه؛ SVG برداری.
  - `daftar/public/icon-192.png` و `icon-512.png` — آیکون‌های PWA و Apple touch icon.
- آیکون‌های Tauri در `daftar/src-tauri/icons/`: یک مجموعه 16 فایلی شامل `icon.png`، `icon.ico`، اندازه‌های 32/64/128 و 128@2x، و اندازه‌های Windows Store tile. این‌ها خروجی‌های چنداندازه از هویت بصری برنامه هستند؛ برای inventory حقوقی نباید هر اندازه را به‌عنوان اثر مستقل یا dependency ثالث شمرد.
- Android launcher icons در `daftar/src-tauri/gen/android/app/src/main/res/mipmap-*/`: 15 فایل در پنج تراکم mdpi تا xxxhdpi، شامل launcher، foreground و round icon. این‌ها درخت دارایی‌های تولیدشده Android هستند و باید در خروجی Android نیز باقی بمانند.
- در جست‌وجوی فایل‌های تصویری، فایل عکس/تصویرسازی شخص ثالث جداگانه‌ای با پسوندهای رایج PNG/JPG/WebP/GIF در مخزن شناسایی نشد؛ این نتیجه فقط به درخت فایل‌های commit بررسی‌شده مربوط است، نه تصاویر runtime که کاربر خودش وارد می‌کند.
- مالک پروژه تأیید کرده حقوق انتشار دارایی‌های متعلق به پروژه تحت AGPL-3.0-or-later را دارد. با این حال، در فایل‌های تصویری metadata مستقلِ طراح/منشأ درج نشده است؛ برای شفافیت بهتر است در نسخه بعدی یک رکورد منبع/مالکیت برای بنر و آیکون‌های اصلی ثبت شود. این نکته به‌تنهایی نشانه نقض مجوز نیست.
- صفحه عمومی دریافت `site/downloads/index.html` فونت Vazirmatn را از Google Fonts بارگذاری می‌کند؛ این وابستگی مربوط به وب‌سایت دانلود است، نه bundle آفلاین خود برنامه. مجوز فونت همچنان OFL-1.1 است و بارگذاری بیرونی باید در سیاست حریم خصوصی وب‌سایت لحاظ شود.

**نتیجه دارایی‌ها:** تعداد و مسیر فایل‌های تصویری repository ثبت شد و منبع اصلی آن‌ها به‌عنوان دارایی پروژه شناخته می‌شود؛ تطبیق بصری/هش مشتق‌ها و اثبات منشأ تاریخی فایل‌های اولیه هنوز در این ممیزی انجام نشده است. هیچ فایل تصویری یا فونتی حذف یا تغییر نکرده است.


### فونت‌ها، آیکون‌ها و دارایی‌های بصری

- فونت اصلی برنامه از `@fontsource-variable/vazirmatn@5.3.0` به‌صورت محلی import می‌شود؛ برنامه برای نمایش فونت به Google Fonts درخواست نمی‌فرستد. مجوز OFL-1.1 و Copyright 2015 The Vazirmatn Project Authors باید همراه فونت حفظ شود.
- آیکون‌های رابط از `lucide-react@1.48.0` می‌آیند؛ علاوه بر ISC، متن MIT و attribution مربوط به آیکون‌های مشتق‌شده از Feather نیز باید حفظ شود.
- دارایی‌های برداری شناسایی‌شده در مخزن شامل `daftar/public/favicon.svg`، `assets/daftarkar-banner.svg` و `ic_stat_daftar.xml` در پروژه Android هستند. این‌ها طراحی‌های اختصاصی برند/برنامه‌اند؛ مالک حقوق انتشار دارایی‌های متعلق به پروژه را تأیید کرده است.
- `tauri.conf.json` آیکون‌های PNG/ICO/ICNS دسکتاپ را فهرست می‌کند و PWA نیز `icon-192.png` را ارجاع می‌دهد. چون این فایل‌ها binary هستند، منشأ فایل اصلی و اینکه از SVG اختصاصی پروژه تولید شده‌اند هنوز با بررسی محتوای فایل تأیید نشده است؛ باید قبل از انتشار در asset inventory ثبت شود.
- نکته جداگانه وب‌سایت: `site/downloads/index.html` برای Vazirmatn از `fonts.googleapis.com` و `fonts.gstatic.com` استفاده می‌کند. این درخواست فقط مربوط به صفحه عمومی دانلود است، نه برنامه محلی. برای کاهش درخواست به سرویس ثالث، فونت را روی دامنه خودمان میزبانی کنیم یا استفاده از Google Fonts را در سیاست حریم خصوصی وب‌سایت توضیح دهیم.
- در بررسی فعلی، تصویر stock یا منبع تصویری ثالث دیگری در رابط اصلی برنامه شناسایی نشد؛ این نتیجه جایگزین ثبت منشأ فایل‌های binary آیکون نیست.


### ارائه مجوزها و اعلان‌ها به کاربر نهایی

- `THIRD_PARTY_NOTICES.md` در ریشه مخزن قرار دارد؛ در جست‌وجوی فعلی، ارجاعی از کد برنامه به این فایل یا صفحه‌ای برای «مجوزهای متن‌باز» پیدا نشد. همچنین در تنظیمات فعلی بسته‌بندی، مسیر صریحی برای افزودن این سند به همه خروجی‌ها هنوز ثبت نشده است. بنابراین وجود این فایل در مخزن را نباید به معنی ارائه آن به کاربر نهایی دانست.
- پیش از انتشار عمومی، باید یک بخش ساده و قابل دسترس در «درباره دفترکار» یا تنظیمات با عنوانی مانند «مجوزها و حقوق نشر» اضافه شود؛ برای هر جزء، نام، نسخه، صاحب copyright، نوع مجوز، متن کامل لازم و پیوند منبع درج شود.
- متن‌ها و اعلان‌ها باید در خروجی‌های قابل توزیع هر پلتفرم ارائه شوند: Web/PWA ZIP، Windows، Linux، Android و در آینده macOS/iOS. نمایش درون‌برنامه‌ای می‌تواند همراه با فایل متنی قابل مشاهده/دریافت باشد؛ صرف وجود فایل در مخزن کافی نیست.
- متن کامل AGPL-3.0-or-later پروژه نیز باید در بسته و مسیر دریافت Corresponding Source برای دریافت‌کنندگان روشن باشد. وضعیت زنده GitHub در 2026-12-17 نشان می‌دهد مخزن `payamsystem/DaftarKar-Private` در حال حاضر public است؛ بااین‌حال برای هر باینری باید tag/commit دقیق سورس متناظر همان نسخه مشخص و در دسترس دریافت‌کنندگان باشد.
- این مورد هنوز پیاده‌سازی نشده است؛ صفحه، فایل‌های license bundle و تغییرات بسته‌بندی هیچ‌کدام در این مرحله ساخته نشده‌اند.


### کیفیت و پوشش SBOM جدید

- CycloneDX: تعداد 568 component؛ شامل 478 وابستگی Cargo، یک بسته ریشه Rust، 63 مؤلفه npm، 17 ارجاع GitHub Actions، یک Gradle wrapper و 8 فایل/منبع محلی.
- در CycloneDX تعداد 504 component فاقد metadata مجوز هستند: 478 وابستگی Cargo، یک بسته ریشه Rust، 17 ارجاع GitHub Actions و 8 فایل محلی. فایل‌های محلی به‌خودی‌خود کتابخانه ثالث نیستند؛ نبود فیلد license برای آن‌ها نباید به‌عنوان مجوز نامعلوم نرم‌افزار تعبیر شود.
- SPDX تعداد 561 package دارد که 498 مورد آن `NOASSERTION` هستند. از جمله، ابزار SPDX هنوز مجوز بسته ریشه Rust را از Cargo.toml تشخیص نداده، در حالی که گزارش مستقل `cargo-license` مقدار `AGPL-3.0-or-later` را ثبت کرده است. این اختلاف باید در روند بازبینی SBOM لحاظ شود.
- SBOM فعلی فقط Gradle wrapper را به‌عنوان مؤلفه Maven/Java شناسایی کرده است؛ بررسی کامل وابستگی‌های Gradle، Android SDK/build tools، GitHub Actions، فونت‌ها، آیکون‌ها، تصاویر و سایر دارایی‌ها هنوز لازم است.

### وضعیت و گام‌های باقیمانده

1. فراهم‌کردن اعلان و راه دسترسی به source دقیق `option-ext@0.2.0` برای نسخه‌های Linux و Android؛ افزودن متن‌های لازم Brotli و اعلان Apache مربوط به dpi به خروجی/صفحه مجوزهای ثالث.
2. نگهداری متن MIT و Unicode-3.0 برای `unicode-ident` در inventory منبع ساخت و ثبت صریح اینکه `r-efi` در حال حاضر UEFI-only است.
3. تطبیق متن مجوزهای همه وابستگی‌های production npm و crateهای runtime؛ جداسازی قطعی build/dev/target-specific برای هر پلتفرم.
4. pin کردن چهار Action tag-based؛ تکمیل Android Gradle transitive SBOM و بررسی SDK/NDK و artifactهای واقعی؛ تطبیق هش/منشأ فایل‌های تصویری و اعلان‌های نهایی.
5. تهیه inventory نسخه‌دار برای هر نوع بسته انتشار و بازبینی آن پیش از انتشار.

**نتیجه فعلی:** مجوز خود پروژه در Cargo و npm ثبت شده و گزارش جدید Rust برای همه 479 ردیف metadata مجوز دارد؛ ممیزی metadata npm، مجوز Actionهای CI و inventory اولیه 35 فایل تصویری انجام شده است. PR #53 برای استخراج وابستگی‌های انتقالی Gradle هنوز در مرحله CI است؛ متن مجوزهای upstream، تفکیک artifactهای هر پلتفرم، pin کردن چهار Action متحرک و اعلان‌های نهایی همچنان باز هستند. این گزارش به‌تنهایی تأیید حقوقی یا مجوز انتشار نیست.
---



## سابقه ممیزی اولیه — وضعیت تا 2026-12-16 (تاریخی و جایگزین‌شده)

یادداشت‌های این بخش وضعیت پیش از PR #52 و پیش از SBOM جدید را ثبت می‌کنند؛ برای وضعیت فعلی، بخش «آخرین ممیزی تفصیلی» در بالای همین فایل مرجع است.

در آن مقطع این فهرست **ناقص** بود و نباید به‌عنوان SBOM کامل یا تأیید نهایی سازگاری مجوزها تلقی می‌شد.

مجوز کد پروژه، مجوزهای کتابخانه‌ها و اجزای بیرونی را جایگزین نمی‌کند. برای هر جزء باید نسخه دقیق، منبع، شناسه SPDX، متن اعلان لازم، وضعیت تغییر و پلتفرم‌هایی که آن را بسته‌بندی می‌کنند ثبت شود.

## دامنه ممیزی لازم

- وابستگی‌های npm تولید و توسعه و تمام وابستگی‌های انتقالی
- وابستگی‌های Cargo و اجزای Rust
- وابستگی‌های Android Gradle، SDK و ابزارهای ساخت
- Tauri و wrapperهای تولیدشده برای هر پلتفرم
- فونت‌ها، آیکون‌ها، تصاویر، تصویرسازی‌ها و سایر دارایی‌های همراه برنامه

## قواعد نگهداری

1. متن مجوز و اعلان‌های بالادستی را در صورت الزام حفظ کنید.
2. مجوز یک وابستگی را به کل پروژه تعمیم ندهید.
3. منشأ دارایی‌های تصویری و فونت‌ها را جداگانه ثبت کنید.
4. پیش از هر انتشار عمومی، SBOM نسخه‌دار تهیه و بازبینی شود.
5. موارد نامشخص را صریحاً «در انتظار بررسی» علامت بزنید؛ مجوز را حدس نزنید.

## نمونه‌های شناخته‌شده از ممیزی قبلی

- Vazirmatn: OFL-1.1
- lucide-react: ISC
- برخی wrapperها و اسکریپت‌های تولیدشده Android دارای اعلان Apache-2.0 هستند.

این نمونه‌ها فهرست کامل وابستگی‌ها یا دارایی‌ها نیستند. فایل‌های مجوز هر وابستگی و خروجی دقیق نسخه انتشار باید جداگانه بررسی شوند.

## وضعیت اجرایی ممیزی — 2026-12-16

- دامنه سورس فعلی شناسایی شد: `daftar/package-lock.json` برای npm، `daftar/src-tauri/Cargo.lock` برای Rust/Cargo، یک `Cargo.toml` و فایل‌های Gradle تولیدشده Android.
- Workflow مستقل `.github/workflows/sbom.yml` اضافه شده است. این workflow بدون اجرای build برنامه، SBOM را در دو قالب SPDX JSON و CycloneDX JSON تولید و به‌صورت artifact کوتاه‌مدت بارگذاری می‌کند.
- Workflow روی تغییر lockfile/manifestهای وابستگی یا اجرای دستی فعال می‌شود. فایل‌های SBOM هنوز تا پایان اجرای موفق workflow تولید و بازبینی نشده‌اند.
- SBOM خودکار جایگزین بازبینی دستی مجوزها و اعلان‌های دارایی‌ها، فونت‌ها، آیکون‌ها و SDKهای platform-specific نیست. موارد نامشخص باید تا بررسی دقیق باز بمانند.

### نتیجه اولین تولید خودکار SBOM

- Workflow با موفقیت روی commit `da66881fcbd78de15fe523967320df3fe4bb19ea` اجرا شد؛ Run: [49774239260](https://github.com/payamsystem/DaftarKar-Private/actions/runs/49774239260).
- دو فایل SPDX JSON و CycloneDX JSON تولید شدند و در artifact با نام `daftarkar-sbom` قرار گرفتند. Artifact طبق سیاست مخزن فقط یک روز نگهداری می‌شود.
- اسکن اولیه 560 بسته در SPDX و 567 component در CycloneDX شناسایی کرد: 63 npm، 478 Cargo، 16 ارجاع GitHub Actions و یک Maven/Gradle wrapper. این شمارش‌ها مربوط به خروجی ابزار هستند و به‌تنهایی فهرست نهایی اجزای داخل هر بسته فروشگاهی نیستند.
- SPDX برای وابستگی‌های npm شناسه مجوز اعلام‌شده ثبت کرده، اما 478 بسته Cargo و 16 ارجاع GitHub Actions و یک مورد Maven با `NOASSERTION` مشخص شده‌اند. در CycloneDX نیز 504 component فاقد metadata مجوز هستند.
- بنابراین SBOM با موفقیت تولید شده، اما inventory مجوزها **کامل و آماده تأیید انتشار نیست**. مرحله بعدی، استخراج و تطبیق مجوز crateهای Cargo، GitHub Actions، Gradle/Android SDK و دارایی‌های همراه برنامه با فایل‌های مجوز upstream است.
