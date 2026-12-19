import type { DaftarDB } from '@/db/db';
import type { Note } from '@/db/types';
import type { SyncAccountClient } from '@/auth/sync-client';
import { SyncApiError } from '@/auth/sync-client';
import { newId } from '@/lib/id';

interface SnapshotItem {
  entity_type: string;
  entity_id: string;
  revision: number;
  deleted: boolean;
  payload: Record<string, unknown>;
}
interface SnapshotCreate {
  session_id: string; snapshot_token: string; workspace_id: string; snapshot_sequence: number;
  item_count: number; page_size: number; expires_in_seconds: number;
}
interface SnapshotPage {
  session_id: string; workspace_id: string; snapshot_sequence: number; page_index: number;
  next_page: number; done: boolean; item_count: number; page_count: number;
  page_digest: string; items: SnapshotItem[];
}
interface SnapshotStageItem {
  id: string; sessionId: string; workspaceId: string; ordinal: number; createdAt: string; item: Record<string, unknown>;
}
export interface SnapshotResyncResult {
  workspaceId: string; snapshotSequence: number; received: number; applied: number; quarantined: number;
}
function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
function integer(value: unknown, min = 0): value is number {
  return Number.isSafeInteger(value) && (value as number) >= min;
}
function canonical(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (record(value)) return '{' + Object.keys(value).sort().map((key) => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}';
  const encoded = JSON.stringify(value);
  if (encoded === undefined) throw new TypeError('Unsupported Snapshot JSON value.');
  return encoded;
}
async function digest(items: SnapshotItem[]): Promise<string> {
  const bytes = new TextEncoder().encode(items.map(canonical).join('\n'));
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
function toNote(item: SnapshotItem, workspaceId: string): Note {
  const p = item.payload;
  if (item.entity_type !== 'note' || !item.entity_id || !integer(item.revision, 1)
      || typeof item.deleted !== 'boolean' || typeof p.title !== 'string' || typeof p.content !== 'string'
      || !Array.isArray(p.tags) || p.tags.some((tag) => typeof tag !== 'string') || typeof p.pinned !== 'boolean'
      || typeof p.created_at !== 'string' || typeof p.updated_at !== 'string') {
    throw new TypeError('Invalid Notes Snapshot item.');
  }
  const deletedAt = typeof p.deleted_at === 'string' ? p.deleted_at : null;
  if (item.deleted !== (deletedAt !== null)) throw new TypeError('Snapshot deletion marker mismatch.');
  return {
    id: item.entity_id, workspaceId, title: p.title, content: p.content,
    categoryId: null, tags: p.tags.filter((tag): tag is string => typeof tag === 'string'),
    customerId: null, projectId: null, ideaId: null, pinned: p.pinned,
    createdAt: p.created_at, updatedAt: p.updated_at, deletedAt, serverRevision: item.revision,
  };
}
async function api<T>(account: SyncAccountClient, method: 'GET' | 'POST', path: string, token: string, body?: unknown): Promise<T> {
  return account.authorized(async (accessToken) => {
    const url = account.apiUrl(path);
    const headers = new Headers(body === undefined ? {} : { 'Content-Type': 'application/json' });
    if (token) headers.set('X-Snapshot-Token', token);
    const response = await account.fetchWithToken(url, {
      method, headers,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }, accessToken);
    const data: unknown = await response.json().catch(() => ({}));
    if (!response.ok) throw new SyncApiError(response.status, record(data) && typeof data.error === 'string' ? data.error : 'snapshot_failed');
    if (!record(data)) throw new TypeError('Invalid Snapshot API response.');
    return data as T;
  });
}
async function finish(account: SyncAccountClient, sessionId: string, snapshotToken: string, abort = false): Promise<void> {
  await api(account, 'POST', '/api/v1/sync/snapshot/finish', snapshotToken, {
    session_id: sessionId, snapshot_token: snapshotToken, ...(abort ? { abort: true } : {}),
  });
}

/**
 * Rebuild one opted-in Notes workspace from an immutable server Snapshot.
 * The bearer Snapshot token stays in memory only. Staged rows are durable, but a
 * process restart starts a fresh server session rather than persisting the token
 * in localStorage or IndexedDB.
 */
export async function resyncNotesFromSnapshot(
  db: DaftarDB, account: SyncAccountClient, workspaceId: string,
): Promise<SnapshotResyncResult> {
  const state = await db.sync_state.get(workspaceId);
  if (!state?.syncEnabled) throw new SyncApiError(403, 'sync_not_enabled');
  if (account.currentSession?.workspace.id !== workspaceId) throw new SyncApiError(403, 'workspace_mismatch');

  const created = await api<SnapshotCreate>(account, 'POST', '/api/v1/sync/snapshot/create', '', { workspace_id: workspaceId, page_size: 50 });
  if (created.workspace_id !== workspaceId || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(created.session_id)
      || !/^[a-f0-9]{64}$/.test(created.snapshot_token) || !integer(created.snapshot_sequence)
      || !integer(created.item_count) || created.item_count > 10000
      || !integer(created.page_size, 1) || created.page_size > 100 || !integer(created.expires_in_seconds, 1)) {
    throw new TypeError('Invalid Snapshot creation response.');
  }
  const sessionId = created.session_id;
  const snapshotToken = created.snapshot_token;
  let completed = false;
  try {
    const staleBefore = Date.now() - 30 * 60 * 1000;
    await db.snapshot_staging.where('workspaceId').equals(workspaceId)
      .filter((entry) => !Number.isFinite(Date.parse(entry.createdAt)) || Date.parse(entry.createdAt) < staleBefore).delete();
    const stagedAt = new Date().toISOString();
    const pageCount = Math.max(1, Math.ceil(created.item_count / created.page_size));
    let received = 0;
    for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
      const result = await api<SnapshotPage>(account, 'GET',
        '/api/v1/sync/snapshot/page?session_id=' + encodeURIComponent(sessionId) + '&page=' + pageIndex,
        snapshotToken);
      if (result.session_id !== sessionId || result.workspace_id !== workspaceId
          || result.snapshot_sequence !== created.snapshot_sequence || result.page_index !== pageIndex
          || result.page_count !== pageCount || result.item_count !== created.item_count
          || result.next_page !== pageIndex + 1 || !Array.isArray(result.items)
          || result.items.length !== Math.min(created.page_size, created.item_count - pageIndex * created.page_size)
          || typeof result.done !== 'boolean'
          || result.done !== (pageIndex + 1 >= pageCount)
          || !/^[a-f0-9]{64}$/.test(result.page_digest)) {
        throw new TypeError('Snapshot page metadata mismatch.');
      }
      if (await digest(result.items) !== result.page_digest) throw new SyncApiError(409, 'snapshot_digest_mismatch');
      const staged: SnapshotStageItem[] = result.items.map((item, index) => {
        if (!record(item) || !record(item.payload)) throw new TypeError('Invalid Snapshot item.');
        return { id: sessionId + ':' + (pageIndex * created.page_size + index), sessionId,
          workspaceId, ordinal: pageIndex * created.page_size + index, createdAt: stagedAt, item };
      });
      // Validate every row before writing any row from this page.
      staged.forEach((entry) => {
        if (entry.ordinal >= created.item_count) throw new TypeError('Snapshot item count overflow.');
        if (entry.item.entity_type !== 'note') throw new SyncApiError(409, 'snapshot_contains_unsupported_entity');
        toNote(entry.item as unknown as SnapshotItem, workspaceId);
      });
      await db.snapshot_staging.bulkPut(staged);
      received += staged.length;
    }
    if (received !== created.item_count || await db.snapshot_staging.where('sessionId').equals(sessionId).count() !== created.item_count) {
      throw new SyncApiError(409, 'snapshot_item_count_mismatch');
    }

    const staged = await db.snapshot_staging.where('sessionId').equals(sessionId).sortBy('ordinal');
    const remoteNotes = staged.map((entry) => toNote(entry.item as unknown as SnapshotItem, workspaceId));
    const seen = new Set<string>();
    for (const note of remoteNotes) {
      if (seen.has(note.id)) throw new SyncApiError(409, 'snapshot_duplicate_entity');
      seen.add(note.id);
    }
    const result = await db.transaction('rw', [db.notes, db.sync_state, db.sync_outbox, db.sync_conflicts, db.sync_tombstones, db.snapshot_staging], async () => {
      const latest = await db.sync_state.get(workspaceId);
      if (!latest?.syncEnabled || account.currentSession?.workspace.id !== workspaceId) throw new SyncApiError(403, 'workspace_selection_changed');
      const localNotes = await db.notes.where('workspaceId').equals(workspaceId).toArray();
      const outbox = await db.sync_outbox.where('workspaceId').equals(workspaceId).toArray();
      const protectedIds = new Set(outbox.filter((op) => op.status === 'pending' || op.status === 'blocked').map((op) => op.entityId));
      const safeRemote: Note[] = [];
      const quarantined: Array<{ note: Note; localSnapshot: Record<string, unknown>; baseRevision: number }> = [];
      for (const remote of remoteNotes) {
        const local = await db.notes.get(remote.id);
        if (local && (local.workspaceId ?? null) !== workspaceId) {
          quarantined.push({ note: remote, localSnapshot: { ...local }, baseRevision: local.serverRevision ?? 0 });
          continue;
        }
        if (protectedIds.has(remote.id)) {
          const operation = outbox.find((op) => op.entityType === 'note' && op.entityId === remote.id);
          const localPayload = operation?.payload.note && typeof operation.payload.note === 'object'
            ? operation.payload.note as Record<string, unknown> : (operation?.payload ?? {});
          if (local) quarantined.push({ note: remote, localSnapshot: { ...local }, baseRevision: local.serverRevision ?? 0 });
          else quarantined.push({ note: remote, localSnapshot: localPayload, baseRevision: operation?.baseRevisions.note ?? 0 });
          continue;
        }
        safeRemote.push(remote);
      }
      // A collision is quarantined and retained as an explicit conflict; never overwrite another scope.
      for (const collision of quarantined) {
        const now = new Date().toISOString();
        const existingOperation = outbox.find((op) => op.entityType === 'note' && op.entityId === collision.note.id);
        const operationId = existingOperation?.id ?? newId();
        if (existingOperation) {
          await db.sync_outbox.update(operationId, { status: 'blocked', lastErrorCode: 'snapshot_collision', updatedAt: now });
        } else {
          await db.sync_outbox.add({
            id: operationId, workspaceId, command: 'note.snapshot_collision', entityType: 'note', entityId: collision.note.id,
            payload: { note: collision.localSnapshot }, baseRevisions: { note: collision.baseRevision }, dependencies: [],
            status: 'blocked', attempts: 0, nextAttemptAt: null, lastErrorCode: 'snapshot_collision',
            createdAt: now, updatedAt: now,
          });
        }
        const remoteSnapshot = {
          title: collision.note.title, content: collision.note.content, tags: collision.note.tags,
          pinned: collision.note.pinned, created_at: collision.note.createdAt, updated_at: collision.note.updatedAt,
          deleted_at: collision.note.deletedAt, serverRevision: collision.note.serverRevision,
        };
        const existingConflict = await db.sync_conflicts.where('operationId').equals(operationId)
          .filter((conflict) => conflict.resolvedAt === null).first();
        if (existingConflict) {
          await db.sync_conflicts.update(existingConflict.id, {
            baseRevision: collision.baseRevision, localSnapshot: collision.localSnapshot, remoteSnapshot,
            reason: 'snapshot_workspace_or_pending_collision',
          });
        } else {
          await db.sync_conflicts.add({
            id: newId(), workspaceId, operationId, entityType: 'note', entityId: collision.note.id,
            baseRevision: collision.baseRevision, localSnapshot: collision.localSnapshot, remoteSnapshot,
            reason: 'snapshot_workspace_or_pending_collision', createdAt: now, resolvedAt: null,
          });
        }
      }
      const safeIds = new Set(safeRemote.map((note) => note.id));
      for (const local of localNotes) {
        if (!protectedIds.has(local.id) && !safeIds.has(local.id)) await db.notes.delete(local.id);
      }
      await db.notes.bulkPut(safeRemote);
      await db.sync_state.put({ ...latest, cursor: String(created.snapshot_sequence), updatedAt: new Date().toISOString() });
      await db.snapshot_staging.where('sessionId').equals(sessionId).delete();
      return { applied: safeRemote.length, quarantined: quarantined.length };
    });
    // The server session is completed only after the atomic local replacement commits.
    await finish(account, sessionId, snapshotToken);
    completed = true;
    return { workspaceId, snapshotSequence: created.snapshot_sequence, received, ...result };
  } catch (error) {
    if (!completed) {
      try { await finish(account, sessionId, snapshotToken, true); } catch { /* session expires server-side */ }
    }
    throw error;
  } finally {
    await db.snapshot_staging.where('sessionId').equals(sessionId).delete().catch(() => undefined);
  }
}
