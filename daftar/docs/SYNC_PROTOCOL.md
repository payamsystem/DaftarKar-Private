# قرارداد پیشنهادی پروتکل Sync برای DaftarKar

- وضعیت: طراحی پیشنهادی؛ هنوز API یا دیتابیس سرور پیاده‌سازی نشده
- تاریخ: 2026-12-07
- شاخه: development
- اسناد مرتبط: `ARCHITECTURE_SYNC.md`، `SYNC_ENTITY_MATRIX.md`، `SYNC_SCOPE_AND_PLATFORM_AUDIT.md`

هدف این قرارداد آن است که پیاده‌سازی کلاینت، PHP API و MySQL هر سه از یک رفتار واحد پیروی کنند. این سند پیش از کدنویسی باید با ماتریس داده‌ها و محدودیت واقعی cPanel تطبیق داده شود.

## 1. اصول غیرقابل مذاکره

1. **Local-first:** ثبت و ویرایش داده اصلی بدون اینترنت ممکن باشد.
2. **Outbox اتمیک:** تغییر رکورد و ثبت عملیات Sync در یک تراکنش Dexie انجام شود؛ یا هر دو ثبت شوند یا هیچ‌کدام.
3. **Server-authoritative:** مجوز، مالکیت workspace، revision، قواعد مالی و ترتیب نهایی تغییرات را سرور تعیین می‌کند.
4. **Idempotency:** ارسال دوباره یک عملیات به‌علت timeout یا قطع شبکه نباید اثر آن را دوباره اعمال کند.
5. **Cursor امن:** cursor فقط پس از اعمال کامل و موفق تمام تغییرات دریافت‌شده جلو می‌رود.
6. **No silent conflict:** تعارض مالی یا تعارض ویرایش هم‌زمان بدون اطلاع کاربر overwrite نمی‌شود.
7. **No permanent worker:** backend با درخواست‌های کوتاه PHP و MySQL اجرا می‌شود؛ Node daemon یا WebSocket دائمی لازم نیست.
8. **Versioned contract:** API، payloadها و schema محلی/سرور نسخه‌گذاری می‌شوند.

## 2. هویت و مجوز

### 2.1 موجودیت‌های هویتی سمت سرور

- `users`: حساب کاربر؛ شناسه UUID، ایمیل نرمال‌شده و یکتا، password_hash، وضعیت و زمان‌ها.
- `workspaces`: فضای کاری با مالک مشخص.
- `workspace_members`: عضویت و نقش کاربر در workspace؛ برای نسخه نخست می‌تواند فقط مالک باشد، اما ساختار چندعضوی از ابتدا حفظ شود.
- `devices`: دستگاه ثبت‌شده، platform، app_version، آخرین فعالیت و زمان لغو دسترسی.
- `auth_sessions`: نشست‌های قابل چرخش و ابطال، متصل به کاربر و دستگاه.

### 2.2 قواعد امنیت هویت

- `device_id` شناسه دستگاه است، نه مدرک احراز هویت؛ سرور آن را به نشست احراز‌شده متصل می‌کند.
- کلاینت مجاز نیست با ارسال `user_id` یا `workspace_id` دلخواه، مالکیت ایجاد کند. workspace مجاز از عضویت احراز‌شده استخراج و کنترل می‌شود.
- هر endpoint باید عضویت و نقش کاربر را جداگانه بررسی کند.
- access token کوتاه‌عمر و refresh session قابل rotation/revocation باشد.
- refresh token خام ذخیره نمی‌شود؛ فقط hash آن در دیتابیس می‌ماند.
- Web باید نشست امن cookie-based با HttpOnly/Secure/SameSite و محافظت CSRF متناسب داشته باشد.
- Native باید اسرار را در Keychain/Keystore یا adapter امن سیستم‌عامل نگه دارد؛ نه localStorage یا IndexedDB.
- خروج از حساب باید نشست همان دستگاه را باطل کند؛ کاربر بتواند دستگاه گم‌شده را از حساب لغو کند.

