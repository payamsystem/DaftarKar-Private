# گزارش اجرای مرحله اول و خط مبنای فنی — 2026-12-13

## خلاصه تصمیم
مرحله اول با موفقیت انجام شد: CI مشترک بازسازی شد، تشخیص تغییرات مستنداتی قابل آزمون شد، هویت ناشر دسکتاپ اصلاح شد و مستندات وضعیت پلتفرم‌ها با وضعیت واقعی GitHub تطبیق یافتند.

**Release ساخته نشد.** در این مرحله خروجی نصب‌شدنی پلتفرمی تولید نشد و نیازی به انتشار نسخه نبود.

## 1. وضعیت مخزن در پایان مرحله
- مخزن: `payamsystem/DaftarKar-Private`
- شاخه: `main`
- HEAD فعلی پس از ثبت گزارش و به‌روزرسانی اسناد: `2c81cef87b0f37cf5f8870320d1bdd0259fd2abe`؛ کد برنامه در Run #27 روی SHA `2158370ae7cf00fbd97a19addd112ff108c81fae` اعتبارسنجی شده است.
- شاخه عادی: فقط `main`
- Pull Request باز: صفر
- Git Tag: صفر
- GitHub Release: صفر
- Workflow فعال: فقط `.github/workflows/shared-validation.yml`
- Workflowهای ساخت و انتشار مستقل پلتفرم‌ها: هنوز وجود ندارند.
- فایل ریشه `LICENSE`: وجود ندارد.
- `THIRD_PARTY_NOTICES.md`: ناقص و مانع انتشار عمومی تا تکمیل ممیزی.

## 2. تغییرات انجام‌شده
1. Workflow مشترک Linux با triggerهای push به main، pull_request و workflow_dispatch اضافه شد.
2. Workflow فقط این بررسی‌های مشترک را اجرا می‌کند:
   - npm ci با package-lock
   - TypeScript typecheck
   - ESLint
   - unit/integration tests
   - module architecture audit
   - database access audit
   - JSON validation تنظیمات Tauri و کنترل publisher
   - Browser E2E
3. برای تغییرات Markdown و `docs/`، `daftar/docs/` و `site/`، مسیر docs-only ایجاد شد؛ این مسیر فقط diff whitespace را بررسی می‌کند و shared code validation را Skip می‌کند.
4. classifier دارای تست‌های regression برای Markdown، پوشه‌های مستندات، سایت دانلود، تغییرات کد/Workflow، diff خالی و اجرای واقعی CLI است.
5. ایراد جداکردن newline در ورودی classifier کشف و اصلاح شد؛ تست CLI مانع بازگشت این ایراد می‌شود.
6. مقدار `bundle.publisher` در `daftar/src-tauri/tauri.conf.json` از `Daftar` به `Payam System` تغییر کرد.
7. README فارسی/انگلیسی، راهنماهای Web/Windows/Linux/Android/macOS/iOS، سیاست Release و صفحه دانلود با وضعیت واقعی فعلی هماهنگ شدند.
8. مستندات Roadmap و Project Status به وضعیت زنده GitHub به‌روزرسانی شدند.

## 3. شواهد CI
| Run | SHA | نتیجه | دامنه |
|---|---|---|---|
| `49109310621` | `fb9a514d` | success | اولین shared validation؛ ۱۸/۱۸ Browser E2E |
| `49109543090` | `dfa56b81` | success | اعتبارسنجی تغییر Publisher؛ ۱۸/۱۸ Browser E2E |
| `49109829485` | `36537697` | success | classifier regression tests و shared validation؛ ۴ تست classifier در آن نسخه |
| `49110537708` | `afe74acf` | success | اجرای قدیمی مستنداتی که به‌دلیل bug newline به‌اشتباه full validation شد؛ برای اثبات docs-only محسوب نمی‌شود |
| `49110914715` | `073ccfa8` | success | docs-only؛ ۶/۶ تست classifier موفق و shared validation عمداً Skip شد |
| `49111046442` | `5ddfa246` | success | docs-only؛ shared validation Skip شد |
| `49111112871` | `2158370a` | success | shared validation + native config validation + ۱۸/۱۸ Browser E2E |
| `49111284515` | `8364feb3` | success | docs-only؛ shared validation Skip شد |
| `49111712718` | `2c81cef8` | success | docs-only؛ shared validation Skip شد |

