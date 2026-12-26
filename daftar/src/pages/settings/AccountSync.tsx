import { useCallback, useEffect, useMemo, useState } from 'react';
import { isTauri } from '@tauri-apps/api/core';
import { AlertCircle, Cloud, LockKeyhole, RefreshCw, ShieldCheck, UserRound } from 'lucide-react';
import { toast } from 'sonner';
import { getAppMode, getDb } from '@/db/db';
import { askConfirm } from '@/store/ui';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Field, Input, Switch } from '@/components/ui/Field';
import { enableWorkspaceSync, disableWorkspaceSync, queueWorkspaceBootstrap, resolveWorkspaceConflict, syncWorkspaceOnce } from '@/sync/workspace-client';
import { restoreWorkspaceSnapshot } from '@/sync/workspace-snapshot-client';
import type { SyncConflict } from '@/sync/types';
import { getAccountApiBaseUrl, getSyncApiBaseUrl, getWebSyncAccountClient, getNativeSyncAccountClient, loadRuntimeApiConfig } from '@/auth/web-sync-account';
import type { SyncAccountClient, SyncAccountProfile, SyncSession } from '@/auth/sync-client';
import { useNotesWorkspace } from '@/sync/workspace-scope';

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
    invalid_profile: 'نام نمایشی معتبر نیست؛ حداکثر ۱۶۰ نویسه وارد کنید.',
    invalid_email: 'نشانی ایمیل معتبر نیست.',
    email_unavailable: 'این نشانی ایمیل قبلاً استفاده شده یا در انتظار تأیید است.',
    email_unchanged: 'نشانی جدید با نشانی فعلی یکسان است.',
    service_unavailable: 'سرویس حساب در دسترس نیست؛ بعداً دوباره تلاش کنید.',
    sync_not_enabled: 'همگام‌سازی این Workspace فعال نیست.',
    bootstrap_requires_fresh_cursor: 'برای انتقال اولیه امن، ابتدا باید همگام‌سازی از ابتدای سابقه سرور آغاز شود؛ این Workspace قبلاً همگام‌سازی شده و به بررسی تکمیلی نیاز دارد.',
    workspace_mismatch: 'Workspace نشست با Workspace انتخاب‌شده یکسان نیست.',
    remote_snapshot_unavailable: 'نسخه معتبر سرور هنوز دریافت نشده است؛ ابتدا همگام‌سازی را دوباره اجرا کنید.',
    local_note_missing: 'نسخه محلی یادداشت پیدا نشد؛ تعارض قابل حل نیست.',
    note_workspace_scope_mismatch: 'این یادداشت متعلق به Workspace دیگری است؛ برای جلوگیری از انتقال یا بازنویسی بین فضاها، تعارض از این Workspace قابل حل نیست.',
    note_local_references_unavailable: 'این یادداشت هنوز به دسته، مشتری، پروژه یا ایده محلی وابسته است. ابتدا در حالت محلی این ارتباط‌ها را حذف کنید؛ سپس تعارض را دوباره بررسی کنید.',
    device_mismatch: 'رضایت Sync برای دستگاه دیگری ثبت شده است؛ این دستگاه باید جداگانه تأیید شود.',
    conflict_remote_snapshot_incomplete: 'نسخه سرور کامل نیست؛ ابتدا Snapshot را دریافت کنید.',
    workspace_collision_requires_manual_remap: 'شناسه این رکورد در فضای محلی دیگری استفاده شده است؛ برای جلوگیری از بازنویسی، تغییر شناسه باید دستی انجام شود.',
    conflict_has_following_operations: 'برای این رکورد عملیات جدیدتری در صف وجود دارد؛ ابتدا همگام‌سازی و دریافت تعارض‌های جدید را انجام دهید.',
    snapshot_digest_mismatch: 'صحت یکی از صفحه‌های Snapshot تأیید نشد؛ هیچ داده زنده‌ای جایگزین نشده است.',
    sync_reference_unavailable: 'رکورد وابسته هنوز در سرور موجود نیست؛ پس از ارسال رکوردهای پایه دوباره تلاش می‌شود.',
    snapshot_contains_unsupported_entity: 'Snapshot شامل نوع قدیمی یا پشتیبانی‌نشده است؛ هیچ داده زنده‌ای جایگزین نشد.',
  };
  return messages[code] ?? 'عملیات انجام نشد. اتصال و تنظیمات سرویس را بررسی کنید.';
}

