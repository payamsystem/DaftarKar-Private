import type { Direction, ID, InstallmentPlan, InstallmentRecurrence, Obligation } from '@/db/types';
import { getActiveWorkspaceId } from '@/sync/workspace-scope';
import { buildInstallments, paidByInstallment, paidByObligation } from '@/domain/obligations';
import { UserError } from '@/lib/errors';
import { formatMoney } from '@/lib/money';
import {
  assert,
  clampInt,
  db,
  logActivity,
  newId,
  now,
  optDate,
  optText,
  requireAmount,
  requireDate,
  requireRef,
  requireText,
} from './base';
import { createTransaction } from './finance';
import { setEntityReminder, setPlanReminder, syncPlanReminder, syncRelativeReminders } from './reminders';
import { executeLocalCommandForEnabledWorkspace } from '@/sync/commands';

export { syncPlanReminder };

async function assertWorkspaceReference(table: { get: (id: ID) => Promise<{ workspaceId?: string | null } | undefined> }, id: ID | null | undefined, workspaceId: string | null, label: string) {
  if (!id) return;
  const row = await table.get(id);
  assert(row && (row.workspaceId ?? null) === workspaceId, `${label} باید متعلق به همان Workspace باشد.`);
}

export interface ObligationInput {
  direction: Direction;
  title?: string;
  counterpartyName: string;
  customerId?: ID | null;
  projectId?: ID | null;
  amount: number;
  dueDate?: string | null;
  notes?: string;
  /** When supplied, atomically creates/updates or clears the form's relative reminder. */
  reminderOffsetDays?: number | null;
  workspaceId?: string | null;
}

async function validateObligation(input: ObligationInput) {
  const d = db();
  assert(input.direction === 'receivable' || input.direction === 'payable', 'نوع نامعتبر است.');
  const customerId = await requireRef(d.customers, input.customerId, 'مشتری');
  const projectId = await requireRef(d.projects, input.projectId, 'پروژه');
  await assertWorkspaceReference(d.customers, customerId, input.workspaceId ?? null, 'مشتری مطالبه/بدهی');
  await assertWorkspaceReference(d.projects, projectId, input.workspaceId ?? null, 'پروژه مطالبه/بدهی');
  let counterpartyName = (input.counterpartyName ?? '').trim();
  if (!counterpartyName && customerId) counterpartyName = (await d.customers.get(customerId))!.fullName;
  counterpartyName = requireText(counterpartyName, 'طرف حساب', 200);
  return {
    direction: input.direction,
    title: optText(input.title, 200),
    counterpartyName,
    customerId,
    projectId,
    amount: requireAmount(input.amount),
    dueDate: optDate(input.dueDate, 'تاریخ سررسید'),
    notes: optText(input.notes),
  };
}

export async function createObligation(input: ObligationInput): Promise<Obligation> {
  const d = db(); const id = newId(); const workspaceId = input.workspaceId === undefined ? getActiveWorkspaceId() : (input.workspaceId?.trim() || null);
  return executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.obligations, d.customers, d.projects, d.activity_log, d.reminders], workspaceId, command: 'obligation.create', entityType: 'obligation', entityId: id, payload: {}, baseRevisions: { obligation: 0 }, payloadFromResult: (obligation) => ({ obligation }), mutate: async () => {
    const data = await validateObligation({ ...input, workspaceId }); const ts = now();
    const ob: Obligation = { id, ...data, workspaceId, serverRevision: 0, cancelledAt: null, createdAt: ts, updatedAt: ts, deletedAt: null }; await d.obligations.add(ob);
    if (input.reminderOffsetDays !== undefined) await setEntityReminder('obligation', ob.id, `${ob.direction === 'receivable' ? 'دریافت از' : 'پرداخت به'} ${ob.counterpartyName}`.slice(0, 200), ob.dueDate, input.reminderOffsetDays, 'high');
    await logActivity({ entityType: 'obligation', entityId: ob.id, action: 'created', message: `${ob.direction === 'receivable' ? 'مطالبه' : 'بدهی'} ${formatMoney(ob.amount)} ثبت شد`, customerId: ob.customerId, projectId: ob.projectId }); return ob;
  } });
}

