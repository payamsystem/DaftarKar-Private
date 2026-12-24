import type { Table } from 'dexie';
import { BACKUP_TABLES, DATA_TABLES, getAppMode, type BackupTableName, type DaftarDB } from '@/db/db';
import { defaultSettings, ensureDefaultsInTransaction } from '@/db/defaults';
import type { AppSettings } from '@/db/types';
import { formatJalaliShort, todayISO } from '@/lib/dates';
import { toEnDigits } from '@/lib/digits';
import { UserError } from '@/lib/errors';
import { db, newId, now } from './base';
import { TABLE_SCHEMAS } from './backupSchema';

export const BACKUP_APP_ID = 'daftar-business-manager';
export const BACKUP_FORMAT = 1;
/** Version of the business-data schema serialized in Backup files; independent of Dexie migrations. */
export const BACKUP_SCHEMA_VERSION = 3;
/** Maximum UTF-8 size accepted for an imported backup (matches the UI file picker limit). */
export const MAX_BACKUP_BYTES = 50 * 1024 * 1024;

export interface BackupFile {
  app: typeof BACKUP_APP_ID;
  format: number;
  schemaVersion: number;
  exportedAt: string;
  mode: 'real' | 'demo';
  counts: Record<string, number>;
  tables: Record<BackupTableName, unknown[]>;
}

export async function exportBackup(): Promise<BackupFile> {
  const d = db();
  const tables = {} as Record<BackupTableName, unknown[]>;
  const counts: Record<string, number> = {};
  await d.transaction('r', BACKUP_TABLES.map((t) => d[t] as Table), async () => {
    for (const t of BACKUP_TABLES) {
      tables[t] = await (d[t] as Table).toArray();
      counts[t] = tables[t].length;
    }
  });
  // Keep the historical row shape for compatibility, but never export device-local values.
  tables.app_settings = tables.app_settings.map((row) => portableAppSettings(row as AppSettings));
  return { app: BACKUP_APP_ID, format: BACKUP_FORMAT, schemaVersion: BACKUP_SCHEMA_VERSION, exportedAt: now(), mode: getAppMode(), counts, tables };
}

export function backupFileName(): string {
  return `daftar-backup-${toEnDigits(formatJalaliShort(todayISO())).replace(/\//g, '-')}.json`;
}

export async function exportBackupJson(): Promise<{ json: string; fileName: string; records: number; size: number }> {
  const data = await exportBackup();
  const json = JSON.stringify(data, null, 1);
  const fileName = backupFileName();
  const records = Object.values(data.counts).reduce((a, b) => a + b, 0);
  const size = new TextEncoder().encode(json).byteLength;
  if (size > MAX_BACKUP_BYTES) throw new UserError('حجم محتوای پشتیبان بیش از حد مجاز (۵۰ مگابایت) است.');
  return { json, fileName, records, size };
}

/** Records an export only after the platform confirms the save/download was initiated. */
export async function recordBackupExport(fileName: string, size: number, records: number) {
  await db().backup_history.add({ id: newId(), at: now(), kind: 'export', fileName, size, recordCount: records, note: '' });
}

export interface ValidationResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  counts: Record<string, number>;
  exportedAt?: string;
  data?: BackupFile;
}

