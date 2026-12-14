# گزارش آغاز مرحله دوم — تثبیت خط مبنا و ممیزی مسیرهای داده
تاریخ: 2026-12-13

## 1. هدف مرحله
مرحله دوم بر تکمیل ممیزی معماری داده متمرکز است. پیش از هر refactor، اتصال Outbox یا پیاده‌سازی Sync شبکه‌ای باید مالکیت جدول‌ها، مسیرهای read/write، تراکنش‌ها و رفتار بازیابی داده با شواهد سورس روشن شود.

## 2. Snapshot زنده GitHub
این Snapshot مستقیماً از GitHub REST API خوانده شد:
- مخزن: `payamsystem/DaftarKar-Private`
- Default branch: `main`
- HEAD در آغاز ممیزی: `ad376c032333b5ad33eadb92d3b067cac27399ce`
- Visibility: Public؛ مخزن Archived نیست.
- شاخه‌های عادی: فقط `main`
- Pull Request باز: صفر
- GitHub Release: صفر
- Git Tag: صفر
- GitHub Actions workflow runs: تعداد ۵۱
- آخرین Run در این Snapshot: #51 / `49111993242`، نتیجه `success`، روی SHA بالا؛ تغییرات docs-only بوده و shared-code job عمداً Skip شده است.
- Workflow موجود: فقط `.github/workflows/shared-validation.yml`.
- این Workflow برای تغییرات کد، typecheck، lint، unit/integration، audit معماری، audit دیتابیس، اعتبارسنجی config بومی و Browser E2E را روی Linux اجرا می‌کند. برای تغییرات مستنداتی فقط classifier و diff whitespace check اجرا می‌شود.
- Workflow مستقل build/release برای هیچ‌یک از شش پلتفرم فعلاً وجود ندارد.

## 3. اصلاحات مستنداتی انجام‌شده در آغاز مرحله
پس از تطبیق اسناد با وضعیت زنده:
- `ROADMAP.md` در commit `c88cd43c7a863fef93a38ea311869a5f35502588` به‌روزرسانی شد.
- `PROJECT_STATUS.md` در commit `95b247d9658ffc34d97992f88bdf377af7b9d7a7` به‌روزرسانی شد.
- SHA آخرین docs-only CI و شماره Run به مقادیر زنده اصلاح شد.
- مقدار Publisher دسکتاپ از فایل واقعی `daftar/src-tauri/tauri.conf.json` دوباره بررسی شد و برابر `Payam System` است؛ گزارش baseline قدیمی که این مورد را باز می‌دانست دیگر معتبر نیست.
- وجود `.github/workflows/shared-validation.yml` مستقیماً تأیید شد؛ گزارش baseline قدیمی که حذف بودن Workflow را می‌گفت، متعلق به Snapshot قبل از بازسازی CI است.
- فایل ریشه `LICENSE` در main وجود ندارد.
- `THIRD_PARTY_NOTICES.md` موجود است، اما خودش صریحاً ناقص بودن فهرست را اعلام می‌کند.

## 4. خط مبنای فنی موجود
طبق گزارش مرحله اول و ماتریس Read/Write:
- اسکن AST قبلی ۱۶۱ فایل TS/TSX و ۳۰ جدول Dexie را پوشش داده است.
- در اجرای ثبت‌شده، صفر متد ناشناخته و صفر خطای parse گزارش شده؛ ۳۳ دسترسی پویا/ارجاع جدول/ایندکس برای طبقه‌بندی دستی باقی مانده است.
- ماتریس `MODULE_READ_WRITE_MATRIX.md` برای هر ۳۰ جدول مالک‌های نوشتن و مصرف‌کننده‌های مهم را به‌صورت اولیه ثبت کرده، اما consumer inventory کامل UI/selector/page و callsiteهای غیرمستقیم هنوز نهایی نیست.
- `backup.ts` و `trash.ts` مسیرهای حساس چندجدولی هستند و باید از نظر atomicity، rollback، recovery و referential integrity بررسی شوند.
- `notification_state` از نظر Sync دستگاهی طبقه‌بندی شده، اما در Backup فعلی قابل‌انتقال است؛ سیاست آن هنوز حل نشده است.
- `app_settings` داده ترکیبی دستگاه/workspace دارد و مرزبندی فیلدهای آن برای Sync باید تعیین شود.
- Outbox و helper محلی وجود دارند، اما Serviceهای تجاری به آن متصل نیستند؛ Push/Pull، remote apply و conflict resolution عملیاتی وجود ندارند.

## 4.1. نتیجه بازبینی اولیه فهرست AST
لاگ کامل Database access audit از Run #27 / `49111112871` بازیابی و ۳۳ ردیف خروجی با سورس همان مبنای کد تطبیق داده شد. مقایسه commitها نشان می‌دهد از SHA کد `2158370ae7cf00fbd97a19addd112ff108c81fae` تا HEAD زمان ثبت این گزارش، تغییرات فقط مستنداتی بوده‌اند؛ بنابراین سورس مورد بازبینی تغییر نکرده است.

نکته مهم در تفسیر عدد:
- ۳۳، تعداد ردیف‌های گزارش AST است؛ نه ۳۳ ورودی مستقل و ناامن یا ۳۳ جدول ناشناخته.
- دو ردیف مربوط به یک callsite در تست `services/__tests__/audit.test.ts:260` هستند و production نیستند.
- صفر متد جدول ناشناخته گزارش شده است.
- ردیف‌های production به این گروه‌ها تقسیم می‌شوند:

