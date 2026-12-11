import { beforeEach, describe, expect, it } from 'vitest';
import type { DaftarDB } from '@/db/db';
import { addDays, todayISO } from '@/lib/dates';
import { freshDb } from '@/test/helpers';
import { convertIdeaToProject, convertIdeaToTask, createAiTool, createIdea, createNote } from '../content';
import { createInstallmentPlan, payInstallment, updateInstallmentDueDate, updateInstallmentPlan } from '../obligations';
import { createProject } from '../projects';
import { createTransaction } from '../finance';
import { createCategory, deleteCategory } from '../settings';
import { setPlanReminder } from '../reminders';

let db: DaftarDB;
const today = todayISO();
const date = (days: number) => addDays(today, days);

beforeEach(async () => {
  db = await freshDb();
});


describe('idea category transaction', () => {
  it('serializes idea creation with category deletion to prevent dangling references', async () => {
    const category = await createCategory('idea', 'دسته ایده هم‌زمان');
    const [ideaResult, deleteResult] = await Promise.allSettled([
      createIdea({ title: 'ایده هم‌زمان', categoryId: category.id }),
      deleteCategory(category.id),
    ]);

    expect(deleteResult.status).toBe('fulfilled');
    if (deleteResult.status !== 'fulfilled') throw deleteResult.reason;
    if (ideaResult.status === 'fulfilled') {
      expect(deleteResult.value).toBe('archived');
      expect((await db.categories.get(category.id))?.archived).toBe(true);
      expect((await db.ideas.get(ideaResult.value.id))?.categoryId).toBe(category.id);
    } else {
      expect(deleteResult.value).toBe('deleted');
      expect(await db.ideas.count()).toBe(0);
    }
  });
});

describe('AI tool uniqueness transaction', () => {
  it('allows only one concurrent create for the same normalized URL', async () => {
    const results = await Promise.allSettled([
      createAiTool({ name: 'ابزار اول', url: 'example-ai-tool.com' }),
      createAiTool({ name: 'ابزار دوم', url: 'https://example-ai-tool.com/' }),
    ]);

    expect(results.filter((result) => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.filter((result) => result.status === 'rejected')).toHaveLength(1);
    expect(await db.ai_tools.count()).toBe(1);
  });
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
