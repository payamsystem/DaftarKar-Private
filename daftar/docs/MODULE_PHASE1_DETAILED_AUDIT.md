## وضعیت مرجع یافته‌های تاریخی — 2026-12-21

این سند شامل تحلیل‌های تاریخی است؛ وضعیت زیر بر هر نتیجه قدیمی متعارض مقدم است.

- MA-01 Fixed؛ MA-02 در مسیرهای پرداخت بازبینی‌شده Fixed؛ MA-03 در مسیرهای `updateInstallmentPlan` و `updateInstallmentDueDate` Fixed؛ F2-08 و F2-09 در PR #33 Fixed هستند. شرح قدیمی این موارد در بخش‌های پایین‌تر، توصیف وضعیت پیش از اصلاح است.
- `wipeAllData()` پاک‌سازی `DATA_TABLES` و بازسازی defaults را در یک transaction انجام می‌دهد؛ snapshot پیش از عملیات عمداً در transaction جدا ثبت می‌شود. یادداشت قدیمی درباره اجرای `ensureDefaults()` پس از commit مستقل reset منسوخ است.
- schema جاری Dexie v4 شامل ۳۱ جدول است؛ inventoryهای ۳۰‌تایی و شمارش‌های پیش از v4 تاریخی‌اند.
- PRهای #168 تا #183 ادغام شده‌اند؛ آخرین commit `4e9ac0cf3726d2e3776d32d82479317e91c4268f` و CI کامل PR #183 سبز است.
- KAN-16 همچنان برای تطبیق نهایی ۳۱ جدول، FormHost/registry، dynamic service references و ماتریس FK/Backup/Reset/Trash/Sync باز است. هیچ تابع candidate صرفاً بر اساس نبود callsite حذف نشود.

---

# ممیزی تفصیلی فاز اول معماری DaftarKar

این سند مسیرهای واقعی UI، Service، Domain، Store و DB را برای آماده‌سازی مرزبندی ماژول‌ها ثبت می‌کند. یافته‌های این سند تاریخی‌اند و باید با ماتریس جاری و وضعیت فعلی `main` تطبیق داده شوند؛ هرجا اصلاحی در main انجام شده، وضعیت فعلی بر گزارش تاریخی مقدم است.

## 1. جریان کلی برنامه

- Router و AppShell میزبان ثابت صفحات و Overlayهای سراسری‌اند.
- صفحات عمدتاً از Zustand Store می‌خوانند؛ Store با Dexie liveQuery داده‌ها را mirror می‌کند.
- فرم‌های Finance/CRM/Work/More از FormHost و registry فرم عبور می‌کنند و Serviceهای دامنه را فراخوانی می‌کنند.
- برخی صفحات و actionها Serviceها را مستقیم import می‌کنند؛ پس inventory باید import graph و callsite واقعی را با هم بسنجد.

## 2. مسیرهای UI و mutation

- فرم‌های `CrmForms.tsx`, `FinanceForms.tsx`, `WorkForms.tsx` و `MoreForms.tsx` مستقیماً Serviceهای دامنه را فراخوانی می‌کنند؛ در نتیجه بسیاری از صفحه‌ها Service را مستقیم import نمی‌کنند، اما مسیر write از طریق FormHost و form registry به Service می‌رسد.
- صفحه‌های Notes، Ideas و AI Tools مستقیماً بخشی از `content.ts` را import می‌کنند؛ Tasks مستقیماً `moveTask` را از Projects می‌گیرد؛ Reminders و Dashboard نیز عملیات Reminder را مستقیماً اجرا می‌کنند.
- Dashboard همچنین `updateSettings` را صدا می‌زند؛ بنابراین Dashboard صرفاً read-only نیست و تعدادی action سریع دارد.
- `AppShell` میزبان FormHost است و فرم‌های باز را به شکل stack نگه می‌دارد؛ بازکردن فرم تو در تو باید در طراحی module activation و lifecycle حفظ شود.
- یافته تاریخی: `Overlays.tsx::markRead` قبلاً مستقیماً `getDb().notification_state.bulkPut` را اجرا می‌کرد. این مسیر در commit `de90065dba32002e5a08d9e0db39e7485c29ecb8` به `services/notificationState.ts::markNotificationsRead` منتقل شد و تست واحد آن در CI کامل Run #287 موفق شد. جدول Device Local است و Outbox لازم ندارد. مسیر reset در `Settings.tsx` (`wipeAllData()` سپس `ensureDefaults(getDb())`) همچنان دو مرز commit دارد و یک مورد جداگانه برای بررسی recovery است.

