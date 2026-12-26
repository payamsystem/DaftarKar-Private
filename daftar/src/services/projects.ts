import type { Attachment, ID, Priority, Project, ProjectStatus, Task, TaskStatus } from '@/db/types';
import { getActiveWorkspaceId } from '@/sync/workspace-scope';
import { PRIORITY, PROJECT_STATUS, TASK_STATUS } from '@/domain/labels';
import { addDays, formatJalali, todayISO } from '@/lib/dates';
import { normalizeUrl } from '@/lib/text';
import { assert, clampInt, db, logActivity, newId, now, optAmount, optDate, optText, optTime, requireRef, requireText } from './base';
import { setEntityReminder, syncRelativeReminders } from './reminders';
import { executeLocalCommandForEnabledWorkspace } from '@/sync/commands';

export interface ProjectInput {
  name: string;
  customerId?: ID | null;
  serviceTypeId?: ID | null;
  description?: string;
  startDate?: string | null;
  deadline?: string | null;
  budget?: number | null;
  contractValue?: number | null;
  status?: ProjectStatus;
  priority?: Priority;
  progress?: number;
  progressMode?: 'manual' | 'tasks';
  notes?: string;
  attachments?: Attachment[];
  /** When supplied, persist the form's relative reminder in the same transaction. */
  reminderOffsetDays?: number | null;
  /** Explicit opt-in scope; omitted/null keeps the project local-only. */
  workspaceId?: string | null;
}

const PROJECT_TABLES = () => {
  const d = db();
  return [d.projects, d.customers, d.categories, d.activity_log, d.reminders];
};

async function assertWorkspaceReference(table: { get: (id: ID) => Promise<{ workspaceId?: string | null } | undefined> }, id: ID | null | undefined, workspaceId: string | null, label: string) {
  if (!id) return;
  const row = await table.get(id);
  assert(row && (row.workspaceId ?? null) === workspaceId, `${label} باید متعلق به همان Workspace باشد.`);
}

async function validateProject(input: ProjectInput) {
  const d = db();
  const status = input.status ?? 'active';
  assert(status in PROJECT_STATUS, 'وضعیت پروژه نامعتبر است.');
  const priority = input.priority ?? 'medium';
  assert(priority in PRIORITY, 'اولویت نامعتبر است.');
  const startDate = optDate(input.startDate, 'تاریخ شروع');
  const deadline = optDate(input.deadline, 'موعد تحویل');
  assert(!startDate || !deadline || deadline >= startDate, 'موعد تحویل نمی‌تواند قبل از تاریخ شروع باشد.');
  if (input.serviceTypeId) {
    const c = await d.categories.get(input.serviceTypeId);
    assert(c && c.kind === 'project', 'نوع خدمت نامعتبر است.');
  }
  await assertWorkspaceReference(d.customers, input.customerId, input.workspaceId ?? null, 'مشتری پروژه');
  await assertWorkspaceReference(d.categories, input.serviceTypeId, input.workspaceId ?? null, 'نوع خدمت پروژه');
  const attachments = (input.attachments ?? []).map((a) => {
    const name = requireText(a.name, 'نام پیوست', 200);
    const link = a.link ? normalizeUrl(a.link) : '';
    assert(link !== null, `لینک پیوست «${name}» معتبر نیست.`);
    return { id: a.id || newId(), name, link: link ?? '', note: optText(a.note, 500) };
  });
  return {
    name: requireText(input.name, 'نام پروژه', 200),
    customerId: await requireRef(d.customers, input.customerId, 'مشتری'),
    serviceTypeId: input.serviceTypeId || null,
    description: optText(input.description),
    startDate,
    deadline,
    budget: optAmount(input.budget, 'بودجه'),
    contractValue: optAmount(input.contractValue, 'مبلغ قرارداد'),
    status,
    priority,
    progress: clampInt(input.progress, 0, 100, 0),
    progressMode: input.progressMode ?? 'tasks',
    notes: optText(input.notes),
    attachments,
  };
}

