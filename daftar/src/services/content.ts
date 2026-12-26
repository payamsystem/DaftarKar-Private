import type { AiTool, ID, Idea, IdeaStatus, Note, PricingType, Priority } from '@/db/types';
import { getActiveWorkspaceId } from '@/sync/workspace-scope';
import { IDEA_STATUS, PRICING_TYPE } from '@/domain/labels';
import { normalizeUrl } from '@/lib/text';
import { assert, db, logActivity, newId, now, optAmount, optDate, optText, requireRef, requireText } from './base';
import { createProject, createTask } from './projects';
import { executeLocalCommandForEnabledWorkspace } from '@/sync/commands';

// ------------------------------------------------------------------ ideas

export interface IdeaInput {
  title: string;
  description?: string;
  categoryId?: ID | null;
  priority?: Priority;
  status?: IdeaStatus;
  potentialCost?: number | null;
  potentialRevenue?: number | null;
  plannedDate?: string | null;
  notes?: string;
  links?: string[];
  /** Explicit opt-in scope; omitted/null keeps the idea local-only. */
  workspaceId?: string | null;
}

function validateLinks(links: string[] | undefined): string[] {
  return (links ?? [])
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const u = normalizeUrl(l);
      assert(u, `لینک «${l}» معتبر نیست.`);
      return u;
    });
}

async function validateIdea(input: IdeaInput) {
  const status = input.status ?? 'idea';
  assert(Object.prototype.hasOwnProperty.call(IDEA_STATUS, status), 'وضعیت ایده نامعتبر است.');
  if (input.categoryId) {
    const c = await db().categories.get(input.categoryId);
    assert(c && c.kind === 'idea', 'دسته ایده نامعتبر است.');
  }
  return {
    title: requireText(input.title, 'عنوان ایده', 300),
    description: optText(input.description),
    categoryId: input.categoryId || null,
    priority: input.priority ?? 'medium',
    status,
    potentialCost: optAmount(input.potentialCost, 'هزینه احتمالی'),
    potentialRevenue: optAmount(input.potentialRevenue, 'درآمد احتمالی'),
    plannedDate: optDate(input.plannedDate, 'تاریخ برنامه‌ریزی'),
    notes: optText(input.notes),
    links: validateLinks(input.links),
  };
}

export async function createIdea(input: IdeaInput): Promise<Idea> {
  const d = db();
  const id = newId();
  const workspaceId = input.workspaceId === undefined ? getActiveWorkspaceId() : (input.workspaceId?.trim() || null);
  return executeLocalCommandForEnabledWorkspace({
    database: d, tables: [d.categories, d.ideas], workspaceId,
    command: 'idea.create', entityType: 'idea', entityId: id,
    payload: {}, baseRevisions: { idea: 0 },
    payloadFromResult: (idea) => ({ idea }),
    mutate: async () => {
      const ts = now();
      const idea: Idea = {
        id, ...(await validateIdea(input)), projectId: null, taskId: null,
        workspaceId, serverRevision: 0, createdAt: ts, updatedAt: ts, deletedAt: null,
      };
      await d.ideas.add(idea);
      return idea;
    },
  });
}

export async function updateIdea(id: ID, input: IdeaInput) {
  const d = db();
  const before = await d.ideas.get(id);
  assert(before && !before.deletedAt, 'ایده پیدا نشد.');
  const workspaceId = before.workspaceId ?? null;
  if (input.workspaceId !== undefined) assert((input.workspaceId ?? null) === workspaceId, 'تغییر Workspace ایده مجاز نیست.');
  return executeLocalCommandForEnabledWorkspace({
    database: d, tables: [d.categories, d.ideas], workspaceId,
    command: 'idea.update', entityType: 'idea', entityId: id,
    payload: {}, baseRevisions: { idea: before.serverRevision ?? 0 },
    payloadFromResult: (idea) => ({ idea }),
    mutate: async () => {
      const current = await d.ideas.get(id);
      assert(current && !current.deletedAt, 'ایده پیدا نشد.');
      assert((current.workspaceId ?? null) === workspaceId, 'دامنه Workspace ایده تغییر کرده است؛ عملیات دوباره انجام شود.');
      const updated: Idea = { ...current, ...(await validateIdea(input)), updatedAt: now() };
      await d.ideas.put(updated);
      return updated;
    },
  });
}