روش ورود پیشنهادی نسخه اول: ایمیل و گذرواژه، بدون وابستگی به ورود با شبکه اجتماعی. ارسال ایمیل تأیید/بازیابی به پیکربندی SMTP واقعی هاست وابسته است و باید پیش از انتشار بررسی شود.

## 3. مدل داده Sync در کلاینت

### 3.1 metadata رکوردها

برای رکوردهای Workspace-shared، نسخه سرور مستقل از زمان دستگاه نگهداری می‌شود:

- `serverRevision`: آخرین revision تأییدشده سرور برای آن رکورد.
- `updatedAt`: زمان نمایشی/اطلاعاتی؛ معیار قطعی ترتیب یا حل تعارض نیست.
- `deletedAt`: وضعیت حذف معنایی؛ حذف باید عملیات Sync و tombstone داشته باشد.

رکورد جدید محلی تا زمان پذیرش سرور `serverRevision = 0` دارد. revision پس از هر پذیرش سمت سرور افزایش می‌یابد. تغییرات device-local این metadata را دریافت نمی‌کنند.

### 3.2 جدول‌های محلی پیشنهادی

- `sync_meta`: device_id، workspace_id فعال، cursor هر workspace، آخرین Sync موفق، نسخه قرارداد و وضعیت bootstrap.
- `sync_outbox`: operation_id، command_type، entity references، base revisions، payload، ترتیب، attempts، retry_after و آخرین خطای امن.
- `sync_conflicts`: عملیات متعارض، نسخه محلی، snapshot سرور، نوع تعارض و وضعیت حل.
- `sync_tombstones`: metadata حذف‌های دریافت‌شده/محلی تا وقتی پاک‌سازی امن مجاز شود.

Outbox وضعیت پایدار `inflight` دائمی نداشته باشد؛ اگر برنامه وسط ارسال بسته شد، عملیات در شروع بعدی دوباره قابل ارسال است. سرور idempotency را تضمین می‌کند.

### 3.3 چند workspace در یک دستگاه

مدل سرور از چند workspace پشتیبانی می‌کند. در کلاینت باید داده workspaceها کاملاً از هم جدا بماند. پیشنهاد اولیه، نگهداری دیتابیس محلی جدا برای هر workspace است تا تمام queryهای فعلی مجبور به افزودن فیلتر workspace نشوند؛ اما نام‌گذاری DB، مهاجرت دیتابیس قدیمی `daftar` و جابه‌جایی امن workspace باید قبل از migration نهایی بررسی شود.

## 4. قالب عملیات Outbox

کلاینت به‌جای ارسال patch خام جدول، command دامنه‌ای ارسال می‌کند. نمونه envelope مفهومی:

```json
{
  "operation_id": "uuid",
  "device_id": "uuid",
  "command": "finance.transaction.create",
  "entity_type": "transaction",
  "entity_id": "uuid",
  "base_revisions": {
    "account": 4,
    "obligation": 2
  },
  "schema_version": 1,
  "payload": {},
  "client_created_at": "2026-12-07T12:00:00.000Z"
}
```

- `operation_id` برای هر عملیات یکتا و در retry ثابت می‌ماند.
- `client_created_at` فقط برای عیب‌یابی است؛ ساعت دستگاه مبنای ترتیب سرور نیست.
- payload با schema نسخه‌دار و allowlist فیلدها اعتبارسنجی می‌شود.
- command چندرکوردی، مثل پرداخت، تبدیل Lead به Customer یا ایجاد طرح اقساط، یک عملیات اتمیک است.
- عملیات وابسته به هم باید ترتیب و dependency مشخص داشته باشند؛ عملیات فرزند پیش از ایجاد والد ارسال نمی‌شود.

## 5. قرارداد Push

مسیر پیشنهادی:

`POST /api/v1/workspaces/{workspace_id}/sync/push`

درخواست شامل batch محدود از عملیات مرتب‌شده است. محدودیت اولیه پیشنهادی: حداکثر 50 عملیات در هر درخواست و سقف اندازه payload قابل تنظیم سمت سرور؛ عدد نهایی پس از بررسی محدودیت PHP هاست تثبیت می‌شود.

