import { useEffect, useMemo, useState } from 'react';
import { isTauri } from '@tauri-apps/api/core';
import { AlertCircle, Cloud, LockKeyhole, RefreshCw, ShieldCheck, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { getAppMode, getDb } from '@/db/db';
import { askConfirm } from '@/store/ui';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Field, Input, Switch } from '@/components/ui/Field';
import { enableNotesSync, disableNotesSync, syncNotesOnce } from '@/sync/notes-client';
import { getSyncApiBaseUrl, getWebSyncAccountClient } from '@/auth/web-sync-account';
import type { SyncAccountClient, SyncSession } from '@/auth/sync-client';

type AuthMode = 'login' | 'register' | 'verify' | 'forgot' | 'reset';

function messageFor(error: unknown): string {
  const code = error instanceof Error ? error.message : '';
  const messages: Record<string, string> = {
    sync_api_not_configured: 'نشانی سرویس Sync هنوز برای این نسخه تنظیم نشده است.',
    sync_browser_required: 'این بخش در نسخه وب در دسترس است.',
    invalid_credentials: 'ایمیل یا گذرواژه درست نیست.',
    email_not_verified: 'ابتدا ایمیل خود را تأیید کنید.',
    rate_limited: 'تعداد درخواست‌ها زیاد است؛ کمی بعد دوباره تلاش کنید.',
    invalid_or_expired_token: 'کد واردشده نامعتبر یا منقضی شده است.',
    invalid_password: 'گذرواژه شرایط امنیتی لازم را ندارد.',
    service_unavailable: 'سرویس حساب در دسترس نیست؛ بعداً دوباره تلاش کنید.',
    sync_not_enabled: 'همگام‌سازی این Workspace فعال نیست.',
    workspace_mismatch: 'Workspace نشست با Workspace انتخاب‌شده یکسان نیست.',
  };
  return messages[code] ?? 'عملیات انجام نشد. اتصال و تنظیمات سرویس را بررسی کنید.';
}

