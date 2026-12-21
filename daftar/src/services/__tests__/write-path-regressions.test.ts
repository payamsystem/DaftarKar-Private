import { beforeEach, describe, expect, it } from 'vitest';
import type { DaftarDB } from '@/db/db';
import { addDays, todayISO } from '@/lib/dates';
import { freshDb } from '@/test/helpers';
import { convertIdeaToProject, convertIdeaToTask, createAiTool, createIdea, createNote, toggleNotePinned, updateAiTool, updateIdea, updateNote } from '../content';
import { createInstallmentPlan, createObligation, payInstallment, updateInstallmentDueDate, updateInstallmentPlan } from '../obligations';
import { createProject, createTask, updateProject } from '../projects';
import { createTransaction } from '../finance';
import { createCustomer, createLead, updateCustomer, updateLead } from '../crm';
import { createCategory, deleteCategory } from '../settings';
import { createGrowthActivity, updateGrowthActivity } from '../growth';
import { createCampaign, createChannel, deleteChannel, updateCampaign } from '../marketing';
import { setPlanReminder } from '../reminders';
import { purge, restore, softDelete } from '../trash';

let db: DaftarDB;
const today = todayISO();
const date = (days: number) => addDays(today, days);

beforeEach(async () => {
  db = await freshDb();
});

describe('category deletion transaction', () => {
  it('rolls back category deletion when settings cleanup fails', async () => {
    const category = await createCategory('income', 'دسته آزمایشی');
    await db.app_settings.update('app', { defaultIncomeCategoryId: category.id });

    db.app_settings.hook('updating', () => {
      throw new Error('injected settings failure');
    });

    await expect(deleteCategory(category.id)).rejects.toThrow('injected settings failure');
    expect(await db.categories.get(category.id)).toBeTruthy();
    expect((await db.app_settings.get('app'))?.defaultIncomeCategoryId).toBe(category.id);
  });

  it('archives a category that is still referenced', async () => {
    const category = await createCategory('income', 'دسته دارای سابقه');
    const account = (await db.accounts.toArray())[0];
    await createTransaction({ type: 'income', amount: 100, date: today, accountId: account.id, categoryId: category.id });

    await expect(deleteCategory(category.id)).resolves.toBe('archived');
    expect((await db.categories.get(category.id))?.archived).toBe(true);
  });
});

describe('idea conversion transaction', () => {
  it('rolls back the project when conversion activity logging fails', async () => {
    const idea = await createIdea({ title: 'ایده برای پروژه' });
    db.activity_log.hook('creating', (_key, entry) => {
      if (entry.action === 'converted') throw new Error('injected conversion log failure');
    });

    await expect(convertIdeaToProject(idea.id)).rejects.toThrow('injected conversion log failure');
    expect((await db.ideas.get(idea.id))?.projectId).toBeNull();
    expect(await db.projects.where('name').equals(idea.title).count()).toBe(0);
    expect(await db.activity_log.count()).toBe(0);
  });

  it('rolls back the task when the idea back-reference update fails', async () => {
    const idea = await createIdea({ title: 'ایده برای تسک' });
    db.ideas.hook('updating', (modifications) => {
      if ('taskId' in modifications) throw new Error('injected idea update failure');
    });

    await expect(convertIdeaToTask(idea.id)).rejects.toThrow('injected idea update failure');
    expect((await db.ideas.get(idea.id))?.taskId).toBeNull();
    expect(await db.tasks.where('ideaId').equals(idea.id).count()).toBe(0);
  });
});

describe('note and activity transaction', () => {
  it('rolls back the note when activity logging fails', async () => {
    const project = await createProject({ name: 'پروژه یادداشت' });
    db.activity_log.hook('creating', (_key, entry) => {
      if (entry.entityType === 'note') throw new Error('injected note log failure');
    });

    await expect(createNote({ title: 'یادداشت آزمایشی', projectId: project.id })).rejects.toThrow('injected note log failure');
    expect(await db.notes.where('projectId').equals(project.id).count()).toBe(0);
    expect(await db.activity_log.where('projectId').equals(project.id).filter((entry) => entry.entityType === 'note').count()).toBe(0);
  });
});

