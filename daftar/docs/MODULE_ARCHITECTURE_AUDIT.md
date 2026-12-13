# ممیزی معماری ماژولار DaftarKar

این سند خروجی تحلیل وابستگی و ساختار فعلی برنامه است. هدف، ثبت وضع موجود و تعیین مرزهای مناسب برای تبدیل تدریجی برنامه به معماری ماژولار است؛ نه اعمال refactor شتاب‌زده.

## خلاصه اجرایی

- برنامه یک Modular Monolith بالقوه است، اما اکنون هنوز یک React app واحد با DB، Store، Router و Shell مشترک است.
- AST import graph سالم است: در اجرای ثبت‌شده ۱۵۸ فایل TS/TSX تحلیل شد و runtime cycle یا unresolved local import گزارش نشد.
- این نتیجه به معنی کامل بودن data ownership یا مرزهای ماژول نیست.
- ماژول‌های حوزه‌ای پیشنهادی شامل Finance، CRM، Projects/Tasks، Marketing، Growth، Ideas/Knowledge و AI Tools هستند.
- Core، Settings، Backup، Notifications و Shell باید نقش زیرساخت/قابلیت مشترک داشته باشند؛ دسته‌بندی نهایی Essential/Optional هنوز نیازمند تصمیم محصولی است.
- تا تکمیل ماتریس read/write و سیاست داده، Module Registry اجرایی ساخته نمی‌شود.

## 1. معماری فعلی

- UI: React + TypeScript + Vite؛ Router و AppShell مشترک.
- State: Zustand Store که با Dexie liveQuery جداول اصلی را mirror می‌کند.
- Persistence: Dexie/IndexedDB؛ ۳۰ جدول شامل business data، backup metadata و sync internals.
- Domain: توابع محاسباتی و derived modelها در `src/domain`.
- Services: مسیر غالب mutationها در `src/services`.
- Platform: Tauri 2 برای Desktop/Mobile و PWA برای Web.
- Sync: schema و Outbox helper محلی وجود دارد؛ transport شبکه‌ای و remote apply عملیاتی نیست.

## 2. گراف وابستگی

- ابزار AST: `scripts/audit-module-architecture.mjs`.
- فرمان: `npm run audit:modules`.
- نتیجه ثبت‌شده: ۱۵۸ فایل TS/TSX؛ ۱۲۲۹ edge داخلی؛ ۱۰۹۱ runtime، ۹۷ type-only، ۴۱ dynamic؛ runtime graph شامل ۱۰۳۹ edge؛ بدون parse error، unresolved local import یا runtime cycle.
- محدودیت ابزار: import graph را تحلیل می‌کند؛ boundary violation، direct DB access، read/write ownership و transaction coverage را هنوز تشخیص نمی‌دهد.

## 3. Findings معماری

### M19 — مسیر write صفحه‌ها از FormHost و Form Registry عبور می‌کند
صفحه‌ها عموماً داده را از Zustand store می‌خوانند و با `openForm` درخواست فرم می‌دهند. `FormHost.tsx` دارای `REGISTRY` ثابت از `FormType` به componentهای فرم است؛ فرم‌های چهار فایل Finance/CRM/Work/More مستقیماً Serviceها را فراخوانی می‌کنند. این registry فقط برای فرم‌هاست و جایگزین Module Registry نیست. تحلیل page imports به‌تنهایی تمام write path را نشان نمی‌دهد؛ در طراحی آینده، form definitions و actions باید به manifest ماژول‌ها متصل شوند و FormHost نقش host مشترک را نگه دارد.

### M20 — write مستقیم وضعیت اعلان‌ها از UI (یافته تاریخی؛ اصلاح‌شده در main)
در نسخه پیشین، `Overlays.tsx::markRead` مستقیماً `getDb().notification_state.bulkPut` را اجرا می‌کرد. در commit `de90065dba32002e5a08d9e0db39e7485c29ecb8` این mutation به `services/notificationState.ts::markNotificationsRead` منتقل شد و UI فقط service را فراخوانی می‌کند؛ تست واحد service و CI کامل Run #287 موفق‌اند. این جدول Device Local است و Outbox لازم ندارد. مسیر مستقل reset در `Settings.tsx` همچنان orchestration `wipeAllData()` و `ensureDefaults(getDb())` را انجام می‌دهد و باید جداگانه از نظر failure/recovery بررسی شود. boot و AppShell نیز providerهای سراسری را ثابت راه‌اندازی می‌کنند و `useDerived` read modelهای چندحوزه‌ای را مرکزی نگه می‌دارد.

## وضعیت تکمیل ممیزی

- [x] مرور مجدد route، nav، DB و store در سورس main پس از Merge PR #6.
- [x] مرور importهای مستقیم Service و Domainهای تجمیعیِ فهرست‌شده در گزارش تفصیلی.
- [x] مرور مسیرهای حساس تبدیل Idea، پرداخت، طرح اقساط، Category، Trash/Restore، Growth undo و Campaign channel.
- [x] AST روی ۱۵۸ فایل TS/TSX اجرا شد؛ تفکیک runtime/type-only/dynamic/re-export و SCC detection انجام شد. نتیجه CI: ۱۲۲۹ edge، ۱۰۳۹ runtime edge تولید، بدون parse error، unresolved local import یا runtime cycle. این ابزار هنوز boundary violation و read/write ownership را تحلیل نمی‌کند.
- [ ] ماتریس جامع read/write و page consumers برای تمام ۳۰ جدول.
- [ ] تصمیم محصولی نهایی Essential/Optional، Knowledge submodules و backup portability.

## 4. پیشنهاد مرزبندی اولیه

- Core: DB lifecycle، migrations، app boot، auth/session، settings primitives، backup contracts، platform adapters.
- Finance: accounts، transactions، obligations، installment plans/installments.
- CRM: customers، leads، interactions، follow-ups.
- Work: projects، tasks، reminders مشترک.
- Marketing: advertising channels/campaigns.
- Growth: growth activities/occurrences/goals.
- Knowledge: notes، ideas؛ احتمالاً زیرماژول‌های جدا.
- AI Tools: catalog مستقل یا زیرماژول Knowledge؛ تصمیم باز.
- Notifications: قابلیت device-local، وابسته به reminders و shell، نه لزوماً ماژول حوزه‌ای مستقل.

این مرزبندی اولیه است؛ مالکیت واقعی و وابستگی‌های بین‌ماژولی باید با ماتریس داده نهایی شود.

## 5. تصمیم‌های باز

1. کدام ماژول‌ها Essential هستند و کدام Optional؟
2. آیا Knowledge یک ماژول با دو زیرماژول Notes/Ideas است یا دو ماژول مستقل؟
3. AI Tools مستقل باشد یا زیر Knowledge؟
4. آیا Reminderها capability مشترک Core هستند یا بخشی از Work؟
5. Backup باید با حذف ماژول Optional سازگار باشد؛ مالک schema و migration در این مدل چگونه ثبت شود؟
6. سیاست backup برای داده device-local مانند notification_state چیست؟

## 6. گام بعدی

تکمیل ماتریس read/write و consumer inventory برای تمام ۳۰ جدول؛ سپس تصویب Essential/Optional، ownership و dependency manifest. پیش از آن Module Registry اجرایی یا refactor گسترده انجام نشود.