export function AccountSyncSettings() {
  const native = useMemo(() => isTauri(), []);
  const demo = getAppMode() === 'demo';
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
  const [deletePassword, setDeletePassword] = useState('');
  const [currentAccountPassword, setCurrentAccountPassword] = useState('');
  const [newAccountPassword, setNewAccountPassword] = useState('');
  const [profile, setProfile] = useState<SyncAccountProfile | null>(null);
  const [displayName, setDisplayName] = useState('');
  const [newAccountEmail, setNewAccountEmail] = useState('');
  const [emailChangePassword, setEmailChangePassword] = useState('');
  const [emailChangeToken, setEmailChangeToken] = useState('');
  const [securityEvents, setSecurityEvents] = useState<Awaited<ReturnType<SyncAccountClient['listSecurityEvents']>>>([]);
  const [syncBusy, setSyncBusy] = useState(false);
  const [result, setResult] = useState<{ pushed: number; pulled: number } | null>(null);
  const [notice, setNotice] = useState('');
  const [conflicts, setConflicts] = useState<SyncConflict[]>([]);
  const [conflictBusy, setConflictBusy] = useState<string | null>(null);
  const activeWorkspaceId = useNotesWorkspace((s) => s.activeWorkspaceId);
  const setActiveWorkspaceId = useNotesWorkspace((s) => s.setActiveWorkspaceId);
  const workspaceSelectionReady = !activeWorkspaceId || session?.workspace.id === activeWorkspaceId;

  const refreshConflicts = useCallback(async (workspaceId: string) => {
    const items = await getDb().sync_conflicts.where('workspaceId').equals(workspaceId)
      .filter((item) => item.resolvedAt === null)
      .toArray();
    setConflicts(items.sort((a, b) => a.createdAt.localeCompare(b.createdAt)));
  }, []);

  useEffect(() => {
    if (demo) return;
    let live = true;
    const initialize = async () => {
      try {
        // Runtime configuration is loaded only after the user opens Account and Sync.
        // Native clients use the same explicit feature gate as Web and never fall back
        // to an embedded or guessed API endpoint.
        await loadRuntimeApiConfig();
        if (!live || !getAccountApiBaseUrl()) return;
        const account = native ? getNativeSyncAccountClient() : getWebSyncAccountClient();
        setClient(account);
        setSession(account.currentSession);
        const restored = await account.restoreSession();
        if (live) setSession(restored);
      } catch (error) {
        if (live) toast.error(messageFor(error));
      }
    };
    void initialize();
    return () => { live = false; };
  }, [native, demo]);

  const sessionUserId = session?.user.id;
  useEffect(() => {
    if (!client || !sessionUserId) {
      setProfile(null);
      setDisplayName('');
      return;
    }
    let live = true;
    setProfile(null);
    client.getProfile()
      .then((value) => {
        if (!live) return;
        setProfile(value);
        setDisplayName(value.display_name);
      })
      .catch((error) => { if (live) toast.error(messageFor(error)); });
    return () => { live = false; };
  }, [client, sessionUserId]);
  useEffect(() => {
    if (!client || !sessionUserId) return;
    let live = true;
    if (!activeWorkspaceId) {
      client.clearWorkspaceSelection();
      setSession(client.currentSession);
      return () => { live = false; };
    }
    client.listWorkspaces()
      .then((memberships) => {
        if (!live) return;
        const selected = memberships.find((membership) => membership.id === activeWorkspaceId);
        if (selected) client.selectWorkspace(selected);
        else setActiveWorkspaceId(null);
        if (live) setSession(client.currentSession);
      })
      .catch((error) => { if (live) toast.error(messageFor(error)); });
    return () => { live = false; };
  }, [activeWorkspaceId, client, sessionUserId, setActiveWorkspaceId]);

  useEffect(() => {
    let live = true;
    setSecurityEvents([]);
    if (!session) {
      setSyncEnabled(false);
      setConflicts([]);
      return () => { live = false; };
    }
    getDb().sync_state.get(session.workspace.id)
      .then((state) => { if (live) setSyncEnabled(state?.syncEnabled === true); })
      .catch(() => { if (live) setSyncEnabled(false); });
    refreshConflicts(session.workspace.id).catch(() => { if (live) setConflicts([]); });
    if (client) client.listDevices().then((items) => { if (live) setDevices(items); }).catch(() => { if (live) setDevices([]); });
    return () => { live = false; };
  }, [session, client, refreshConflicts, syncEnabled]);

  const withBusy = async (operation: () => Promise<void>) => {
    setBusy(true);
    setNotice('');
    try { await operation(); }
    catch (error) { setNotice(messageFor(error)); }
    finally { setBusy(false); }
  };

  const accountClient = client;

  if (demo) {
    return (
      <Card>
        <CardHeader title="حساب و همگام‌سازی" icon={<Cloud className="size-4" />} />
        <CardBody><p className="text-sm leading-7 text-fg-muted">در نسخه نمایشی، حساب و همگام‌سازی شبکه‌ای غیرفعال است و پایگاه داده نمایشی از داده‌های واقعی جدا می‌ماند.</p></CardBody>
      </Card>
    );
  }

  if (!getAccountApiBaseUrl() || !accountClient) {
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
          <CardHeader title="حساب متصل" icon={<UserRound className="size-4" />} description={native ? 'Access Token فقط در حافظه و Refresh Token فقط در مخزن امن سیستم‌عامل نگهداری می‌شود.' : 'Access Token در حافظه و Refresh Token در Cookie امن مرورگر نگهداری می‌شود.'} />
          <CardBody className="space-y-3">
            <div className="rounded-xl bg-surface-2 p-3 text-sm">
              <p className="font-semibold text-fg" dir="ltr">{session.user.email}</p>
              <p className="mt-1 text-xs text-fg-subtle">Workspace: {session.workspace.name}</p>
            </div>
            <p className="text-xs leading-6 text-fg-subtle">{native ? 'در نسخه Native، Refresh Token فقط در Keychain/Keystore یا مخزن امن سیستم‌عامل نگهداری می‌شود؛ هیچ نسخه‌ای در localStorage یا فایل نوشته نمی‌شود.' : 'در نسخه وب، Refresh Token فقط در Cookie با HttpOnly، Secure و SameSite=Strict نگهداری می‌شود. تمدید نشست با کنترل Origin و CSRF انجام می‌شود؛ توکن در localStorage یا IndexedDB ذخیره نمی‌شود.'}</p>
            <Button variant="soft" onClick={() => withBusy(async () => { try { await accountClient.logout(); } finally { await disableWorkspaceSync(getDb(), session.workspace.id).catch(() => undefined); setSyncEnabled(false); setActiveWorkspaceId(null); accountClient.clearWorkspaceSelection(); setSession(null); setResult(null); } toast.success('از حساب خارج شدید؛ رضایت Sync این دستگاه غیرفعال شد'); })} disabled={busy}>خروج از حساب</Button>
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
            <Button size="sm" variant="soft" disabled={busy || !devices.some((device) => !device.current && !device.revoked)} onClick={() => askConfirm({
              title: 'خروج از سایر دستگاه‌ها',
              message: 'دسترسی همه دستگاه‌های دیگر لغو می‌شود. این دستگاه فعلی متصل باقی می‌ماند.',
              confirmLabel: 'لغو نشست‌های دیگر',
              tone: 'danger',
              onConfirm: async () => {
                await withBusy(async () => {
                  const activeOthers = devices.filter((device) => !device.current && !device.revoked);
                  for (const device of activeOthers) await accountClient.revokeDevice(device.id);
                  setDevices(await accountClient.listDevices());
                  toast.success('دسترسی سایر دستگاه‌ها لغو شد');
                });
              },
            })}>خروج از سایر دستگاه‌ها</Button>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="مدیریت حساب" icon={<UserRound className="size-4" />} description="دریافت نسخه‌ای از اطلاعات حساب یا ثبت درخواست حذف حساب." />
          <CardBody className="space-y-4">
            <div className="space-y-3 border-b border-line pb-4">
              <p className="text-sm font-semibold">پروفایل حساب</p>
              <p className="text-xs text-fg-subtle" dir="ltr">{profile?.email ?? session.user.email}</p>
              <Field label="نام نمایشی">
                <Input value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={160} />
              </Field>
              <Button variant="soft" disabled={busy || !profile || displayName === profile.display_name} onClick={() => void withBusy(async () => {
                await accountClient.updateProfile(displayName);
                const updated = await accountClient.getProfile();
                setProfile(updated);
                setDisplayName(updated.display_name);
                setNotice('پروفایل ذخیره شد.');
              })}>ذخیره پروفایل</Button>
            </div>
            <div className="space-y-3 border-b border-line pb-4">
              <p className="text-sm font-semibold">تغییر نشانی ایمیل</p>
              <p className="text-xs text-fg-subtle">ایمیل فعلی: <span dir="ltr">{profile?.email ?? session.user.email}</span></p>
              {profile?.pending_email && <p className="text-xs text-warning">در انتظار تأیید: <span dir="ltr">{profile.pending_email}</span></p>}
              <Field label="نشانی ایمیل جدید" required>
                <Input type="email" autoComplete="email" value={newAccountEmail} onChange={(event) => setNewAccountEmail(event.target.value)} dir="ltr" />
              </Field>
              <Field label="گذرواژه فعلی برای تأیید درخواست" required>
                <Input type="password" autoComplete="current-password" value={emailChangePassword} onChange={(event) => setEmailChangePassword(event.target.value)} dir="ltr" />
              </Field>
              <Button variant="soft" disabled={busy || !newAccountEmail.trim() || !emailChangePassword} onClick={() => void withBusy(async () => {
                await accountClient.requestEmailChange(emailChangePassword, newAccountEmail.trim());
                setEmailChangePassword('');
                const updated = await accountClient.getProfile();
                setProfile(updated);
                setNotice('کد تأیید به نشانی ایمیل جدید ارسال شد. تا زمان تأیید، ایمیل فعلی حساب فعال می‌ماند.');
              })}>ارسال کد تأیید به ایمیل جدید</Button>
              <Field label="کد تأیید ایمیل جدید">
                <Input value={emailChangeToken} onChange={(event) => setEmailChangeToken(event.target.value.trim())} dir="ltr" autoComplete="one-time-code" />
              </Field>
              <Button variant="soft" disabled={busy || !emailChangeToken.trim() || !profile?.pending_email} onClick={() => void withBusy(async () => {
                const verifiedEmail = profile?.pending_email ?? '';
                await accountClient.confirmEmailChange(emailChangeToken.trim());
                setEmailChangeToken('');
                if (verifiedEmail) setEmail(verifiedEmail);
                setSession(null);
                setMode('login');
                setNotice('نشانی ایمیل تغییر کرد و نشست‌های قبلی لغو شدند. اکنون با ایمیل جدید دوباره وارد شوید.');
              })}>تأیید ایمیل و خروج از همه دستگاه‌ها</Button>
            </div>
            <div className="space-y-3 border-b border-line pb-4">
              <p className="text-sm font-semibold">تغییر گذرواژه</p>
              <Field label="گذرواژه فعلی" required>
                <Input type="password" autoComplete="current-password" value={currentAccountPassword} onChange={(event) => setCurrentAccountPassword(event.target.value)} dir="ltr" />
              </Field>
              <Field label="گذرواژه جدید (حداقل ۱۲ نویسه)" required>
                <Input type="password" autoComplete="new-password" value={newAccountPassword} onChange={(event) => setNewAccountPassword(event.target.value)} dir="ltr" />
              </Field>
              <Button variant="soft" disabled={busy || currentAccountPassword.length === 0 || newAccountPassword.length < 12} onClick={() => askConfirm({
                title: 'تغییر گذرواژه حساب',
                message: 'پس از تغییر گذرواژه، نشست‌های همه دستگاه‌ها لغو می‌شوند و باید دوباره وارد حساب شوید.',
                confirmLabel: 'تغییر گذرواژه و خروج از همه دستگاه‌ها',
                tone: 'danger',
                onConfirm: async () => {
                  await withBusy(async () => {
                    await accountClient.changePassword(currentAccountPassword, newAccountPassword);
                    setCurrentAccountPassword('');
                    setNewAccountPassword('');
                    setSession(null);
                    setNotice('گذرواژه تغییر کرد و همه نشست‌ها لغو شدند. برای ادامه دوباره وارد شوید.');
                  });
                },
              })}>تغییر گذرواژه</Button>
            </div>
            <div className="space-y-2 border-b border-line pb-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold">تاریخچه امنیتی حساب</p>
                <Button size="sm" variant="soft" disabled={busy} onClick={() => withBusy(async () => setSecurityEvents(await accountClient.listSecurityEvents()))}>بارگذاری رویدادها</Button>
              </div>
              {securityEvents.length === 0 ? <p className="text-xs text-fg-subtle">برای مشاهده رویدادهای اخیر، «بارگذاری رویدادها» را بزنید.</p> : (
                <ul className="space-y-2">
                  {securityEvents.map((event) => (
                    <li key={event.id} className="rounded-lg border border-line p-2">
                      <p className="text-xs font-medium" dir="ltr">{event.event_type} · {event.outcome}</p>
                      <p className="mt-1 text-xs text-fg-subtle" dir="ltr">{event.created_at}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="space-y-2">
              <p className="text-sm text-fg-muted">می‌توانید داده‌های قابل‌خروجی حساب را به‌صورت فایل JSON دریافت کنید.</p>
              <Button variant="soft" disabled={busy} onClick={() => withBusy(async () => {
                const data = await accountClient.exportAccount();
                const blob = new Blob([JSON.stringify(data, null, 2) ?? '{}'], { type: 'application/json;charset=utf-8' });
                const url = URL.createObjectURL(blob);
                const anchor = document.createElement('a');
                anchor.href = url;
                anchor.download = 'daftarkar-account-export.json';
                document.body.appendChild(anchor);
                anchor.click();
                anchor.remove();
                window.setTimeout(() => URL.revokeObjectURL(url), 1000);
                toast.success('خروجی اطلاعات حساب آماده شد');
              })}>دریافت خروجی اطلاعات حساب</Button>
            </div>
            <div className="space-y-2 border-t border-line pt-4">
              <p className="text-sm font-semibold text-danger">درخواست حذف حساب</p>
              <p className="text-xs leading-6 text-fg-muted">برای جلوگیری از حذف ناخواسته، گذرواژه فعلی لازم است. درخواست نهایی از طریق ایمیل تأیید می‌شود؛ این عملیات در این مرحله داده‌ها را فوراً پاک نمی‌کند.</p>
              <Field label="گذرواژه فعلی" required>
                <Input type="password" autoComplete="current-password" value={deletePassword} onChange={(event) => setDeletePassword(event.target.value)} dir="ltr" />
              </Field>
              <Button variant="danger" disabled={busy || !deletePassword} onClick={() => askConfirm({
                title: 'ثبت درخواست حذف حساب',
                message: 'درخواست حذف به سرویس ارسال می‌شود و در صورت واجد شرایط بودن، پیوند تأیید به ایمیل حساب فرستاده خواهد شد. حذف نهایی بدون تأیید ایمیلی انجام نمی‌شود.',
                confirmLabel: 'ارسال درخواست حذف',
                tone: 'danger',
                onConfirm: async () => {
                  await withBusy(async () => {
                    await accountClient.requestAccountDeletion(deletePassword);
                    setDeletePassword('');
                    setNotice('اگر درخواست واجد شرایط باشد، پیام تأیید حذف به ایمیل حساب ارسال می‌شود.');
                  });
                },
              })}>درخواست حذف حساب</Button>
            </div>
          </CardBody>
        </Card>

        {getSyncApiBaseUrl() && (
<Card>
          <CardHeader title="همگام‌سازی کامل Workspace" icon={<ShieldCheck className="size-4" />} description="داده‌های کاری انتخاب‌شده؛ ۲۱ موجودیت دامنه‌ای با رضایت صریح و حفظ حالت آفلاین." />
          <CardBody className="space-y-4">
            <Switch
              checked={syncEnabled}
              disabled={!session.workspace.id || !workspaceSelectionReady || syncBusy || busy}
              onChange={(value) => {
                if (value) {
                  askConfirm({
                    title: 'فعال‌سازی همگام‌سازی Workspace',
                    message: 'با تأیید، رکوردهای جدیدی که در Workspace انتخاب‌شده ایجاد می‌کنید و تغییرات رکوردهای از قبل متعلق به همین Workspace در صف همگام‌سازی قرار می‌گیرند. رکوردهای قدیمی محلی یا متعلق به فضای دیگر خودکار منتقل نمی‌شوند. ارسال شبکه فقط با زدن «همگام‌سازی اکنون» انجام می‌شود.',
                    confirmLabel: 'می‌پذیرم و فعال می‌کنم',
                    onConfirm: async () => {
                      try {
                        const workspaceId = activeWorkspaceId ?? session.workspace.id;
                        if (!activeWorkspaceId) setActiveWorkspaceId(workspaceId);
                        await enableWorkspaceSync(getDb(), workspaceId, session.deviceId);
                        setSyncEnabled(true);
                        const queued = await queueWorkspaceBootstrap(getDb(), workspaceId);
                        toast.success(`رضایت ثبت شد؛ ${queued.queued} رکورد برای ارسال بعدی آماده شد${queued.skippedReferences ? ` و ${queued.skippedReferences} رکورد به‌دلیل ارجاع محلی ناسازگار کنار گذاشته شد` : ''}`);
                      } catch (error) { toast.error(messageFor(error)); }
                    },
                  });
                } else {
                  disableWorkspaceSync(getDb(), session.workspace.id)
                    .then(() => { setSyncEnabled(false); toast.success('همگام‌سازی Workspace غیرفعال شد'); })
                    .catch((error) => toast.error(messageFor(error)));
                }
              }}
              label="رضایت و فعال‌سازی Full Workspace Sync"
              description="خاموش به‌صورت پیش‌فرض؛ داده‌های محلی و اطلاعات دستگاهی خارج از Sync باقی می‌مانند."
            />
            <p className="text-xs leading-6 text-fg-subtle">
              Workspace فعال: <strong>{session.workspace.name}</strong>. با انتخاب این فضا، رکوردهای جدید در ماژول‌های کاری به همین Workspace تعلق می‌گیرند. رکوردهای قدیمی با مالکیت محلی یا نامشخص همچنان محلی می‌مانند و برای انتقال آن‌ها باید مسیر مهاجرت جداگانه و تأییدشده طراحی شود.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" icon={<RefreshCw className="size-4" />} disabled={!syncEnabled || !workspaceSelectionReady || syncBusy} onClick={async () => {
                setSyncBusy(true); setResult(null);
                try {
                  const queued = await queueWorkspaceBootstrap(getDb(), session.workspace.id);
                  const stats = await syncWorkspaceOnce(getDb(), accountClient, session.workspace.id);
                  setResult(stats);
                  if (queued.queued > 0) toast.info(`${queued.queued} رکورد آماده ارسال شد`);
                  await refreshConflicts(session.workspace.id);
                  toast.success('همگام‌سازی کامل Workspace انجام شد');
                } catch (error) { toast.error(messageFor(error)); }
                finally { setSyncBusy(false); }
              }}>
                {syncBusy ? 'در حال همگام‌سازی…' : 'همگام‌سازی اکنون'}
              </Button>
              <Button variant="soft" disabled={!syncEnabled || !workspaceSelectionReady || syncBusy} onClick={() => askConfirm({
                title: 'بازیابی Snapshot کامل Workspace',
                message: 'یک نسخه ثابت از تمام رکوردهای سرور دریافت می‌شود. رکوردهای محلیِ در تعارض یا متعلق به Workspace دیگر بازنویسی نمی‌شوند و برای بررسی نگه داشته خواهند شد. ادامه می‌دهید؟',
                confirmLabel: 'دریافت و اعمال Snapshot',
                onConfirm: async () => {
                  setSyncBusy(true);
                  try {
                    const snapshot = await restoreWorkspaceSnapshot(getDb(), accountClient, session.workspace.id);
                    await refreshConflicts(session.workspace.id);
                    toast.success(`Snapshot دریافت شد؛ ${snapshot.applied} رکورد اعمال و ${snapshot.conflicts} تعارض نگه‌داری شد`);
                  } catch (error) { toast.error(messageFor(error)); }
                  finally { setSyncBusy(false); }
                },
              })}>بازیابی Snapshot</Button>
            </div>
            {result && <p className="text-xs text-fg-muted">ارسال‌شده: {result.pushed} · دریافت‌شده: {result.pulled}</p>}
            {conflicts.length > 0 && (
              <div className="space-y-3 rounded-xl border border-warning/40 p-3">
                <div>
                  <p className="text-sm font-semibold text-fg">تعارض‌های Workspace ({conflicts.length})</p>
                  <p className="mt-1 text-xs leading-6 text-fg-muted">نسخه محلی و سرور برای هر رکورد جداگانه نمایش داده می‌شود. انتخاب خودکار یا آخرین‌نویس برنده وجود ندارد.</p>
                </div>
                {conflicts.map((conflict) => {
                  const label = (snapshot: Record<string, unknown>, fallback: string) => {
                    for (const key of ['title', 'name', 'fullName', 'full_name', 'description']) {
                      if (typeof snapshot[key] === 'string' && snapshot[key]) return snapshot[key] as string;
                    }
                    return fallback;
                  };
                  const localTitle = label(conflict.localSnapshot, 'نسخه محلی');
                  const remoteTitle = label(conflict.remoteSnapshot, 'نسخه سرور دریافت نشده');
                  const collision = ['snapshot_workspace_collision', 'workspace_scope_collision', 'snapshot_unique_index_collision'].includes(conflict.reason);
                  const canResolve = !collision && conflict.remoteSnapshot.id === conflict.entityId
                    && conflict.remoteSnapshot.workspaceId === conflict.workspaceId
                    && Number.isSafeInteger(conflict.remoteSnapshot.serverRevision)
                    && Number(conflict.remoteSnapshot.serverRevision) > 0
                    && conflict.localSnapshot.id === conflict.entityId
                    && conflict.localSnapshot.workspaceId === conflict.workspaceId;
                  return (
                    <div key={conflict.id} className="space-y-3 rounded-lg bg-surface-2 p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-fg">{conflict.entityType} · {conflict.entityId}</p>
                        <p className="text-xs text-fg-subtle">{conflict.reason}</p>
                      </div>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="min-w-0">
                          <p className="text-xs text-fg-subtle">نسخه محلی</p>
                          <p className="break-words text-sm font-medium">{localTitle}</p>
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs text-fg-subtle">نسخه سرور</p>
                          <p className="break-words text-sm font-medium">{remoteTitle}</p>
                        </div>
                      </div>
                      {collision ? (
                        <p className="text-xs leading-6 text-warning">شناسه یا قید یکتای این رکورد با داده محلی تداخل دارد؛ حل خودکار غیرفعال است تا هیچ داده‌ای بازنویسی نشود.</p>
                      ) : (
                        <div className="flex flex-wrap gap-2">
                          <Button size="sm" variant="primary" disabled={!canResolve || conflictBusy !== null} onClick={async () => {
                            setConflictBusy(conflict.id);
                            try {
                              await resolveWorkspaceConflict(getDb(), conflict.id, 'keep_local');
                              await refreshConflicts(session.workspace.id);
                              toast.success('نسخه محلی حفظ و برای ارسال مجدد صف شد');
                            } catch (error) { toast.error(messageFor(error)); }
                            finally { setConflictBusy(null); }
                          }}>{conflictBusy === conflict.id ? 'در حال ثبت…' : 'حفظ نسخه محلی'}</Button>
                          <Button size="sm" variant="danger" disabled={!canResolve || conflictBusy !== null} onClick={() => askConfirm({
                            title: 'جایگزینی با نسخه سرور',
                            message: 'نسخه محلی این رکورد با نسخه دریافت‌شده از سرور جایگزین می‌شود و عملیات محلی متناظر کنار گذاشته خواهد شد.',
                            confirmLabel: 'جایگزینی با نسخه سرور', tone: 'danger',
                            onConfirm: async () => {
                              setConflictBusy(conflict.id);
                              try {
                                await resolveWorkspaceConflict(getDb(), conflict.id, 'use_remote');
                                await refreshConflicts(session.workspace.id);
                                toast.success('نسخه سرور جایگزین شد');
                              } catch (error) { toast.error(messageFor(error)); }
                              finally { setConflictBusy(null); }
                            },
                          })}>استفاده از نسخه سرور</Button>
                        </div>
                      )}
                      {!canResolve && !collision && <p className="text-xs text-fg-subtle">برای حل این تعارض ابتدا باید Snapshot کامل و معتبر هر دو نسخه دریافت شود.</p>}
                    </div>
                  );
                })}
              </div>
            )}
            <p className="text-xs leading-6 text-fg-subtle">حفظ نسخه محلی آن را با revision سرور برای ارسال مجدد آماده می‌کند. انتخاب نسخه سرور فقط رکورد همین Workspace را جایگزین می‌کند. تعارض شناسه‌های متعلق به فضاهای دیگر نیازمند اصلاح دستی است.</p>
          </CardBody>
        </Card>
)}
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
        <p className="text-xs leading-6 text-fg-subtle">نشست وب با Cookie امن HttpOnly، Secure و SameSite نگهداری می‌شود؛ Access Token فقط در حافظه است و توکن‌ها در localStorage یا IndexedDB ذخیره نمی‌شوند.</p>
      </CardBody>
    </Card>
  );
}
