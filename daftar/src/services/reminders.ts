import type { ID, Priority, Reminder, ReminderEntityType, ReminderRepeat } from '@/db/types';
import { getActiveWorkspaceId } from '@/sync/workspace-scope';
import { nextRepeatDate, relativeReminderDate } from '@/domain/reminders';
import { paidByInstallment } from '@/domain/obligations';
import { todayISO } from '@/lib/dates';
import { assert, clampInt, db, newId, now, optText, optTime, requireDate, requireText } from './base';
import { executeLocalCommandForEnabledWorkspace } from '@/sync/commands';

export interface ReminderInput {
  title: string;
  notes?: string;
  entityType?: ReminderEntityType;
  entityId?: ID | null;
  date: string;
  time?: string | null;
  offsetDays?: number | null;
  priority?: Priority;
  repeat?: ReminderRepeat;
  workspaceId?: string | null;
}

async function entityWorkspace(entityType: ReminderEntityType | undefined, entityId: ID | null | undefined): Promise<string | null> {
  if (!entityId || !entityType || entityType === 'generic') return null;
  const d = db();
  const row = entityType === 'task' ? await d.tasks.get(entityId)
    : entityType === 'project' ? await d.projects.get(entityId)
    : entityType === 'obligation' ? await d.obligations.get(entityId)
    : entityType === 'installment_plan' ? await d.installment_plans.get(entityId)
    : entityType === 'follow_up' ? await d.follow_ups.get(entityId)
    : entityType === 'customer' ? await d.customers.get(entityId)
    : entityType === 'lead' ? await d.leads.get(entityId)
    : entityType === 'growth' ? await d.growth_activities.get(entityId) : undefined;
  assert(row, 'موجودیت مرتبط با یادآوری پیدا نشد.');
  return row.workspaceId ?? null;
}

async function resolveWorkspace(input: ReminderInput): Promise<string | null> {
  const linkedWorkspace = await entityWorkspace(input.entityType, input.entityId);
  if (input.workspaceId !== undefined) assert((input.workspaceId ?? null) === linkedWorkspace || (!input.entityId && input.workspaceId), 'یادآوری و موجودیت مرتبط باید در یک Workspace باشند.');
  if (input.workspaceId !== undefined) return input.workspaceId?.trim() || null;
  return linkedWorkspace ?? (input.entityId ? null : getActiveWorkspaceId());
}

function validate(input: ReminderInput) {
  return {
    title: requireText(input.title, 'عنوان یادآوری', 200),
    notes: optText(input.notes, 2000),
    entityType: input.entityType ?? 'generic',
    entityId: input.entityId ?? null,
    date: requireDate(input.date, 'تاریخ یادآوری'),
    time: optTime(input.time),
    offsetDays: input.offsetDays == null ? null : clampInt(input.offsetDays, 0, 365, 0),
    priority: input.priority ?? 'medium',
    repeat: input.repeat ?? 'none',
  };
}

export async function createReminder(input: ReminderInput): Promise<Reminder> {
  const d = db(); const id = newId(); const workspaceId = await resolveWorkspace(input);
  return executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.reminders], workspaceId, command: 'reminder.create', entityType: 'reminder', entityId: id, payload: {}, baseRevisions: { reminder: 0 }, payloadFromResult: (reminder) => ({ reminder }), mutate: async () => {
    const ts = now(); const reminder: Reminder = { id, ...validate(input), workspaceId, serverRevision: 0, status: 'active', snoozedUntil: null, notifiedAt: null, completedAt: null, createdAt: ts, updatedAt: ts, deletedAt: null };
    await d.reminders.add(reminder); return reminder;
  } });
}

export async function updateReminder(id: ID, input: ReminderInput) {
  const d = db(); const before = await d.reminders.get(id); assert(before && !before.deletedAt, 'یادآوری پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  if (input.workspaceId !== undefined) assert((input.workspaceId ?? null) === workspaceId, 'تغییر Workspace یادآوری مجاز نیست.');
  const mergedInput: ReminderInput = { ...input, entityType: input.entityType ?? before.entityType, entityId: input.entityId ?? before.entityId, workspaceId };
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.reminders], workspaceId, command: 'reminder.update', entityType: 'reminder', entityId: id, payload: {}, baseRevisions: { reminder: before.serverRevision ?? 0 }, payloadFromResult: (reminder) => ({ reminder }), mutate: async () => { const r = await d.reminders.get(id); assert(r && !r.deletedAt, 'یادآوری پیدا نشد.'); const linkedWorkspace = await resolveWorkspace(mergedInput); assert(linkedWorkspace === workspaceId, 'موجودیت مرتبط با یادآوری در Workspace دیگری قرار دارد.'); const updated: Reminder = { ...r, ...validate(mergedInput), snoozedUntil: null, notifiedAt: null, updatedAt: now() }; await d.reminders.put(updated); return updated; } });
}

