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
- وضعیت: باز؛ CI روی ساختار جدید در حال اجراست.
- PR: [#8 — Optimize CI with shared verification for Windows and Android](https://github.com/payamsystem/DaftarKar-Private/pull/8).
- تغییر: دو workflow مستقل در یک orchestrator ادغام شدند؛ job مشترک `verify` بررسی‌های TypeScript/AST/lint/unit/browser E2E/web build را یک بار اجرا می‌کند و jobهای Windows و Android به آن وابسته‌اند.
- تست‌های Windows installer و upgrade، Android universal/debug APK، کنترل امضا و emulator suite حفظ شده‌اند.
- Gradle cache برای Android فعال شده؛ Rust cache در Android به دلیل ریسک فضای دیسک اضافه نشده است.
- مستندات طراحی و معیار پذیرش: `CI_OPTIMIZATION.md`.
- آخرین SHA ثبت‌شده هنگام این به‌روزرسانی: `be98acf6585d68777eac0e1aac140bbe903aff4d`. CI باید روی آخرین head نهایی دوباره بررسی شود.

### گزارش زمان CI و پیشنهاد بهینه‌سازی
- Baseline مشاهده‌شده در PR #7: Windows حدود ۱۵ دقیقه و Android حدود ۴۲ دقیقه.
- مراحل عمومی مشترک در دو workflow تکرار می‌شوند؛ Android علاوه بر آن APK universal، APK قابل اجرای emulator و device suite دارد.
- برنامه: job مشترک بررسی‌های عمومی، cache بهتر npm/Gradle/Rust، تفکیک APK تست PR از artifact انتشار، حفظ تست واقعی Windows و path filtering محافظه‌کارانه.
- وضعیت: فقط مستند و برنامه‌ریزی شده؛ هنوز workflowها بهینه نشده‌اند.
- تصمیم اجرایی: بهینه‌سازی CI در PR مستقل بعدی انجام شود.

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