/** foreign keys checked during import: table → [column, referenced table] */
const FK: Partial<Record<BackupTableName, [string, BackupTableName][]>> = {
  app_settings: [
    ['defaultIncomeCategoryId', 'categories'],
    ['defaultExpenseCategoryId', 'categories'],
    ['defaultAccountId', 'accounts'],
    ['advertisingCategoryId', 'categories'],
  ],
  transactions: [
    ['accountId', 'accounts'],
    ['toAccountId', 'accounts'],
    ['categoryId', 'categories'],
    ['customerId', 'customers'],
    ['projectId', 'projects'],
    ['campaignId', 'advertising_campaigns'],
    ['obligationId', 'obligations'],
    ['installmentId', 'installments'],
  ],
  obligations: [
    ['customerId', 'customers'],
    ['projectId', 'projects'],
  ],
  installment_plans: [
    ['customerId', 'customers'],
    ['projectId', 'projects'],
  ],
  installments: [['planId', 'installment_plans']],
  customers: [
    ['typeId', 'categories'],
    ['sourceChannelId', 'advertising_channels'],
    ['campaignId', 'advertising_campaigns'],
    ['leadId', 'leads'],
  ],
  leads: [
    ['sourceChannelId', 'advertising_channels'],
    ['campaignId', 'advertising_campaigns'],
    ['convertedCustomerId', 'customers'],
  ],
  interactions: [
    ['customerId', 'customers'],
    ['leadId', 'leads'],
  ],
  follow_ups: [
    ['customerId', 'customers'],
    ['leadId', 'leads'],
  ],
  projects: [
    ['customerId', 'customers'],
    ['serviceTypeId', 'categories'],
  ],
  tasks: [
    ['projectId', 'projects'],
    ['customerId', 'customers'],
    ['categoryId', 'categories'],
    ['ideaId', 'ideas'],
  ],
  growth_activities: [['categoryId', 'categories']],
  growth_occurrences: [['activityId', 'growth_activities']],
  advertising_campaigns: [['channelId', 'advertising_channels']],
  ideas: [
    ['categoryId', 'categories'],
    ['projectId', 'projects'],
    ['taskId', 'tasks'],
  ],
  ai_tools: [['categoryId', 'categories']],
  notes: [
    ['categoryId', 'categories'],
    ['customerId', 'customers'],
    ['projectId', 'projects'],
    ['ideaId', 'ideas'],
  ],
  activity_log: [
    ['customerId', 'customers'],
    ['projectId', 'projects'],
    ['leadId', 'leads'],
  ],
};

/** Columns whose dangling reference makes a row unusable (row is dropped instead of nulled). */
const REQUIRED_FK: Partial<Record<BackupTableName, string[]>> = {
  transactions: ['accountId'],
  installments: ['planId'],
  growth_occurrences: ['activityId'],
};