/** Completes a reminder. Repeating reminders roll forward to their next date instead. */
export async function completeReminder(id: ID, today = todayISO()) {
  const d = db(); const before = await d.reminders.get(id); assert(before && !before.deletedAt, 'یادآوری پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.reminders], workspaceId, command: 'reminder.update', entityType: 'reminder', entityId: id, payload: {}, baseRevisions: { reminder: before.serverRevision ?? 0 }, payloadFromResult: (reminder) => ({ reminder }), mutate: async () => { const r = await d.reminders.get(id); assert(r && !r.deletedAt, 'یادآوری پیدا نشد.'); const next = nextRepeatDate(r.date, r.repeat, today); const updated: Reminder = next ? { ...r, date: next, snoozedUntil: null, notifiedAt: null, updatedAt: now() } : { ...r, status: 'done', completedAt: now(), updatedAt: now() }; await d.reminders.put(updated); return updated; } });
}

export async function dismissReminder(id: ID) {
  const d = db(); const before = await d.reminders.get(id); assert(before && !before.deletedAt, 'یادآوری پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.reminders], workspaceId, command: 'reminder.update', entityType: 'reminder', entityId: id, payload: {}, baseRevisions: { reminder: before.serverRevision ?? 0 }, payloadFromResult: (reminder) => ({ reminder }), mutate: async () => { const r = await d.reminders.get(id); assert(r && !r.deletedAt, 'یادآوری پیدا نشد.'); const updated: Reminder = { ...r, status: 'dismissed', updatedAt: now() }; await d.reminders.put(updated); return updated; } });
}

export async function reactivateReminder(id: ID) {
  const d = db(); const before = await d.reminders.get(id); assert(before && !before.deletedAt, 'یادآوری پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.reminders], workspaceId, command: 'reminder.update', entityType: 'reminder', entityId: id, payload: {}, baseRevisions: { reminder: before.serverRevision ?? 0 }, payloadFromResult: (reminder) => ({ reminder }), mutate: async () => { const r = await d.reminders.get(id); assert(r && !r.deletedAt, 'یادآوری پیدا نشد.'); const updated: Reminder = { ...r, status: 'active', completedAt: null, notifiedAt: null, updatedAt: now() }; await d.reminders.put(updated); return updated; } });
}

/** Snooze by minutes (e.g. 60 = one hour, 1440 = one day). */
export async function snoozeReminder(id: ID, minutes: number) {
  const until = new Date(Date.now() + minutes * 60000).toISOString();
  const d = db(); const before = await d.reminders.get(id); assert(before && !before.deletedAt, 'یادآوری پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.reminders], workspaceId, command: 'reminder.update', entityType: 'reminder', entityId: id, payload: {}, baseRevisions: { reminder: before.serverRevision ?? 0 }, payloadFromResult: (reminder) => ({ reminder }), mutate: async () => { const r = await d.reminders.get(id); assert(r && !r.deletedAt, 'یادآوری پیدا نشد.'); const updated: Reminder = { ...r, snoozedUntil: until, notifiedAt: null, updatedAt: now() }; await d.reminders.put(updated); return updated; } });
}

export async function markReminderNotified(id: ID) {
  const d = db();
  await d.transaction('rw', d.reminders, async () => {
    const r = await d.reminders.get(id);
    assert(r && !r.deletedAt, 'یادآوری پیدا نشد.');
    await d.reminders.update(id, { notifiedAt: now() });
  });
}

export async function deleteReminder(id: ID) {
  const d = db(); const before = await d.reminders.get(id); assert(before && !before.deletedAt, 'یادآوری پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.reminders], workspaceId, command: 'reminder.update', entityType: 'reminder', entityId: id, payload: {}, baseRevisions: { reminder: before.serverRevision ?? 0 }, payloadFromResult: (reminder) => ({ reminder }), mutate: async () => { const r = await d.reminders.get(id); assert(r && !r.deletedAt, 'یادآوری پیدا نشد.'); const updated: Reminder = { ...r, deletedAt: now(), updatedAt: now() }; await d.reminders.put(updated); return updated; } });
}

/** Keeps relative reminders ("N days before the deadline") aligned when an entity's due date changes. */
export async function syncRelativeReminders(entityType: ReminderEntityType, entityId: ID, dueDate: string | null) {
  const d = db();
  const list = await d.reminders.where('[entityType+entityId]').equals([entityType, entityId]).toArray();
  for (const r of list) {
    if (r.offsetDays == null || r.status !== 'active' || r.deletedAt || !dueDate) continue;
    const workspaceId = r.workspaceId ?? null;
    await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.reminders], workspaceId, command: 'reminder.update', entityType: 'reminder', entityId: r.id, payload: {}, baseRevisions: { reminder: r.serverRevision ?? 0 }, payloadFromResult: (reminder) => ({ reminder }), mutate: async () => { const current = await d.reminders.get(r.id); assert(current && !current.deletedAt, 'یادآوری پیدا نشد.'); const updated: Reminder = { ...current, date: relativeReminderDate(dueDate, current.offsetDays ?? 0), snoozedUntil: null, notifiedAt: null, updatedAt: now() }; await d.reminders.put(updated); return updated; } });
  }
}

/**
 * Sets (or clears) the single relative reminder attached to an entity.
 * Runs in its own transaction and can also be nested inside an aggregate write.
 * offsetDays = null removes the active relative reminder.
 */
export async function setEntityReminder(
  entityType: ReminderEntityType,
  entityId: ID,
  title: string,
  dueDate: string | null,
  offsetDays: number | null,
  priority: Priority = 'medium',
) {
  const d = db(); const existing = (await d.reminders.where('[entityType+entityId]').equals([entityType, entityId]).toArray()).find((r) => r.offsetDays != null && !r.deletedAt && r.status === 'active');
  const workspaceId = await entityWorkspace(entityType, entityId);
  if (existing && (existing.workspaceId ?? null) !== workspaceId) throw new Error('Reminder Workspace scope mismatch.');
  if (!existing && (offsetDays == null || !dueDate)) return;
  const id = existing?.id ?? newId(); const creating = !existing;
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.reminders], workspaceId, command: creating ? 'reminder.create' : 'reminder.update', entityType: 'reminder', entityId: id, payload: {}, baseRevisions: { reminder: existing?.serverRevision ?? 0 }, payloadFromResult: (reminder) => ({ reminder }), mutate: async () => {
    const current = await d.reminders.get(id);
    if (existing) assert(current, 'یادآوری هنگام به‌روزرسانی تغییر کرده است؛ دوباره تلاش کنید.');
    else assert(!current, 'یادآوری هم‌زمان ایجاد شده است؛ دوباره تلاش کنید.');
    if (offsetDays == null || !dueDate) { const updated: Reminder = { ...current!, deletedAt: now(), updatedAt: now() }; await d.reminders.put(updated); return updated; }
    const date = relativeReminderDate(dueDate, offsetDays);
    if (current) { const updated: Reminder = { ...current, title, date, offsetDays, priority, snoozedUntil: null, notifiedAt: null, updatedAt: now() }; await d.reminders.put(updated); return updated; }
    const ts = now(); const reminder: Reminder = { id, title, notes: '', entityType, entityId, date, time: null, offsetDays, priority, repeat: 'none', status: 'active', snoozedUntil: null, notifiedAt: null, completedAt: null, workspaceId, serverRevision: 0, createdAt: ts, updatedAt: ts, deletedAt: null };
    await d.reminders.add(reminder); return reminder;
  } });
}

