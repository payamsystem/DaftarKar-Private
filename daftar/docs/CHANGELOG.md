# تاریخچه تغییرات DaftarKar

این سند تاریخچه تجمعی کارهای انجام‌شده در مخزن خصوصی است. هر ردیف باید با PR، commit یا شواهد قابل بررسی همراه باشد. این سند وضعیت لحظه‌ای نیست؛ برای وضعیت جاری به [PROJECT_STATUS.md](PROJECT_STATUS.md) مراجعه کنید.

## تغییرات مهندسی

### PR #6 — مستندات پروژه و ممیزی معماری ماژولار
- وضعیت: باز؛ هنوز Merge نشده.
- شاخه: `development` → `main`.
- Commitهای شاخص ثبت‌شده در این PR (فهرست منتخب):
  - `155aa8513b666e997507e8ee980997cc839f828b` — مستندات پروژه و اصلاحات اولیه workflow.
  - `8d3ab8277a3c4d9338b48839d9da75290b2e372b` — جلوگیری از اجرای تکراری workflowهای push/PR.
  - `3c714f266aa525f4daad365308ebeb4db518bfb1` — نقشه راه، تاریخچه تغییرات و ماتریس مالکیت داده.
  - `48933da9d203125c2c6f9c73bc42d211b78431f8` — گراف اولیه وابستگی سرویس‌ها و نماهای تجمیعی.
- خروجی: README به‌روز، فهرست مستندات، وضعیت پروژه، نقشه راه، تاریخچه تغییرات، ممیزی ماژولار، مالکیت ۳۰ جدول، گراف وابستگی، مرزبندی پیشنهادی و طرح قرارداد ماژول.
- CI روی head اولیه `8d3ab8277a3c4d9338b48839d9da75290b2e372b`: Windows Run `48001592439` و Android Run `48001592450` موفق بود.
- اعتبارسنجی head `2363b75e59896dea56184b16ca182d8566f2cabb`: Android Run `48010196945` با تمام jobها از جمله emulator موفق شد؛ Windows Run `48010196891` در typecheck/lint/unit/browser E2E/web build و ساخت/نصب installer موفق بود، اما تست سوم packaged desktop به‌علت انتظار برای toast موفقیت شکست خورد؛ دو تست دسکتاپ دیگر موفق بودند.
- برای مقاوم‌کردن تست دسکتاپ، assertion از toast گذرا به بسته‌شدن dialog تأیید (که فقط پس از resolve موفق callback رخ می‌دهد) تغییر کرد؛ سپس تست، نبودن داده پس از پاک‌سازی و بازیابی آن از Backup را مستقیماً بررسی می‌کند. Commit اصلاح تست: `589321f806e07a81bbf2d049f22daf1d80729f94`. نتیجه CI این head جدید هنوز باید بررسی شود.
- علاوه بر مستندات و workflowها، ممیزی Trash یک باگ واقعی در purge مشتری/سرنخ پیدا کرد: orphanهای مستقل و از قبل موجود ممکن بود همراه حذف والد پاک شوند. منطق purge اصلاح شد تا فقط follow-up/interactions متعلق به همان والد و بدون والد جایگزین حذف شوند؛ تست رگرسیون نیز اضافه شد. schema و migration تغییر نکرده‌اند.
- commitهای اصلاح: `589321f806e07a81bbf2d049f22daf1d80729f94` (تست E2E دسکتاپ)، `cd6f2f059a14f37a8d97aeeef0d3f264791116b1` (اصلاح purge)، `1ab15aea36ea21ef85e8bca9999fd884ed3808e9` (تست رگرسیون) و `38074648dde4cb4a6d6dbb1bf5f3c51e80670f7c` (مستندسازی یافته). CI برای headهای جدید باید دوباره بررسی شود.
- [مشاهده PR #6](https://github.com/payamsystem/DaftarKar-Private/pull/6)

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