export async function createProject(input: ProjectInput): Promise<Project> {
  const d = db();
  const id = newId();
  const workspaceId = input.workspaceId === undefined ? getActiveWorkspaceId() : (input.workspaceId?.trim() || null);
  return executeLocalCommandForEnabledWorkspace({
    database: d, tables: PROJECT_TABLES(), workspaceId,
    command: 'project.create', entityType: 'project', entityId: id,
    payload: {}, baseRevisions: { project: 0 },
    payloadFromResult: (project) => ({ project }),
    mutate: async () => {
      const data = await validateProject({ ...input, workspaceId });
      const ts = now();
      const p: Project = { id, ...data, workspaceId, serverRevision: 0, completedAt: data.status === 'completed' ? ts : null, archivedAt: null, createdAt: ts, updatedAt: ts, deletedAt: null };
      await d.projects.add(p);
      if (input.reminderOffsetDays !== undefined) await setEntityReminder('project', p.id, `موعد تحویل: ${p.name}`.slice(0, 200), p.deadline, input.reminderOffsetDays, p.priority);
      await logActivity({ entityType: 'project', entityId: p.id, action: 'created', message: 'پروژه ایجاد شد', projectId: p.id, customerId: p.customerId });
      if (p.status === 'active') await logActivity({ entityType: 'project', entityId: p.id, action: 'status', message: 'پروژه شروع شد', projectId: p.id, customerId: p.customerId });
      return p;
    },
  });
}

async function logProjectChanges(before: Project, after: ReturnType<typeof validateProject> extends Promise<infer R> ? R : never) {
  const base = { entityType: 'project' as const, entityId: before.id, projectId: before.id, customerId: after.customerId };
  if (before.status !== after.status) {
    const msg =
      after.status === 'completed'
        ? 'پروژه تکمیل شد'
        : after.status === 'active' && ['idea', 'negotiation', 'waiting_start'].includes(before.status)
          ? 'پروژه شروع شد'
          : `وضعیت از «${PROJECT_STATUS[before.status].label}» به «${PROJECT_STATUS[after.status].label}» تغییر کرد`;
    await logActivity({ ...base, action: after.status === 'completed' ? 'completed' : 'status', message: msg });
  }
  if (before.deadline !== after.deadline) {
    await logActivity({
      ...base,
      action: 'deadline',
      message: `موعد تحویل ${before.deadline ? `از ${formatJalali(before.deadline)} ` : ''}به ${after.deadline ? formatJalali(after.deadline) : 'بدون موعد'} تغییر کرد`,
    });
  }
  if (before.priority !== after.priority) {
    await logActivity({ ...base, action: 'updated', message: `اولویت به «${PRIORITY[after.priority].label}» تغییر کرد` });
  }
}

export async function updateProject(id: ID, input: ProjectInput): Promise<void> {
  const d = db(); const before = await d.projects.get(id);
  assert(before && !before.deletedAt, 'پروژه پیدا نشد.');
  const workspaceId = before.workspaceId ?? null;
  if (input.workspaceId !== undefined) assert((input.workspaceId ?? null) === workspaceId, 'تغییر Workspace پروژه مجاز نیست.');
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: PROJECT_TABLES(), workspaceId, command: 'project.update', entityType: 'project', entityId: id, payload: {}, baseRevisions: { project: before.serverRevision ?? 0 }, payloadFromResult: (project) => ({ project }), mutate: async () => {
    const current = await d.projects.get(id); assert(current && !current.deletedAt, 'پروژه پیدا نشد.');
    assert((current.workspaceId ?? null) === workspaceId, 'دامنه Workspace پروژه تغییر کرده است؛ عملیات دوباره انجام شود.');
    const data = await validateProject({ ...input, workspaceId }); const completedAt = data.status === 'completed' ? (current.completedAt ?? now()) : null;
    const updated: Project = { ...current, ...data, completedAt, updatedAt: now() }; await d.projects.put(updated);
    await logProjectChanges(current, data);
    if (current.deadline !== data.deadline) await syncRelativeReminders('project', id, data.deadline);
    if (input.reminderOffsetDays !== undefined) await setEntityReminder('project', id, `موعد تحویل: ${data.name}`.slice(0, 200), data.deadline, input.reminderOffsetDays, data.priority);
    return updated;
  } });
}

export async function setProjectStatus(id: ID, status: ProjectStatus) {
  const d = db(); const before = await d.projects.get(id); assert(before && !before.deletedAt, 'پروژه پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: PROJECT_TABLES(), workspaceId, command: 'project.update', entityType: 'project', entityId: id, payload: {}, baseRevisions: { project: before.serverRevision ?? 0 }, payloadFromResult: (project) => ({ project }), mutate: async () => {
    const p = await d.projects.get(id); assert(p && !p.deletedAt, 'پروژه پیدا نشد.'); if (p.status === status) return p;
    const updated: Project = { ...p, status, completedAt: status === 'completed' ? (p.completedAt ?? now()) : null, updatedAt: now() }; await d.projects.put(updated); await logProjectChanges(p, updated as never); return updated;
  } });
}