/** Validates a parsed backup file: envelope, every row against its schema, uniqueness and relationships. */
export function validateBackup(raw: unknown): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const counts: Record<string, number> = {};
  if (!raw || typeof raw !== 'object') return { ok: false, errors: ['فایل انتخاب‌شده ساختار پشتیبان معتبر ندارد.'], warnings, counts };
  const f = raw as Partial<BackupFile>;
  if (f.app !== BACKUP_APP_ID) return { ok: false, errors: ['این فایل، پشتیبان «دفتر کار» نیست.'], warnings, counts };
  if (typeof f.format !== 'number' || !Number.isSafeInteger(f.format) || f.format < 1 || f.format > BACKUP_FORMAT)
    return { ok: false, errors: ['نسخه فایل پشتیبان معتبر نیست یا با این برنامه سازگار نیست.'], warnings, counts };
  if (f.schemaVersion != null && (typeof f.schemaVersion !== 'number' || !Number.isSafeInteger(f.schemaVersion) || f.schemaVersion < 1))
    return { ok: false, errors: ['نسخه ساختار پایگاه داده در فایل پشتیبان معتبر نیست.'], warnings, counts };
  if (typeof f.schemaVersion === 'number' && f.schemaVersion > BACKUP_SCHEMA_VERSION)
    return { ok: false, errors: ['ساختار این فایل پشتیبان جدیدتر از این نسخه برنامه است. ابتدا برنامه را به‌روزرسانی کنید.'], warnings, counts };
  if (f.schemaVersion == null) warnings.push('نسخه ساختار پایگاه داده در فایل مشخص نیست؛ سازگاری آن کامل قابل تضمین نیست.');
  if (f.schemaVersion == null || f.schemaVersion < BACKUP_SCHEMA_VERSION) warnings.push('ترجیحات ظاهری و پیش‌فرض‌های دستگاه از فایل قدیمی بازیابی نمی‌شوند؛ تنظیمات دستگاه مقصد حفظ می‌شوند.');
  if (!f.tables || typeof f.tables !== 'object') return { ok: false, errors: ['جدول‌های داده در فایل پیدا نشد.'], warnings, counts };

  // notification_state was included in older format-1 exports. Ignore it: read state belongs to this device.
  if (Object.prototype.hasOwnProperty.call(f.tables, 'notification_state')) {
    warnings.push('وضعیت خوانده‌شدن اعلان‌ها از پشتیبان نادیده گرفته شد؛ این داده مختص همین دستگاه است.');
  }
  const clean = {} as Record<BackupTableName, Record<string, unknown>[]>;
  for (const t of BACKUP_TABLES) {
    const rows = (f.tables as Record<string, unknown>)[t];
    if (rows == null) {
      clean[t] = [];
      errors.push(`جدول «${t}» در فایل پشتیبان وجود ندارد؛ فایل ناقص است و برای جلوگیری از حذف ناخواسته داده‌ها قابل بازیابی نیست.`);
      continue;
    }
    if (!Array.isArray(rows)) {
      errors.push(`جدول «${t}» ساختار نادرست دارد.`);
      continue;
    }
    const schema = TABLE_SCHEMAS[t];
    const parsed: Record<string, unknown>[] = [];
    const keyField = 'id';
    const seen = new Set<string>();
    rows.forEach((row, i) => {
      const r = schema.safeParse(row);
      if (!r.success) {
        if (errors.length < 15) {
          const issue = r.error.issues[0];
          errors.push(`ردیف ${i + 1} جدول «${t}» نامعتبر است (${issue.path.join('.') || 'ساختار'}: ${issue.message}).`);
        }
        return;
      }
      const key = (r.data as Record<string, string>)[keyField];
      if (seen.has(key)) {
        errors.push(`شناسه تکراری در جدول «${t}».`);
        return;
      }
      seen.add(key);
      parsed.push(r.data as Record<string, unknown>);
    });
    clean[t] = parsed;
    counts[t] = parsed.length;
  }
  if (errors.length) return { ok: false, errors, warnings, counts };

  // uniqueness constraints mirrored from the DB schema
  const uniq = (t: BackupTableName, key: (r: Record<string, unknown>) => string, label: string) => {
    const s = new Set<string>();
    for (const r of clean[t]) {
      const k = key(r);
      if (s.has(k)) errors.push(`${label} تکراری: ${k.split('|').pop()}`);
      s.add(k);
    }
  };
  uniq('categories', (r) => `${r.kind}|${r.name}`, 'نام دسته');
  uniq('accounts', (r) => String(r.name), 'نام حساب');
  uniq('advertising_channels', (r) => String(r.name), 'نام کانال');
  uniq('installments', (r) => `${r.planId}|${r.seq}`, 'شماره قسط');
  if (errors.length) return { ok: false, errors, warnings, counts };

  // relationships
  let nulled = 0;
  let dropped = 0;
  let relationshipsChanged = true;
  // Iterate until stable: dropping a required child (e.g. an installment with a missing plan)
  // can invalidate optional references to that child (e.g. a transaction's installmentId).
  while (relationshipsChanged) {
    relationshipsChanged = false;
    const ids = Object.fromEntries(BACKUP_TABLES.map((tableName) => [tableName, new Set(clean[tableName].map((r) => String(r.id)))] as const)) as Record<BackupTableName, Set<string>>;
    for (const t of Object.keys(FK) as BackupTableName[]) {
      const required = REQUIRED_FK[t] ?? [];
      clean[t] = clean[t].filter((r) => {
        for (const [col, ref] of FK[t]!) {
          const v = r[col] as string | null;
          if (v && !ids[ref].has(v)) {
            if (required.includes(col)) {
              dropped++;
              relationshipsChanged = true;
              return false;
            }
            r[col] = null;
            nulled++;
            relationshipsChanged = true;
          }
        }
        return true;
      });
      counts[t] = clean[t].length;
    }
    // Reminder.entityId is polymorphic; validate it against the table selected by entityType.
    const reminderEntityTable: Partial<Record<string, BackupTableName>> = {
      task: 'tasks',
      project: 'projects',
      obligation: 'obligations',
      installment_plan: 'installment_plans',
      follow_up: 'follow_ups',
      customer: 'customers',
      lead: 'leads',
      growth: 'growth_activities',
    };
    for (const reminder of clean.reminders) {
      const target = reminderEntityTable[String(reminder.entityType)];
      const entityId = reminder.entityId;
      if (target && typeof entityId === 'string' && !ids[target].has(entityId)) {
        reminder.entityId = null;
        nulled++;
        relationshipsChanged = true;
      }
    }
  }
  if (nulled) warnings.push(`${nulled} ارتباط به رکوردهای ناموجود اشاره داشت و حذف شد.`);
  if (dropped) warnings.push(`${dropped} رکورد به دلیل وابستگی به داده ناموجود کنار گذاشته شد.`);
  if (!clean.app_settings.length) warnings.push('تنظیمات در فایل نیست؛ تنظیمات پیش‌فرض استفاده می‌شود.');

  // Cross-field invariants: row schemas and foreign keys alone are not enough for a financial ledger.
  const categoriesById = new Map(clean.categories.map((r) => [String(r.id), r] as const));
  const obligationsById = new Map(clean.obligations.map((r) => [String(r.id), r] as const));
  const plansById = new Map(clean.installment_plans.map((r) => [String(r.id), r] as const));
  const installmentsById = new Map(clean.installments.map((r) => [String(r.id), r] as const));
  const paidObligations = new Map<string, number>();
  const paidInstallments = new Map<string, number>();

  for (const tx of clean.transactions) {
    const type = String(tx.type);
    if (type === 'transfer') {
      if (typeof tx.toAccountId !== 'string' || tx.toAccountId === tx.accountId)
        errors.push('انتقال وجه باید حساب مقصد معتبر و متفاوت از حساب مبدأ داشته باشد.');
      if (['categoryId', 'customerId', 'projectId', 'campaignId', 'obligationId', 'installmentId'].some((key) => tx[key] != null))
        errors.push('انتقال وجه نمی‌تواند به دسته، مشتری، پروژه، کمپین، مطالبه یا قسط متصل باشد.');
    } else if (tx.toAccountId != null) {
      errors.push('تراکنش درآمد یا هزینه نباید حساب مقصد انتقال داشته باشد.');
    }

    if (tx.categoryId != null) {
      const category = categoriesById.get(String(tx.categoryId));
      if (category && category.kind !== type) errors.push('دسته‌بندی تراکنش با نوع درآمد یا هزینه آن سازگار نیست.');
    }
    if (tx.obligationId != null) {
      const obligation = obligationsById.get(String(tx.obligationId));
      if (obligation) {
        const expected = obligation.direction === 'receivable' ? 'income' : 'expense';
        if (type !== expected) errors.push('نوع تراکنش با جهت مطالبه یا بدهی مرتبط سازگار نیست.');
        if (!tx.deletedAt) {
          const key = String(obligation.id);
          paidObligations.set(key, (paidObligations.get(key) ?? 0) + Number(tx.amount));
        }
      }
    }
    if (tx.installmentId != null) {
      const installment = installmentsById.get(String(tx.installmentId));
      const plan = installment ? plansById.get(String(installment.planId)) : undefined;
      if (installment && plan) {
        const expected = plan.direction === 'receivable' ? 'income' : 'expense';
        if (type !== expected) errors.push('نوع تراکنش با جهت طرح اقساط مرتبط سازگار نیست.');
        if (!tx.deletedAt) {
          const key = String(installment.id);
          paidInstallments.set(key, (paidInstallments.get(key) ?? 0) + Number(tx.amount));
        }
      }
    }
  }

  for (const obligation of clean.obligations) {
    const paid = paidObligations.get(String(obligation.id)) ?? 0;
    if (paid > Number(obligation.amount)) errors.push('مجموع پرداخت‌های یک مطالبه یا بدهی از مبلغ کل آن بیشتر است.');
  }
  for (const installment of clean.installments) {
    const paid = paidInstallments.get(String(installment.id)) ?? 0;
    if (paid > Number(installment.amount)) errors.push('مجموع پرداخت‌های یک قسط از مبلغ همان قسط بیشتر است.');
  }
  for (const plan of clean.installment_plans) {
    const rows = clean.installments.filter((r) => r.planId === plan.id);
    const seqs = rows.map((r) => Number(r.seq)).sort((a, b) => a - b);
    const sum = rows.reduce((total, r) => total + Number(r.amount), 0);
    if (rows.length !== Number(plan.count) || seqs.some((seq, i) => seq !== i + 1) || sum !== Number(plan.totalAmount))
      errors.push(`ساختار اقساط طرح «${String(plan.title)}» ناقص یا ناسازگار است.`);
  }
  if (errors.length) return { ok: false, errors, warnings, counts };

  return {
    ok: true,
    errors,
    warnings,
    counts,
    exportedAt: f.exportedAt,
    data: { ...(f as BackupFile), tables: clean },
  };
}