**پیامد:** تحلیل وابستگی صرفاً از imports صفحات، write path واقعی را کامل نشان نمی‌دهد. برای Registry آینده، form typeها، form componentها و Service commandها باید از manifestهای ماژول‌ها جمع‌آوری شوند؛ FormHost باید فقط host مشترک باقی بماند.

## 5. مسیرهای چندجدولی و یافته‌های مهم

### MA-01 — تبدیل Idea به Project/Task اتمیک نیست
در `content.ts`، `convertIdeaToProject` ابتدا `createProject` را اجرا می‌کند و سپس جداگانه `ideas.update` را انجام می‌دهد. `convertIdeaToTask` نیز همین الگو را دارد. شکست مرحله دوم می‌تواند Project/Task ایجادشده اما Idea تبدیل‌نشده باقی بگذارد؛ retry نیز امکان ساخت مورد تکراری دارد.
**پیشنهاد:** application command واحد با transaction scope صریح روی ideas، projects/tasks و activity_log؛ یا طراحی جبران‌سازی idempotent در صورتی که مرز transaction واقعاً قابل اشتراک نباشد.

### MA-02 — پرداخت تعهد/قسط چندمرحله‌ای است
`recordObligationPayment` و `payInstallment` ابتدا اطلاعات والد را می‌خوانند و سپس `createTransaction` را فراخوانی می‌کنند. در پرداخت قسط، `syncPlanReminder` نیز بعد از ایجاد تراکنش اجرا می‌شود. در نتیجه همه مراحل در یک transaction دامنه‌ای واحد قرار ندارند.
**پیشنهاد:** command پرداخت با اعتبارسنجی مجدد والد، ثبت تراکنش و ثبت وضعیت Outbox به‌صورت اتمیک؛ reminder مشتق‌شده یا داخل همان command با scope صریح، یا با job قابل retry و invariant قابل بازسازی مدیریت شود.

### MA-03 — تغییر ساختاری طرح اقساط و Reminder دو commit منطقی دارد
`updateInstallmentPlan` طرح و اقساط را در transaction تغییر می‌دهد، سپس خارج از transaction `syncPlanReminder` را اجرا می‌کند. شکست reminder می‌تواند داده ناسازگار بسازد.
**پیشنهاد:** transaction واحد برای parent/children/reminder و تست rollback.


## اصلاحیه وضعیت AST و مسیرهای DB — 2026-12-13

بازبینی AST جاری در commit `aec21c7e8b8e8ad3c3e1c762f5c6e775e832063d` و Run #99 / `49140847736` انجام شد. ابزار ۱۶۱ فایل TS/TSX و ۳۰ جدول را پوشش داد؛ ۳۹ ردیف dynamic/table/DB access دستی طبقه‌بندی شدند که ۳۷ مورد production bounded به فهرست‌ها و typeهای ثابت و ۲ مورد test-only هستند. ۸ متد ناشناخته همگی `subscribe/unsubscribe`های تست بودند. جزئیات موردبه‌مورد در `MODULE_READ_WRITE_MATRIX.md` آمده است.

این نتیجه، یافته‌های MA-01 تا MA-03 این سند را خودبه‌خود Fixed اعلام نمی‌کند؛ آن یافته‌ها تاریخی‌اند و باید جداگانه با توابع فعلی `content.ts` و `obligations.ts` و تست‌های rollback تطبیق داده شوند. همچنین AST scan مسیرهای مستقیم را شناسایی می‌کند، اما به‌تنهایی تمام call graphهای غیرمستقیم UI→Form Registry→Service یا invariants دامنه‌ای را اثبات نمی‌کند.


## بازطبقه‌بندی MA-01 تا MA-03 و callsiteهای فعلی — 2026-12-13

- MA-01 (تبدیل Idea): در سورس فعلی Fixed؛ `convertIdeaToProject/Task` عملیات را زیر transaction بیرونی شامل مقصد و back-reference انجام می‌دهند و regression test دارند.
- MA-02 (پرداخت): Partially fixed؛ `payInstallment` و sync Reminder در transaction واحد هستند؛ `recordObligationPayment` هنوز obligation را پیش از transaction خوانده و metadata تراکنش را از آن snapshot می‌سازد. F2-09 در ماتریس ثبت شده است.
- MA-03 (تغییر طرح/Reminder): در مسیرهای `updateInstallmentPlan` و `updateInstallmentDueDate` Fixed؛ transaction شامل Reminder است و fault-injection test موجود است.
- یافته تازه F2-08: فرم‌های Finance/Work ابتدا موجودیت اصلی را ذخیره می‌کنند و سپس Reminder را در فراخوانی جداگانه می‌نویسند. شکست مرحله دوم می‌تواند partial-save بسازد. جزئیات، callsiteها و تست پیشنهادی در `MODULE_READ_WRITE_MATRIX.md` آمده است.