| گروه | محل | تفسیر اولیه | مبنای محدود بودن |
|---|---|---|---|
| Backup export/import/wipe | `services/backup.ts` | bounded | حلقه‌ها و transaction scope بر پایه `DATA_TABLES` ثابت و نوع `DataTableName` هستند. |
| Backup merge | `services/backup.ts::prepareMerge` | bounded | کلیدهای جدول از نگاشت ثابت `UNIQUE_KEYS` می‌آیند؛ داده ورودی فقط ردیف‌هاست و نام جدول از فایل کاربر خوانده نمی‌شود. |
| Trash table resolver | `services/trash.ts::table` و `purge` | bounded با نیاز به تست runtime | نام ورودی از union محدود `TrashTable` می‌آید؛ نگاشت ارجاع‌ها از `REFERENCES` ثابت و کلیدهای کمکی در purge ثابت‌اند. |
| Store liveQuery | `store/data.ts::startDataSync` | bounded | فهرست `SYNCED` فقط از `DATA_TABLES` به‌علاوه `backup_history` ساخته می‌شود. |
| Generic reference helper | `services/base.ts::requireRef` | generic، نه انتخاب نام جدول | تابع یک Dexie `Table` دریافت می‌کند؛ callsiteهای بررسی‌شده جدول‌های مشخص مانند customers/projects را صریحاً پاس می‌دهند. |
| Finance reference helper | `services/finance.ts::validate/ref` | generic، نه انتخاب نام جدول | ورودی Table از `d.customers`، `d.projects` و `d.advertising_campaigns` انتخاب می‌شود؛ key ورودی فقط نام فیلد reference است. |
| Audit test | `services/__tests__/audit.test.ts:260` | test-only و bounded | حلقه روی `DATA_TABLES` ثابت اجرا می‌شود. |

**نتیجه موقت:** در موارد بررسی‌شده، دسترسی مبتنی بر نام جدولِ دلخواه کاربر یا منبع بیرونی مشاهده نشد؛ موارد علامت‌خورده عمدتاً bounded یا helperهای generic با ورودی Table مشخص‌اند. این نتیجه جایگزین اجرای تست یا اثبات امنیت runtime نیست. برای نهایی‌کردن این طبقه‌بندی باید callsiteهای کامل، به‌ویژه Trash و تمام ورودی‌های helperها، با تست و type-check روی SHA جاری پوشش داده شوند.

## 4.2. نقاط حساس تراکنش که برای آزمون شکست ثبت شدند
- `exportBackup`: خواندن همه `DATA_TABLES` در یک read transaction.
- `importBackup`: snapshot قبل از تغییر؛ سپس replace/merge در یک read-write transaction روی `DATA_TABLES`. بازسازی default settings در حالت replace بدون تنظیمات، و ثبت `backup_history` بعد از transaction انجام می‌شود؛ این مرزهای پس از commit باید در سناریوی خطا جداگانه بررسی شوند.
- `wipeAllData`: snapshot قبل از clear؛ پاک‌سازی جدول‌ها در transaction واحد. مسیر فراخوانی UI و بازسازی defaults در مرز بعدی باید با هم تست شود.
- `trash.purge`: پاک‌سازی و detach ارجاعات هر رکورد در transaction چندجدولی واحد.
- `trash.emptyTrash`: هر purge جداگانه و ترتیبی اجرا می‌شود؛ شکست در میانه batch می‌تواند باعث شود بخشی از موارد قبلاً پاک شده باشند. این رفتار باید به‌عنوان partial completion مستند و تست شود، نه اینکه کل batch اتمیک فرض شود.
- `trash.restore`: برای بیشتر جدول‌ها یک update تک‌جدولی است؛ تراکنش‌ها مسیر restore اختصاصی دارند.

## 4.3. پوشش تست موجود و شکاف‌های آزمون بازیابی
بررسی نام و بدنه تست‌های موجود نشان می‌دهد:
- `audit.test.ts`: merge تکراری، merge بین دو دستگاه با تعارض unique key، شکست restore و حفظ داده قبلی، replace بدون settings و اجرای idempotent `ensureDefaults` پوشش دارند.
- `growth-backup.test.ts`: round-trip backup/replace، snapshot پیش از restore و بازیابی snapshot، اعتبارسنجی فایل و پاک‌سازی ارجاع‌های نامعتبر پوشش دارند.
- `write-path-regressions.test.ts`: rollback حذف Category، تبدیل Idea، ایجاد Note، همگام‌سازی Reminder اقساط و چند race مربوط به reference/category/channel پوشش دارند.
- `audit.test.ts`: purge و emptyTrash در مسیر موفق و حفظ رکوردهای مالی/تاریخچه وابسته را بررسی می‌کند.

شکاف‌های محتمل که هنوز تست اختصاصی آن‌ها در فایل‌های مرورشده پیدا نشد:
1. شکست `ensureDefaults` بعد از commit موفق `wipeAllData`؛ snapshot قبلی باید باقی بماند و مسیر بازیابی عملی قابل اجرا باشد.
2. شکست `ensureDefaults` بعد از commit موفق `importBackup(replace)` بدون settings؛ رفتار تابع و بازیابی snapshot باید روشن باشد.
3. شکست در میانه `emptyTrash`؛ باید partial completion و فهرست موارد باقی‌مانده قابل پیش‌بینی باشد.
4. شکست ثبت `backup_history` بعد از commit موفق import؛ نباید نتیجه مبهمی برای کاربر ایجاد شود که داده restore شده ولی UI خطا نشان می‌دهد.
5. شکست هنگام ثبت snapshot یا پاک‌سازی snapshotهای قدیمی؛ عملیات destructive نباید بدون snapshot موفق شروع شود.
6. reset از مسیر واقعی UI و restart برنامه بعد از شکست bootstrap؛ تست service به‌تنهایی این مسیر را پوشش نمی‌دهد.

این موارد فعلاً «نیازمند تأیید با بررسی کامل test suite و اجرای fault-injection» هستند، نه bug قطعی. پیش از هر اصلاح، باید تست failing/reproduction نوشته شود.

## 4.4. طبقه‌بندی AppSettings و NotificationState
بازخوانی `SYNC_ENTITY_MATRIX.md`، `MODULE_DATA_OWNERSHIP.md`، `db/types.ts` و `db/db.ts` یک ناسازگاری مستنداتی را نشان می‌دهد:
- ماتریس Sync برای نسخه نخست، `currencyLabel`، `reminders` و `advertisingCategoryId` را Workspace و ترجیحات ظاهری/نمایش، اعلان سیستم، onboarding و default account/category را Device قرار داده است.
- سند مالکیت داده هنوز تفکیک `app_settings` و default account/category را پرسش باز معرفی می‌کند.
- `notification_state` در هر دو ماتریس Device Local است، اما در `DATA_TABLES` حضور دارد و در نتیجه در Backup export/import و wipe فعلی شرکت می‌کند.

