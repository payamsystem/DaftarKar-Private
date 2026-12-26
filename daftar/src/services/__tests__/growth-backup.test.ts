import { beforeEach, describe, expect, it } from 'vitest';
import type { DaftarDB } from '@/db/db';
import { growthMonthlyTrend, growthStats } from '@/domain/growth';
import { adSpend, campaignMetrics, channelMetrics } from '@/domain/advertising';
import { accountBalances } from '@/domain/finance';
import { createGrowthActivity, incrementGoal, createGrowthGoal, resolveGrowthActivity, setGrowthActivityActive, undoOccurrence } from '../growth';
import { createCampaign } from '../marketing';
import { createAccount, createTransaction, deleteTransaction } from '../finance';
import { createInstallmentPlan, createObligation, payInstallment } from '../obligations';
import { convertLeadToCustomer, createCustomer, createFollowUp, createLead, logInteraction } from '../crm';
import { createProject } from '../projects';
import { BACKUP_SCHEMA_VERSION, MAX_BACKUP_BYTES, exportBackup, importBackup, parseBackupText, validateBackup, listSnapshots, restoreSnapshot } from '../backup';
import { TABLE_SCHEMAS } from '../backupSchema';
import { emptyTrash, purge, restore, softDelete } from '../trash';
import { completeReminder, createReminder, setEntityReminder } from '../reminders';
import { updateProject } from '../projects';
import { seedDemoData } from '@/db/seed';
import { cat, freshDb } from '@/test/helpers';
import { addDays, todayISO } from '@/lib/dates';

let db: DaftarDB;
const today = todayISO();
const d = (n: number) => addDays(today, n);

beforeEach(async () => {
  db = await freshDb();
});

describe('recurring growth activities', () => {
  it('one-click completion records history and schedules the next occurrence', async () => {
    const a = await createGrowthActivity({ title: 'پست اینستاگرام', frequency: 'every_2_days', nextDueDate: today });
    const next = await resolveGrowthActivity(a.id, 'done', '', today);
    expect(next).toBe(d(2));
    expect((await db.growth_activities.get(a.id))!.nextDueDate).toBe(d(2));
    const occ = await db.growth_occurrences.where('activityId').equals(a.id).toArray();
    expect(occ).toHaveLength(1);
    expect(occ[0]).toMatchObject({ status: 'done', dueDate: today });
  });

  it('late completion records missed occurrences and keeps the rate honest', async () => {
    const a = await createGrowthActivity({ title: 'استوری', frequency: 'daily', nextDueDate: d(-3) });
    await resolveGrowthActivity(a.id, 'done', '', today);
    const occ = await db.growth_occurrences.toArray();
    expect(occ.filter((o) => o.status === 'missed')).toHaveLength(2);
    expect((await db.growth_activities.get(a.id))!.nextDueDate).toBe(d(1));
    const s = growthStats(occ);
    expect(s).toMatchObject({ done: 1, missed: 2, skipped: 0 });
    expect(s.completionRate).toBeCloseTo(33.3, 1);
    expect(growthMonthlyTrend(occ, { from: d(-3), to: today }).reduce((x, m) => x + m.done, 0)).toBe(1);
  });

  it('skip, undo and re-activation', async () => {
    const a = await createGrowthActivity({ title: 'x', frequency: 'weekly', nextDueDate: today });
    await resolveGrowthActivity(a.id, 'skipped', '', today);
    const [o] = await db.growth_occurrences.toArray();
    expect(o.status).toBe('skipped');
    await undoOccurrence(o.id);
    expect((await db.growth_activities.get(a.id))!.nextDueDate).toBe(today);
    await db.growth_activities.update(a.id, { nextDueDate: d(-30) });
    await setGrowthActivityActive(a.id, false);
    await setGrowthActivityActive(a.id, true);
    expect((await db.growth_activities.get(a.id))!.nextDueDate).toBe(today);
  });

  it('goals become achieved when reaching the target', async () => {
    const g = await createGrowthGoal({ title: 'مشتری', targetValue: 2 });
    await incrementGoal(g.id, 1);
    await incrementGoal(g.id, 1);
    expect((await db.growth_goals.get(g.id))!.status).toBe('achieved');
  });
});