### جزئیات اجرای نهایی full validation
- `npm ci`: موفق
- TypeScript: موفق
- ESLint: موفق
- Unit/integration: موفق
- Module architecture audit: موفق
- Database access audit: موفق
- Tauri JSON files: هر سه معتبر
- Publisher: برابر `Payam System`
- Browser E2E: ۱۸ تست از ۱۸ موفق
- مدت Browser E2E: حدود ۲٫۴ دقیقه

توجه: این‌ها اعتبارسنجی مشترک Linux و مرورگرند؛ هیچ build یا نصب واقعی Windows/Android/Linux/macOS/iOS در این مرحله اجرا نشده است.

## 4. خط مبنای ممیزی معماری ماژول‌ها
خروجی `audit-module-architecture.mjs`:
- ۱۶۱ فایل TypeScript/TSX
- ۱۴۷ فایل production و ۱۴ فایل test
- ۱٬۲۴۳ یال داخلی
- ۱٬۰۴۰ یال در runtime graph
- ۰ strongly connected component در runtime graph
- انواع یال‌ها: ۱٬۱۰۳ runtime، ۹۹ type-only و ۴۱ dynamic import

نبود cycle مثبت است، اما به‌معنی رعایت کامل مرزهای لایه‌ای نیست. نمونه‌های وابستگی متقاطع گزارش‌شده:
- pages → db: ۲۲
- components → db: ۱۱
- domain → db: ۱۳
- services → db: ۱۵
- db → services: ۸
- app → db: ۵
- pages → store: ۷۱
- pages → services: ۳۲

این اعداد شمارش import edge هستند، نه الزاماً bug؛ باید callsiteها و دلیل وابستگی‌ها دستی بررسی شوند. هدف مرحله بعد تعیین قرارداد read model و جلوگیری از دسترسی مستقیم UI/Domain به دیتابیس است.

## 5. خط مبنای ممیزی Dexie و مسیرهای داده
خروجی `audit-database-access.mjs`:
- ۱۶۱ فایل TS/TSX اسکن‌شده
- ۳۰ جدول Dexie
- ۰ متد جدول ناشناخته
- ۳۳ دسترسی پویا/ارجاع جدول/ایندکس نیازمند بازبینی دستی

### جدول‌های دارای حجم write یا transaction قابل توجه
| جدول | Reads | Query builders | Writes | Lifecycle hooks | Transaction scopes |
|---|---:|---:|---:|---:|---:|
| accounts | 36 | 5 | 7 | 0 | 5 |
| activity_log | 8 | 7 | 1 | 2 | 15 |
| app_settings | 16 | 0 | 7 | 1 | 4 |
| categories | 30 | 8 | 7 | 0 | 16 |
| customers | 26 | 8 | 8 | 0 | 15 |
| follow_ups | 22 | 20 | 9 | 0 | 2 |
| installments | 28 | 44 | 5 | 0 | 5 |
| notification_state | 4 | 1 | 1 | 0 | 0 |
| projects | 20 | 4 | 6 | 0 | 12 |
| reminders | 20 | 16 | 14 | 3 | 9 |
| transactions | 38 | 18 | 5 | 0 | 7 |
| sync_outbox | 7 | 2 | 2 | 0 | 0 |
| sync_state | 2 | 0 | 1 | 0 | 0 |
| sync_tombstones | 1 | 0 | 2 | 0 | 0 |
| sync_conflicts | 1 | 0 | 0 | 0 | 0 |

شمارش‌ها ابزارمحور و ایستا هستند؛ transaction scope count معادل تضمین صحت تمام عملیات نیست.