### پیشنهاد اجرایی
1. `SYNC_ENTITY_MATRIX.md` به‌عنوان تصمیم محصولی نسخه نخست مرجع قرار گیرد: Workspace fields = `currencyLabel`, `reminders`, `advertisingCategoryId`; Device fields = `theme`, `digitStyle`, `dateFormat`, `density`, `fontScale`, `systemNotifications`, `onboardingDismissed`, `defaultAccountId`, `defaultIncomeCategoryId`, `defaultExpenseCategoryId`.
2. `notification_state` کاملاً Device Local بماند و در Backup قابل‌انتقال بین دستگاه‌ها صادر/وارد نشود؛ در reset همان دستگاه پاک شود.
3. پیش از Sync شبکه‌ای، `app_settings` از نظر قرارداد به دو مدل device preferences و workspace settings تفکیک شود. لازم نیست فوراً جدول Dexie جدا ایجاد شود؛ ابتدا migration و سازگاری Backup طراحی شود.
4. برای جلوگیری از تغییر ناخواسته رفتار فعلی، هیچ‌یک از این موارد در این مرحله runtime تغییر داده نشده است. ابتدا باید قرارداد Backup و migration نسخه‌ای طراحی و تست شود.

## 4.5. Inventory مصرف‌کننده‌های UI
یک سند مکمل بر پایه سورس صفحه‌ها، فرم‌ها، Store، Hookها و Domainها ایجاد شد:
`MODULE_UI_CONSUMER_INVENTORY.md`.

این سند ۳۰ جدول را به دو گروه ۲۴ جدول اصلی و ۶ جدول داخلی تفکیک می‌کند و مصرف‌کننده‌های صفحه‌ای مشاهده‌شده را ثبت می‌کند. مسیرهای مشترک مهم:
- Store: `store/data.ts`؛ بارگذاری `DATA_TABLES` و `backup_history` با Dexie liveQuery.
- Derived: `hooks/useDerived.ts`؛ موجودی، پرداخت‌ها، پیگیری‌ها، attention و ارتباط Reminderها.
- Domain: `domain/calendar.ts` و `domain/search.ts`.
- Shared UI: `components/layout/Overlays.tsx` و `components/forms/*`.

**محدودیت:** این inventory در سطح صفحه و فرم‌های مشاهده‌شده است؛ ادعای فهرست کامل همه callsiteهای ۱۶۱ فایل یا شمارش تمام queryها ندارد. برای بستن ممیزی باید خروجی AST روی SHA جاری بازاجرا و هر read/write با این فهرست تطبیق داده شود.

## 5. کارهای اجرایی مرحله دوم
### 2.1 — طبقه‌بندی دسترسی‌های پویا
برای ردیف‌های خروجی AST (با تفکیک callsiteهای تکراری و موارد test-only):
- مسیر فایل و تابع را با سورس فعلی تطبیق بده.
- مشخص کن دسترسی bounded است یا واقعاً dynamic/unbounded.
- مشخص کن production است یا test-only.
- نوع عملیات (read/write/table reference/index/transaction) را ثبت کن.
- جدول‌های ممکن و دلیل محدود بودن دامنه را مشخص کن.
- یافته رفع‌شده، باز یا نیازمند اصلاح ابزار AST را تعیین کن.

### 2.2 — تکمیل Consumer Inventory
برای هر جدول:
- مالک اصلی write و سرویس مرجع
- همه write/delete/restore/purge و مسیرهای غیرمستقیم
- Store selector/liveQuery و مصرف‌کننده‌های UI
- route/page/componentهای مصرف‌کننده
- ارتباطات بین‌جدولی و transaction boundary
- وضعیت محلی، workspace، قابل Backup و قابل Sync

### 2.3 — ممیزی بازیابی و اتمیک بودن
به‌طور جداگانه:
- Backup export/import/merge/replace/wipe و ثبت backup_history
- Trash softDelete/restore/purge/emptyTrash، با تصریح رفتار partial completion در batch
- reset و بازسازی defaults
- خطا در میانه عملیات، rollback، retry و recovery پس از restart؛ ابتدا fault-injection برای شکاف‌های بند 4.3
- سازگاری Backup format با Dexie schema و نسخه‌های قبلی

### 2.4 — تصمیم‌های داده
- سیاست Backup برای `notification_state`
- تفکیک فیلدهای device-local و workspace در `app_settings`
- مالکیت و مرزهای ماژول برای تمام ۳۰ جدول
- Essential/Optional و قرارداد dependency؛ بدون اجرای Module Registry تا تصویب قرارداد

## 6. معیار خروج مرحله دوم
- همه ۳۰ جدول به read consumer و write owner مستند و قابل ردیابی باشند.
- تمام ۳۳ مورد dynamic به bounded/unbounded و production/test طبقه‌بندی شوند؛ موارد مبهم باقی‌مانده با owner و اقدام بعدی ثبت شوند.
- مسیرهای Backup/Trash/reset دارای transaction map و سناریوهای شکست/بازیابی باشند.
- تصمیم‌های notification_state و app_settings ثبت و در صورت نیاز با تست پوشش داده شوند.
- هیچ Sync شبکه‌ای یا refactor گسترده قبل از عبور از این معیارها شروع نشود.

## 7. وضعیت Release و آزمون
- در این مرحله Release ساخته نمی‌شود؛ تغییرات آغازین فقط مستنداتی‌اند و artifact قابل نصب تولید نشده است.
- دو تغییر مستنداتی باید از docs-only CI عبور کنند؛ این گزارش به‌تنهایی نتیجه CI را ادعا نمی‌کند.
- اجرای AST/تست‌های جدید روی HEAD فعلی هنوز انجام نشده است. نتایج AST قبلی صرفاً خط مبنا هستند.
- Release بعدی فقط در نقطه عطفی انجام می‌شود که artifact پلتفرمی واقعی ساخته، از SHA ثابت مشتق، checksum شده و آزمون نصب/ارتقا را گذرانده باشد.

## 8. محدودیت‌ها
- GitHub API محتوای فایل و وضعیت مخزن را تأیید می‌کند، اما اجرای محلی npm scripts یا نصب واقعی دستگاه را جایگزین نمی‌کند.
- این گزارش ادعای اجرای مجدد ۳۳ مورد AST یا تست recovery را ندارد.
- وضعیت انتشار عمومی Privacy Policy، مالکیت/منشأ کد موروثی و مجوز نهایی پروژه همچنان نیازمند بررسی مستقل است.