export async function updateObligation(id: ID, input: ObligationInput): Promise<void> {
  const d = db(); const before = await d.obligations.get(id); assert(before && !before.deletedAt, 'مورد پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  if (input.workspaceId !== undefined) assert((input.workspaceId ?? null) === workspaceId, 'تغییر Workspace مطالبه/بدهی مجاز نیست.');
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.obligations, d.customers, d.projects, d.transactions, d.reminders], workspaceId, command: 'obligation.update', entityType: 'obligation', entityId: id, payload: {}, baseRevisions: { obligation: before.serverRevision ?? 0 }, payloadFromResult: (obligation) => ({ obligation }), mutate: async () => {
    const existing = await d.obligations.get(id); assert(existing && !existing.deletedAt, 'مورد پیدا نشد.'); const data = await validateObligation({ ...input, workspaceId });
    assert(data.direction === existing.direction, 'نوع مطالبه/بدهی قابل تغییر نیست.'); const paid = paidByObligation(await d.transactions.where('obligationId').equals(id).toArray()).get(id) ?? 0;
    assert(data.amount >= paid, `مبلغ کل نمی‌تواند کمتر از مبلغ پرداخت‌شده (${formatMoney(paid)}) باشد.`);
    const updated: Obligation = { ...existing, ...data, updatedAt: now() }; await d.obligations.put(updated); await syncRelativeReminders('obligation', id, data.dueDate);
    if (input.reminderOffsetDays !== undefined) await setEntityReminder('obligation', id, `${data.direction === 'receivable' ? 'دریافت از' : 'پرداخت به'} ${data.counterpartyName}`.slice(0, 200), data.dueDate, input.reminderOffsetDays, 'high'); return updated;
  } });
}

