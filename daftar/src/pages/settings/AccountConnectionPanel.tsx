import { useCallback, useEffect, useState } from 'react';
import { isTauri } from '@tauri-apps/api/core';
import { AlertCircle, CheckCircle2, CloudOff, RefreshCw } from 'lucide-react';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { getAppMode } from '@/db/db';
import { checkSyncApiHealth, getAccountApiBaseUrl, getSyncApiBaseUrl, loadRuntimeApiConfig } from '@/auth/web-sync-account';
import { AccountSyncSettings } from './AccountSync';

type ConnectionState = 'not-configured' | 'checking' | 'connected' | 'unavailable';

export function AccountConnectionPanel() {
  const native = isTauri();
  const demo = getAppMode() === 'demo';
  const [state, setState] = useState<ConnectionState>('checking');
  const [checking, setChecking] = useState(false);
  const [accountLoginEnabled, setAccountLoginEnabled] = useState(false);
  const [accountSyncEnabled, setAccountSyncEnabled] = useState(false);
  const [lastChecked, setLastChecked] = useState<string | null>(null);

  const checkConnection = useCallback(async () => {
    if (native || demo) return;
    setChecking(true);
    setState('checking');
    try {
      // This is the first network access in this flow and happens only while
      // the user is viewing the Account and Sync tab (or presses Retry).
      const configuredApi = await loadRuntimeApiConfig();
      const loginEnabled = getAccountApiBaseUrl() !== null;
      const syncEnabled = getSyncApiBaseUrl() !== null;
      setAccountLoginEnabled(loginEnabled);
      setAccountSyncEnabled(syncEnabled);

      if (!configuredApi) {
        setState('not-configured');
      } else {
        const available = await checkSyncApiHealth(configuredApi);
        setState(available ? 'connected' : 'unavailable');
      }
      setLastChecked(new Date().toLocaleTimeString());
    } catch {
      setState('unavailable');
    } finally {
      setChecking(false);
    }
  }, [native, demo]);

  useEffect(() => {
    if (!native && !demo) void checkConnection();
  }, [native, demo, checkConnection]);

  if (native || demo) return <AccountSyncSettings />;

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader
          title="ارتباط با سرویس"
          description="برنامه محلی و آفلاین باقی می‌ماند؛ دریافت تنظیمات و بررسی اتصال فقط با بازکردن این بخش انجام می‌شود."
          icon={<RefreshCw className="size-4" />}
        />
        <CardBody className="space-y-3">
          {state === 'checking' && <p className="text-sm text-fg-muted">در حال بررسی دسترسی سرویس…</p>}
          {state === 'not-configured' && (
            <div className="flex items-start gap-2 text-sm text-fg-muted">
              <AlertCircle className="mt-1 size-4 shrink-0 text-warning" />
              <p>نشانی سرویس تنظیم نشده یا فایل پیکربندی در دسترس نیست. این موضوع روی کارکرد آفلاین و اطلاعات محلی اثری ندارد.</p>
            </div>
          )}
          {state === 'connected' && (
            <div className="flex items-center gap-2 text-sm text-success">
              <CheckCircle2 className="size-4" />
              <span>سرویس دفتر کار در دسترس است. هنوز هیچ اطلاعات شخصی ارسال نشده است.</span>
            </div>
          )}
          {state === 'unavailable' && (
            <div className="flex items-start gap-2 text-sm text-fg-muted">
              <CloudOff className="mt-1 size-4 shrink-0 text-warning" />
              <p>در حال حاضر ارتباط با سرویس برقرار نشد. برنامه و اطلاعات محلی شما بدون تغییر قابل استفاده‌اند.</p>
            </div>
          )}
          <Button size="sm" variant="soft" icon={<RefreshCw className="size-4" />} disabled={checking} onClick={() => void checkConnection()}>
            {checking ? 'در حال بررسی…' : 'بررسی دوباره اتصال'}
          </Button>
          {lastChecked && <p className="text-xs text-fg-subtle">آخرین بررسی: {lastChecked}</p>}
          <p className="text-xs leading-6 text-fg-subtle">این بررسی فقط یک فایل تنظیمات عمومی و سپس GET سلامت سرویس را می‌خواند؛ درخواست سلامت بدون کوکی، توکن یا داده‌های شماست. نتیجه «متصل» فقط دسترسی سرویس را نشان می‌دهد و به معنی فعال‌شدن همگام‌سازی نیست.</p>
        </CardBody>
      </Card>
      {state === 'connected' && accountLoginEnabled && <AccountSyncSettings allowWorkspaceSync={accountSyncEnabled} />}
      {state === 'connected' && accountLoginEnabled && !accountSyncEnabled && (
        <p className="text-xs leading-6 text-fg-subtle">ورود و مدیریت حساب فعال است؛ همگام‌سازی داده‌های کاری همچنان غیرفعال است و تا تأیید جداگانه قابل استفاده نیست.</p>
      )}
      {state === 'connected' && !accountLoginEnabled && (
        <Card>
          <CardBody>
            <p className="text-sm leading-7 text-fg-muted">ارتباط پایه برقرار است. ورود حساب و همگام‌سازی تا فعال‌سازی جداگانه توسط مالک خاموش می‌مانند.</p>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
