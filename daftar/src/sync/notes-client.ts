import type { DaftarDB } from '@/db/db';
import type { Note } from '@/db/types';
import type { SyncOutboxOperation, SyncState } from './types';
import { SyncAccountClient, SyncApiError } from '@/auth/sync-client';

interface PushResult { status: 'accepted' | 'conflict' | 'rejected'; conflict_id?: string }
interface PullChange { sequence: number; operation_id: string; change: { entity_type: string; entity_id: string; revision: number; deleted: boolean; payload: Record<string, unknown> } }
interface PullResult { changes: PullChange[]; next_cursor: number; has_more: boolean }
function baseRevision(operation: SyncOutboxOperation): number {
  const value = operation.baseRevisions.note ?? 0;
  if (!Number.isSafeInteger(value) || value < 0) throw new TypeError('Invalid note base revision.');
  return value;
}
function toRemoteNote(value: Record<string, unknown>, id: string): Record<string, unknown> {
  return {
    id, title: value.title, content: value.content, category_id: value.categoryId ?? value.category_id ?? null,
    tags: value.tags, customer_id: value.customerId ?? value.customer_id ?? null,
    project_id: value.projectId ?? value.project_id ?? null, idea_id: value.ideaId ?? value.idea_id ?? null,
    pinned: value.pinned, created_at: value.createdAt ?? value.created_at,
    updated_at: value.updatedAt ?? value.updated_at, deleted_at: value.deletedAt ?? value.deleted_at ?? null,
  };
}
function asNote(payload: Record<string, unknown>, id: string): Note {
  if (typeof payload.title !== 'string' || typeof payload.content !== 'string' || !Array.isArray(payload.tags)
      || typeof payload.pinned !== 'boolean' || typeof payload.created_at !== 'string' || typeof payload.updated_at !== 'string') {
    throw new TypeError('Invalid remote note payload.');
  }
  const nullable = (v: unknown) => typeof v === 'string' ? v : null;
  return { id, title: payload.title, content: payload.content, categoryId: nullable(payload.category_id),
    tags: payload.tags.filter((v): v is string => typeof v === 'string'), customerId: nullable(payload.customer_id),
    projectId: nullable(payload.project_id), ideaId: nullable(payload.idea_id), pinned: payload.pinned,
    createdAt: payload.created_at, updatedAt: payload.updated_at, deletedAt: nullable(payload.deleted_at) };
}
/** Explicit opt-in; enabling never uploads existing data by itself. */
export async function enableNotesSync(db: DaftarDB, workspaceId: string, deviceId: string): Promise<void> {
  if (!workspaceId.trim() || !deviceId.trim()) throw new TypeError('Workspace and device are required.');
  const now = new Date().toISOString(); const current = await db.sync_state.get(workspaceId);
  await db.sync_state.put({ id: workspaceId, workspaceId, deviceId, cursor: current?.cursor ?? '0',
    protocolVersion: 1, lastSuccessfulSyncAt: current?.lastSuccessfulSyncAt ?? null,
    createdAt: current?.createdAt ?? now, updatedAt: now, syncEnabled: true });
}
export async function disableNotesSync(db: DaftarDB, workspaceId: string): Promise<void> {
  const current = await db.sync_state.get(workspaceId);
  if (current) await db.sync_state.put({ ...current, syncEnabled: false, updatedAt: new Date().toISOString() });
}
/** One bounded push/pull pass. Disabled by default; local data is never uploaded without opt-in. */
export async function syncNotesOnce(db: DaftarDB, account: SyncAccountClient, workspaceId: string): Promise<{ pushed: number; pulled: number }> {
  const state = await db.sync_state.get(workspaceId);
  if (!state?.syncEnabled) throw new SyncApiError(403, 'sync_not_enabled');
  if (account.currentSession?.workspace.id !== workspaceId) throw new SyncApiError(403, 'workspace_mismatch');
  let pushed = 0;
  const pending = (await db.sync_outbox.where('workspaceId').equals(workspaceId).toArray())
    .filter((op) => op.status === 'pending').sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  for (const op of pending) {
    if (op.entityType !== 'note') continue;
    const dependencies = await Promise.all(op.dependencies.map((id) => db.sync_outbox.get(id)));
    if (dependencies.some((item) => item?.status === 'blocked')) continue;
    const raw = op.payload.note && typeof op.payload.note === 'object' ? op.payload.note as Record<string, unknown> : op.payload;
    const payload = toRemoteNote(raw, op.entityId);
    const command = { workspace_id: workspaceId, operation_id: op.id, entity_id: op.entityId, entity_type: 'note',
      schema_version: 1, base_revision: baseRevision(op), payload, deleted: payload.deleted_at !== null };
    try {
      const result = await account.authorized(async (token) => {
        const response = await account.fetchWithToken(account.apiUrl('/api/v1/sync/push'), {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(command),
        }, token);
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new SyncApiError(response.status, typeof data.error === 'string' ? data.error : 'sync_failed');
        return data as PushResult;
      });
      if (result.status === 'accepted') { await db.sync_outbox.delete(op.id); pushed += 1; }
      else if (result.status === 'conflict') {
        await db.transaction('rw', [db.sync_outbox, db.sync_conflicts], async () => {
          await db.sync_outbox.update(op.id, { status: 'blocked', lastErrorCode: 'conflict', updatedAt: new Date().toISOString() });
          await db.sync_conflicts.put({ id: result.conflict_id ?? op.id, workspaceId, operationId: op.id, entityType: 'note',
            entityId: op.entityId, baseRevision: baseRevision(op), localSnapshot: payload, remoteSnapshot: {},
            reason: 'server_revision_conflict', createdAt: new Date().toISOString(), resolvedAt: null });
        });
      } else await db.sync_outbox.update(op.id, { status: 'blocked', lastErrorCode: 'rejected', updatedAt: new Date().toISOString() });
    } catch (error) {
      await db.sync_outbox.update(op.id, { attempts: op.attempts + 1,
        lastErrorCode: error instanceof SyncApiError ? error.code : 'network_error', updatedAt: new Date().toISOString() });
      if (error instanceof SyncApiError && error.status >= 400 && error.status < 500 && error.status !== 429) throw error;
      break;
    }
  }
  let pulled = 0; let cursor = Number(state.cursor ?? '0');
  if (!Number.isSafeInteger(cursor) || cursor < 0) throw new TypeError('Invalid local Sync cursor.');
  for (let page = 0; page < 10; page += 1) {
    const result = await account.authorized(async (token) => {
      const url = account.apiUrl('/api/v1/sync/pull');
      url.searchParams.set('workspace_id', workspaceId); url.searchParams.set('cursor', String(cursor)); url.searchParams.set('limit', '50');
      const response = await account.fetchWithToken(url, { method: 'GET' }, token);
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new SyncApiError(response.status, typeof data.error === 'string' ? data.error : 'sync_failed');
      return data as PullResult;
    });
    if (!Array.isArray(result.changes) || !Number.isSafeInteger(result.next_cursor)) throw new TypeError('Invalid Sync pull response.');
    await db.transaction('rw', [db.notes, db.sync_state], async () => {
      for (const item of result.changes) {
        const change = item.change;
        if (change.entity_type !== 'note' || !Number.isSafeInteger(change.revision) || change.revision < 1) continue;
        if (change.deleted) {
          const existing = await db.notes.get(change.entity_id);
          if (existing) await db.notes.update(change.entity_id, { deletedAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
        } else await db.notes.put(asNote(change.payload, change.entity_id));
        pulled += 1;
      }
      const latest = await db.sync_state.get(workspaceId);
      if (!latest?.syncEnabled) throw new SyncApiError(403, 'sync_disabled');
      await db.sync_state.put({ ...latest, cursor: String(result.next_cursor), lastSuccessfulSyncAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    });
    cursor = result.next_cursor; if (!result.has_more || result.changes.length === 0) break;
  }
  return { pushed, pulled };
}