برای هر operation، سرور در transaction دیتابیس:

1. نشست، دستگاه، عضویت workspace و مجوز command را بررسی می‌کند.
2. وجود `operation_id` را در محدوده workspace بررسی می‌کند.
3. اگر قبلاً پردازش شده، همان نتیجه قبلی را برمی‌گرداند؛ عملیات دوباره اجرا نمی‌شود.
4. payload و schema را اعتبارسنجی می‌کند.
5. base revision و قواعد دامنه را کنترل می‌کند.
6. همه تغییرات مرتبط را اتمیک ثبت می‌کند.
7. revision رکوردهای تغییرکرده را افزایش می‌دهد.
8. یک change batch مرتب برای Pull ثبت می‌کند.
9. نتیجه نهایی همان operation را برای retryهای بعدی ذخیره می‌کند.

پاسخ هر عملیات یکی از این حالت‌هاست:

- `accepted`: ثبت شد؛ revision و sequence جدید برمی‌گردد.
- `conflict`: revision مبنا قدیمی است؛ snapshot فعلی سرور و نوع تعارض برمی‌گردد.
- `rejected`: داده یا command نامعتبر/غیرمجاز است؛ کد خطای قابل نمایش و بدون اطلاعات داخلی برمی‌گردد.
- `retryable`: خطای موقت سرور/شبکه؛ کلاینت بعداً همان operation_id را دوباره می‌فرستد.

هر command یک transaction مستقل دارد تا یک عملیات نامعتبر، عملیات مستقل دیگری را در همان batch بی‌دلیل rollback نکند. تغییر چند جدول درون یک command همچنان اتمیک است.

## 6. قرارداد Pull و cursor

مسیر پیشنهادی:

`GET /api/v1/workspaces/{workspace_id}/sync/pull?cursor={cursor}&limit={limit}`

پاسخ مفهومی:

```json
{
  "changes": [
    {
      "sequence": 125,
      "operation_id": "uuid",
      "changes": [
        {
          "entity_type": "transaction",
          "entity_id": "uuid",
          "revision": 3,
          "action": "upsert",
          "record": {}
        }
      ]
    }
  ],
  "next_cursor": 125,
  "has_more": false,
  "server_time": "2026-12-07T12:01:00Z"
}
```

- هر change batch نتیجه یک command اتمیک است و می‌تواند چند رکورد را دربرگیرد.
- cursor در محدوده workspace معنا دارد و کلاینت نباید آن را خودش بسازد.
- کلاینت تمام رکوردهای یک batch را در یک تراکنش محلی اعمال می‌کند؛ همان تراکنش cursor را نیز به‌روزرسانی می‌کند.
- اگر اعمال حتی یک تغییر شکست بخورد، تراکنش rollback می‌شود و cursor جلو نمی‌رود.
- اعمال remote نباید Outbox جدید بسازد؛ مسیر `applyRemote` از مسیر نوشتن محلی جداست.
- ترتیب وابستگی‌ها در یک batch رعایت می‌شود. رکورد فرزند نباید پیش از والد اعمال شود.

### 6.1 ترتیب قطعی sequence سمت سرور

از AUTO_INCREMENT ساده به‌عنوان cursor commit-order استفاده نمی‌کنیم؛ شناسه افزایشی ممکن است قبل از commit تخصیص پیدا کند و transactionها با ترتیب متفاوت commit شوند.

راهکار پیشنهادی: ردیف `workspace_sync_state` برای هر workspace در transaction قفل شود؛ sequence بعدی در همان transaction تخصیص یابد و change batch پیش از آزاد شدن قفل ثبت شود. این کار تغییرات یک workspace را مرتب و قابل Pull می‌کند. قفل فقط برای commandهای همان workspace است.

## 7. تعارض‌ها و سیاست داده

### 7.1 شروع محافظه‌کارانه

برای رکوردهای قابل ویرایش، ابتدا optimistic concurrency در سطح رکورد اجرا می‌شود: اگر baseRevision با revision سرور برابر نباشد، سرور تعارض می‌دهد. ادغام فیلدی فقط برای فیلدهایی اضافه می‌شود که بی‌خطر بودن آن اثبات شده باشد.

