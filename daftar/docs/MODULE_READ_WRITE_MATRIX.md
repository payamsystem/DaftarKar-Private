## Full-App Sync implementation reconciliation — 2026-12-26

The earlier AST ownership inventory remains a historical module-write audit. For current Sync scope, use the canonical 21-entity registry in `FULL_APP_SYNC_ARCHITECTURE_2026-12-26.md` and this implementation state:

- All 21 business entities have registry entries and canonical wire DTO mapping.
- Domain mutations are connected to the Workspace Outbox across CRM, projects/tasks, finance, ideas/AI tools, growth, marketing, categories and reminders.
- Workspace scope is explicit; `workspaceId: null` remains local-only. Legacy records are not silently assigned.
- Snapshot restore stages and verifies all pages before one local transaction; absent remote rows never trigger local deletion.
- Local tombstones are staged with soft-delete/Outbox changes and reconciled through Push, Pull, Snapshot and conflict resolution.
- Server migration 011 adds per-device acknowledgement watermarks. It is source-only and not applied. No retention/compaction/purge behavior is permitted.
- Physical two-device and cross-platform acceptance is outstanding and has not been claimed. No tests or CI were run by owner instruction.

---

## تعیین تکلیف دو Service candidate — 2026-12-21

- جست‌وجوی repository-wide برای `getEntityReminderOffset` و `reorderCategories` فقط declaration و ارجاع‌های audit/status را یافت؛ هیچ code consumer، string lookup یا callsite دیگری در مخزن پیدا نشد.
- `getEntityReminderOffset` رفتار خواندن offset یادآور فعال را دارد؛ `reorderCategories` تغییر ترتیب دسته‌ها را در transaction محدود به `categories` انجام می‌دهد.
- هر دو export بدون تغییر حفظ شدند؛ این نتیجه نبود مصرف‌کننده خارجی، reflection یا runtime injection را اثبات نمی‌کند و حذف API را توجیه نمی‌کند.
- گزارش کامل: [KAN16_SERVICE_CANDIDATE_DISPOSITION_2026-12-21.md](KAN16_SERVICE_CANDIDATE_DISPOSITION_2026-12-21.md).

---

## تطبیق تکمیلی شش جدول بدون Zustand read — 2026-12-21 (پس از PR #186)

این بخش بر جمع‌بندی‌های قدیمی‌تر مقدم است و نتیجه Artifact واقعی PR #186 را با direct Dexie access و مسیرهای زیرساختی تطبیق می‌دهد.

- PR #186 ادغام شد؛ commit نهایی bfefb92962c04dfe282da137bdc958938a1e5e89. سه Workflow شامل Shared Validation، Dependency Security Audit و Software Bill of Materials موفق شدند.
- Artifact: ۱۸۴ فایل TS/TSX، ۳۱ جدول، ۳۲۰ read callsite استاتیک، ۲۵ جدول دارای read، ۶ جدول بدون read استاتیک، ۲ dynamic access، یک whole-store subscription و صفر parse error.
- دو dynamic access در store/data.ts مربوط به useAlive(table) و useById(table) هستند؛ هر دو generic و محدود به DataTableName هستند.
- نبود Zustand read به معنی نبود direct Dexie read نیست؛ به‌ویژه sync_state و sync_conflicts از صفحه تنظیمات Sync مستقیماً خوانده می‌شوند.

  جدول | Read / Write واقعی | Transaction و مرز داده | Backup / Reset / Trash |
|---|---|---|---|
| snapshots | backup.ts::takeSnapshot/listSnapshots/restoreSnapshot؛ درج و prune تا سقف ۳ snapshot در transaction روی همین جدول | محتوای snapshot از exportBackup ساخته می‌شود؛ بازیابی از مسیر اعتبارسنجی Backup و importBackup عبور می‌کند. | خود جدول در BACKUP_TABLES و DATA_TABLES نیست؛ wipeAllData آن را پاک نمی‌کند؛ Trash ندارد. |
| sync_state | notes-client.ts: enable/disable، خواندن state، cursor و آخرین Sync؛ snapshot-client.ts: بررسی opt-in و به‌روزرسانی cursor؛ AccountSync UI read مستقیم | state مربوط به device/workspace و Notes Sync است؛ writeها در مسیرهای مشخص‌شده انجام می‌شوند؛ فعال‌بودن schema به معنی فعال‌بودن Sync شبکه‌ای نیست. | خارج از Backup/Reset/Trash و Store عمومی. |
| sync_outbox | commands.ts::executeLocalCommand؛ notes-client.ts: bootstrap، push/retry، conflict resolution؛ snapshot-client.ts: خواندن pending/blocked و ثبت/به‌روزرسانی collision operation | commandهای opted-in با جدول‌های اعلام‌شده در transaction مشترک ثبت می‌شوند؛ جایگزینی Snapshot نیز outbox را در transaction مشترک با Notes و conflict/state بررسی و تغییر می‌دهد. | خارج از Backup/Reset/Trash و Store عمومی. |
| sync_conflicts | notes-client.ts و snapshot-client.ts ایجاد/به‌روزرسانی/حل؛ AccountSync.tsx read مستقیم فهرست تعارض‌ها | resolution و collision quarantine در transactionهای مشترک با Notes/Outbox/State انجام می‌شود. | خارج از Backup/Reset/Trash و Store عمومی. |
| sync_tombstones | هیچ read/write عملیاتی در callsiteهای بررسی‌شده پیدا نشد؛ فقط schema/type و عضویت در transaction scope Snapshot | قرار گرفتن در scope تراکنش Snapshot به‌تنهایی عملیات روی جدول را اثبات نمی‌کند؛ مسیر عمومی تولید tombstone برای hard-deleteها موجود نیست. | رزروشده؛ خارج از Backup/Reset/Trash و Store عمومی. |
| snapshot_staging | snapshot-client.ts: پاک‌سازی رکوردهای stale، bulkPut صفحات، count/sortBy، حذف session پس از apply و cleanup در finally | staging پیش از دست‌زدن به Notes انجام می‌شود؛ جایگزینی Notes، state، outbox، conflicts، tombstones و پاک‌سازی staging در transaction نهایی واحد انجام می‌شود. | موقت و device-local؛ خارج از Backup/Reset/Trash و Store عمومی. |

**نتیجهٔ این دور:** پنج جدول از شش جدول دارای مصرف مستقیم یا نقش زیرساختی مستند هستند؛ sync_tombstones فعلاً schema-reserved و بدون مسیر mutation عملیاتی است. هیچ جدول حذف یا migration نمی‌شود. بررسی پذیرش واقعی Sync، امنیت session/token، پاک‌سازی staging پس از crash و تصمیم نهایی درباره tombstoneها همچنان در مرزهای KAN-16/Sync باقی می‌ماند؛ بدون API آزمایشی، هیچ تست شبکه‌ای یا فعال‌سازی انجام نمی‌شود.

---

## وضعیت مرجع KAN-16 — 2026-12-21 (پس از PR #183)

این checkpoint بر بخش‌های تاریخی پایین‌تر مقدم است.

- PR #183 در commit `4e9ac0cf3726d2e3776d32d82479317e91c4268f` ادغام شد؛ Shared Validation run `50676495428` کامل سبز است. Failure injection تست CRM اکنون در deleting والد و پس از FK detach و orphan cleanup انجام می‌شود.
- ۱۸ outside write triage شده‌اند؛ ۱۰ مورد غیر Sync نقص چندجدولی نشان ندادند؛ ۸ مورد Notes Sync/Snapshot staging تا وجود API آزمایشی دست‌نخورده می‌مانند.
- MA-01، MA-02 در مسیرهای پرداخت بازبینی‌شده، MA-03، F2-08 و F2-09 Fixed هستند.
- `setPlanReminder` در `services/reminders.ts` اکنون read/derive/write قسط بعدی و تغییر Reminder را در transaction شامل `installments`، `transactions` و `reminders` اجرا می‌کند؛ هر متن تاریخی که آن را بیرون transaction توصیف می‌کند، پیش از PR #33 است. `setEntityReminder` نیز transaction مستقل خود را دارد و می‌تواند در transaction aggregate والد nested شود.
- D-015 اجرا شده: `notification_state` در `DATA_TABLES`/Reset محلی باقی است اما از `BACKUP_TABLES` خارج است؛ هر متن قدیمی که آن را عضو Backup می‌داند، منسوخ است.
- schema Dexie v4 شامل ۳۱ جدول است؛ جدول‌بندی‌های ۳۰‌تایی پایین‌تر تاریخچه پیش از v4 هستند. Notes Sync کد client/outbox/staging دارد، اما Sync شبکه‌ای محصول خاموش است و پذیرش staging واقعی انجام نشده است.
- بازمانده‌ها: تطبیق کامل read/write consumerهای ۳۱ جدول با FormHost/registry و callsiteها؛ بررسی دو Service candidate در مسیرهای dynamic/runtime و بیرون `src`؛ ماتریس روابط FK غیر Trash مانند category/channel؛ تعیین مرزهای field-level برای `app_settings`؛ تکمیل Backup/Reset/Trash/Sync per-table.
- هیچ Release/deploy/migration یا store submission انجام نشود؛ دانلود عمومی GitHub Releases فعال و Sync شبکه‌ای خاموش بماند.

