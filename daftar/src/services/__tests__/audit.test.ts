/**
 * Regression tests for issues found in the production-readiness audit.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import type { DaftarDB } from '@/db/db';
import { BACKUP_TABLES, DATA_TABLES } from '@/db/db';
import { accountBalances, totalBalance } from '@/domain/finance';
import { obligationSummary, obligationTotals, paidByObligation } from '@/domain/obligations';
import { computeAttention } from '@/domain/attention';
import { liveFollowUps, reminderLinkGuard } from '@/domain/links';
import { customerReport, projectReport } from '@/domain/reports';
import { projectFinance, projectFinanceIndex, projectProgress, projectProgressIndex } from '@/domain/projects';
import { nextFollowUp, nextFollowUpIndex } from '@/domain/crm';
import { globalSearch } from '@/domain/search';
import { matchesQuery } from '@/lib/text';
import { addDays, localDateOf, todayISO } from '@/lib/dates';
import { createAccount, createTransaction, deleteTransaction, restoreTransaction, updateTransaction } from '../finance';
import { createInstallmentPlan, createObligation, payInstallment, recordObligationPayment, setObligationCancelled, setPlanCancelled, updateObligation } from '../obligations';
import { convertLeadToCustomer, createCustomer, createFollowUp, createLead } from '../crm';
import { createProject, createTask, setProjectStatus, setTaskStatus, updateProject, updateTask } from '../projects';
import { completeReminder, setEntityReminder, setPlanReminder } from '../reminders';
import { createGrowthActivity, resolveGrowthActivity } from '../growth';
import { exportBackup, exportBackupJson, importBackup, parseBackupText, recordBackupExport, restoreSnapshot, takeSnapshot, validateBackup, wipeAllData } from '../backup';
import { decryptBackupText, encryptBackupText } from '../backupEncryption';
import { purge, softDelete, restore, emptyTrash } from '../trash';
import { ensureDefaults } from '@/db/defaults';
import { seedDemoData } from '@/db/seed';
import { freshDb } from '@/test/helpers';

let db: DaftarDB;
const today = todayISO();
const d = (n: number) => addDays(today, n);

beforeEach(async () => {
  db = await freshDb();
});

async function snapshot() {
  const [accounts, transactions, obligations, installment_plans, installments, tasks, projects, follow_ups, customers, leads, growth_activities, reminders, settings] = await Promise.all([
    db.accounts.toArray(),
    db.transactions.toArray(),
    db.obligations.toArray(),
    db.installment_plans.toArray(),
    db.installments.toArray(),
    db.tasks.toArray(),
    db.projects.toArray(),
    db.follow_ups.toArray(),
    db.customers.toArray(),
    db.leads.toArray(),
    db.growth_activities.toArray(),
    db.reminders.toArray(),
    db.app_settings.get('app'),
  ]);
  return { accounts, transactions, obligations, installment_plans, installments, tasks, projects, follow_ups, customers, leads, growth_activities, reminders, settings: settings! };
}

describe('reminders never outlive their item', () => {
  it('hides reminders of done tasks, completed projects, paid/cancelled obligations, finished plans and deleted items — and shows them again when reopened', async () => {
    const acc = (await db.accounts.toArray())[0];
    const task = await createTask({ title: 'ت', dueDate: d(2) });
    await setEntityReminder('task', task.id, 'تسک', task.dueDate, 2);
    const project = await createProject({ name: 'پ', deadline: d(3) });
    await setEntityReminder('project', project.id, 'پروژه', project.deadline, 3);
    const ob = await createObligation({ direction: 'receivable', counterpartyName: 'ع', amount: 1000, dueDate: d(1) });
    await setEntityReminder('obligation', ob.id, 'طلب', ob.dueDate, 1);
    const ob2 = await createObligation({ direction: 'payable', counterpartyName: 'ب', amount: 500, dueDate: d(1) });
    await setEntityReminder('obligation', ob2.id, 'بدهی', ob2.dueDate, 1);
    const plan = await createInstallmentPlan({ direction: 'payable', title: 'ق', counterpartyName: 'ب', totalAmount: 200, count: 2, firstDueDate: d(1), recurrence: 'weekly' });
    await setPlanReminder(plan.id, 'قسط', 1);

    let s = await snapshot();
    let open = reminderLinkGuard(s, today);
    expect(s.reminders.filter(open)).toHaveLength(5);

    await setTaskStatus(task.id, 'done');
    await setProjectStatus(project.id, 'completed');
    await recordObligationPayment(ob.id, { amount: 1000, date: today, accountId: acc.id });
    await setObligationCancelled(ob2.id, true);
    for (const i of await db.installments.where('planId').equals(plan.id).toArray()) await payInstallment(i.id, { amount: i.amount, date: today, accountId: acc.id });

    s = await snapshot();
    open = reminderLinkGuard(s, today);
    expect(s.reminders.filter(open)).toHaveLength(0);
    // the attention engine / notification center agree
    const attention = computeAttention({ ...s }, d(5));
    expect(attention.filter((a) => a.category === 'reminder')).toHaveLength(0);

    // reopening brings the reminder back
    await setTaskStatus(task.id, 'todo');
    s = await snapshot();
    expect(s.reminders.filter(reminderLinkGuard(s, today)).map((r) => r.entityType)).toEqual(['task']);

    // a task in the recycle bin produces no reminder; restoring it does
    await softDelete('tasks', task.id);
    s = await snapshot();
    expect(s.reminders.filter(reminderLinkGuard(s, today))).toHaveLength(0);
    await restore('tasks', task.id);
    s = await snapshot();
    expect(s.reminders.filter(reminderLinkGuard(s, today))).toHaveLength(1);
  });

  it('installment reminder follows the next unpaid installment through payment, edit, delete and restore — even after it was marked done', async () => {
    const acc = (await db.accounts.toArray())[0];
    const plan = await createInstallmentPlan({ direction: 'payable', title: 'وام', counterpartyName: 'بانک', totalAmount: 300, count: 3, firstDueDate: '2026-10-01', recurrence: 'custom', intervalDays: 10 });
    await setPlanReminder(plan.id, 'قسط', 2);
    const reminder = async () => (await db.reminders.toArray())[0];
    expect((await reminder()).date).toBe('2026-09-29');
    await completeReminder((await reminder()).id, '2026-09-29'); // user acknowledges the first one
    const insts = await db.installments.where('planId').equals(plan.id).sortBy('seq');
    const tx = await payInstallment(insts[0].id, { amount: 100, date: today, accountId: acc.id });
    expect(await reminder()).toMatchObject({ date: '2026-10-09', status: 'active' }); // re-armed for installment 2
    await deleteTransaction(tx.id); // payment reversed → installment 1 is next again
    expect((await reminder()).date).toBe('2026-09-29');
    await restoreTransaction(tx.id);
    expect((await reminder()).date).toBe('2026-10-09');
    await updateTransaction(tx.id, { ...tx, amount: 50 }); // partial → installment 1 still open
    expect((await reminder()).date).toBe('2026-09-29');
  });

  it('plan reminder uses the first *unpaid* installment even when it is overdue', async () => {
    const plan = await createInstallmentPlan({ direction: 'payable', title: 'وام', counterpartyName: 'بانک', totalAmount: 300, count: 3, firstDueDate: d(-20), recurrence: 'custom', intervalDays: 10 });
    await setPlanReminder(plan.id, 'قسط', 1);
    expect((await db.reminders.toArray())[0].date).toBe(d(-21));
  });
});

describe('follow-ups and deleted targets', () => {
  it('follow-ups of deleted customers/leads disappear everywhere; converted-lead follow-ups count as customer follow-ups', async () => {
    const c = await createCustomer({ fullName: 'مشتری' });
    await createFollowUp({ customerId: c.id, dueDate: today });
    const lead = await createLead({ name: 'سرنخ', nextFollowUpDate: today });
    const lead2 = await createLead({ name: 'تبدیل‌شونده', nextFollowUpDate: today });
    await convertLeadToCustomer(lead2.id);
    let s = await snapshot();
    let attention = computeAttention(s, today).filter((a) => a.category.endsWith('followup'));
    expect(attention.map((a) => a.category).sort()).toEqual(['customer_followup', 'customer_followup', 'lead_followup']);
    await softDelete('customers', c.id);
    await softDelete('leads', lead.id);
    s = await snapshot();
    attention = computeAttention(s, today).filter((a) => a.category.endsWith('followup'));
    expect(attention).toHaveLength(1);
    expect(liveFollowUps(s.follow_ups, s.customers, s.leads)).toHaveLength(1);
  });
});

describe('financial edits & restores', () => {
  it('old payments stay editable after the receivable is cancelled; amounts cannot grow past the balance', async () => {
    const acc = (await db.accounts.toArray())[0];
    const ob = await createObligation({ direction: 'receivable', counterpartyName: 'ع', amount: 1000 });
    const tx = await recordObligationPayment(ob.id, { amount: 400, date: today, accountId: acc.id });
    await setObligationCancelled(ob.id, true);
    await updateTransaction(tx.id, { ...tx, description: 'اصلاح شرح' });
    expect((await db.transactions.get(tx.id))!.description).toBe('اصلاح شرح');
    await expect(updateTransaction(tx.id, { ...tx, amount: 500 })).rejects.toThrow('لغو');
    await setObligationCancelled(ob.id, false);
    await expect(updateTransaction(tx.id, { ...tx, amount: 1001 })).rejects.toThrow('مانده');
    await updateTransaction(tx.id, { ...tx, amount: 1000 });
    const paid = paidByObligation(await db.transactions.toArray()).get(ob.id)!;
    expect(obligationSummary((await db.obligations.get(ob.id))!, paid, today)).toMatchObject({ remaining: 0, status: 'paid' });
  });

  it('transactions of a customer/project in the recycle bin can still be edited and restored', async () => {
    const acc = (await db.accounts.toArray())[0];
    const c = await createCustomer({ fullName: 'م' });
    const p = await createProject({ name: 'پ', customerId: c.id });
    const tx = await createTransaction({ type: 'income', amount: 700, date: today, accountId: acc.id, customerId: c.id, projectId: p.id });
    await softDelete('customers', c.id);
    await softDelete('projects', p.id);
    await updateTransaction(tx.id, { ...tx, amount: 800 });
    await deleteTransaction(tx.id);
    await restoreTransaction(tx.id);
    expect((await db.transactions.get(tx.id))!).toMatchObject({ amount: 800, deletedAt: null, customerId: c.id });
    // …but new transactions cannot be attached to trashed records
    await expect(createTransaction({ type: 'income', amount: 1, date: today, accountId: acc.id, customerId: c.id })).rejects.toThrow('مشتری');
  });

  it('restoring a payment that would over-pay is refused', async () => {
    const acc = (await db.accounts.toArray())[0];
    const ob = await createObligation({ direction: 'payable', counterpartyName: 'ب', amount: 1000 });
    const t1 = await recordObligationPayment(ob.id, { amount: 600, date: today, accountId: acc.id });
    await deleteTransaction(t1.id);
    await recordObligationPayment(ob.id, { amount: 1000, date: today, accountId: acc.id });
    await expect(restoreTransaction(t1.id)).rejects.toThrow('مانده');
  });

  it('dashboard, finance and reports use one definition of receivables / payables', async () => {
    const acc = (await db.accounts.toArray())[0];
    await createObligation({ direction: 'receivable', counterpartyName: 'ع', amount: 1000, dueDate: d(-1) });
    const plan = await createInstallmentPlan({ direction: 'receivable', title: 'ق', counterpartyName: 'ع', totalAmount: 900, count: 3, firstDueDate: d(5), recurrence: 'monthly' });
    await createInstallmentPlan({ direction: 'payable', title: 'ل', counterpartyName: 'ف', totalAmount: 600, count: 2, firstDueDate: d(5), recurrence: 'monthly' });
    const cancelled = await createInstallmentPlan({ direction: 'payable', title: 'لغو', counterpartyName: 'ف', totalAmount: 999, count: 1, firstDueDate: d(5), recurrence: 'monthly' });
    await setPlanCancelled(cancelled.id, true);
    const [first] = await db.installments.where('planId').equals(plan.id).sortBy('seq');
    await payInstallment(first.id, { amount: 300, date: today, accountId: acc.id });
    const s = await snapshot();
    const t = obligationTotals(s.obligations, s.installment_plans, s.installments, s.transactions, today);
    expect(t).toMatchObject({ receivable: 1600, payable: 600, receivableObligations: 1000, receivableInstallments: 600, payableInstallments: 600, overdueCount: 1 });
  });

  it('transfers never change the total; balances survive a full backup round-trip', async () => {
    const a = await createAccount({ name: 'A', type: 'card', openingBalance: 5000 });
    const b = await createAccount({ name: 'B', type: 'card', openingBalance: -200 });
    await createTransaction({ type: 'transfer', amount: 1234, date: today, accountId: a.id, toAccountId: b.id });
    await createTransaction({ type: 'income', amount: 1, date: today, accountId: b.id });
    const before = totalBalance(await db.accounts.toArray(), await db.transactions.toArray());
    expect(before).toBe(5000 - 200 + 1);
    const bal = accountBalances(await db.accounts.toArray(), await db.transactions.toArray());
    expect(bal.get(a.id)).toBe(5000 - 1234);
    expect(bal.get(b.id)).toBe(-200 + 1234 + 1);
    expect(Number.isInteger(before)).toBe(true);
  });
});

describe('backup restore safety', () => {
  it('restores encrypted business data while preserving destination device settings', async () => {
    // Source device: populate every business table and set portable workspace settings.
    await seedDemoData(db);
    const sourceSettings = (await db.app_settings.get('app'))!;
    await db.app_settings.put({
      ...sourceSettings,
      currencyLabel: 'ریال',
      reminders: { ...sourceSettings.reminders, customerFollowUpDays: 9 },
      theme: 'light',
      digitStyle: 'en',
      systemNotifications: true,
    });
    const { json } = await exportBackupJson();
    const exportedSettings = JSON.parse(json).tables.app_settings[0];
    expect(exportedSettings.currencyLabel).toBe('ریال');
    expect(exportedSettings.reminders.customerFollowUpDays).toBe(9);
    expect(exportedSettings.theme).toBe('system');
    expect(exportedSettings.digitStyle).toBe('fa');
    expect(exportedSettings.systemNotifications).toBe(false);
    expect(exportedSettings.defaultAccountId).toBeNull();
    expect(exportedSettings.defaultIncomeCategoryId).toBeNull();
    expect(exportedSettings.defaultExpenseCategoryId).toBeNull();
    // Simulate a schema-v2 backup from another device: its local preferences must be ignored.
    const legacy = JSON.parse(json);
    legacy.schemaVersion = 2;
    Object.assign(legacy.tables.app_settings[0], {
      theme: 'light',
      digitStyle: 'en',
      dateFormat: 'short',
      density: 'compact',
      fontScale: 'lg',
      systemNotifications: true,
      onboardingDismissed: true,
      defaultAccountId: 'remote-device-account',
      defaultIncomeCategoryId: 'remote-device-income',
      defaultExpenseCategoryId: 'remote-device-expense',
    });
    const passphrase = 'عبارت عبور امن و مستقل برای آزمون بازیابی';
    const encrypted = await encryptBackupText(JSON.stringify(legacy), passphrase);
    expect(encrypted).not.toContain('علی رضایی');
    expect(encrypted).not.toContain('حساب بانک ملت');
    expect(encrypted).not.toContain('طراحی سایت فروشگاهی رضایی');

    // Destination device: its own display preferences and defaults must survive.
    db = await freshDb();
    const destinationSettings = (await db.app_settings.get('app'))!;
    const destinationAccount = await db.accounts.get(destinationSettings.defaultAccountId!);
    const destinationIncome = await db.categories.get(destinationSettings.defaultIncomeCategoryId!);
    const destinationExpense = await db.categories.where('kind').equals('expense').first();
    await db.app_settings.put({
      ...destinationSettings,
      theme: 'dark',
      digitStyle: 'fa',
      dateFormat: 'short',
      density: 'compact',
      fontScale: 'lg',
      systemNotifications: true,
      onboardingDismissed: true,
      defaultExpenseCategoryId: destinationExpense?.id ?? null,
    });
    const decrypted = await decryptBackupText(encrypted, passphrase);
    const validation = parseBackupText(decrypted);
    expect(validation.ok).toBe(true);
    expect(validation.errors).toEqual([]);
    expect(validation.warnings.join(' ')).toContain('ترجیحات ظاهری و پیش‌فرض‌های دستگاه');

    await importBackup(validation, 'replace', 'roundtrip-encrypted.json');

    // All business tables round-trip exactly; app_settings intentionally combines
    // portable workspace fields with this device's own preferences/defaults.
    expect(validation.data).toBeTruthy();
    for (const table of BACKUP_TABLES) {
      if (table === 'app_settings') continue;
      expect(await (db[table] as import('dexie').Table).toArray(), table).toEqual(validation.data!.tables[table]);
    }
    const restoredSettings = (await db.app_settings.get('app'))!;
    const portableSettings = validation.data!.tables.app_settings[0] as Record<string, unknown>;
    expect(restoredSettings.currencyLabel).toBe('ریال');
    expect(restoredSettings.reminders.customerFollowUpDays).toBe(9);
    expect(restoredSettings.advertisingCategoryId).toBe(portableSettings.advertisingCategoryId);
    expect(restoredSettings.theme).toBe('dark');
    expect(restoredSettings.digitStyle).toBe('fa');
    expect(restoredSettings.dateFormat).toBe('short');
    expect(restoredSettings.density).toBe('compact');
    expect(restoredSettings.fontScale).toBe('lg');
    expect(restoredSettings.systemNotifications).toBe(true);
    expect(restoredSettings.onboardingDismissed).toBe(true);
    expect(restoredSettings.defaultAccountId).toBe((await db.accounts.toArray()).find((a) => a.name === destinationAccount!.name)?.id ?? null);
    expect(restoredSettings.defaultIncomeCategoryId).toBe((await db.categories.toArray()).find((c) => c.kind === destinationIncome!.kind && c.name === destinationIncome!.name)?.id ?? null);
    expect(restoredSettings.defaultExpenseCategoryId).toBe((await db.categories.toArray()).find((c) => c.kind === destinationExpense!.kind && c.name === destinationExpense!.name)?.id ?? null);
    expect(await db.snapshots.count()).toBe(1);
    expect((await db.backup_history.toArray()).filter((entry) => entry.kind === 'import')).toHaveLength(1);
  });

  it('restores a local snapshot without overwriting the device preferences changed afterward', async () => {
    const initial = (await db.app_settings.get('app'))!;
    await db.app_settings.put({ ...initial, currencyLabel: 'تومان', theme: 'light', digitStyle: 'en' });
    await takeSnapshot('پیش از تغییر تنظیمات');
    const [snapshot] = await db.snapshots.toArray();

    await db.app_settings.update('app', { currencyLabel: 'ریال', theme: 'dark', digitStyle: 'fa' });
    await restoreSnapshot(snapshot.id);

    const restored = (await db.app_settings.get('app'))!;
    expect(restored.currencyLabel).toBe('تومان');
    expect(restored.theme).toBe('dark');
    expect(restored.digitStyle).toBe('fa');
  });

  it('merging the same backup twice creates no duplicates', async () => {
    const acc = (await db.accounts.toArray())[0];
    await createCustomer({ fullName: 'یکتا' });
    await createTransaction({ type: 'income', amount: 10, date: today, accountId: acc.id });
    const b = JSON.parse(JSON.stringify(await exportBackup()));
    await importBackup(validateBackup(b), 'merge');
    await importBackup(validateBackup(b), 'merge');
    expect(await db.customers.count()).toBe(1);
    expect(await db.transactions.count()).toBe(1);
    expect(await db.categories.count()).toBe((b.tables.categories as unknown[]).length);
  });

  it('merging a backup from another device maps clashing accounts/categories so no money disappears', async () => {
    // "device B": its own default accounts & categories (different ids, same names)
    const other = await freshDb();
    const otherAcc = (await other.accounts.toArray()).find((x) => x.type === 'bank')!;
    const otherCat = (await other.categories.toArray()).find((c) => c.kind === 'expense' && c.name === 'تبلیغات')!;
    await createTransaction({ type: 'expense', amount: 250, date: today, accountId: otherAcc.id, categoryId: otherCat.id });
    const sourceSettings = (await other.app_settings.get('app'))!;
    await other.app_settings.put({
      ...sourceSettings,
      currencyLabel: 'ریال',
      reminders: { ...sourceSettings.reminders, leadFollowUpDays: 11 },
      advertisingCategoryId: otherCat.id,
      theme: 'light',
      digitStyle: 'en',
    });
    const backupB = JSON.parse(JSON.stringify(await exportBackup()));

    // "device A"
    db = await freshDb();
    const accA = (await db.accounts.toArray()).find((x) => x.type === 'bank')!;
    const catA = (await db.categories.toArray()).find((c) => c.kind === 'expense' && c.name === 'تبلیغات')!;
    await createTransaction({ type: 'income', amount: 1000, date: today, accountId: accA.id });
    const settingsBefore = (await db.app_settings.get('app'))!;
    await db.app_settings.put({ ...settingsBefore, theme: 'dark', digitStyle: 'fa', currencyLabel: 'تومان' });
    await importBackup(validateBackup(backupB), 'merge');

    const accounts = await db.accounts.toArray();
    const txs = await db.transactions.toArray();
    expect(accounts).toHaveLength(2); // no duplicate "حساب بانکی اصلی"
    const merged = txs.find((t) => t.amount === 250)!;
    expect(merged.accountId).toBe(accA.id);
    expect(merged.categoryId).toBe(catA.id);
    expect(totalBalance(accounts, txs)).toBe(1000 - 250);
    const mergedSettings = (await db.app_settings.get('app'))!;
    // Workspace settings come from the backup; device-local preferences/defaults stay here.
    expect(mergedSettings.currencyLabel).toBe('ریال');
    expect(mergedSettings.reminders.leadFollowUpDays).toBe(11);
    expect(mergedSettings.advertisingCategoryId).toBe(catA.id);
    expect(mergedSettings.theme).toBe('dark');
    expect(mergedSettings.digitStyle).toBe('fa');
    expect(mergedSettings.defaultAccountId).toBe(settingsBefore.defaultAccountId);
  });

  it('rolls back every business table when a restore fails after earlier tables were replaced', async () => {
    // Populate all business stores so the test proves rollback across the complete restore boundary.
    await seedDemoData(db);
    await db.notification_state.put({ key: 'notifications:read', readAt: new Date().toISOString() });

    const before = new Map<string, unknown[]>();
    for (const table of BACKUP_TABLES) {
      before.set(table, await (db[table] as import('dexie').Table).toArray());
    }
    expect(BACKUP_TABLES).toHaveLength(23);
    expect([...before.values()].every((rows) => rows.length > 0)).toBe(true);

    const backup = JSON.parse(JSON.stringify(await exportBackup()));
    const validated = validateBackup(backup);
    expect(validated.ok).toBe(true);

    // Notes are near the end of BACKUP_TABLES. A duplicate primary key makes bulkAdd fail
    // only after the restore has already cleared and rewritten the preceding stores.
    const notes = validated.data!.tables.notes as unknown[];
    expect(notes.length).toBeGreaterThan(0);
    notes.push({ ...(notes[0] as object) });

    await expect(importBackup(validated, 'replace')).rejects.toThrow();

    // Every portable store must be byte-for-byte equivalent at the object level to its pre-restore rows.
    for (const table of BACKUP_TABLES) {
      expect(await (db[table] as import('dexie').Table).toArray(), table).toEqual(before.get(table));
    }
    expect(await db.notification_state.toArray()).toEqual([{ key: 'notifications:read', readAt: expect.any(String) }]);
    // The pre-restore snapshot intentionally commits outside the failed replacement transaction.
    expect(await db.snapshots.count()).toBe(1);
    expect((await db.backup_history.toArray()).filter((entry) => entry.kind === 'import')).toHaveLength(0);
  });

  it('keeps notification read state device-local across portable backup and legacy restore', async () => {
    const localState = { key: 'local:notification', readAt: '2026-12-20T08:00:00.000Z' };
    await db.notification_state.put(localState);

    const exported = await exportBackup();
    expect(exported.tables).not.toHaveProperty('notification_state');
    expect(exported.counts).not.toHaveProperty('notification_state');

    // Older format-1 backups carried this field. It is accepted for compatibility but ignored.
    const legacy = JSON.parse(JSON.stringify(exported));
    legacy.schemaVersion = 1;
    legacy.tables.notification_state = [{ key: 'remote:notification', readAt: '2026-12-19T08:00:00.000Z' }];
    const validated = validateBackup(legacy);
    expect(validated.ok).toBe(true);
    expect(validated.data!.tables).not.toHaveProperty('notification_state');

    await importBackup(validated, 'merge');
    expect(await db.notification_state.toArray()).toEqual([localState]);
    await importBackup(validated, 'replace');
    expect(await db.notification_state.toArray()).toEqual([localState]);
  });

  it('rejects a backup that omits a current table before taking a snapshot or replacing data', async () => {
    const accountsBefore = await db.accounts.toArray();
    const raw = JSON.parse(JSON.stringify(await exportBackup()));
    delete raw.tables.accounts;

    const validated = validateBackup(raw);
    expect(validated.ok).toBe(false);
    expect(validated.errors.some((error) => error.includes('accounts'))).toBe(true);
    await expect(importBackup(validated, 'replace')).rejects.toThrow('پشتیبان معتبر نیست');

    expect(await db.accounts.toArray()).toEqual(accountsBefore);
    expect(await db.snapshots.count()).toBe(0);
  });

  it('replace with a backup that has no settings re-creates settings without duplicate categories', async () => {
    const b = JSON.parse(JSON.stringify(await exportBackup()));
    b.tables.app_settings = [];
    const v = validateBackup(b);
    expect(v.ok).toBe(true);
    await db.app_settings.clear(); // destination may have lost its local settings row
    await importBackup(v, 'replace');
    const restoredSettings = (await db.app_settings.get('app'))!;
    expect(restoredSettings).toBeTruthy();
    expect(restoredSettings.defaultAccountId).toBeTruthy();
    expect(restoredSettings.defaultIncomeCategoryId).toBeTruthy();
    expect(await db.categories.count()).toBe((b.tables.categories as unknown[]).length);
  });

  it('ensureDefaults is idempotent even when settings were lost', async () => {
    const cats = await db.categories.count();
    await db.app_settings.clear();
    await ensureDefaults(db);
    expect(await db.categories.count()).toBe(cats);
    expect((await db.app_settings.get('app'))!.defaultAccountId).toBeTruthy();
  });

  it('wipes business data, recreates defaults and keeps a pre-reset snapshot', async () => {
    await db.notification_state.put({ key: 'reset:local', readAt: new Date().toISOString() });
    const customer = await createCustomer({ fullName: 'پیش از بازنشانی' });
    await createTransaction({
      type: 'income',
      amount: 125_000,
      date: today,
      accountId: (await db.accounts.toArray())[0].id,
      customerId: customer.id,
    });

    await wipeAllData();

    expect(await db.customers.count()).toBe(0);
    expect(await db.transactions.count()).toBe(0);
    expect(await db.notification_state.count()).toBe(0);
    expect(await db.accounts.count()).toBe(2);
    expect(await db.categories.count()).toBeGreaterThan(0);
    expect(await db.advertising_channels.count()).toBeGreaterThan(0);
    expect((await db.app_settings.get('app'))?.defaultAccountId).toBeTruthy();
    const [snapshot] = await db.snapshots.toArray();
    expect(snapshot).toBeTruthy();
    const saved = JSON.parse(snapshot.data) as { tables: { customers: { id: string }[]; transactions: { customerId: string | null }[] } };
    expect(saved.tables.customers.some((row) => row.id === customer.id)).toBe(true);
    expect(saved.tables.transactions.some((row) => row.customerId === customer.id)).toBe(true);
  });

  it('rolls back every business table when default initialization fails', async () => {
    // Populate the complete business model, not just a few representative tables.
    await seedDemoData(db);
    await db.notification_state.put({ key: 'notifications:read', readAt: new Date().toISOString() });

    const before = new Map<string, unknown[]>();
    for (const table of DATA_TABLES) {
      const store = db[table] as unknown as { toArray: () => Promise<unknown[]> };
      before.set(table, await store.toArray());
    }
    expect(DATA_TABLES).toHaveLength(24);
    expect([...before.values()].some((rows) => rows.length > 0)).toBe(true);

    const failOnSettingsCreate = (_key: string, value: { id: string }) => {
      if (value.id === 'app') throw new Error('forced defaults failure');
    };
    const creatingHook = db.app_settings.hook('creating');
    creatingHook.subscribe(failOnSettingsCreate);

    try {
      await expect(wipeAllData()).rejects.toThrow('forced defaults failure');
    } finally {
      creatingHook.unsubscribe(failOnSettingsCreate);
    }

    // The reset transaction must restore every row in every DATA_TABLES store.
    for (const table of DATA_TABLES) {
      const store = db[table] as unknown as { toArray: () => Promise<unknown[]> };
      expect(await store.toArray(), table).toEqual(before.get(table));
    }
    // The pre-reset safety snapshot intentionally commits before the reset transaction.
    expect(await db.snapshots.count()).toBe(1);
  });
});

describe('permanent delete (recycle bin)', () => {
  it('purging removes dependents that only existed for the item and keeps money intact', async () => {
    const acc = (await db.accounts.toArray())[0];
    const c = await createCustomer({ fullName: 'حذفی' });
    const customerFollowUp = await createFollowUp({ customerId: c.id, dueDate: today });
    await setEntityReminder('customer', c.id, 'یادآوری', today, 0);
    await createTransaction({ type: 'income', amount: 900, date: today, accountId: acc.id, customerId: c.id });
    const act = await createGrowthActivity({ title: 'پست', frequency: 'daily', nextDueDate: today });
    await resolveGrowthActivity(act.id, 'done', '', today);
    await softDelete('customers', c.id);
    await softDelete('growth_activities', act.id);
    const items = [
      { table: 'customers' as const, id: c.id, title: '', deletedAt: '' },
      { table: 'growth_activities' as const, id: act.id, title: '', deletedAt: '' },
      { table: 'customers' as const, id: c.id, title: '', deletedAt: '' }, // already gone → ignored
    ];
    await emptyTrash(items);
    expect(await db.follow_ups.get(customerFollowUp.id)).toBeUndefined();
    expect(await db.reminders.count()).toBe(0);
    expect(await db.growth_occurrences.count()).toBe(0);
    const txs = await db.transactions.toArray();
    expect(txs[0]).toMatchObject({ amount: 900, customerId: null });
    await expect(purge('customers', c.id)).rejects.toThrow('پیدا نشد');
  });

  it('purging a customer removes only its orphaned history and preserves unrelated unlinked rows', async () => {
    const c = await createCustomer({ fullName: 'مشتری قابل حذف' });
    await createFollowUp({ customerId: c.id, dueDate: today });
    const ts = new Date().toISOString();
    await db.follow_ups.add({
      id: 'unrelated-orphan-follow-up',
      createdAt: ts,
      updatedAt: ts,
      deletedAt: null,
      customerId: null,
      leadId: null,
      dueDate: today,
      dueTime: null,
      reason: 'پیگیری مستقل',
      notes: '',
      status: 'pending',
      completedAt: null,
      result: '',
    });
    await db.interactions.add({
      id: 'unrelated-orphan-interaction',
      createdAt: ts,
      updatedAt: ts,
      deletedAt: null,
      customerId: null,
      leadId: null,
      date: today,
      channel: 'call',
      summary: 'سابقه مستقل',
    });

    await softDelete('customers', c.id);
    await purge('customers', c.id);

    expect(await db.follow_ups.get('unrelated-orphan-follow-up')).toBeTruthy();
    expect(await db.interactions.get('unrelated-orphan-interaction')).toBeTruthy();
    expect(await db.follow_ups.where('customerId').equals(c.id).count()).toBe(0);
  });
});

describe('dates: local vs UTC', () => {
  it('uses the local calendar day of a timestamp, not the UTC day', () => {
    const lateNight = new Date(2026, 8, 28, 0, 30); // 00:30 local
    expect(localDateOf(lateNight.toISOString())).toBe('2026-09-28');
  });

  it('customer & project reports count by local day', async () => {
    const c = await createCustomer({ fullName: 'نیمه‌شب' });
    await db.customers.update(c.id, { createdAt: new Date(2026, 8, 28, 0, 15).toISOString() });
    const r = customerReport(await db.customers.toArray(), [], [], [], { from: '2026-09-28', to: '2026-09-28' });
    expect(r.newCustomers).toBe(1);
    const p = await createProject({ name: 'پ', status: 'completed' });
    await db.projects.update(p.id, { completedAt: new Date(2026, 8, 28, 1, 0).toISOString() });
    expect(projectReport(await db.projects.toArray(), [], { from: '2026-09-28', to: '2026-09-28' }, '2026-09-28').completedInRange).toBe(1);
  });
});

describe('indexed list helpers agree with the per-item functions', () => {
  it('project finance / progress and next follow-up', async () => {
    const acc = (await db.accounts.toArray())[0];
    const p1 = await createProject({ name: 'الف', contractValue: 1000 });
    const p2 = await createProject({ name: 'ب', contractValue: null });
    await createTransaction({ type: 'income', amount: 400, date: today, accountId: acc.id, projectId: p1.id });
    await createTransaction({ type: 'expense', amount: 50, date: today, accountId: acc.id, projectId: p1.id });
    const t = await createTask({ title: 'x', projectId: p1.id });
    await createTask({ title: 'y', projectId: p1.id });
    await setTaskStatus(t.id, 'done');
    const [projects, txs, tasks] = await Promise.all([db.projects.toArray(), db.transactions.toArray(), db.tasks.toArray()]);
    const fi = projectFinanceIndex(projects, txs);
    const pi = projectProgressIndex(projects, tasks);
    for (const p of projects) {
      expect(fi.get(p.id)).toEqual(projectFinance(p, txs));
      expect(pi.get(p.id)).toBe(projectProgress(p, tasks));
    }
    expect(pi.get(p2.id)).toBe(0);

    const c = await createCustomer({ fullName: 'ک' });
    await createFollowUp({ customerId: c.id, dueDate: d(5) });
    await createFollowUp({ customerId: c.id, dueDate: d(2) });
    const fus = await db.follow_ups.toArray();
    expect(nextFollowUpIndex(fus).byCustomer.get(c.id)).toBe(nextFollowUp(fus, { customerId: c.id })!.dueDate);
  });
});

describe('search', () => {
  it('matches amounts written with separators and Persian digits, ZWNJ variants and mixed scripts', async () => {
    const acc = (await db.accounts.toArray())[0];
    await createTransaction({ type: 'income', amount: 1_500_000, date: today, accountId: acc.id, description: 'پیش‌پرداخت Website' });
    const data = { ...(await snapshot()), ideas: [], ai_tools: [], notes: [], categories: await db.categories.toArray() };
    for (const q of ['1,500,000', '۱٬۵۰۰٬۰۰۰', '1500000', 'پیشپرداخت', 'website', 'پیش‌پرداخت web']) {
      expect(globalSearch(data, q).transactions, q).toHaveLength(1);
    }
    expect(globalSearch(data, '   ').transactions).toHaveLength(0);
    expect(matchesQuery('علي', 'علی')).toBe(true);
  });
});


describe('relative reminders follow optional due dates', () => {
  it('hides relative reminders when an anchor date is removed and re-arms them when restored', async () => {
    const task = await createTask({ title: 'تسک دارای موعد', dueDate: d(5) });
    const project = await createProject({ name: 'پروژه دارای موعد', deadline: d(5) });
    const obligation = await createObligation({ direction: 'receivable', counterpartyName: 'طرف حساب', amount: 100, dueDate: d(5) });

    await setEntityReminder('task', task.id, 'یادآوری تسک', d(5), 2, 'high');
    await setEntityReminder('project', project.id, 'یادآوری پروژه', d(5), 2, 'high');
    await setEntityReminder('obligation', obligation.id, 'یادآوری مطالبه', d(5), 2, 'high');

    const readLinkedReminders = async () => [
      await db.reminders.where('[entityType+entityId]').equals(['task', task.id]).first(),
      await db.reminders.where('[entityType+entityId]').equals(['project', project.id]).first(),
      await db.reminders.where('[entityType+entityId]').equals(['obligation', obligation.id]).first(),
    ];
    const makeGuard = async () => reminderLinkGuard({
      tasks: await db.tasks.toArray(),
      projects: await db.projects.toArray(),
      obligations: await db.obligations.toArray(),
      installment_plans: await db.installment_plans.toArray(),
      installments: await db.installments.toArray(),
      transactions: await db.transactions.toArray(),
      follow_ups: await db.follow_ups.toArray(),
      customers: await db.customers.toArray(),
      leads: await db.leads.toArray(),
      growth_activities: await db.growth_activities.toArray(),
    }, today);

    let reminders = (await readLinkedReminders()).filter((r): r is NonNullable<typeof r> => !!r);
    expect(reminders).toHaveLength(3);
    let guard = await makeGuard();
    reminders.forEach((r) => expect(guard(r)).toBe(true));

    await updateTask(task.id, { title: 'تسک دارای موعد', dueDate: null });
    await updateProject(project.id, { name: 'پروژه دارای موعد', deadline: null });
    await updateObligation(obligation.id, { direction: 'receivable', counterpartyName: 'طرف حساب', amount: 100, dueDate: null });

    reminders = (await readLinkedReminders()).filter((r): r is NonNullable<typeof r> => !!r);
    guard = await makeGuard();
    reminders.forEach((r) => expect(guard(r)).toBe(false));

    await updateTask(task.id, { title: 'تسک دارای موعد', dueDate: d(10) });
    await updateProject(project.id, { name: 'پروژه دارای موعد', deadline: d(10) });
    await updateObligation(obligation.id, { direction: 'receivable', counterpartyName: 'طرف حساب', amount: 100, dueDate: d(10) });

    reminders = (await readLinkedReminders()).filter((r): r is NonNullable<typeof r> => !!r);
    expect(reminders.map((r) => r.date)).toEqual([d(8), d(8), d(8)]);
    guard = await makeGuard();
    reminders.forEach((r) => expect(guard(r)).toBe(true));
  });
});


describe('atomic recovery batches', () => {
  it('rolls back a complete backup replacement if recording its history fails', async () => {
    const customer = await createCustomer({ fullName: 'داده فعلی' });
    const raw = JSON.parse(JSON.stringify(await exportBackup()));
    raw.tables.customers = [];
    const validated = validateBackup(raw);
    expect(validated.ok).toBe(true);

    const failHistory = () => {
      throw new Error('forced history failure');
    };
    const creatingHook = db.backup_history.hook('creating');
    creatingHook.subscribe(failHistory);
    try {
      await expect(importBackup(validated, 'replace', 'failure-test.json')).rejects.toThrow('forced history failure');
    } finally {
      creatingHook.unsubscribe(failHistory);
    }

    expect((await db.customers.get(customer.id))?.fullName).toBe('داده فعلی');
    expect(await db.backup_history.count()).toBe(0);
    // The pre-restore safety snapshot is intentionally committed before the restore transaction.
    expect(await db.snapshots.count()).toBe(1);
  });

  it('rolls back every purge in emptyTrash when a later item fails', async () => {
    const customer = await createCustomer({ fullName: 'مشتری' });
    const project = await createProject({ name: 'پروژه', customerId: customer.id });
    const transaction = await createTransaction({
      type: 'income',
      amount: 500,
      date: today,
      accountId: (await db.accounts.toArray())[0].id,
      customerId: customer.id,
      projectId: project.id,
    });
    await softDelete('projects', project.id);
    await softDelete('customers', customer.id);

    const failCustomerDelete = () => {
      throw new Error('forced purge failure');
    };
    const deletingHook = db.customers.hook('deleting');
    deletingHook.subscribe(failCustomerDelete);
    try {
      await expect(emptyTrash([
        { table: 'projects', id: project.id, title: 'پروژه', deletedAt: today },
        { table: 'customers', id: customer.id, title: 'مشتری', deletedAt: today },
      ])).rejects.toThrow('forced purge failure');
    } finally {
      deletingHook.unsubscribe(failCustomerDelete);
    }

    expect((await db.projects.get(project.id))?.deletedAt).not.toBeNull();
    expect((await db.customers.get(customer.id))?.deletedAt).not.toBeNull();
    expect((await db.transactions.get(transaction.id))?.projectId).toBe(project.id);
    expect((await db.transactions.get(transaction.id))?.customerId).toBe(customer.id);
  });
});


describe('backup history and snapshot retention', () => {
  it('records an export only after the caller confirms that saving was initiated', async () => {
    const { json, fileName, records, size } = await exportBackupJson();
    expect(JSON.parse(json).app).toBe('daftar-business-manager');
    expect(size).toBe(new TextEncoder().encode(json).byteLength);
    expect(await db.backup_history.count()).toBe(0);

    await recordBackupExport(fileName, size, records);
    const history = await db.backup_history.toArray();
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({ kind: 'export', fileName, size, recordCount: records });
  });

  it('keeps only the latest three snapshots', async () => {
    for (let i = 0; i < 4; i++) await takeSnapshot(`snapshot-${i}`);
    const snapshots = await db.snapshots.orderBy('at').toArray();
    expect(snapshots).toHaveLength(3);
    expect(snapshots.map((s) => s.reason)).toEqual(['snapshot-1', 'snapshot-2', 'snapshot-3']);
  });

  it('rolls back snapshot insertion when pruning an older snapshot fails', async () => {
    for (let i = 0; i < 3; i++) {
      await db.snapshots.add({
        id: `existing-${i}`,
        at: new Date(Date.UTC(2026, 0, i + 1)).toISOString(),
        reason: `existing-${i}`,
        data: '{}',
      });
    }
    const before = await db.snapshots.toArray();
    const failDelete = () => { throw new Error('forced snapshot prune failure'); };
    const hook = db.snapshots.hook('deleting');
    hook.subscribe(failDelete);
    try {
      await expect(takeSnapshot('new snapshot')).rejects.toThrow('forced snapshot prune failure');
    } finally {
      hook.unsubscribe(failDelete);
    }
    expect(await db.snapshots.toArray()).toEqual(before);
  });
});