## نتیجه اصلاح اتمیک Reset و اعتبارسنجی CI — 2026-12-13

### تغییرات ثبت‌شده روی main
- در `src/db/defaults.ts` تابع `ensureDefaultsInTransaction(db)` اضافه شد تا ایجاد پیش‌فرض‌ها بدون بازکردن transaction مستقل و در transaction فراخوان قابل اجرا باشد.
- در `src/services/backup.ts` عملیات `wipeAllData()` اکنون ابتدا snapshot می‌گیرد و سپس پاک‌سازی داده‌ها و بازسازی defaults را در یک transaction انجام می‌دهد؛ در صورت شکست بازسازی defaults، transaction باید پاک‌سازی را rollback کند.
- در `src/pages/settings/Settings.tsx` فراخوانی جداگانه و تکراری defaults پس از wipe حذف شد.
- در `src/services/__tests__/audit.test.ts` دو تست اضافه شد: موفقیت Reset همراه snapshot پیش از Reset، و rollback کامل در صورت شکست ساخت settings. Hook تست در `finally` با `unsubscribe` برداشته می‌شود.
- پس از شکست اولیه Run #67 به‌علت دو import بلااستفاده و پاک‌سازی نادرست Hook، این خطاها اصلاح شدند.

### شواهد اعتبارسنجی
- Commit کد نهایی این اصلاح: `6c32903be2c4f4dc4f09ac1155aaf7ae3ed9d863`.
- GitHub Actions Run #69: موفق (success)، دقیقاً روی همین SHA.
- تمام مراحل Shared code validation موفق شدند: TypeScript typecheck، ESLint، Unit and integration tests، Module architecture audit، Database access audit، Validate native platform configuration و Browser end-to-end tests.
- نتیجه: اصلاح Reset از نظر مجموعه کنترل‌های CI فعلی سبز است. این نتیجه جای آزمون دستی روی تمام پلتفرم‌ها یا آزمون بازیابی پس از restart روی دستگاه واقعی را نمی‌گیرد.
- Release یا artifact پلتفرمی ساخته نشد؛ این تغییر نیاز به توزیع نصب‌کننده ندارد.

### موارد باز
- شکاف‌های دیگر Backup/restore، `emptyTrash`، ثبت `backup_history` و snapshot cleanup در بخش 4.3 همچنان نیازمند بررسی‌اند.
- AST audit کامل همه callsiteهای ۱۶۱ فایل هنوز انجام نشده است.
- سیاست نهایی `notification_state` و تفکیک device/workspace در `app_settings` هنوز تصمیم اجرایی و migration-tested ندارد.

## 4.6 ممیزی اتمیک بودن Restore و Empty Trash — 2026-12-13

### بررسی مستندات فنی
- نسخه پروژه از dexie برابر ^4.4.6 است.
- مستندات رسمی Dexie از طریق Context7 بررسی شد (کتابخانه /websites/dexie، اعتبار منبع High).
- قاعده مرتبط: transaction تو‌در‌تو فقط وقتی با transaction والد سازگار است که mode یکسان/سازگار باشد و تمام جدول‌های transaction فرزند در والد نیز حضور داشته باشند؛ شکست transaction فرزند، transaction والد را نیز abort می‌کند.
- بنابراین برای اجرای batch اتمیک، transaction بیرونی باید اجتماع تمام storeهایی را پوشش دهد که هر purge() داخلی لمس می‌کند. در پیاده‌سازی فعلی emptyTrash این مجموعه از جدول اصلی هر مورد، تمام REFERENCES آن و جدول‌های مشترک purge ساخته می‌شود.

### یافته‌های کد
1. importBackup پیش از اصلاح:
   - جایگزینی/ادغام جدول‌ها در transaction انجام می‌شد.
   - بازسازی defaults در حالت replace با فایل فاقد app_settings بعد از commit انجام می‌شد.
   - درج رکورد backup_history نیز بعد از commit بود.
   - در نتیجه خطای بازسازی defaults یا ثبت تاریخچه می‌توانست promise را reject کند درحالی‌که داده‌های اصلی قبلاً commit شده بودند.
2. emptyTrash پیش از اصلاح:
   - هر مورد را با purge() و transaction مستقل حذف می‌کرد.
   - خطای یک مورد می‌توانست پس از حذف دائمی موارد قبلی رخ دهد؛ batch به‌صورت all-or-nothing نبود.

### اصلاحات ثبت‌شده روی main
- src/services/backup.ts: عملیات replace/merge، بازسازی defaults در صورت نیاز و درج backup_history اکنون در یک transaction مشترک قرار دارند. Snapshot پیش از Restore عمداً بیرون transaction اصلی باقی می‌ماند تا در صورت شکست Restore نیز نسخه حفاظتی موجود باشد.
- src/services/trash.ts: emptyTrash اکنون transaction بیرونی با اجتماع storeهای موردنیاز باز می‌کند؛ purgeهای داخلی از nested transaction سازگار Dexie استفاده می‌کنند تا خطای هر مورد کل batch را rollback کند.
- src/services/__tests__/audit.test.ts: دو fault-injection test اضافه شد:
  - شکست درج backup_history باید جایگزینی داده‌ها را rollback کند، درحالی‌که snapshot قبل از Restore باقی می‌ماند.
  - شکست حذف دائمی مورد دوم در emptyTrash باید حذف مورد اول و detach شدن FKها را نیز rollback کند.

### وضعیت اعتبارسنجی
- Commitهای تغییر کد: bc81b56b15835a896a65b2afb3c75123d24996e4، 0e10cc6293f621247c7cf76f2a12903d50a9ef1d و dd1a35c705514ff18fc9902228d3aa15da4f0446.
- GitHub Actions Run #75 با شناسه 49120544930 روی SHA تست نهایی dd1a35c705514ff18fc9902228d3aa15da4f0446 ایجاد شده است؛ آخرین مشاهده در زمان نگارش این بخش هنوز pending بود و jobها هنوز در دسترس نبودند.
- تا زمان مشاهده نتیجه نهایی Run #75، این اصلاحات «ثبت‌شده، در انتظار CI» هستند و نه تأییدشده.
- هیچ Release یا artifact پلتفرمی ساخته نشده است؛ تغییرات زیرساختی/داده‌ای هستند.

