import { beforeEach, describe, expect, it } from 'vitest';
import type { DaftarDB } from '@/db/db';
import { freshDb } from '@/test/helpers';
import { createAccount, createTransaction } from '../finance';
import { createObligation, createInstallmentPlan } from '../obligations';
import { addProjectNote, createProject, createTask } from '../projects';
import { createReminder } from '../reminders';
import { purge, softDelete } from '../trash';
import { todayISO } from '@/lib/dates';

let db: DaftarDB;
const today = todayISO();

beforeEach(async () => {
  db = await freshDb();
});

describe('permanent deletion relationship integrity', () => {
  it('detaches every project-owned reference and removes its reminder atomically', async () => {
    const project = await createProject({ name: 'پروژه با روابط کامل', deadline: today });
    const task = await createTask({ title: 'تسک وابسته', projectId: project.id });
    await addProjectNote(project.id, 'یادداشت وابسته');

    const obligation = await createObligation({
      direction: 'receivable',
      counterpartyName: 'طرف حساب پروژه',
      amount: 900,
      projectId: project.id,
    });
    const plan = await createInstallmentPlan({
      direction: 'payable',
      title: 'اقساط پروژه',
      counterpartyName: 'فروشنده پروژه',
      totalAmount: 600,
      count: 2,
      firstDueDate: today,
      recurrence: 'weekly',
      projectId: project.id,
    });
    const account = (await db.accounts.toArray())[0];
    const transaction = await createTransaction({
      type: 'income',
      amount: 100,
      date: today,
      accountId: account.id,
      projectId: project.id,
    });
    const reminder = await createReminder({
      title: 'یادآوری پروژه',
      date: today,
      entityType: 'project',
      entityId: project.id,
    });

    await softDelete('projects', project.id);
    await purge('projects', project.id);

    expect(await db.projects.get(project.id)).toBeUndefined();
    expect((await db.tasks.get(task.id))?.projectId).toBeNull();
    expect((await db.notes.where('projectId').equals(project.id).count())).toBe(0);
    expect((await db.obligations.get(obligation.id))?.projectId).toBeNull();
    expect((await db.installment_plans.get(plan.id))?.projectId).toBeNull();
    expect((await db.transactions.get(transaction.id))?.projectId).toBeNull();
    expect(await db.reminders.get(reminder.id)).toBeUndefined();

    const projectLogs = await db.activity_log.where('projectId').equals(project.id).count();
    expect(projectLogs).toBe(0);
  });
});
