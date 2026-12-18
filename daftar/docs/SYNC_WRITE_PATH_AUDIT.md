# ممیزی مسیرهای نوشتن داده برای اتصال Outbox

- تاریخ ممیزی اولیه: 2026-12-07؛ بازتطبیق فنی: PR #109 در 2026-12-19
- شاخه پیاده‌سازی: `feature/complete-notes-outbox-sync-2026-12`
- مبنای قبل از تغییر: `598a3e5849ffc53c9de84b0238892e5e783f1956`
- گزارش AST/DB access: `EXECUTION_STAGE_01_2026-12-13.md`
- وضعیت: مسیرهای اصلی Notes به Outbox متصل شده‌اند؛ سایر Serviceها عمداً خارج از پایلوت باقی مانده‌اند
- اسناد مرتبط: `SYNC_ENTITY_MATRIX.md`، `SYNC_PROTOCOL.md`

## نتیجه اصلی

نوشتن داده در برنامه فعلی از چندین Service و چند مسیر مستقیم Dexie انجام می‌شود. بنابراین Outbox را نمی‌توان با افزودن یک تابع به `db()` یا فقط با اصلاح یک Service به‌صورت کامل و امن فعال کرد.

در بررسی ایستای فایل‌های اصلی Service، این تعداد فراخوانی نوشتن مستقیم Dexie مشاهده شد. این اعداد شمارش فراخوانی‌های قابل مشاهده در فایل هستند، نه شمارش تمام تغییرات runtime؛ helperهای مشترک و مسیرهای خارج از این فایل‌ها جداگانه بررسی می‌شوند.

| فایل | فراخوانی مستقیم نوشتن مشاهده‌شده | خطر/ملاحظه |
|---|---:|---|
| `content.ts` | 11 | ایده، ابزار AI، یادداشت؛ تبدیل ایده به پروژه/تسک در فایل projects است. |
| `crm.ts` | 22 | تبدیل Lead به Customer، انتقال ارتباط‌ها و پیگیری‌ها، تغییر چندجدولی. |
| `finance.ts` | 10 | تراکنش، soft-delete/restore، حساب و حذف حساب؛ حساس مالی. |
| `obligations.ts` | 10 | ایجاد طرح و اقساط، بازسازی اقساط و حفظ ارجاع تراکنش‌ها. |
| `projects.ts` | 12 | پروژه/تسک، تکمیل و تغییر وضعیت؛ تبدیل ایده در مسیر content/projects. |
| `growth.ts` | 11 | ساخت occurrence گروهی، تغییر موعد فعالیت، undo با حذف فیزیکی. |
| `marketing.ts` | 5 | حذف فیزیکی کانال تبلیغاتی و تغییر کمپین. |
| `reminders.ts` | 13 | محتوای مشترک یادآوری در کنار notifiedAt و snooze که سیاست متفاوت دارند. |
| `trash.ts` | 10 | restore، purge و پاک‌سازی روابط چندجدولی. |
| `settings.ts` | 7 | تنظیمات ترکیبی، CRUD دسته و مرتب‌سازی. |

## مسیرهای خارج از Serviceهای بالا

- `db/defaults.ts`: ایجاد دسته‌ها، کانال‌ها، حساب‌ها و app_settings با UUIDهای محلی؛ نباید به‌صورت عملیات کاربر وارد Outbox شود.
- `services/backup.ts`: import کامل/merge و wipe مستقیم چند جدول را تغییر می‌دهد؛ پس از فعال شدن Sync، import باید به bootstrap/import session یا command کنترل‌شده تبدیل شود. نباید هر ردیف backup به‌طور کورکورانه به‌عنوان CRUD مستقل وارد Outbox شود.
- `services/base.ts`: `logActivity` رکورد محلی activity_log می‌سازد؛ در مدل نهایی، audit معتبر از سرور تولید می‌شود و این مسیر نباید رخداد جعلی قابل اعتماد بسازد.
- seed/demo: داده‌های demo باید از هر مسیر Sync خارج بمانند.
- `notification_state`: device-local است و نباید به Outbox برود.
- مسیرهای دیگر مانند تنظیم وضعیت اعلان، snapshot و backup history محلی باقی می‌مانند.

## تصمیم معماری برای اتصال Outbox

### راهکار انتخابی: command/repository صریح، نه Dexie global hook

Dexie hooks سراسری برای این پروژه راهکار پیش‌فرض نیستند؛ چون:
- بسیاری از عملیات چندجدولی با transaction صریح انجام می‌شوند.
- یک command ممکن است چند جدول و چند رابطه را با هم تغییر دهد.
- تغییرات remote هنگام Pull نباید دوباره Outbox بسازند.
- عملیات مشتق‌شده مثل بازسازی اقساط یا تبدیل Lead به Customer باید یک command واحد باشند، نه مجموعه‌ای از رویدادهای ردیفی بی‌ارتباط.
- backup/restore و defaults معنای متفاوتی از عملیات کاربر دارند.

