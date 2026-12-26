import type { Account, AccountType, ID, Transaction, TransactionType } from '@/db/types';
import { getActiveWorkspaceId } from '@/sync/workspace-scope';
import { formatMoney } from '@/lib/money';
import { UserError } from '@/lib/errors';
import { paidByInstallment, paidByObligation } from '@/domain/obligations';
import { assert, db, logActivity, newId, now, optText, requireAmount, requireDate, requireRef, requireText } from './base';
import { syncPlanReminder } from './reminders';
import { executeLocalCommandForEnabledWorkspace } from '@/sync/commands';

export interface TransactionInput {
  type: TransactionType;
  amount: number;
  date: string;
  accountId: ID;
  toAccountId?: ID | null;
  categoryId?: ID | null;
  description?: string;
  counterparty?: string;
  customerId?: ID | null;
  projectId?: ID | null;
  campaignId?: ID | null;
  obligationId?: ID | null;
  installmentId?: ID | null;
  referenceNumber?: string;
  notes?: string;
  /** Explicit null keeps the transaction local-only; omitted uses the selected Workspace when one is active. */
  workspaceId?: string | null;
}

const TX_TABLES = () => {
  const d = db();
  return [
    d.transactions,
    d.accounts,
    d.categories,
    d.customers,
    d.projects,
    d.advertising_campaigns,
    d.obligations,
    d.installments,
    d.installment_plans,
    d.activity_log,
    d.reminders,
  ];
};

async function assertWorkspaceReference(table: { get: (id: ID) => Promise<{ workspaceId?: string | null } | undefined> }, id: ID | null | undefined, workspaceId: string | null, label: string) {
  if (!id) return;
  const row = await table.get(id);
  assert(row && (row.workspaceId ?? null) === workspaceId, `${label} باید متعلق به همان Workspace باشد.`);
}

/** Complete Dexie scope required by createTransaction; aggregate services may include it in a parent transaction. */
export const getTransactionTableScope = TX_TABLES;

/**
 * Validates a transaction. When editing/restoring (`existing` given), links that are unchanged are
 * accepted even if the linked customer/project/campaign is now in the recycle bin or the linked
 * receivable/installment plan was cancelled — otherwise old records could never be corrected.
 * New links and changed amounts are always fully checked (no over-payment).
 */
