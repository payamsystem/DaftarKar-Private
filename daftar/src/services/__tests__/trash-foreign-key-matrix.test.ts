import { beforeEach, describe, expect, it } from 'vitest';
import type { Table } from 'dexie';
import type { DaftarDB } from '@/db/db';
import { freshDb } from '@/test/helpers';
import { purge, type TrashTable } from '../trash';

type Reference = readonly [keyof DaftarDB, string];
type ReferenceCase = {
  parent: TrashTable;
  references: readonly Reference[];
};

// Keep this expected relationship list independent from trash.ts REFERENCES.
// A change to the implementation map must not silently erase the test oracle.
const FK_CASES: readonly ReferenceCase[] = [
  {
    parent: 'customers',
    references: [
      ['transactions', 'customerId'],
      ['obligations', 'customerId'],
      ['installment_plans', 'customerId'],
      ['projects', 'customerId'],
      ['tasks', 'customerId'],
      ['notes', 'customerId'],
      ['follow_ups', 'customerId'],
      ['interactions', 'customerId'],
      ['activity_log', 'customerId'],
      ['leads', 'convertedCustomerId'],
    ],
  },
  {
    parent: 'projects',
    references: [
      ['transactions', 'projectId'],
      ['obligations', 'projectId'],
      ['installment_plans', 'projectId'],
      ['tasks', 'projectId'],
      ['notes', 'projectId'],
      ['ideas', 'projectId'],
      ['activity_log', 'projectId'],
    ],
  },
  {
    parent: 'leads',
    references: [
      ['customers', 'leadId'],
      ['follow_ups', 'leadId'],
      ['interactions', 'leadId'],
      ['activity_log', 'leadId'],
    ],
  },
  { parent: 'obligations', references: [['transactions', 'obligationId']] },
  {
    parent: 'advertising_campaigns',
    references: [
      ['transactions', 'campaignId'],
      ['leads', 'campaignId'],
      ['customers', 'campaignId'],
    ],
  },
  {
    parent: 'ideas',
    references: [
      ['notes', 'ideaId'],
      ['tasks', 'ideaId'],
    ],
  },
  { parent: 'tasks', references: [['ideas', 'taskId']] },
];

let db: DaftarDB;

beforeEach(async () => {
  db = await freshDb();
});

function store(name: keyof DaftarDB): Table<Record<string, unknown>, string> {
  return db[name] as unknown as Table<Record<string, unknown>, string>;
}

describe('permanent purge foreign-key matrix', () => {
  it.each(FK_CASES)('detaches or removes every declared reference from $parent', async ({ parent, references }) => {
    const parentId = `purge-parent-${parent}`;
    const timestamp = new Date().toISOString();
    await store(parent).add({ id: parentId, deletedAt: timestamp });

    const children: Array<{ table: keyof DaftarDB; column: string; id: string; orphanDeleted: boolean }> = [];
    for (const [tableName, column] of references) {
      const id = `purge-child-${parent}-${String(tableName)}-${column}`;
      const row: Record<string, unknown> = { id, [column]: parentId };
      if (tableName === 'follow_ups' || tableName === 'interactions') {
        row.customerId ??= null;
        row.leadId ??= null;
      }
      await store(tableName).add(row);
      children.push({
        table: tableName,
        column,
        id,
        orphanDeleted: tableName === 'follow_ups' || tableName === 'interactions',
      });
    }

    await purge(parent, parentId);

    expect(await store(parent).get(parentId)).toBeUndefined();
    for (const child of children) {
      const row = await store(child.table).get(child.id);
      if (child.orphanDeleted) {
        // A follow-up/interaction with only the purged parent is orphan-only
        // history and is intentionally removed by the Trash contract.
        expect(row, `${String(child.table)}.${child.column}`).toBeUndefined();
      } else {
        expect(row?.[child.column], `${String(child.table)}.${child.column}`).toBeNull();
      }
    }
  });
});
