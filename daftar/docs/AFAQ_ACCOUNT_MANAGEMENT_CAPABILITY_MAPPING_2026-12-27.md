# نگاشت قابلیت‌های حساب و احراز هویت آفاق به دفترکار
# Afaq Account & Authentication Capability Mapping for DaftarKar

تاریخ مبنا: 2026-12-27  
مخزن مرجع: `payamsystem/DaftarKar-Private`  
منبع بررسی: مخزن GitHub آفاق و شاخه تاریخی `feat/afaq-account-management-integration-2026-12-26`

## هدف و مرز کار

این سند قابلیت‌های ارزشمند مدیریت حساب، احراز هویت، مدیریت کاربران، نقش‌ها، مجوزها، گروه‌ها، سازمان‌ها و نشست‌های آفاق را به‌عنوان ورودی طراحی دفترکار نگه می‌دارد. این کار **انتقال قابلیت و مدل دامنه** است؛ نه کپی صفحات PHP، نه جایگزینی AuthService دفترکار و نه انتقال دیتابیس یا کاربران واقعی آفاق.

دفترکار باید همچنان local-first/offline-first بماند و استفاده محلی آن به ساخت حساب یا اتصال شبکه وابسته نشود.

## خط مبنای معماری دفترکار

در زمان این بازبینی، مرجع پیاده‌سازی دفترکار همان AuthService و Authenticator موجود است. مسیرهای اصلی برای ادامه کار:

- `server/src/Auth/AuthService.php`
- `server/src/Auth/Authenticator.php`
- `server/src/Auth/AccountSecurityService.php`
- `server/src/Auth/NetworkRateLimiter.php`
- `server/src/Auth/AuditLogger.php`
- `server/src/Auth/WebSessionCookies.php`
- `server/public/index.php`
- migrationهای identity/workspace و چرخه عمر حساب
- `daftar/src/auth/sync-client.ts`
- `daftar/src/auth/web-sync-account.ts`
- `daftar/src/pages/settings/AccountSync.tsx`

قابلیت‌های موجود دفترکار شامل هویت و Workspace، عضویت و Device identity، access token هش‌شده، refresh rotation، چرخه نشست و لغو دستگاه، تأیید ایمیل، بازیابی رمز، پروفایل، تغییر ایمیل در انتظار، rate limiting، رویدادهای امنیتی و چرخه عمر export/deletion است. این فهرست باید در هر اجرای بعدی با main تطبیق داده شود و به‌تنهایی ادعای پذیرش Production نیست.

## قابلیت‌های مشاهده‌شده در آفاق

- نام کاربری، ایمیل، نام کامل، هش رمز و وضعیت فعال/غیرفعال.
- ثبت‌نام و فعال‌سازی ایمیل؛ ورود، خروج و Remember Me.
- بازیابی رمز و لغو نشست/توکن پس از تغییرات حساس.
- محدودسازی تلاش ورود و درخواست‌ها بر اساس IP.
- مدیریت کاربران: ایجاد، ویرایش، فعال/غیرفعال‌سازی و حذف.
- نقش‌های legacy مانند Admin/User.
- عضویت گروهی و دسترسی محدود به گروه.
- نقش‌ها و مجوزهای scoped به سازمان.
- کنترل CSRF برای عملیات حساس.
- حذف داده‌های متعلق به کاربر و پیوست‌ها.
- ثبت رویدادهای امنیتی و کنترل دسترسی.

## تصمیم‌های معماری قطعی