describe('opt-in Notes Outbox write paths', () => {
  it('queues create, update, pin, soft-delete and restore atomically only after consent', async () => {
    const timestamp = new Date().toISOString();
    await db.sync_state.put({
      id: 'workspace-notes', workspaceId: 'workspace-notes', deviceId: 'device-1', cursor: '0',
      protocolVersion: 1, lastSuccessfulSyncAt: null, createdAt: timestamp, updatedAt: timestamp, syncEnabled: true,
    });
    const note = await createNote({ title: 'یادداشت اول', content: 'متن اولیه', workspaceId: 'workspace-notes' });
    await updateNote(note.id, { title: 'یادداشت دوم', content: 'متن ویرایش‌شده' });
    await toggleNotePinned(note.id);
    await softDelete('notes', note.id);
    await restore('notes', note.id);

    expect(await db.notes.get(note.id)).toMatchObject({ title: 'یادداشت دوم', pinned: true, deletedAt: null });
    const operations = await db.sync_outbox.orderBy('createdAt').toArray();
    expect(operations.map((operation) => operation.command)).toEqual([
      'note.create', 'note.update', 'note.update', 'note.delete', 'note.restore',
    ]);
    expect(operations.every((operation) => operation.workspaceId === 'workspace-notes' && operation.entityId === note.id)).toBe(true);
    expect(operations[0].payload.note).toMatchObject({ title: 'یادداشت اول', content: 'متن اولیه' });
    expect(operations[1].payload.note).toMatchObject({ title: 'یادداشت دوم', content: 'متن ویرایش‌شده' });
    expect(operations[3].payload.note).toMatchObject({ deletedAt: expect.any(String) });
    expect(operations[4].payload.note).toMatchObject({ deletedAt: null });
  });

  it('keeps local-only Notes out of every opted-in workspace Outbox', async () => {
    const timestamp = new Date().toISOString();
    await db.sync_state.bulkPut([
      { id: 'workspace-a', workspaceId: 'workspace-a', deviceId: 'device-1', cursor: '0', protocolVersion: 1, lastSuccessfulSyncAt: null, createdAt: timestamp, updatedAt: timestamp, syncEnabled: true },
      { id: 'workspace-b', workspaceId: 'workspace-b', deviceId: 'device-1', cursor: '0', protocolVersion: 1, lastSuccessfulSyncAt: null, createdAt: timestamp, updatedAt: timestamp, syncEnabled: true },
    ]);
    const local = await createNote({ title: 'فقط روی این دستگاه' });
    const inA = await createNote({ title: 'فضای الف', workspaceId: 'workspace-a' });
    const inB = await createNote({ title: 'فضای ب', workspaceId: 'workspace-b' });

    expect(local.workspaceId).toBeNull();
    expect(inA.workspaceId).toBe('workspace-a');
    expect(inB.workspaceId).toBe('workspace-b');
    expect(await db.sync_outbox.count()).toBe(2);
    expect(await db.sync_outbox.where('workspaceId').equals('workspace-a').count()).toBe(1);
    expect(await db.sync_outbox.where('workspaceId').equals('workspace-b').count()).toBe(1);
    await updateNote(inB.id, { title: 'فضای ب ویرایش‌شده' });
    await softDelete('notes', inA.id);
    expect((await db.notes.get(inB.id))?.workspaceId).toBe('workspace-b');
    expect((await db.notes.get(inA.id))?.workspaceId).toBe('workspace-a');
    expect(await db.sync_outbox.where('workspaceId').equals('workspace-a').count()).toBe(2);
    expect(await db.sync_outbox.where('workspaceId').equals('workspace-b').count()).toBe(2);
  });

  it('rejects local categories on workspace-bound Notes', async () => {
    const category = await createCategory('note', 'دسته محلی');
    await expect(createNote({ title: 'یادداشت فضای کاری', workspaceId: 'workspace-a', categoryId: category.id }))
      .rejects.toThrow('یادداشت Workspace');
    expect(await db.notes.count()).toBe(0);
    expect(await db.sync_outbox.count()).toBe(0);
  });

  it('blocks permanent local deletion of workspace-bound Notes', async () => {
    const note = await createNote({ title: 'یادداشت همگام‌شده', workspaceId: 'workspace-remote' });
    await softDelete('notes', note.id);
    await expect(purge('notes', note.id)).rejects.toThrow('حذف دائمی محلی نمی‌شود');
    expect(await db.notes.get(note.id)).toBeDefined();
  });

  it('rejects local CRM references on workspace-bound Notes', async () => {
    const project = await createProject({ name: 'پروژه محلی' });
    await expect(createNote({ title: 'یادداشت فضای کاری', workspaceId: 'workspace-a', projectId: project.id }))
      .rejects.toThrow('یادداشت Workspace');
    expect(await db.notes.count()).toBe(0);
    expect(await db.sync_outbox.count()).toBe(0);
  });

  it('rolls back a note mutation when its Outbox insert fails', async () => {
    const timestamp = new Date().toISOString();
    await db.sync_state.put({
      id: 'workspace-notes', workspaceId: 'workspace-notes', deviceId: 'device-1', cursor: '0',
      protocolVersion: 1, lastSuccessfulSyncAt: null, createdAt: timestamp, updatedAt: timestamp, syncEnabled: true,
    });
    db.sync_outbox.hook('creating', () => { throw new Error('injected Outbox failure'); });
    await expect(createNote({ title: 'نباید ثبت شود', workspaceId: 'workspace-notes' })).rejects.toThrow('injected Outbox failure');
    expect((await db.notes.toArray()).some((note) => note.title === 'نباید ثبت شود')).toBe(false);
    expect(await db.sync_outbox.count()).toBe(0);
  });
});