export async function setIdeaStatus(id: ID, status: IdeaStatus) {
  assert(Object.prototype.hasOwnProperty.call(IDEA_STATUS, status), 'وضعیت ایده نامعتبر است.');
  const d = db();
  const before = await d.ideas.get(id);
  assert(before && !before.deletedAt, 'ایده پیدا نشد.');
  const workspaceId = before.workspaceId ?? null;
  return executeLocalCommandForEnabledWorkspace({
    database: d, tables: [d.ideas], workspaceId,
    command: 'idea.update', entityType: 'idea', entityId: id,
    payload: {}, baseRevisions: { idea: before.serverRevision ?? 0 },
    payloadFromResult: (idea) => ({ idea }),
    mutate: async () => {
      const current = await d.ideas.get(id);
      assert(current && !current.deletedAt, 'ایده پیدا نشد.');
      assert((current.workspaceId ?? null) === workspaceId, 'دامنه Workspace ایده تغییر کرده است؛ عملیات دوباره انجام شود.');
      const updated: Idea = { ...current, status, updatedAt: now() };
      await d.ideas.put(updated);
      return updated;
    },
  });
}

export async function convertIdeaToProject(id: ID) {
  const d = db();
  const idea = await d.ideas.get(id);
  assert(idea && !idea.deletedAt, 'ایده پیدا نشد.');
  assert(!idea.projectId, 'این ایده قبلاً به پروژه تبدیل شده است.');
  const workspaceId = idea.workspaceId ?? null;
  let created: Awaited<ReturnType<typeof createProject>> | undefined;
  await executeLocalCommandForEnabledWorkspace({
    database: d,
    tables: [d.ideas, d.projects, d.customers, d.categories, d.activity_log, d.reminders],
    workspaceId, command: 'idea.update', entityType: 'idea', entityId: id,
    payload: {}, baseRevisions: { idea: idea.serverRevision ?? 0 },
    payloadFromResult: (updatedIdea) => ({ idea: updatedIdea }),
    mutate: async () => {
      const current = await d.ideas.get(id);
      assert(current && !current.deletedAt && !current.projectId, 'ایده دیگر قابل تبدیل نیست.');
      assert((current.workspaceId ?? null) === workspaceId, 'دامنه Workspace ایده تغییر کرده است.');
      created = await createProject({
        name: current.title, description: current.description, status: 'idea',
        priority: current.priority, budget: current.potentialCost, startDate: current.plannedDate,
        notes: [current.notes, ...current.links].filter(Boolean).join('\n'),
        progressMode: 'tasks', workspaceId,
      });
      const updatedIdea: Idea = { ...current, projectId: created.id, status: current.status === 'idea' || current.status === 'researching' ? 'planned' : current.status, updatedAt: now() };
      await d.ideas.put(updatedIdea);
      await logActivity({ entityType: 'project', entityId: created.id, action: 'converted', message: `پروژه از ایده «${current.title}» ایجاد شد`, projectId: created.id });
      return updatedIdea;
    },
  });
  return created!;
}