این وضعیت، بازبینی دستی اولیه callsiteهاست؛ KAN-16 تا اجرای تست‌های جدید و تکمیل تمام exported Service functions و تمام روابط ۳۰ جدول بسته نمی‌شود.


## اصلاحیه پس از PR #33 — وضعیت MA-01 تا MA-03 و F2-08/F2-09 (2026-12-13)

وضعیت بازِ ثبت‌شده در بخش‌های قبلی، وضعیت پیش از اصلاح PR #33 است. PR #33 با commit 92e1c8979a4dd1f5ceada42bfb1003aa2fd66691 روی main ادغام شد و Post-merge Run #49146630128 کاملاً سبز است.

- **F2-08 Fixed:** Reminder در عملیات aggregate سطح Service ذخیره می‌شود؛ فرم‌های Finance/Work دیگر entity را در یک commit و Reminder را در commit جداگانه نمی‌نویسند. Transactionهای Reminder و تست‌های rollback/regression اضافه شدند.
- **F2-09 Fixed:** metadata تعهد در recordObligationPayment داخل transaction ثبت پرداخت خوانده می‌شود؛ pre-read قدیمی خارج transaction حذف شد.
- **MA-01 Fixed، MA-02 در مسیرهای پرداخت بازبینی‌شده Fixed، MA-03 در مسیرهای طرح اقساط بازبینی‌شده Fixed.**
- KAN-16 همچنان باز است؛ این اصلاحات جایگزین ممیزی کامل ownership، تمام service commandها، روابط ۳۰ جدول و قراردادهای device/workspace نیستند.
- هیچ Release یا artifact پلتفرمی تولید نشد.


## اصلاحیه F2-10 — PR #34 ادغام شد (2026-12-13)

- **F2-10 Fixed در main:** PR #34 در commit `d5f799153f8200b96d0674d79c9333e4ef8ebfa8` با Squash Merge ادغام شد.
- فایل Backup فاقد هر جدول جاری پیش از snapshot و write رد می‌شود؛ آرایه خالی صریح معتبر می‌ماند. تست regression حذف `accounts`، رد import، حفظ داده و عدم ایجاد snapshot را بررسی می‌کند.
- Shared Validation پیش از merge موفق بود؛ post-merge workflow هنوز باید جداگانه تأیید شود.
- این اصلاح سازگاری/مهاجرت خودکار فرمت‌های قدیمی را حل نمی‌کند. KAN-16 باز می‌ماند تا تمام ownership، service commands و invariants سی جدول بررسی شوند.


## بازتطبیق تکمیلی ممیزی KAN-16 — 2026-12-14

- بازخوانی مستقیم `db.ts` و `store/data.ts` شمارش را تأیید کرد: ۳۰ جدول در Dexie؛ ۲۴ جدول در `DATA_TABLES`؛ دو جدول محلی `backup_history` و `snapshots`؛ چهار جدول داخلی Sync. `backup_history` عضو mirror فروشگاهی است، اما `snapshots` و چهار جدول Sync نیستند.
- جست‌وجوی سراسری `executeLocalCommand` در سورس main فقط تعریف helper و تست‌های آن را نشان می‌دهد؛ هیچ Service تجاری آن را فراخوانی نمی‌کند. Outbox dispatcher، transport، pull/apply و جریان اجرایی حل تعارض نیز در مسیرهای محصولی بررسی‌شده مشاهده نشد. Sync بین دستگاه‌ها همچنان قابلیت عملیاتی نیست.
- بازبینی مجدد `wipeAllData` نشان داد پاک‌سازی ۲۴ جدول و بازسازی defaults از طریق `ensureDefaultsInTransaction` در **یک transaction واحد** انجام می‌شود. snapshot قبل از آن عمداً در transaction جداگانه ثبت می‌شود تا امکان بازیابی باقی بماند.
- تست‌های موجود در `services/__tests__/audit.test.ts` هم موفقیت reset، حفظ snapshot پیش از reset و بازگشت مقدار نام مشتری seedشده، تعداد حساب‌ها و دسته‌بندی‌ها، وجود defaultAccountId در تنظیمات app و باقی‌ماندن یک snapshot را در صورت شکست ایجاد defaults بررسی می‌کند؛ این assertionها به‌تنهایی rollback تمام ۲۴ جدول را اثبات نمی‌کنند. بنابراین یادداشت‌های قدیمی درباره اجرای `ensureDefaults(getDb())` پس از `wipeAllData()` و دو commit برای reset، با سورس فعلی منطبق نیستند و باید به‌عنوان یافته تاریخی/منسوخ خوانده شوند.
- این مرحله فقط بازبینی سورس و تست‌های موجود بود؛ تست جدید یا تغییر runtime انجام نشد. هنوز تمام ۳۰ جدول و همه call graphهای فرم/صفحه به‌صورت نهایی تأیید نشده‌اند.

