import { beforeEach, describe, expect, it } from 'vitest';
import type { DaftarDB } from '@/db/db';
import { freshDb } from '@/test/helpers';
import { todayISO } from '@/lib/dates';
import { createTransaction } from '../finance';
import { createInstallmentPlan } from '../obligations';
import { createGrowthActivity, resolveGrowthActivity } from '../growth';
import { createReminder } from '../reminders';
import { purge, softDelete } from '../trash';

let db: DaftarDB;
const today = todayISO();

beforeEach(async () => {
  db = await freshDb();
});

async function createPaidInstallmentPlan() {
  const plan = await createInstallmentPlan({
    direction: 'payable',
    title: 'طرح اقساط برای ممیزی purge',
    counterpartyName: 'فروشنده آزمایشی',
    totalAmount: 600,
    count: 2,
    firstDueDate: today,
    recurrence: 'weekly',
  });
  const installments = await db.installments.where('planId').equals(plan.id).toArray();
  expect(installments).toHaveLength(2);
  const account = (await db.accounts.toArray())[0];
  const payment = await createTransaction({
    type: 'expense',
    amount: 100,
    date: today,
    accountId: account.id,
    installmentId: installments[0].id,
  });
  const reminder = await createReminder({
    title: 'یادآوری طرح اقساط',
    date: today,
    entityType: 'installment_plan',
    entityId: plan.id,
  });
  await softDelete('installment_plans', plan.id);
  return { plan, installments, payment, reminder };
}

describe('specialized permanent purge integrity', () => {
  it('removes plan installments and reminders but preserves financial transactions detached from deleted installments', async () => {
    const { plan, installments, payment, reminder } = await createPaidInstallmentPlan();

    await purge('installment_plans', plan.id);

    expect(await db.installment_plans.get(plan.id)).toBeUndefined();
    for (const installment of installments) {
      expect(await db.installments.get(installment.id)).toBeUndefined();
    }
    const preservedPayment = await db.transactions.get(payment.id);
    expect(preservedPayment).toBeDefined();
    expect(preservedPayment?.installmentId).toBeNull();
    expect(await db.reminders.get(reminder.id)).toBeUndefined();
  });

  it('rolls back plan deletion, installment deletion, payment detachment, and reminder deletion if installment removal fails', async () => {
    const { plan, installments, payment, reminder } = await createPaidInstallmentPlan();
    const failDelete = () => {
      throw new Error('injected installment deletion failure');
    };
    db.installments.hook('deleting').subscribe(failDelete);

    try {
      await expect(purge('installment_plans', plan.id)).rejects.toThrow('injected installment deletion failure');
    } finally {
      db.installments.hook('deleting').unsubscribe(failDelete);
    }

    expect(await db.installment_plans.get(plan.id)).toBeDefined();
    for (const installment of installments) {
      expect(await db.installments.get(installment.id)).toBeDefined();
    }
    expect((await db.transactions.get(payment.id))?.installmentId).toBe(installments[0].id);
    expect(await db.reminders.get(reminder.id)).toBeDefined();
  });

  it('removes all growth occurrences and its reminder when a recycled growth activity is purged', async () => {
    const activity = await createGrowthActivity({
      title: 'فعالیت رشد برای ممیزی purge',
      frequency: 'weekly',
      nextDueDate: today,
    });
    await resolveGrowthActivity(activity.id, 'done', 'انجام شد', today);
    const occurrences = await db.growth_occurrences.where('activityId').equals(activity.id).toArray();
    expect(occurrences.length).toBeGreaterThan(0);
    const reminder = await createReminder({
      title: 'یادآوری فعالیت رشد',
      date: today,
      entityType: 'growth',
      entityId: activity.id,
    });
    await softDelete('growth_activities', activity.id);

    await purge('growth_activities', activity.id);

    expect(await db.growth_activities.get(activity.id)).toBeUndefined();
    expect(await db.growth_occurrences.where('activityId').equals(activity.id).count()).toBe(0);
    expect(await db.reminders.get(reminder.id)).toBeUndefined();
  });
});