async function validate(input: TransactionInput, existing?: Transaction): Promise<Omit<Transaction, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt'>> {
  const d = db();
  const workspaceId = input.workspaceId ?? existing?.workspaceId ?? null;
  const editingId = existing?.id;
  const keep = <K extends 'customerId' | 'projectId' | 'campaignId'>(k: K, v: ID | null | undefined) => !!existing && !!v && existing[k] === v;
  const ref = async <T extends { deletedAt?: string | null }>(k: 'customerId' | 'projectId' | 'campaignId', table: import('dexie').Table<T, string>, v: ID | null | undefined, label: string) => {
    if (keep(k, v) && (await table.get(v!))) return v!;
    return requireRef(table, v, label);
  };
  assert(['income', 'expense', 'transfer'].includes(input.type), 'نوع تراکنش نامعتبر است.');
  const amount = requireAmount(input.amount);
  const date = requireDate(input.date);
  const account = input.accountId ? await d.accounts.get(input.accountId) : undefined;
  assert(account, input.type === 'transfer' ? 'حساب مبدأ را انتخاب کنید.' : 'حساب را انتخاب کنید.');
  await assertWorkspaceReference(d.accounts, account?.id, workspaceId, 'حساب تراکنش');
  let toAccountId: ID | null = null;
  if (input.type === 'transfer') {
    const to = input.toAccountId ? await d.accounts.get(input.toAccountId) : undefined;
    assert(to, 'حساب مقصد را انتخاب کنید.');
    assert(to.id !== account.id, 'حساب مبدأ و مقصد نمی‌توانند یکسان باشند.');
    await assertWorkspaceReference(d.accounts, to.id, workspaceId, 'حساب مقصد');
    toAccountId = to.id;
  }
  let categoryId: ID | null = null;
  if (input.type !== 'transfer' && input.categoryId) {
    const cat = await d.categories.get(input.categoryId);
    assert(cat && cat.kind === input.type, 'دسته‌بندی انتخاب‌شده با نوع تراکنش سازگار نیست.');
    await assertWorkspaceReference(d.categories, cat.id, workspaceId, 'دسته‌بندی تراکنش');
    categoryId = cat.id;
  }
  const isTransfer = input.type === 'transfer';
  const customerId = isTransfer ? null : await ref('customerId', d.customers, input.customerId, 'مشتری');
  const projectId = isTransfer ? null : await ref('projectId', d.projects, input.projectId, 'پروژه');
  const campaignId = isTransfer ? null : await ref('campaignId', d.advertising_campaigns, input.campaignId, 'کمپین');
  await assertWorkspaceReference(d.customers, customerId, workspaceId, 'مشتری تراکنش');
  await assertWorkspaceReference(d.projects, projectId, workspaceId, 'پروژه تراکنش');
  await assertWorkspaceReference(d.advertising_campaigns, campaignId, workspaceId, 'کمپین تراکنش');
  // an existing payment keeps its link; only an increased amount is re-checked against the balance
  const sameLinkUnchangedOrLess = (k: 'obligationId' | 'installmentId', v: ID) => !!existing && !existing.deletedAt && existing[k] === v && amount <= existing.amount;

  // payments towards a receivable / payable
  let obligationId: ID | null = null;
  if (input.obligationId && !isTransfer) {
    const ob = await d.obligations.get(input.obligationId);
    assert(ob, 'مطالبه یا بدهی مرتبط پیدا نشد.');
    const expected = ob.direction === 'receivable' ? 'income' : 'expense';
    assert(input.type === expected, ob.direction === 'receivable' ? 'دریافت مطالبه باید از نوع درآمد باشد.' : 'پرداخت بدهی باید از نوع هزینه باشد.');
    if (!sameLinkUnchangedOrLess('obligationId', ob.id)) {
      assert(!ob.deletedAt, 'مطالبه یا بدهی مرتبط در سطل بازیافت است؛ ابتدا آن را بازگردانید.');
      assert(!ob.cancelledAt, 'این مورد لغو شده است و پرداختی برای آن ثبت نمی‌شود.');
      const txs = await d.transactions.where('obligationId').equals(ob.id).toArray();
      const paid = paidByObligation(txs.filter((t) => t.id !== editingId)).get(ob.id) ?? 0;
      const remaining = ob.amount - paid;
      assert(amount <= remaining, `مبلغ پرداخت بیشتر از مانده (${formatMoney(Math.max(0, remaining))}) است.`);
    }
    await assertWorkspaceReference(d.obligations, ob.id, workspaceId, 'مطالبه یا بدهی تراکنش');
    obligationId = ob.id;
  }
  let installmentId: ID | null = null;
  if (input.installmentId && !isTransfer) {
    const inst = await d.installments.get(input.installmentId);
    assert(inst, 'قسط مرتبط پیدا نشد.');
    const plan = await d.installment_plans.get(inst.planId);
    assert(plan, 'طرح اقساط مرتبط پیدا نشد.');
    const expected = plan.direction === 'receivable' ? 'income' : 'expense';
    assert(input.type === expected, plan.direction === 'receivable' ? 'دریافت قسط باید از نوع درآمد باشد.' : 'پرداخت قسط باید از نوع هزینه باشد.');
    if (!sameLinkUnchangedOrLess('installmentId', inst.id)) {
      assert(!plan.deletedAt, 'طرح اقساط مرتبط در سطل بازیافت است؛ ابتدا آن را بازگردانید.');
      assert(!plan.cancelledAt, 'این طرح اقساط لغو شده است.');
      const txs = await d.transactions.where('installmentId').equals(inst.id).toArray();
      const paid = paidByInstallment(txs.filter((t) => t.id !== editingId)).get(inst.id) ?? 0;
      const remaining = inst.amount - paid;
      assert(amount <= remaining, `مبلغ بیشتر از مانده این قسط (${formatMoney(Math.max(0, remaining))}) است.`);
    }
    await assertWorkspaceReference(d.installments, inst.id, workspaceId, 'قسط تراکنش');
    installmentId = inst.id;
  }
  return {
    type: input.type,
    amount,
    date,
    accountId: account.id,
    toAccountId,
    categoryId,
    description: optText(input.description, 500),
    counterparty: optText(input.counterparty, 200),
    customerId,
    projectId,
    campaignId,
    obligationId,
    installmentId,
    referenceNumber: optText(input.referenceNumber, 100),
    notes: optText(input.notes),
    workspaceId,
  };
}

function describe(t: Pick<Transaction, 'type' | 'amount' | 'description'>): string {
  const label = t.type === 'income' ? 'دریافت' : t.type === 'expense' ? 'پرداخت' : 'انتقال';
  return `${label} ${formatMoney(t.amount)}${t.description ? ` — ${t.description}` : ''}`;
}