### ۳۳ مورد نیازمند بررسی دستی
بیشتر موارد در سه مرز حساس متمرکزند:
1. `services/backup.ts`: export، import، merge و wipe؛ چندین dynamic table reference و write.
2. `services/trash.ts`: dynamic table reference، softDelete، restore، purge و dynamic index؛ ریسک حذف/بازیابی چندجدولی.
3. `store/data.ts::startDataSync`: خواندن و ارجاع پویای جدول‌ها برای liveQuery/store mirror.

موارد تکمیلی:
- `services/base.ts::requireRef`
- `services/finance.ts::ref`
- یک مورد در تست audit که باید از شمارش production جدا بماند.

این موارد فعلاً unknown table methods نیستند؛ audit آن‌ها را برای بازبینی دستی علامت زده است. پیش از تغییر رفتار backup/trash/store باید allowlistها، transaction boundary و recovery تست شوند.

## 6. یافته‌های مهم معماری داده
1. Outbox در سطح helper محلی وجود دارد، اما Serviceهای تجاری به آن متصل نیستند؛ transport و pull/conflict عملیاتی وجود ندارد.
2. `sync_conflicts` مسیر write محصولی ندارد و conflict resolution اجرایی نیست.
3. `sync_tombstones` در schema موجود است، اما مسیر حذف تجاری به آن متصل نیست.
4. `notification_state` از نظر Sync محلی طبقه‌بندی شده، اما عضو `DATA_TABLES` و قابل‌انتقال در Backup فعلی است؛ تصمیم Backup portability باز است.
5. `backup_history` و `snapshots` محلی‌اند و خارج از `DATA_TABLES` قرار دارند.
6. `app_settings` داده ترکیبی دستگاه/workspace دارد و باید قبل از Sync تفکیک معنایی شود.
7. روابط polymorphic در `reminders` و `activity_log` با FK عادی Dexie محافظت نمی‌شوند و به قرارداد type-safe نیاز دارند.
8. ۰ cycle در runtime graph به معنی استقلال ماژول‌ها نیست؛ وابستگی‌های مستقیم به db هنوز در pages/components/domain دیده می‌شود.

## 7. تصمیم Release
در این مرحله Release جدید ساخته نشد، چون:
- تغییرات این مرحله CI/مستندات/metadata بودند.
- Workflow ساخت پلتفرمی وجود ندارد.
- هیچ artifact قابل نصب تولید و روی دستگاه هدف آزمون نشده است.

Release بعدی فقط زمانی انجام می‌شود که Workflow همان پلتفرم، artifact اصلی، source SHA، checksum، آزمون نصب/ارتقا و وضعیت signing لازم را تأیید کرده باشد. اجرای همه پلتفرم‌ها فقط با درخواست صریح «همه پلتفرم‌ها» انجام می‌شود.

## 8. گام بعدی — مرحله دوم
پیشنهاد اجرایی بعدی، قبل از هر اتصال Outbox یا Sync شبکه‌ای:
1. مرور دستی ۳۳ مورد dynamic access و طبقه‌بندی هر مورد به bounded/unbounded، production/test و local/workspace.
2. تکمیل consumer inventory برای ۳۰ جدول: صفحه/کامپوننت، selector/store، service/domain و مسیرهای write.
3. تطبیق مالکیت منطقی ماژول‌ها با تمام write/delete/restore/backup.
4. تعیین تکلیف `notification_state` و تفکیک `app_settings` به device/workspace fields.
5. تکمیل تست‌های crash/rollback برای import/merge/wipe/trash و بازیابی داده.
6. پس از تأیید قرارداد، اجرای Notes pilot برای command/outbox؛ نه اتصال هم‌زمان همه Serviceها.
7. در مسیر موازی انتشار: تکمیل LICENSE/منشأ کد/THIRD_PARTY_NOTICES/SBOM قبل از Release عمومی.

## محدودیت‌های این گزارش
- build و نصب واقعی روی دستگاه مالک انجام نشده است.
- امضای production Android، Developer ID/notarization macOS و iOS provisioning/IPA اثبات نشده‌اند.
- وضعیت استقرار cPanel فعلی با SHA جدید تطبیق داده نشده است.
- این گزارش audit ایستا و CI است؛ جایگزین تست نصب و استفاده واقعی نیست.