---

## triage خارج از transaction — 2026-12-20

۱۸ write خارج از root به‌صورت دستی مرور شدند:
- ۵ مورد seed نمایشی، ۱ مورد backup_history، ۱ مورد growth_goals، ۱ مورد notification_state و ۲ cancellation flag تک‌جدولی؛ نقص چندجدولی از شواهد فعلی اثبات نشد.
- ۵ write در Notes Sync state/outbox و ۳ write در Snapshot staging به‌دلیل نبود API staging واقعی دست‌نخورده ماندند. Snapshot staging از داده زنده جداست و جایگزینی Workspace در transaction چندجدولی انجام می‌شود.
- `reminderLinkGuard` Reminderهای obligation/plan لغوشده یا فاقد قسط باز را غیرفعال می‌کند.
- جزئیات و محدودیت‌ها در [TRANSACTION_CONTEXT_AUDIT_2026-12-20.md](TRANSACTION_CONTEXT_AUDIT_2026-12-20.md) ثبت شده‌اند.

---

## مبنای جاری ممیزی — 2026-12-20 (پس از PR #177)

این بخش وضعیت جاری را مشخص می‌کند؛ شمارش‌ها و نتیجه‌گیری‌های بخش‌های قدیمی‌تر که بر ۳۰ جدول یا SHAهای پیشین تکیه دارند، تاریخچه‌اند. Schema فعلی ۳۱ جدول Dexie دارد.

- Database Access audit در PR #175: ۱۸۰ فایل TS/TSX، ۳۱ جدول، ۶۴۹ read calls، ۲۳۷ write calls، ۵۳ dynamic accesses و ۰ parse errors.
- Transaction Context audit در PR #176: ۱۸۰ فایل، ۳۵۷۰ function nodes، ۴۳۲۴ call edges، ۲۴۳ write sites و ۰ parse errors؛ ۱۳۵ lexical، ۷ transitive، ۸ mixed، ۱۸ outside و ۷۵ unknown.
- شش write اضافه نسبت به inventory قبلی از dynamic table aliases در Backup و Trash شناسایی شدند؛ هیچ‌یک از ۲۳۷ مورد قبلی جا نیفتاده است.
- triage callsiteهای mixed در PR #177 ثبت شد: helperهای defaults، activity log و reminders در callsiteهای production بررسی‌شده قرارداد transaction خود را رعایت می‌کنند؛ mixed عمدتاً ناشی از exported بودن helperهاست، نه اثبات اجرای بیرون transaction.
- ۷۵ unknown فقط در تست‌ها هستند. Outside بودن write به‌تنهایی bug نیست و باید بر اساس invariant دامنه ارزیابی شود.
- گزارش‌های کامل: [DATABASE_OWNERSHIP_AUDIT_2026-12-20.md](DATABASE_OWNERSHIP_AUDIT_2026-12-20.md)، [SERVICE_CALLGRAPH_AUDIT_2026-12-20.md](SERVICE_CALLGRAPH_AUDIT_2026-12-20.md)، [TRANSACTION_CONTEXT_AUDIT_2026-12-20.md](TRANSACTION_CONTEXT_AUDIT_2026-12-20.md).
- KAN-16 هنوز باز است: triage ۱۸ outside writes، FK/rollback همه purgeهای پرریسک، تطبیق کامل ۳۱ جدول با UI/Service/Backup/Reset/Sync و تحلیل MA-01..MA-03/F2-08 باقی است.

---

# ممیزی مسیرهای خواندن و نوشتن جداول — فاز دوم

- وضعیت: طبقه‌بندی دستی AST روی HEAD فعلی تکمیل شده؛ ممیزی جامع ownership و semantics سرویس‌ها هنوز باز است؛ بدون تغییر runtime
- مبنای فعلی AST: شاخه `main` در commit `aec21c7e8b8e8ad3c3e1c762f5c6e775e832063d`؛ Shared Validation Run #99 / `49140847736` موفق شد.
- دامنه اولیه: ۳۱ جدول Dexie، سرویس‌های دامنه، لایه Store، Backup و زیرساخت Sync
- محدودیت: این ماتریس مالکیت write و وابستگی‌های بین‌جدولی را در سطح سرویس مشخص می‌کند. استخراج کامل همه مصرف‌کننده‌های UI و callsiteهای غیرمستقیم هنوز ادامه دارد؛ بنابراین این سند قرارداد نهایی ماژول‌ها نیست.

## تکمیل inventory مصرف‌کننده‌های UI — 2026-12-13

مصرف‌کننده‌های صفحه‌ای، فرم‌ها و مسیرهای مشترک Store/Hook/Domain در [MODULE_UI_CONSUMER_INVENTORY.md](MODULE_UI_CONSUMER_INVENTORY.md) ثبت شده‌اند. AST روی ۱۶۱ فایل TS/TSX در Run #99 اجرا شده است؛ inventory صفحه‌ای همچنان جایگزین بازبینی دستی تمام call graphهای غیرمستقیم و semantics دامنه‌ای نیست.

## وضعیت پس از بازبینی سورس جاری — سابقه بازبینی 2026-12-12

## بازاجرای ابزار AST روی main — 2026-12-13

در Run #99، ابزار Dexie روی ۱۶۱ فایل TS/TSX و ۳۰ جدول اجرا شد. ۳۹ ردیف پویا/ارجاع جدول/ایندکس به‌صورت دستی طبقه‌بندی شدند: ۳۷ مورد production همگی bounded به allowlist/typeهای ثابت و ۲ مورد test-only؛ ۸ متد ناشناخته نیز همگی subscriptionهای تست بودند. جزئیات و شواهد در بخش «بازبینی دستی AST روی HEAD فعلی» همین سند و `EXECUTION_STAGE_02_2026-12-13.md` ثبت شده‌اند. این نتیجه به‌تنهایی به معنی تکمیل تمام معیارهای KAN-16 نیست.


این بازبینی، یافته‌های قدیمی را با فایل‌های فعلی `main` تطبیق داد. صرف وجود تست یا transaction به‌تنهایی به معنی فعال بودن Sync نیست.