export function AccountSyncSettings() {
  const native = useMemo(() => isTauri(), []);
  const demo = getAppMode() === 'demo';
  const apiBase = getSyncApiBaseUrl();
  const [client, setClient] = useState<SyncAccountClient | null>(null);
  const [session, setSession] = useState<Readonly<SyncSession> | null>(null);
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [token, setToken] = useState('');
  const [busy, setBusy] = useState(false);
  const [syncEnabled, setSyncEnabled] = useState(false);
  const [devices, setDevices] = useState<Awaited<ReturnType<SyncAccountClient['listDevices']>>>([]);
  const [syncBusy, setSyncBusy] = useState(false);
  const [result, setResult] = useState<{ pushed: number; pulled: number } | null>(null);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (native || demo || !apiBase) return;
    try {
      const account = getWebSyncAccountClient();
      setClient(account);
      setSession(account.currentSession);
      let live = true;
      account.restoreSession()
        .then((restored) => { if (live) setSession(restored); })
        .catch((error) => { if (live) toast.error(messageFor(error)); });
      return () => { live = false; };
    } catch (error) {
      toast.error(messageFor(error));
    }
  }, [native, demo, apiBase]);

  useEffect(() => {
    let live = true;
    if (!session) {
      setSyncEnabled(false);
      return () => { live = false; };
    }
    getDb().sync_state.get(session.workspace.id)
      .then((state) => { if (live) setSyncEnabled(state?.syncEnabled === true); })
      .catch(() => { if (live) setSyncEnabled(false); });
    if (client) client.listDevices().then((items) => { if (live) setDevices(items); }).catch(() => { if (live) setDevices([]); });
    return () => { live = false; };
  }, [session, client]);

  const withBusy = async (operation: () => Promise<void>) => {
    setBusy(true);
    setNotice('');
    try { await operation(); }
    catch (error) { setNotice(messageFor(error)); }
    finally { setBusy(false); }
  };

  const accountClient = client;

  if (native) {
    return (
      <Card>
        <CardHeader title="حساب و همگام‌سازی" icon={<Cloud className="size-4" />} />
        <CardBody className="space-y-3">
          <p className="text-sm leading-7 text-fg-muted">اتصال شبکه‌ای در نسخه‌های دسکتاپ و موبایل تا زمان تکمیل و آزمون ذخیره‌سازی امن توکن در Keychain/Keystore و تنظیم مجوزهای شبکه غیرفعال است.</p>
          <p className="text-xs text-fg-subtle">اطلاعات شما همچنان محلی است و هیچ توکنی در ذخیره‌سازی ساده دستگاه نوشته نمی‌شود.</p>
        </CardBody>
      </Card>
    );
  }

  if (demo) {
    return (
      <Card>
        <CardHeader title="حساب و همگام‌سازی" icon={<Cloud className="size-4" />} />
        <CardBody><p className="text-sm leading-7 text-fg-muted">در نسخه نمایشی، حساب و همگام‌سازی شبکه‌ای غیرفعال است و پایگاه داده نمایشی از داده‌های واقعی جدا می‌ماند.</p></CardBody>
      </Card>
    );
  }

  if (!apiBase || !accountClient) {
    return (
      <Card>
        <CardHeader title="حساب و همگام‌سازی" icon={<Cloud className="size-4" />} />
        <CardBody className="space-y-3">
          <div className="flex items-start gap-2 text-sm text-fg-muted"><AlertCircle className="mt-1 size-4 shrink-0 text-warning" /><p>سرویس Sync برای این نسخه پیکربندی نشده است. تا زمان تعیین API origin رسمی و استقرار امن Backend، ورود و ارسال داده غیرفعال می‌ماند.</p></div>
          <p className="text-xs text-fg-subtle">برای فعال‌سازی، متغیر ساخت <code dir="ltr">VITE_SYNC_API_BASE_URL</code> باید به همان origin امنی اشاره کند که API روی آن مستقر شده است. این برنامه هیچ نشانی حدسی یا سرویس شخص ثالثی را فراخوانی نمی‌کند.</p>
        </CardBody>
      </Card>
    );
  }

  if (session) {
    return (
      <div className="space-y-5">
        <Card>
          <CardHeader title="حساب متصل" icon={<UserRound className="size-4" />} description="Access Token در حافظه و Refresh Token در Cookie امن مرورگر نگهداری می‌شود." />
          <CardBody className="space-y-3">
            <div className="rounded-xl bg-surface-2 p-3 text-sm">
              <p className="font-semibold text-fg" dir="ltr">{session.user.email}</p>
              <p className="mt-1 text-xs text-fg-subtle">Workspace: {session.workspace.name}</p>
            </div>
            <p className="text-xs leading-6 text-fg-subtle">در نسخه وب، Refresh Token فقط در Cookie با HttpOnly، Secure و SameSite=Strict نگهداری می‌شود. تمدید نشست با کنترل Origin و CSRF انجام می‌شود؛ توکن در localStorage یا IndexedDB ذخیره نمی‌شود.</p>
            <Button variant="soft" onClick={() => withBusy(async () => { try { await accountClient.logout(); } finally { await disableNotesSync(getDb(), session.workspace.id).catch(() => undefined); setSyncEnabled(false); setSession(null); setResult(null); } toast.success('از حساب خارج شدید؛ رضایت Sync این دستگاه غیرفعال شد'); })} disabled={busy}>خروج از حساب</Button>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="دستگاه‌های متصل" icon={<LockKeyhole className="size-4" />} description="نشست‌های فعال حساب خود را بررسی و در صورت نیاز لغو کنید." />
          <CardBody className="space-y-3">
            {devices.length === 0 && <p className="text-sm text-fg-subtle">فهرست دستگاه‌ها در دسترس نیست یا دستگاهی ثبت نشده است.</p>}
            {devices.map((device) => (
              <div key={device.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line p-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium">{device.label || device.platform} {device.current ? '· این دستگاه' : ''}</p>
                  <p className="text-xs text-fg-subtle" dir="ltr">{device.platform} · {device.last_seen_at || device.created_at}</p>
                  {device.revoked && <p className="text-xs text-danger">لغوشده</p>}
                </div>
                {!device.current && !device.revoked && (
                  <Button size="sm" variant="danger" disabled={busy} onClick={() => askConfirm({
                    title: 'لغو دسترسی دستگاه',
                    message: 'نشست‌های این دستگاه لغو می‌شوند و برای همگام‌سازی دوباره باید مجدداً وارد شود.',
                    confirmLabel: 'لغو دسترسی',
                    tone: 'danger',
                    onConfirm: async () => {
                      try {
                        await accountClient.revokeDevice(device.id);
                        setDevices(await accountClient.listDevices());
                        toast.success('دسترسی دستگاه لغو شد');
                      } catch (error) { toast.error(messageFor(error)); }
                    },
                  })}>لغو دسترسی</Button>
                )}
              </div>
            ))}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="همگام‌سازی یادداشت‌ها" icon={<ShieldCheck className="size-4" />} description="فقط یادداشت‌ها؛ سایر اطلاعات کاری به این پایلوت متصل نیستند." />
          <CardBody className="space-y-4">
            <Switch
              checked={syncEnabled}
              disabled={!session.workspace.id || syncBusy || busy}
              onChange={(value) => {
                if (value) {
                  askConfirm({
                    title: 'فعال‌سازی همگام‌سازی یادداشت‌ها',
                    message: 'با تأیید، عملیات جدید ایجاد، ویرایش، سنجاق و حذف نرم یادداشت‌های این Workspace در Outbox قرار می‌گیرند. ارسال به سرور فقط با زدن «همگام‌سازی اکنون» انجام می‌شود. یادداشت‌های قدیمی به‌صورت خودکار بارگذاری نمی‌شوند.',
                    confirmLabel: 'می‌پذیرم و فعال می‌کنم',
                    onConfirm: async () => {
                      try {
                        await enableNotesSync(getDb(), session.workspace.id, session.deviceId);
                        setSyncEnabled(true);
                        toast.success('رضایت همگام‌سازی ثبت شد');
                      } catch (error) { toast.error(messageFor(error)); }
                    },
                  });
                } else {
                  disableNotesSync(getDb(), session.workspace.id)
                    .then(() => { setSyncEnabled(false); toast.success('همگام‌سازی غیرفعال شد'); })
                    .catch((error) => toast.error(messageFor(error)));
                }
              }}
              label="رضایت و فعال‌سازی Notes Sync"
              description="خاموش به‌صورت پیش‌فرض؛ غیرفعال‌سازی مانع صف‌شدن عملیات جدید می‌شود."
            />
            <Button variant="primary" icon={<RefreshCw className="size-4" />} disabled={!syncEnabled || syncBusy} onClick={async () => {
              setSyncBusy(true); setResult(null);
              try {
                const stats = await syncNotesOnce(getDb(), accountClient, session.workspace.id);
                setResult(stats);
                toast.success('همگام‌سازی یادداشت‌ها انجام شد');
              } catch (error) { toast.error(messageFor(error)); }
              finally { setSyncBusy(false); }
            }}>
              {syncBusy ? 'در حال همگام‌سازی…' : 'همگام‌سازی اکنون'}
            </Button>
            {result && <p className="text-xs text-fg-muted">ارسال‌شده: {result.pushed} · دریافت‌شده: {result.pulled}</p>}
            <p className="text-xs leading-6 text-fg-subtle">تعارض‌ها در این مرحله حفظ و عملیات مربوطه مسدود می‌شوند؛ ابزار گرافیکی حل تعارض هنوز آماده نیست. این پایلوت برای استفاده عمومی یا داده‌های حساس مالی فعال نشده است.</p>
          </CardBody>
        </Card>
      </div>
    );
  }

  return (
    <Card>
      <CardHeader title="حساب و همگام‌سازی" icon={<LockKeyhole className="size-4" />} description="ورود اختیاری؛ برنامه بدون حساب هم به‌صورت محلی کار می‌کند." />
      <CardBody className="space-y-4">
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant={mode === 'login' ? 'primary' : 'soft'} onClick={() => { setMode('login'); setNotice(''); }}>ورود</Button>
          <Button size="sm" variant={mode === 'register' ? 'primary' : 'soft'} onClick={() => { setMode('register'); setNotice(''); }}>ساخت حساب</Button>
          <Button size="sm" variant={mode === 'forgot' ? 'primary' : 'soft'} onClick={() => { setMode('forgot'); setNotice(''); }}>بازیابی گذرواژه</Button>
        </div>

        {mode === 'login' && (
          <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void withBusy(async () => { const active = await accountClient.login(email.trim(), password); setSession(active); setPassword(''); toast.success('وارد حساب شدید'); }); }}>
            <Field label="ایمیل" required><Input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} dir="ltr" /></Field>
            <Field label="گذرواژه" required><Input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} dir="ltr" /></Field>
            <Button type="submit" variant="primary" disabled={busy || !email.trim() || !password}>{busy ? 'در حال ورود…' : 'ورود'}</Button>
          </form>
        )}

        {mode === 'register' && (
          <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void withBusy(async () => {
            if (password !== confirmPassword) throw new Error('password_mismatch');
            if (new TextEncoder().encode(password).length < 12 || new TextEncoder().encode(password).length > 72) throw new Error('invalid_password');
            await accountClient.register(email.trim(), password);
            setPassword(''); setConfirmPassword(''); setMode('verify');
            setNotice('اگر ثبت‌نام پذیرفته شده باشد، پیام تأیید به ایمیل شما ارسال می‌شود. ایمیل را بررسی کنید.');
          }); }}>
            <Field label="ایمیل" required><Input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} dir="ltr" /></Field>
            <Field label="گذرواژه (۱۲ تا ۷۲ بایت)" required><Input type="password" autoComplete="new-password" required value={password} onChange={(event) => setPassword(event.target.value)} dir="ltr" /></Field>
            <Field label="تکرار گذرواژه" required><Input type="password" autoComplete="new-password" required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} dir="ltr" /></Field>
            <Button type="submit" variant="primary" disabled={busy || !email.trim() || !password || !confirmPassword}>{busy ? 'در حال ثبت‌نام…' : 'ایجاد حساب'}</Button>
          </form>
        )}

        {mode === 'verify' && (
          <div className="space-y-3">
            <p className="text-sm text-fg-muted">کد تأیید یک‌بارمصرفی را که به ایمیل شما فرستاده شده وارد کنید.</p>
            <Field label="کد تأیید" required><Input value={token} onChange={(event) => setToken(event.target.value.trim())} dir="ltr" autoComplete="one-time-code" /></Field>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" disabled={busy || !token.trim()} onClick={() => void withBusy(async () => { await accountClient.verifyEmail(token.trim()); setToken(''); setMode('login'); setNotice('ایمیل تأیید شد؛ اکنون وارد شوید.'); })}>تأیید ایمیل</Button>
              <Button variant="soft" disabled={busy || !email.trim()} onClick={() => void withBusy(async () => { await accountClient.resendVerification(email.trim()); setNotice('اگر حساب نیازمند تأیید باشد، پیام تازه ارسال می‌شود.'); })}>ارسال دوباره کد</Button>
            </div>
          </div>
        )}

        {mode === 'forgot' && (
          <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void withBusy(async () => { await accountClient.requestPasswordReset(email.trim()); setNotice('اگر حسابی با این ایمیل وجود داشته باشد، پیام بازیابی ارسال می‌شود.'); }); }}>
            <Field label="ایمیل حساب" required><Input type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} dir="ltr" /></Field>
            <Button type="submit" variant="primary" disabled={busy || !email.trim()}>ارسال پیوند بازیابی</Button>
            <Button type="button" variant="ghost" onClick={() => setMode('reset')}>کد بازیابی را دارم</Button>
          </form>
        )}

        {mode === 'reset' && (
          <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void withBusy(async () => {
            if (new TextEncoder().encode(password).length < 12 || new TextEncoder().encode(password).length > 72) throw new Error('invalid_password');
            await accountClient.resetPassword(token.trim(), password);
            setToken(''); setPassword(''); setMode('login'); setNotice('گذرواژه تغییر کرد و نشست‌های قبلی لغو شدند.');
          }); }}>
            <Field label="کد بازیابی" required><Input value={token} onChange={(event) => setToken(event.target.value.trim())} dir="ltr" /></Field>
            <Field label="گذرواژه جدید (۱۲ تا ۷۲ بایت)" required><Input type="password" autoComplete="new-password" value={password} onChange={(event) => setPassword(event.target.value)} dir="ltr" /></Field>
            <Button type="submit" variant="primary" disabled={busy || !token.trim() || !password}>تغییر گذرواژه</Button>
          </form>
        )}

        {notice && <p role="status" className="rounded-xl bg-surface-2 p-3 text-sm leading-6 text-fg-muted">{notice}</p>}
        <p role="alert" className="text-sm text-danger">{notice && notice.includes('انجام نشد') ? notice : ''}</p>
        <p className="text-xs leading-6 text-fg-subtle">نشست این نسخه فقط تا زمانی که صفحه باز است نگهداری می‌شود؛ توکن‌ها در localStorage، IndexedDB یا Cookie نوشته نمی‌شوند. برای نسخه وب با refresh ماندگار، طراحی HttpOnly Secure SameSite و CSRF هنوز لازم است.</p>
      </CardBody>
    </Card>
  );
}
