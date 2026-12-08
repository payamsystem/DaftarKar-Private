# قرارداد پیشنهادی ماژول‌ها

- تاریخ: 2026-12-08
- وضعیت: طرح فنی؛ هنوز در سورس پیاده‌سازی نشده است.

## هدف

تعریف یک قرارداد مشترک برای ماژول‌ها تا route، منو، تنظیمات، داده، سرویس‌ها، اعلان‌ها و Sync از نقاط پراکنده برنامه به یک registry قابل اعتبارسنجی منتقل شوند.

در نسخه اول از **Static Module Registry** استفاده می‌کنیم: همه ماژول‌ها در زمان build شناخته شده‌اند. نصب یا اجرای کد افزونه ناشناس در runtime، marketplace و microfrontend در محدوده این مرحله نیست.

## تعریف مفهومی Module Manifest

هر ماژول باید metadata مشابه زیر داشته باشد:

```ts
type ModuleId =
  | 'core'
  | 'finance'
  | 'crm'
  | 'work'
  | 'reminders'
  | 'growth'
  | 'advertising'
  | 'knowledge'
  | 'calendar'
  | 'reports';

interface ModuleManifest {
  id: ModuleId;
  version: string;
  contractVersion: string;
  title: string;
  required: boolean;
  dependencies: ModuleId[];
  ownedTables: string[];
  routes: RouteDefinition[];
  navigation: NavigationDefinition[];
  settings?: ModuleSettingDefinition[];
  permissions?: PermissionDefinition[];
  migrations?: ModuleMigrationDescriptor[];
  providers?: {
    calendar?: CalendarEventProvider;
    attention?: AttentionProvider;
    reports?: ReportProvider;
    notifications?: NotificationProvider;
  };
  sync?: SyncModuleAdapter;
}
```

این snippet صرفاً شکل مفهومی است؛ نوع‌ها و نام‌ها پیش از پیاده‌سازی باید با سورس واقعی و قراردادهای موجود تطبیق داده شوند.

## مسئولیت Registry

Registry مرکزی باید:
1. manifestها را اعتبارسنجی کند؛ شناسه تکراری، dependency ناشناخته و چرخه dependency مجاز نباشد.
2. ماژول‌های ضروری را همیشه فعال نگه دارد.
3. dependencyها را هنگام فعال/غیرفعال‌سازی بررسی کند.
4. routeها و navigation را از manifestهای فعال بسازد.
5. providerهای تقویم، attention، reports و notification را ثبت و لغو ثبت کند.
6. قابلیت‌های ماژول غیرفعال را در deep-link و actionهای پس‌زمینه نیز مسدود کند.
7. نسخه قرارداد ماژول را ثبت کند تا تغییرات آینده قابل مهاجرت باشند.

## قواعد ارتباط

- ماژول‌ها نباید implementation داخلی Service یکدیگر را import کنند.
- ماژول مالک داده تنها جایی است که mutation جدول‌های خودش انجام می‌شود.
- برای عملیات چندماژولی، یک application command مشخص در لایه orchestration هسته تعریف می‌شود؛ همه جدول‌های درگیر و قواعد rollback صریح هستند.
- eventها برای اطلاع‌رسانی بعد از commit استفاده می‌شوند، نه برای پنهان کردن وابستگی تراکنشی.
- خواندن داده ماژول دیگر از query/read-model interface عمومی انجام می‌شود.
- قراردادها باید TypeScript type-safe باشند و در تست معماری enforce شوند.

## مالکیت schema و migration

Dexie در ابتدا یک دیتابیس و یک زنجیره نسخه مرکزی باقی می‌ماند؛ ما schema versioning موازی مستقل در هر ماژول ایجاد نمی‌کنیم.

هر migration باید:
- یک مالک ماژول داشته باشد.
- نسخه Dexie مقصد و دلیل تغییر را مشخص کند.
- فقط به schema/داده‌های مجاز دست بزند.
- upgrade از نسخه‌های نصب‌شده قبلی را پوشش دهد.
- backup/restore و import compatibility را بررسی کند.
- تست upgrade و حفظ داده داشته باشد.

## فعال و غیرفعال کردن

- وضعیت فعال‌بودن ماژول‌ها باید در تنظیمات workspace یا device، بر اساس تصمیم محصولی، ذخیره شود.
- ماژول‌های essential قابل خاموش‌شدن نیستند.
- خاموش‌کردن ماژول داده را حذف یا پاک‌سازی نمی‌کند.
- غیرفعال‌سازی providerها، routeها، navigation و jobهای همان ماژول را unregister می‌کند.
- اگر ماژول فعال دیگری dependency اجباری داشته باشد، خاموش‌سازی رد می‌شود.
- هنگام فعال‌سازی دوباره، migrations لازم و health checks اجرا می‌شوند.

## ارتباط با Sync

- Sync Engine یک قابلیت هسته است و مالک قواعد دامنه نیست.
- هر ماژول اختیاری یک Sync adapter دارد که commandهای مجاز، serialization، validation و remote apply همان حوزه را تعریف می‌کند.
- ماژول غیرفعال نباید command جدید تولید کند؛ عملیات pending قبلی نباید بی‌صدا حذف شوند.
- در صورت خاموش‌بودن ماژول، Outbox آن باید حفظ و وضعیت آن به‌صورت شفاف مدیریت شود؛ سیاست ارسال/توقف باید پیش از پیاده‌سازی مشخص شود.
- Remote apply باید از local command جدا باشد تا pull دوباره Outbox نسازد.
- تعارض‌های مالی با قواعد مالی حل می‌شوند، نه last-write-wins عمومی.

## ترتیب پیاده‌سازی پیشنهادی

1. ثبت manifestهای اولیه بدون تغییر رفتار برنامه.
2. تست اعتبارسنجی شناسه‌ها و dependency graph.
3. انتقال navigation و routes به registry.
4. تعریف public API برای serviceها و read modelها.
5. انتقال یک ماژول کم‌خطر به‌عنوان pilot.
6. افزودن enable/disable و تست حفظ داده.
7. اتصال Sync adapter هر ماژول پس از تثبیت contract.

## خارج از محدوده فعلی

- نصب افزونه از ZIP یا marketplace
- اجرای کد ثالث
- microfrontend
- جداسازی هر ماژول در دیتابیس مستقل
- حذف فیزیکی schema ماژول غیرفعال
