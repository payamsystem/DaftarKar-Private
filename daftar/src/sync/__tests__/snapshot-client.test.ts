import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DaftarDB } from '@/db/db';
import { freshDb } from '@/test/helpers';
import { SyncAccountClient } from '@/auth/sync-client';
import { syncNotesOnce } from '../notes-client';

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
}
function canonical(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (value && typeof value === 'object') {
    const item = value as Record<string, unknown>;
    return '{' + Object.keys(item).sort().map((key) => JSON.stringify(key) + ':' + canonical(item[key])).join(',') + '}';
  }
  const encoded = JSON.stringify(value);
  if (encoded === undefined) throw new TypeError('unsupported value');
  return encoded;
}
async function pageDigest(items: unknown[]): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(items.map(canonical).join('\n')));
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
const login = {
  user: { id: 'user-1', email: 'user@example.test' },
  workspace: { id: 'workspace-1', name: 'دفترکار' }, device_id: 'device-1',
  access_token: 'access-1', refresh_token: 'refresh-1', expires_in: 900,
};
const noteItem = (id: string, title: string, revision = 1) => ({
  entity_type: 'note', entity_id: id, revision, deleted: false,
  payload: { title, content: 'متن سرور', tags: ['سرور'], pinned: false,
    created_at: '2026-12-01T00:00:00.000Z', updated_at: '2026-12-02T00:00:00.000Z', deleted_at: null },
});
const device = { deviceKey: '2a45e780-35f4-4f4a-9b91-5f63bb2d9e71', platform: 'web' as const, appVersion: '1.1.2' };

let database: DaftarDB;
beforeEach(async () => { database = await freshDb(); });
afterEach(async () => { const name = database.name; database.close(); await Dexie.delete(name); });

