# ممیزی شاخه‌های Git — 2026-12-12

## مبنا و نتیجه

- مخزن: `payamsystem/DaftarKar-Private`
- شاخه مرجع: `main`
- commit مبنای مقایسه شاخه‌ها: `f3d355b5d368b22e2bfda03accb04ecc0c293389`
- آخرین commit بررسی زنده `main` در 2026-12-12: `80bfd7e6a8912684dc28cbb7752a84c3febc3334`
- تعداد شاخه‌های موجود در زمان ممیزی: ۱۸
- نتیجه مقایسه: ۹ شاخه فقط عقب‌تر از main هستند؛ ۹ شاخه diverged هستند و commitهای تاریخی جلوتر از main دارند.
- نتیجه بررسی محتوایی: تغییرات runtime و workflow شاخه‌های واگرا در نسخه‌های جدیدتر main ادغام، بازنویسی یا جایگزین شده‌اند؛ یک ابزار آزمایشی بررسی لینک مستندات فقط در شاخه `ci/path-aware-validation` باقی مانده که عمداً وارد main نشده است.
- حذف شاخه‌ها در این مرحله انجام نشده است. ابتدا باید امکان حذف امن و نبود PR باز/وابستگی بیرونی کنترل شود.

## شاخه‌های صرفاً عقب‌مانده

| شاخه | جلوتر از main | عقب‌تر از main | نتیجه |
|---|---:|---:|---|
| `audit/module-phase1` | ۰ | ۱۲۷ | بدون commit جلوتر؛ قابل حذف پس از کنترل PR |
| `audit/table-read-write-phase2` | ۰ | ۶۷ | بدون commit جلوتر؛ قابل حذف پس از کنترل PR |
| `ci/path-aware-validation-v2` | ۰ | ۴۹ | بدون commit جلوتر؛ قابل حذف پس از کنترل PR |
| `ci/selective-validation-final` | ۰ | ۳۵ | بدون commit جلوتر؛ قابل حذف پس از کنترل PR |
| `ci/shared-verification` | ۰ | ۸۵ | بدون commit جلوتر؛ قابل حذف پس از کنترل PR |
| `development` | ۰ | ۳۴ | بدون commit جلوتر؛ با سیاست تک‌شاخه‌ای ناسازگار و قابل حذف پس از کنترل PR |
| `feature/android-app` | ۰ | ۲۰۷ | بدون commit جلوتر؛ قابل حذف پس از کنترل PR |
| `feature/linux-desktop-build` | ۰ | ۱۸ | بدون commit جلوتر؛ تغییرات Linux در PR #24 وارد main شده‌اند |
| `fix/include-htaccess-in-web-artifact` | ۰ | ۳۸ | بدون commit جلوتر؛ تغییر در workflow فعلی موجود است |

## شاخه‌های واگرا و بررسی تغییرات

| شاخه | جلوتر | عقب‌تر | نتیجه بررسی |
|---|---:|---:|---|
| `ci/path-aware-validation` | ۱۲ | ۶۶ | classifier/workflow قدیمی جایگزین شده‌اند؛ ابزار آزمایشی `daftar/scripts/validate-doc-links.mjs` فقط در این شاخه مانده و در main استفاده نمی‌شود. |
| `ci/selective-validation-matrix` | ۸ | ۳۹ | ماتریس قدیمی CI و تنظیمات Web؛ workflow و classifier فعلی کامل‌ترند؛ تغییرات مرتبط در main وجود دارند. |
| `docs/deep-audit-sync-platform-2026-12-11` | ۵ | ۴۶ | اسناد قدیمی؛ PROJECT_STATUS و README فعلی به‌روزترند و گزارش ممیزی فعلی کامل‌تر است. |
| `docs/deep-audit-writepath-findings-2026-12-11` | ۲ | ۴۵ | فایل ممیزی با main یکسان است؛ تغییرات در main موجودند. |
| `docs/post-pr10-status` | ۴ | ۶۶ | اسناد وضعیت قدیمی؛ نسخه فعلی main جایگزین شده است. |
| `feat/cpanel-web-deployment` | ۳ | ۴۲ | فایل .htaccess با main یکسان؛ راهنمای cPanel و workflow فعلی از نسخه شاخه جدیدترند. |
| `fix/atomic-idea-ai-tool-writes` | ۳ | ۴۳ | منطق تراکنش در main وجود دارد؛ تست‌های main گسترده‌ترند. |
| `fix/atomic-reference-validation-writes` | ۶ | ۴۳ | فایل‌های content، growth، marketing و regression tests با main یکسان‌اند. |
| `fix/atomic-service-write-paths` | ۵ | ۴۴ | منطق فعلی content و تست‌های regression در main نسخه کامل‌تر و جدیدترند؛ کد شاخه قدیمی‌تر است. |

