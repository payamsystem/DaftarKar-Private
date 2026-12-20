import { beforeEach, describe, expect, it } from 'vitest';
import type { Table } from 'dexie';
import type { DaftarDB } from '@/db/db';
import { seedDemoData } from '@/db/seed';
import { freshDb } from '@/test/helpers';
import { purge, restore, softDelete, type TrashTable } from '../trash';

type TrashFixtureRow = {
  id: string;
  deletedAt: string | null;
  workspaceId?: string | null;
};

const TRASH_TABLES = [
  'transactions',
  'obligations',
  'installment_plans',
  'customers',
  'leads',
  'follow_ups',
  'projects',
  'tasks',
  'reminders',
  'growth_activities',
  'growth_goals',
  'advertising_campaigns',
  'ideas',
  'ai_tools',
  'notes',
  'interactions',
] as const satisfies readonly TrashTable[];

let db: DaftarDB;

function store(name: TrashTable) {
  return db[name] as unknown as Table<TrashFixtureRow, string>;
}

beforeEach(async () => {
  db = await freshDb();
});

describe('trash lifecycle matrix', () => {
  it('soft-deletes, restores, and permanently purges a representative row from every trash-capable table', async () => {
    await seedDemoData(db);

    const fixtures: Array<{ table: TrashTable; id: string }> = [];
    for (const table of TRASH_TABLES) {
      const row = await store(table).toCollection().first();
      expect(row, `seed data must contain a fixture for ${table}`).toBeTruthy();
      if (!row) throw new Error(`Missing trash fixture for ${table}`);
      if (table === 'notes' && row.workspaceId) {
        throw new Error('The trash lifecycle fixture must be a local-only note');
      }
      fixtures.push({ table, id: row.id });
    }

    // Exercise every soft-delete and restore route before any parent purge can
    // intentionally cascade-delete child history or detach its foreign keys.
    for (const fixture of fixtures) {
      await softDelete(fixture.table, fixture.id);
      expect((await store(fixture.table).get(fixture.id))?.deletedAt, fixture.table).toBeTruthy();
    }

    // Financial transactions validate their linked obligation/installment plan on restore.
    // Restore those parent records first so the matrix does not depend on fixture insertion order.
    const restoreOrder = [...fixtures].sort((a, b) =>
      Number(a.table === 'transactions') - Number(b.table === 'transactions'),
    );
    for (const fixture of restoreOrder) {
      await restore(fixture.table, fixture.id);
      expect((await store(fixture.table).get(fixture.id))?.deletedAt, fixture.table).toBeNull();
    }

    for (const fixture of fixtures) {
      await softDelete(fixture.table, fixture.id);
    }

    // Parent purges may intentionally remove orphan-only follow-ups/interactions
    // before their own matrix turn; ignoreMissing makes that expected cascade explicit.
    for (const fixture of fixtures) {
      await purge(fixture.table, fixture.id, { ignoreMissing: true });
    }

    for (const fixture of fixtures) {
      expect(await store(fixture.table).get(fixture.id), fixture.table).toBeUndefined();
    }
  });
});