describe('advertising metrics', () => {
  it('uses explicit transaction campaign attribution before the customer source campaign', async () => {
    const channels = await db.advertising_channels.toArray();
    const campaignA = await createCampaign({ name: 'کمپین صریح', channelId: channels[0].id });
    const campaignB = await createCampaign({ name: 'کمپین جذب مشتری', channelId: channels[1].id });
    const customer = await createCustomer({ fullName: 'مشتری کمپین دوم', campaignId: campaignB.id });
    const account = await createAccount({ name: 'حساب کمپین', type: 'bank', openingBalance: 0 });
    await createTransaction({ type: 'income', amount: 1_000, date: today, accountId: account.id, customerId: customer.id, campaignId: campaignA.id });
    const txs = await db.transactions.toArray();
    expect(campaignMetrics(campaignA, txs, [], [customer]).revenue).toBe(1_000);
    expect(campaignMetrics(campaignB, txs, [], [customer]).revenue).toBe(0);
  });

  it('connects ad expenses to campaigns and never invents missing metrics', async () => {
    const acc = await createAccount({ name: 'بانک', type: 'bank', openingBalance: 0 });
    const divar = (await db.advertising_channels.toArray()).find((c) => c.name === 'دیوار')!;
    const camp = await createCampaign({ name: 'آگهی', channelId: divar.id });
    const settings = (await db.app_settings.get('app'))!;
    let m = campaignMetrics(camp, [], [], []);
    expect(m.costPerLead).toBeNull();
    expect(m.costPerCustomer).toBeNull();
    await createTransaction({ type: 'expense', amount: 600_000, date: today, accountId: acc.id, campaignId: camp.id, categoryId: settings.advertisingCategoryId });
    await createTransaction({ type: 'expense', amount: 100_000, date: today, accountId: acc.id, categoryId: settings.advertisingCategoryId });
    const l1 = await createLead({ name: 'a', campaignId: camp.id, sourceChannelId: divar.id });
    await createLead({ name: 'b', campaignId: camp.id, sourceChannelId: divar.id });
    await createLead({ name: 'c', campaignId: camp.id, sourceChannelId: divar.id });
    const cust = await convertLeadToCustomer(l1.id);
    await createTransaction({ type: 'income', amount: 5_000_000, date: today, accountId: acc.id, customerId: cust.id });
    const [txs, leads, customers, campaigns] = await Promise.all([db.transactions.toArray(), db.leads.toArray(), db.customers.toArray(), db.advertising_campaigns.toArray()]);
    m = campaignMetrics(camp, txs, leads, customers);
    expect(m).toMatchObject({ spend: 600_000, leads: 3, customers: 1, revenue: 5_000_000, costPerLead: 200_000, costPerCustomer: 600_000 });
    const cm = channelMetrics(divar, campaigns, txs, leads, customers);
    expect(cm).toMatchObject({ spend: 600_000, leads: 3, customers: 1, revenue: 5_000_000 });
    expect(adSpend(txs, settings)).toBe(700_000);
  });
});

describe('reminders', () => {
  it('relative reminders follow the deadline; repeating reminders roll forward', async () => {
    const p = await createProject({ name: 'پ', deadline: d(10) });
    await setEntityReminder('project', p.id, 'موعد', p.deadline, 3);
    let r = (await db.reminders.toArray())[0];
    expect(r.date).toBe(d(7));
    await updateProject(p.id, { name: 'پ', deadline: d(20) });
    r = (await db.reminders.get(r.id))!;
    expect(r.date).toBe(d(17));
    const rep = await createReminder({ title: 'بکاپ', date: d(-1), repeat: 'weekly' });
    await completeReminder(rep.id, today);
    expect((await db.reminders.get(rep.id))!).toMatchObject({ status: 'active', date: d(6) });
    const once = await createReminder({ title: 'یکبار', date: today });
    await completeReminder(once.id, today);
    expect((await db.reminders.get(once.id))!.status).toBe('done');
  });
});

