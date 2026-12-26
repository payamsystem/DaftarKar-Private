import { Link } from 'react-router';
import { Cloud, HardDrive, ShieldCheck } from 'lucide-react';
import { AccountConnectionPanel } from './settings/AccountConnectionPanel';

export default function Welcome() {
  return (
    <main dir="rtl" className="min-h-dvh bg-bg px-4 py-8 sm:py-14">
      <div className="mx-auto flex min-h-[calc(100dvh-4rem)] w-full max-w-xl flex-col justify-center">
        <header className="mb-8 text-center">
          <div className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-2xl font-black text-white shadow-sm">د</div>
          <h1 className="text-2xl font-bold tracking-tight text-fg">به دفتر کار خوش آمدید</h1>
          <p className="mt-2 text-sm leading-7 text-fg-muted">برای دسترسی به حساب و همگام‌سازی وارد شوید؛ یا بدون حساب و کاملاً محلی ادامه دهید.</p>
        </header>
        <section aria-labelledby="account-heading" className="space-y-4">
          <div className="flex items-center justify-center gap-2 text-sm font-semibold text-fg">
            <Cloud className="size-4" aria-hidden />
            <h2 id="account-heading">ورود یا ساخت حساب</h2>
          </div>
          <AccountConnectionPanel />
        </section>
        <div className="my-6 flex items-center gap-3 text-xs text-fg-subtle">
          <span className="h-px flex-1 bg-line" /><span>یا</span><span className="h-px flex-1 bg-line" />
        </div>
        <Link to="/dashboard" className="flex min-h-14 items-center justify-center gap-3 rounded-2xl border border-primary/40 bg-primary-soft px-5 py-3 text-base font-semibold text-primary-ink shadow-sm transition hover:border-primary hover:brightness-95">
          <HardDrive className="size-5" aria-hidden />ادامه به‌صورت آفلاین
        </Link>
        <p className="mt-3 text-center text-xs leading-6 text-fg-subtle">بدون ثبت‌نام، بدون ارسال اطلاعات و بدون نیاز به اینترنت؛ داده‌ها روی همین دستگاه ذخیره می‌شوند.</p>
        <footer className="mt-10 flex items-center justify-center gap-2 text-xs text-fg-subtle">
          <ShieldCheck className="size-4" aria-hidden /><span>حساب اختیاری است؛ اطلاعات محلی شما در اختیار خودتان می‌ماند.</span>
        </footer>
      </div>
    </main>
  );
}