export async function createTransaction(input: TransactionInput): Promise<Transaction> {
  const d = db(); const id = newId(); const workspaceId = input.workspaceId === undefined ? getActiveWorkspaceId() : (input.workspaceId?.trim() || null);
  return executeLocalCommandForEnabledWorkspace({ database: d, tables: TX_TABLES(), workspaceId, command: 'transaction.create', entityType: 'transaction', entityId: id, payload: {}, baseRevisions: { transaction: 0 }, payloadFromResult: (transaction) => ({ transaction }), mutate: async () => {
    const data = await validate({ ...input, workspaceId }); const ts = now();
    const tx: Transaction = { id, ...data, workspaceId, serverRevision: 0, createdAt: ts, updatedAt: ts, deletedAt: null };
    await d.transactions.add(tx);
    if (tx.installmentId) {
      const installment = await d.installments.get(tx.installmentId);
      if (installment) await syncPlanReminder(installment.planId);
    }
    if (tx.projectId || tx.customerId) await logActivity({ entityType: 'transaction', entityId: tx.id, action: tx.type === 'income' ? 'payment' : 'created', message: tx.type === 'income' ? `پرداخت دریافت شد: ${describe(tx)}` : `هزینه ثبت شد: ${describe(tx)}`, projectId: tx.projectId, customerId: tx.customerId });
    return tx;
  } });
}

export async function updateTransaction(id: ID, input: TransactionInput): Promise<void> {
  const d = db(); const before = await d.transactions.get(id); assert(before && !before.deletedAt, 'تراکنش پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  if (input.workspaceId !== undefined) assert((input.workspaceId ?? null) === workspaceId, 'تغییر Workspace تراکنش مجاز نیست.');
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: TX_TABLES(), workspaceId, command: 'transaction.update', entityType: 'transaction', entityId: id, payload: {}, baseRevisions: { transaction: before.serverRevision ?? 0 }, payloadFromResult: (transaction) => ({ transaction }), mutate: async () => {
    const existing = await d.transactions.get(id); assert(existing && !existing.deletedAt, 'تراکنش پیدا نشد.'); const data = await validate({ ...input, workspaceId }, existing);
    const updated: Transaction = { ...existing, ...data, updatedAt: now() }; await d.transactions.put(updated);
    await syncInstallmentReminders(existing.installmentId, data.installmentId);
    if (data.projectId || data.customerId) await logActivity({ entityType: 'transaction', entityId: id, action: 'updated', message: `تراکنش ویرایش شد: ${describe(data)}`, projectId: data.projectId, customerId: data.customerId });
    return updated;
  } });
}

/** Moves a transaction to the recycle bin. All balances & reports exclude it immediately; it can be restored. */
export async function deleteTransaction(id: ID): Promise<void> {
  const d = db(); const before = await d.transactions.get(id); assert(before && !before.deletedAt, 'تراکنش پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.transactions, d.activity_log, d.installments, d.reminders], workspaceId, command: 'transaction.update', entityType: 'transaction', entityId: id, payload: {}, baseRevisions: { transaction: before.serverRevision ?? 0 }, payloadFromResult: (transaction) => ({ transaction }), mutate: async () => {
    const t = await d.transactions.get(id); assert(t && !t.deletedAt, 'تراکنش پیدا نشد.'); const updated: Transaction = { ...t, deletedAt: now(), updatedAt: now() }; await d.transactions.put(updated);
    await syncInstallmentReminders(t.installmentId); await logActivity({ entityType: 'transaction', entityId: id, action: 'deleted', message: `تراکنش حذف شد: ${describe(t)}`, projectId: t.projectId, customerId: t.customerId }); return updated;
  } });
}

export async function restoreTransaction(id: ID): Promise<void> {
  const d = db(); const before = await d.transactions.get(id); assert(before && before.deletedAt, 'تراکنش در سطل بازیافت پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: TX_TABLES(), workspaceId, command: 'transaction.update', entityType: 'transaction', entityId: id, payload: {}, baseRevisions: { transaction: before.serverRevision ?? 0 }, payloadFromResult: (transaction) => ({ transaction }), mutate: async () => {
    const t = await d.transactions.get(id); assert(t && t.deletedAt, 'تراکنش در سطل بازیافت پیدا نشد.');
    await validate({ ...t, workspaceId }, t); const updated: Transaction = { ...t, deletedAt: null, updatedAt: now() }; await d.transactions.put(updated); await syncInstallmentReminders(t.installmentId); return updated;
  } });
}