### 7.2 مالی

- تراکنش مالی ledger-like است؛ ثبت جدید command جدا و idempotent دارد.
- اصلاح/ابطال تراکنش ثبت‌شده با عملیات جبرانی قابل ردیابی انجام می‌شود، نه overwrite یا hard-delete بی‌ردپا.
- هنگام پرداخت مطالبه/قسط، سرور ردیف‌های مرتبط را در transaction قفل می‌کند، مجموع پرداخت معتبر را دوباره محاسبه و از overpayment جلوگیری می‌کند.
- انتقال وجه بین حساب‌ها یک command اتمیک است.
- مانده حساب، مانده مطالبه و مانده قسط از داده‌های معتبر محاسبه می‌شوند؛ مقدار محاسبه‌شده کلاینت به‌عنوان حقیقت سرور پذیرفته نمی‌شود.
- برای افزایش شمارنده‌هایی مانند پیشرفت هدف، command افزایشی (delta) بر update مقدار مطلق ترجیح دارد تا دو افزایش هم‌زمان یکی را حذف نکند.

### 7.3 حذف و Restore

- حذف به شکل tombstone نسخه‌دار در change batch منتشر می‌شود.
- purge فیزیکی قبل از Sync حذف به دستگاه‌های مجاز انجام نمی‌شود.
- دستگاهی که مدت طولانی آفلاین بوده و cursor آن از تاریخچه نگهداری‌شده عقب‌تر است، باید full resync یا bootstrap مجدد انجام دهد؛ هرگز با cursor قدیمی و تاریخچه ناقص ادامه نمی‌دهد.
- Restore یک command جدید است و revision را جلو می‌برد.

## 8. Bootstrap و ورود داده محلی موجود

ورود اولیه نباید با یک درخواست بزرگ و شکننده یا overwrite خودکار workspace غیرخالی انجام شود.

مسیر پیشنهادی:

1. ورود کاربر و ایجاد workspace خالی.
2. ساخت import session سمت سرور با شناسه یکتا.
3. تهیه snapshot محلی و اعتبارسنجی backup/داده قبل از انتقال.
4. ارسال manifest شامل تعداد رکوردها، نسخه schema و checksum.
5. ارسال chunkهای کوچک و idempotent به staging؛ chunk تکراری دوباره اعمال نمی‌شود.
6. بررسی روابط، یکتایی‌ها، مقادیر مالی و ناسازگاری‌های کل مجموعه.
7. نمایش خلاصه نتیجه و خطاها به کاربر.
8. finalize اتمیک/کنترل‌شده و ایجاد baseline سرور.
9. دریافت cursor اولیه و فعال‌کردن Outbox عادی.
10. نگهداری snapshot محلی تا تأیید کامل و امکان rollback.

اگر workspace مقصد از قبل داده دارد، import به‌صورت پیش‌فرض متوقف می‌شود و کاربر باید merge plan صریح ببیند. داده demo هرگز وارد این مسیر نمی‌شود.

## 9. رفتار موتور Sync در کلاینت

یک دور Sync:

1. بررسی اتصال و احراز نشست.
2. گرفتن single-flight lock برای workspace فعال.
3. ارسال Outbox به ترتیب dependency؛ عملیات یک entity بی‌جهت از هم سبقت نمی‌گیرند.
4. ثبت نتیجه accepted/conflict/rejected هر operation.
5. Pull تغییرات از cursor ذخیره‌شده.
6. اعمال هر batch و cursor در یک تراکنش Dexie.
7. به‌روزرسانی وضعیت آخرین Sync و زمان retry.

Retry با exponential backoff و jitter انجام می‌شود؛ خطاهای دائمی validation تکرار نمی‌شوند. پاسخ 401 باعث یک تلاش کنترل‌شده برای refresh می‌شود؛ شکست refresh به ورود مجدد نیاز دارد. پاسخ 429/503 و Retry-After رعایت می‌شود.