## نکات مهم درباره حفظ داده و کد

- اصلاحات atomic write-path، اعتبارسنجی referenceها، جلوگیری از race بین حذف Category و ایجاد/ویرایش رکورد، و تراکنش‌های تبدیل Idea در سورس فعلی main وجود دارند.
- تست‌های `write-path-regressions.test.ts` در main از نسخه شاخه‌های قدیمی گسترده‌تر هستند؛ بنابراین cherry-pick کردن نسخه قدیمی ممکن است تست‌ها یا منطق جدیدتر را عقب ببرد.
- اسناد قدیمی CI و وضعیت پروژه نباید روی اسناد جدید main نوشته شوند.
- شاخه‌های واگرا از نظر تاریخچه Git هنوز commitهای غیرمشترک دارند، اما بررسی فایل‌های مرتبط نشان داد محتوای اجرایی لازم در main موجود یا با نسخه جدیدتر جایگزین شده است.
- تصمیم نهایی درباره ابزار آزمایشی: فایل `daftar/scripts/validate-doc-links.mjs` از شاخه `ci/path-aware-validation` بررسی شد. این اسکریپت فقط الگوی ساده لینک‌های Markdown را پوشش می‌دهد و parser کامل Markdown نیست؛ بنابراین نباید به‌عنوان کنترل صحت مستندات یا شرط انتشار استفاده شود. چون هیچ مصرف‌کننده فعالی ندارد و جایگزین آن در `main` همان کنترل سبک `git diff --check` است، تصمیم این ممیزی کنارگذاشتن اسکریپت آزمایشی است؛ کپی آن به سورس فعال یا cherry-pick لازم نیست.

## تگ‌ها و Releaseها

تگ‌های موجود در زمان ممیزی:

| Tag | Commit |
|---|---|
| `v1.0.0` | `773cae528e7e05a47d8e4587b2ec3df6f2fea686` |
| `v1.1.1.Android` | `773cae528e7e05a47d8e4587b2ec3df6f2fea686` |
| `v1.1.2.Android` | `bbf7205ef05d878dd60c048e7d0b90e3b534c2de` |

- دو تگ اول به یک commit اشاره می‌کنند؛ تگ‌ها تاریخی‌اند و در این ممیزی تغییر داده نشده‌اند.
- GitHub Releases در زمان بررسی خالی بود؛ بنابراین وجود tag به معنی انتشار رسمی دارای asset نیست.
- برای نسخه‌های مستقل پلتفرم‌ها باید بعداً tagهای نام‌گذاری‌شده و Releaseهای جداگانه با SHA-256 ایجاد شوند.

## اقدام باقی‌مانده

۱. حذف ۱۷ شاخه غیر از `main`. در بررسی زنده، PR باز وجود نداشت و Workflow فقط روی `main` و PRهای مقصد `main` فعال است؛ با این حال اتصال GitHub در این محیط عملیات DELETE ref ارائه نمی‌کند و حذف فیزیکی باید از صفحه Branches انجام شود.
۲. نگه‌داشتن `main` به‌عنوان تنها شاخه دائمی توسعه.
۳. عدم merge یا cherry-pick از شاخه‌های واگرا؛ تغییرات موردنیاز آن‌ها در main موجود یا جایگزین شده‌اند.
۴. اجرای واقعی `workflow_dispatch` برای هر پلتفرم فقط هنگام درخواست صریح Sync؛ ابزار اتصال فعلی امکان ارسال dispatch ندارد.
۵. ساخت tag و Release مستقل هر پلتفرم فقط هنگام درخواست صریح Sync همان پلتفرم.
