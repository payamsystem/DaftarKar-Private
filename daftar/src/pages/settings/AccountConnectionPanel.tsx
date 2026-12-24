import { useCallback, useEffect, useState } from 'react';
import { isTauri } from '@tauri-apps/api/core';
import { AlertCircle, CheckCircle2, CloudOff, RefreshCw } from 'lucide-react';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { getAppMode } from '@/db/db';
import { checkSyncApiHealth, getRuntimeApiBaseUrl, getSyncApiBaseUrl } from '@/auth/web-sync-account';
import { AccountSyncSettings } from './AccountSync';

type ConnectionState = 'not-configured' | 'checking' | 'connected' | 'unavailable';

export function AccountConnectionPanel() {
  const native = isTauri();
  const demo = getAppMode() === 'demo';
  const apiBaseUrl = getRuntimeApiBaseUrl();
  const accountSyncEnabled = getSyncApiBaseUrl() !== null;
  const [state, setState] = useState<ConnectionState>(() => apiBaseUrl ? 'checking' : 'not-configured');
  const [checking, setChecking] = useState(false);
  const [lastChecked, setLastChecked] = useState<string | null>(null);

  const checkConnection = useCallback(async () => {
    if (!apiBaseUrl) {
      setState('not-configured');
      return;
    }
    setChecking(true);
    setState('checking');
    const available = await checkSyncApiHealth(apiBaseUrl);
    setState(available ? 'connected' : 'unavailable');
    setLastChecked(new Date().toLocaleTimeString());
    setChecking(false);
  }, [apiBaseUrl]);

  useEffect(() => {
    if (!native && !demo && apiBaseUrl) void checkConnection();
  }, [native, demo, apiBaseUrl, checkConnection]);

  if (native || demo) return <AccountSyncSettings />;

  return (
    <div className="space-y-5">
      <Card>
        <CardHeader
          title="ارتباط با سرویس"
          description="برنامه محلی و آفلاین باقی می‌ماند؛ این بررسی فقط با بازکردن این بخش انجام می‌شود."
          icon={<RefreshCw className="size-4" />}
        />
        <CardBody className="space-y-3">
          {state === 'not-configured' && (
            <div className="flex items-start gap-2 text-sm text-fg-muted">
              <AlertCircle className="mt-1 size-4 shrink-0 text-warning" />
              <p>نشانی سرویس هنوز تنظیم نشده است. مدیر برنامه باید فایل عمومی <code dir="ltr">runtime-config.js</code> را در ریشه سایت برنامه تنظیم کند؛ این نشانی داخل فایل‌های build قرار نمی‌گیرد.</p>
            </div>
          )}
          {state === 'checking' && <p className="text-sm text-fg-muted">در حال بررسی دسترسی سرویس…</p>}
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
          {apiBaseUrl && (
            <Button size="sm" variant="soft" icon={<RefreshCw className="size-4" />} disabled={checking} onClick={() => void checkConnection()}>
              {checking ? 'در حال بررسی…' : 'بررسی دوباره اتصال'}
            </Button>
          )}
          {lastChecked && <p className="text-xs text-fg-subtle">آخرین بررسی: {lastChecked}</p>}
          <p className="text-xs leading-6 text-fg-subtle">این درخواست فقط GET سلامت سرویس است؛ بدون ورود، کوکی، توکن یا ارسال داده‌های شما. نتیجه «متصل» فقط دسترسی سرویس را نشان می‌دهد و به معنی فعال‌شدن همگام‌سازی نیست.</p>
        </CardBody>
      </Card>
      {state === 'connected' && accountSyncEnabled && <AccountSyncSettings />}
      {state === 'connected' && !accountSyncEnabled && (
        <Card>
          <CardBody>
            <p className="text-sm leading-7 text-fg-muted">ارتباط پایه برقرار است. ثبت‌نام، ورود و همگام‌سازی تا تکمیل پذیرش امنیتی سرویس و فعال‌سازی جداگانه توسط مالک خاموش می‌مانند.</p>
          </CardBody>
        </Card>
      )}
    </div>
  );
}