### موارد باز پس از این ممیزی
- مشاهده نتیجه کامل Run #75 و رفع هر خطای TypeScript/lint/test در صورت وجود.
- بررسی مرز تراکنش و failure mode در exportBackupJson، snapshot retention و ثبت/نمایش backup_history.
- بررسی سیاست Restore در برابر Backupهای قدیمی‌تر و schema migrationهای آتی؛ BACKUP_FORMAT فعلی 1 است.
- تکمیل AST audit و transaction/recovery map برای تمام write/delete/restore مسیرهای ۳۰ جدول.
## 4.7 تکمیل ممیزی Backup و نتیجه CI — 2026-12-13

### اصلاحات تکمیلی
- `exportBackupJson` دیگر قبل از ذخیره/شروع دانلود، رکورد export در `backup_history` ثبت نمی‌کند. این تابع اکنون payload، نام فایل، تعداد رکورد و اندازه byte را برمی‌گرداند؛ UI پس از آنکه `downloadFile` موفقیت آغاز ذخیره را اعلام کرد، `recordBackupExport` را فراخوانی می‌کند.
- در Browser/PWA موفقیت helper به معنی آغاز دانلود است و تضمین تکمیل نهایی فایل توسط مرورگر نیست؛ این محدودیت در UX/تاریخچه باید صادقانه در نظر گرفته شود.
- `takeSnapshot` اکنون افزودن snapshot و حذف نسخه‌های خارج از سقف سه‌تایی را در یک transaction روی `snapshots` انجام می‌دهد؛ خطای prune باید درج snapshot جدید را rollback کند.
- سه تست افزوده شد: عدم ثبت تاریخچه پیش از تأیید ذخیره، سقف سه Snapshot، و rollback درج Snapshot در صورت شکست prune.
- مستندات npm CLI از طریق Context7 بررسی شد: `npm audit --json` برای دریافت advisoryها بدون تغییر lockfile مناسب است؛ `npm audit fix` نباید پیش از بررسی fixAvailable، مسیر وابستگی و نیاز به تغییر semver اجرا شود.

### CI نهایی
- Run #75 روی SHA dd1a35c به‌دلیل import بلااستفاده `ensureDefaults` در `backup.ts` در TypeScript متوقف شد.
- پس از حذف import بلااستفاده، Run #79 روی SHA `601489bdb87de788ce1c7c177b33b95a65edf6e0` سبز شد؛ این run اصلاح Restore و Empty Trash را پوشش داد.
- Run #82 خطای type signature مربوط به فیلد `size` در خروجی `exportBackupJson` را نشان داد. امضای تابع اصلاح شد.
- Run #83 با شناسه `49121683317` روی SHA `1a12a47f8278870d367bbb2bb3a5b9ffc7e62821` کاملاً موفق شد: TypeScript، ESLint، unit/integration tests، module architecture audit، database access audit، native platform configuration و Browser E2E همگی success هستند.
- نتیجه Run #83 تأیید CI برای کد مشترک است؛ جایگزین تست نصب/اجرای دستی روی دستگاه‌ها و buildهای پلتفرمی نیست.

### وضعیت امنیت وابستگی‌ها
- در خروجی نصب وابستگی‌ها، npm تعداد ۲۱ آسیب‌پذیری گزارش کرد: ۱ critical، ۵ high، ۱۴ moderate و ۱ low. این اعداد هنوز با اجرای مستقیم `npm audit --json` و تحلیل advisoryها راستی‌آزمایی نشده‌اند؛ به‌عنوان یافته اولیه ثبت می‌شوند، نه گزارش نهایی امنیت.
- هیچ `npm audit fix` یا ارتقای dependency انجام نشده است. گام بعدی استخراج advisory، package path، direct/transitive، محدوده نسخه آسیب‌پذیر و fixAvailable است؛ سپس برنامه اصلاح کم‌ریسک تهیه می‌شود.

### موارد باز
- اجرای گزارش مستقل npm audit و تحلیل ۲۱ مورد اولیه؛ بررسی جداگانه production و development dependencies.
- بررسی backup format version 1 در برابر schema migrationهای آینده و تست backup قدیمی.
- تکمیل AST audit و transaction/recovery map تمام write/delete/restore callsiteهای ۳۰ جدول.
- تعیین سیاست `app_settings` و `notification_state` برای device/workspace و Backup/Sync؛ تا آن زمان Sync شبکه‌ای شروع نشود.
- هیچ Release یا artifact پلتفرمی ساخته نشد.
## 4.8 آماده‌سازی ممیزی مستقل وابستگی‌های npm

- Workflow مستقل `.github/workflows/dependency-audit.yml` روی main اضافه شد.
- این workflow فقط با `workflow_dispatch` و برنامه ماهانه اجرا می‌شود؛ به workflow مشترک validation یا buildهای پلتفرمی وابسته نیست.
- دو گزارش می‌گیرد: تمام dependencyها و production-only با `npm audit --omit=dev`.
- طبق مستندات npm بررسی audit از virtual tree در `package-lock.json` انجام می‌شود؛ workflow عمداً `npm ci`، install lifecycle scripts، `npm audit fix`، تغییر lockfile و artifact upload ندارد.
- خروجی JSON در log خلاصه می‌شود: severity counts، package، direct/transitive، affected range، fixAvailable و advisory title/link.
- workflow با وجود وجود advisoryها می‌تواند گزارش را کامل کند؛ در صورت خطای شبکه/JSON نامعتبر، job fail می‌شود.
- Workflow هنوز یک بار دستی اجرا نشده است؛ باید از GitHub Actions > Dependency Security Audit > Run workflow اجرا شود. پس از آن log هر دو بخش ALL DEPENDENCIES و PRODUCTION ONLY را برای برنامه اصلاح تحلیل می‌کنیم.
- تغییر workflow باعث Run #88 / `49122341603` در Shared Validation شد؛ در زمان ثبت این یادداشت pending است. این یک اعتبارسنجی Linux مشترک است و هیچ build پلتفرمی اجرا نمی‌کند.
## 4.9 نتیجه ممیزی مستقل npm و تحلیل اولیه — 2026-12-13