describe('installment schedule and payment transactions', () => {
  it('rolls back a due-date edit when reminder synchronization fails', async () => {
    const plan = await createInstallmentPlan({
      direction: 'payable', title: 'طرح تاریخ', counterpartyName: 'فروشنده',
      totalAmount: 200, count: 2, firstDueDate: date(5), recurrence: 'weekly',
    });
    await setPlanReminder(plan.id, 'یادآوری قسط', 2);
    const installment = (await db.installments.where('planId').equals(plan.id).sortBy('seq'))[0];
    const reminderBefore = (await db.reminders.toArray())[0];

    db.reminders.hook('updating', () => {
      throw new Error('injected reminder failure');
    });

    await expect(updateInstallmentDueDate(installment.id, date(12))).rejects.toThrow('injected reminder failure');
    expect((await db.installments.get(installment.id))?.dueDate).toBe(installment.dueDate);
    expect((await db.reminders.get(reminderBefore.id))?.date).toBe(reminderBefore.date);
  });

  it('rolls back plan regeneration when reminder synchronization fails', async () => {
    const plan = await createInstallmentPlan({
      direction: 'payable', title: 'طرح بازسازی', counterpartyName: 'فروشنده',
      totalAmount: 200, count: 2, firstDueDate: date(5), recurrence: 'weekly',
    });
    await setPlanReminder(plan.id, 'یادآوری قسط', 2);
    const installmentsBefore = await db.installments.where('planId').equals(plan.id).sortBy('seq');

    db.reminders.hook('updating', () => {
      throw new Error('injected reminder failure');
    });

    await expect(updateInstallmentPlan(plan.id, {
      direction: 'payable', title: plan.title, counterpartyName: plan.counterpartyName,
      totalAmount: plan.totalAmount, count: plan.count, firstDueDate: date(20), recurrence: 'weekly',
    })).rejects.toThrow('injected reminder failure');

    expect((await db.installment_plans.get(plan.id))?.firstDueDate).toBe(plan.firstDueDate);
    expect(await db.installments.where('planId').equals(plan.id).sortBy('seq')).toEqual(installmentsBefore);
  });

  it('rolls back a payment when advancing the plan reminder fails', async () => {
    const plan = await createInstallmentPlan({
      direction: 'payable', title: 'طرح پرداخت', counterpartyName: 'فروشنده',
      totalAmount: 200, count: 2, firstDueDate: date(5), recurrence: 'weekly',
    });
    await setPlanReminder(plan.id, 'یادآوری پرداخت', 1);
    const installment = (await db.installments.where('planId').equals(plan.id).sortBy('seq'))[0];
    const account = (await db.accounts.toArray())[0];

    db.reminders.hook('updating', () => {
      throw new Error('injected reminder failure');
    });

    await expect(payInstallment(installment.id, { amount: installment.amount, date: today, accountId: account.id }))
      .rejects.toThrow('injected reminder failure');
    expect(await db.transactions.where('installmentId').equals(installment.id).count()).toBe(0);
  });
});