export async function convertIdeaToTask(id: ID) {
  const d = db();
  const idea = await d.ideas.get(id);
  assert(idea && !idea.deletedAt, 'ایده پیدا نشد.');
  assert(!idea.taskId, 'این ایده قبلاً به تسک تبدیل شده است.');
  const workspaceId = idea.workspaceId ?? null;
  let created: Awaited<ReturnType<typeof createTask>> | undefined;
  await executeLocalCommandForEnabledWorkspace({
    database: d,
    tables: [d.ideas, d.tasks, d.projects, d.customers, d.categories, d.activity_log, d.reminders],
    workspaceId, command: 'idea.update', entityType: 'idea', entityId: id,
    payload: {}, baseRevisions: { idea: idea.serverRevision ?? 0 },
    payloadFromResult: (updatedIdea) => ({ idea: updatedIdea }),
    mutate: async () => {
      const current = await d.ideas.get(id);
      assert(current && !current.deletedAt && !current.taskId, 'ایده دیگر قابل تبدیل نیست.');
      assert((current.workspaceId ?? null) === workspaceId, 'دامنه Workspace ایده تغییر کرده است.');
      created = await createTask({
        title: current.title, description: current.description, priority: current.priority,
        dueDate: current.plannedDate, ideaId: current.id, notes: current.notes, workspaceId,
      });
      const updatedIdea: Idea = { ...current, taskId: created.id, status: current.status === 'idea' ? 'planned' : current.status, updatedAt: now() };
      await d.ideas.put(updatedIdea);
      return updatedIdea;
    },
  });
  return created!;
}

// ------------------------------------------------------------------ AI tools

export interface AiToolInput {
  /** Explicit opt-in scope; omitted/null keeps the tool local-only. */
  workspaceId?: string | null;
  name: string;
  url: string;
  categoryId?: ID | null;
  description?: string;
  whatItDoes?: string;
  pricingType?: PricingType;
  priceNotes?: string;
  favorite?: boolean;
  rating?: number | null;
  tags?: string[];
  notes?: string;
  isActive?: boolean;
}

async function validateTool(input: AiToolInput, exceptId?: ID) {
  const url = normalizeUrl(input.url ?? '');
  assert(url, 'آدرس وب‌سایت معتبر نیست (مثال: example.com).');
  const pricingType = input.pricingType ?? 'unknown';
  assert(pricingType in PRICING_TYPE, 'نوع قیمت‌گذاری نامعتبر است.');
  const rating = input.rating ?? null;
  assert(rating == null || (Number.isInteger(rating) && rating >= 1 && rating <= 5), 'امتیاز باید بین ۱ تا ۵ باشد.');
  if (input.categoryId) {
    const c = await db().categories.get(input.categoryId);
    assert(c && c.kind === 'aiTool', 'دسته ابزار نامعتبر است.');
  }
  const dup = (await db().ai_tools.toArray()).find((t) => !t.deletedAt && t.id !== exceptId && t.url === url);
  assert(!dup, `این آدرس قبلاً با نام «${dup?.name}» ثبت شده است.`);
  return {
    name: requireText(input.name, 'نام ابزار', 150),
    url,
    categoryId: input.categoryId || null,
    description: optText(input.description, 3000),
    whatItDoes: optText(input.whatItDoes, 3000),
    pricingType,
    priceNotes: optText(input.priceNotes, 500),
    favorite: !!input.favorite,
    rating,
    tags: (input.tags ?? []).map((t) => t.trim()).filter(Boolean).slice(0, 30),
    notes: optText(input.notes),
    isActive: input.isActive ?? true,
  };
}

export async function createAiTool(input: AiToolInput): Promise<AiTool> {
  const d = db();
  const id = newId();
  const workspaceId = input.workspaceId === undefined ? getActiveWorkspaceId() : (input.workspaceId?.trim() || null);
  return executeLocalCommandForEnabledWorkspace({
    database: d, tables: [d.categories, d.ai_tools], workspaceId,
    command: 'ai_tool.create', entityType: 'ai_tool', entityId: id,
    payload: {}, baseRevisions: { ai_tool: 0 },
    payloadFromResult: (tool) => ({ ai_tool: tool }),
    mutate: async () => {
      const ts = now();
      const tool: AiTool = {
        id, ...(await validateTool(input)), workspaceId, serverRevision: 0,
        createdAt: ts, updatedAt: ts, deletedAt: null,
      };
      await d.ai_tools.add(tool);
      return tool;
    },
  });
}

