import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DaftarDB } from '@/db/db';
import { freshDb } from '@/test/helpers';
import { SyncAccountClient, SyncApiError } from '@/auth/sync-client';
import { disableNotesSync, enableNotesSync, syncNotesOnce } from '../notes-client';

let database: DaftarDB;
beforeEach(async () => { database = await freshDb(); });
afterEach(async () => { const name = database.name; database.close(); await Dexie.delete(name); });

describe('opt-in Notes Sync gate', () => {
  it('keeps Sync disabled unless the user explicitly enables it', async () => {
    const fetcher = vi.fn();
    const account = new SyncAccountClient('https://api.example.test', {
      deviceKey: '2a45e780-35f4-4f4a-9b91-5f63bb2d9e71', platform: 'web', appVersion: '1.1.2',
    }, fetcher);
    await expect(syncNotesOnce(database, account, 'workspace-1')).rejects.toMatchObject({ code: 'sync_not_enabled' });
    expect(fetcher).not.toHaveBeenCalled();
  });

  it('persists consent state and can disable it without deleting local data', async () => {
    await database.notes.put({
      id: 'note-local', title: 'یادداشت محلی', content: 'آفلاین', categoryId: null, tags: [],
      customerId: null, projectId: null, ideaId: null, pinned: false,
      createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', deletedAt: null,
    });
    await enableNotesSync(database, 'workspace-1', 'device-1');
    expect((await database.sync_state.get('workspace-1'))?.syncEnabled).toBe(true);
    await disableNotesSync(database, 'workspace-1');
    expect((await database.sync_state.get('workspace-1'))?.syncEnabled).toBe(false);
    expect(await database.notes.get('note-local')).toBeDefined();
    expect(await database.sync_outbox.count()).toBe(0);
  });
});
