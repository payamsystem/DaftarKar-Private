# ممیزی پیوند FormHost به Serviceها

## هدف

KAN-16 نیاز دارد مسیرهای write را از صفحه یا action آغازین، از FormHost و registry فرم‌ها، تا Service واقعی قابل ردیابی کند. گزارش قبلی Service callgraph، callsiteها را فقط به‌صورت طبقه کلی `form` ثبت می‌کرد و مشخص نمی‌کرد کدام `FormType` به کدام component و Service وصل است.

## ابزار جدید

`scripts/audit-form-service-map.mjs` با TypeScript Compiler API:

- union واقعی `FormType` را از `FormRequest['type']` استخراج می‌کند.
- کلیدهای `REGISTRY` در `components/forms/FormHost.tsx` را با union نوع تطبیق می‌دهد.
- import هر component فرم را به declaration اصلی آن resolve می‌کند.
- callهای Service درون componentهای ثبت‌شده را به ماژول و نام Service نگاشت می‌کند.
- componentهای exported با امضای `Props<...>` را که در registry ثبت نشده‌اند جداگانه گزارش می‌کند.
- parse error و ناسازگاری ساختاری registry را به‌عنوان خطای CI اعلام می‌کند.

فرمان: `npm run audit:forms`

گزارش JSON در Shared Validation با نام `daftar-form-service-map-<sha>` و retention هفت‌روزه ذخیره می‌شود.

## محدوده و محدودیت

این ابزار مسیرهای مستقیم و قابل resolve استاتیک را ثبت می‌کند. این گزارش به‌تنهایی موارد زیر را اثبات نمی‌کند:

- همه readهای Zustand و مصرف‌کننده‌های غیرمستقیم store؛
- اجرای runtime از طریق callback، reflection یا lookup رشته‌ای؛
- مالکیت معنایی write یا transaction boundary؛
- کامل‌بودن ارتباط هر Service با همه ۳۱ جدول.

برای این موارد باید خروجی با Database Access Audit، Service Call Graph، FormHost و بررسی دستی page actions ترکیب شود. نبود call در گزارش به معنی dead code نیست و هیچ API بر اساس این گزارش حذف نمی‌شود.

## پذیرش

- هر عضو `FormType` باید دقیقاً یک ورودی registry داشته باشد.
- هر ورودی registry باید به component قابل resolve برسد.
- هیچ parse error یا registry mismatch مجاز نیست.
- گزارش artifact باید تعداد form typeها، registry entries، Service callها و componentهای ثبت‌نشده را نگه دارد.
- KAN-16 تا زمان تطبیق این خروجی با read/write matrix تمام ۳۱ جدول باز می‌ماند.
