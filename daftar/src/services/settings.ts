import type { AppSettings, Category, CategoryKind, ID } from '@/db/types';
import { getActiveWorkspaceId } from '@/sync/workspace-scope';
import { PALETTE } from '@/db/defaults';
import { UserError } from '@/lib/errors';
import { assert, db, newId, now, requireText } from './base';
import { executeLocalCommandForEnabledWorkspace } from '@/sync/commands';

export async function updateSettings(patch: Partial<Omit<AppSettings, 'id'>>) {
  const d = db();
  await d.transaction('rw', d.app_settings, async () => {
    const cur = await d.app_settings.get('app');
    assert(cur, 'تنظیمات پیدا نشد.');
    await d.app_settings.put({ ...cur, ...patch, reminders: { ...cur.reminders, ...(patch.reminders ?? {}) }, id: 'app', updatedAt: now() });
  });
}

export async function createCategory(kind: CategoryKind, name: string, color?: string | null, requestedWorkspaceId?: string | null): Promise<Category> {
  const d = db(); const n = requireText(name, 'نام دسته', 80); const existing = await d.categories.where('[kind+name]').equals([kind, n]).first();
  const workspaceId = existing ? (existing.workspaceId ?? null) : (requestedWorkspaceId === undefined ? getActiveWorkspaceId() : (requestedWorkspaceId?.trim() || null));
  if (existing && requestedWorkspaceId !== undefined) assert((requestedWorkspaceId ?? null) === workspaceId, 'تغییر Workspace دسته مجاز نیست.');
  const id = existing?.id ?? newId();
  return executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.categories], workspaceId, command: existing ? 'category.update' : 'category.create', entityType: 'category', entityId: id, payload: {}, baseRevisions: { category: existing?.serverRevision ?? 0 }, payloadFromResult: (category) => ({ category }), mutate: async () => {
    const current = await d.categories.where('[kind+name]').equals([kind, n]).first();
    if (current) { if (current.archived) { const updated: Category = { ...current, archived: false, updatedAt: now() }; await d.categories.put(updated); return updated; } throw new UserError('دسته‌ای با این نام وجود دارد.'); }
    const count = await d.categories.where('kind').equals(kind).count(); const ts = now();
    const category: Category = { id, kind, name: n, color: color ?? PALETTE[count % PALETTE.length], order: count, archived: false, workspaceId, serverRevision: 0, createdAt: ts, updatedAt: ts };
    await d.categories.add(category); return category;
  } });
}

export async function updateCategory(id: ID, patch: { name?: string; color?: string | null; archived?: boolean; workspaceId?: string | null }) {
  const d = db(); const before = await d.categories.get(id); assert(before, 'دسته پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  if (patch.workspaceId !== undefined) assert((patch.workspaceId ?? null) === workspaceId, 'تغییر Workspace دسته مجاز نیست.');
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.categories], workspaceId, command: 'category.update', entityType: 'category', entityId: id, payload: {}, baseRevisions: { category: before.serverRevision ?? 0 }, payloadFromResult: (category) => ({ category }), mutate: async () => {
    const c = await d.categories.get(id); assert(c, 'دسته پیدا نشد.'); const name = patch.name != null ? requireText(patch.name, 'نام دسته', 80) : c.name;
    if (name !== c.name) { const dup = await d.categories.where('[kind+name]').equals([c.kind, name]).first(); assert(!dup, 'دسته‌ای با این نام وجود دارد.'); }
    const updated: Category = { ...c, name, color: patch.color !== undefined ? patch.color : c.color, archived: patch.archived ?? c.archived, updatedAt: now() }; await d.categories.put(updated); return updated;
  } });
}

/** Number of records that reference a category (used to protect against destructive deletes). */
export async function categoryUsage(id: ID): Promise<number> {
  const d = db();
  const counts = await Promise.all([
    d.transactions.where('categoryId').equals(id).count(),
    d.projects.where('serviceTypeId').equals(id).count(),
    d.customers.where('typeId').equals(id).count(),
    d.growth_activities.where('categoryId').equals(id).count(),
    d.ai_tools.where('categoryId').equals(id).count(),
    d.ideas.where('categoryId').equals(id).count(),
    d.notes.where('categoryId').equals(id).count(),
    d.tasks.where('categoryId').equals(id).count(),
  ]);
  return counts.reduce((a, b) => a + b, 0);
}

/** Deletes an unused category; used categories are archived instead so historical records keep their label. */
export async function deleteCategory(id: ID): Promise<'deleted' | 'archived'> {
  const d = db();
  const category = await d.categories.get(id);
  assert(category, 'دسته پیدا نشد.');
  const workspaceId = category.workspaceId ?? null;
  if (workspaceId) {
    await executeLocalCommandForEnabledWorkspace({
      database: d,
      tables: [d.categories, d.app_settings, d.transactions, d.projects, d.customers, d.growth_activities, d.ai_tools, d.ideas, d.notes, d.tasks],
      workspaceId, command: 'category.update', entityType: 'category', entityId: id,
      payload: {}, baseRevisions: { category: category.serverRevision ?? 0 },
      payloadFromResult: (row) => ({ category: row }),
      mutate: async () => {
        const current = await d.categories.get(id); assert(current, 'دسته پیدا نشد.');
        const used = await categoryUsage(id);
        if (!used) throw new UserError('حذف فیزیکی دسته همگام‌شده تا زمان پشتیبانی tombstone غیرفعال است.');
        const updated: Category = { ...current, archived: true, updatedAt: now() };
        await d.categories.put(updated); return updated;
      },
    });
    return 'archived';
  }
  return d.transaction('rw', [
    d.categories, d.app_settings, d.transactions, d.projects, d.customers,
    d.growth_activities, d.ai_tools, d.ideas, d.notes, d.tasks,
  ], async () => {
    const current = await d.categories.get(id); assert(current, 'دسته پیدا نشد.');
    const used = await categoryUsage(id);
    if (used > 0) { await d.categories.update(id, { archived: true, updatedAt: now() }); return 'archived'; }
    await d.categories.delete(id);
    const settings = await d.app_settings.get('app');
    if (settings) {
      const patch: Partial<AppSettings> = {};
      if (settings.defaultIncomeCategoryId === id) patch.defaultIncomeCategoryId = null;
      if (settings.defaultExpenseCategoryId === id) patch.defaultExpenseCategoryId = null;
      if (settings.advertisingCategoryId === id) patch.advertisingCategoryId = null;
      if (Object.keys(patch).length) await d.app_settings.update('app', patch);
    }
    return 'deleted';
  });
}
export async function reorderCategories(ids: ID[]) {
  const d = db();
  for (let i = 0; i < ids.length; i++) {
    const before = await d.categories.get(ids[i]); assert(before, 'دسته پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
    await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.categories], workspaceId, command: 'category.update', entityType: 'category', entityId: before.id, payload: {}, baseRevisions: { category: before.serverRevision ?? 0 }, payloadFromResult: (category) => ({ category }), mutate: async () => { const current = await d.categories.get(before.id); assert(current, 'دسته پیدا نشد.'); const updated: Category = { ...current, order: i, updatedAt: now() }; await d.categories.put(updated); return updated; } });
  }
}
