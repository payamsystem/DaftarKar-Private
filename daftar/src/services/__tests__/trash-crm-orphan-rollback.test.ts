import { beforeEach, describe, expect, it } from 'vitest';
import type { Table } from 'dexie';
import type { DaftarDB } from '@/db/db';
import { freshDb } from '@/test/helpers';
import { purge } from '../trash';
import type { TrashTable } from '../trash';

type ParentCase = {
  parent: Extract<TrashTable, 'customers' | 'leads'>;
  parentColumn: 'customerId' | 'leadId';
  activityLogColumn: 'customerId' | 'leadId';
  otherParentColumn: 'leadId' | 'customerId';
};

const CASES: readonly ParentCase[] = [
  {
    parent: 'customers',
    parentColumn: 'customerId',
    activityLogColumn: 'customerId',
    otherParentColumn: 'leadId',
  },
  {
    parent: 'leads',
    parentColumn: 'leadId',
    activityLogColumn: 'leadId',
    otherParentColumn: 'customerId',
  },
];

let db: DaftarDB;

beforeEach(async () => {
  db = await freshDb();
});

function store(name: keyof DaftarDB): Table<Record<string, unknown>, string> {
  return db[name] as unknown as Table<Record<string, unknown>, string>;
}

describe('CRM orphan-history purge rollback', () => {
  it.each(CASES)(
    'restores orphan-only and dual-parent history when $parent purge fails after orphan cleanup',
    async ({ parent, parentColumn, activityLogColumn, otherParentColumn }) => {
      const parentId = `rollback-crm-parent-${parent}`;
      const orphanFollowUpId = `rollback-orphan-follow-up-${parent}`;
      const dualFollowUpId = `rollback-dual-follow-up-${parent}`;
      const orphanInteractionId = `rollback-orphan-interaction-${parent}`;
      const dualInteractionId = `rollback-dual-interaction-${parent}`;
      const activityId = `rollback-activity-${parent}`;

      await store(parent).add({ id: parentId, deletedAt: new Date().toISOString() });
      await store('follow_ups').add({
        id: orphanFollowUpId,
        [parentColumn]: parentId,
        [otherParentColumn]: null,
      });
      await store('follow_ups').add({
        id: dualFollowUpId,
        [parentColumn]: parentId,
        [otherParentColumn]: `retained-${otherParentColumn}`,
      });
      await store('interactions').add({
        id: orphanInteractionId,
        [parentColumn]: parentId,
        [otherParentColumn]: null,
      });
      await store('interactions').add({
        id: dualInteractionId,
        [parentColumn]: parentId,
        [otherParentColumn]: `retained-${otherParentColumn}`,
      });
      await store('activity_log').add({
        id: activityId,
        [activityLogColumn]: parentId,
      });

      // The parent delete is the final purge write, after FK detachment and orphan-history deletion.
      // Failing here proves the entire multi-table transaction restores every earlier mutation.
      const failAfterOrphanCleanup = () => {
        throw new Error(`injected late ${parent} purge failure`);
      };
      store(parent).hook('deleting').subscribe(failAfterOrphanCleanup);

      try {
        await expect(purge(parent, parentId)).rejects.toThrow(
          `injected late ${parent} purge failure`,
        );
      } finally {
        store(parent).hook('deleting').unsubscribe(failAfterOrphanCleanup);
      }

      expect(await store(parent).get(parentId)).toBeDefined();
      expect(await store('follow_ups').get(orphanFollowUpId)).toMatchObject({
        id: orphanFollowUpId,
        [parentColumn]: parentId,
        [otherParentColumn]: null,
      });
      expect(await store('follow_ups').get(dualFollowUpId)).toMatchObject({
        id: dualFollowUpId,
        [parentColumn]: parentId,
        [otherParentColumn]: `retained-${otherParentColumn}`,
      });
      expect(await store('interactions').get(orphanInteractionId)).toMatchObject({
        id: orphanInteractionId,
        [parentColumn]: parentId,
        [otherParentColumn]: null,
      });
      expect(await store('interactions').get(dualInteractionId)).toMatchObject({
        id: dualInteractionId,
        [parentColumn]: parentId,
        [otherParentColumn]: `retained-${otherParentColumn}`,
      });
      expect((await store('activity_log').get(activityId))?.[activityLogColumn]).toBe(parentId);
    },
  );
});