describe('entity and reminder aggregate transactions', () => {
  it('rolls back obligation creation when its reminder cannot be created', async () => {
    db.reminders.hook('creating', () => { throw new Error('injected reminder create failure'); });
    await expect(createObligation({
      direction: 'receivable', counterpartyName: 'مشتری', amount: 1000, dueDate: date(3), reminderOffsetDays: 1,
    })).rejects.toThrow('injected reminder create failure');
    expect(await db.obligations.count()).toBe(0);
    expect(await db.reminders.count()).toBe(0);
  });

  it('rolls back installment-plan creation and generated installments when reminder creation fails', async () => {
    db.reminders.hook('creating', () => { throw new Error('injected reminder create failure'); });
    await expect(createInstallmentPlan({
      direction: 'payable', title: 'طرح آزمایشی', counterpartyName: 'فروشنده',
      totalAmount: 200, count: 2, firstDueDate: date(5), recurrence: 'weekly', reminderOffsetDays: 1,
    })).rejects.toThrow('injected reminder create failure');
    expect(await db.installment_plans.count()).toBe(0);
    expect(await db.installments.count()).toBe(0);
    expect(await db.reminders.count()).toBe(0);
  });

  it('rolls back project creation when its reminder cannot be created', async () => {
    db.reminders.hook('creating', () => { throw new Error('injected reminder create failure'); });
    await expect(createProject({ name: 'پروژه آزمایشی', deadline: date(3), reminderOffsetDays: 1 }))
      .rejects.toThrow('injected reminder create failure');
    expect(await db.projects.count()).toBe(0);
    expect(await db.reminders.count()).toBe(0);
    expect(await db.activity_log.count()).toBe(0);
  });

  it('rolls back task creation when its reminder cannot be created', async () => {
    db.reminders.hook('creating', () => { throw new Error('injected reminder create failure'); });
    await expect(createTask({ title: 'تسک آزمایشی', dueDate: date(3), reminderOffsetDays: 1 }))
      .rejects.toThrow('injected reminder create failure');
    expect(await db.tasks.count()).toBe(0);
    expect(await db.reminders.count()).toBe(0);
  });

  it('rolls back an entity update when updating its existing reminder fails', async () => {
    const project = await createProject({ name: 'نام اولیه', deadline: date(3), reminderOffsetDays: 1 });
    db.reminders.hook('updating', () => { throw new Error('injected reminder update failure'); });
    await expect(updateProject(project.id, { name: 'نام جدید', deadline: date(3), reminderOffsetDays: 2 }))
      .rejects.toThrow('injected reminder update failure');
    expect((await db.projects.get(project.id))?.name).toBe('نام اولیه');
    expect((await db.reminders.toArray())[0]?.offsetDays).toBe(1);
  });
});

