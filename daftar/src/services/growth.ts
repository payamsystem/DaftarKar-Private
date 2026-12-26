import type { GrowthActivity, GrowthGoal, GrowthOccurrence, ID, Priority } from '@/db/types';
import { getActiveWorkspaceId } from '@/sync/workspace-scope';
import { resolveOccurrence } from '@/domain/growth';
import { UserError } from '@/lib/errors';
import { GOAL_STATUS } from '@/domain/labels';
import { todayISO } from '@/lib/dates';
import type { Frequency } from '@/lib/recurrence';
import { assert, clampInt, db, newId, now, optDate, optText, requireDate, requireText } from './base';
import { executeLocalCommandForEnabledWorkspace } from '@/sync/commands';

export interface GrowthActivityInput {
  title: string;
  description?: string;
  categoryId?: ID | null;
  frequency: Frequency;
  intervalDays?: number | null;
  nextDueDate: string;
  priority?: Priority;
  isActive?: boolean;
  notes?: string;
  workspaceId?: string | null;
}

const FREQS: Frequency[] = ['daily', 'every_2_days', 'every_3_days', 'weekly', 'biweekly', 'monthly', 'custom'];

async function validate(input: GrowthActivityInput) {
  assert(FREQS.includes(input.frequency), 'دوره تکرار نامعتبر است.');
  if (input.categoryId) {
    const c = await db().categories.get(input.categoryId);
    assert(c && c.kind === 'growth', 'دسته فعالیت نامعتبر است.');
    const workspaceId = input.workspaceId ?? null;
    assert((c.workspaceId ?? null) === workspaceId, 'دسته فعالیت باید متعلق به همان Workspace باشد.');
  }
  return {
    title: requireText(input.title, 'عنوان فعالیت', 200),
    description: optText(input.description, 2000),
    categoryId: input.categoryId || null,
    frequency: input.frequency,
    intervalDays: input.frequency === 'custom' ? clampInt(input.intervalDays, 1, 365, 7) : null,
    nextDueDate: requireDate(input.nextDueDate, 'تاریخ انجام بعدی'),
    priority: input.priority ?? 'medium',
    isActive: input.isActive ?? true,
    notes: optText(input.notes),
  };
}

export async function createGrowthActivity(input: GrowthActivityInput): Promise<GrowthActivity> {
  const d = db(); const id = newId(); const workspaceId = input.workspaceId === undefined ? getActiveWorkspaceId() : (input.workspaceId?.trim() || null);
  return executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.categories, d.growth_activities], workspaceId, command: 'growth_activity.create', entityType: 'growth_activity', entityId: id, payload: {}, baseRevisions: { growth_activity: 0 }, payloadFromResult: (activity) => ({ growth_activity: activity }), mutate: async () => {
    const data = await validate({ ...input, workspaceId }); const ts = now();
    const a: GrowthActivity = { id, ...data, workspaceId, serverRevision: 0, createdAt: ts, updatedAt: ts, deletedAt: null }; await d.growth_activities.add(a); return a;
  } });
}

export async function updateGrowthActivity(id: ID, input: GrowthActivityInput) {
  const d = db(); const before = await d.growth_activities.get(id); assert(before && !before.deletedAt, 'فعالیت پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  if (input.workspaceId !== undefined) assert((input.workspaceId ?? null) === workspaceId, 'تغییر Workspace فعالیت مجاز نیست.');
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.categories, d.growth_activities], workspaceId, command: 'growth_activity.update', entityType: 'growth_activity', entityId: id, payload: {}, baseRevisions: { growth_activity: before.serverRevision ?? 0 }, payloadFromResult: (activity) => ({ growth_activity: activity }), mutate: async () => { const current = await d.growth_activities.get(id); assert(current && !current.deletedAt, 'فعالیت پیدا نشد.'); const data = await validate({ ...input, workspaceId }); const updated: GrowthActivity = { ...current, ...data, updatedAt: now() }; await d.growth_activities.put(updated); return updated; } });
}

