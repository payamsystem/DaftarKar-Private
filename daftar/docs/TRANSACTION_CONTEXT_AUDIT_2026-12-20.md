# ممیزی بین‌رویه‌ای محدوده تراکنش دیتابیس — 2026-12-20

## وضعیت و مبنا

- PR #176 با squash در main ادغام شد: https://github.com/payamsystem/DaftarKar-Private/pull/176
- commit ادغام: `e5a5a3159244a1838faa55e9d749846ccc839a71`
- head بررسی‌شده PR: `10e629921d63033f30edd231df1051b33ebfddb8`
- Shared Validation، SBOM و Dependency Security Audit روی همان head همگی موفق شدند.
- Shared Validation شامل TypeScript، ESLint، unit/integration و coverage، architecture/database audit، دو audit تراکنش/سرویس، native config، Browser E2E، CSP Report-Only/enforced preview و build/inventory وب/PWA بود.
- این مرحله فقط تحلیل ایستا و تست ابزار ممیزی است؛ هیچ رفتار runtime، schema، migration، dependency یا lockfile تغییر نکرد.

## روش

اسکریپت `scripts/audit-transaction-context.mjs` با TypeScript Compiler API، function nodes و call graph محلی را استخراج می‌کند. ریشه‌های callbackهای Dexie transaction و entrypointهای بالقوه غیرتراکنشی را دنبال می‌کند؛ callbackهایی را که به‌صورت reference یا property در object argument پاس داده شده‌اند نیز در الگوی قابل‌شناسایی پوشش می‌دهد. مسیر writeهای Dexie از زنجیره query/collection تا جدول مبدأ ردیابی می‌شوند.

تست‌های pure در `scripts/transaction-context-utils.test.mjs` انتشار چندلایه context، چرخه call graph، مسیر mixed و تابع unreachable را بررسی می‌کنند. CI خروجی JSON را به‌عنوان Artifact هفت‌روزه نگه می‌دارد. فرمان محلی/CI: `npm run audit:transactions`.

## نتایج Artifact واقعی PR #176

| شاخص | نتیجه |
|---|---:|
| فایل‌های TS/TSX | ۱۸۰ |
| function nodes | ۳۵۷۰ |
| ریشه‌های تراکنش | ۱۱۰ |
| ریشه‌های بالقوه غیرتراکنشی | ۴۹۹ |
| یال‌های call graph | ۴۳۲۴ |
| write sites شناسایی‌شده | ۲۴۳ |
| خطاهای parse | ۰ |

### طبقه‌بندی write sites

| زمینه | تعداد | تفسیر |
|---|---:|---|
| lexical | ۱۳۵ | write در محدوده lexical callback تراکنش تشخیص داده شده است. |
| transitive | ۷ | write از helperهای قابل‌دسترسی از ریشه تراکنش فراخوانی می‌شود. |
| mixed | ۸ | هم مسیر تراکنشی و هم entrypoint بالقوه بیرون تراکنش شناسایی شده؛ اجرای واقعی در هر دو مسیر اثبات نشده است. |
| outside | ۱۸ | از ریشه‌های شناخته‌شده تراکنشی قابل‌دسترسی نیست و در مسیر غیرتراکنشی/ماژول‌اسکوپ طبقه‌بندی شده است. |
| unknown | ۷۵ | در graph شناخته‌شده reachable نیست؛ نباید outside تلقی شود. همه موارد این دسته در تست‌ها هستند و هیچ production write site نامشخص باقی نمانده است. |

## تطبیق با ممیزی Database Access

ممیزی قبلی ۲۳۷ write site گزارش کرده بود. تحلیل جدید ۲۴۳ مورد را شناسایی کرد؛ شش مورد اضافه از aliasهای پویا در `services/backup.ts` و `services/trash.ts` به دست آمده‌اند. هیچ‌یک از ۲۳۷ مورد قبلی در خروجی جدید جا نیفتاده است.

## موارد نیازمند triage دستی