describe('reference validation write transactions', () => {
  it('serializes Idea creation against category deletion', async () => {
    const category = await createCategory('idea', 'دسته ایده هم‌زمان');
    const [created, deleted] = await Promise.allSettled([
      createIdea({ title: 'ایده هم‌زمان', categoryId: category.id }),
      deleteCategory(category.id),
    ]);

    if (created.status === 'fulfilled') {
      expect(deleted).toEqual({ status: 'fulfilled', value: 'archived' });
      expect((await db.ideas.get(created.value.id))?.categoryId).toBe(category.id);
      expect((await db.categories.get(category.id))?.archived).toBe(true);
    } else {
      expect(deleted).toEqual({ status: 'fulfilled', value: 'deleted' });
      expect(await db.ideas.where('title').equals('ایده هم‌زمان').count()).toBe(0);
      expect(await db.categories.get(category.id)).toBeUndefined();
    }
  });

  it('serializes Note reference updates against category deletion', async () => {
    const note = await createNote({ title: 'یادداشت برای تغییر دسته' });
    const category = await createCategory('note', 'دسته تغییر یادداشت');
    const [updated, deleted] = await Promise.allSettled([
      updateNote(note.id, { title: note.title, categoryId: category.id }),
      deleteCategory(category.id),
    ]);

    if (updated.status === 'fulfilled') {
      expect(deleted).toEqual({ status: 'fulfilled', value: 'archived' });
      expect((await db.notes.get(note.id))?.categoryId).toBe(category.id);
    } else {
      expect(deleted).toEqual({ status: 'fulfilled', value: 'deleted' });
      expect((await db.notes.get(note.id))?.categoryId).toBeNull();
      expect(await db.categories.get(category.id)).toBeUndefined();
    }
  });

  it('serializes Idea category updates against category deletion', async () => {
    const idea = await createIdea({ title: 'ایده برای تغییر دسته' });
    const category = await createCategory('idea', 'دسته تغییر ایده');
    const [updated, deleted] = await Promise.allSettled([
      updateIdea(idea.id, { title: idea.title, categoryId: category.id }),
      deleteCategory(category.id),
    ]);

    if (updated.status === 'fulfilled') {
      expect(deleted).toEqual({ status: 'fulfilled', value: 'archived' });
      expect((await db.ideas.get(idea.id))?.categoryId).toBe(category.id);
    } else {
      expect(deleted).toEqual({ status: 'fulfilled', value: 'deleted' });
      expect((await db.ideas.get(idea.id))?.categoryId).toBeNull();
    }
  });

  it('serializes AI tool creation and category deletion', async () => {
    const category = await createCategory('aiTool', 'دسته ابزار هم‌زمان');
    const [created, deleted] = await Promise.allSettled([
      createAiTool({ name: 'ابزار هم‌زمان', url: 'https://atomic-tool.example', categoryId: category.id }),
      deleteCategory(category.id),
    ]);

    if (created.status === 'fulfilled') {
      expect(deleted).toEqual({ status: 'fulfilled', value: 'archived' });
      expect((await db.ai_tools.get(created.value.id))?.categoryId).toBe(category.id);
    } else {
      expect(deleted).toEqual({ status: 'fulfilled', value: 'deleted' });
      expect((await db.ai_tools.toArray()).filter((tool) => tool.url === 'https://atomic-tool.example')).toHaveLength(0);
    }
  });

  it('serializes AI tool updates and category deletion', async () => {
    const tool = await createAiTool({ name: 'ابزار برای تغییر دسته', url: 'https://update-tool.example' });
    const category = await createCategory('aiTool', 'دسته تغییر ابزار');
    const [updated, deleted] = await Promise.allSettled([
      updateAiTool(tool.id, { name: tool.name, url: tool.url, categoryId: category.id }),
      deleteCategory(category.id),
    ]);

    if (updated.status === 'fulfilled') {
      expect(deleted).toEqual({ status: 'fulfilled', value: 'archived' });
      expect((await db.ai_tools.get(tool.id))?.categoryId).toBe(category.id);
    } else {
      expect(deleted).toEqual({ status: 'fulfilled', value: 'deleted' });
      expect((await db.ai_tools.get(tool.id))?.categoryId).toBeNull();
    }
  });

  it('prevents concurrent duplicate AI tool URLs after URL normalization', async () => {
    const results = await Promise.allSettled([
      createAiTool({ name: 'ابزار اول', url: 'example-ai-tool.com' }),
      createAiTool({ name: 'ابزار دوم', url: 'https://example-ai-tool.com/' }),
    ]);
    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
    const tools = await db.ai_tools.toArray();
    expect(tools).toHaveLength(1);
    expect(tools[0].url).toBe('https://example-ai-tool.com/');
  });

  it('serializes Growth activity creation and category deletion', async () => {
    const category = await createCategory('growth', 'دسته رشد هم‌زمان');
    const [created, deleted] = await Promise.allSettled([
      createGrowthActivity({ title: 'فعالیت هم‌زمان', categoryId: category.id, frequency: 'weekly', nextDueDate: date(2) }),
      deleteCategory(category.id),
    ]);

    if (created.status === 'fulfilled') {
      expect(deleted).toEqual({ status: 'fulfilled', value: 'archived' });
      expect((await db.growth_activities.get(created.value.id))?.categoryId).toBe(category.id);
    } else {
      expect(deleted).toEqual({ status: 'fulfilled', value: 'deleted' });
      expect(await db.growth_activities.where('title').equals('فعالیت هم‌زمان').count()).toBe(0);
    }
  });

  it('serializes Growth activity updates and category deletion', async () => {
    const activity = await createGrowthActivity({ title: 'فعالیت برای تغییر دسته', frequency: 'weekly', nextDueDate: date(2) });
    const category = await createCategory('growth', 'دسته تغییر رشد');
    const [updated, deleted] = await Promise.allSettled([
      updateGrowthActivity(activity.id, { title: activity.title, categoryId: category.id, frequency: 'weekly', nextDueDate: activity.nextDueDate }),
      deleteCategory(category.id),
    ]);

    if (updated.status === 'fulfilled') {
      expect(deleted).toEqual({ status: 'fulfilled', value: 'archived' });
      expect((await db.growth_activities.get(activity.id))?.categoryId).toBe(category.id);
    } else {
      expect(deleted).toEqual({ status: 'fulfilled', value: 'deleted' });
      expect((await db.growth_activities.get(activity.id))?.categoryId).toBeNull();
    }
  });

  it('serializes Campaign creation against channel deletion', async () => {
    const channel = await createChannel({ name: 'کانال هم‌زمان' });
    const [created, deleted] = await Promise.allSettled([
      createCampaign({ name: 'کمپین هم‌زمان', channelId: channel.id }),
      deleteChannel(channel.id),
    ]);

    if (created.status === 'fulfilled') {
      expect(deleted.status).toBe('rejected');
      expect((await db.advertising_campaigns.get(created.value.id))?.channelId).toBe(channel.id);
      expect(await db.advertising_channels.get(channel.id)).toBeTruthy();
    } else {
      expect(deleted).toEqual({ status: 'fulfilled', value: undefined });
      expect(await db.advertising_campaigns.where('name').equals('کمپین هم‌زمان').count()).toBe(0);
      expect(await db.advertising_channels.get(channel.id)).toBeUndefined();
    }
  });

  it('serializes Campaign updates against channel deletion', async () => {
    const campaign = await createCampaign({ name: 'کمپین برای تغییر کانال' });
    const channel = await createChannel({ name: 'کانال تغییر کمپین' });
    const [updated, deleted] = await Promise.allSettled([
      updateCampaign(campaign.id, { name: campaign.name, channelId: channel.id }),
      deleteChannel(channel.id),
    ]);

    if (updated.status === 'fulfilled') {
      expect(deleted.status).toBe('rejected');
      expect((await db.advertising_campaigns.get(campaign.id))?.channelId).toBe(channel.id);
      expect(await db.advertising_channels.get(channel.id)).toBeTruthy();
    } else {
      expect(deleted).toEqual({ status: 'fulfilled', value: undefined });
      expect((await db.advertising_campaigns.get(campaign.id))?.channelId).toBeNull();
      expect(await db.advertising_channels.get(channel.id)).toBeUndefined();
    }
  });

  it('serializes Transaction creation against category deletion', async () => {
    const category = await createCategory('income', 'دسته تراکنش هم‌زمان');
    const account = (await db.accounts.toArray())[0];
    const [created, deleted] = await Promise.allSettled([
      createTransaction({ type: 'income', amount: 100, date: today, accountId: account.id, categoryId: category.id }),
      deleteCategory(category.id),
    ]);

    if (created.status === 'fulfilled') {
      expect(deleted).toEqual({ status: 'fulfilled', value: 'archived' });
      expect((await db.transactions.get(created.value.id))?.categoryId).toBe(category.id);
    } else {
      expect(deleted).toEqual({ status: 'fulfilled', value: 'deleted' });
      expect(await db.transactions.count()).toBe(0);
      expect(await db.categories.get(category.id)).toBeUndefined();
    }
  });

  it('serializes Project creation against service-category deletion', async () => {
    const category = await createCategory('project', 'نوع خدمت هم‌زمان');
    const [created, deleted] = await Promise.allSettled([
      createProject({ name: 'پروژه هم‌زمان', serviceTypeId: category.id }),
      deleteCategory(category.id),
    ]);

    if (created.status === 'fulfilled') {
      expect(deleted).toEqual({ status: 'fulfilled', value: 'archived' });
      expect((await db.projects.get(created.value.id))?.serviceTypeId).toBe(category.id);
    } else {
      expect(deleted).toEqual({ status: 'fulfilled', value: 'deleted' });
      expect(await db.projects.where('name').equals('پروژه هم‌زمان').count()).toBe(0);
      expect(await db.categories.get(category.id)).toBeUndefined();
    }
  });

  it('serializes Customer creation against customer-type deletion', async () => {
    const category = await createCategory('customerType', 'نوع مشتری هم‌زمان');
    const [created, deleted] = await Promise.allSettled([
      createCustomer({ fullName: 'مشتری هم‌زمان', typeId: category.id }),
      deleteCategory(category.id),
    ]);

    if (created.status === 'fulfilled') {
      expect(deleted).toEqual({ status: 'fulfilled', value: 'archived' });
      expect((await db.customers.get(created.value.id))?.typeId).toBe(category.id);
    } else {
      expect(deleted).toEqual({ status: 'fulfilled', value: 'deleted' });
      expect(await db.customers.where('fullName').equals('مشتری هم‌زمان').count()).toBe(0);
      expect(await db.categories.get(category.id)).toBeUndefined();
    }
  });

  it('serializes Task creation against task-category deletion', async () => {
    const category = await createCategory('task', 'دسته تسک هم‌زمان');
    const [created, deleted] = await Promise.allSettled([
      createTask({ title: 'تسک هم‌زمان', categoryId: category.id }),
      deleteCategory(category.id),
    ]);

    if (created.status === 'fulfilled') {
      expect(deleted).toEqual({ status: 'fulfilled', value: 'archived' });
      expect((await db.tasks.get(created.value.id))?.categoryId).toBe(category.id);
    } else {
      expect(deleted).toEqual({ status: 'fulfilled', value: 'deleted' });
      expect((await db.tasks.toArray()).filter((task) => task.title === 'تسک هم‌زمان')).toHaveLength(0);
      expect(await db.categories.get(category.id)).toBeUndefined();
    }
  });

  it('serializes Customer source-channel updates against channel deletion', async () => {
    const customer = await createCustomer({ fullName: 'مشتری بدون کانال' });
    const channel = await createChannel({ name: 'کانال مشتری هم‌زمان' });
    const [updated, deleted] = await Promise.allSettled([
      updateCustomer(customer.id, { fullName: customer.fullName, sourceChannelId: channel.id }),
      deleteChannel(channel.id),
    ]);

    if (updated.status === 'fulfilled') {
      expect(deleted.status).toBe('rejected');
      expect((await db.customers.get(customer.id))?.sourceChannelId).toBe(channel.id);
      expect(await db.advertising_channels.get(channel.id)).toBeTruthy();
    } else {
      expect(deleted).toEqual({ status: 'fulfilled', value: undefined });
      expect((await db.customers.get(customer.id))?.sourceChannelId).toBeNull();
      expect(await db.advertising_channels.get(channel.id)).toBeUndefined();
    }
  });

  it('serializes Lead creation and source-channel updates against channel deletion', async () => {
    const channel = await createChannel({ name: 'کانال سرنخ هم‌زمان' });
    const [created, deleted] = await Promise.allSettled([
      createLead({ name: 'سرنخ هم‌زمان', sourceChannelId: channel.id }),
      deleteChannel(channel.id),
    ]);

    if (created.status === 'fulfilled') {
      expect(deleted.status).toBe('rejected');
      expect((await db.leads.get(created.value.id))?.sourceChannelId).toBe(channel.id);
      expect(await db.advertising_channels.get(channel.id)).toBeTruthy();
    } else {
      expect(deleted).toEqual({ status: 'fulfilled', value: undefined });
      expect(await db.leads.where('name').equals('سرنخ هم‌زمان').count()).toBe(0);
      expect(await db.advertising_channels.get(channel.id)).toBeUndefined();
    }

    const nextChannel = await createChannel({ name: 'کانال تغییر سرنخ' });
    const lead = await createLead({ name: 'سرنخ برای تغییر کانال' });
    const [updated, removed] = await Promise.allSettled([
      updateLead(lead.id, { name: lead.name, sourceChannelId: nextChannel.id }),
      deleteChannel(nextChannel.id),
    ]);

    if (updated.status === 'fulfilled') {
      expect(removed.status).toBe('rejected');
      expect((await db.leads.get(lead.id))?.sourceChannelId).toBe(nextChannel.id);
    } else {
      expect(removed).toEqual({ status: 'fulfilled', value: undefined });
      expect((await db.leads.get(lead.id))?.sourceChannelId).toBeNull();
    }
  });

});