| یافته | وضعیت فعلی در سورس | شواهد فعلی | نتیجه |
|---|---|---|---|
| F2-01 حذف Category | اصلاح شده | `settings.ts::deleteCategory` اکنون usage check، حذف/آرشیو و پاک‌سازی `app_settings` را در یک Dexie read-write transaction شامل تمام جدول‌های مرجع اجرا می‌کند. | متن قدیمی F2-01 دیگر توصیف کد فعلی نیست. تست rollback و رقابت create/update در `write-path-regressions.test.ts` موجود است. |
| F2-02 همگام‌سازی Reminder اقساط | اصلاح شده در مسیرهای بررسی‌شده | `obligations.ts`: `updateInstallmentPlan`، `updateInstallmentDueDate` و `payInstallment` هرکدام `reminders` را در scope تراکنش قرار می‌دهند و `syncPlanReminder` را داخل همان تراکنش اجرا می‌کنند. | تست‌های rollback برای شکست reminder در فایل regression موجودند. AST کامل روی ۱۶۱ فایل اجرا شده؛ تطبیق معنایی call graphهای غیرمستقیم و تمام مسیرهای لغو/حذف طرح هنوز باید در ممیزی سرویس‌ها تکمیل شود. |
| F2-03 validation و write مرجع | نمونه‌های ثبت‌شده اصلاح شده‌اند؛ بررسی کامل باقی است | `growth.ts` create/update با `categories` و `growth_activities` transaction دارند؛ `marketing.ts` create/update کمپین با channel و campaign در transaction است؛ `content.ts` create/update Idea و AI tool نیز category و مقصد را در transaction بررسی می‌کنند. | ادعای رفع کامل تمام reference raceها نمی‌شود؛ direct DB access و مسیرهای update/delete باید در AST audit پوشش داده شوند. |
| F2-04 Sync end-to-end | باز و مسدودکننده ادعای Sync | `executeLocalCommand` تنها helper محلی transactional است؛ سرویس‌های تجاری به آن متصل نیستند و transport/pull/conflict flow در محصول حاضر نیست. | Sync عملیاتی وجود ندارد؛ نباید روی دستگاه دوم یا سرور به‌عنوان قابلیت موجود معرفی شود. |
| F2-05 notification_state | مصرف فعال؛ سیاست Backup/Sync حل‌نشده | `services/notificationState.ts::markNotificationsRead` اکنون write را انجام می‌دهد؛ `Overlays.tsx` از این service استفاده می‌کند و `useData` برای read باقی است؛ جدول در `DATA_TABLES` و Backup است. | جدول dead نیست؛ Device Local بودن Sync با قابل‌انتقال بودن Backup تناقض سیاستی دارد و باید تصمیم‌گیری شود. |
| F2-06 تبدیل Idea و Note | اصلاح شده | `content.ts` اکنون تبدیل Idea به Project/Task را در transaction بیرونی شامل جدول‌های nested service انجام می‌دهد؛ `createNote` نیز Note و Activity Log را در یک transaction می‌نویسد. | تست rollback برای شکست log/back-reference در `write-path-regressions.test.ts` موجود است. |
| F2-07 وابستگی Domain به Store | باز، کم‌اولویت | `domain/calendar.ts` و `domain/search.ts` هنوز type-only از `store/data.ts` نوع می‌گیرند. | refactor قرارداد read model پس از تکمیل AST و consumer inventory انجام شود. |

### محدودیت اعتبار این بازبینی
- این تطبیق، بررسی هدفمند فایل‌های مرتبط با F2-01 تا F2-07 است، نه اجرای کامل تست‌ها روی همین commit.
- تست‌های regression در repository موجودند؛ اجرای آن‌ها باید در یک CI مربوط به تغییر کد انجام شود، نه با اجرای docs-only.
- وضعیت F2-03 فقط درباره نمونه‌های نام‌برده‌شده در جدول است و جایگزین اسکن AST تمام مسیرهای write نیست.

## ۱. روش و قواعد تفسیر

1. schema واقعی از `src/db/db.ts` استخراج شد؛ نوع TypeScript به‌تنهایی وجود جدول را اثبات نمی‌کند.
2. مسیرهای write از سرویس‌های `src/services`، bootstrap/defaults، seed و Backup بررسی شدند.
3. تراکنش Dexie فقط وقتی اتمیک تلقی شده که تمام جدول‌های تغییرکرده در scope تراکنش حضور داشته باشند.
4. خواندن‌های مشتق‌شده در `src/domain` و مصرف UI از Store باید در دور تکمیلی به صفحه و selector مشخص متصل شوند.
5. جداول Sync داخلی از جداول کسب‌وکار جدا هستند و صرف وجود schema به معنی فعال بودن Sync نیست.

## ۲. ماتریس ۳۰ جدول