Triggerها: شروع برنامه، آنلاین‌شدن شبکه، بازگشت از background، تغییر محلی، و polling سبک هنگام فعال بودن برنامه. بسته بودن کامل برنامه مانع اجرای فوری Sync است و باید صادقانه به کاربر اعلام شود.

## 10. جداول مفهومی سمت سرور

| جدول | مسئولیت |
|---|---|
| `users` | حساب و password_hash |
| `workspaces` | فضای کاری و مالک |
| `workspace_members` | عضویت و نقش |
| `devices` | دستگاه‌های مجاز/لغوشده |
| `auth_sessions` | refresh session hash و rotation |
| جداول دامنه | داده‌های مالی، CRM، پروژه، تسک و سایر موجودیت‌های مشترک |
| `workspace_sync_state` | sequence قطعی هر workspace |
| `sync_operations` | idempotency و نتیجه قطعی هر command |
| `sync_changes` | change batchهای مرتب برای Pull |
| `import_sessions` و staging | ورود اولیه chunked و اعتبارسنجی‌شده |

جداول دامنه باید `workspace_id` داشته باشند. کلیدهای یکتا و foreign keyها باید workspace-scoped باشند؛ ترجیحاً روابط با کلیدهای مرکب `(workspace_id, id)` تعریف شوند تا اتصال رکوردهای دو workspace از نظر دیتابیس نیز ناممکن شود.

برای سازگاری MySQL/MariaDB روی cPanel، payloadهای change log می‌توانند JSON متنی با اعتبارسنجی PHP باشند؛ استفاده از قابلیت خاص نسخه جدید MySQL پیش از بررسی نسخه واقعی هاست ممنوع است.

## 11. APIهای اولیه

- `POST /api/v1/auth/register`
- `POST /api/v1/auth/login`
- `POST /api/v1/auth/refresh`
- `POST /api/v1/auth/logout`
- `GET /api/v1/me`
- `GET /api/v1/workspaces`
- `POST /api/v1/workspaces`
- `GET /api/v1/devices`
- `DELETE /api/v1/devices/{device_id}`
- `POST /api/v1/workspaces/{workspace_id}/sync/push`
- `GET /api/v1/workspaces/{workspace_id}/sync/pull`
- مسیرهای import session/chunk/finalize برای bootstrap

همه endpointها نسخه‌دار، HTTPS-only، دارای سقف درخواست، اعتبارسنجی ورودی، rate limit و پاسخ خطای استاندارد هستند. API نباید اطلاعات حساس یا stack trace را در پاسخ برگرداند.

## 12. آزمون‌های الزامی پروتکل

- ارسال دوباره operation پس از timeout و اثبات عدم ایجاد رکورد/پرداخت تکراری.
- دو دستگاه که هم‌زمان یک مطالبه را پرداخت می‌کنند؛ مجموع پرداخت از مبلغ مطالبه عبور نکند.
- قطع شبکه بعد از commit سرور ولی پیش از دریافت پاسخ؛ retry همان نتیجه قبلی را بگیرد.
- crash هنگام اعمال Pull؛ cursor و داده هر دو rollback شوند.
- batch چندرکوردی؛ هیچ دستگاهی حالت نیمه‌اعمال‌شده نبیند.
- ویرایش هم‌زمان یک رکورد و نمایش تعارض.
- حذف و restore در حالت آفلاین و انتقال tombstone.
- دستگاه قدیمی با cursor منقضی؛ full resync کنترل‌شده.
- دسترسی کاربر A به workspace کاربر B با تغییر URL یا payload؛ باید رد شود.
- revoke دستگاه و رد شدن درخواست‌های بعدی آن.
- migration از دیتابیس محلی فعلی و backup قدیمی بدون از دست‌رفتن داده.

## 13. محدودیت و وضعیت اجرا

این سند قرارداد پیشنهادی است، نه کد اجرایی. هنوز endpoint، schema MySQL، migration Dexie، Outbox یا Sync engine ساخته نشده و هیچ تستی از این پروتکل اجرا نشده است. پیش از پیاده‌سازی باید ماتریس موجودیت‌ها بسته و محدودیت واقعی PHP/MySQL/cPanel بررسی شود.