describe('recycle bin', () => {
  it('soft-deletes, restores and purges while detaching references', async () => {
    const c = await createCustomer({ fullName: 'حذفی' });
    const p = await createProject({ name: 'پ', customerId: c.id });
    await softDelete('customers', c.id);
    expect((await db.customers.get(c.id))!.deletedAt).toBeTruthy();
    await restore('customers', c.id);
    expect((await db.customers.get(c.id))!.deletedAt).toBeNull();
    await expect(purge('customers', c.id)).rejects.toThrow('سطل');
    await softDelete('customers', c.id);
    const deletionLog = await db.activity_log.where('[entityType+entityId]').equals(['customer', c.id]).first();
    expect(deletionLog?.customerId).toBe(c.id);
    await purge('customers', c.id);
    expect(await db.customers.get(c.id)).toBeUndefined();
    expect((await db.projects.get(p.id))!.customerId).toBeNull();
    const retainedLog = await db.activity_log.get(deletionLog!.id);
    expect(retainedLog).toMatchObject({ entityType: 'customer', entityId: c.id, customerId: null });

    const backup = JSON.parse(JSON.stringify(await exportBackup()));
    const backupLog = backup.tables.activity_log.find((entry: { id: string }) => entry.id === deletionLog!.id);
    backupLog.customerId = 'missing-customer';
    const validated = validateBackup(backup);
    expect(validated.ok).toBe(true);
    const cleanedLog = validated.data!.tables.activity_log.find((entry) => (entry as { id: string }).id === deletionLog!.id) as { customerId: string | null } | undefined;
    expect(cleanedLog?.customerId).toBeNull();
  });

  it('rolls back an entire empty-trash batch when a later item is not eligible for purge', async () => {
    const first = await createCustomer({ fullName: 'حذف دسته‌ای اول' });
    const second = await createCustomer({ fullName: 'حذف دسته‌ای دوم' });
    const linkedProject = await createProject({ name: 'پروژه مرجع حذف دسته‌ای', customerId: first.id });
    await softDelete('customers', first.id);

    await expect(emptyTrash([
      { table: 'customers', id: first.id, title: first.fullName, deletedAt: (await db.customers.get(first.id))!.deletedAt! },
      { table: 'customers', id: second.id, title: second.fullName, deletedAt: today },
    ])).rejects.toThrow('سطل بازیافت');

    // The first nested purge ran before the second item failed; the outer transaction
    // must restore both the parent row and every reference it would otherwise detach.
    expect((await db.customers.get(first.id))?.deletedAt).toBeTruthy();
    expect(await db.customers.get(second.id)).toBeDefined();
    expect((await db.projects.get(linkedProject.id))?.customerId).toBe(first.id);
  });

  it('purges an installment plan without deleting its financial history', async () => {
    const account = (await db.accounts.toArray())[0];
    const plan = await createInstallmentPlan({
      direction: 'payable',
      title: 'طرح قابل حذف',
      counterpartyName: 'طرف حساب',
      totalAmount: 300,
      count: 3,
      firstDueDate: today,
      recurrence: 'weekly',
    });
    const installments = await db.installments.where('planId').equals(plan.id).sortBy('seq');
    const payment = await payInstallment(installments[0].id, { amount: 100, date: today, accountId: account.id });
    await setEntityReminder('installment_plan', plan.id, 'یادآوری طرح', today, 1);
    await softDelete('installment_plans', plan.id);

    await purge('installment_plans', plan.id);

    expect(await db.installment_plans.get(plan.id)).toBeUndefined();
    expect(await db.installments.where('planId').equals(plan.id).count()).toBe(0);
    expect(await db.transactions.get(payment.id)).toMatchObject({ amount: 100, installmentId: null });
    expect(await db.reminders.where('[entityType+entityId]').equals(['installment_plan', plan.id]).count()).toBe(0);
  });

  it('preserves CRM history linked to the other parent during permanent deletion', async () => {
    const customer = await createCustomer({ fullName: 'مشتری دارای تاریخچه مشترک' });
    const lead = await createLead({ name: 'سرنخ دارای تاریخچه مشترک' });
    const sharedFollowUp = await createFollowUp({ customerId: customer.id, leadId: lead.id, dueDate: today });
    const customerOnlyFollowUp = await createFollowUp({ customerId: customer.id, dueDate: today });
    const sharedInteraction = await logInteraction({
      customerId: customer.id,
      leadId: lead.id,
      date: today,
      channel: 'call',
      summary: 'ارتباط مشترک',
    });
    const customerOnlyInteraction = await logInteraction({
      customerId: customer.id,
      date: today,
      channel: 'call',
      summary: 'ارتباط فقط برای مشتری',
    });

    await softDelete('customers', customer.id);
    await purge('customers', customer.id);

    expect(await db.follow_ups.get(sharedFollowUp.id)).toMatchObject({ customerId: null, leadId: lead.id });
    expect(await db.interactions.get(sharedInteraction.id)).toMatchObject({ customerId: null, leadId: lead.id });
    expect(await db.follow_ups.get(customerOnlyFollowUp.id)).toBeUndefined();
    expect(await db.interactions.get(customerOnlyInteraction.id)).toBeUndefined();

    // The preserved records now belong only to the lead and must survive the first purge,
    // but be removed when that final parent is permanently deleted.
    await softDelete('leads', lead.id);
    await purge('leads', lead.id);
    expect(await db.follow_ups.get(sharedFollowUp.id)).toBeUndefined();
    expect(await db.interactions.get(sharedInteraction.id)).toBeUndefined();
  });

  it('rejects repeated soft-delete and restore transitions', async () => {
    const customer = await createCustomer({ fullName: 'چرخه سطل' });
    await softDelete('customers', customer.id);
    await expect(softDelete('customers', customer.id)).rejects.toThrow();
    await restore('customers', customer.id);
    expect((await db.customers.get(customer.id))?.deletedAt).toBeNull();
    await expect(restore('customers', customer.id)).rejects.toThrow();
  });
});