| جدول | مالک نوشتن اصلی / مسیرهای write شناسایی‌شده | خواندن و وابستگی‌های مهم | وضعیت / نکته |
|---|---|---|---|
| `app_settings` | `services/settings.ts`، `db/defaults.ts`؛ حذف حساب در `services/finance.ts` مقدار پیش‌فرض را اصلاح می‌کند؛ Backup import/replace | `store/data.ts` و `useSettings`؛ تنظیمات فرم‌ها، اعلان و ظاهر | جدول ترکیبی workspace/device؛ تفکیک فیلدها در Sync matrix پیشنهاد شده است. |
| `categories` | `services/settings.ts`، `db/defaults.ts`، seed غیرمستقیم از defaults؛ Backup | اعتبارسنجی Finance، Projects/Tasks، Growth، Ideas/Notes/AI tools؛ گزارش‌ها و برچسب‌ها | `deleteCategory` در سورس جاری check استفاده، حذف/آرشیو و پاک‌سازی تنظیمات را در transaction واحد انجام می‌دهد؛ تست regression دارد. |
| `accounts` | `services/finance.ts`، `db/defaults.ts`؛ seed حساب‌های نمایشی را update/create می‌کند؛ Backup | مانده و تراکنش‌ها، گزارش مالی، فرم‌های پرداخت | حذف حساب دارای تراکنش در تراکنش چندجدولی محافظت شده است. |
| `transactions` | `services/finance.ts`؛ پرداخت تعهد و قسط از مسیر `obligations.ts` با فراخوانی finance؛ Backup | مانده حساب، تعهد/اقساط، پروژه/مشتری، کمپین و گزارش‌ها | soft-delete و restore از سرویس finance؛ تغییرات مرتبط با اقساط در بعضی مسیرها reminder را نیز sync می‌کند. |
| `obligations` | `services/obligations.ts`؛ seed | `domain/obligations.ts`، پرداخت‌ها از `transactions`، مشتری/پروژه، Reminder و گزارش مالی | create/update چندجدولی؛ تغییر cancel فعلاً تک‌جدولی است. |
| `installment_plans` | `services/obligations.ts`؛ seed | `installments`، `transactions`، مشتری/پروژه و Reminder | تغییر ساختاری پس از پرداخت محدود شده؛ حذف دائمی از مسیر Trash childها را پاک می‌کند. |
| `installments` | `services/obligations.ts`؛ `services/trash.ts` در purge؛ seed | `transactions` از طریق installmentId، محاسبات پرداخت و Reminder طرح | شناسه قسط در تراکنش استفاده می‌شود؛ بازسازی ساختاری فقط وقتی پرداختی وجود ندارد مجاز است. |
| `customers` | `services/crm.ts`؛ تبدیل Lead در همان سرویس؛ seed | CRM، پروژه، تراکنش، تعهد، یادداشت، پیگیری، تعامل و گزارش‌ها | تبدیل Lead به Customer در تراکنش چندجدولی انجام می‌شود؛ purge ارجاع‌ها را detach می‌کند. |
| `leads` | `services/crm.ts`؛ seed | CRM، کمپین/کانال، تعامل، پیگیری و مشتری تبدیل‌شده | تبدیل به Customer چندجدولی و transactional است؛ campaign/channel deletion باید ارجاع را رعایت کند. |
| `interactions` | `services/crm.ts`؛ seed | تاریخچه مشتری/سرنخ و Timeline | حذف نرم interaction یک update تک‌جدولی است؛ purge مشتری/سرنخ تاریخچه orphan را بررسی می‌کند. |
| `follow_ups` | `services/crm.ts`؛ seed | صفحه پیگیری، مشتری/سرنخ، تاریخچه و سطل بازیافت | create/complete در تراکنش چندجدولی؛ snooze/cancel و برخی updateها تک‌جدولی‌اند. |
| `projects` | `services/projects.ts`؛ seed | مشتری، دسته نوع خدمت، تسک، تراکنش، تعهد، یادداشت، Reminder و گزارش | create/update/status تراکنش چندجدولی دارند؛ progress و بعضی تغییرات ساده تک‌جدولی‌اند. |
| `tasks` | `services/projects.ts`؛ seed | پروژه/مشتری/ایده/دسته، Reminder و گزارش | create/update و تغییرات وضعیت در تراکنش‌اند؛ priority تک‌جدولی است. |
| `reminders` | `services/reminders.ts`؛ همگام‌سازی از finance/obligations/projects/tasks؛ Trash | `domain/notificationPlan.ts`، صفحه Reminder، تقویم و Dashboard | یک جدول با چند مالک فراخواننده؛ مسیرهای `updateInstallmentPlan`، `updateInstallmentDueDate` و `payInstallment` به‌روزرسانی Reminder را در transaction والد انجام می‌دهند؛ تمام callsiteها هنوز ممیزی نشده‌اند. |
| `growth_activities` | `services/growth.ts`؛ seed | دسته رشد، رخدادها و داشبورد/گزارش رشد | resolve/undo activity و occurrence اتمیک‌اند؛ create/update و active toggle تک‌جدولی‌اند. |
| `growth_occurrences` | `services/growth.ts`؛ purge فعالیت در Trash | تاریخچه و محاسبات نرخ انجام/روند رشد | undo حذف فیزیکی دارد؛ برای Sync آینده tombstone/command لازم است. |
| `growth_goals` | `services/growth.ts`؛ seed | داشبورد و گزارش رشد | increment داخل تراکنش انجام می‌شود؛ create/update تک‌جدولی‌اند. |
| `advertising_channels` | `services/marketing.ts`، `db/defaults.ts`؛ seed | کمپین، Lead و Customer؛ صفحات کانال/بازاریابی | حذف کانال check usage و delete را در یک تراکنش انجام می‌دهد؛ حذف فیزیکی است. |
| `advertising_campaigns` | `services/marketing.ts`؛ seed | تراکنش، Lead، Customer و گزارش بازاریابی | در Trash soft-delete/restore می‌شود؛ ارتباط هزینه و درآمد باید حفظ شود. |
| `ideas` | `services/content.ts`؛ seed | Task، Project و Note از طریق ideaId/projectId/taskId | تبدیل Idea به Project/Task در transaction بیرونی شامل ساخت مقصد و back-reference انجام می‌شود؛ regression rollback موجود است. |
| `ai_tools` | `services/content.ts`؛ seed | صفحه ابزارها، دسته AI و جست‌وجو | create/update و اعتبارسنجی category در transaction مشترک‌اند؛ URL duplicate check در validation است، اما unique index مستقل وجود ندارد. |
| `notes` | `services/content.ts`؛ `services/projects.ts` برای یادداشت پروژه؛ seed | مشتری، پروژه، ایده، جست‌وجو و Knowledge UI | `createNote`، Note و Activity Log را در یک transaction می‌نویسد؛ یادداشت پروژه نیز با پروژه و activity log در transaction مربوط ساخته می‌شود. |
| `activity_log` | `services/base.ts::logActivity`؛ فراخوانی از سرویس‌های CRM/Finance/Projects/Obligations/Trash | Timeline مشتری/پروژه/سرنخ و جزئیات موجودیت | نوشتن باید در scope تراکنش فراخواننده باشد؛ log محلی audit معتبر server-side نیست. |
| `notification_state` | `services/notificationState.ts::markNotificationsRead`؛ فراخوانی از `Overlays.tsx` | وضعیت خواندن اعلان‌ها؛ Store از `DATA_TABLES` آن را mirror می‌کند | Device Local؛ در `DATA_TABLES` برای Store/Reset باقی است، اما طبق D-015 از `BACKUP_TABLES` خارج شده؛ PR #168 تست سازگاری legacy و حفظ state مقصد را اضافه می‌کند. |
| `backup_history` | `services/backup.ts` در export/import | `store/data.ts` آن را برای نمایش وضعیت بارگذاری می‌کند | در schema ثبت شده و در `SYNCED` store است؛ عمداً عضو `DATA_TABLES` backup نیست. |
| `snapshots` | `services/backup.ts` در take/list/restore و پاک‌سازی snapshotهای قدیمی | صفحه Backup و بازیابی محلی | Device Local؛ در `DATA_TABLES` و `SYNCED` نیست و نباید Workspace Sync شود. |
| `sync_state` | `sync/workspace-client.ts`؛ `enableWorkspaceSync`، `disableWorkspaceSync`، `syncWorkspaceOnce`؛ `workspace-snapshot-client.ts` | `AccountSync.tsx` وضعیت رضایت و cursor را برای Workspace/device می‌خواند | پروتکل v2 برای ۲۱ موجودیت؛ opt-in صریح، cursor و snapshot sequence؛ Notes client قدیمی برای سازگاری نگه داشته شده است. Production همچنان خاموش است. |
| `sync_outbox` | `sync/commands.ts::executeLocalCommandForEnabledWorkspace`؛ `workspace-client.ts::queueWorkspaceBootstrap/syncWorkspaceOnce` | عملیات ۲۱ دامنه؛ pending/blocked، retry، dependency و snapshotهای immutable | mutationها هنگام رضایت در همان تراکنش Outbox می‌سازند؛ هنگام خاموشی شبکه، `syncDirty` محلی نگه می‌دارد و پس از رضایت مجدد bootstrap می‌شود. ارسال فقط با Sync Now. |
| `sync_conflicts` | `workspace-client.ts` و `workspace-snapshot-client.ts`؛ `resolveWorkspaceConflict` | `AccountSync.tsx` فهرست تعارض‌های تمام entityها را نشان می‌دهد و انتخاب محلی/سرور را ثبت می‌کند | حل تعارض فقط با دو Snapshot کامل و متعلق به همان Workspace؛ تعارض شناسه/قید یکتا به اصلاح دستی محدود است؛ آخرین‌نویس برنده نیست. |
| `sync_tombstones` | schema/type؛ حذف نرم از طریق فیلد `deletedAt` در DTOهای Push/Pull؛ جدول tombstone مستقل هنوز استفاده نمی‌شود | حذف نسخه‌دار و رسیدگی به رکوردهای حذف‌شده | tombstone در سطح رکورد Sync منتقل می‌شود؛ lifecycle مستقل، acknowledgement و پاک‌سازی امن هنوز تکمیل نشده است. |

## ۳. یافته‌های write path و وضعیت اصلاحات

### F2-01 — حذف Category (یافته تاریخی؛ اصلاح‌شده در main)

در بررسی اولیه، usage check و پاک‌سازی تنظیمات بیرون از یک transaction مشترک بودند. این وضعیت در سورس فعلی اصلاح شده است.

شواهد فعلی در `services/settings.ts::deleteCategory`:
- یک read-write transaction شامل `categories`، `app_settings` و تمام جدول‌های مرجع مورد استفاده در usage check باز می‌شود.
- خواندن دسته، محاسبه usage، archive یا delete و پاک‌سازی تنظیمات داخل همان transaction انجام می‌شوند.
- تست‌های rollback و رقابت create/update در `write-path-regressions.test.ts` وجود دارند.

**وضعیت فعلی:** ریسک ثبت‌شده F2-01 در مسیر نام‌برده رفع شده؛ سایر مسیرهای حذف دسته باید در inventory نهایی پوشش داده شوند.

### F2-02 — به‌روزرسانی Reminder والد (یافته تاریخی؛ اصلاح‌شده در مسیرهای بررسی‌شده)

در بررسی اولیه، بعضی عملیات قسط و پرداخت پس از commit اصلی، Reminder را جداگانه به‌روزرسانی می‌کردند. سورس فعلی این مرز را در مسیرهای بررسی‌شده یکپارچه کرده است.

شواهد فعلی در `services/obligations.ts`:
- `updateInstallmentPlan`، `updateInstallmentDueDate` و `payInstallment` هرکدام transactionای دارند که جدول‌های اقساط/طرح، جدول‌های لازم برای ثبت پرداخت و `reminders` را دربر می‌گیرد.
- `syncPlanReminder` داخل callback همان transaction اجرا می‌شود.
- تست‌های rollback برای شکست reminder در `write-path-regressions.test.ts` موجودند.

**وضعیت فعلی:** F2-02 در سه مسیر نام‌برده اصلاح شده است؛ تمام callsiteهای غیرمستقیم و عملیات لغو/حذف طرح هنوز باید در ممیزی نهایی مرور شوند.

### F2-03 — اعتبارسنجی و نوشتن رکوردهای دارای reference (نمونه‌های اولیه اصلاح‌شده)

یافته‌های اولیه شامل جدا بودن validation از write در چند سرویس بود. در سورس فعلی، مسیرهای نام‌برده‌شده transaction مشترک دارند:
- Growth: create/update فعالیت، با بررسی category و جدول‌های مرتبط.
- Marketing: create/update کمپین، با بررسی channel.
- Content: create/update Idea و AI tool، با بررسی category و مقصد.

**وضعیت فعلی:** این مسیرهای نمونه اصلاح شده‌اند؛ برای نتیجه قطعی، تمام writeهای مستقیم، update/deleteها و callsiteهای غیرمستقیم باید در inventory نهایی بررسی شوند.

### F2-04 — نبود Sync عملیاتی end-to-end (باز)