/** Keeps installment-plan reminders on the next unpaid installment after a payment changes. */
async function syncInstallmentReminders(...installmentIds: (ID | null | undefined)[]) {
  const d = db();
  const planIds = new Set<string>();
  for (const iid of installmentIds) {
    if (!iid) continue;
    const inst = await d.installments.get(iid);
    if (inst) planIds.add(inst.planId);
  }
  for (const p of planIds) await syncPlanReminder(p);
}

// ------------------------------------------------------------------ accounts

export interface AccountInput {
  name: string;
  type: AccountType;
  openingBalance: number;
  description?: string;
  isActive?: boolean;
  /** Explicit opt-in; omitted/null keeps this account local-only. */
  workspaceId?: string | null;
}

function validateAccount(input: AccountInput) {
  const name = requireText(input.name, 'نام حساب', 100);
  assert(['bank', 'card', 'cash', 'crypto', 'other'].includes(input.type), 'نوع حساب نامعتبر است.');
  assert(Number.isSafeInteger(input.openingBalance), 'موجودی اولیه باید عدد صحیح باشد.');
  return { name, type: input.type, openingBalance: input.openingBalance, description: optText(input.description, 500), isActive: input.isActive ?? true };
}

async function assertUniqueAccountName(name: string, exceptId?: ID) {
  const same = await db().accounts.where('name').equals(name).first();
  assert(!same || same.id === exceptId, 'حسابی با این نام از قبل وجود دارد.');
}

export async function createAccount(input: AccountInput): Promise<Account> {
  const d = db(); const data = validateAccount(input); const id = newId(); const workspaceId = input.workspaceId === undefined ? getActiveWorkspaceId() : (input.workspaceId?.trim() || null);
  return executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.accounts], workspaceId, command: 'account.create', entityType: 'account', entityId: id, payload: {}, baseRevisions: { account: 0 }, payloadFromResult: (account) => ({ account }), mutate: async () => {
    await assertUniqueAccountName(data.name); const count = await d.accounts.count(); const ts = now();
    const acc: Account = { id, ...data, order: count, workspaceId, serverRevision: 0, createdAt: ts, updatedAt: ts };
    await d.accounts.add(acc); return acc;
  } });
}

export async function updateAccount(id: ID, input: AccountInput): Promise<void> {
  const d = db(); const data = validateAccount(input); const before = await d.accounts.get(id); assert(before, 'حساب پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  if (input.workspaceId !== undefined) assert((input.workspaceId ?? null) === workspaceId, 'تغییر Workspace حساب مجاز نیست.');
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.accounts], workspaceId, command: 'account.update', entityType: 'account', entityId: id, payload: {}, baseRevisions: { account: before.serverRevision ?? 0 }, payloadFromResult: (account) => ({ account }), mutate: async () => {
    const current = await d.accounts.get(id); assert(current, 'حساب پیدا نشد.'); await assertUniqueAccountName(data.name, id);
    const updated: Account = { ...current, ...data, updatedAt: now() }; await d.accounts.put(updated); return updated;
  } });
}

export async function setAccountActive(id: ID, isActive: boolean) {
  const d = db(); const before = await d.accounts.get(id); assert(before, 'حساب پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.accounts], workspaceId, command: 'account.update', entityType: 'account', entityId: id, payload: {}, baseRevisions: { account: before.serverRevision ?? 0 }, payloadFromResult: (account) => ({ account }), mutate: async () => { const current = await d.accounts.get(id); assert(current, 'حساب پیدا نشد.'); const updated: Account = { ...current, isActive, updatedAt: now() }; await d.accounts.put(updated); return updated; } });
}

/** Accounts with any transaction history cannot be deleted (it would corrupt balances) — deactivate instead. */
export async function deleteAccount(id: ID): Promise<void> {
  const d = db();
  await d.transaction('rw', [d.accounts, d.transactions, d.app_settings], async () => {
    const account = await d.accounts.get(id);
    assert(account, 'حساب پیدا نشد.');
    assert(!(account.workspaceId ?? null), 'حذف فیزیکی حساب همگام‌شده تا زمان تکمیل tombstone پشتیبانی نمی‌شود؛ حساب را غیرفعال کنید.');
    const used =
      (await d.transactions.where('accountId').equals(id).count()) + (await d.transactions.where('toAccountId').equals(id).count());
    if (used > 0)
      throw new UserError('این حساب دارای تراکنش است و حذف آن گزارش‌ها را خراب می‌کند. به جای حذف، آن را غیرفعال کنید.');
    await d.accounts.delete(id);
    const s = await d.app_settings.get('app');
    if (s?.defaultAccountId === id) await d.app_settings.update('app', { defaultAccountId: null });
  });
}