export async function setProjectProgress(id: ID, progress: number) {
  const d = db(); const before = await d.projects.get(id); assert(before && !before.deletedAt, 'پروژه پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.projects], workspaceId, command: 'project.update', entityType: 'project', entityId: id, payload: {}, baseRevisions: { project: before.serverRevision ?? 0 }, payloadFromResult: (project) => ({ project }), mutate: async () => {
    const p = await d.projects.get(id); assert(p && !p.deletedAt, 'پروژه پیدا نشد.'); const updated: Project = { ...p, progress: clampInt(progress, 0, 100, 0), progressMode: 'manual', updatedAt: now() }; await d.projects.put(updated); return updated;
  } });
}

export async function setProjectArchived(id: ID, archived: boolean) {
  const d = db(); const before = await d.projects.get(id); assert(before && !before.deletedAt, 'پروژه پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.projects, d.activity_log], workspaceId, command: 'project.update', entityType: 'project', entityId: id, payload: {}, baseRevisions: { project: before.serverRevision ?? 0 }, payloadFromResult: (project) => ({ project }), mutate: async () => {
    const p = await d.projects.get(id); assert(p && !p.deletedAt, 'پروژه پیدا نشد.'); const updated: Project = { ...p, archivedAt: archived ? now() : null, updatedAt: now() }; await d.projects.put(updated);
    await logActivity({ entityType: 'project', entityId: id, action: archived ? 'archived' : 'restored', message: archived ? 'پروژه بایگانی شد' : 'پروژه از بایگانی خارج شد', projectId: id, customerId: p.customerId }); return updated;
  } });
}

export async function addProjectNote(projectId: ID, text: string) {
  const d = db();
  const project = await d.projects.get(projectId);
  assert(project && !project.deletedAt, 'پروژه پیدا نشد.');
  const workspaceId = project.workspaceId ?? null;
  const noteId = newId();
  await executeLocalCommandForEnabledWorkspace({
    database: d, tables: [d.notes, d.projects, d.activity_log], workspaceId,
    command: 'note.create', entityType: 'note', entityId: noteId,
    payload: {}, baseRevisions: { note: 0 },
    payloadFromResult: (note) => ({ note }),
    mutate: async () => {
      const p = await d.projects.get(projectId);
      assert(p && !p.deletedAt, 'پروژه پیدا نشد.');
      assert((p.workspaceId ?? null) === workspaceId, 'دامنه Workspace پروژه تغییر کرده است.');
      const content = requireText(text, 'متن یادداشت', 20000);
      const ts = now();
      const note = {
        id: noteId, title: content.split('\n')[0].slice(0, 60), content,
        categoryId: null, tags: [], customerId: p.customerId, projectId,
        ideaId: null, pinned: false, workspaceId, serverRevision: 0,
        createdAt: ts, updatedAt: ts, deletedAt: null,
      };
      await d.notes.add(note);
      await logActivity({ entityType: 'project', entityId: projectId, action: 'note', message: 'یادداشت اضافه شد', projectId, customerId: p.customerId });
      return note;
    },
  });
}

// ------------------------------------------------------------------ tasks

export interface TaskInput {
  title: string;
  description?: string;
  projectId?: ID | null;
  customerId?: ID | null;
  categoryId?: ID | null;
  ideaId?: ID | null;
  dueDate?: string | null;
  dueTime?: string | null;
  priority?: Priority;
  status?: TaskStatus;
  estimateMinutes?: number | null;
  notes?: string;
  /** When supplied, persist the form's relative reminder in the same transaction. */
  reminderOffsetDays?: number | null;
  /** Explicit opt-in scope; omitted/null keeps the task local-only. */
  workspaceId?: string | null;
}

const TASK_TABLES = () => {
  const d = db();
  return [d.tasks, d.projects, d.customers, d.categories, d.ideas, d.activity_log, d.reminders];
};