### اجرای ممیزی
- Dependency Security Audit، اجرای دستی شماره 1، run id `49122620321` روی SHA `4f8d50d7349e5f5ed6083aaa1703235acec1658e` با conclusion=success تمام شد.
- گزارش کامل lockfile: 21 package vulnerability entries شامل 1 critical، 5 high، 14 moderate و 1 low.
- گزارش production-only: 2 مورد high و صفر مورد در severityهای دیگر؛ این دو مورد `react-router` و `zod` هستند. بنابراین 19 مورد دیگر در dependency tree توسعه/ساخت قرار دارند و production-only گزارش نشده‌اند.

### جزئیات Production
- `react-router@7.18.4` مستقیم و production است. GHSA-2rq8-3rm6-2w8f و GHSA-qhgm-jj2j-75wj در `7.18.5` رفع شده‌اند. مسیرهای برنامه از `createBrowserRouter` در Vite SPA استفاده می‌کنند و React Router Framework SSR را پیکربندی نکرده‌اند؛ بنابراین سناریوی SSR/framework advisories ظاهراً با معماری جاری منطبق نیست، اما package audit همچنان درست آن را affected علامت می‌زند. ارتقای patch به `7.18.5+` پیشنهاد می‌شود.
- `zod@3.25.76` مستقیم و production است. GHSA-mrhx-c7xc-m3w5 نسخه‌های کمتر از `4.6.6` را affected می‌داند و patch در خط Zod 3 منتشر نشده است. تنها مصرف Zod در `src/services/backupSchema.ts` است؛ تمام آرایه‌های تعریف‌شده در این فایل دارای `.max(...)` هستند.
- Context7 بررسی کرد که Zod 4 بستهٔ سازگاری API نسخه 3 را با import مسیر `zod/v3` ارائه می‌کند و backport رفع size-cap را نیز دارد. مسیر پیشنهادی برای حفظ API فعلی: ارتقا به `zod@4.6.7+` و استفاده موقت از `zod/v3`، سپس تست تمام backup schemaها و رفتار پیام‌های فارسی.
- Advisoryهای React Router و Zod از GitHub Advisory Database نیز بررسی شدند. این ارزیابی، وجود آسیب‌پذیری در dependency را از exploitability واقعی در پیکربندی جاری جدا می‌کند؛ هیچ exploit یا compromise در پروژه مشاهده نشده است.

### موارد Dev/Build
- گزارش full، `cross-spawn` را critical (transitive، Windows command injection advisories)، `vite` و `undici` را high و مجموعه‌ای از ابزارهای ESLint/Vitest/Workbox/glob/minimatch/fast-uri/source-map-js/terser/serialize-javascript را moderate/low گزارش می‌کند.
- `vite-plugin-pwa` و `workbox-build` در مسیرهای مرتبط با گزارش `glob`/`minimatch` قرار دارند؛ `fixAvailable` برای این زنجیره پیشنهاد `vite-plugin-pwa@1.1.0` با تغییر major نشان می‌دهد و نباید بدون بررسی downgrade/compatibility اعمال شود.
- برای رفع production advisories و dev-only advisories دو مرحله جدا در نظر گرفته می‌شود؛ از ارتقای انبوه و `npm audit fix --force` پرهیز شود.

### پیگیری
- Jira Task `KAN-40` با اولویت High ساخته شد: ارتقای React Router و مهاجرت سازگار Zod، بازتولید lockfile با npm، تست schema و CI کامل.
- هیچ dependency یا lockfile در این مرحله تغییر نکرده است. این یک ممیزی و برنامه remediation است، نه رفع آسیب‌پذیری.
- هیچ Release یا artifact پلتفرمی ساخته نشد.

## بازبینی دستی AST روی HEAD فعلی — 2026-12-13

- مبنای دقیق: `main` در commit `aec21c7e8b8e8ad3c3e1c762f5c6e775e832063d`؛ Shared Validation Run #99 / `49140847736` با نتیجه `success`.
- ابزار `scripts/audit-database-access.mjs` روی ۱۶۱ فایل TS/TSX و ۳۰ جدول Dexie اجرا شد. ۰ خطای parse و ۰ متد ناشناخته در کد production مشاهده شد.
- خروجی ابزار ۳۹ ردیف dynamic/table/DB access برای بررسی دستی داشت. این عدد به معنی ۳۹ مسیر unbounded یا ورودی قابل‌کنترل کاربر نیست.

### طبقه‌بندی تمام ۳۹ ردیف

| فایل / محدوده | تعداد ردیف | طبقه‌بندی و شواهد | نتیجه |
|---|---:|---|---|
| `services/__tests__/audit.test.ts:260` | ۲ | فقط تست؛ حلقه روی `DATA_TABLES` برای assertion پس از Restore ناموفق | test-only؛ مسیر runtime نیست. |
| `services/backup.ts` | ۱۴ | `DATA_TABLES` در export/replace/wipe، `UNIQUE_KEYS` در merge، و `Table[]` صریح در transaction؛ همه از فهرست‌های ثابت و typeهای محدودشده می‌آیند. | bounded؛ ورودی نامطمئن نام جدول را انتخاب نمی‌کند. |
| `services/base.ts:64` | ۱ | `requireRef(table: Table, ...)` یک Dexie Table تایپ‌شده را از caller می‌گیرد؛ سپس `table.get(id)` را اجرا می‌کند. | generic helper؛ انتخاب جدول در callsiteهای کد انجام می‌شود، نه از رشته ورودی کاربر. |
| `services/finance.ts:54` | ۱ | helper داخلی `ref` یک `Table<T, string>` تایپ‌شده می‌گیرد و به `requireRef` واگذار می‌کند. | generic helper؛ bounded به Tableهای داده‌شده در کد. |
| `services/trash.ts` | ۱۹ | `table(name)` ورودی `TrashTable` دارد؛ `TrashTable` union بسته ۱۶ نام ثابت است. `REFERENCES` یک map ثابت با کلیدهای `TrashTable` و مقادیر `keyof DaftarDB` است. transaction storeها از همین map و مجموعه ثابت ساخته می‌شوند. | bounded در callsiteهای TypeScript فعلی؛ هیچ index مبتنی بر داده شبکه/کاربر در این مسیر مشاهده نشد. اعتبارسنجی runtime جداگانه برای نام جدول در این ممیزی اضافه نشده است. |
| `store/data.ts:41` | ۲ | `SYNCED` برابر `[...DATA_TABLES, 'backup_history']` است؛ liveQuery روی همین union ثابت اجرا می‌شود. | bounded؛ جدول آزاد/دلخواه انتخاب نمی‌شود. |
| **جمع** | **۳۹** | **۳۷ ردیف production + ۲ ردیف test-only** | **۰ مورد unbounded مبتنی بر ورودی کاربر در این ۳۹ ردیف شناسایی شد.** |