وجود schema، type و helper تراکنشی به معنی Sync فعال نیست:
- `executeLocalCommand` mutation محلی و افزودن Outbox را در یک transaction انجام می‌دهد.
- Serviceهای تجاری هنوز به آن متصل نشده‌اند.
- transport شبکه‌ای، Pull، remote apply، retry/idempotency عملیاتی و conflict resolution وجود ندارند.

**نتیجه:** Sync چنددستگاهی هنوز قابلیت محصول نیست.

### F2-05 — notification_state مصرف فعال دارد، اما policy Backup/Sync متناقض است (باز)

- read از `useData`/Store انجام می‌شود.
- write از `services/notificationState.ts::markNotificationsRead` انجام می‌شود؛ `Overlays.tsx` دیگر مستقیماً DB را mutate نمی‌کند.
- جدول در `DATA_TABLES` است و در Backup export/import شرکت می‌کند، اما Sync classification آن Device Local است.

**تصمیم لازم:** یا notification_state از Backup قابل‌انتقال خارج شود، یا export/import برای این داده policy صریح و قابل انتخاب داشته باشد. این تغییر نباید بدون migration/compatibility و تست backup انجام شود.

### F2-06 — تبدیل Idea و ایجاد Note اتمیک نبود (یافته تاریخی؛ اصلاح‌شده در main)

در مسیرهای بررسی‌شده، ساخت مقصد و ثبت back-reference و نیز Note و Activity Log اکنون در transactionهای مناسب قرار دارند. تست rollback در `write-path-regressions.test.ts` موجود است.

### F2-07 — وابستگی type-only Domain به Store (باز، کم‌اولویت)

`domain/calendar.ts` و `domain/search.ts` برای بعضی typeها از `store/data.ts` import می‌کنند. این وابستگی runtime نیست، اما قرارداد read model و boundary ماژول‌ها را مبهم می‌کند.

## ۴. مصرف‌کننده‌های UI و callsiteهای غیرمستقیم — کار باز

- صفحات عمدتاً از `useData`/selectorهای Store برای خواندن استفاده می‌کنند.
- فرم‌های Finance/CRM/Work/More از طریق `FormHost` به Serviceهای دامنه وصل‌اند؛ صفحات مستقیم import کردن Service شرط لازم برای write نیست.
- صفحه‌های Notes/Ideas/AI Tools و بعضی actionهای Tasks/Reminders/Dashboard مسیر Service مستقیم دارند.
- `Overlays.tsx` برای notification state از Service محلی استفاده می‌کند.
- `Settings.tsx` بعد از `wipeAllData()`، `ensureDefaults(getDb())` را اجرا می‌کند؛ این reset/bootstrap orchestration دو مرز commit دارد و باید failure/recovery آن تست شود.
- این فهرست inventory کامل همه selectorها، derived readها، actionها و consumerهای ۳۰ جدول نیست.

## ۵. گام بعدی ممیزی

1. برای هر جدول، تمام selectorهای Store و مصرف‌کننده‌های UI/Domain را به route/page/component متصل کن.
2. تمام Dexie read/write callsiteها را از AST استخراج کن؛ dynamic table access، transaction scope، bulk operations، hooks و importهای type-only را جداگانه ثبت کن.
3. writeهای چندجدولی و عملیات reset/backup/trash را از نظر atomicity، rollback، FK cleanup و recovery بررسی کن.
4. سپس Essential/Optional، ownership، module IDs و dependency manifest را تصویب کن.
5. تا پایان این مراحل Module Registry اجرایی و اتصال عمومی Serviceها به Outbox شروع نشود.

## ابزار ممیزی دسترسی دیتابیس — اعتبارسنجی اولیه انجام شد

- ابزار `scripts/audit-database-access.mjs` با TypeScript Compiler API و type checker، در اجرای Run #290 روی ۱۶۱ فایل TS/TSX، هر ۳۰ جدول تعریف‌شده در `DaftarDB` را شناسایی کرد.
- اجرای `npm run audit:database` موفق بود؛ ۰ متد ناشناخته و ۰ خطای parse گزارش شد. گزارش تفکیک‌شده شامل عملیات خواندن اجراشده، سازنده‌های Query، نوشتن، lifecycle hook، transaction scope و فایل‌های مصرف‌کننده است.
- ۳۳ مورد dynamic/indexed access برای بازبینی گزارش شد. بازبینی سورس نشان داد بخش عمده این موارد به مجموعه‌های محدود و قابل‌ردیابی متکی‌اند: `DATA_TABLES` در Backup، `SYNCED` در Store، نوع محدود `TrashTable` و نگاشت `REFERENCES` در Trash. چند مورد دیگر استفاده از helperهای generic با ورودی Dexie `Table` یا دسترسی پویا در تست هستند.
- بنابراین عدد ۳۳ را نباید ۳۳ دسترسی ناامن یا نامحدود تلقی کرد؛ در عین حال ابزار هنوز bounded dynamic access را به‌طور خودکار از dynamic نامحدود تفکیک نمی‌کند. این محدودیت در گزارش حفظ می‌شود تا نتیجه بیش از شواهد ادعا نشود.
- اجرای Run #290: Shared checks و ممیزی دیتابیس موفق؛ تست‌های واحد، Browser E2E، Web build و ZIP واحد cPanel موفق؛ Windows، Linux و macOS build موفق. iOS Simulator، Android emulator و Release job در همان Run لغو شدند؛ پس این Run تأیید کامل همه پلتفرم‌ها نیست.
- نتیجه ابزار یک inventory ایستا است، نه اثبات رفتار runtime یا atomicity. بررسی callsiteهای غیرمستقیم، UI consumerها و reset/backup/trash همچنان ادامه دارد.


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


## وضعیت نهایی F2-08 و F2-09 پس از PR #33 — 2026-12-13

یادداشت‌های «یافته‌های باز» بالا، snapshot پیش از اصلاح هستند و وضعیت جاری آن‌ها با این بخش جایگزین می‌شود.

- **F2-08 — Fixed در PR #33:** تنظیم Reminder موجودیت‌های تعهد، طرح اقساط، پروژه و تسک به عملیات aggregate سطح Service منتقل شد؛ فرم‌ها دیگر پس از ذخیره موجودیت یک write مستقل Reminder انجام نمی‌دهند. setEntityReminder transaction-safe و قابل استفاده در transaction والد شد؛ setPlanReminder خواندن قسط بعدی و نوشتن Reminder را در transaction مشترک انجام می‌دهد. تست‌های rollback/fault-injection و مسیرهای regression اضافه شدند.
- **F2-09 — Fixed در PR #33:** recordObligationPayment اکنون metadata تعهد را داخل همان read-write transaction می‌خواند که ثبت پرداخت را پوشش می‌دهد؛ تست regression برای metadata جاری اضافه شد.
- **MA-01 — Fixed؛ MA-02 — Fixed در مسیرهای پرداخت بازبینی‌شده؛ MA-03 — Fixed در مسیرهای بازبینی‌شده.** برای MA-02 اصلاح F2-09 اکنون pre-read خارج transaction را نیز برطرف کرده است.
- PR #33 با Squash Merge در commit 92e1c8979a4dd1f5ceada42bfb1003aa2fd66691 روی main ادغام شد. Post-merge Shared Validation Run #49146630128 سبز است: TypeScript، ESLint، unit/integration، module architecture، database access، native config و Browser E2E همگی موفق.
- این اصلاحات KAN-16 را نمی‌بندند: مالکیت write، تمام exported service commands، روابط و invariants هر ۳۰ جدول، سیاست device/workspace و مسیرهای Backup/Trash/Reset هنوز باید کامل شوند.
- هیچ Release، tag یا artifact پلتفرمی در این تغییر ساخته نشد.


## F2-10 — پذیرش Backup ناقص و خطر حذف داده در Replace (2026-12-13)