export async function setObligationCancelled(id: ID, cancelled: boolean) {
  const d = db(); const before = await d.obligations.get(id); assert(before, 'مورد پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.obligations], workspaceId, command: 'obligation.update', entityType: 'obligation', entityId: id, payload: {}, baseRevisions: { obligation: before.serverRevision ?? 0 }, payloadFromResult: (obligation) => ({ obligation }), mutate: async () => { const current = await d.obligations.get(id); assert(current, 'مورد پیدا نشد.'); const updated: Obligation = { ...current, cancelledAt: cancelled ? now() : null, updatedAt: now() }; await d.obligations.put(updated); return updated; } });
}

export async function recordObligationPayment(
  obligationId: ID,
  p: { amount: number; date: string; accountId: ID; categoryId?: ID | null; description?: string; referenceNumber?: string },
) {
  const d = db();
  const ob = await d.obligations.get(obligationId);
  if (!ob || ob.deletedAt) throw new UserError('مورد پیدا نشد.');
  return createTransaction({
      type: ob.direction === 'receivable' ? 'income' : 'expense',
      amount: p.amount,
      date: p.date,
      accountId: p.accountId,
      categoryId: p.categoryId ?? null,
      description: p.description || `${ob.direction === 'receivable' ? 'دریافت از' : 'پرداخت به'} ${ob.counterpartyName}${ob.title ? ` — ${ob.title}` : ''}`,
      counterparty: ob.counterpartyName,
      customerId: ob.customerId,
      projectId: ob.projectId,
      obligationId: ob.id,
      referenceNumber: p.referenceNumber,
      workspaceId: ob.workspaceId ?? null,
    });
}

// ------------------------------------------------------------------ installments

export interface InstallmentPlanInput {
  direction: Direction;
  title: string;
  counterpartyName: string;
  customerId?: ID | null;
  projectId?: ID | null;
  totalAmount: number;
  count: number;
  firstDueDate: string;
  recurrence: InstallmentRecurrence;
  intervalDays?: number | null;
  notes?: string;
  /** When supplied, atomically creates/updates or clears the plan's relative reminder. */
  reminderOffsetDays?: number | null;
  workspaceId?: string | null;
}

async function validatePlan(input: InstallmentPlanInput) {
  const d = db();
  const customerId = await requireRef(d.customers, input.customerId, 'مشتری');
  const projectId = await requireRef(d.projects, input.projectId, 'پروژه');
  await assertWorkspaceReference(d.customers, customerId, input.workspaceId ?? null, 'مشتری طرح اقساط');
  await assertWorkspaceReference(d.projects, projectId, input.workspaceId ?? null, 'پروژه طرح اقساط');
  let counterpartyName = (input.counterpartyName ?? '').trim();
  if (!counterpartyName && customerId) counterpartyName = (await d.customers.get(customerId))!.fullName;
  const count = input.count;
  assert(Number.isInteger(count) && count >= 1 && count <= 360, 'تعداد اقساط باید بین ۱ تا ۳۶۰ باشد.');
  const totalAmount = requireAmount(input.totalAmount, 'مبلغ کل');
  assert(totalAmount >= count, 'مبلغ کل باید حداقل برابر تعداد اقساط باشد.');
  assert(['monthly', 'weekly', 'biweekly', 'custom'].includes(input.recurrence), 'دوره تکرار نامعتبر است.');
  return {
    direction: input.direction,
    title: requireText(input.title, 'عنوان', 200),
    counterpartyName: requireText(counterpartyName, 'طرف حساب', 200),
    customerId,
    projectId,
    totalAmount,
    count,
    firstDueDate: requireDate(input.firstDueDate, 'تاریخ اولین قسط'),
    recurrence: input.recurrence,
    intervalDays: input.recurrence === 'custom' ? clampInt(input.intervalDays, 1, 365, 30) : null,
    notes: optText(input.notes),
  };
}

export async function createInstallmentPlan(input: InstallmentPlanInput): Promise<InstallmentPlan> {
  const d = db(); const id = newId(); const workspaceId = input.workspaceId === undefined ? getActiveWorkspaceId() : (input.workspaceId?.trim() || null);
  return executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.installment_plans, d.installments, d.customers, d.projects, d.activity_log, d.transactions, d.reminders], workspaceId, command: 'installment_plan.create', entityType: 'installment_plan', entityId: id, payload: {}, baseRevisions: { installment_plan: 0 }, payloadFromResult: (plan) => ({ installment_plan: plan }), mutate: async () => {
    const data = await validatePlan({ ...input, workspaceId }); const ts = now();
    const plan: InstallmentPlan = { id, ...data, workspaceId, serverRevision: 0, cancelledAt: null, createdAt: ts, updatedAt: ts, deletedAt: null }; await d.installment_plans.add(plan);
    const installments = buildInstallments(plan, newId, ts).map((row) => ({ ...row, workspaceId, serverRevision: 0 }));
    for (const installment of installments) await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.installments], workspaceId, command: 'installment.create', entityType: 'installment', entityId: installment.id, payload: {}, baseRevisions: { installment: 0 }, payloadFromResult: (row) => ({ installment: row }), mutate: async () => { await d.installments.add(installment); return installment; } });
    if (input.reminderOffsetDays !== undefined) await setPlanReminder(plan.id, `قسط: ${plan.title}`, input.reminderOffsetDays);
    await logActivity({ entityType: 'installment_plan', entityId: plan.id, action: 'created', message: `طرح اقساط «${plan.title}» (${plan.count} قسط، ${formatMoney(plan.totalAmount)}) ثبت شد`, customerId: plan.customerId, projectId: plan.projectId }); return plan;
  } });
}

/**
 * Updates a plan. If payments were already recorded, amount/count/schedule can no longer change
 * (it would silently rewrite paid history); only descriptive fields are updated.
 */