export function parseBackupText(text: string): ValidationResult {
  // Enforce the limit at the service boundary as well as in the UI: snapshots and
  // non-UI callers also pass untrusted serialized data through this parser.
  if (text.length > MAX_BACKUP_BYTES || new TextEncoder().encode(text).byteLength > MAX_BACKUP_BYTES) {
    return { ok: false, errors: ['حجم فایل پشتیبان بیش از حد مجاز (۵۰ مگابایت) است.'], warnings: [], counts: {} };
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, errors: ['فایل قابل خواندن نیست (JSON نامعتبر).'], warnings: [], counts: {} };
  }
  return validateBackup(raw);
}

/** Saves a restorable snapshot of the current data (kept locally, last 3). */
export async function takeSnapshot(reason: string) {
  const d = db();
  const data = await exportBackup();
  const serialized = JSON.stringify(data);
  // Add the new snapshot and prune older ones atomically. A pruning failure must
  // not leave an over-limit history or partially apply the retention policy.
  await d.transaction('rw', d.snapshots, async () => {
    // ISO timestamps have millisecond precision. Force monotonic ordering so
    // snapshots created in the same millisecond are still pruned chronologically.
    const existing = await d.snapshots.toArray();
    const latestAt = existing.reduce((latest, snapshot) => {
      const parsed = Date.parse(snapshot.at);
      return Number.isFinite(parsed) ? Math.max(latest, parsed) : latest;
    }, Number.NEGATIVE_INFINITY);
    const currentAt = Date.parse(now());
    const at = new Date(Math.max(currentAt, Number.isFinite(latestAt) ? latestAt + 1 : currentAt)).toISOString();

    await d.snapshots.add({ id: newId(), at, reason, data: serialized });
    const all = await d.snapshots.orderBy('at').toArray();
    const expired = all.slice(0, Math.max(0, all.length - 3));
    if (expired.length) await d.snapshots.bulkDelete(expired.map((s) => s.id));
  });
}

