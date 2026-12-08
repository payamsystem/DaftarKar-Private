import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { DaftarDB } from '@/db/db';
import { freshDb } from '@/test/helpers';
import { executeLocalCommand } from '../commands';

let database: DaftarDB;

beforeEach(async () => {
  database = await freshDb();
});

afterEach(async () => {
  const name = database.name;
  database.close();
  await Dexie.delete(name);
});

function note(id: string) {
  const timestamp = '2026-12-08T00:00:00.000Z';
  return {
    id,
    title: 'یادداشت آزمایشی',
    content: 'متن',
    categoryId: null,
    tags: [],
    customerId: null,
    projectId: null,
    ideaId: null,
    pinned: false,
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null,
  };
}

function commandInput(operationId = 'operation-1') {
  return {
    database,
    tables: [database.notes],
    workspaceId: 'workspace-1',
    command: 'note.create',
    entityType: 'note',
    entityId: 'note-1',
    payload: { title: 'یادداشت آزمایشی', tags: ['sync', 'offline'] },
    baseRevisions: { note: 0 },
    dependencies: ['operation-parent'],
    operationId,
  };
}

describe('atomic local Sync commands', () => {
  it('commits the business row and Outbox operation in one transaction', async () => {
    const input = commandInput();
    const result = await executeLocalCommand({
      ...input,
      mutate: async (transaction) => {
        await transaction.table('notes').add(note('note-1'));
        return 'saved';
      },
    });

    expect(result).toBe('saved');
    expect(await database.notes.get('note-1')).toMatchObject({ title: 'یادداشت آزمایشی' });
    expect(await database.sync_outbox.get('operation-1')).toMatchObject({
      workspaceId: 'workspace-1',
      command: 'note.create',
      entityType: 'note',
      entityId: 'note-1',
      payload: { title: 'یادداشت آزمایشی', tags: ['sync', 'offline'] },
      baseRevisions: { note: 0 },
      dependencies: ['operation-parent'],
      status: 'pending',
      attempts: 0,
    });
  });

  it('rolls back the business mutation when the callback fails', async () => {
    await expect(
      executeLocalCommand({
        ...commandInput(),
        mutate: async (transaction) => {
          await transaction.table('notes').add(note('note-1'));
          throw new Error('simulated mutation failure');
        },
      }),
    ).rejects.toThrow('simulated mutation failure');

    expect(await database.notes.get('note-1')).toBeUndefined();
    expect(await database.sync_outbox.count()).toBe(0);
  });

  it('rolls back a second business mutation when its operation ID already exists', async () => {
    const input = commandInput();
    await executeLocalCommand({
      ...input,
      mutate: async (transaction) => {
        await transaction.table('notes').add(note('note-1'));
      },
    });

    await expect(
      executeLocalCommand({
        ...input,
        entityId: 'note-2',
        mutate: async (transaction) => {
          await transaction.table('notes').add(note('note-2'));
        },
      }),
    ).rejects.toMatchObject({ name: 'ConstraintError' });

    expect(await database.notes.get('note-1')).toBeDefined();
    expect(await database.notes.get('note-2')).toBeUndefined();
    expect(await database.sync_outbox.count()).toBe(1);
  });

  it('rejects non-JSON payload values before opening a transaction', async () => {
    const circular: Record<string, unknown> = {};
    circular.self = circular;

    await expect(
      executeLocalCommand({
        ...commandInput(),
        payload: circular,
        mutate: async () => 'should not run',
      }),
    ).rejects.toThrow('circular');

    expect(await database.sync_outbox.count()).toBe(0);
  });

  it('rejects invalid base revisions and duplicate dependencies', async () => {
    await expect(
      executeLocalCommand({
        ...commandInput(),
        baseRevisions: { note: -1 },
        mutate: async () => 'should not run',
      }),
    ).rejects.toThrow('Base revisions');

    await expect(
      executeLocalCommand({
        ...commandInput(),
        dependencies: ['same-operation', 'same-operation'],
        mutate: async () => 'should not run',
      }),
    ).rejects.toThrow('Dependencies');

    expect(await database.sync_outbox.count()).toBe(0);
  });
});