async function validateTask(input: TaskInput, existing?: Task) {
  const d = db();
  const status = input.status ?? 'todo';
  assert(status in TASK_STATUS, 'وضعیت تسک نامعتبر است.');
  const priority = input.priority ?? 'medium';
  assert(priority in PRIORITY, 'اولویت نامعتبر است.');
  const projectId = await requireRef(d.projects, input.projectId, 'پروژه');
  let customerId = await requireRef(d.customers, input.customerId, 'مشتری');
  if (projectId && !customerId) {
    const project = await d.projects.get(projectId);
    customerId = await requireRef(d.customers, project?.customerId, 'مشتری');
  }
  if (input.categoryId) {
    const c = await d.categories.get(input.categoryId);
    assert(c && c.kind === 'task', 'دسته تسک نامعتبر است.');
  }
  await assertWorkspaceReference(d.projects, projectId, input.workspaceId ?? null, 'پروژه تسک');
  await assertWorkspaceReference(d.customers, customerId, input.workspaceId ?? null, 'مشتری تسک');
  await assertWorkspaceReference(d.categories, input.categoryId, input.workspaceId ?? null, 'دسته‌بندی تسک');
  const ideaId = input.ideaId || null;
  if (ideaId) {
    const idea = await d.ideas.get(ideaId);
    assert(idea && (!idea.deletedAt || existing?.ideaId === ideaId), 'ایده انتخاب‌شده وجود ندارد یا حذف شده است.');
    await assertWorkspaceReference(d.ideas, ideaId, input.workspaceId ?? null, 'ایده تسک');
  }
  const est = input.estimateMinutes;
  assert(est == null || (Number.isInteger(est) && est >= 0 && est <= 100000), 'زمان تخمینی نامعتبر است.');
  return {
    title: requireText(input.title, 'عنوان تسک', 300),
    description: optText(input.description),
    projectId,
    customerId,
    categoryId: input.categoryId || null,
    ideaId,
    dueDate: optDate(input.dueDate, 'تاریخ سررسید'),
    dueTime: optTime(input.dueTime),
    priority,
    status,
    estimateMinutes: est ?? null,
    notes: optText(input.notes),
  };
}

export async function createTask(input: TaskInput): Promise<Task> {
  const d = db(); const id = newId(); const workspaceId = input.workspaceId === undefined ? getActiveWorkspaceId() : (input.workspaceId?.trim() || null);
  return executeLocalCommandForEnabledWorkspace({ database: d, tables: TASK_TABLES(), workspaceId, command: 'task.create', entityType: 'task', entityId: id, payload: {}, baseRevisions: { task: 0 }, payloadFromResult: (task) => ({ task }), mutate: async () => {
    const data = await validateTask({ ...input, workspaceId }); const ts = now(); const order = (await d.tasks.count()) + 1;
    const t: Task = { id, ...data, workspaceId, serverRevision: 0, completedAt: data.status === 'done' ? ts : null, order, createdAt: ts, updatedAt: ts, deletedAt: null };
    await d.tasks.add(t);
    if (input.reminderOffsetDays !== undefined) await setEntityReminder('task', t.id, `تسک: ${t.title}`.slice(0, 200), t.dueDate, input.reminderOffsetDays, t.priority);
    if (t.projectId) await logActivity({ entityType: 'task', entityId: t.id, action: 'created', message: `تسک «${t.title}» اضافه شد`, projectId: t.projectId, customerId: t.customerId });
    return t;
  } });
}

export async function updateTask(id: ID, input: TaskInput): Promise<void> {
  const d = db(); const before = await d.tasks.get(id); assert(before && !before.deletedAt, 'تسک پیدا نشد.');
  const workspaceId = before.workspaceId ?? null;
  if (input.workspaceId !== undefined) assert((input.workspaceId ?? null) === workspaceId, 'تغییر Workspace تسک مجاز نیست.');
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: TASK_TABLES(), workspaceId, command: 'task.update', entityType: 'task', entityId: id, payload: {}, baseRevisions: { task: before.serverRevision ?? 0 }, payloadFromResult: (task) => ({ task }), mutate: async () => {
    const current = await d.tasks.get(id); assert(current && !current.deletedAt, 'تسک پیدا نشد.');
    assert((current.workspaceId ?? null) === workspaceId, 'دامنه Workspace تسک تغییر کرده است؛ عملیات دوباره انجام شود.');
    const data = await validateTask({ ...input, workspaceId }, current); const completedAt = data.status === 'done' ? (current.completedAt ?? now()) : null;
    const updated: Task = { ...current, ...data, completedAt, updatedAt: now() }; await d.tasks.put(updated);
    if (current.status !== 'done' && data.status === 'done' && data.projectId) await logActivity({ entityType: 'task', entityId: id, action: 'completed', message: `تسک «${data.title}» انجام شد`, projectId: data.projectId, customerId: data.customerId });
    if (current.dueDate !== data.dueDate) await syncRelativeReminders('task', id, data.dueDate);
    if (input.reminderOffsetDays !== undefined) await setEntityReminder('task', id, `تسک: ${data.title}`.slice(0, 200), data.dueDate, input.reminderOffsetDays, data.priority);
    return updated;
  } });
}