/**
 * Restores a validated backup.
 *  - replace: current data is fully replaced by the backup
 *  - merge:   rows are upserted by id; existing rows not in the backup are kept
 * A snapshot of the current data is saved first so the restore can be undone.
 */
export async function importBackup(result: ValidationResult, mode: 'replace' | 'merge', fileName = 'backup.json') {
  if (!result.ok || !result.data) throw new UserError('فایل پشتیبان معتبر نیست.');
  await takeSnapshot(mode === 'replace' ? 'پیش از بازیابی کامل' : 'پیش از ادغام پشتیبان');
  const d = db();
  const tables = result.data.tables;
  // One transaction: if anything fails, IndexedDB rolls back and the current data is untouched.
  const records = Object.values(result.counts).reduce((a, b) => a + b, 0);
  // Keep data replacement/merge, local-setting reconciliation and history atomic.
  // The pre-restore safety snapshot intentionally remains outside this transaction.
  await d.transaction('rw', [...BACKUP_TABLES.map((t) => d[t] as Table), d.backup_history], async () => {
    const localSettings = await captureDeviceLocalSettings(d);
    if (mode === 'replace') {
      for (const t of BACKUP_TABLES) {
        const tbl = d[t] as Table;
        const rows = tables[t] ?? [];
        await tbl.clear();
        if (rows.length) await tbl.bulkAdd(rows);
      }
      if (!localSettings.settings || !(tables.app_settings ?? []).length) {
        await d.app_settings.delete('app');
        await ensureDefaultsInTransaction(d);
      }
      await applyPortableSettings(d, tables.app_settings[0] as AppSettings | undefined, localSettings, 'replace');
    } else {
      if (!localSettings.settings) {
        await d.app_settings.delete('app');
        await ensureDefaultsInTransaction(d);
      }
      const incoming = await prepareMerge(tables as Record<BackupTableName, Row[]>);
      for (const t of BACKUP_TABLES) {
        if (t === 'app_settings') continue;
        const rows = incoming[t];
        if (rows.length) await (d[t] as Table).bulkPut(rows);
      }
      await applyPortableSettings(d, incoming.app_settings[0] as unknown as AppSettings | undefined, localSettings, 'merge');
    }
    await d.backup_history.add({ id: newId(), at: now(), kind: 'import', fileName, size: 0, recordCount: records, note: mode === 'replace' ? 'جایگزینی کامل' : 'ادغام' });
  });
}

