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

### هشت helper با context مختلط

- `db/defaults.ts::ensureDefaultsInTransaction`: چهار write روی categories، advertising_channels، accounts و app_settings. نام و قرارداد تابع انتظار اجرای درون تراکنش دارد؛ mixed بودن ناشی از export/potential external entrypoint است و باید callsiteها/قرارداد بررسی شوند.
- `services/base.ts::logActivity`: یک write تک‌جدولی؛ helper عمومی است و می‌تواند در تراکنش فراخواننده یا مستقل اجرا شود.
- `services/reminders.ts::createReminder`، `syncRelativeReminders` و `syncPlanReminder`: چند مسیر transaction-scoped شناخته شده‌اند؛ export شدن helperها سبب طبقه‌بندی محافظه‌کارانه mixed شده است. تمام callsiteها باید با ماتریس سرویس تطبیق داده شوند.
- `services/content.ts` و `services/crm.ts` دارای writeهای transitive مشخص‌شده در خروجی هستند؛ این موارد به‌عنوان evidence مسیر helper ثبت می‌شوند، نه ایراد مستقل.

### هجده write خارج از ریشه تراکنش

- `db/seed.ts`: پنج write در seed نمایشی.
- `services/backup.ts::recordBackupExport`: یک write در backup_history پس از export؛ تک‌جدولی و مورد انتظار.
- `services/growth.ts::createGrowthGoal`: یک write تک‌جدولی.
- `services/notificationState.ts::markNotificationsRead`: یک write محلی به notification_state.
- `services/obligations.ts::setObligationCancelled` و `setPlanCancelled`: هرکدام write تک‌جدولی؛ در بررسی فعلی bug چندجدولی اثبات نشده است.
- `sync/notes-client.ts`: دو write به sync_state و سه update به sync_outbox.
- `sync/snapshot-client.ts`: سه عملیات روی snapshot_staging.
- خارج بودن از transaction به‌تنهایی bug نیست؛ هر مسیر باید با invariant دامنه و atomicity موردنیاز سنجیده شود.

## یافته‌های مهم و محدودیت‌ها

1. تمام ۷۵ مورد unknown در تست‌ها قرار دارند؛ هیچ production write site در این دسته نیست.
2. شش write اضافی نسبت به ممیزی قبلی به دلیل dynamic table aliases کشف شده‌اند؛ این اختلاف به‌عنوان پوشش بهتر تحلیل ثبت می‌شود، نه تغییر رفتار.
3. گزارش static است و dynamic dispatch، invocation خارجی، callbackهای framework/Promise و semantics زمان اجرای Dexie را کامل اثبات نمی‌کند.
4. `mixed` فقط نشان‌دهنده reachability بالقوه از دو نوع root است؛ اجرای واقعی helper در هر دو زمینه باید از callsite و قرارداد بررسی شود.
5. `outside` نیز به‌تنهایی نقص اتمیک بودن را ثابت نمی‌کند؛ writeهای تک‌جدولی، seed، backup history و state/staging داخلی Sync می‌توانند عمداً مستقل باشند.
6. کد Sync در مخزن وجود دارد، اما Sync شبکه‌ای همچنان خاموش است؛ به‌دلیل نبود API آزمایشی، هیچ مسیر Sync فعال یا تغییر داده نشد.

## اقدام‌های باز KAN-16

- triage دستی هشت helper mixed و هجده outside write در ماتریس ownership؛ ثبت callsite، جدول، invariant و دلیل transaction boundary.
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
