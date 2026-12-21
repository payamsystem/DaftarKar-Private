import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { AlertTriangle, Database, Download, FileJson, FileSpreadsheet, History, RotateCcw, ShieldCheck, Upload } from 'lucide-react';
import { useData } from '@/store/data';
import { askConfirm } from '@/store/ui';
import { exportBackupJson, importBackup, listSnapshots, parseBackupText, recordBackupExport, restoreSnapshot, MAX_BACKUP_BYTES, type ValidationResult } from '@/services/backup';
import { decryptBackupText, encryptBackupText, isEncryptedBackupText, MAX_ENCRYPTED_BACKUP_BYTES } from '@/services/backupEncryption';
import { downloadFile, toCsv } from '@/lib/csv';
import { BACKUP_FILE_ACCEPT } from '@/platform/files';
import { formatDateTime, formatJalaliShort, localDateOf, todayISO } from '@/lib/dates';
import { faDigits, formatNumber } from '@/lib/digits';
import { toUserMessage } from '@/lib/errors';
import { LEAD_STATUS, PRIORITY, PROJECT_STATUS, TASK_STATUS, TX_TYPE } from '@/domain/labels';
import { Card, CardBody, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Segmented } from '@/components/ui/Page';
import { Badge } from '@/components/ui/Badge';