type DeviceLocalSettingsSnapshot = {
  settings: AppSettings | undefined;
  accountName: string | null;
  incomeCategory: { kind: string; name: string } | null;
  expenseCategory: { kind: string; name: string } | null;
};

function portableAppSettings(settings: AppSettings): AppSettings {
  return {
    ...settings,
    digitStyle: 'fa',
    dateFormat: 'long',
    theme: 'system',
    density: 'comfortable',
    fontScale: 'md',
    defaultIncomeCategoryId: null,
    defaultExpenseCategoryId: null,
    defaultAccountId: null,
    systemNotifications: false,
    onboardingDismissed: false,
  };
}

async function captureDeviceLocalSettings(d: DaftarDB): Promise<DeviceLocalSettingsSnapshot> {
  const settings = await d.app_settings.get('app');
  const [account, incomeCategory, expenseCategory] = await Promise.all([
    settings?.defaultAccountId ? d.accounts.get(settings.defaultAccountId) : undefined,
    settings?.defaultIncomeCategoryId ? d.categories.get(settings.defaultIncomeCategoryId) : undefined,
    settings?.defaultExpenseCategoryId ? d.categories.get(settings.defaultExpenseCategoryId) : undefined,
  ]);
  return {
    settings,
    accountName: account?.name ?? null,
    incomeCategory: incomeCategory ? { kind: incomeCategory.kind, name: incomeCategory.name } : null,
    expenseCategory: expenseCategory ? { kind: expenseCategory.kind, name: expenseCategory.name } : null,
  };
}

async function applyPortableSettings(
  d: DaftarDB,
  incoming: AppSettings | undefined,
  local: DeviceLocalSettingsSnapshot,
  mode: 'replace' | 'merge',
): Promise<void> {
  const current = (await d.app_settings.get('app')) ?? defaultSettings();
  const localSettings = local.settings ?? defaultSettings();

  if (incoming) {
    current.currencyLabel = incoming.currencyLabel;
    current.reminders = incoming.reminders;
    current.advertisingCategoryId = incoming.advertisingCategoryId;
    current.updatedAt = incoming.updatedAt;
  }

  current.digitStyle = localSettings.digitStyle;
  current.dateFormat = localSettings.dateFormat;
  current.theme = localSettings.theme;
  current.density = localSettings.density;
  current.fontScale = localSettings.fontScale;
  current.systemNotifications = localSettings.systemNotifications;
  current.onboardingDismissed = localSettings.onboardingDismissed;

  if (mode === 'replace' && local.settings) {
    // Replace changes account/category rows. Rebind local defaults by stable semantic identity,
    // never by device-specific IDs from the imported file.
    const [accounts, categories] = await Promise.all([d.accounts.toArray(), d.categories.toArray()]);
    current.defaultAccountId = local.accountName
      ? accounts.find((account) => account.name === local.accountName)?.id ?? null
      : null;
    current.defaultIncomeCategoryId = local.incomeCategory
      ? categories.find((category) => category.kind === local.incomeCategory!.kind && category.name === local.incomeCategory!.name)?.id ?? null
      : null;
    current.defaultExpenseCategoryId = local.expenseCategory
      ? categories.find((category) => category.kind === local.expenseCategory!.kind && category.name === local.expenseCategory!.name)?.id ?? null
      : null;
  } else if (mode === 'merge' && local.settings) {
    current.defaultAccountId = localSettings.defaultAccountId;
    current.defaultIncomeCategoryId = localSettings.defaultIncomeCategoryId;
    current.defaultExpenseCategoryId = localSettings.defaultExpenseCategoryId;
  }

  await d.app_settings.put(current);
}