### triage callsiteهای helperهای mixed — بازبینی سورس main پس از PR #176

**نتیجه فعلی: هیچ نقص transaction boundary در این helperها از شواهد بررسی‌شده اثبات نشد؛ طبقه‌بندی mixed عمدتاً محافظه‌کارانه و ناشی از export بودن تابع است.**

- `db/defaults.ts::ensureDefaultsInTransaction`: چهار write روی categories، advertising_channels، accounts و app_settings. تمام callsiteهای production پیدا شده‌اند: `ensureDefaults()` که transaction خودش را با هر چهار جدول باز می‌کند؛ `importBackup()` که آن را داخل transaction شامل `BACKUP_TABLES` فراخوانی می‌کند؛ و `wipeAllData()` که آن را داخل transaction شامل `DATA_TABLES` اجرا می‌کند. قرارداد خود تابع نیز صریحاً مسئولیت scope را بر عهده caller می‌گذارد. mixed به‌دلیل exported بودن helper است؛ callsiteهای شناخته‌شده رعایت قرارداد را نشان می‌دهند.
- `services/base.ts::logActivity`: write تک‌جدولی به activity_log است. callsiteهای مرورشده در create/updateهای CRM، Project/Task، Finance، Obligations، Content و Trash در transactionهای aggregate قرار دارند و جدول activity_log در scope آن‌ها وجود دارد. تابع به‌عنوان helper داخلی مشترک export شده؛ هیچ callsite production مستقل و خارج از transaction در نمونه‌های بررسی‌شده پیدا نشد.
- `services/reminders.ts::createReminder`: write تک‌جدولی به reminders است. مسیرهای مستقیم UI/seed آن را به‌عنوان ایجاد یک Reminder مستقل فراخوانی می‌کنند؛ مسیر `setEntityReminder` نیز آن را در transaction شامل reminders اجرا می‌کند. مستقل بودن write تک‌جدولی با قرارداد فعلی سازگار است و به‌تنهایی نیازمند transaction چندجدولی نیست.
- `syncRelativeReminders`: callsiteهای فعلی در `updateProject`، `updateTask`، `updateObligation` و `snoozeTask` داخل transactionهای والد قرار دارند؛ scopeهای مربوطه reminders را شامل می‌شوند. حلقه چندردیفی آن خارج از این callsiteهای شناخته‌شده نباید به‌صورت مستقل استفاده شود؛ این محدودیت باید در قرارداد Service حفظ شود.
- `syncPlanReminder`: callsiteهای فعلی در `updateInstallmentPlan`، `updateInstallmentDueDate`، `payInstallment` و مسیر restore تراکنش/قسط، در transactionهای والد شامل installments، transactions و reminders اجرا می‌شوند. export مجدد آن از obligations برای مصرف finance است؛ callsite شناخته‌شده خارج از transaction مشاهده نشد.
- در نتیجه، mixed بودن این helperها اثبات‌کننده اجرای واقعی بیرون transaction نیست. فعلاً حذف/تغییر API آن‌ها توجیه ندارد؛ باید قرارداد و تست‌های regression حفظ شود و هر callsite جدید خارج از scope بازبینی شود.

### writeهای transitive

Writeهای transitive در `services/content.ts` و `services/crm.ts` مسیرهای helper داخل aggregate transaction را نشان می‌دهند؛ آن‌ها به‌خودی‌خود ایراد مستقل نیستند و با تست‌های rollback/purge قبلی پوشش داده می‌شوند.

### هجده write خارج از ریشه تراکنش

- `db/seed.ts`: پنج write در seed نمایشی.
- `services/backup.ts::recordBackupExport`: یک write در backup_history پس از export؛ تک‌جدولی و مورد انتظار.
- `services/growth.ts::createGrowthGoal`: یک write تک‌جدولی.
- `services/notificationState.ts::markNotificationsRead`: یک write محلی به notification_state.
- `services/obligations.ts::setObligationCancelled` و `setPlanCancelled`: هرکدام write تک‌جدولی؛ در بررسی فعلی bug چندجدولی اثبات نشده است.
- `sync/notes-client.ts`: دو write به sync_state و سه update به sync_outbox.
- `sync/snapshot-client.ts`: سه عملیات روی snapshot_staging.
- خارج بودن از transaction به‌تنهایی bug نیست؛ هر مسیر باید با invariant دامنه و atomicity موردنیاز سنجیده شود.