/**
 * Moves an installment plan's relative reminder to its next unpaid installment.
 * Called after any change to payments or the schedule (new/edited/deleted/restored payment, date change).
 * When nothing is left to pay the reminder simply stops showing (see domain/links.ts).
 */
async function nextUnpaidInstallment(planId: ID) {
  const d = db();
  const insts = (await d.installments.where('planId').equals(planId).toArray()).sort((a, b) => a.seq - b.seq);
  const paid = paidByInstallment(await d.transactions.where('installmentId').anyOf(insts.map((i) => i.id)).toArray());
  return insts.find((i) => (paid.get(i.id) ?? 0) < i.amount) ?? null;
}

/** Sets (or clears) the plan's reminder against its next unpaid installment atomically. */
export async function setPlanReminder(planId: ID, title: string, offsetDays: number | null) {
  const next = await nextUnpaidInstallment(planId);
  await setEntityReminder('installment_plan', planId, title.slice(0, 200), next?.dueDate ?? null, next ? offsetDays : null, 'high');
}

export async function syncPlanReminder(planId: ID) {
  const d = db();
  const next = await nextUnpaidInstallment(planId);
  if (!next) return;
  const list = await d.reminders.where('[entityType+entityId]').equals(['installment_plan', planId]).toArray();
  for (const r of list) {
    if (r.offsetDays == null || r.deletedAt || r.status === 'dismissed') continue;
    const date = relativeReminderDate(next.dueDate, r.offsetDays);
    if (r.date === date) continue; // same installment — keep its state (e.g. already acknowledged)
    const workspaceId = r.workspaceId ?? null;
    await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.reminders], workspaceId, command: 'reminder.update', entityType: 'reminder', entityId: r.id, payload: {}, baseRevisions: { reminder: r.serverRevision ?? 0 }, payloadFromResult: (reminder) => ({ reminder }), mutate: async () => { const current = await d.reminders.get(r.id); assert(current, 'یادآوری پیدا نشد.'); const updated: Reminder = { ...current, date, status: 'active', completedAt: null, snoozedUntil: null, notifiedAt: null, updatedAt: now() }; await d.reminders.put(updated); return updated; } });
  }
}

export async function getEntityReminderOffset(entityType: ReminderEntityType, entityId: ID): Promise<number | null> {
  const list = await db().reminders.where('[entityType+entityId]').equals([entityType, entityId]).toArray();
  return list.find((r) => r.offsetDays != null && !r.deletedAt && r.status === 'active')?.offsetDays ?? null;
}