export async function setGrowthActivityActive(id: ID, isActive: boolean) {
  const d = db(); const before = await d.growth_activities.get(id); assert(before && !before.deletedAt, 'فعالیت پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.growth_activities], workspaceId, command: 'growth_activity.update', entityType: 'growth_activity', entityId: id, payload: {}, baseRevisions: { growth_activity: before.serverRevision ?? 0 }, payloadFromResult: (activity) => ({ growth_activity: activity }), mutate: async () => { const a = await d.growth_activities.get(id); assert(a && !a.deletedAt, 'فعالیت پیدا نشد.'); const today = todayISO(); const patch: Partial<GrowthActivity> = { isActive, updatedAt: now() }; if (isActive && a.nextDueDate < today) patch.nextDueDate = today; const updated: GrowthActivity = { ...a, ...patch }; await d.growth_activities.put(updated); return updated; } });
}

/**
 * One-click completion: records the occurrence in history and schedules the next one.
 * Returns the next due date.
 */
export async function resolveGrowthActivity(id: ID, outcome: 'done' | 'skipped' = 'done', note = '', today = todayISO()): Promise<string> {
  const d = db(); const before = await d.growth_activities.get(id); assert(before && !before.deletedAt, 'فعالیت پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  let nextDate = before.nextDueDate;
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.growth_activities, d.growth_occurrences], workspaceId, command: 'growth_activity.update', entityType: 'growth_activity', entityId: id, payload: {}, baseRevisions: { growth_activity: before.serverRevision ?? 0 }, payloadFromResult: (activity) => ({ growth_activity: activity }), mutate: async () => {
    const a = await d.growth_activities.get(id); assert(a && !a.deletedAt, 'فعالیت پیدا نشد.'); const { nextDueDate, records } = resolveOccurrence(a, today, outcome); const ts = now(); nextDate = nextDueDate;
    const updated: GrowthActivity = { ...a, nextDueDate, updatedAt: ts }; await d.growth_activities.put(updated);
    const rows: GrowthOccurrence[] = records.map((r) => ({ id: newId(), activityId: id, dueDate: r.dueDate, status: r.status, completedAt: r.status === 'done' ? ts : null, resolvedOn: today, note: r.status === outcome ? optText(note, 1000) : '', workspaceId, serverRevision: 0, createdAt: ts, updatedAt: ts }));
    for (const row of rows) await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.growth_occurrences], workspaceId, command: 'growth_occurrence.create', entityType: 'growth_occurrence', entityId: row.id, payload: {}, baseRevisions: { growth_occurrence: 0 }, payloadFromResult: (occurrence) => ({ growth_occurrence: occurrence }), mutate: async () => { await d.growth_occurrences.add(row); return row; } });
    return updated;
  } });
  return nextDate;
}

export async function undoOccurrence(occurrenceId: ID) {
  const d = db();
  await d.transaction('rw', [d.growth_activities, d.growth_occurrences], async () => {
    const o = await d.growth_occurrences.get(occurrenceId);
    assert(o, 'رکورد پیدا نشد.');
    const a = await d.growth_activities.get(o.activityId);
    assert(a, 'فعالیت پیدا نشد.');
    // Undo is a history correction, not a restore: a recycled activity stays recycled
    // and therefore remains excluded from dashboards and system notifications.
    if (o.workspaceId) throw new UserError('بازگردانی حذف سابقه همگام‌شده تا زمان پشتیبانی tombstone غیرفعال است.');
    await d.growth_occurrences.delete(occurrenceId);
    // roll the schedule back if this was the most recent resolution
    if (a && o.status !== 'missed') {
      const siblings = (await d.growth_occurrences.where('activityId').equals(a.id).toArray()).filter((x) => x.resolvedOn === o.resolvedOn && x.status === 'missed');
      for (const s of siblings) await d.growth_occurrences.delete(s.id);
      if (a.nextDueDate > o.dueDate) await d.growth_activities.update(a.id, { nextDueDate: o.dueDate, updatedAt: now() });
    }
  });
}