- در validateBackup، نبودن هر جدول از DATA_TABLES قبلاً به‌عنوان آرایه خالی تفسیر می‌شد و فقط warning تولید می‌کرد.
- importBackup در حالت replace تمام DATA_TABLES را clear می‌کند و سپس آرایه‌های اعتبارسنجی‌شده را می‌نویسد؛ بنابراین یک فایل قدیمی/ناقص که یک جدول را ندارد می‌تواند داده‌های فعلی آن جدول را بی‌صدا حذف کند.
- اصلاح پیشنهادی/در حال اعتبارسنجی: فایل فاقد هر جدول جاری باید پیش از takeSnapshot و پیش از هر write رد شود. آرایه خالی صریح همچنان به معنی خالی‌بودن واقعی جدول است.
- ریسک: High از منظر یکپارچگی و از دست‌رفتن داده؛ exploit امنیتی یا دسترسی غیرمجاز نیست.
- تست رگرسیون: حذف کلید accounts از یک backup، انتظار validation failure، عدم اجرای import و حفظ accounts و snapshot count.
- PR مربوطه باید پس از CI و merge در همین بخش ثبت شود؛ تا آن زمان این مورد در حال اصلاح است.


## نتیجه نهایی F2-10 پس از PR #34 — 2026-12-13

- **Fixed در main:** PR #34 با Squash Merge در commit `d5f799153f8200b96d0674d79c9333e4ef8ebfa8` ادغام شد.
- `validateBackup` اکنون نبود هر جدول جاری از `DATA_TABLES` را خطا می‌گیرد؛ آرایه خالی صریح همچنان معتبر است. `importBackup` فایل نامعتبر را پیش از safety snapshot و هرگونه write رد می‌کند.
- تست regression حذف `accounts` را رد می‌کند و حفظ داده‌های موجود و صفرماندن snapshot count را بررسی می‌کند.
- CI پیش از ادغام سبز بود؛ نتیجه post-merge در حال بررسی/دریافت است. KAN-16 همچنان باز می‌ماند؛ ممیزی کامل ownership و semantics هر ۳۰ جدول تکمیل نشده است.
- این تغییر format migration یا سازگاری خودکار Backupهای قدیمی را اضافه نمی‌کند؛ هیچ Release، tag یا artifact پلتفرمی ساخته نشد.


## بازتطبیق تکمیلی ممیزی KAN-16 — 2026-12-14

- بازخوانی مستقیم `db.ts` و `store/data.ts` شمارش را تأیید کرد: ۳۰ جدول در Dexie؛ ۲۴ جدول در `DATA_TABLES`؛ دو جدول محلی `backup_history` و `snapshots`؛ چهار جدول داخلی Sync. `backup_history` عضو mirror فروشگاهی است، اما `snapshots` و چهار جدول Sync نیستند.
- جست‌وجوی سراسری `executeLocalCommand` در سورس main فقط تعریف helper و تست‌های آن را نشان می‌دهد؛ هیچ Service تجاری آن را فراخوانی نمی‌کند. Outbox dispatcher، transport، pull/apply و جریان اجرایی حل تعارض نیز در مسیرهای محصولی بررسی‌شده مشاهده نشد. Sync بین دستگاه‌ها همچنان قابلیت عملیاتی نیست.
- بازبینی مجدد `wipeAllData` نشان داد پاک‌سازی ۲۴ جدول و بازسازی defaults از طریق `ensureDefaultsInTransaction` در **یک transaction واحد** انجام می‌شود. snapshot قبل از آن عمداً در transaction جداگانه ثبت می‌شود تا امکان بازیابی باقی بماند.
- تست‌های موجود در `services/__tests__/audit.test.ts` هم موفقیت reset، حفظ snapshot پیش از reset و بازگشت مقدار نام مشتری seedشده، تعداد حساب‌ها و دسته‌بندی‌ها، وجود defaultAccountId در تنظیمات app و باقی‌ماندن یک snapshot را در صورت شکست ایجاد defaults بررسی می‌کند؛ این assertionها به‌تنهایی rollback تمام ۲۴ جدول را اثبات نمی‌کنند. بنابراین یادداشت‌های قدیمی درباره اجرای `ensureDefaults(getDb())` پس از `wipeAllData()` و دو commit برای reset، با سورس فعلی منطبق نیستند و باید به‌عنوان یافته تاریخی/منسوخ خوانده شوند.
- این مرحله فقط بازبینی سورس و تست‌های موجود بود؛ تست جدید یا تغییر runtime انجام نشد. هنوز تمام ۳۰ جدول و همه call graphهای فرم/صفحه به‌صورت نهایی تأیید نشده‌اند.

## بازبینی مجدد KAN-16 روی HEAD جاری — 2026-12-18

