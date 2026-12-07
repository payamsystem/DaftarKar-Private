import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import { DATA_TABLES, DaftarDB, DB_SCHEMA_VERSION } from '@/db/db';

const opened: Dexie[] = [];

afterEach(async () => {
  for (const database of opened.splice(0)) {
    const name = database.name;
    database.close();
    await Dexie.delete(name);
  }
});

describe('Dexie sync schema v2', () => {
  it('upgrades a version-1 database without losing existing business rows', async () => {
    const name = `daftar-sync-migration-${Date.now()}-${Math.random()}`;
    const legacy = new Dexie(name);
    legacy.version(1).stores({ accounts: 'id' });
    await legacy.open();
    await legacy.table('accounts').put({ id: 'account-1', name: 'حساب قدیمی' });
    legacy.close();

    const upgraded = new DaftarDB(name);
    opened.push(upgraded);
    await upgraded.open();

    expect(await upgraded.accounts.get('account-1')).toMatchObject({
      id: 'account-1',
      name: 'حساب قدیمی',
    });
    expect(upgraded.verno).toBe(2);
    expect(await upgraded.sync_state.count()).toBe(0);
    expect(await upgraded.sync_outbox.count()).toBe(0);
    expect(await upgraded.sync_conflicts.count()).toBe(0);
    expect(await upgraded.sync_tombstones.count()).toBe(0);
  });

  it('stores local sync metadata and enforces one tombstone per workspace entity', async () => {
    const db = new DaftarDB(`daftar-sync-records-${Date.now()}-${Math.random()}`);
    opened.push(db);
    await db.open();

    await db.sync_state.put({
      id: 'local',
      workspaceId: null,
      deviceId: 'device-1',
      cursor: null,
      protocolVersion: 1,
      lastSuccessfulSyncAt: null,
      createdAt: '2026-12-07T00:00:00.000Z',
      updatedAt: '2026-12-07T00:00:00.000Z',
    });
    await db.sync_outbox.add({
      id: 'operation-1',
      workspaceId: 'workspace-1',
      command: 'note.create',
      entityType: 'note',
      entityId: 'note-1',
      payload: { title: 'یادداشت' },
      baseRevisions: {},
      dependencies: [],
      status: 'pending',
      attempts: 0,
      nextAttemptAt: null,
      lastErrorCode: null,
      createdAt: '2026-12-07T00:00:00.000Z',
      updatedAt: '2026-12-07T00:00:00.000Z',
    });
    const tombstone = {
      id: 'tombstone-1',
      workspaceId: 'workspace-1',
      entityType: 'note',
      entityId: 'note-1',
      deletedAt: '2026-12-07T00:00:00.000Z',
      baseRevision: null,
      serverRevision: null,
      acknowledgedAt: null,
    };
    await db.sync_tombstones.add(tombstone);

    expect(await db.sync_state.get('local')).toMatchObject({ deviceId: 'device-1' });
    expect(
      await db.sync_outbox
        .where('[workspaceId+status+createdAt]')
        .equals(['workspace-1', 'pending', '2026-12-07T00:00:00.000Z'])
        .count(),
    ).toBe(1);
    await expect(db.sync_tombstones.add({ ...tombstone, id: 'tombstone-2' })).rejects.toMatchObject({
      name: 'ConstraintError',
    });
  });

  it('keeps internal sync stores out of business backups', () => {
    expect(DB_SCHEMA_VERSION).toBe(1);
    expect(DATA_TABLES).not.toContain('sync_state' as never);
    expect(DATA_TABLES).not.toContain('sync_outbox' as never);
    expect(DATA_TABLES).not.toContain('sync_conflicts' as never);
    expect(DATA_TABLES).not.toContain('sync_tombstones' as never);
  });
});
