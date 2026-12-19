import Dexie from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import { DATA_TABLES, DaftarDB } from '@/db/db';

const opened: Dexie[] = [];

afterEach(async () => {
  for (const database of opened.splice(0)) {
    const name = database.name;
    database.close();
    await Dexie.delete(name);
  }
});

describe('Dexie sync schema v4', () => {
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
    expect(upgraded.verno).toBe(4);
    expect(await upgraded.sync_state.count()).toBe(0);
    expect(await upgraded.sync_outbox.count()).toBe(0);
    expect(await upgraded.sync_conflicts.count()).toBe(0);
    expect(await upgraded.sync_tombstones.count()).toBe(0);
    expect(await upgraded.sync_snapshot_staging.count()).toBe(0);
  });

  it('migrates existing Notes to local-only without assigning an account workspace', async () => {
    const name = `daftar-notes-v2-migration-${Date.now()}-${Math.random()}`;
    const legacy = new Dexie(name);
    legacy.version(1).stores({ notes: 'id, categoryId, customerId, projectId, ideaId, pinned, updatedAt, deletedAt' });
    legacy.version(2).stores({ notes: 'id, categoryId, customerId, projectId, ideaId, pinned, updatedAt, deletedAt' });
    await legacy.open();
    await legacy.table('notes').put({
      id: 'legacy-note', title: 'یادداشت قدیمی', content: 'باید محلی بماند', categoryId: null, tags: [],
      customerId: null, projectId: null, ideaId: null, pinned: false,
      createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', deletedAt: null,
    });
    legacy.close();

    const upgraded = new DaftarDB(name);
    opened.push(upgraded);
    await upgraded.open();
    expect(upgraded.verno).toBe(4);
    expect(await upgraded.notes.get('legacy-note')).toMatchObject({ workspaceId: null, title: 'یادداشت قدیمی' });
    expect(await upgraded.notes.where('workspaceId').equals('workspace-1').count()).toBe(0);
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

  it('stages snapshot pages outside business backups', async () => {
    const db = new DaftarDB(`daftar-snapshot-staging-${Date.now()}-${Math.random()}`);
    opened.push(db);
    await db.open();
    await db.sync_snapshot_staging.put({
      snapshotId: 'snapshot-1', workspaceId: 'workspace-1', entityType: 'note', entityId: 'note-1',
      revision: 1, deleted: false, payload: { title: 'staged' }, expiresAt: '2026-12-19T15:00:00.000Z',
    });
    expect(await db.sync_snapshot_staging.where('snapshotId').equals('snapshot-1').count()).toBe(1);
    expect(DATA_TABLES).not.toContain('sync_snapshot_staging' as never);
  });

  it('keeps internal sync stores out of business backups', () => {
    expect(DATA_TABLES).not.toContain('sync_state' as never);
    expect(DATA_TABLES).not.toContain('sync_outbox' as never);
    expect(DATA_TABLES).not.toContain('sync_conflicts' as never);
    expect(DATA_TABLES).not.toContain('sync_tombstones' as never);
    expect(DATA_TABLES).not.toContain('sync_snapshot_staging' as never);
  });
});