## اجرای جاری KAN-16 — بازتطبیق runtime، Backup و چرخه حذف — 2026-12-20

این بخش وضعیت جاری سورس را جایگزین شمارش‌های تاریخی بالا می‌کند؛ گزارش‌های ۳۰ جدولی مربوط به قبل از Dexie v4 هستند.

### مدل واقعی جدول‌ها
- schema فعلی Dexie نسخه ۴ و شامل **۳۱ جدول** است.
- **۲۴ جدول DATA_TABLES** برای Store و Reset محلی تعریف شده‌اند.
- **۲۳ جدول BACKUP_TABLES** در فایل قابل‌انتقال Backup صادر و بازیابی می‌شوند.
- notification_state در Store/Reset محلی باقی می‌ماند، اما در Backup قابل‌انتقال نیست.
- backup_history و snapshots محلی‌اند؛ چهار جدول sync_* و snapshot_staging زیرساخت Sync هستند و در Backup تجاری وارد نمی‌شوند.
- snapshot_staging در Dexie v4 برای دریافت صفحه‌ای Snapshot Notes استفاده می‌شود و عضو Store یا Reset عمومی نیست.

### یافته‌های runtime که در PR #168 اصلاح شدند
- **D-015 / Device Local:** export، شمارش، validation، merge و replace بر پایه BACKUP_TABLES انجام می‌شود. در نتیجه Restore نه وضعیت اعلان دستگاه مبدأ را منتقل می‌کند و نه وضعیت دستگاه مقصد را پاک می‌کند.
- **سازگاری فایل‌های قدیمی:** فایل schemaVersion=1 که notification_state دارد پذیرفته می‌شود؛ فیلد قدیمی نادیده گرفته می‌شود. فایل‌های بدون schemaVersion نیز با هشدار سازگاری پذیرفته می‌شوند. نسخه payload جدید ۲ است و نسخه Dexie همچنان مستقل است.
- **Reset:** همچنان از DATA_TABLES استفاده می‌کند؛ بنابراین notification_state در Reset پاک می‌شود و رفتار پاک‌سازی داده‌های محلی تغییر نکرده است.
- **Trash:** soft-delete تکراری رد می‌شود؛ restore برای رکوردهای معمولی check-and-update را در transaction انجام می‌دهد؛ restore تراکنش مالی فقط برای رکورد حذف‌شده مجاز است. تست regression برای restore تکراری تراکنش اضافه شده است.
- **AST audit:** اسکریپت audit-database-access.mjs اکنون وجود و یکتایی آرایه‌های DATA_TABLES/BACKUP_TABLES، زیرمجموعه‌بودن Backup، ارجاع به جدول‌های واقعی و خارج‌بودن notification_state و snapshot_staging از Backup را بررسی می‌کند.

### مسیرهای مستقیم UI و Sync
- AccountSync.tsx تنها مصرف‌کننده UI شناسایی‌شده برای دسترسی مستقیم به getDb() در وضعیت فعلی است؛ خواندن sync_state و sync_conflicts را انجام می‌دهد. mutationهای Notes از command/serviceهای Sync عبور می‌کنند.
- Sync موجود در سورس Notes-only است؛ sync_tombstones هنوز مسیر write فعال عمومی ندارد و Sync شبکه‌ای تا فراهم‌شدن API آزمایشی خاموش می‌ماند.