بنابراین:
1. ابتدا helperهای transaction-aware برای ثبت command و رکوردهای محلی طراحی می‌شوند.
2. هر Service mutation به command دامنه‌ای مشخص نگاشت می‌شود.
3. تغییر رکورد و Outbox در همان transaction Dexie نوشته می‌شوند.
4. `applyRemote` از مسیر mutation محلی جدا می‌ماند و Outbox تولید نمی‌کند.
5. commandهای چندجدولی Outbox واحد و payload دامنه‌ای دارند.
6. عملیات local-only، defaults، demo، اعلان دستگاه و backup metadata هیچ command Sync تولید نمی‌کنند.

## ترتیب اتصال Serviceها

1. **Notes pilot — پیاده‌سازی در PR #109:** ایجاد/ویرایش/pin، حذف نرم و Restore یادداشت بدون فایل پیوست به Outbox متصل شده‌اند. تغییر محلی و Outbox اتمیک‌اند؛ بدون رضایت صریح، نوشتن محلی باقی می‌ماند. نسخه سرور ذخیره می‌شود و Pull از بازنویسی یادداشت دارای عملیات pending/blocked جلوگیری می‌کند. تست rollback، ترتیب revision و حفظ snapshot تعارض اضافه شده است.
2. **Ideas / AI tools:** موجودیت‌های کم‌خطر با روابط اختیاری و بدون داده مالی.
3. **Tasks / Projects:** تغییر وضعیت، ترتیب، تبدیل ایده و رابطه‌های چندگانه.
4. **CRM:** تبدیل Lead، ارتباط‌ها و پیگیری‌ها به‌صورت commandهای چندجدولی.
5. **Reminders / Growth:** جداسازی وضعیت معنایی از زمان‌بندی اعلان و عملیات رخداد.
6. **Finance / Obligations:** آخر از همه، پس از قرارداد server-side و تست‌های اتمیک و idempotency.
7. **Trash / Backup / Restore:** tombstone، purge، bootstrap و بازیابی به‌عنوان workflow مستقل.

## معیار پذیرش هر Service پیش از اتصال به API

- تمام مسیرهای add/update/delete/bulk/restore پوشش داده شده باشند.
- command در transaction واحد با تغییر محلی نوشته شود.
- crash قبل از commit، نه داده و نه Outbox باقی بگذارد.
- retry همان operation_id را حفظ کند.
- عملیات remote به‌صورت echo دوباره وارد Outbox نشود.
- وابستگی‌های والد/فرزند و ترتیب عملیات مشخص باشد.
- تست‌های موجود دامنه بدون تغییر رفتار کاربر عبور کنند.

## وضعیت فعلی

## وضعیت فعلی — پس از PR #109

- `content.ts`: `createNote`, `updateNote` و `toggleNotePinned` از helper اتمیک `executeLocalCommandForEnabledWorkspace` استفاده می‌کنند.
- `trash.ts`: soft-delete و Restore یادداشت نیز به همان مسیر متصل‌اند؛ purge فیزیکی عمداً Sync نمی‌شود.
- helper فقط وقتی دقیقاً یک workspace دارای رضایت فعال باشد Outbox می‌سازد. در نبود رضایت، همان mutation در transaction محلی انجام می‌شود؛ بیش از یک workspace فعال با خطای صریح رد می‌شود تا داده میان workspaceها نشت نکند.
- payload از نتیجه نهایی mutation ساخته می‌شود؛ Outbox insert و تغییر business row در transaction واحد هستند.
- `Note.serverRevision` نسخه آخر پذیرفته/اعمال‌شده را نگه می‌دارد. Pushهای پشت‌سرهم برای یک Note از revision تازه‌شده استفاده می‌کنند.
- Pull در حضور عملیات محلی pending/blocked، رکورد محلی را بازنویسی نمی‌کند. اگر عملیات blocked باشد، snapshot دریافتی سرور در `sync_conflicts.remoteSnapshot` نگهداری می‌شود و cursor همراه transaction جلو می‌رود.
- تست‌ها مسیرهای create/update/pin/delete/restore، rollback Outbox، ترتیب revision و جلوگیری از overwrite را پوشش می‌دهند.
- UI وب حساب/رضایت در PR جاری اضافه شده اما پشت feature flag خاموش و نیازمند API هم‌مبدأ HTTPS است؛ نشست فقط حافظه‌ای است. Native UI تا تکمیل OS secure storage و مجوز شبکه غیرفعال است. این به معنی فعال بودن Sync عمومی نیست: Web HttpOnly refresh + CSRF، native Keychain/Keystore، حذف حساب/retention، conflict resolution UI، bootstrap داده‌های محلی و آزمون واقعی دو دستگاه باقی‌اند.
- داده محلی هنوز workspace-partitioned نیست؛ به همین دلیل چند workspace opt-in هم‌زمان مجاز نیست.
- Ideas، AI tools، Tasks، Projects، CRM، Finance، Reminders، Growth، Backup و سایر سرویس‌ها به Outbox متصل نشده‌اند و باید طبق ترتیب همین سند جداگانه بررسی شوند.
- هیچ migration یا deployment روی cPanel انجام نشده است.