export async function updateAiTool(id: ID, input: AiToolInput) {
  const d = db();
  const before = await d.ai_tools.get(id);
  assert(before && !before.deletedAt, 'ابزار هوش مصنوعی پیدا نشد.');
  const workspaceId = before.workspaceId ?? null;
  if (input.workspaceId !== undefined) assert((input.workspaceId ?? null) === workspaceId, 'تغییر Workspace ابزار مجاز نیست.');
  return executeLocalCommandForEnabledWorkspace({
    database: d, tables: [d.categories, d.ai_tools], workspaceId,
    command: 'ai_tool.update', entityType: 'ai_tool', entityId: id,
    payload: {}, baseRevisions: { ai_tool: before.serverRevision ?? 0 },
    payloadFromResult: (tool) => ({ ai_tool: tool }),
    mutate: async () => {
      const current = await d.ai_tools.get(id);
      assert(current && !current.deletedAt, 'ابزار هوش مصنوعی پیدا نشد.');
      assert((current.workspaceId ?? null) === workspaceId, 'دامنه Workspace ابزار تغییر کرده است؛ عملیات دوباره انجام شود.');
      const updated: AiTool = { ...current, ...(await validateTool(input, id)), updatedAt: now() };
      await d.ai_tools.put(updated);
      return updated;
    },
  });
}

export async function toggleAiToolFavorite(id: ID) {
  const d = db();
  const before = await d.ai_tools.get(id);
  assert(before && !before.deletedAt, 'ابزار هوش مصنوعی پیدا نشد.');
  const workspaceId = before.workspaceId ?? null;
  return executeLocalCommandForEnabledWorkspace({
    database: d, tables: [d.ai_tools], workspaceId,
    command: 'ai_tool.update', entityType: 'ai_tool', entityId: id,
    payload: {}, baseRevisions: { ai_tool: before.serverRevision ?? 0 },
    payloadFromResult: (tool) => ({ ai_tool: tool }),
    mutate: async () => {
      const current = await d.ai_tools.get(id);
      assert(current && !current.deletedAt, 'ابزار هوش مصنوعی پیدا نشد.');
      assert((current.workspaceId ?? null) === workspaceId, 'دامنه Workspace ابزار تغییر کرده است؛ عملیات دوباره انجام شود.');
      const updated: AiTool = { ...current, favorite: !current.favorite, updatedAt: now() };
      await d.ai_tools.put(updated);
      return updated;
    },
  });
}

// ------------------------------------------------------------------ notes

export interface NoteInput {
  title?: string;
  content?: string;
  categoryId?: ID | null;
  tags?: string[];
  customerId?: ID | null;
  projectId?: ID | null;
  ideaId?: ID | null;
  pinned?: boolean;
  /** null/omitted = local-only; a non-empty ID binds the note to one workspace. */
  workspaceId?: string | null;
}

async function validateNote(input: NoteInput) {
  const d = db();
  const title = optText(input.title, 300);
  const content = optText(input.content, 100000);
  assert(title || content, 'عنوان یا متن یادداشت را وارد کنید.');
  if (input.categoryId) {
    const c = await d.categories.get(input.categoryId);
    assert(c && c.kind === 'note', 'دسته یادداشت نامعتبر است.');
  }
  if (input.workspaceId) {
    assert(input.workspaceId.trim().length > 0, 'Workspace یادداشت نامعتبر است.');
    assert(!input.categoryId && !input.customerId && !input.projectId && !input.ideaId, 'یادداشت Workspace نمی‌تواند به دسته یا داده‌های محلی مشتری، پروژه یا ایده متصل شود.');
  }
  return {
    title,
    content,
    categoryId: input.categoryId || null,
    tags: (input.tags ?? []).map((t) => t.trim()).filter(Boolean).slice(0, 30),
    customerId: await requireRef(d.customers, input.customerId, 'مشتری'),
    projectId: await requireRef(d.projects, input.projectId, 'پروژه'),
    ideaId: await requireRef(d.ideas, input.ideaId, 'ایده'),
    pinned: !!input.pinned,
  };
}