### متدهای ناشناخته و نتیجه

- ۸ متد ناشناخته ابزار همگی در `services/__tests__/audit.test.ts` هستند: چهار جفت `subscribe/unsubscribe` برای `app_settings`، `backup_history`، `customers` و `snapshots`. این‌ها Subscriptionهای تست‌اند و هیچ متد ناشناخته‌ای در Service/UI production گزارش نشد.
- Browser E2E در همین Run: ۱۸/۱۸ موفق؛ TypeScript، ESLint، Unit/Integration، Module Architecture، Database Access و Native Config نیز موفق شدند.
- نتیجه: مرحله «طبقه‌بندی دستی ردیف‌های AST» بسته شد؛ اما این نتیجه به‌تنهایی معیار پذیرش کامل KAN-16 نیست. بازبینی تمام توابع exportشده Serviceها، تطبیق callsiteهای UI و semantics روابط/حذف/بازیابی باید در ماتریس و بخش‌های بعدی همین ممیزی تکمیل شود.

### محدودیت و اقدام بعدی

- شمارش AST، import graph و typeهای compile-time به‌تنهایی اثبات امنیت runtime نیستند؛ به‌ویژه `TrashTable` در زمان اجرا به union تبدیل نمی‌شود. در حال حاضر مسیرها داخلی‌اند و ورودی خارجی مستقیمی برای انتخاب جدول پیدا نشد؛ اگر API عمومی/پیام remote در آینده این تابع را فراخوانی کند، باید runtime allowlist اضافه شود.
- هیچ کد runtime، schema، migration، dependency، Release یا artifact پلتفرمی در این بازبینی تغییر نکرد.


## بازبینی callsiteهای Service و فرم‌ها — یافته‌های باز 2026-12-13

بازبینی دستی توابع و callsiteهای اصلی `obligations.ts`، `finance.ts`، `reminders.ts`، `projects.ts` و فرم‌های `FinanceForms.tsx` و `WorkForms.tsx` دو مرز consistency را برای آزمون و تصمیم اصلاحی ثبت می‌کند. این‌ها یافته‌های race/partial-save هستند، نه آسیب‌پذیری امنیتی اثبات‌شده.

### F2-08 — ذخیره موجودیت و Reminder در دو commit جدا

- `FinanceForms.tsx`: ابتدا `createObligation/updateObligation` یا `createInstallmentPlan/updateInstallmentPlan` اجرا می‌شود؛ سپس `setEntityReminder` یا `setPlanReminder` جداگانه فراخوانی می‌شود.
- `WorkForms.tsx`: ابتدا `createProject/updateProject` یا `createTask/updateTask` اجرا می‌شود؛ سپس `setEntityReminder` جداگانه اجرا می‌شود.
- `setEntityReminder` و `setPlanReminder` transaction مشترکی با mutation موجودیت والد ندارند. در صورت شکست Reminder پس از commit موجودیت، فرم می‌تواند خطا نشان دهد در حالی که موجودیت ذخیره شده است؛ retry کاربر می‌تواند عملیات create را تکرار کند.
- `setPlanReminder` ابتدا اقساط و تراکنش‌ها را برای یافتن قسط بعدی می‌خواند و سپس Reminder را می‌نویسد؛ این read/derive/write نیز یک مرز اتمیک واحد ندارد.
- schema جدول `reminders` برای `[entityType+entityId]` ایندکس دارد، اما این ایندکس unique نیست؛ بنابراین در رقابت چند writer باید رفتار upsert بررسی شود.

**وضعیت:** باز؛ severity فعلاً Medium (یکپارچگی/تجربه ذخیره، نه دسترسی غیرمجاز). **اقدام:** انتقال تنظیم Reminder به command سطح Service/aggregate یا تعریف رفتار partial-success صریح و idempotent؛ سپس fault-injection تست برای شکست write Reminder و تست retry/double-submit.

### F2-09 — pre-read بیرون transaction در ثبت پرداخت تعهد

- `obligations.ts::recordObligationPayment` ابتدا `d.obligations.get(obligationId)` را بیرون transaction اجرا می‌کند و از همان snapshot، `direction`، `counterpartyName`، `customerId` و `projectId` را برای Transaction می‌سازد.
- سپس `finance.ts::createTransaction` transaction خودش را باز می‌کند. `TX_TABLES` شامل `obligations` است و validation درون transaction، وجود، جهت، وضعیت و مانده پرداخت را دوباره بررسی می‌کند؛ بنابراین کنترل overpayment و لغو/حذف دوباره انجام می‌شود.
- با این حال، اگر فیلدهای قابل‌تغییر تعهد بین pre-read و شروع transaction تغییر کنند، metadata تراکنش می‌تواند از snapshot قدیمی باشد، در حالی که validation تعهد جاری را می‌بیند. این یک race محدود در سازگاری اطلاعات مرتبط است.

**وضعیت:** باز؛ severity فعلاً Low/Medium. **اقدام:** ساخت Transaction از تعهدی که داخل همان transaction خوانده شده، یا outer command با scope کامل `TX_TABLES` و nested create؛ افزودن تست race/consistency برای تغییر مشتری/پروژه/طرف حساب بین دو مرحله.

### بازطبقه‌بندی یافته‌های تاریخی MA-01 تا MA-03

- **MA-01 — Fixed در سورس جاری:** `convertIdeaToProject` و `convertIdeaToTask` transaction بیرونی دارند که Idea، مقصد، references، Activity Log و Reminderهای لازم را پوشش می‌دهد؛ تست‌های rollback در `write-path-regressions.test.ts` موجودند.
- **MA-02 — Partially fixed:** `payInstallment` اکنون transaction بیرونی شامل جداول پرداخت و `reminders` دارد و `syncPlanReminder` را داخل آن اجرا می‌کند. اما `recordObligationPayment` همچنان pre-read بیرون transaction دارد؛ F2-09 ثبت شد.
- **MA-03 — Fixed در مسیرهای بررسی‌شده:** `updateInstallmentPlan` و `updateInstallmentDueDate` تغییرات قسط/طرح و `syncPlanReminder` را در transaction مشترک اجرا می‌کنند؛ تست rollback شکست Reminder موجود است.