### شواهد CI در اجرای جاری
- TypeScript typecheck: موفق.
- ESLint: موفق.
- Unit/Integration tests with coverage: موفق؛ شامل تست‌های Backup legacy، حفظ state مقصد در Merge/Replace، Reset، Trash و restore تکراری تراکنش.
- Module architecture audit: موفق.
- Database access audit: موفق؛ قرارداد مجموعه جدول‌ها بدون خطا عبور کرده است.
- Browser E2E/CSP و build هنوز در همین اجرای CI در حال انجام‌اند؛ تا تکمیل آن‌ها KAN-16 بسته نمی‌شود.

### موارد باز برای بستن KAN-16
- تکمیل مرور تمام exported Service functions و تمام form registry/callsiteها، نه صرفاً مسیرهای direct DB.
- تکمیل ماتریس روابط FK و اثبات هر purge/restore چندجدولی با تست failure/rollback مناسب.
- بازبینی race/partial-save در عملیات چندمرحله‌ای قدیمی، به‌ویژه MA-01 تا MA-03 و F2-08.
- تطبیق نهایی تمام ۳۱ جدول با UI consumer، writer، transaction scope، Backup، Reset و Sync؛ سپس ثبت نتیجه نهایی در ماتریس اصلی.


## تکمیل شواهد Service callgraph و چرخه Trash — 2026-12-20

- PR #172 روی main ادغام شد و CI مربوط به SHA نهایی سبز بود: Shared Validation، Dependency Security Audit و تولید npm/Rust SBOM.
- گزارش Service callgraph: ۱۷۹ فایل TS/TSX، ۲۵ ماژول Service، ۱۱۸ callable export، ۱۱۶ دارای callsite شناسایی‌شده، دو مورد بدون callsite و صفر parse error. این ابزار فقط شواهد ایستای AST می‌دهد؛ reflection، lookup رشته‌ای، property call و مصرف‌کننده بیرون از `src` می‌توانند خارج از دید آن باشند.
- دو مورد `getEntityReminderOffset` و `reorderCategories` فقط candidate بررسی‌اند؛ هیچ حذف یا تغییر API انجام نشده است. گزارش کامل: `SERVICE_CALLGRAPH_AUDIT_2026-12-20.md`.
- چرخه Trash در سورس ۱۶ نوع را پشتیبانی می‌کند. تست table-driven جدید در شاخه `kan16-trash-lifecycle-matrix-2026-12` برای هر نوع یک رکورد demo را از soft-delete/restore/purge عبور می‌دهد؛ نتیجه CI هنوز باید تأیید شود.
- PRهای #168 تا #172 ادغام شده‌اند؛ هیچ‌کدام Sync شبکه‌ای را فعال نکرده‌اند، migration تولیدی یا Release عمومی نساخته‌اند و مسیر دانلود عمومی GitHub Releases دست‌نخورده مانده است.
- موارد باز KAN-16: تطبیق ۱۱۶ callsite با form registry و page actions، بررسی دستی دو candidate، ماتریس FK و failure/rollback برای تمام روابط purge، و بازبینی نهایی race/partial-save و همه ۳۱ جدول. تیکت همچنان In Progress است.


## تکمیل شواهد race و مرز app_settings — 2026-12-21

- PR #188 با commit `5757888a7bda7061959d92c0ec7c185bf530f2a8` ادغام شد. Shared Validation run `50687598153` در تمام مراحل، از TypeScript/ESLint و تست‌های Unit/Integration و auditهای AST تا Browser E2E، build وب، CSP و inventory خروجی موفق بود.
- raceهای حذف category در برابر ایجاد Transaction، Project، Customer و Task پوشش داده شدند؛ raceهای حذف channel در برابر update مشتری و create/update سرنخ نیز آزموده شدند. این تست‌ها invariant عدم ایجاد FK آویزان را تثبیت می‌کنند؛ تغییر runtime یا schema انجام نشده است.
- `app_settings` هنوز یک رکورد فیزیکی است. D-016 مالکیت منطقی workspace/device را برای فیلدهای Sync تعریف می‌کند، اما این تفکیک به فیلتر field-level در Backup تبدیل نشده است.
- Backup قابل‌حمل کل رکورد را export می‌کند؛ Replace کل رکورد را جایگزین می‌کند؛ Merge از جایگزینی `app_settings` صرف‌نظر می‌کند؛ Reset محلی defaults را بازسازی می‌کند. بنابراین فیلدهای device-local ممکن است در export قابل‌حمل حضور داشته باشند؛ این تفاوت باید در تصمیم سازگاری Backup صریح بماند.
- هیچ API staging یا پذیرش شبکه‌ای Sync در این مرحله استفاده نشد؛ دو Service candidate بدون callsite نیز حذف نمی‌شوند.