const NOTE_WRITE_TABLES = (d: ReturnType<typeof db>) =>
  [d.notes, d.categories, d.customers, d.projects, d.ideas, d.activity_log];

/** Create and Outbox are atomic only for a workspace with explicit consent. */
export async function createNote(input: NoteInput): Promise<Note> {
  const d = db();
  const id = newId();
  const workspaceId = input.workspaceId === undefined ? getActiveWorkspaceId() : (input.workspaceId?.trim() || null);
  return executeLocalCommandForEnabledWorkspace({
    database: d,
    tables: NOTE_WRITE_TABLES(d),
    workspaceId,
    command: 'note.create',
    entityType: 'note',
    entityId: id,
    payload: {},
    baseRevisions: { note: 0 },
    payloadFromResult: (note) => ({ note }),
    mutate: async () => {
      const ts = now();
      const n: Note = { id, ...(await validateNote({ ...input, workspaceId })), workspaceId, createdAt: ts, updatedAt: ts, deletedAt: null, serverRevision: 0 };
      await d.notes.add(n);
      if (n.projectId) await logActivity({ entityType: 'note', entityId: n.id, action: 'note', message: `یادداشت «${n.title || 'بدون عنوان'}» اضافه شد`, projectId: n.projectId, customerId: n.customerId });
      return n;
    },
  });
}

export async function updateNote(id: ID, input: NoteInput) {
  const d = db();
  const before = await d.notes.get(id);
  assert(before && !before.deletedAt, 'یادداشت پیدا نشد.');
  const workspaceId = before.workspaceId ?? null;
  if (input.workspaceId !== undefined) assert((input.workspaceId ?? null) === workspaceId, 'تغییر Workspace یادداشت مجاز نیست.');
  await executeLocalCommandForEnabledWorkspace({
    database: d,
    tables: NOTE_WRITE_TABLES(d),
    workspaceId,
    command: 'note.update',
    entityType: 'note',
    entityId: id,
    payload: {},
    payloadFromResult: (note) => ({ note }),
    mutate: async () => {
      const current = await d.notes.get(id);
      assert(current && !current.deletedAt, 'یادداشت پیدا نشد.');
      assert((current.workspaceId ?? null) === workspaceId, 'دامنه Workspace یادداشت تغییر کرده است؛ عملیات دوباره انجام شود.');
      const updated: Note = { ...current, ...(await validateNote(input)), updatedAt: now() };
      await d.notes.put(updated);
      return updated;
    },
  });
}

export async function toggleNotePinned(id: ID) {
  const d = db();
  const before = await d.notes.get(id);
  assert(before && !before.deletedAt, 'یادداشت پیدا نشد.');
  const workspaceId = before.workspaceId ?? null;
  await executeLocalCommandForEnabledWorkspace({
    database: d,
    tables: NOTE_WRITE_TABLES(d),
    workspaceId,
    command: 'note.update',
    entityType: 'note',
    entityId: id,
    payload: {},
    payloadFromResult: (note) => ({ note }),
    mutate: async () => {
      const current = await d.notes.get(id);
      assert(current && !current.deletedAt, 'یادداشت پیدا نشد.');
      assert((current.workspaceId ?? null) === workspaceId, 'دامنه Workspace یادداشت تغییر کرده است؛ عملیات دوباره انجام شود.');
      const updated: Note = { ...current, pinned: !current.pinned, updatedAt: now() };
      await d.notes.put(updated);
      return updated;
    },
  });
}
