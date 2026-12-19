import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DaftarDB } from '@/db/db';
import { freshDb } from '@/test/helpers';
import { SyncAccountClient } from '@/auth/sync-client';

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
}
const session = { user: { id: 'user-1', email: 'user@example.test' }, workspace: { id: 'workspace-1', name: 'دفترکار' }, device_id: 'device-1', access_token: 'access-1', refresh_token: 'refresh-1', expires_in: 900 };
import { disableNotesSync, enableNotesSync, previewNotesBootstrap, queueNotesBootstrap, resolveNoteConflict, syncNotesOnce } from '../notes-client';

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

  it('uses the newly accepted server revision for later queued edits', async () => {
    await enableNotesSync(database, 'workspace-1', 'device-1');
    await database.notes.put({
      id: 'note-seq', title: 'نسخه دوم', content: 'آخرین متن', categoryId: null, tags: [],
      customerId: null, projectId: null, ideaId: null, pinned: false,
      createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-03T00:00:00.000Z', deletedAt: null, serverRevision: 0,
    });
    const base = {
      workspaceId: 'workspace-1', entityType: 'note', entityId: 'note-seq', baseRevisions: { note: 0 },
      dependencies: [], status: 'pending' as const, attempts: 0, nextAttemptAt: null, lastErrorCode: null,
    };
    await database.sync_outbox.bulkAdd([
      { ...base, id: 'op-create', command: 'note.create', payload: { note: { id: 'note-seq', title: 'نسخه اول', content: 'متن اول', categoryId: null, tags: [], customerId: null, projectId: null, ideaId: null, pinned: false, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', deletedAt: null } }, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z' },
      { ...base, id: 'op-update', command: 'note.update', payload: { note: { id: 'note-seq', title: 'نسخه دوم', content: 'آخرین متن', categoryId: null, tags: [], customerId: null, projectId: null, ideaId: null, pinned: false, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-03T00:00:00.000Z', deletedAt: null } }, createdAt: '2026-12-03T00:00:00.000Z', updatedAt: '2026-12-03T00:00:00.000Z' },
    ]);
    const fetcher = vi.fn()
      .mockResolvedValueOnce(jsonResponse(session))
      .mockResolvedValueOnce(jsonResponse({ status: 'accepted', revision: 1 }))
      .mockResolvedValueOnce(jsonResponse({ status: 'accepted', revision: 2 }))
      .mockResolvedValueOnce(jsonResponse({ changes: [], next_cursor: 0, has_more: false }));
    const account = new SyncAccountClient('https://api.example.test', {
      deviceKey: '2a45e780-35f4-4f4a-9b91-5f63bb2d9e71', platform: 'web', appVersion: '1.1.2',
    }, fetcher);
    await account.login('user@example.test', 'a sufficiently long password');
    await syncNotesOnce(database, account, 'workspace-1');
    const pushes = fetcher.mock.calls.filter(([url]) => String(url).includes('/api/v1/sync/push'));
    expect(pushes.map(([, init]) => JSON.parse(String(init?.body)).base_revision)).toEqual([0, 1]);
    expect((await database.notes.get('note-seq'))?.serverRevision).toBe(2);
    expect(await database.sync_outbox.count()).toBe(0);
  });


  it('rebases the latest local note as one fresh operation when keeping local conflict data', async () => {
    await enableNotesSync(database, 'workspace-1', 'device-1');
    await database.notes.put({
      id: 'note-keep', title: 'آخرین نسخه محلی', content: 'متن جدیدتر', categoryId: null, tags: ['محلی'],
      customerId: null, projectId: null, ideaId: null, pinned: true,
      createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-05T00:00:00.000Z', deletedAt: null, serverRevision: 1,
    });
    await database.sync_outbox.bulkAdd([
      { id: 'op-old-1', workspaceId: 'workspace-1', command: 'note.update', entityType: 'note', entityId: 'note-keep',
        payload: { note: { title: 'نسخه قبلی' } }, baseRevisions: { note: 1 }, dependencies: [], status: 'blocked',
        attempts: 0, nextAttemptAt: null, lastErrorCode: 'conflict', createdAt: '2026-12-04T00:00:00.000Z', updatedAt: '2026-12-04T00:00:00.000Z' },
      { id: 'op-old-2', workspaceId: 'workspace-1', command: 'note.update', entityType: 'note', entityId: 'note-keep',
        payload: { note: { title: 'نسخه میانی' } }, baseRevisions: { note: 1 }, dependencies: [], status: 'pending',
        attempts: 0, nextAttemptAt: null, lastErrorCode: null, createdAt: '2026-12-05T00:00:00.000Z', updatedAt: '2026-12-05T00:00:00.000Z' },
    ]);
    await database.sync_conflicts.add({
      id: 'conflict-keep', workspaceId: 'workspace-1', operationId: 'op-old-1', entityType: 'note', entityId: 'note-keep',
      baseRevision: 1, localSnapshot: { title: 'نسخه قدیمی' },
      remoteSnapshot: { title: 'نسخه سرور', content: 'remote', category_id: null, tags: [], customer_id: null,
        project_id: null, idea_id: null, pinned: false, created_at: '2026-12-01T00:00:00.000Z',
        updated_at: '2026-12-06T00:00:00.000Z', deleted_at: null, serverRevision: 3 },
      reason: 'server_revision_conflict', createdAt: '2026-12-06T00:00:00.000Z', resolvedAt: null,
    });

    const result = await resolveNoteConflict(database, 'conflict-keep', 'keep_local');
    const queued = await database.sync_outbox.toArray();
    expect(result).toMatchObject({ entityId: 'note-keep', serverRevision: 3, queuedLocalUpdate: true });
    expect(queued).toHaveLength(1);
    expect(queued[0]).toMatchObject({ command: 'note.update', entityId: 'note-keep', status: 'pending', baseRevisions: { note: 3 } });
    expect(queued[0].payload.note).toMatchObject({ title: 'آخرین نسخه محلی', content: 'متن جدیدتر', tags: ['محلی'], pinned: true });
    expect((await database.notes.get('note-keep'))?.serverRevision).toBe(3);
    expect((await database.sync_conflicts.get('conflict-keep'))?.resolvedAt).toBeTruthy();
  });

  it('applies the remote snapshot and discards queued local operations when choosing remote', async () => {
    await enableNotesSync(database, 'workspace-1', 'device-1');
    await database.notes.put({
      id: 'note-remote', title: 'نسخه محلی', content: 'local', categoryId: null, tags: [], customerId: null,
      projectId: null, ideaId: null, pinned: false, createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-02T00:00:00.000Z', deletedAt: null, serverRevision: 1,
    });
    await database.sync_outbox.add({
      id: 'op-remote', workspaceId: 'workspace-1', command: 'note.update', entityType: 'note', entityId: 'note-remote',
      payload: { note: { title: 'نسخه محلی' } }, baseRevisions: { note: 1 }, dependencies: [], status: 'blocked',
      attempts: 0, nextAttemptAt: null, lastErrorCode: 'conflict', createdAt: '2026-12-03T00:00:00.000Z',
      updatedAt: '2026-12-03T00:00:00.000Z',
    });
    await database.sync_conflicts.add({
      id: 'conflict-remote', workspaceId: 'workspace-1', operationId: 'op-remote', entityType: 'note', entityId: 'note-remote',
      baseRevision: 1, localSnapshot: { title: 'نسخه محلی' },
      remoteSnapshot: { title: 'نسخه سرور', content: 'remote', category_id: null, tags: ['سرور'], customer_id: null,
        project_id: null, idea_id: null, pinned: true, created_at: '2026-12-01T00:00:00.000Z',
        updated_at: '2026-12-04T00:00:00.000Z', deleted_at: null, serverRevision: 2 },
      reason: 'server_revision_conflict', createdAt: '2026-12-04T00:00:00.000Z', resolvedAt: null,
    });

    const result = await resolveNoteConflict(database, 'conflict-remote', 'use_remote');
    expect(result.queuedLocalUpdate).toBe(false);
    expect(await database.sync_outbox.count()).toBe(0);
    expect(await database.notes.get('note-remote')).toMatchObject({ title: 'نسخه سرور', content: 'remote', tags: ['سرور'], pinned: true, serverRevision: 2 });
    expect((await database.sync_conflicts.get('conflict-remote'))?.resolvedAt).toBeTruthy();
  });

  it('refuses to resolve a conflict until its remote snapshot has been pulled', async () => {
    await enableNotesSync(database, 'workspace-1', 'device-1');
    await database.sync_conflicts.add({
      id: 'conflict-incomplete', workspaceId: 'workspace-1', operationId: 'op-missing', entityType: 'note', entityId: 'note-missing',
      baseRevision: 1, localSnapshot: { title: 'local' }, remoteSnapshot: {},
      reason: 'server_revision_conflict', createdAt: '2026-12-04T00:00:00.000Z', resolvedAt: null,
    });
    await expect(resolveNoteConflict(database, 'conflict-incomplete', 'keep_local')).rejects.toMatchObject({
      status: 409, code: 'remote_snapshot_unavailable',
    });
    expect((await database.sync_conflicts.get('conflict-incomplete'))?.resolvedAt).toBeNull();
  });

  it('captures a remote change that races with a local edit during Pull before advancing the cursor', async () => {
    await enableNotesSync(database, 'workspace-1', 'device-1');
    await database.notes.put({
      id: 'note-race', title: 'نسخه محلی تازه', content: 'ویرایش هم‌زمان', categoryId: null, tags: [], customerId: null,
      projectId: null, ideaId: null, pinned: false, createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-07T00:00:00.000Z', deletedAt: null, serverRevision: 1,
    });
    const fetcher = vi.fn()
      .mockResolvedValueOnce(jsonResponse(session))
      .mockImplementationOnce(async (url: RequestInfo | URL) => {
        expect(String(url)).toContain('/api/v1/sync/pull');
        // Simulate an edit arriving after the initial Outbox snapshot but before Pull applies its page.
        await database.sync_outbox.add({
          id: 'op-race', workspaceId: 'workspace-1', command: 'note.update', entityType: 'note', entityId: 'note-race',
          payload: { note: { id: 'note-race', title: 'نسخه محلی تازه', content: 'ویرایش هم‌زمان', categoryId: null,
            tags: [], customerId: null, projectId: null, ideaId: null, pinned: false,
            createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-07T00:00:00.000Z', deletedAt: null } },
          baseRevisions: { note: 1 }, dependencies: [], status: 'pending', attempts: 0, nextAttemptAt: null,
          lastErrorCode: null, createdAt: '2026-12-07T00:00:00.000Z', updatedAt: '2026-12-07T00:00:00.000Z',
        });
        return jsonResponse({ changes: [{
          sequence: 4, operation_id: 'remote-race', change: { entity_type: 'note', entity_id: 'note-race', revision: 2,
            deleted: false, payload: { id: 'note-race', title: 'نسخه سرور جدید', content: 'remote change',
              category_id: null, tags: [], customer_id: null, project_id: null, idea_id: null, pinned: false,
              created_at: '2026-12-01T00:00:00.000Z', updated_at: '2026-12-08T00:00:00.000Z', deleted_at: null } },
        }], next_cursor: 4, has_more: false });
      });
    const account = new SyncAccountClient('https://api.example.test', {
      deviceKey: '2a45e780-35f4-4f4a-9b91-5f63bb2d9e71', platform: 'web', appVersion: '1.1.2',
    }, fetcher);
    await account.login('user@example.test', 'a sufficiently long password');
    await syncNotesOnce(database, account, 'workspace-1');

    expect((await database.notes.get('note-race'))?.title).toBe('نسخه محلی تازه');
    expect((await database.sync_outbox.get('op-race'))?.status).toBe('blocked');
    const conflict = await database.sync_conflicts.where('operationId').equals('op-race').first();
    expect(conflict?.remoteSnapshot).toMatchObject({ title: 'نسخه سرور جدید', serverRevision: 2 });
    expect((await database.sync_state.get('workspace-1'))?.cursor).toBe('4');
  });

  it('does not overwrite a local note when its pending operation conflicts during Pull', async () => {
    await enableNotesSync(database, 'workspace-1', 'device-1');
    await database.notes.put({
      id: 'note-conflict', title: 'نسخه محلی', content: 'ویرایش محلی', categoryId: null, tags: [],
      customerId: null, projectId: null, ideaId: null, pinned: false,
      createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-03T00:00:00.000Z', deletedAt: null, serverRevision: 1,
    });
    await database.sync_outbox.add({
      id: 'op-conflict', workspaceId: 'workspace-1', command: 'note.update', entityType: 'note', entityId: 'note-conflict',
      payload: { note: { id: 'note-conflict', title: 'نسخه محلی', content: 'ویرایش محلی', categoryId: null, tags: [], customerId: null, projectId: null, ideaId: null, pinned: false, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-03T00:00:00.000Z', deletedAt: null } },
      baseRevisions: { note: 1 }, dependencies: [], status: 'pending', attempts: 0, nextAttemptAt: null, lastErrorCode: null,
      createdAt: '2026-12-03T00:00:00.000Z', updatedAt: '2026-12-03T00:00:00.000Z',
    });
    const fetcher = vi.fn()
      .mockResolvedValueOnce(jsonResponse(session))
      .mockResolvedValueOnce(jsonResponse({ status: 'conflict', conflict_id: 'conflict-1', server_revision: 2 }))
      .mockResolvedValueOnce(jsonResponse({ changes: [{
        sequence: 3, operation_id: 'remote-op', change: { entity_type: 'note', entity_id: 'note-conflict', revision: 2, deleted: false,
          payload: { id: 'note-conflict', title: 'نسخه سرور', content: 'متن سرور', category_id: null, tags: [], customer_id: null, project_id: null, idea_id: null, pinned: false, created_at: '2026-12-01T00:00:00.000Z', updated_at: '2026-12-04T00:00:00.000Z', deleted_at: null } },
      }], next_cursor: 3, has_more: false }));
    const account = new SyncAccountClient('https://api.example.test', {
      deviceKey: '2a45e780-35f4-4f4a-9b91-5f63bb2d9e71', platform: 'web', appVersion: '1.1.2',
    }, fetcher);
    await account.login('user@example.test', 'a sufficiently long password');
    await syncNotesOnce(database, account, 'workspace-1');
    expect((await database.notes.get('note-conflict'))?.title).toBe('نسخه محلی');
    expect((await database.sync_outbox.get('op-conflict'))?.status).toBe('blocked');
    expect((await database.sync_conflicts.get('conflict-1'))?.remoteSnapshot).toMatchObject({ title: 'نسخه سرور', serverRevision: 2 });
    expect((await database.sync_state.get('workspace-1'))?.cursor).toBe('3');
  });

  it('recovers a stale cursor from a complete snapshot without overwriting local or foreign Notes', async () => {
    await enableNotesSync(database, 'workspace-1', 'device-1');
    await database.notes.bulkPut([
      { id: 'local-collision', workspaceId: null, title: 'یادداشت فقط محلی', content: 'حفظ شود', categoryId: null, tags: [], customerId: null, projectId: null, ideaId: null, pinned: false, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', deletedAt: null, serverRevision: 0 },
      { id: 'foreign-note', workspaceId: 'workspace-2', title: 'یادداشت فضای دیگر', content: 'حفظ شود', categoryId: null, tags: [], customerId: null, projectId: null, ideaId: null, pinned: false, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', deletedAt: null, serverRevision: 1 },
      { id: 'pending-note', workspaceId: 'workspace-1', title: 'ویرایش محلی در صف', content: 'حفظ شود', categoryId: null, tags: [], customerId: null, projectId: null, ideaId: null, pinned: false, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', deletedAt: null, serverRevision: 0 },
    ]);
    await database.sync_outbox.bulkAdd([
      { id: 'pending-op', workspaceId: 'workspace-1', command: 'note.update', entityType: 'note', entityId: 'pending-note', payload: { note: { title: 'ویرایش محلی در صف', content: 'حفظ شود', tags: [], pinned: false } }, baseRevisions: { note: 0 }, dependencies: [], status: 'pending', attempts: 0, nextAttemptAt: null, lastErrorCode: null, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z' },
      { id: 'pending-blocker', workspaceId: 'workspace-1', command: 'note.update', entityType: 'note', entityId: 'pending-note', payload: { note: { title: 'ویرایش محلی در صف', content: 'حفظ شود', tags: [], pinned: false } }, baseRevisions: { note: 0 }, dependencies: [], status: 'blocked', attempts: 0, nextAttemptAt: null, lastErrorCode: 'previous_conflict', createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z' },
    ]);
    const remote = (id: string, title: string) => ({
      entity_type: 'note', entity_id: id, revision: 1, deleted: false,
      payload: { title, content: 'از سرور', category_id: null, tags: ['سرور'], customer_id: null,
        project_id: null, idea_id: null, pinned: false, created_at: '2026-12-01T00:00:00.000Z',
        updated_at: '2026-12-02T00:00:00.000Z', deleted_at: null },
    });
    const fetcher = vi.fn()
      .mockResolvedValueOnce(jsonResponse(session))
      .mockResolvedValueOnce(jsonResponse({ error: 'resync_required' }, 409))
      .mockResolvedValueOnce(jsonResponse({ snapshot_id: 'snapshot-1', high_water_sequence: 10, record_count: 4, expires_at: '2026-12-19T15:00:00Z' }, 201))
      .mockResolvedValueOnce(jsonResponse({
        snapshot_id: 'snapshot-1', high_water_sequence: 10, record_count: 4,
        records: [
          remote('remote-note', 'یادداشت دوردست'),
          remote('local-collision', 'نسخه سرور با شناسه محلی'),
          remote('foreign-note', 'نسخه سرور با شناسه فضای دیگر'),
          remote('pending-note', 'نسخه سرور در تعارض'),
        ],
        next_offset: 4, has_more: false,
      }))
      .mockResolvedValueOnce(jsonResponse({ closed: true }))
      .mockResolvedValueOnce(jsonResponse({ changes: [], next_cursor: 10, has_more: false }));
    const account = new SyncAccountClient('https://api.example.test', {
      deviceKey: '2a45e780-35f4-4f4a-9b91-5f63bb2d9e71', platform: 'web', appVersion: '1.1.2',
    }, fetcher);
    await account.login('user@example.test', 'a sufficiently long password');
    const result = await syncNotesOnce(database, account, 'workspace-1');

    expect(result).toMatchObject({ pushed: 0, pulled: 1 });
    expect((await database.sync_state.get('workspace-1'))?.cursor).toBe('10');
    expect(await database.notes.get('remote-note')).toMatchObject({ title: 'یادداشت دوردست', workspaceId: 'workspace-1', serverRevision: 1 });
    expect(await database.notes.get('local-collision')).toMatchObject({ title: 'یادداشت فقط محلی', workspaceId: null });
    expect(await database.notes.get('foreign-note')).toMatchObject({ title: 'یادداشت فضای دیگر', workspaceId: 'workspace-2' });
    expect(await database.notes.get('pending-note')).toMatchObject({ title: 'ویرایش محلی در صف', workspaceId: 'workspace-1' });
    expect(await database.sync_outbox.get('pending-op')).toMatchObject({ status: 'pending' });
    expect(await database.sync_outbox.get('pending-blocker')).toMatchObject({ status: 'blocked' });
    const conflicts = await database.sync_conflicts.toArray();
    expect(conflicts).toHaveLength(3);
    expect(conflicts.map((item) => item.reason)).toContain('note_workspace_scope_collision');
    expect(conflicts.map((item) => item.reason)).toContain('remote_change_while_local_pending');
    expect(fetcher.mock.calls.some(([url, init]) => String(url).includes('/api/v1/sync/push') && init?.method === 'POST')).toBe(false);
    expect(fetcher.mock.calls.some(([url, init]) => String(url).includes('/api/v1/sync/snapshot') && init?.method === 'DELETE')).toBe(true);
  });

  it('leaves local Notes and cursor untouched when a snapshot page is incomplete or malformed', async () => {
    await enableNotesSync(database, 'workspace-1', 'device-1');
    await database.notes.put({
      id: 'must-survive', workspaceId: 'workspace-1', title: 'محلی', content: 'نباید تغییر کند',
      categoryId: null, tags: [], customerId: null, projectId: null, ideaId: null, pinned: false,
      createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', deletedAt: null, serverRevision: 1,
    });
    const fetcher = vi.fn()
      .mockResolvedValueOnce(jsonResponse(session))
      .mockResolvedValueOnce(jsonResponse({ error: 'resync_required' }, 409))
      .mockResolvedValueOnce(jsonResponse({ snapshot_id: 'snapshot-bad', high_water_sequence: 8, record_count: 1, expires_at: '2026-12-19T15:00:00Z' }, 201))
      .mockResolvedValueOnce(jsonResponse({
        snapshot_id: 'snapshot-bad', high_water_sequence: 8, record_count: 1,
        records: [{ entity_type: 'note', entity_id: 'remote-bad', revision: 0, deleted: false, payload: {} }],
        next_offset: 1, has_more: false,
      }))
      .mockResolvedValueOnce(jsonResponse({ closed: true }));
    const account = new SyncAccountClient('https://api.example.test', {
      deviceKey: '2a45e780-35f4-4f4a-9b91-5f63bb2d9e71', platform: 'web', appVersion: '1.1.2',
    }, fetcher);
    await account.login('user@example.test', 'a sufficiently long password');
    await expect(syncNotesOnce(database, account, 'workspace-1')).rejects.toThrow('Invalid Sync snapshot record.');
    expect((await database.sync_state.get('workspace-1'))?.cursor).toBe('0');
    expect(await database.notes.get('must-survive')).toMatchObject({ title: 'محلی', content: 'نباید تغییر کند' });
    expect(await database.notes.get('remote-bad')).toBeUndefined();
    expect(fetcher.mock.calls.some(([url, init]) => String(url).includes('/api/v1/sync/snapshot') && init?.method === 'DELETE')).toBe(true);
  });

  it('blocks an Outbox operation before network Push when the Note belongs to another workspace', async () => {
    await enableNotesSync(database, 'workspace-1', 'device-1');
    await database.notes.put({
      id: 'foreign-push', workspaceId: 'workspace-2', title: 'یادداشت فضای دوم', content: 'نباید به الف ارسال شود',
      categoryId: null, tags: [], customerId: null, projectId: null, ideaId: null, pinned: false,
      createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', deletedAt: null,
    });
    await database.sync_outbox.add({
      id: 'foreign-op', workspaceId: 'workspace-1', command: 'note.update', entityType: 'note', entityId: 'foreign-push',
      payload: { note: { title: 'محتوای محرمانه' } }, baseRevisions: { note: 0 }, dependencies: [],
      status: 'pending', attempts: 0, nextAttemptAt: null, lastErrorCode: null,
      createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z',
    });
    const fetcher = vi.fn()
      .mockResolvedValueOnce(jsonResponse(session))
      .mockResolvedValueOnce(jsonResponse({ changes: [], next_cursor: 0, has_more: false }));
    const account = new SyncAccountClient('https://api.example.test', {
      deviceKey: '2a45e780-35f4-4f4a-9b91-5f63bb2d9e71', platform: 'web', appVersion: '1.1.2',
    }, fetcher);
    await account.login('user@example.test', 'a sufficiently long password');
    await syncNotesOnce(database, account, 'workspace-1');

    expect(fetcher.mock.calls.some(([url]) => String(url).includes('/api/v1/sync/push'))).toBe(false);
    expect(await database.sync_outbox.get('foreign-op')).toMatchObject({ status: 'blocked', lastErrorCode: 'workspace_scope_mismatch' });
    expect(await database.notes.get('foreign-push')).toMatchObject({ workspaceId: 'workspace-2' });
  });

  it('preserves a local-only note on a remote ID collision and creates an explicit conflict', async () => {
    await enableNotesSync(database, 'workspace-1', 'device-1');
    await database.notes.put({
      id: 'collision-note', title: 'یادداشت فقط محلی', content: 'نباید بی‌اجازه جایگزین شود',
      categoryId: null, tags: ['محلی'], customerId: null, projectId: null, ideaId: null, pinned: false,
      createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', deletedAt: null, workspaceId: null,
    });
    const fetcher = vi.fn()
      .mockResolvedValueOnce(jsonResponse(session))
      .mockResolvedValueOnce(jsonResponse({
        changes: [{
          sequence: 1, operation_id: 'remote-collision',
          change: { entity_type: 'note', entity_id: 'collision-note', revision: 1, deleted: false,
            payload: { title: 'یادداشت سرور', content: 'نسخه دوردست', category_id: null, tags: ['سرور'],
              customer_id: null, project_id: null, idea_id: null, pinned: false,
              created_at: '2026-12-01T00:00:00.000Z', updated_at: '2026-12-02T00:00:00.000Z', deleted_at: null } },
        }],
        next_cursor: 1, has_more: false,
      }));
    const account = new SyncAccountClient('https://api.example.test', {
      deviceKey: '2a45e780-35f4-4f4a-9b91-5f63bb2d9e71', platform: 'web', appVersion: '1.1.2',
    }, fetcher);
    await account.login('user@example.test', 'a sufficiently long password');
    await syncNotesOnce(database, account, 'workspace-1');

    expect(await database.notes.get('collision-note')).toMatchObject({ title: 'یادداشت فقط محلی', workspaceId: null });
    const conflict = await database.sync_conflicts.where('entityId').equals('collision-note').first();
    expect(conflict).toMatchObject({ reason: 'note_workspace_scope_collision', workspaceId: 'workspace-1' });
    expect(conflict?.remoteSnapshot).toMatchObject({ title: 'یادداشت سرور', serverRevision: 1 });
    expect((await database.sync_outbox.get(conflict!.operationId))?.status).toBe('blocked');
    expect((await database.sync_state.get('workspace-1'))?.cursor).toBe('1');
  });

  it('refuses conflict resolution while a local Note still has local-only references', async () => {
    await enableNotesSync(database, 'workspace-1', 'device-1');
    await database.notes.put({
      id: 'referenced-note', workspaceId: null, title: 'یادداشت وابسته', content: 'باید حفظ شود',
      categoryId: 'local-category', tags: [], customerId: 'local-customer', projectId: null, ideaId: null, pinned: false,
      createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', deletedAt: null,
    });
    await database.sync_conflicts.add({
      id: 'referenced-conflict', workspaceId: 'workspace-1', operationId: 'referenced-op', entityType: 'note', entityId: 'referenced-note',
      baseRevision: 0, localSnapshot: { title: 'یادداشت وابسته' },
      remoteSnapshot: { title: 'نسخه سرور', content: 'remote', category_id: null, tags: [], customer_id: null,
        project_id: null, idea_id: null, pinned: false, created_at: '2026-12-01T00:00:00.000Z',
        updated_at: '2026-12-02T00:00:00.000Z', deleted_at: null, serverRevision: 1 },
      reason: 'note_workspace_scope_collision', createdAt: '2026-12-02T00:00:00.000Z', resolvedAt: null,
    });
    await expect(resolveNoteConflict(database, 'referenced-conflict', 'keep_local')).rejects.toMatchObject({
      status: 409, code: 'note_local_references_unavailable',
    });
    await expect(resolveNoteConflict(database, 'referenced-conflict', 'use_remote')).rejects.toMatchObject({
      status: 409, code: 'note_local_references_unavailable',
    });
    expect(await database.notes.get('referenced-note')).toMatchObject({ title: 'یادداشت وابسته', categoryId: 'local-category', customerId: 'local-customer' });
  });

  it('refuses to resolve a collision by moving or replacing a note owned by another workspace', async () => {
    await enableNotesSync(database, 'workspace-1', 'device-1');
    await database.notes.put({
      id: 'foreign-note', workspaceId: 'workspace-2', title: 'یادداشت فضای دوم', content: 'باید محفوظ بماند',
      categoryId: null, tags: [], customerId: null, projectId: null, ideaId: null, pinned: false,
      createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', deletedAt: null,
    });
    await database.sync_conflicts.add({
      id: 'foreign-conflict', workspaceId: 'workspace-1', operationId: 'foreign-op', entityType: 'note', entityId: 'foreign-note',
      baseRevision: 0, localSnapshot: { title: 'یادداشت فضای دوم' },
      remoteSnapshot: { title: 'نسخه سرور', content: 'remote', category_id: null, tags: [], customer_id: null,
        project_id: null, idea_id: null, pinned: false, created_at: '2026-12-01T00:00:00.000Z',
        updated_at: '2026-12-02T00:00:00.000Z', deleted_at: null, serverRevision: 1 },
      reason: 'note_workspace_scope_collision', createdAt: '2026-12-02T00:00:00.000Z', resolvedAt: null,
    });
    await expect(resolveNoteConflict(database, 'foreign-conflict', 'keep_local')).rejects.toMatchObject({
      status: 409, code: 'note_workspace_scope_mismatch',
    });
    await expect(resolveNoteConflict(database, 'foreign-conflict', 'use_remote')).rejects.toMatchObject({
      status: 409, code: 'note_workspace_scope_mismatch',
    });
    expect(await database.notes.get('foreign-note')).toMatchObject({ title: 'یادداشت فضای دوم', workspaceId: 'workspace-2' });
  });

  it('binds pulled remote notes to the workspace that supplied the change', async () => {
    await enableNotesSync(database, 'workspace-1', 'device-1');
    const fetcher = vi.fn()
      .mockResolvedValueOnce(jsonResponse(session))
      .mockResolvedValueOnce(jsonResponse({
        changes: [{
          sequence: 1, operation_id: 'remote-create',
          change: { entity_type: 'note', entity_id: 'remote-note', revision: 1, deleted: false,
            payload: { title: 'یادداشت فضای کاری', content: 'محتوا', category_id: null, tags: [],
              customer_id: null, project_id: null, idea_id: null, pinned: false,
              created_at: '2026-12-01T00:00:00.000Z', updated_at: '2026-12-01T00:00:00.000Z', deleted_at: null } },
        }],
        next_cursor: 1, has_more: false,
      }));
    const account = new SyncAccountClient('https://api.example.test', {
      deviceKey: '2a45e780-35f4-4f4a-9b91-5f63bb2d9e71', platform: 'web', appVersion: '1.1.2',
    }, fetcher);
    await account.login('user@example.test', 'a sufficiently long password');
    await syncNotesOnce(database, account, 'workspace-1');
    expect(await database.notes.get('remote-note')).toMatchObject({
      workspaceId: 'workspace-1', title: 'یادداشت فضای کاری', serverRevision: 1,
    });
  });

});

describe('explicit Notes bootstrap', () => {
  it('previews and queues only unsynced notes without making a network request', async () => {
    await enableNotesSync(database, 'workspace-1', 'device-1');
    await enableNotesSync(database, 'workspace-2', 'device-2');
    await database.notes.bulkAdd([
      { id: 'other-workspace', workspaceId: 'workspace-2', title: 'یادداشت فضای دیگر', content: 'نباید منتقل شود', categoryId: null, tags: [], customerId: null, projectId: null, ideaId: null, pinned: false, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', deletedAt: null },
      { id: 'local-new', title: 'محلی', content: 'متن', categoryId: null, tags: [], customerId: null, projectId: null, ideaId: null, pinned: false, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', deletedAt: null },
      { id: 'remote-known', title: 'قبلی', content: 'متن', categoryId: null, tags: [], customerId: null, projectId: null, ideaId: null, pinned: false, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', deletedAt: null, serverRevision: 2 },
      { id: 'local-deleted', title: 'حذف‌شده', content: 'متن', categoryId: null, tags: [], customerId: null, projectId: null, ideaId: null, pinned: false, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-02T00:00:00.000Z', deletedAt: '2026-12-02T00:00:00.000Z' },
      { id: 'local-referenced', title: 'وابسته به دسته محلی', content: 'نباید منتقل شود', categoryId: 'local-category', tags: [], customerId: null, projectId: null, ideaId: null, pinned: false, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', deletedAt: null },
    ]);
    const preview = await previewNotesBootstrap(database, 'workspace-1');
    expect(preview).toMatchObject({ totalLocal: 5, eligible: 2, alreadySynced: 1, alreadyQueued: 0, deleted: 1, otherWorkspace: 1, localReferences: 1 });
    const queued = await queueNotesBootstrap(database, 'workspace-1');
    expect(queued).toBe(2);
    expect(await database.sync_outbox.count()).toBe(2);
    expect(await database.sync_outbox.filter((operation) => operation.entityId === 'remote-known' || operation.entityId === 'other-workspace' || operation.entityId === 'local-referenced').count()).toBe(0);
    expect(await database.notes.get('local-new')).toMatchObject({ workspaceId: 'workspace-1' });
    expect(await database.notes.get('local-deleted')).toMatchObject({ workspaceId: 'workspace-1' });
    expect(await previewNotesBootstrap(database, 'workspace-1')).toMatchObject({ eligible: 0, alreadySynced: 1, alreadyQueued: 2, otherWorkspace: 1, localReferences: 1 });
  });

  it('does not queue a second copy of a note already present in the Outbox', async () => {
    await enableNotesSync(database, 'workspace-1', 'device-1');
    await database.notes.put({ id: 'note-queued', title: 'محلی', content: '', categoryId: null, tags: [], customerId: null, projectId: null, ideaId: null, pinned: false, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', deletedAt: null });
    await database.sync_outbox.add({ id: 'existing-op', workspaceId: 'workspace-2', command: 'note.update', entityType: 'note', entityId: 'note-queued', payload: {}, baseRevisions: { note: 0 }, dependencies: [], status: 'pending', attempts: 0, nextAttemptAt: null, lastErrorCode: null, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z' });
    expect(await queueNotesBootstrap(database, 'workspace-1')).toBe(0);
    expect(await database.sync_outbox.count()).toBe(1);
  });

  it('allows independent bootstrap when multiple workspaces have explicit consent', async () => {
    await enableNotesSync(database, 'workspace-1', 'device-1');
    await enableNotesSync(database, 'workspace-2', 'device-2');
    await database.notes.put({ id: 'local-for-a', title: 'الف', content: '', categoryId: null, tags: [], customerId: null, projectId: null, ideaId: null, pinned: false, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', deletedAt: null });
    await database.notes.put({ id: 'local-for-b', title: 'ب', content: '', categoryId: null, tags: [], customerId: null, projectId: null, ideaId: null, pinned: false, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', deletedAt: null });
    expect(await queueNotesBootstrap(database, 'workspace-1')).toBe(2);
    expect(await database.notes.get('local-for-a')).toMatchObject({ workspaceId: 'workspace-1' });
    expect(await database.notes.get('local-for-b')).toMatchObject({ workspaceId: 'workspace-1' });
    expect(await database.sync_outbox.where('workspaceId').equals('workspace-1').count()).toBe(2);
    expect(await database.sync_outbox.where('workspaceId').equals('workspace-2').count()).toBe(0);
  });

  it('fails closed for bootstrap when the workspace has already advanced its Pull cursor', async () => {
    await enableNotesSync(database, 'workspace-1', 'device-1');
    const state = await database.sync_state.get('workspace-1');
    await database.sync_state.put({ ...state!, cursor: '7', lastSuccessfulSyncAt: '2026-12-10T00:00:00.000Z' });
    await expect(previewNotesBootstrap(database, 'workspace-1')).rejects.toMatchObject({ code: 'bootstrap_requires_fresh_cursor' });
    await expect(queueNotesBootstrap(database, 'workspace-1')).rejects.toMatchObject({ code: 'bootstrap_requires_fresh_cursor' });
    expect(await database.sync_outbox.count()).toBe(0);
  });

  it('requires explicit Sync consent before preview or queue', async () => {
    await expect(previewNotesBootstrap(database, 'workspace-1')).rejects.toMatchObject({ code: 'sync_not_enabled' });
    await expect(queueNotesBootstrap(database, 'workspace-1')).rejects.toMatchObject({ code: 'sync_not_enabled' });
    expect(await database.sync_outbox.count()).toBe(0);
  });
});