export async function updateInstallmentPlan(id: ID, input: InstallmentPlanInput): Promise<void> {
  const d = db(); const before = await d.installment_plans.get(id); assert(before && !before.deletedAt, 'طرح اقساط پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  if (input.workspaceId !== undefined) assert((input.workspaceId ?? null) === workspaceId, 'تغییر Workspace طرح اقساط مجاز نیست.');
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.installment_plans, d.installments, d.transactions, d.customers, d.projects, d.reminders], workspaceId, command: 'installment_plan.update', entityType: 'installment_plan', entityId: id, payload: {}, baseRevisions: { installment_plan: before.serverRevision ?? 0 }, payloadFromResult: (plan) => ({ installment_plan: plan }), mutate: async () => {
    const existing = await d.installment_plans.get(id); assert(existing && !existing.deletedAt, 'طرح اقساط پیدا نشد.'); const data = await validatePlan({ ...input, workspaceId });
    assert(data.direction === existing.direction, 'نوع طرح اقساط قابل تغییر نیست.'); const insts = await d.installments.where('planId').equals(id).toArray();
    const paidMap = paidByInstallment(await d.transactions.where('installmentId').anyOf(insts.map((i) => i.id)).toArray()); const hasPayments = insts.some((i) => (paidMap.get(i.id) ?? 0) > 0);
    const structural = data.totalAmount !== existing.totalAmount || data.count !== existing.count || data.firstDueDate !== existing.firstDueDate || data.recurrence !== existing.recurrence || data.intervalDays !== existing.intervalDays;
    if (structural && hasPayments) throw new UserError('برای این طرح پرداخت ثبت شده است؛ مبلغ، تعداد و زمان‌بندی اقساط قابل تغییر نیست. می‌توانید تاریخ هر قسط را جداگانه ویرایش کنید.');
    if (structural && workspaceId) throw new UserError('تغییر ساختاری طرح همگام‌شده تا زمان پشتیبانی tombstone اقساط غیرفعال است؛ تاریخ هر قسط را جداگانه ویرایش کنید.');
    const updated: InstallmentPlan = { ...existing, ...data, updatedAt: now() }; await d.installment_plans.put(updated);
    if (structural) { await d.installments.where('planId').equals(id).delete(); await d.installments.bulkAdd(buildInstallments({ id, ...data }, newId, now())); }
    await syncPlanReminder(id); if (input.reminderOffsetDays !== undefined) await setPlanReminder(id, `قسط: ${data.title}`, input.reminderOffsetDays); return updated;
  } });
}

export async function updateInstallmentDueDate(installmentId: ID, dueDate: string) {
  const date = requireDate(dueDate, 'تاریخ سررسید'); const d = db(); const before = await d.installments.get(installmentId); assert(before, 'قسط پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.installments, d.installment_plans, d.transactions, d.reminders], workspaceId, command: 'installment.update', entityType: 'installment', entityId: installmentId, payload: {}, baseRevisions: { installment: before.serverRevision ?? 0 }, payloadFromResult: (installment) => ({ installment }), mutate: async () => { const inst = await d.installments.get(installmentId); assert(inst, 'قسط پیدا نشد.'); const updated = { ...inst, dueDate: date, updatedAt: now() }; await d.installments.put(updated); await syncPlanReminder(inst.planId); return updated; } });
}

export async function setPlanCancelled(id: ID, cancelled: boolean) {
  const d = db(); const before = await d.installment_plans.get(id); assert(before, 'طرح اقساط پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.installment_plans], workspaceId, command: 'installment_plan.update', entityType: 'installment_plan', entityId: id, payload: {}, baseRevisions: { installment_plan: before.serverRevision ?? 0 }, payloadFromResult: (plan) => ({ installment_plan: plan }), mutate: async () => { const current = await d.installment_plans.get(id); assert(current, 'طرح اقساط پیدا نشد.'); const updated: InstallmentPlan = { ...current, cancelledAt: cancelled ? now() : null, updatedAt: now() }; await d.installment_plans.put(updated); return updated; } });
}

export async function payInstallment(
  installmentId: ID,
  p: { amount: number; date: string; accountId: ID; categoryId?: ID | null; referenceNumber?: string },
) {
  const d = db();
  const inst = await d.installments.get(installmentId);
  if (!inst) throw new UserError('قسط پیدا نشد.');
  const plan = await d.installment_plans.get(inst.planId);
  if (!plan || plan.deletedAt) throw new UserError('طرح اقساط پیدا نشد.');
  const tx = await createTransaction({
      type: plan.direction === 'receivable' ? 'income' : 'expense',
      amount: p.amount,
      date: p.date,
      accountId: p.accountId,
      categoryId: p.categoryId ?? null,
      description: `قسط ${inst.seq} از ${plan.count} — ${plan.title}`,
      counterparty: plan.counterpartyName,
      customerId: plan.customerId,
      projectId: plan.projectId,
      installmentId: inst.id,
      referenceNumber: p.referenceNumber,
      workspaceId: plan.workspaceId ?? null,
    });
  return tx;
}