describe('backup', () => {
  it('rejects oversized serialized backup text before JSON parsing', () => {
    const oversized = ' '.repeat(MAX_BACKUP_BYTES + 1);
    const result = parseBackupText(oversized);
    expect(result.ok).toBe(false);
    expect(result.errors).toContain('حجم فایل پشتیبان بیش از حد مجاز (۵۰ مگابایت) است.');
    expect(result.counts).toEqual({});
  });

  it('uses native Zod 4 array limits to bound validation work for oversized untrusted collections', () => {
    const result = TABLE_SCHEMAS.notes.safeParse({
      id: 'note-1',
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
      deletedAt: null,
      title: 'یادداشت',
      content: '',
      categoryId: null,
      tags: Array.from({ length: 10_000 }, () => 'tag'),
      customerId: null,
      projectId: null,
      ideaId: null,
      pinned: false,
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues).toHaveLength(1);
      expect(result.error.issues[0].path).toEqual(['tags']);
    }
  });


  it('uses an explicit backup schema version independent of the Dexie database version', async () => {
    const backup = await exportBackup();
    expect(BACKUP_SCHEMA_VERSION).toBe(3);
    expect(backup.schemaVersion).toBe(BACKUP_SCHEMA_VERSION);
    expect(db.verno).toBe(5);
    expect(validateBackup(backup).ok).toBe(true);
  });

  it('accepts legacy backups with or without the device-local notification field', async () => {
    const legacy = JSON.parse(JSON.stringify(await exportBackup()));
    // Simulate a previously released schema-version-1 file that included notification_state.
    legacy.schemaVersion = 1;
    legacy.tables.notification_state = [{ key: 'old-device:read', readAt: new Date().toISOString() }];
    const withOldField = validateBackup(legacy);
    expect(withOldField.ok).toBe(true);
    expect(withOldField.warnings.join(' ')).toContain('وضعیت خوانده‌شدن اعلان‌ها');
    expect(withOldField.data!.tables).not.toHaveProperty('notification_state');

    delete legacy.tables.notification_state;
    expect(validateBackup(legacy).ok).toBe(true);
    delete legacy.schemaVersion;
    const unknownVersion = validateBackup(legacy);
    expect(unknownVersion.ok).toBe(true);
    expect(unknownVersion.warnings.join(' ')).toContain('نسخه ساختار پایگاه داده');
  });
  it('exports, validates and restores (replace) with identical numbers', async () => {
    await seedDemoData(db, today);
    const accounts = await db.accounts.toArray();
    const txs = await db.transactions.toArray();
    const balancesBefore = [...accountBalances(accounts, txs).entries()].sort();
    const backup = await exportBackup();
    const text = JSON.stringify(backup);

    const fresh = await freshDb();
    await createCustomer({ fullName: 'باید پاک شود' });
    const v = parseBackupText(text);
    expect(v.errors).toEqual([]);
    expect(v.ok).toBe(true);
    await importBackup(v, 'replace');
    const after = [...accountBalances(await fresh.accounts.toArray(), await fresh.transactions.toArray()).entries()].sort();
    expect(after).toEqual(balancesBefore);
    expect(await fresh.customers.filter((c) => c.fullName === 'باید پاک شود').count()).toBe(0);
    expect(await fresh.customers.count()).toBe(await db.customers.count());
    // the pre-restore state is kept as an undo snapshot
    const snaps = await listSnapshots();
    expect(snaps.length).toBe(1);
    await restoreSnapshot(snaps[0].id);
    expect(await fresh.customers.filter((c) => c.fullName === 'باید پاک شود').count()).toBe(1);
  });

  it('remaps polymorphic activity entity ids when merge deduplicates unique rows', async () => {
    const existing = await createAccount({ name: 'حساب مشترک ادغام', type: 'bank', openingBalance: 0 });
    const backup = JSON.parse(JSON.stringify(await exportBackup()));
    const incoming = backup.tables.accounts.find((row: { id: string }) => row.id === existing.id);
    expect(incoming).toBeTruthy();
    const incomingId = 'backup-account-id';
    incoming.id = incomingId;
    for (const tx of backup.tables.transactions) {
      if (tx.accountId === existing.id) tx.accountId = incomingId;
      if (tx.toAccountId === existing.id) tx.toAccountId = incomingId;
    }
    const logId = 'backup-account-activity';
    backup.tables.activity_log.push({
      id: logId,
      at: new Date().toISOString(),
      entityType: 'account',
      entityId: incomingId,
      action: 'created',
      message: 'حساب واردشده',
      customerId: null,
      projectId: null,
      leadId: null,
    });

    const validated = validateBackup(backup);
    expect(validated.ok).toBe(true);
    await importBackup(validated, 'merge');
    expect(await db.accounts.where('name').equals(existing.name).count()).toBe(1);
    expect((await db.activity_log.get(logId))?.entityId).toBe(existing.id);
  });

  it('scopes merge id remapping by table when two entity types share a source id', async () => {
    const account = await createAccount({ name: 'حساب هم‌ شناسه', type: 'bank', openingBalance: 0 });
    const category = await db.categories.where('kind').equals('income').first();
    expect(category).toBeTruthy();
    const categoryId = category!.id;
    const transaction = await createTransaction({
      type: 'income',
      amount: 25,
      date: today,
      accountId: account.id,
      categoryId,
    });
    const backup = JSON.parse(JSON.stringify(await exportBackup()));
    const sharedIncomingId = 'shared-source-id';
    const incomingAccount = backup.tables.accounts.find((row: { id: string }) => row.id === account.id);
    const incomingCategory = backup.tables.categories.find((row: { id: string }) => row.id === categoryId);
    expect(incomingAccount).toBeTruthy();
    expect(incomingCategory).toBeTruthy();
    incomingAccount.id = sharedIncomingId;
    incomingCategory.id = sharedIncomingId;

    const incomingTransaction = backup.tables.transactions.find((row: { id: string }) => row.id === transaction.id);
    incomingTransaction.accountId = sharedIncomingId;
    incomingTransaction.categoryId = sharedIncomingId;
    backup.tables.activity_log.push(
      {
        id: 'shared-id-account-log',
        at: new Date().toISOString(),
        entityType: 'account',
        entityId: sharedIncomingId,
        action: 'created',
        message: 'حساب',
        customerId: null,
        projectId: null,
        leadId: null,
      },
      {
        id: 'shared-id-category-log',
        at: new Date().toISOString(),
        entityType: 'category',
        entityId: sharedIncomingId,
        action: 'created',
        message: 'دسته',
        customerId: null,
        projectId: null,
        leadId: null,
      },
    );

    const validated = validateBackup(backup);
    expect(validated.ok).toBe(true);
    await importBackup(validated, 'merge');

    const mergedTransaction = await db.transactions.get(transaction.id);
    expect(mergedTransaction?.accountId).toBe(account.id);
    expect(mergedTransaction?.categoryId).toBe(categoryId);
    expect((await db.activity_log.get('shared-id-account-log'))?.entityId).toBe(account.id);
    expect((await db.activity_log.get('shared-id-category-log'))?.entityId).toBe(categoryId);
  });

  it('merge keeps existing data and upserts backup rows', async () => {
    await createCustomer({ fullName: 'اول' });
    const b = await exportBackup();
    await createCustomer({ fullName: 'دوم' });
    await importBackup(validateBackup(JSON.parse(JSON.stringify(b))), 'merge');
    expect(await db.customers.count()).toBe(2);
  });

  it('rejects malformed and foreign files with Persian messages', async () => {
    expect(parseBackupText('not json').errors[0]).toContain('JSON');
    expect(validateBackup({ app: 'other' }).errors[0]).toContain('دفتر کار');
    const b = await exportBackup();
    const bad = JSON.parse(JSON.stringify(b));
    bad.tables.accounts.push({ id: 'x', name: 'y', type: 'bank', openingBalance: 1.5 });
    const v = validateBackup(bad);
    expect(v.ok).toBe(false);
    expect(v.errors[0]).toContain('accounts');
    const future = { ...JSON.parse(JSON.stringify(b)), format: 99 };
    expect(validateBackup(future).ok).toBe(false);
  });

  it('rejects semantically invalid financial records and newer database schemas', async () => {
    const from = await createAccount({ name: 'حساب مبدأ', type: 'bank', openingBalance: 0 });
    const to = await createAccount({ name: 'حساب مقصد', type: 'cash', openingBalance: 0 });
    await createTransaction({ type: 'transfer', amount: 20, date: today, accountId: from.id, toAccountId: to.id });

    const obligation = await createObligation({ direction: 'receivable', counterpartyName: 'مشتری', amount: 100 });
    const oldPayment = await createTransaction({ type: 'income', amount: 50, date: today, accountId: from.id, obligationId: obligation.id });
    await deleteTransaction(oldPayment.id);
    await createTransaction({ type: 'income', amount: 100, date: today, accountId: from.id, obligationId: obligation.id });

    await createInstallmentPlan({
      direction: 'payable',
      title: 'قسط‌ها',
      counterpartyName: 'فروشنده',
      totalAmount: 200,
      count: 2,
      firstDueDate: today,
      recurrence: 'monthly',
    });

    const base = JSON.parse(JSON.stringify(await exportBackup()));
    expect(validateBackup(base).ok).toBe(true); // deleted payments must not count toward outstanding totals

    const badTransfer = JSON.parse(JSON.stringify(base));
    badTransfer.tables.transactions.find((t: { type: string }) => t.type === 'transfer').toAccountId = null;
    expect(validateBackup(badTransfer).ok).toBe(false);

    const badDirection = JSON.parse(JSON.stringify(base));
    badDirection.tables.transactions.find((t: { obligationId: string | null; deletedAt: string | null }) => t.obligationId === obligation.id && !t.deletedAt).type = 'expense';
    expect(validateBackup(badDirection).ok).toBe(false);

    const incompletePlan = JSON.parse(JSON.stringify(base));
    incompletePlan.tables.installments.pop();
    expect(validateBackup(incompletePlan).ok).toBe(false);

    const futureSchema = JSON.parse(JSON.stringify(base));
    futureSchema.schemaVersion = 99;
    expect(validateBackup(futureSchema).ok).toBe(false);
  });

  it('detaches children when a required parent row is dropped', async () => {
    const account = await createAccount({ name: 'حساب اقساط', type: 'bank', openingBalance: 0 });
    const plan = await createInstallmentPlan({
      direction: 'payable',
      title: 'طرح حذف‌شده',
      counterpartyName: 'فروشنده',
      totalAmount: 200,
      count: 2,
      firstDueDate: today,
      recurrence: 'monthly',
    });
    const installment = (await db.installments.where('planId').equals(plan.id).first())!;
    await createTransaction({ type: 'expense', amount: installment.amount, date: today, accountId: account.id, installmentId: installment.id });

    const backup = JSON.parse(JSON.stringify(await exportBackup()));
    backup.tables.installment_plans = [];
    const result = validateBackup(backup);
    expect(result.ok).toBe(true);
    expect(result.data!.tables.installments).toHaveLength(0);
    const tx = (result.data!.tables.transactions as { installmentId: string | null }[]).find((row) => row.installmentId === null);
    expect(tx).toBeTruthy();
  });

  it('drops or detaches dangling references on import', async () => {
    const acc = await createAccount({ name: 'بانک', type: 'bank', openingBalance: 0 });
    await createTransaction({ type: 'income', amount: 100, date: today, accountId: acc.id, categoryId: await cat(db, 'income', 'مشاوره') });
    await createReminder({ title: 'یادآوری یتیم', date: today });
    const b = JSON.parse(JSON.stringify(await exportBackup()));
    b.tables.reminders[0].entityType = 'task';
    b.tables.reminders[0].entityId = 'missing-task';
    b.tables.transactions[0].projectId = 'ghost';
    b.tables.transactions.push({ ...b.tables.transactions[0], id: 'orphan', accountId: 'ghost-account', projectId: null });
    const v = validateBackup(b);
    expect(v.ok).toBe(true);
    expect(v.warnings.join(' ')).toContain('ارتباط');
    expect(v.counts.transactions).toBe(1);
    expect((v.data!.tables.transactions[0] as { projectId: string | null }).projectId).toBeNull();
    expect((v.data!.tables.reminders[0] as { entityId: string | null }).entityId).toBeNull();
  });
});

describe('demo seed', () => {
  it('produces consistent data', async () => {
    await seedDemoData(db, today);
    expect(await db.customers.count()).toBeGreaterThan(5);
    expect(await db.projects.count()).toBeGreaterThan(5);
    expect(await db.ai_tools.count()).toBeGreaterThan(5);
    const c = await createCustomer({ fullName: 'بعد از دمو' });
    expect(c.id).toBeTruthy();
  });
});