type Row = Record<string, unknown> & { id?: string };

/** Unique keys mirrored from the DB schema. Incoming rows that clash are mapped onto the existing row. */
const UNIQUE_KEYS: Partial<Record<BackupTableName, (r: Row) => string>> = {
  categories: (r) => `${r.kind}|${r.name}`,
  accounts: (r) => String(r.name),
  advertising_channels: (r) => String(r.name),
  installments: (r) => `${r.planId}|${r.seq}`,
};

/**
 * Prepares backup rows for a merge. Rows are upserted by id (so importing the same backup twice
 * creates no duplicates). When an incoming account/category/channel/installment has the same unique
 * key as an existing row with a different id (e.g. a backup from another device), it is not inserted;
 * instead every foreign key pointing at it is rewritten to the existing row, so no transaction or
 * record is left pointing at a missing account or category.
 */
async function prepareMerge(tables: Record<BackupTableName, Row[]>): Promise<Record<BackupTableName, Row[]>> {
  const d = db();
  const remap = new Map<string, string>(); // keyed by referenced table + source id
  const dropped = new Set<string>();
  for (const [t, keyOf] of Object.entries(UNIQUE_KEYS) as [BackupTableName, (r: Row) => string][]) {
    const existing = (await (d[t] as Table).toArray()) as Row[];
    const owner = new Map(existing.map((r) => [keyOf(r), r.id as string]));
    for (const r of tables[t] ?? []) {
      const o = owner.get(keyOf(r));
      if (o && o !== r.id) {
        remap.set(`${t}:${r.id}`, o);
        dropped.add(`${t}:${r.id}`);
      }
    }
  }
  const out = {} as Record<BackupTableName, Row[]>;
  const activityEntityTable: Partial<Record<string, BackupTableName>> = {
    account: 'accounts',
    category: 'categories',
    channel: 'advertising_channels',
    installment: 'installments',
  };
  for (const t of BACKUP_TABLES) {
    const fks = FK[t] ?? [];
    out[t] = (tables[t] ?? [])
      .filter((r) => !dropped.has(`${t}:${r.id}`))
      .map((r) => {
        const copy = { ...r };
        for (const [col, ref] of fks) {
          const v = copy[col];
          const mapped = typeof v === 'string' ? remap.get(`${ref}:${v}`) : undefined;
          if (mapped) copy[col] = mapped;
        }
        // activity_log.entityId is polymorphic rather than a normal FK.
        // Keep it aligned when a unique-key collision remaps its referenced row.
        if (t === 'activity_log') {
          const target = activityEntityTable[String(copy.entityType)];
          const entityId = copy.entityId;
          const mapped = target && typeof entityId === 'string' ? remap.get(`${target}:${entityId}`) : undefined;
          if (mapped) copy.entityId = mapped;
        }
        return copy;
      });
  }
  return out;
}

export async function listSnapshots() {
  return (await db().snapshots.orderBy('at').reverse().toArray()).map((s) => ({ id: s.id, at: s.at, reason: s.reason, size: s.data.length }));
}

export async function restoreSnapshot(id: string) {
  const s = await db().snapshots.get(id);
  if (!s) throw new UserError('نسخه ذخیره‌شده پیدا نشد.');
  const v = parseBackupText(s.data);
  if (!v.ok) throw new UserError('نسخه ذخیره‌شده آسیب دیده است.');
  await importBackup(v, 'replace', 'بازگردانی نسخه خودکار');
}

/** Removes all business data (settings and defaults are re-created). */
export async function wipeAllData() {
  const d = db();
  await takeSnapshot('پیش از پاک‌کردن همه داده‌ها');
  await d.transaction('rw', DATA_TABLES.map((t) => d[t] as Table), async () => {
    for (const t of DATA_TABLES) await (d[t] as Table).clear();
    await ensureDefaultsInTransaction(d);
  });
}