describe('Full Snapshot Notes resync', () => {
  it('atomically replaces one workspace, preserves local data and quarantines pending collisions, then replays Pull', async () => {
    await database.sync_state.put({ id: 'workspace-1', workspaceId: 'workspace-1', deviceId: 'device-1',
      cursor: '1', protocolVersion: 1, lastSuccessfulSyncAt: null, createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z', syncEnabled: true });
    const baseNote = { categoryId: null, tags: [], customerId: null, projectId: null, ideaId: null,
      pinned: false, createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', deletedAt: null };
    await database.notes.bulkPut([
      { ...baseNote, id: 'stale-remote', workspaceId: 'workspace-1', title: 'قدیمی', content: 'حذف شود' },
      { ...baseNote, id: 'local-only', workspaceId: null, title: 'محلی', content: 'باقی بماند' },
      { ...baseNote, id: 'other-space', workspaceId: 'workspace-2', title: 'فضای دیگر', content: 'باقی بماند' },
      { ...baseNote, id: 'pending-note', workspaceId: 'workspace-1', title: 'ویرایش محلی', content: 'نباید overwrite شود' },
    ]);
    await database.sync_outbox.add({ id: 'pending-op', workspaceId: 'workspace-1', command: 'note.update',
      entityType: 'note', entityId: 'pending-note', payload: { note: { title: 'ویرایش محلی' } },
      baseRevisions: { note: 1 }, dependencies: [], status: 'pending', attempts: 0, nextAttemptAt: null,
      lastErrorCode: null, createdAt: '2026-12-03T00:00:00.000Z', updatedAt: '2026-12-03T00:00:00.000Z' });

    const tombstone = { ...noteItem('deleted-note', 'یادداشت حذف‌شده', 3), deleted: true, payload: { ...noteItem('deleted-note', 'یادداشت حذف‌شده', 3).payload, deleted_at: '2026-12-04T00:00:00.000Z' } };
    const items = [noteItem('remote-note', 'نسخه سرور'), noteItem('pending-note', 'نسخه دوردست', 2), tombstone,
      noteItem('local-only', 'برخورد با یادداشت محلی'), noteItem('other-space', 'برخورد با فضای دیگر')];
    const digest = await pageDigest(items);
    const fetcher = vi.fn()
      .mockResolvedValueOnce(jsonResponse(login))
      .mockResolvedValueOnce(jsonResponse({ status: 'conflict', conflict_id: 'push-conflict' }))
      .mockResolvedValueOnce(jsonResponse({ error: 'resync_required' }, 409))
      .mockResolvedValueOnce(jsonResponse({ session_id: '11111111-1111-4111-8111-111111111111',
        snapshot_token: 'a'.repeat(64), workspace_id: 'workspace-1', snapshot_sequence: 8,
        item_count: 5, page_size: 50, expires_in_seconds: 1800 }, 201))
      .mockResolvedValueOnce(jsonResponse({ session_id: '11111111-1111-4111-8111-111111111111',
        workspace_id: 'workspace-1', snapshot_sequence: 8, page_index: 0, next_page: 1,
        done: true, item_count: 5, page_count: 1, page_digest: digest, items }))
      .mockResolvedValueOnce(jsonResponse({ session_id: '11111111-1111-4111-8111-111111111111', status: 'completed' }))
      .mockResolvedValueOnce(jsonResponse({ changes: [], next_cursor: 8, has_more: false }));
    const account = new SyncAccountClient('https://api.example.test', device, fetcher);
    await account.login('user@example.test', 'a sufficiently long password');
    const result = await syncNotesOnce(database, account, 'workspace-1');

    expect(result).toEqual({ pushed: 0, pulled: 2 });
    expect(await database.notes.get('stale-remote')).toBeUndefined();
    expect((await database.notes.get('remote-note'))?.title).toBe('نسخه سرور');
    expect((await database.notes.get('deleted-note'))?.deletedAt).toBe('2026-12-04T00:00:00.000Z');
    expect((await database.notes.get('local-only'))?.workspaceId ?? null).toBeNull();
    expect((await database.notes.get('other-space'))?.workspaceId).toBe('workspace-2');
    expect((await database.notes.get('local-only'))?.title).toBe('محلی');
    expect((await database.notes.get('other-space'))?.title).toBe('فضای دیگر');
    expect((await database.sync_conflicts.toArray()).filter((item) => item.reason === 'snapshot_workspace_or_pending_collision')).toHaveLength(3);
    expect((await database.notes.get('pending-note'))?.title).toBe('ویرایش محلی');
    expect((await database.sync_outbox.get('pending-op'))?.status).toBe('blocked');
    expect((await database.sync_conflicts.toArray()).some((item) => item.entityId === 'pending-note')).toBe(true);
    expect((await database.sync_state.get('workspace-1'))?.cursor).toBe('8');
    expect(await database.snapshot_staging.count()).toBe(0);
    const pageCall = fetcher.mock.calls.find(([url]) => String(url).includes('/snapshot/page'));
    expect(new Headers(pageCall?.[1]?.headers).get('X-Snapshot-Token')).toBe('a'.repeat(64));
  });

  it('rejects a page digest mismatch without changing live Notes or cursor', async () => {
    await database.sync_state.put({ id: 'workspace-1', workspaceId: 'workspace-1', deviceId: 'device-1',
      cursor: '1', protocolVersion: 1, lastSuccessfulSyncAt: null, createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z', syncEnabled: true });
    await database.notes.put({ id: 'keep', workspaceId: 'workspace-1', title: 'نسخه امن', content: 'موجود',
      categoryId: null, tags: [], customerId: null, projectId: null, ideaId: null, pinned: false,
      createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', deletedAt: null });
    const items = [noteItem('remote', 'نسخه جدید')];
    const fetcher = vi.fn()
      .mockResolvedValueOnce(jsonResponse(login))
      .mockResolvedValueOnce(jsonResponse({ error: 'resync_required' }, 409))
      .mockResolvedValueOnce(jsonResponse({ session_id: '22222222-2222-4222-8222-222222222222',
        snapshot_token: 'b'.repeat(64), workspace_id: 'workspace-1', snapshot_sequence: 9,
        item_count: 1, page_size: 50, expires_in_seconds: 1800 }, 201))
      .mockResolvedValueOnce(jsonResponse({ session_id: '22222222-2222-4222-8222-222222222222',
        workspace_id: 'workspace-1', snapshot_sequence: 9, page_index: 0, next_page: 1,
        done: true, item_count: 1, page_count: 1, page_digest: '0'.repeat(64), items }))
      .mockResolvedValueOnce(jsonResponse({ session_id: '22222222-2222-4222-8222-222222222222', status: 'aborted' }));
    const account = new SyncAccountClient('https://api.example.test', device, fetcher);
    await account.login('user@example.test', 'a sufficiently long password');
    await expect(syncNotesOnce(database, account, 'workspace-1')).rejects.toMatchObject({ code: 'snapshot_digest_mismatch' });
    expect((await database.notes.get('keep'))?.title).toBe('نسخه امن');
    expect(await database.notes.get('remote')).toBeUndefined();
    expect((await database.sync_state.get('workspace-1'))?.cursor).toBe('1');
  });
  it('keeps the live workspace unchanged when a later Snapshot page is corrupted', async () => {
    await database.sync_state.put({ id: 'workspace-1', workspaceId: 'workspace-1', deviceId: 'device-1',
      cursor: '4', protocolVersion: 1, lastSuccessfulSyncAt: null, createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z', syncEnabled: true });
    await database.notes.put({ id: 'existing', workspaceId: 'workspace-1', title: 'داده سالم', content: 'باقی بماند',
      categoryId: null, tags: [], customerId: null, projectId: null, ideaId: null, pinned: false,
      createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', deletedAt: null });
    const first = [noteItem('new-one', 'صفحه اول')];
    const second = [noteItem('new-two', 'صفحه دوم')];
    const firstDigest = await pageDigest(first);
    const fetcher = vi.fn()
      .mockResolvedValueOnce(jsonResponse(login))
      .mockResolvedValueOnce(jsonResponse({ error: 'resync_required' }, 409))
      .mockResolvedValueOnce(jsonResponse({ session_id: '44444444-4444-4444-8444-444444444444',
        snapshot_token: 'd'.repeat(64), workspace_id: 'workspace-1', snapshot_sequence: 12,
        item_count: 2, page_size: 1, expires_in_seconds: 1800 }, 201))
      .mockResolvedValueOnce(jsonResponse({ session_id: '44444444-4444-4444-8444-444444444444',
        workspace_id: 'workspace-1', snapshot_sequence: 12, page_index: 0, next_page: 1,
        done: false, item_count: 2, page_count: 2, page_digest: firstDigest, items: first }))
      .mockResolvedValueOnce(jsonResponse({ session_id: '44444444-4444-4444-8444-444444444444',
        workspace_id: 'workspace-1', snapshot_sequence: 12, page_index: 1, next_page: 2,
        done: true, item_count: 2, page_count: 2, page_digest: 'f'.repeat(64), items: second }))
      .mockResolvedValueOnce(jsonResponse({ session_id: '44444444-4444-4444-8444-444444444444', status: 'aborted' }));
    const account = new SyncAccountClient('https://api.example.test', device, fetcher);
    await account.login('user@example.test', 'a sufficiently long password');
    await expect(syncNotesOnce(database, account, 'workspace-1')).rejects.toMatchObject({
      status: 409, code: 'snapshot_digest_mismatch',
    });
    expect((await database.notes.get('existing'))?.title).toBe('داده سالم');
    expect(await database.notes.get('new-one')).toBeUndefined();
    expect(await database.notes.get('new-two')).toBeUndefined();
    expect((await database.sync_state.get('workspace-1'))?.cursor).toBe('4');
    expect(await database.snapshot_staging.count()).toBe(0);
    const finishCall = fetcher.mock.calls.find(([url, init]) =>
      String(url).includes('/snapshot/finish') && JSON.parse(String(init?.body ?? '{}')).abort === true);
    expect(finishCall).toBeDefined();
  });

  it('does not commit a Snapshot after workspace membership is revoked', async () => {
    await database.sync_state.put({ id: 'workspace-1', workspaceId: 'workspace-1', deviceId: 'device-1',
      cursor: '7', protocolVersion: 1, lastSuccessfulSyncAt: null, createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z', syncEnabled: true });
    await database.notes.put({ id: 'protected', workspaceId: 'workspace-1', title: 'بدون تغییر', content: 'محفوظ',
      categoryId: null, tags: [], customerId: null, projectId: null, ideaId: null, pinned: false,
      createdAt: '2026-12-01T00:00:00.000Z', updatedAt: '2026-12-01T00:00:00.000Z', deletedAt: null });
    const fetcher = vi.fn()
      .mockResolvedValueOnce(jsonResponse(login))
      .mockResolvedValueOnce(jsonResponse({ error: 'resync_required' }, 409))
      .mockResolvedValueOnce(jsonResponse({ session_id: '55555555-5555-4555-8555-555555555555',
        snapshot_token: 'e'.repeat(64), workspace_id: 'workspace-1', snapshot_sequence: 15,
        item_count: 0, page_size: 50, expires_in_seconds: 1800 }, 201))
      .mockResolvedValueOnce(jsonResponse({ error: 'workspace_forbidden' }, 403))
      .mockResolvedValueOnce(jsonResponse({ error: 'workspace_forbidden' }, 403));
    const account = new SyncAccountClient('https://api.example.test', device, fetcher);
    await account.login('user@example.test', 'a sufficiently long password');
    await expect(syncNotesOnce(database, account, 'workspace-1')).rejects.toMatchObject({
      status: 403, code: 'workspace_forbidden',
    });
    expect((await database.notes.get('protected'))?.title).toBe('بدون تغییر');
    expect((await database.sync_state.get('workspace-1'))?.cursor).toBe('7');
    expect(await database.snapshot_staging.count()).toBe(0);
  });

  it('recovers after an offline interruption by starting a fresh Snapshot session', async () => {
    await database.sync_state.put({ id: 'workspace-1', workspaceId: 'workspace-1', deviceId: 'device-1',
      cursor: '2', protocolVersion: 1, lastSuccessfulSyncAt: null, createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z', syncEnabled: true });
    const first = [noteItem('recovered-one', 'یادداشت اول')];
    const second = [noteItem('recovered-two', 'یادداشت دوم')];
    const firstDigest = await pageDigest(first);
    const secondDigest = await pageDigest(second);
    const sessionOne = '66666666-6666-4666-8666-666666666666';
    const sessionTwo = '77777777-7777-4777-8777-777777777777';
    const page = (sessionId: string, token: string, pageIndex: number, items: unknown[], digestValue: string) =>
      jsonResponse({ session_id: sessionId, workspace_id: 'workspace-1', snapshot_sequence: 20,
        page_index: pageIndex, next_page: pageIndex + 1, done: pageIndex === 1,
        item_count: 2, page_count: 2, page_digest: digestValue, items });
    const create = (sessionId: string, token: string) => jsonResponse({ session_id: sessionId,
      snapshot_token: token, workspace_id: 'workspace-1', snapshot_sequence: 20,
      item_count: 2, page_size: 1, expires_in_seconds: 1800 }, 201);
    const fetcher = vi.fn()
      .mockResolvedValueOnce(jsonResponse(login))
      // First attempt: page 1 is staged, then the connection drops before page 2.
      .mockResolvedValueOnce(jsonResponse({ error: 'resync_required' }, 409))
      .mockResolvedValueOnce(create(sessionOne, '1'.repeat(64)))
      .mockResolvedValueOnce(page(sessionOne, '1'.repeat(64), 0, first, firstDigest))
      .mockRejectedValueOnce(new TypeError('Failed to fetch'))
      .mockResolvedValueOnce(jsonResponse({ session_id: sessionOne, status: 'aborted' }))
      // Second explicit Sync Now: a new server session is created and fully applied.
      .mockResolvedValueOnce(jsonResponse({ error: 'resync_required' }, 409))
      .mockResolvedValueOnce(create(sessionTwo, '2'.repeat(64)))
      .mockResolvedValueOnce(page(sessionTwo, '2'.repeat(64), 0, first, firstDigest))
      .mockResolvedValueOnce(page(sessionTwo, '2'.repeat(64), 1, second, secondDigest))
      .mockResolvedValueOnce(jsonResponse({ session_id: sessionTwo, status: 'completed' }))
      .mockResolvedValueOnce(jsonResponse({ changes: [], next_cursor: 20, has_more: false }));
    const account = new SyncAccountClient('https://api.example.test', device, fetcher);
    await account.login('user@example.test', 'a sufficiently long password');
    await expect(syncNotesOnce(database, account, 'workspace-1')).rejects.toThrow('Failed to fetch');
    expect((await database.sync_state.get('workspace-1'))?.cursor).toBe('2');
    expect(await database.notes.get('recovered-one')).toBeUndefined();
    expect(await database.snapshot_staging.count()).toBe(0);

    await syncNotesOnce(database, account, 'workspace-1');
    expect((await database.sync_state.get('workspace-1'))?.cursor).toBe('20');
    expect((await database.notes.get('recovered-one'))?.title).toBe('یادداشت اول');
    expect((await database.notes.get('recovered-two'))?.title).toBe('یادداشت دوم');
    expect(await database.snapshot_staging.count()).toBe(0);
  });

});