// ------------------------------------------------------------------ goals

export interface GrowthGoalInput {
  title: string;
  description?: string;
  targetValue: number;
  currentValue?: number;
  unit?: string;
  dueDate?: string | null;
  status?: GrowthGoal['status'];
  workspaceId?: string | null;
}

function validateGoal(input: GrowthGoalInput) {
  const status = input.status ?? 'active';
  assert(Object.prototype.hasOwnProperty.call(GOAL_STATUS, status), 'وضعیت هدف نامعتبر است.');
  assert(Number.isFinite(input.targetValue) && input.targetValue > 0, 'مقدار هدف باید بزرگ‌تر از صفر باشد.');
  const current = input.currentValue ?? 0;
  assert(Number.isFinite(current) && current >= 0, 'مقدار فعلی نامعتبر است.');
  return {
    title: requireText(input.title, 'عنوان هدف', 200),
    description: optText(input.description, 2000),
    targetValue: input.targetValue,
    currentValue: current,
    unit: optText(input.unit, 50),
    dueDate: optDate(input.dueDate, 'موعد هدف'),
    status,
  };
}

export async function createGrowthGoal(input: GrowthGoalInput): Promise<GrowthGoal> {
  const d = db(); const id = newId(); const workspaceId = input.workspaceId === undefined ? getActiveWorkspaceId() : (input.workspaceId?.trim() || null);
  return executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.growth_goals], workspaceId, command: 'growth_goal.create', entityType: 'growth_goal', entityId: id, payload: {}, baseRevisions: { growth_goal: 0 }, payloadFromResult: (goal) => ({ growth_goal: goal }), mutate: async () => { const ts = now(); const g: GrowthGoal = { id, ...validateGoal(input), workspaceId, serverRevision: 0, createdAt: ts, updatedAt: ts, deletedAt: null }; await d.growth_goals.add(g); return g; } });
}

export async function updateGrowthGoal(id: ID, input: GrowthGoalInput) {
  const d = db(); const before = await d.growth_goals.get(id); assert(before && !before.deletedAt, 'هدف پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  if (input.workspaceId !== undefined) assert((input.workspaceId ?? null) === workspaceId, 'تغییر Workspace هدف مجاز نیست.');
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.growth_goals], workspaceId, command: 'growth_goal.update', entityType: 'growth_goal', entityId: id, payload: {}, baseRevisions: { growth_goal: before.serverRevision ?? 0 }, payloadFromResult: (goal) => ({ growth_goal: goal }), mutate: async () => { const current = await d.growth_goals.get(id); assert(current && !current.deletedAt, 'هدف پیدا نشد.'); const updated: GrowthGoal = { ...current, ...validateGoal(input), updatedAt: now() }; await d.growth_goals.put(updated); return updated; } });
}

export async function incrementGoal(id: ID, delta: number) {
  const d = db(); const before = await d.growth_goals.get(id); assert(before && !before.deletedAt, 'هدف پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.growth_goals], workspaceId, command: 'growth_goal.update', entityType: 'growth_goal', entityId: id, payload: {}, baseRevisions: { growth_goal: before.serverRevision ?? 0 }, payloadFromResult: (goal) => ({ growth_goal: goal }), mutate: async () => { const g = await d.growth_goals.get(id); assert(g && !g.deletedAt, 'هدف پیدا نشد.'); const currentValue = Math.max(0, g.currentValue + delta); const updated: GrowthGoal = { ...g, currentValue, status: currentValue >= g.targetValue && g.status === 'active' ? 'achieved' : g.status, updatedAt: now() }; await d.growth_goals.put(updated); return updated; } });
}