## triage دستی ۱۸ write خارج از ریشه تراکنش — 2026-12-20

**نتیجه: برای writeهای غیر Sync، نقص چندجدولی/اتمیک از شواهد بررسی‌شده به دست نیامد. هشت write مرتبط با Sync عمداً تا پذیرش staging واقعی دست‌نخورده می‌مانند.**

| گروه | تعداد | نتیجه بررسی |
|---|---:|---|
| `db/seed.ts` | ۵ | یک bulkAdd برای growth_occurrences و چهار ایجاد Reminder در seed نمایشی؛ مسیر داده نمایشی و جدا از داده واقعی کاربر است. اتمیک بودن کل seed هدف این audit نیست. |
| `backup_history` | ۱ | `recordBackupExport` پس از تأیید آغاز ذخیره/دانلود، یک رکورد history می‌نویسد؛ تک‌جدولی و مستقل از payload Backup. |
| `growth_goals` | ۱ | `createGrowthGoal` فقط یک ردیف در یک جدول ایجاد می‌کند؛ write چندجدولی یا reference جدید ندارد. |
| `notification_state` | ۱ | `markNotificationsRead` یک bulkPut فقط روی جدول محلی device-local انجام می‌دهد؛ جدول از portable Backup خارج است و در Reset محلی باقی می‌ماند/طبق سیاست فعلی پاک می‌شود. |
| cancellation flags | ۲ | `setObligationCancelled` و `setPlanCancelled` هرکدام فقط یک فیلد در یک جدول را update می‌کنند. `reminderLinkGuard` برای obligation دارای cancelledAt و plan دارای cancelledAt، Reminder مرتبط را غیرفعال می‌کند؛ بنابراین side-effect چندجدولی لازم نیست. |
| Notes Sync state/outbox | ۵ | دو write به `sync_state` برای enable/disable و سه update تک‌جدولی `sync_outbox` در مسیرهای وضعیت/خطا/retry. این مسیرها تا وجود API staging و پذیرش واقعی بررسی عملیاتی نمی‌شوند؛ Sync شبکه‌ای خاموش است. |
| Snapshot staging | ۳ | پاک‌سازی staging قدیمی، bulkPut صفحه‌های دریافتی و cleanup نهایی فقط روی `snapshot_staging` هستند. این جدول موقت است؛ جایگزینی داده زنده در transaction جداگانه شامل notes، sync_state، sync_outbox، sync_conflicts، sync_tombstones و snapshot_staging انجام می‌شود. پذیرش واقعی Snapshot همچنان نیازمند staging است. |

### شواهد و مرز نتیجه‌گیری

- در `domain/links.ts::reminderLinkGuard`، Reminder مربوط به obligation لغوشده با `cancelledAt` و plan لغوشده با `cancelledAt` یا نبود قسط باز، از خروجی حذف می‌شود.
- writeهای Sync خارج از transaction به معنی فعال بودن Sync نیستند؛ مسیرهای Notes/Snapshot در کد وجود دارند اما feature flag شبکه خاموش است. بدون API آزمایشی، هیچ اصلاح یا فعال‌سازی روی این مسیرها انجام نمی‌شود.
- `snapshot_staging` از داده زنده جداست؛ page staging قبل از commit جایگزینی انجام می‌شود و پاک‌سازی/تخلیه نهایی نیز فقط staging را لمس می‌کند. transaction اصلی تعویض Workspace atomic باقی می‌ماند.
- این triage بررسی static callsites و semantics موجود است؛ معادل آزمون API staging، دو دستگاه واقعی یا fault injection عملیاتی نیست.

