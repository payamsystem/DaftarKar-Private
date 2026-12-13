# گزارش شروع اجرای مرحله‌ای پروژه — 2026-12-13

## دامنه بررسی
- مخزن: `payamsystem/DaftarKar-Private`
- شاخه مرجع: `main`
- HEAD بررسی‌شده: `9890403137106dbc3a513604df7592eae4389a22`
- زمان بررسی: 2026-12-13
- روش: خواندن مستقیم GitHub REST API، درخت کامل مخزن، فایل‌های راهبردی، تنظیمات Tauri، package.json و وضعیت Pull Request/Release/Actions.
- این گزارش فقط وضعیت مشاهده‌شده در زمان بررسی را ثبت می‌کند؛ تست محلی یا نصب روی دستگاه در این مرحله اجرا نشده است.

## 1. وضعیت زنده مخزن
| مورد | نتیجه |
|---|---|
| مخزن | Public، فعال، default branch برابر main |
| HEAD | `9890403137106dbc3a513604df7592eae4389a22` |
| شاخه‌های عادی | فقط `main` |
| Pull Request باز | صفر |
| GitHub Releases | صفر |
| Git Tags | صفر |
| GitHub Actions workflow runs | صفر |
| پوشه `.github` در درخت main | وجود ندارد |
| Workflowهای اجرایی | در main وجود ندارند |
| GitHub Issues باز | صفر |
| درخت Git | 414 مورد، recursive tree بدون truncation |
| package manager | npm؛ `package-lock.json` موجود است |
| نسخه package.json | 1.0.0 |
| فایل ریشه LICENSE | وجود ندارد |
| THIRD_PARTY_NOTICES.md | موجود اما صریحاً ناقص |

## 2. کد و دارایی‌های باقی‌مانده
- برنامه React/TypeScript/Vite در `daftar/src` باقی است.
- لایه بومی Tauri 2 و تنظیمات Android/iOS/Linux/macOS در `daftar/src-tauri` باقی است.
- تست‌های Vitest و Playwright برای Web/Desktop/Android و ساختار اولیه Apple E2E باقی هستند.
- اسکریپت‌های `audit-module-architecture.mjs` و `audit-database-access.mjs` باقی هستند.
- مستندات معماری، Sync، پلتفرم‌ها، سیاست انتشار، مالکیت داده و ممیزی‌ها باقی هستند.
- package.json فرمان‌های build، typecheck، test، lint و audit را تعریف می‌کند؛ وجود فرمان‌ها به‌تنهایی اجرای موفق فعلی را ثابت نمی‌کند.

## 3. ناسازگاری‌های مستندات با وضعیت زنده
1. بخش‌های جاری ROADMAP هنوز به 7 شاخه اشاره می‌کنند؛ API زنده فقط main را نشان می‌دهد.
2. ROADMAP و اسناد انتشار به Runهای CI و Releaseهای پیش از پاک‌سازی تاریخچه ارجاع دارند؛ این موارد تاریخچه/شواهد تاریخی‌اند و در مخزن فعلی دیگر وجود ندارند.
3. PROJECT_STATUS در بخش بالایی وضعیت حذف Releaseها و Workflowها را بیان می‌کند، اما بخش‌های تاریخی پایین‌تر شامل ادعاهای انتشار و CI هستند. مرز snapshot تاریخی باید صریح‌تر و یکدست شود.
4. README برنامه به Workflowهایی در `.github/workflows` اشاره می‌کند که در main فعلی وجود ندارند.
5. تنظیم Tauri دسکتاپ هنوز `bundle.publisher = "Daftar"` دارد؛ با هویت ناشر مورد توافق Payam System هم‌خوان نیست.
6. فایل ریشه LICENSE موجود نیست و THIRD_PARTY_NOTICES ناقص است؛ تصمیم حقوقی و ممیزی مجوزها هنوز مانع انتشار عمومی امن است.

## 4. موانع و اولویت‌ها
### P0 — بازسازی کنترل کیفیت و قابلیت بازتولید
- بازگرداندن CI حداقلی و قابل اعتماد برای main، بدون اجرای ناخواسته buildهای همه پلتفرم‌ها.
- مسیر دستی ساخت/اعتبارسنجی هر پلتفرم به‌صورت مستقل و با ورودی صریح platform و source SHA.
- تست‌های docs-only باید بدون build پلتفرم‌ها تمام شوند.
- تست و build فقط روی پلتفرم متأثر اجرا شود؛ مسیرهای مشترک/lockfile با سیاست fail-safe پوشش داده شوند.
- مستندسازی شواهد هر run و جداسازی build artifact، انتشار Release و نصب واقعی.