export async function setTaskStatus(id: ID, status: TaskStatus) {
  const d = db(); const before = await d.tasks.get(id); assert(before && !before.deletedAt, 'تسک پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.tasks, d.activity_log], workspaceId, command: 'task.update', entityType: 'task', entityId: id, payload: {}, baseRevisions: { task: before.serverRevision ?? 0 }, payloadFromResult: (task) => ({ task }), mutate: async () => {
    const t = await d.tasks.get(id); assert(t && !t.deletedAt, 'تسک پیدا نشد.'); if (t.status === status) return t;
    const updated: Task = { ...t, status, completedAt: status === 'done' ? now() : null, updatedAt: now() }; await d.tasks.put(updated);
    if (status === 'done' && t.projectId) await logActivity({ entityType: 'task', entityId: id, action: 'completed', message: `تسک «${t.title}» انجام شد`, projectId: t.projectId, customerId: t.customerId }); return updated;
  } });
}

export async function setTaskPriority(id: ID, priority: Priority) {
  const d = db(); const before = await d.tasks.get(id); assert(before && !before.deletedAt, 'تسک پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.tasks], workspaceId, command: 'task.update', entityType: 'task', entityId: id, payload: {}, baseRevisions: { task: before.serverRevision ?? 0 }, payloadFromResult: (task) => ({ task }), mutate: async () => {
    const t = await d.tasks.get(id); assert(t && !t.deletedAt, 'تسک پیدا نشد.'); const updated: Task = { ...t, priority, updatedAt: now() }; await d.tasks.put(updated); return updated;
  } });
}

/** Snooze = move the due date forward (default: to tomorrow). */
export async function snoozeTask(id: ID, days = 1) {
  const d = db(); const before = await d.tasks.get(id); assert(before && !before.deletedAt, 'تسک پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.tasks, d.reminders], workspaceId, command: 'task.update', entityType: 'task', entityId: id, payload: {}, baseRevisions: { task: before.serverRevision ?? 0 }, payloadFromResult: (task) => ({ task }), mutate: async () => {
    const t = await d.tasks.get(id); assert(t && !t.deletedAt, 'تسک پیدا نشد.'); const today = todayISO(); const base = t.dueDate && t.dueDate > today ? t.dueDate : today; const dueDate = addDays(base, days);
    const updated: Task = { ...t, dueDate, updatedAt: now() }; await d.tasks.put(updated); await syncRelativeReminders('task', id, dueDate); return updated;
  } });
}

export async function moveTask(id: ID, status: TaskStatus, order?: number) {
  const d = db(); const before = await d.tasks.get(id); assert(before && !before.deletedAt, 'تسک پیدا نشد.'); const workspaceId = before.workspaceId ?? null;
  await executeLocalCommandForEnabledWorkspace({ database: d, tables: [d.tasks, d.activity_log], workspaceId, command: 'task.update', entityType: 'task', entityId: id, payload: {}, baseRevisions: { task: before.serverRevision ?? 0 }, payloadFromResult: (task) => ({ task }), mutate: async () => {
    const t = await d.tasks.get(id); assert(t && !t.deletedAt, 'تسک پیدا نشد.'); const updated: Task = { ...t, status, updatedAt: now() }; if (order != null) updated.order = order; if (status !== t.status) updated.completedAt = status === 'done' ? now() : null;
    await d.tasks.put(updated); if (status === 'done' && t.status !== 'done' && t.projectId) await logActivity({ entityType: 'task', entityId: id, action: 'completed', message: `تسک «${t.title}» انجام شد`, projectId: t.projectId, customerId: t.customerId }); return updated;
  } });
}
