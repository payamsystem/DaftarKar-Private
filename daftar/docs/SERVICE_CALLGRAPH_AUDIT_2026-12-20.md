# ممیزی Call Graph توابع Service — 2026-12-20

## مبنا و نتیجه

- مخزن: `payamsystem/DaftarKar-Private`
- مبنای کد: PR #172، SHA شاخه `9b9ae4a6afc722ade8c834c92219b27dd8fb8a54`؛ تغییر ابزار در main با commit `9ced7a3c6c40bbc429a12e42946722b11945c3d8` ادغام شد.
- Workflow: Shared Validation، run `50607291326`؛ همه jobها موفق شدند.
- Artifact گزارش خام: `daftar-service-callgraph-8f6cffc3b2387d66313c91f6581c2669a94f5cce`، artifact ID `17358082548`؛ نگهداری GitHub Actions تا 2026-12-27.
- TypeScript Compiler API بدون خطای parse اجرا شد.

| شاخص | نتیجه |
|---|---:|
| فایل‌های TS/TSX اسکن‌شده در `src` | 179 |
| ماژول‌های Service شناسایی‌شده | 25 |
| تابع callable exportشده | 118 |
| تابع دارای حداقل یک callsite شناسایی‌شده | 116 |
| تابع بدون callsite شناسایی‌شده | 2 |
| خطای parse | 0 |

## دو مورد نیازمند بررسی دستی

| تابع | محل تعریف | شواهد اسکن | تصمیم |
|---|---|---|---|
| `getEntityReminderOffset` | `services/reminders.ts:195` | هیچ callsite یا reference خارج از declaration در سورس اسکن‌شده ندارد. | Candidate بررسی؛ فعلاً حذف نشود. |
| `reorderCategories` | `services/settings.ts:94` | هیچ callsite یا reference خارج از declaration در سورس اسکن‌شده ندارد. | Candidate بررسی؛ فعلاً حذف نشود. |

این دو مورد به‌عنوان dead code طبقه‌بندی نمی‌شوند. پیش از هر حذف باید کاربردهای احتمالی خارج از `src`، مصرف‌کننده‌های runtime/dynamic و قراردادهای بیرونی بررسی شوند.

## تفسیر و محدودیت ابزار

- گزارش، تعریف تابع، تعداد/محل callsiteهای شناسایی‌شده و referenceهای غیرمستقیم را ثبت می‌کند؛ aliasهای import که TypeScript می‌تواند resolve کند به symbol اصلی نگاشت می‌شوند.
- شمارش callsite، شمارش ارجاع به شناسه در AST است و معادل تعداد اجرای runtime نیست.
- فراخوانی‌های reflection/string-based، lookup پویا، دسترسی bracket مثل `service[name]()` و فراخوانی property از طریق namespace/object ممکن است به‌عنوان callsite شناسایی نشوند.
- reference پاس‌داده‌شده به callback یا registry لزوماً به‌عنوان call ثبت نمی‌شود؛ ممکن است فقط reference باشد.
- اسکن به فایل‌های TS/TSX زیر `src` محدود است و قراردادهای خارج از این ریشه را اثبات نمی‌کند.
- بنابراین «بدون callsite شناسایی‌شده» فقط یک سرنخ برای بازبینی دستی است؛ نه مجوز حذف، تغییر API یا refactor.
- ابزار فقط inventory می‌سازد و هیچ runtime، schema، migration، dependency یا رفتار محصول را تغییر نمی‌دهد.

## گام بعد

1. دو candidate را با جست‌وجوی سراسری repository و بررسی registry/config مصرف‌کننده‌ها تعیین تکلیف کنید.
2. callsiteهای 116 تابع دیگر را با فرم‌های `FormHost`/registry، صفحه‌های مستقیم و orchestrationهای سرویس تطبیق دهید.
3. ماتریس ۳۱ جدول را با read consumer، write owner، FK، transaction scope، Trash، Backup و Reset به‌روزرسانی کنید.
4. فقط پس از ثبت شواهد و تست‌های متناظر، KAN-16 را برای خروج از In Progress ارزیابی کنید.


## گسترش طبقه‌بندی مصرف‌کننده‌ها — PR بعدی KAN-16

- نسخه اولیه ابزار callsiteها را به فایل و خط محدود می‌کرد؛ برای اتصال مستقیم‌تر به ماتریس UI، شاخه `kan16-service-consumer-classification-2026-12` طبقه مصرف‌کننده را نیز به هر callsite/reference اضافه می‌کند.
- طبقه‌ها: `page`، `form`، `component`، `hook`، `store`، `service`، `domain`، `test` و `other`.
- گزارش JSON شامل شمارش callsiteها و referenceها به تفکیک این طبقه‌ها خواهد بود؛ خروجی متنی نیز خلاصه را چاپ می‌کند. این کار همچنان تحلیل استاتیک است و جایگزین بررسی dynamic dispatch یا ثبت write ownership/transaction boundary نیست.
- نتیجه نهایی و شمارش‌های واقعی فقط پس از اجرای موفق CI روی PR ثبت می‌شوند؛ تا آن زمان این طبقه‌بندی در وضعیت candidate است.