### P0 — صحت مستندات و هویت
- همسان‌سازی Roadmap، Project Status، READMEها و Platform Release Policy با وضعیت زنده.
- اصلاح publisher دسکتاپ به Payam System و بررسی همه metadataهای پلتفرمی.
- رفع ارجاع‌های فعال به Workflowهای حذف‌شده تا زمان بازسازی CI.

### P1 — معماری داده
- تکمیل ماتریس read/write و consumer inventory برای همه جدول‌ها.
- تعیین مالکیت داده، تراکنش‌ها، reset/restore/backup و سیاست جدول‌های device-local.
- تکمیل تصمیم Essential/Optional و قرارداد ماژول‌ها.
- عدم پیاده‌سازی Module Registry اجرایی یا refactor گسترده تا پایان این ممیزی.

### P1 — مجوز و زنجیره تأمین
- تعیین تکلیف مجوز کد موروثی و مجوز پروژه با بررسی حقوقی/منشأ.
- تولید SBOM و تکمیل THIRD_PARTY_NOTICES برای npm، Cargo، Android، فونت‌ها، آیکون‌ها و دارایی‌ها.
- تا زمان تکمیل، از ادعای مجوز نهایی یا آمادگی انتشار حقوقی خودداری شود.

### P1 — انتشار پلتفرم‌ها
- Web: ساخت ZIP واحد cPanel از SHA مشخص و آزمون deploy/refresh/offline/persistence.
- Windows/Linux: ساخت مجدد از main جاری، نصب/ارتقا و حفظ داده؛ artifactهای قدیمی حذف‌شده قابل بازیابی از Release فعلی نیستند.
- Android: اثبات production signing و fingerprint؛ build موفق emulator به‌تنهایی کافی نیست.
- macOS: signing و notarization.
- iOS: archive/export امضاشده، IPA و آزمون دستگاه واقعی؛ Simulator build به معنی IPA نیست.

### P2 — Sync چنددستگاهی
- Outbox و Dexie scaffolding به‌تنهایی Sync عملیاتی نیست.
- اتصال واقعی Serviceهای تجاری به command/outbox، remote transport، push/pull، idempotency، conflict handling، cursor و multi-device tests هنوز لازم است.
- Backend هدف PHP REST API + MySQL روی cPanel باید با threat model، authentication، authorization و backup/restore مستقل طراحی و آزموده شود.

## 5. ترتیب اجرایی مورد تأیید برای ادامه
1. ثبت snapshot وضعیت زنده و اصلاح تناقضات اسناد.
2. بازسازی CI مشترک سبک و classifier با تست‌های مستقل؛ بدون buildهای غیرضروری.
3. اجرای CI docs-only و shared-code validation و ثبت نتایج واقعی.
4. تکمیل ممیزی read/write و transaction/recovery و تصمیم‌های ماژولار.
5. اصلاح publisher و metadata و رفع موارد هویت/مستندات.
6. تکمیل مجوزها و SBOM پیش از هر انتشار عمومی جدید.
7. ساخت artifactهای پلتفرمی فقط در زمان نیاز و از SHA ثابت؛ Release فقط پس از عبور از دروازه‌های هر پلتفرم.

## 6. سیاست Release در این چرخه
- در این مرحله Release ساخته نمی‌شود؛ چون هیچ workflow فعالی وجود ندارد و تغییرات این مرحله مستنداتی/زیرساختی هستند.
- Release بعدی تنها زمانی انجام می‌شود که artifact قابل نصب یا بسته تحویل واقعی ساخته و تست‌های لازم همان پلتفرم موفق شده باشند.
- انتشار هر پلتفرم مستقل است؛ اجرای همه پلتفرم‌ها فقط با درخواست صریح مالک برای «همه پلتفرم‌ها» مجاز است.
- هر artifact باید به نسخه، platform، source SHA کامل، checksum و نتیجه تست/نصب مرتبط باشد.

## 7. محدودیت‌های این مرحله
- در این مرحله build، typecheck، lint، unit test، E2E یا نصب محلی اجرا نشده است.
- وضعیت signing، notarization، production keys و نصب‌های موجود دستگاه‌ها با API مخزن قابل اثبات نیست.
- تاریخچه‌های قبلی CI/Release که پس از پاک‌سازی حذف شده‌اند، در این گزارش صرفاً به‌عنوان شواهد تاریخی تلقی می‌شوند؛ هیچ ادعای زنده‌ای از آن‌ها استنتاج نشده است.