## یافته‌های مهم و محدودیت‌ها

1. تمام ۷۵ مورد unknown در تست‌ها قرار دارند؛ هیچ production write site در این دسته نیست.
2. شش write اضافی نسبت به ممیزی قبلی به دلیل dynamic table aliases کشف شده‌اند؛ این اختلاف به‌عنوان پوشش بهتر تحلیل ثبت می‌شود، نه تغییر رفتار.
3. گزارش static است و dynamic dispatch، invocation خارجی، callbackهای framework/Promise و semantics زمان اجرای Dexie را کامل اثبات نمی‌کند.
4. `mixed` فقط نشان‌دهنده reachability بالقوه از دو نوع root است؛ اجرای واقعی helper در هر دو زمینه باید از callsite و قرارداد بررسی شود.
5. `outside` نیز به‌تنهایی نقص اتمیک بودن را ثابت نمی‌کند؛ writeهای تک‌جدولی، seed، backup history و state/staging داخلی Sync می‌توانند عمداً مستقل باشند.
6. کد Sync در مخزن وجود دارد، اما Sync شبکه‌ای همچنان خاموش است؛ به‌دلیل نبود API آزمایشی، هیچ مسیر Sync فعال یا تغییر داده نشد.

## اقدام‌های باز KAN-16

- triage اولیه هشت helper mixed و هجده outside write انجام و در همین گزارش ثبت شد؛ follow-up مسیرهای Sync به API staging واقعی موکول است و قرارداد helperها باید در callsiteهای آینده حفظ شود.
- تکمیل ماتریس FK و rollback برای تمام عملیات‌های پرریسک purge/restore و تطبیق آن با تست‌های موجود.
- تطبیق ۳۱ جدول با read consumerهای UI، writerها، Service exports/callsites، transaction scope، Backup، Reset و Sync.
- بررسی candidateهای بدون callsite در گزارش Service Call Graph با جست‌وجوی dynamic/runtime و مصرف‌کننده‌های بیرون `src`؛ حذف بدون اثبات ممنوع.
- بررسی race و partial-save در MA-01..MA-03 و F2-08؛ افزودن regression test و اصلاح جامع فقط در صورت اثبات نقص.
- KAN-16 تا تکمیل همه معیارهای پذیرش باز و In Progress می‌ماند؛ پس از آن KAN-32 طبق ADR آغاز می‌شود.

## دامنه‌ای که عمداً انجام نشد

- هیچ schema migration، release build، tag، Release، deploy یا تغییر در دانلود عمومی GitHub Releases انجام نشد.
- هیچ فروشگاه یا مسیر submission/metadata/signing تغییر نکرد.
- هیچ Sync شبکه‌ای فعال نشد؛ `VITE_ENABLE_SYNC_ACCOUNT_UI=false` باقی می‌ماند.
- هیچ تست دستی دستگاه یا staging واقعی از این ممیزی استنتاج نمی‌شود.


## تکمیل پوشش purge ویژه — PR #178 و #179 (2026-12-20)

- PR #178: آزمون مستقل FK برای روابط customers/projects/leads/obligations/advertising_campaigns/ideas/tasks؛ رفتار detach و حذف orphanهای CRM را مستقل از map داخلی `REFERENCES` assert می‌کند.
- PR #179: آزمون purge طرح اقساط با حفظ تراکنش و detach قسط؛ failure injection هنگام حذف installment و اثبات rollback طرح/اقساط/FK تراکنش/Reminder؛ purge فعالیت رشد و حذف occurrenceها و Reminder.
- هر دو PR با squash ادغام شده‌اند و Shared Validation کامل سبز است. این شواهد، پوشش چند مسیر پرریسک را افزایش می‌دهد اما اثبات نمی‌کند همه purgeهای چندجدولی و تمام failure pointها پوشش یافته‌اند.
- KAN-16 تا تکمیل ماتریس تمام FKها، UI/Service consumerها و بررسی dynamic/runtime references باز می‌ماند.