این یافته‌ها هنوز نیازمند تست‌های جدید و اجرای CI پس از هر اصلاح runtime هستند. در این مرحله فقط مستندات به‌روزرسانی شده‌اند؛ هیچ کد اجرایی تغییر نکرده است.


## Checkpoint — PR #33 اتمیک‌سازی Reminder و پرداخت تعهد (2026-12-13)

- [x] F2-08: تنظیم Reminder برای obligation، installment plan، project و task از write دوم در فرم به aggregate command سطح Service منتقل شد.
- [x] setEntityReminder برای transaction مستقل و nested transaction والد ایمن شد؛ setPlanReminder read/derive/write را در transaction واحد انجام می‌دهد.
- [x] تست‌های rollback/fault injection و regression برای مسیرهای Reminder اضافه شدند؛ طول عنوان Reminder با محدودیت DB سازگار شد.
- [x] F2-09: recordObligationPayment metadata تعهد را داخل transaction ثبت پرداخت می‌خواند؛ pre-read بیرون transaction حذف شد.
- [x] PR #33 با Squash Merge در commit 92e1c8979a4dd1f5ceada42bfb1003aa2fd66691 ادغام شد.
- [x] Post-merge Shared Validation Run #49146630128 سبز: TypeScript، ESLint، unit/integration، module architecture، database access، native config و Browser E2E.
- [x] Jira KAN-16 با نتیجه Merge و CI به‌روزرسانی شد.
- [ ] تکمیل ممیزی ownership و read/write semantics برای تمام ۳۰ جدول و exported service commands؛ KAN-16 باز می‌ماند.
- [ ] ادامه بررسی Backup format/migrations، device-vs-workspace ownership و سایر مسیرهای recovery.
- هیچ Release، tag یا artifact پلتفرمی تولید نشد.


## Checkpoint — محافظت در برابر Backup ناقص (2026-12-13)

- [x] خطر: جدول غایب در فایل Backup به‌صورت آرایه خالی تعبیر می‌شد؛ Replace جدول‌های جاری را clear می‌کند و می‌توانست داده‌های همان جدول را حذف کند.
- [x] validator تغییر داده شد تا نبودن هر جدول جاری را خطای اعتبارسنجی کند؛ آرایه خالی صریح همچنان معتبر است.
- [x] تست regression اضافه شد که حذف جدول accounts را پیش از snapshot/restore رد می‌کند و حفظ داده را بررسی می‌کند.
- [ ] اجرای Shared Validation و تأیید تست/Browser E2E پیش از ادغام.
- این تغییر به format یا schema جدید Backup مهاجرت نمی‌دهد؛ فقط فایل ناقص را fail-closed رد می‌کند. هیچ Release یا artifact پلتفرمی در این checkpoint تولید نشده است.


## Checkpoint — PR #34 محافظت از Backup ناقص (2026-12-13)

- [x] Shared Validation پیش از ادغام سبز شد؛ TypeScript، ESLint، unit/integration، module architecture، database access، native config و Browser E2E موفق.
- [x] PR #34 با Squash Merge در commit `d5f799153f8200b96d0674d79c9333e4ef8ebfa8` ادغام شد.
- [x] فایل فاقد هر جدول جاری fail-closed رد می‌شود؛ `[]` صریح معتبر است؛ تست regression حفظ داده و عدم snapshot را بررسی می‌کند.
- [ ] نتیجه post-merge workflow و ثبت آن در این checkpoint.
- [ ] بررسی مستقل versioned migration و سازگاری Backup format قدیمی؛ این patch migration نیست.
- KAN-16 همچنان برای ممیزی کامل ۳۰ جدول باز است. هیچ Release، tag یا artifact پلتفرمی تولید نشد.


## بازتطبیق پس از اصلاحات main — 2026-12-14

این بخش بر وضعیت فعلی main اولویت دارد؛ بخش‌های پیشین این فایل‌ها، گزارش تاریخی زمان نگارش خود هستند.

- یافته F2-08 و F2-09 در PR #33 رفع شده‌اند؛ شرح قدیمی «دو commit مستقل فرم و Reminder» و «pre-read تعهد خارج transaction» دیگر وضعیت فعلی سورس نیست.
- `wipeAllData` در `services/backup.ts` ابتدا Snapshot محلی می‌گیرد و سپس پاک‌سازی همه `DATA_TABLES` و ساخت defaults را در یک transaction انجام می‌دهد. تست `rolls back the entire reset when default initialization fails` در `services/__tests__/audit.test.ts` بازگشت نام مشتری seedشده، تعداد حساب‌ها و دسته‌بندی‌ها، وجود defaultAccountId در تنظیمات app و باقی‌ماندن یک snapshot را بررسی می‌کند؛ این assertionها به‌تنهایی rollback تمام ۲۴ جدول را اثبات نمی‌کنند؛ snapshot پیشین عمداً بیرون transaction باقی می‌ماند.
- `importBackup` نیز در transaction واحد خود، Replace/Merge، بازسازی defaults در حالت Replace بدون تنظیمات و درج `backup_history` را انجام می‌دهد. Snapshot پیش از restore جداگانه است و برای undo باقی می‌ماند.
- `emptyTrash` همه purgeهای batch را زیر transaction بیرونی اجرا می‌کند؛ failure وسط batch باید کل batch را rollback کند. این رفتار با تست `rolls back every purge in emptyTrash when a later item fails` در `services/__tests__/audit.test.ts` پوشش داده شده است: شکست حذف مورد دوم باید soft-delete مورد اول و FKهای تراکنش را rollback کند.
- `Overlays.tsx` دیگر مستقیماً `notification_state` را نمی‌نویسد؛ write از `services/notificationState.ts::markNotificationsRead` انجام می‌شود و Store مسیر read است.
- Sync همچنان صرفاً زیرساخت محلی است؛ هیچ Service تجاری از `executeLocalCommand` استفاده نمی‌کند.

این تطبیق از سورس main و تست‌های موجود انجام شد؛ برای این اصلاحیه تست جدید یا تغییر runtime انجام نشده است.