1. فقط یک مرجع احراز هویت وجود داشته باشد: AuthService/Authenticator دفترکار.
2. مدل legacy تک‌فیلدی `users.role` آفاق به‌صورت مستقیم وارد دفترکار نشود.
3. نقش و مجوز باید سمت سرور و در محدوده Workspace/Membership اعمال شود؛ claim یا role ارسالی کلاینت قابل اعتماد نیست.
4. مفهوم گروه و سازمان آفاق فقط در جایی به Workspace و عضویت نگاشت شود که معنای دامنه‌ای آن یکسان باشد.
5. عملیات مدیریتی کاربر تنها با مجوز مدیریتی سمت سرور در دسترس باشد.
6. چرخه نشست/دستگاه باید فهرست‌کردن نشست‌ها، لغو یک دستگاه و لغو همه نشست‌ها را پوشش دهد.
7. توکن‌های فعال‌سازی و بازیابی باید هش‌شده، زمان‌دار و یک‌بارمصرف باشند؛ ذخیره plaintext الگوی قابل انتقال نیست.
8. rate limit و audit باید سمت سرور، قابل ممیزی و با حداقل‌سازی داده شخصی اجرا شوند.
9. استفاده محلی و آفلاین بدون حساب باقی بماند؛ ورود حساب و Sync دو تصمیم مستقل هستند.
10. Sync در Production تا تأیید جداگانه مالک غیرفعال بماند.

## بسته‌های کاری باقی‌مانده

### 1. نقش‌ها و مجوزهای scoped
- تعریف permission catalog و نقش‌های Workspace.
- نگاشت role-permission و چرخه عضویت.
- اعمال policy/middleware سمت سرور و آزمون دورزدن مستقیم API.

### 2. مدیریت کاربران
- API جستجو/فهرست، مشاهده وضعیت، فعال‌سازی/تعلیق، تخصیص نقش و حذف چرخه‌عمرمحور.
- رابط مدیریتی همراه audit trail و تأیید عملیات مخرب.
- عدم افشای hash رمز، bearer token و recovery token.

### 3. نشست‌ها و دستگاه‌ها
- inventory نشست/دستگاه.
- revoke-one و revoke-all.
- ابطال سازگار پس از تغییر رمز/ایمیل، تعلیق و حذف حساب.

### 4. پذیرش امنیتی
- CSRF و Origin برای cookie flow.
- rotation، یک‌بارمصرف‌بودن توکن‌ها، rate limit و audit.
- کنترل account enumeration و جداسازی داده Workspaceها.

## ممنوعیت‌ها و وابستگی‌ها

- کپی controllerهای PHP آفاق یا ساخت سیستم login موازی ممنوع.
- انتقال کاربران واقعی، رمزها یا داده‌های Production آفاق در این محدوده نیست و به طرح و مجوز جداگانه نیاز دارد.
- هیچ migration یا تغییر دیتابیس Production در این مرحله اجرا نمی‌شود.
- فعال‌سازی Production Sync خارج از این کار است.
- کامل‌بودن Sync همه دامنه‌های برنامه از این سند نتیجه نمی‌شود؛ پوشش فعلی Sync محدودتر از کل مدل کسب‌وکار است.

## معیار پذیرش

- یک مرجع احراز هویت و یک چرخه canonical نشست/دستگاه.
- کارکرد آفلاین بدون اجبار به ورود.
- مجوزدهی server-side و workspace-scoped.
- جلوگیری از اجرای عملیات مدیریتی توسط کاربر عادی حتی از طریق API مستقیم.
- لغو نشست هدفمند و سراسری با audit قابل پیگیری.
- عدم انتقال schema یا کاربران واقعی آفاق.
- مستندات فارسی و انگلیسی هم‌معنا و منطبق با وضعیت واقعی main.

---

## English summary

This is a capability/domain mapping, not a PHP code or database migration. DaftarKar's existing AuthService and Authenticator remain the single authentication authority. Preserve offline/local use without mandatory sign-in. Map Afaq groups and organizations to Workspace concepts only where semantics match. Implement scoped roles and permissions server-side, secure user administration, centralized device/session inventory and revocation, one-time hashed tokens, rate limiting, and audit coverage. Do not import real Afaq users or credentials, run Production migrations, or enable Production Sync as part of this work.

Status: design baseline retained; implementation and acceptance remain separate work items.
