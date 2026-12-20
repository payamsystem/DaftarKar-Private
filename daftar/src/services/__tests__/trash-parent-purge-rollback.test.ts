import { beforeEach, describe, expect, it } from 'vitest';
import type { Table } from 'dexie';
import type { DaftarDB } from '@/db/db';
import { freshDb } from '@/test/helpers';
import { purge } from '../trash';
import type { TrashTable } from '../trash';

type ReferenceCase = {
  parent: TrashTable;
  firstTable: keyof DaftarDB;
  firstColumn: string;
  failureTable: keyof DaftarDB;
  failureColumn: string;
};

const CASES: readonly ReferenceCase[] = [
  {
    parent: 'customers',
    firstTable: 'transactions',
    firstColumn: 'customerId',
    failureTable: 'obligations',
    failureColumn: 'customerId',
  },
  {
    parent: 'projects',
    firstTable: 'transactions',
    firstColumn: 'projectId',
    failureTable: 'obligations',
    failureColumn: 'projectId',
  },
  {
    parent: 'leads',
    firstTable: 'customers',
    firstColumn: 'leadId',
    failureTable: 'follow_ups',
    failureColumn: 'leadId',
  },
  {
    parent: 'advertising_campaigns',
    firstTable: 'transactions',
    firstColumn: 'campaignId',
    failureTable: 'leads',
    failureColumn: 'campaignId',
  },
  {
    parent: 'ideas',
    firstTable: 'notes',
    firstColumn: 'ideaId',
    failureTable: 'tasks',
    failureColumn: 'ideaId',
  },
];

let db: DaftarDB;

beforeEach(async () => {
  db = await freshDb();
});

function store(name: keyof DaftarDB): Table<Record<string, unknown>, string> {
  return db[name] as unknown as Table<Record<string, unknown>, string>;
}

describe('multi-table parent purge rollback matrix', () => {
  it.each(CASES)(
    'rolls back earlier FK detach when purging $parent fails at $failureTable',
    async ({ parent, firstTable, firstColumn, failureTable, failureColumn }) => {
      const parentId = `rollback-parent-${parent}`;
      const firstChildId = `rollback-first-${parent}`;
      const failingChildId = `rollback-failing-${parent}`;
      const deletedAt = new Date().toISOString();

      await store(parent).add({ id: parentId, deletedAt });
      await store(firstTable).add({ id: firstChildId, [firstColumn]: parentId });
      const failingRow: Record<string, unknown> = {
        id: failingChildId,
        [failureColumn]: parentId,
      };
      if (failureTable === 'follow_ups') {
        failingRow.customerId = null;
        failingRow.leadId = parentId;
      }
      await store(failureTable).add(failingRow);

      const failDetach = () => {
        throw new Error(`injected ${String(failureTable)} detach failure`);
      };
      store(failureTable).hook('updating').subscribe(failDetach);

      try {
        await expect(purge(parent, parentId)).rejects.toThrow(
          `injected ${String(failureTable)} detach failure`,
        );
      } finally {
        store(failureTable).hook('updating').unsubscribe(failDetach);
      }

      expect(await store(parent).get(parentId)).toBeDefined();
      expect((await store(firstTable).get(firstChildId))?.[firstColumn]).toBe(parentId);
      expect((await store(failureTable).get(failingChildId))?.[failureColumn]).toBe(parentId);
    },
  );
});