- مبنای بازبینی: main پس از ادغام PR #54، commit `7a4ae3cebba25c72db70e033750e8948620296e5`. تغییرات PR #54 فقط مسیر اعتبارسنجی Backup و تست آن را تغییر داد؛ اجرای Shared Validation همان PR شامل Database Access Audit و Browser E2E با موفقیت پایان یافت. این CI صحت اجرای ابزار را تأیید می‌کند، نه تکمیل معنایی ممیزی.
- Schema جاری دوباره خوانده شد: ۳۰ جدول Dexie؛ ۲۴ جدول در `DATA_TABLES`، دو جدول محلی `backup_history` و `snapshots` و چهار جدول رزروشده Sync. نسخه Dexie همچنان ۲ است و نسخه Backup مستقل از آن نگهداری می‌شود.
- تمام ۱۲ فایل Service فعلی فهرست و exportهای عمومی آن‌ها استخراج شد: base، content، crm، finance، growth، marketing، notificationState، obligations، projects، reminders، settings، trash و backup. مالکیت‌های اصلی و write pathهای شناخته‌شده با جدول ۳۰ ردیفی همین سند تطبیق داده شدند؛ این inventory هنوز جایگزین مرور تک‌تک call graphهای UI و تمام invariants دامنه‌ای نیست.
- **F2-09 تأیید مجدد شد که Fixed است:** `recordObligationPayment` اکنون تعهد را داخل همان transaction شامل `getTransactionTableScope()` می‌خواند و سپس `createTransaction` را nested فراخوانی می‌کند. تست `finance.test.ts` با عنوان «uses the current obligation metadata when recording a payment» تغییر نام/مشتری/پروژه تعهد را پیش از پرداخت اعمال و metadata تراکنش را با مقادیر جاری مقایسه می‌کند. متن F2-09 در بخش تاریخی پایین‌تر، snapshot پیش از PR #33 است و نباید به‌عنوان باگ باز خوانده شود.
- **F2-08 و MA-01/MA-03** در PR #33 اصلاح شده‌اند؛ scopeهای Reminder و عملیات چندجدولی در Serviceهای مربوطه با transaction والد هماهنگ شده‌اند. اصلاحات و تست‌های rollback/fault-injection در سابقه PR #33 ثبت شده‌اند.
- **حذف و بازیابی:** `trash.ts::purge` پاک‌سازی foreign keyها، رکوردهای یتیم اختصاصی، اقساط، تراکنش‌های متصل و Reminder را در یک transaction انجام می‌دهد؛ `emptyTrash` مجموعه storeهای موردنیاز را جمع می‌کند و همه purgeها را زیر یک transaction بیرونی اجرا می‌کند. این رفتار برای مجموعه کامل ترکیب‌های حذف هنوز به تست‌های ماتریسی بیشتری نیاز دارد.
- **Reset:** `wipeAllData` ابتدا snapshot مستقل می‌سازد و سپس clear تمام ۲۴ جدول و بازسازی defaults را در transaction واحد انجام می‌دهد. تست rollback در همین checkpoint گسترش داده شد: fixture کامل demo به‌همراه notification_state ساخته می‌شود و محتوای تمام ۲۴ جدول قبل/بعد از شکست initialization مقایسه می‌شود؛ نتیجه CI این تغییر هنوز باید تأیید شود.
- **Backup:** فایل ناقص پیش از snapshot و write رد می‌شود؛ import/replace یا merge در transaction شامل همه `DATA_TABLES` و `backup_history` انجام می‌شود؛ snapshotهای محلی در `snapshots` نگهداری می‌شوند. API اعتبارسنجی اکنون از Zod 4 بومی استفاده می‌کند (PR #54).
- **دو تصمیم سیاستی باز:** (۱) `notification_state` وضعیت خوانده‌شدن اعلان در سطح دستگاه است اما عضو `DATA_TABLES` و Backup قابل‌انتقال است؛ (۲) `app_settings` هم ترجیحات نمایشی/دستگاهی و هم شناسه‌های دسته/حساب و پیش‌فرض‌های کاری را در یک رکورد دارد. پیش از فعال‌سازی Sync باید این دو مورد به تفکیک field-level و با migration/backup compatibility تعیین تکلیف شوند؛ این سند بدون تصمیم مالک داده، آن‌ها را تغییر نمی‌دهد.
- **Sync:** چهار جدول `sync_state`، `sync_outbox`، `sync_conflicts` و `sync_tombstones` در schema وجود دارند؛ `executeLocalCommand` helper زیرساختی است، اما Serviceهای تجاری به آن متصل نیستند و dispatcher/transport/pull/conflict resolution عملیاتی مشاهده نشده است. هیچ ادعای Sync چنددستگاهی وجود ندارد.
- **UI consumer inventory:** سند جداگانه بر مبنای commit قدیمی‌تر تهیه شده و تعریف می‌کند که فهرست صفحه‌ای جایگزین تمام callsiteها نیست. تغییرات اخیر runtime عمدتاً Backup/security بوده‌اند؛ بااین‌حال inventory کامل صفحه‌ها و فرم‌ها باید یک بار دیگر روی SHA جاری اجرا و هر direct DB access در UI با شواهد ثبت شود.

### موارد باقی‌مانده KAN-16

1. اجرای مجدد consumer inventory صفحه/فرم و اتصال مسیرهای FormHost/registry به هر Service command روی SHA جاری.
2. تأیید سبزشدن آزمون reset توسعه‌یافته که rollback تمام ۲۴ جدول را مقایسه می‌کند؛ سپس افزودن fixtureهای تکمیلی برای هر نوع purge/restore.
3. تکمیل ماتریس رفتار purge/restore برای هر نوع Trash و اثبات detach/retention روابط مالی و تاریخچه.
4. ثبت تصمیم field-level برای `app_settings` و policy مربوط به `notification_state` در Backup/Sync؛ اجرای تغییر فقط پس از تصمیم و تست سازگاری.
5. بازبینی نهایی FK/invariants و race-sensitive writeها برای هر ۳۰ جدول و تعیین Fixed/Still open/Needs verification با ارجاع به تست مشخص.

**نتیجه این checkpoint:** چند یافته تاریخی F2-08/F2-09 و Backup/Reset با سورس فعلی دوباره تطبیق داده شدند؛ KAN-16 هنوز کامل نیست و باز می‌ماند. هیچ تغییر runtime یا migration در این checkpoint انجام نشد.


## بازتطبیق KAN-16 با تصمیم Backup و Schema جاری — 2026-12-20

- بازخوانی مستقیم `DaftarDB` روی main نشان داد schema نسخه ۴ دارای **۳۱ جدول** است؛ `snapshot_staging` از زمان Dexie v4 اضافه شده و در `sync/snapshot-client.ts::resyncNotesFromSnapshot` برای stage کردن صفحات Snapshot استفاده می‌شود. بنابراین شمارش‌های تاریخی ۳۰ جدولی باید به‌عنوان snapshot قبل از v4 خوانده شوند.
- طبقه‌بندی جاری: ۲۴ جدول `DATA_TABLES` برای Store/Reset محلی؛ ۲۳ جدول `BACKUP_TABLES` برای فایل قابل‌انتقال؛ `backup_history` و `snapshots` محلی؛ چهار جدول `sync_*` به‌علاوه `snapshot_staging` زیرساخت Sync. Sync شبکه‌ای همچنان خاموش است.
- تصمیم D-015 در `DECISIONS.md` می‌گوید `notification_state` device-local است و نباید در Backup قابل‌انتقال صادر یا اعمال شود. کد پیش از این checkpoint هنوز آن را در Backup می‌گنجاند.
- PR #168 این مغایرت را اصلاح می‌کند: export/validation/replace/merge بر پایه ۲۳ `BACKUP_TABLES` انجام می‌شود؛ `notification_state` در Store و Reset باقی می‌ماند؛ فایل‌های format-1 قدیمی که این فیلد را دارند پذیرفته می‌شوند ولی مقدار آن نادیده گرفته می‌شود؛ Restore وضعیت محلی دستگاه مقصد را حفظ می‌کند.
- تست‌های جدید، export بدون notification state، پذیرش فایل قدیمی با/بدون فیلد، حفظ state مقصد در Restore و پاک‌شدن آن در Reset را پوشش می‌دهند. CI مربوط به PR #168 باید قبل از ادغام سبز شود.
- یافته مستقیم UI: `AccountSync.tsx` تنها صفحه‌ای است که در بررسی فعلی `getDb()` را مستقیماً برای خواندن `sync_state` و `sync_conflicts` و تحویل DB به commandهای Sync استفاده می‌کند؛ این مسیر در صفحه تنظیمات Sync محدود شده و به داده تجاری خارج از Notes دسترسی نمی‌دهد. مسیرهای write اصلی حوزه‌ها در Serviceها باقی مانده‌اند.
- این checkpoint KAN-16 را نمی‌بندد: تطبیق تمام exported Service commands با فرم‌ها، ماتریس کامل purge/restore و آزمون‌های race/rollback باقیمانده هنوز ادامه دارد.


## به‌روزرسانی ممیزی جامع — 2026-12-20، پس از PR #172

این بخش وضعیت جاری را بر بخش‌های تاریخی و checkpointهای قبلی مقدم می‌داند.

### مدل داده و Recovery
- Schema Dexie v4 شامل ۳۱ جدول است؛ ۲۴ جدول در `DATA_TABLES`، ۲۳ جدول در `BACKUP_TABLES`، دو جدول `backup_history` و `snapshots` محلی و پنج جدول `sync_*`/ `snapshot_staging` زیرساخت Sync هستند.
- PRهای #168 تا #171 ادغام شده‌اند: سیاست device-local برای `notification_state`، rollback در `emptyTrash`، حفظ تاریخچه مالی هنگام purge طرح اقساط، حفظ رکوردهای CRM دارای دو والد و آزمون یکپارچگی purge پروژه.
- PR #172 ادغام شده و `audit:services` را به Shared Validation افزوده است. گزارش AST روی ۱۷۹ فایل TS/TSX و ۲۵ ماژول Service اجرا شد: ۱۱۸ callable export، ۱۱۶ دارای callsite شناسایی‌شده، دو مورد بدون callsite و صفر parse error.
- دو candidate عبارت‌اند از `getEntityReminderOffset` در `services/reminders.ts:195` و `reorderCategories` در `services/settings.ts:94`. هیچ‌کدام حذف یا dead code اعلام نشده‌اند؛ نبود callsite مستقیم، اثبات نبود مصرف runtime/dynamic نیست.
- جزئیات و محدودیت‌های ابزار در `SERVICE_CALLGRAPH_AUDIT_2026-12-20.md` ثبت شده است.

### ماتریس Trash
- `TrashTable` شامل ۱۶ نوع قابل soft-delete/restore/purge است. نگاشت FKهای شناخته‌شده در `REFERENCES` و روابط ویژه history/reminder/installment در `services/trash.ts` تعریف شده‌اند.
- PR جاری `kan16-trash-lifecycle-matrix-2026-12` تست table-driven اضافه می‌کند که برای هر ۱۶ نوع، یک fixture seeded را از soft-delete، restore، soft-delete مجدد و purge عبور می‌دهد. ترتیب purge اجازه می‌دهد تاریخچه‌ای که طبق قرارداد فقط به والد حذف‌شده وابسته است، پیش‌تر cascade-delete شود؛ `ignoreMissing` فقط برای همین cascadeهای مجاز استفاده می‌شود.
- وضعیت تست تازه تا زمان سبزشدن CI: **در انتظار تأیید**؛ هنوز به‌عنوان پوشش موفق ثبت نمی‌شود.

### وضعیت KAN-16
- callgraph خودکار اکنون به CI متصل است، اما callsiteهای registry/form و ارجاع‌های غیرمستقیم باید با شواهد دستی تطبیق داده شوند.
- تست ماتریسی چرخه Trash به‌تازگی اضافه شده و باید CI آن سبز شود.
- ماتریس کامل FK/transaction/failure برای تمام روابط چندجدولی، بازبینی race/partial-save و تطبیق نهایی ۳۱ جدول همچنان معیارهای باز هستند.
- KAN-16 تا تأیید این موارد In Progress می‌ماند.


## checkpoint یکپارچه KAN-16 — 2026-12-20 (پس از PR #179)

- PR #178 (`70b22b65d350e329a771d393fc0f63d9d2d401c3`) و PR #179 (`9d3cf422ab84a2e87633e48112a2667ba3902755`) با squash در main ادغام شدند؛ Shared Validation هر دو سبز است.
- PR #178 روابط FK و رفتار detach/orphan را برای customers، projects، leads، obligations، advertising_campaigns، ideas و tasks با آزمون مستقل پوشش می‌دهد.
- PR #179 رفتار ویژه purge طرح اقساط (حذف installments/reminder و حفظ تراکنش با `installmentId=null`)، rollback در شکست حذف قسط، و purge فعالیت رشد (occurrences و reminder) را پوشش می‌دهد.
- وضعیت MA-01، MA-02، MA-03، F2-08 و F2-09: Fixed؛ این موارد از backlog باز خارج‌اند.
- موارد باز: تطبیق کامل ۳۱ جدول با همه read consumerها و write callsiteها/Serviceها؛ تکمیل FK و failure-injection برای purgeهای چندجدولی باقی‌مانده؛ بررسی دو Service candidate بدون callsite (`getEntityReminderOffset` و `reorderCategories`) در کل repository و مسیرهای dynamic/runtime؛ و مرزبندی پذیرش Sync staging بدون API آزمایشی.
- KAN-16 همچنان In Progress است؛ هیچ تغییر runtime یا schema در PRهای تستی فوق انجام نشده.


## category/channel reference integrity checkpoint — 2026-12-21 (PR #188)

- PR #188 merged in commit `5757888a7bda7061959d92c0ec7c185bf530f2a8`; Shared Validation run `50687598153` completed successfully, including TypeScript, ESLint, unit/integration coverage, all static audits, Browser E2E, production Web/PWA build, CSP Report-Only and isolated enforced-mode verification, and output inventory.
- Category deletion race coverage now includes concurrent creation of Transaction, Project, Customer and Task records. The invariant is either the reference write commits and the category is archived, or category deletion commits and no dangling reference remains.
- Channel deletion race coverage now includes Customer source-channel update and Lead create/update paths, complementing existing campaign create/update tests. A committed reference prevents deletion; if deletion wins, the referencing write cannot persist a dangling channel ID.
- These are regression tests; PR #188 made no runtime, schema, migration, Sync, release, deploy, store-submission or public-download changes.

## app_settings field ownership and backup/reset boundary — 2026-12-21

`app_settings` remains one physical Dexie row; field ownership is a logical policy, not a schema split. D-016 in `DECISIONS.md` and `SYNC_ENTITY_MATRIX.md` defines workspace-owned fields (`currencyLabel`, `reminders`, `advertisingCategoryId`), device-local preferences (`theme`, `digitStyle`, `dateFormat`, `density`, `fontScale`, `systemNotifications`, `onboardingDismissed`) and device-local defaults (`defaultAccountId`, `defaultIncomeCategoryId`, `defaultExpenseCategoryId`).

- Portable Backup exports the full `app_settings` row. Replace restore replaces the full row; merge restore skips `app_settings` and preserves the destination device's current preferences.
- `wipeAllData()` rebuilds the default row as part of local reset. Category deletion clears the applicable income/expense/advertising category defaults; account deletion clears `defaultAccountId` when needed.
- This current whole-row Backup behavior means portable export can carry device-local preference fields. Do not describe the logical Sync ownership split as an implemented field-level Backup filter. A future field-selective export/import change requires an explicit compatibility decision and tests; no schema migration or Sync activation is implied here.
- No network Sync acceptance was performed because no staging API is available.


## مرجع یکپارچه خروج KAN-16 — 2026-12-21

برای جلوگیری از پراکندگی شواهد ۳۱ جدول، سند [KAN16_INTEGRATED_31_TABLE_EXIT_REVIEW_2026-12-21.md](KAN16_INTEGRATED_31_TABLE_EXIT_REVIEW_2026-12-21.md) ماتریس تجمیعی مالکیت، read/write، FormHost، UI، transaction، FK/purge و Backup/Reset/Trash/Sync را ارائه می‌کند. این سند بر پایه شواهد PRهای #168 تا #189 نوشته شده و موارد حل‌نشده را به‌عنوان گیت خروج نگه می‌دارد؛ هیچ جدول یا تابعی بر اساس نبود مصرف‌کننده استاتیک حذف نمی‌شود.


## Final source reconciliation — 2026-12-21

See [KAN16_FINAL_SOURCE_RECONCILIATION_2026-12-21.md](KAN16_FINAL_SOURCE_RECONCILIATION_2026-12-21.md) for the source-level FK-to-`REFERENCES` crosswalk, specialized installment/Growth cleanup, polymorphic audit-log semantics, category/channel writer transactions, and Backup/Reset rollback evidence. The review found no additional concrete runtime defect. D-022 now implements the approved field-selective `app_settings` Backup policy; network Sync staging remains blocked pending a real API environment.


## سیاست Backup برای app_settings — D-022

- مالکیت منطقی D-016 اکنون در مسیر portable Backup نیز اجرا می‌شود: فقط `currencyLabel`، `reminders` و `advertisingCategoryId` انتقال می‌یابند؛ theme/digit/date/density/font/notifications/onboarding و default account/category روی دستگاه مقصد می‌مانند.
- Replace local defaults را بر اساس نام حساب و نوع+نام دسته به داده واردشده نگاشت می‌کند؛ Merge شناسه‌های محلی را حفظ می‌کند. نبود معادل در Replace به null منتهی می‌شود.
- schema v3، پذیرش legacy v1/v2، هشدار عدم اعمال تنظیمات محلی legacy و تست‌های round-trip/merge در PR پیاده‌سازی شده‌اند.

- Implementation evidence: PR #192 merged as `d16bfde4dad853b0922095d2149d1be0e95cee2e`; Shared Validation run #881 (`50740029838`) succeeded on PR head `44818dd606a486f903647ce3d58e8b688976f67c`, including TypeScript, ESLint, Unit/Integration, architecture/database/service/form/UI audits, Browser E2E, production Web/PWA build and CSP Report-Only/enforced verification.


## Sync implementation update — 2026-12-26

- `sync/workspace-client.ts` adds the protocol-v2 generic transport for all 21 business entities, with explicit per-Workspace/device opt-in, bounded Push/Pull, base-revision handling, retry backoff, local conflict preservation and Workspace collision quarantine.
- `AccountSync.tsx` is wired to generic Workspace Push/Pull, explicit bootstrap, full Snapshot restore and all-entity conflict resolution; Notes-only transport is no longer the sole UI path.
- Generic Snapshot, local tombstone ledger and strict legacy contact-to-Customer read projection are implemented on the feature branch. Server per-device tombstone acknowledgement/retention and multi-device acceptance remain incomplete. No tests/CI were run, and Production Sync remains disabled.


## تکمیل مسیر محلی Tombstone — 2026-12-26

- حذف نرم Workspace-scoped از مسیر command، Tombstone محلی را در همان transaction ثبت می‌کند؛ وقتی Sync consent خاموش است نیز حذف محلی برای bootstrap آینده علامت‌گذاری می‌شود.
- Push موفق، revision و زمان acknowledgement را ثبت می‌کند؛ Push موفق Restore ورودی ledger را حذف می‌کند.
- Pull و Snapshot نیز Tombstoneهای مشاهده‌شده از سرور را با ledger محلی هماهنگ می‌کنند؛ رکورد دامنه‌ای حذف‌شده همچنان به‌صورت soft-deleted باقی می‌ماند.
- هیچ مسیر hard-delete، retention pruning، cron یا purge اضافه نشده است.
- acknowledgement مستقل به‌ازای هر device، سیاست نگهداری سروری و پذیرش چنددستگاهی همچنان باز هستند؛ بنابراین این گام به‌معنی تکمیل lifecycle توزیع‌شده Tombstone نیست.

## Legacy contact compatibility — 2026-12-26

- `registry.ts::normalizeIncomingSyncEntity` maps legacy server `contact` records to canonical `customer` during generic Pull and Snapshot restore only.
- It accepts a bounded alias set and rejects unknown fields, conflicting names/aliases, malformed references, incompatible value types and missing required name/timestamp data.
- Existing local Customer ID collisions are preserved as manual-remap conflicts; duplicate canonical identities in a Snapshot fail closed.
- No server-side write, SQL migration, local bulk conversion, data deletion or hard-delete path is introduced.