export function BackupSettings() {
  const history = useData((s) => s.backup_history);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<{ result: ValidationResult; fileName: string } | null>(null);
  const [encryptedImport, setEncryptedImport] = useState<{ text: string; fileName: string } | null>(null);
  const [importPassphrase, setImportPassphrase] = useState('');
  const [exportPassphrase, setExportPassphrase] = useState('');
  const [exportPassphraseConfirm, setExportPassphraseConfirm] = useState('');
  const [showEncryptedExport, setShowEncryptedExport] = useState(false);
  const [mode, setMode] = useState<'replace' | 'merge'>('replace');
  const [snapshots, setSnapshots] = useState<{ id: string; at: string; reason: string; size: number }[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const refreshSnapshots = () => listSnapshots().then(setSnapshots).catch(() => undefined);
  useEffect(() => {
    refreshSnapshots();
  }, []);

  async function doPlainExport() {
    setBusy(true);
    try {
      const { json, fileName, records, size } = await exportBackupJson();
      if (!(await downloadFile(json, fileName, 'application/json'))) return; // save dialog cancelled
      try {
        await recordBackupExport(fileName, size, records);
      } catch {
        toast.warning('فایل پشتیبان ذخیره شد، اما ثبت آن در تاریخچه انجام نشد.');
      }
      toast.success(`فایل پشتیبان با ${faDigits(records)} رکورد ساخته شد`);
    } catch (e) {
      toast.error(toUserMessage(e, 'ساخت فایل پشتیبان ممکن نشد.'));
    } finally {
      setBusy(false);
    }
  }

  async function doEncryptedExport() {
    if (exportPassphrase.normalize('NFC') !== exportPassphraseConfirm.normalize('NFC')) {
      toast.error('گذرواژه و تکرار آن یکسان نیستند.');
      return;
    }
    setBusy(true);
    try {
      const { json, fileName, records } = await exportBackupJson();
      const encrypted = await encryptBackupText(json, exportPassphrase);
      const encryptedFileName = fileName.replace(/\.json$/i, '-encrypted.json');
      const size = new TextEncoder().encode(encrypted).byteLength;
      if (!(await downloadFile(encrypted, encryptedFileName, 'application/json'))) return;
      try {
        await recordBackupExport(encryptedFileName, size, records);
      } catch {
        toast.warning('فایل رمزگذاری‌شده ذخیره شد، اما ثبت آن در تاریخچه انجام نشد.');
      }
      toast.success(`پشتیبان رمزگذاری‌شده با ${faDigits(records)} رکورد ساخته شد`);
      setShowEncryptedExport(false);
    } catch (e) {
      toast.error(toUserMessage(e, 'ساخت پشتیبان رمزگذاری‌شده ممکن نشد.'));
    } finally {
      setBusy(false);
      setExportPassphrase('');
      setExportPassphraseConfirm('');
    }
  }

  async function onFile(file: File) {
    setPending(null);
    setEncryptedImport(null);
    setImportPassphrase('');
    if (file.size > MAX_ENCRYPTED_BACKUP_BYTES) {
      toast.error('حجم فایل بیش از حد مجاز (۷۰ مگابایت) است.');
      return;
    }
    const text = await file.text();
    if (isEncryptedBackupText(text)) {
      setEncryptedImport({ text, fileName: file.name });
      return;
    }
    if (file.size > MAX_BACKUP_BYTES) {
      toast.error('حجم فایل JSON بدون رمزگذاری بیش از حد مجاز (۵۰ مگابایت) است.');
      return;
    }
    const result = parseBackupText(text);
    setPending({ result, fileName: file.name });
  }

  async function decryptImport() {
    if (!encryptedImport) return;
    setBusy(true);
    try {
      const plaintext = await decryptBackupText(encryptedImport.text, importPassphrase);
      const result = parseBackupText(plaintext);
      setPending({ result, fileName: encryptedImport.fileName });
      setEncryptedImport(null);
      setImportPassphrase('');
    } catch (e) {
      toast.error(toUserMessage(e, 'گذرواژه نادرست است یا فایل پشتیبان آسیب دیده است.'));
    } finally {
      setBusy(false);
      setImportPassphrase('');
    }
  }

  function confirmImport() {
    if (!pending?.result.ok) return;
    askConfirm({
      title: mode === 'replace' ? 'جایگزینی کامل داده‌ها' : 'ادغام داده‌ها',
      message:
        mode === 'replace'
          ? 'همه داده‌های فعلی با محتوای فایل پشتیبان جایگزین می‌شوند. یک نسخه خودکار از وضعیت فعلی نگه داشته می‌شود تا در صورت نیاز برگردید.'
          : 'رکوردهای فایل با داده‌های فعلی ادغام می‌شوند (رکوردهای هم‌شناسه به‌روزرسانی می‌شوند). یک نسخه خودکار از وضعیت فعلی نگه داشته می‌شود.',
      confirmLabel: mode === 'replace' ? 'جایگزین کن' : 'ادغام کن',
      tone: mode === 'replace' ? 'danger' : 'primary',
      onConfirm: async () => {
        await importBackup(pending.result, mode, pending.fileName);
        setPending(null);
        refreshSnapshots();
        toast.success('بازیابی با موفقیت انجام شد');
      },
    });
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="تهیه پشتیبان" icon={<Download className="size-4" />} />
          <CardBody className="space-y-3">
            <p className="text-sm leading-7 text-fg-muted">پشتیبان رمزگذاری‌شده برای نگهداری در فضای ابری یا رسانه قابل‌حمل مناسب‌تر است. فایل فقط با گذرواژه شما باز می‌شود.</p>
            <p className="text-xs leading-6 text-fg-muted">واحد پول، قواعد یادآوری و دسته هزینه تبلیغات همراه داده‌های کاری منتقل می‌شوند؛ ظاهر برنامه، اعلان‌ها و حساب و دسته پیش‌فرض مختص هر دستگاه هستند.</p>
            <p className="flex items-start gap-2 rounded-xl bg-warning-soft p-3 text-xs leading-6 text-warning-ink">
              <ShieldCheck className="mt-0.5 size-4 shrink-0" />
              گذرواژه روی دستگاه ذخیره نمی‌شود و قابل بازیابی نیست؛ آن را در جای امنی نگه دارید. رمزگذاری این فایل به معنی رمزگذاری پایگاه داده یا نسخه‌های خودکار محلی نیست.
            </p>
            <Button variant="primary" icon={<ShieldCheck className="size-4" />} loading={busy} onClick={() => setShowEncryptedExport((value) => !value)}>
              تهیه پشتیبان رمزگذاری‌شده
            </Button>
            {showEncryptedExport && (
              <div className="space-y-3 rounded-xl border border-line p-3">
                <label className="block space-y-1 text-sm">
                  <span>گذرواژه پشتیبان (حداقل ۱۲ نویسه)</span>
                  <input
                    type="password"
                    autoComplete="new-password"
                    minLength={12}
                    maxLength={1024}
                    value={exportPassphrase}
                    onChange={(e) => setExportPassphrase(e.target.value)}
                    className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm"
                  />
                </label>
                <label className="block space-y-1 text-sm">
                  <span>تکرار گذرواژه</span>
                  <input
                    type="password"
                    autoComplete="new-password"
                    minLength={12}
                    maxLength={1024}
                    value={exportPassphraseConfirm}
                    onChange={(e) => setExportPassphraseConfirm(e.target.value)}
                    className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm"
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <Button variant="primary" loading={busy} onClick={doEncryptedExport} disabled={busy || !exportPassphrase || !exportPassphraseConfirm}>
                    رمزگذاری و دانلود
                  </Button>
                  <Button variant="ghost" disabled={busy} onClick={() => { setShowEncryptedExport(false); setExportPassphrase(''); setExportPassphraseConfirm(''); }}>
                    انصراف
                  </Button>
                </div>
              </div>
            )}
            <Button variant="ghost" icon={<FileJson className="size-4" />} loading={busy} disabled={busy} onClick={doPlainExport}>
              خروجی JSON بدون رمزگذاری
            </Button>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="بازیابی از پشتیبان" icon={<Upload className="size-4" />} />
          <CardBody className="space-y-3">
            <p className="text-sm leading-7 text-fg-muted">فایل پشتیبان «دفتر کار» را انتخاب کنید. قبل از اعمال، ساختار و ارتباط داده‌ها بررسی می‌شود.</p>
            <p className="text-xs leading-6 text-fg-muted">هنگام بازیابی، تنظیمات ظاهری، اعلان‌ها و پیش‌فرض‌های دستگاه مقصد حفظ می‌شوند؛ فقط تنظیمات فضای کاری از فایل اعمال می‌شوند.</p>
            <input
              ref={fileRef}
              type="file"
              accept={BACKUP_FILE_ACCEPT}
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onFile(f).catch((err) => toast.error(toUserMessage(err, 'خواندن فایل ممکن نشد.')));
                e.target.value = '';
              }}
            />
            <Button icon={<Upload className="size-4" />} disabled={busy} onClick={() => fileRef.current?.click()}>
              انتخاب فایل پشتیبان
            </Button>
            {encryptedImport && (
              <div className="space-y-3 rounded-2xl border border-line p-4">
                <div className="text-sm font-medium">{encryptedImport.fileName}</div>
                <p className="text-sm text-fg-muted">این فایل رمزگذاری شده است. برای بررسی و بازیابی، گذرواژه آن را وارد کنید.</p>
                <label className="block space-y-1 text-sm">
                  <span>گذرواژه پشتیبان</span>
                  <input
                    type="password"
                    autoComplete="current-password"
                    maxLength={1024}
                    value={importPassphrase}
                    onChange={(e) => setImportPassphrase(e.target.value)}
                    className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm"
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <Button variant="primary" loading={busy} disabled={busy || !importPassphrase} onClick={decryptImport}>
                    بازکردن و اعتبارسنجی
                  </Button>
                  <Button variant="ghost" disabled={busy} onClick={() => { setEncryptedImport(null); setImportPassphrase(''); }}>
                    انصراف
                  </Button>
                </div>
              </div>
            )}
            {pending && (
              <div className="space-y-3 rounded-2xl border border-line p-4">
                <div className="text-sm font-medium">{pending.fileName}</div>
                {pending.result.ok ? (
                  <>
                    <p className="text-sm text-success-ink">✓ فایل معتبر است{pending.result.exportedAt ? ` — تهیه‌شده در ${formatDateTime(pending.result.exportedAt)}` : ''}</p>
                    <div className="flex flex-wrap gap-1.5 text-xs">
                      {Object.entries(pending.result.counts)
                        .filter(([, n]) => n > 0)
                        .map(([t, n]) => (
                          <Badge key={t}>
                            {TABLE_LABEL[t] ?? t}: {formatNumber(n)}
                          </Badge>
                        ))}
                    </div>
                    {pending.result.warnings.length > 0 && (
                      <ul className="space-y-1 rounded-xl bg-warning-soft p-3 text-xs text-warning-ink">
                        {pending.result.warnings.map((w) => (
                          <li key={w}>• {w}</li>
                        ))}
                      </ul>
                    )}
                    <Segmented
                      label="روش بازیابی"
                      value={mode}
                      onChange={setMode}
                      options={[
                        { value: 'replace', label: 'جایگزینی کامل' },
                        { value: 'merge', label: 'ادغام با داده فعلی' },
                      ]}
                    />
                    <div className="flex gap-2">
                      <Button variant={mode === 'replace' ? 'danger' : 'primary'} onClick={confirmImport}>
                        اعمال پشتیبان
                      </Button>
                      <Button variant="ghost" onClick={() => setPending(null)}>
                        انصراف
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="space-y-1 text-sm text-danger-ink">
                    <p className="flex items-center gap-1 font-medium">
                      <AlertTriangle className="size-4" /> فایل قابل بازیابی نیست:
                    </p>
                    <ul className="list-inside list-disc text-xs">
                      {pending.result.errors.map((e) => (
                        <li key={e}>{e}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </CardBody>
        </Card>
      </div>

      <CsvExports />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="نسخه‌های خودکار" description="پیش از هر بازیابی یا پاک‌سازی، وضعیت قبلی به‌طور خودکار نگه داشته می‌شود (۳ نسخه آخر)" icon={<RotateCcw className="size-4" />} />
          {snapshots.length === 0 ? (
            <p className="px-5 pb-5 text-sm text-fg-subtle">نسخه خودکاری وجود ندارد.</p>
          ) : (
            <ul className="divide-y divide-line">
              {snapshots.map((s) => (
                <li key={s.id} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div>
                    <div className="text-sm">{s.reason}</div>
                    <div className="num text-xs text-fg-subtle">{formatDateTime(s.at)} · {formatNumber(Math.round(s.size / 1024))} کیلوبایت</div>
                  </div>
                  <Button
                    size="sm"
                    variant="soft"
                    onClick={() =>
                      askConfirm({
                        title: 'بازگشت به این نسخه',
                        message: 'داده‌های فعلی با این نسخه جایگزین می‌شوند (از وضعیت فعلی هم یک نسخه خودکار گرفته می‌شود).',
                        confirmLabel: 'بازگردانی',
                        tone: 'danger',
                        onConfirm: async () => {
                          await restoreSnapshot(s.id);
                          refreshSnapshots();
                          toast.success('نسخه بازگردانی شد');
                        },
                      })
                    }
                  >
                    بازگردانی
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card>
          <CardHeader title="تاریخچه پشتیبان‌گیری" icon={<History className="size-4" />} />
          {history.length === 0 ? (
            <p className="px-5 pb-5 text-sm text-fg-subtle">هنوز پشتیبانی تهیه نشده است. توصیه می‌شود هر هفته یک پشتیبان بگیرید.</p>
          ) : (
            <ul className="max-h-72 divide-y divide-line overflow-y-auto">
              {[...history].sort((a, b) => (a.at < b.at ? 1 : -1)).map((h) => (
                <li key={h.id} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                  <span>
                    <Badge tone={h.kind === 'export' ? 'success' : 'info'}>{h.kind === 'export' ? 'خروجی' : 'بازیابی'}</Badge> <span className="text-xs text-fg-subtle">{h.fileName}{h.note ? ` · ${h.note}` : ''}</span>
                  </span>
                  <span className="num text-xs text-fg-subtle">{formatDateTime(h.at)} · {formatNumber(h.recordCount)} رکورد</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

const TABLE_LABEL: Record<string, string> = {
  app_settings: 'تنظیمات',
  categories: 'دسته‌ها',
  accounts: 'حساب‌ها',
  transactions: 'تراکنش‌ها',
  obligations: 'مطالبات/بدهی‌ها',
  installment_plans: 'طرح اقساط',
  installments: 'اقساط',
  customers: 'مشتریان',
  leads: 'سرنخ‌ها',
  interactions: 'ارتباطات',
  follow_ups: 'پیگیری‌ها',
  projects: 'پروژه‌ها',
  tasks: 'تسک‌ها',
  reminders: 'یادآوری‌ها',
  growth_activities: 'فعالیت‌های رشد',
  growth_occurrences: 'تاریخچه رشد',
  growth_goals: 'اهداف',
  advertising_channels: 'کانال‌ها',
  advertising_campaigns: 'کمپین‌ها',
  ideas: 'ایده‌ها',
  ai_tools: 'ابزارهای هوش مصنوعی',
  notes: 'یادداشت‌ها',
  activity_log: 'رویدادها',
  notification_state: 'وضعیت اعلان‌ها',
};

function CsvExports() {
  const s = useData();
  const today = todayISO();
  const name = (m: Map<string, string>, id: string | null) => (id ? m.get(id) ?? '' : '');
  const acc = new Map(s.accounts.map((a) => [a.id, a.name]));
  const cat = new Map(s.categories.map((c) => [c.id, c.name]));
  const cust = new Map(s.customers.map((c) => [c.id, c.fullName]));
  const proj = new Map(s.projects.map((p) => [p.id, p.name]));
  const d = (iso: string | null) => (iso ? formatJalaliShort(iso) : '');
  const exports = [
    {
      label: 'تراکنش‌ها',
      run: () =>
        toCsv(s.transactions.filter((t) => !t.deletedAt), [
          { header: 'تاریخ', value: (t) => d(t.date) },
          { header: 'نوع', value: (t) => TX_TYPE[t.type].label },
          { header: 'مبلغ', value: (t) => t.amount },
          { header: 'حساب', value: (t) => name(acc, t.accountId) },
          { header: 'حساب مقصد', value: (t) => name(acc, t.toAccountId) },
          { header: 'دسته', value: (t) => name(cat, t.categoryId) },
          { header: 'شرح', value: (t) => t.description },
          { header: 'مشتری', value: (t) => name(cust, t.customerId) },
          { header: 'پروژه', value: (t) => name(proj, t.projectId) },
          { header: 'مرجع', value: (t) => t.referenceNumber },
        ]),
    },
    {
      label: 'مشتریان',
      run: () =>
        toCsv(s.customers.filter((c) => !c.deletedAt), [
          { header: 'نام', value: (c) => c.fullName },
          { header: 'موبایل', value: (c) => c.mobile },
          { header: 'کسب‌وکار', value: (c) => c.businessName },
          { header: 'شهر', value: (c) => c.city },
          { header: 'ایمیل', value: (c) => c.email },
          { header: 'اینستاگرام', value: (c) => c.instagram },
          { header: 'تاریخ ثبت', value: (c) => d(localDateOf(c.createdAt)) },
          { header: 'یادداشت', value: (c) => c.notes },
        ]),
    },
    {
      label: 'سرنخ‌ها',
      run: () =>
        toCsv(s.leads.filter((l) => !l.deletedAt), [
          { header: 'نام', value: (l) => l.name },
          { header: 'تلفن', value: (l) => l.phone },
          { header: 'خدمت', value: (l) => l.requestedService },
          { header: 'ارزش تخمینی', value: (l) => l.estimatedValue },
          { header: 'وضعیت', value: (l) => LEAD_STATUS[l.status].label },
          { header: 'اولین تماس', value: (l) => d(l.initialContactDate) },
        ]),
    },
    {
      label: 'پروژه‌ها',
      run: () =>
        toCsv(s.projects.filter((p) => !p.deletedAt), [
          { header: 'نام', value: (p) => p.name },
          { header: 'مشتری', value: (p) => name(cust, p.customerId) },
          { header: 'وضعیت', value: (p) => PROJECT_STATUS[p.status].label },
          { header: 'اولویت', value: (p) => PRIORITY[p.priority].label },
          { header: 'موعد', value: (p) => d(p.deadline) },
          { header: 'قرارداد', value: (p) => p.contractValue },
        ]),
    },
    {
      label: 'تسک‌ها',
      run: () =>
        toCsv(s.tasks.filter((t) => !t.deletedAt), [
          { header: 'عنوان', value: (t) => t.title },
          { header: 'وضعیت', value: (t) => TASK_STATUS[t.status].label },
          { header: 'اولویت', value: (t) => PRIORITY[t.priority].label },
          { header: 'تاریخ', value: (t) => d(t.dueDate) },
          { header: 'پروژه', value: (t) => name(proj, t.projectId) },
        ]),
    },
  ];
  return (
    <Card>
      <CardHeader title="خروجی اکسل (CSV)" description="برای باز کردن در اکسل یا گوگل‌شیت" icon={<FileSpreadsheet className="size-4" />} />
      <CardBody className="flex flex-wrap gap-2">
        {exports.map((e) => (
          <Button key={e.label} icon={<Database className="size-4" />} onClick={() => downloadFile(e.run() as string, `${e.label}-${today}.csv`, 'text/csv;charset=utf-8')}>
            {e.label}
          </Button>
        ))}
      </CardBody>
    </Card>
  );
}
