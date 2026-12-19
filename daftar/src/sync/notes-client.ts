import type { DaftarDB } from '@/db/db';
import type { Note } from '@/db/types';
import type { SyncOutboxOperation } from './types';
import { newId } from '@/lib/id';
import { SyncAccountClient, SyncApiError } from '@/auth/sync-client';

interface PushResult { status: 'accepted' | 'conflict' | 'rejected'; conflict_id?: string; revision?: number; server_revision?: number }
interface PullChange { sequence: number; operation_id: string; change: { entity_type: string; entity_id: string; revision: number; deleted: boolean; payload: Record<string, unknown> } }
interface PullResult { changes: PullChange[]; next_cursor: number; has_more: boolean }
interface SnapshotStartResult { snapshot_id: string; high_water_sequence: number; record_count: number; expires_at: string }
interface SnapshotRecord { entity_type: string; entity_id: string; revision: number; deleted: boolean; payload: Record<string, unknown> }
interface SnapshotPageResult {
  snapshot_id: string; high_water_sequence: number; record_count: number;
  records: SnapshotRecord[]; next_offset: number; has_more: boolean;
}
function baseRevision(operation: SyncOutboxOperation): number {
  const value = operation.baseRevisions.note ?? 0;
  if (!Number.isSafeInteger(value) || value < 0) throw new TypeError('Invalid note base revision.');
  return value;
}
function toRemoteNote(value: Record<string, unknown>, id: string): Record<string, unknown> {
  return {
    id, title: value.title, content: value.content, category_id: null,
    tags: value.tags, customer_id: null,
    project_id: null, idea_id: null,
    pinned: value.pinned, created_at: value.createdAt ?? value.created_at,
    updated_at: value.updatedAt ?? value.updated_at, deleted_at: value.deletedAt ?? value.deleted_at ?? null,
  };
}
function asNote(payload: Record<string, unknown>, id: string, serverRevision: number, workspaceId: string): Note {
  if (typeof payload.title !== 'string' || typeof payload.content !== 'string' || !Array.isArray(payload.tags)
      || typeof payload.pinned !== 'boolean' || typeof payload.created_at !== 'string' || typeof payload.updated_at !== 'string') {
    throw new TypeError('Invalid remote note payload.');
  }
  const nullable = (v: unknown) => typeof v === 'string' ? v : null;
  return { id, workspaceId, title: payload.title, content: payload.content, categoryId: null,
    tags: payload.tags.filter((v): v is string => typeof v === 'string'), customerId: null,
    projectId: null, ideaId: null, pinned: payload.pinned,
    createdAt: payload.created_at, updatedAt: payload.updated_at, deletedAt: nullable(payload.deleted_at), serverRevision };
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


export interface NotesBootstrapPreview {
  totalLocal: number;
  eligible: number;
  alreadySynced: number;
  alreadyQueued: number;
  deleted: number;
  otherWorkspace: number;
  localReferences: number;
}

/**
 * Read-only inventory for an explicit first-time Notes import.
 * Local-only notes may be bootstrapped into the explicitly selected workspace.
 * Notes already scoped to a different workspace are excluded. Nothing is sent to the network.
 */
export async function previewNotesBootstrap(db: DaftarDB, workspaceId: string): Promise<NotesBootstrapPreview> {
  const state = await db.sync_state.get(workspaceId);
  if (!state?.syncEnabled) throw new SyncApiError(403, 'sync_not_enabled');
  const cursor = Number(state.cursor ?? '0');
  if (!Number.isSafeInteger(cursor) || cursor < 0) throw new TypeError('Invalid local Sync cursor.');
  if (cursor !== 0) throw new SyncApiError(409, 'bootstrap_requires_fresh_cursor');
  const [notes, queued] = await Promise.all([
    db.notes.toArray(),
    db.sync_outbox.toArray(),
  ]);
  const queuedIds = new Set(queued.filter((op) => op.entityType === 'note').map((op) => op.entityId));
  let eligible = 0; let alreadySynced = 0; let alreadyQueued = 0; let deleted = 0; let otherWorkspace = 0; let localReferences = 0;
  for (const note of notes) {
    if (note.workspaceId && note.workspaceId !== workspaceId) { otherWorkspace += 1; continue; }
    const revision = note.serverRevision ?? 0;
    if (!Number.isSafeInteger(revision) || revision < 0) throw new TypeError('Invalid local note server revision.');
    if (revision > 0) { alreadySynced += 1; continue; }
    if (queuedIds.has(note.id)) { alreadyQueued += 1; continue; }
    if (note.categoryId || note.customerId || note.projectId || note.ideaId) { localReferences += 1; continue; }
    eligible += 1;
    if (note.deletedAt) deleted += 1;
  }
  return { totalLocal: notes.length, eligible, alreadySynced, alreadyQueued, deleted, otherWorkspace, localReferences };
}

/**
 * Queue a one-time bootstrap of unsynced local notes. This function performs no
 * HTTP requests: the user must separately press Sync Now to transmit the
 * queued snapshots. Existing server revisions and already queued notes remain
 * untouched; server-side ID collisions become ordinary revision conflicts.
 */
export async function queueNotesBootstrap(db: DaftarDB, workspaceId: string): Promise<number> {
  return db.transaction('rw', [db.notes, db.sync_state, db.sync_outbox], async () => {
    const state = await db.sync_state.get(workspaceId);
    if (!state?.syncEnabled) throw new SyncApiError(403, 'sync_not_enabled');
    const cursor = Number(state.cursor ?? '0');
    if (!Number.isSafeInteger(cursor) || cursor < 0) throw new TypeError('Invalid local Sync cursor.');
    if (cursor !== 0) throw new SyncApiError(409, 'bootstrap_requires_fresh_cursor');
    const [notes, queued] = await Promise.all([
      db.notes.toArray(),
      db.sync_outbox.toArray(),
    ]);
    const queuedIds = new Set(queued.filter((op) => op.entityType === 'note').map((op) => op.entityId));
    const timestamp = new Date().toISOString();
    const operations: SyncOutboxOperation[] = [];
    for (const note of notes) {
      if (note.workspaceId && note.workspaceId !== workspaceId) continue;
      const revision = note.serverRevision ?? 0;
      if (!Number.isSafeInteger(revision) || revision < 0) throw new TypeError('Invalid local note server revision.');
      if (revision > 0 || queuedIds.has(note.id)) continue;
      if (note.categoryId || note.customerId || note.projectId || note.ideaId) continue;
      const payload = toRemoteNote(note as unknown as Record<string, unknown>, note.id);
      await db.notes.update(note.id, { workspaceId });
      operations.push({
        id: newId(), workspaceId, command: 'note.create', entityType: 'note', entityId: note.id,
        payload: { note: payload }, baseRevisions: { note: 0 }, dependencies: [], status: 'pending',
        attempts: 0, nextAttemptAt: null, lastErrorCode: null, createdAt: timestamp, updatedAt: timestamp,
      });
    }
    if (operations.length > 0) await db.sync_outbox.bulkAdd(operations);
    return operations.length;
  });
}

export type NoteConflictResolution = 'keep_local' | 'use_remote';

/**
 * Resolve an already-fetched Notes conflict explicitly.
 *
 * The remote snapshot must have arrived through Pull before this operation can
 * proceed. "keep_local" coalesces every queued operation for the note into one
 * fresh update based on the latest server revision. "use_remote" applies the
 * server snapshot and discards queued local operations for that note. Neither
 * choice sends data immediately; the next explicit Sync Now performs the push.
 */
export async function resolveNoteConflict(
  db: DaftarDB,
  conflictId: string,
  resolution: NoteConflictResolution,
): Promise<{ entityId: string; serverRevision: number; queuedLocalUpdate: boolean }> {
  if (resolution !== 'keep_local' && resolution !== 'use_remote') {
    throw new TypeError('Invalid Notes conflict resolution.');
  }
  const timestamp = new Date().toISOString();
  return db.transaction('rw', [db.notes, db.sync_state, db.sync_outbox, db.sync_conflicts], async () => {
    const conflict = await db.sync_conflicts.get(conflictId);
    if (!conflict || conflict.resolvedAt) throw new SyncApiError(404, 'conflict_not_found');
    if (conflict.entityType !== 'note') throw new SyncApiError(400, 'unsupported_conflict_entity');
    const state = await db.sync_state.get(conflict.workspaceId);
    if (!state?.syncEnabled) throw new SyncApiError(403, 'sync_not_enabled');
    const currentNote = await db.notes.get(conflict.entityId);
    if (currentNote?.workspaceId && currentNote.workspaceId !== conflict.workspaceId) {
      throw new SyncApiError(409, 'note_workspace_scope_mismatch');
    }
    if (currentNote && (currentNote.categoryId || currentNote.customerId || currentNote.projectId || currentNote.ideaId)) {
      throw new SyncApiError(409, 'note_local_references_unavailable');
    }

    const serverRevision = conflict.remoteSnapshot.serverRevision;
    if (!Number.isSafeInteger(serverRevision) || (serverRevision as number) < 1) {
      throw new SyncApiError(409, 'remote_snapshot_unavailable');
    }
    const revision = serverRevision as number;
    const remotePayload = { ...conflict.remoteSnapshot };
    delete remotePayload.serverRevision;
    // Validate the full remote note for either resolution choice; a revision
    // number without a usable snapshot is not enough to rebase local work.
    const remote = asNote(remotePayload, conflict.entityId, revision, conflict.workspaceId);
    const queued = await db.sync_outbox.where('workspaceId').equals(conflict.workspaceId)
      .filter((operation) => operation.entityType === 'note' && operation.entityId === conflict.entityId).toArray();

    if (resolution === 'keep_local') {
      const local = await db.notes.get(conflict.entityId);
      if (!local) throw new SyncApiError(409, 'local_note_missing');
      const rebased: Note = { ...local, workspaceId: conflict.workspaceId, serverRevision: revision };
      const payload = toRemoteNote(rebased as unknown as Record<string, unknown>, rebased.id);
      await db.notes.put(rebased);
      await db.sync_outbox.bulkDelete(queued.map((operation) => operation.id));
      const operation: SyncOutboxOperation = {
        id: newId(), workspaceId: conflict.workspaceId, command: 'note.update',
        entityType: 'note', entityId: conflict.entityId, payload: { note: payload },
        baseRevisions: { note: revision }, dependencies: [], status: 'pending',
        attempts: 0, nextAttemptAt: null, lastErrorCode: null,
        createdAt: timestamp, updatedAt: timestamp,
      };
      await db.sync_outbox.add(operation);
    } else {
      await db.notes.put(remote);
      await db.sync_outbox.bulkDelete(queued.map((operation) => operation.id));
    }

    const openConflicts = await db.sync_conflicts.where('workspaceId').equals(conflict.workspaceId)
      .filter((item) => item.entityType === 'note' && item.entityId === conflict.entityId && item.resolvedAt === null)
      .toArray();
    for (const item of openConflicts) {
      await db.sync_conflicts.update(item.id, { resolvedAt: timestamp });
    }
    return { entityId: conflict.entityId, serverRevision: revision, queuedLocalUpdate: resolution === 'keep_local' };
  });
}
/**
 * Rebuilds the selected workspace from an immutable server snapshot. All pages
 * are validated before the single local apply transaction; local-only data,
 * other workspaces, Outbox entries and unresolved conflicts are preserved.
 */
async function recoverNotesFromSnapshot(
  db: DaftarDB,
  account: SyncAccountClient,
  workspaceId: string,
  expectedCursor: number,
): Promise<{ cursor: number; pulled: number }> {
  const started = await account.authorized(async (token) => {
    const response = await account.fetchWithToken(account.apiUrl('/api/v1/sync/snapshot'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspace_id: workspaceId }),
    }, token);
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new SyncApiError(response.status, typeof data.error === 'string' ? data.error : 'snapshot_failed');
    return data as SnapshotStartResult;
  });
  if (typeof started.snapshot_id !== 'string' || !started.snapshot_id
      || !Number.isSafeInteger(started.high_water_sequence) || started.high_water_sequence < 0
      || !Number.isSafeInteger(started.record_count) || started.record_count < 0 || started.record_count > 10000
      || typeof started.expires_at !== 'string') {
    throw new TypeError('Invalid Sync snapshot start response.');
  }

  let offset = 0;
  let records: SnapshotRecord[] = [];
  const seen = new Set<string>();
  try {
    let firstPage = true;
    while (firstPage || offset < started.record_count) {
      firstPage = false;
      const page = await account.authorized(async (token) => {
        const url = account.apiUrl('/api/v1/sync/snapshot');
        url.searchParams.set('workspace_id', workspaceId);
        url.searchParams.set('snapshot_id', started.snapshot_id);
        url.searchParams.set('offset', String(offset));
        url.searchParams.set('limit', '100');
        const response = await account.fetchWithToken(url, { method: 'GET' }, token);
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new SyncApiError(response.status, typeof data.error === 'string' ? data.error : 'snapshot_failed');
        return data as SnapshotPageResult;
      });
      if (page.snapshot_id !== started.snapshot_id || page.high_water_sequence !== started.high_water_sequence
          || page.record_count !== started.record_count || !Array.isArray(page.records)
          || !Number.isSafeInteger(page.next_offset) || typeof page.has_more !== 'boolean'
          || page.records.length > 100 || page.next_offset !== offset + page.records.length
          || (page.has_more && page.records.length === 0)) {
        throw new TypeError('Invalid Sync snapshot page.');
      }
      for (const record of page.records) {
        if (typeof record.entity_type !== 'string' || typeof record.entity_id !== 'string'
            || !Number.isSafeInteger(record.revision) || record.revision < 1
            || typeof record.deleted !== 'boolean' || !record.payload || typeof record.payload !== 'object'
            || Array.isArray(record.payload)) {
          throw new TypeError('Invalid Sync snapshot record.');
        }
        const key = record.entity_type + ':' + record.entity_id;
        if (seen.has(key)) throw new TypeError('Duplicate Sync snapshot record.');
        seen.add(key);
        records.push(record);
      }
      offset = page.next_offset;
      if (!page.has_more) break;
      if (offset >= started.record_count) throw new TypeError('Sync snapshot page boundary is inconsistent.');
    }
    if (records.length !== started.record_count || offset !== started.record_count) {
      throw new TypeError('Sync snapshot is incomplete.');
    }

    let pulled = 0;
    await db.transaction('rw', [db.notes, db.sync_state, db.sync_outbox, db.sync_conflicts], async () => {
      const latestState = await db.sync_state.get(workspaceId);
      if (!latestState?.syncEnabled) throw new SyncApiError(403, 'sync_disabled');
      const latestCursor = Number(latestState.cursor ?? '0');
      if (!Number.isSafeInteger(latestCursor) || latestCursor !== expectedCursor) {
        throw new SyncApiError(409, 'sync_cursor_changed');
      }
      for (const record of records) {
        if (record.entity_type !== 'note') continue;
        const existing = await db.notes.get(record.entity_id);
        if (existing && (existing.workspaceId ?? null) === workspaceId
            && (existing.serverRevision ?? 0) >= record.revision) continue;
        const pending = await db.sync_outbox.where('workspaceId').equals(workspaceId)
          .filter((operation) => operation.status === 'pending' && operation.entityType === 'note' && operation.entityId === record.entity_id).first();
        const blocked = await db.sync_outbox.where('workspaceId').equals(workspaceId)
          .filter((operation) => operation.status === 'blocked' && operation.entityType === 'note' && operation.entityId === record.entity_id).first();
        const priorConflict = await db.sync_conflicts.where('workspaceId').equals(workspaceId)
          .filter((conflict) => conflict.entityType === 'note' && conflict.entityId === record.entity_id && conflict.resolvedAt === null).first();
        const remoteSnapshot = { ...record.payload, serverRevision: record.revision };
        if (pending || blocked || priorConflict) {
          const protectedOperation = blocked ?? pending ?? await db.sync_outbox.get(priorConflict!.operationId);
          if (priorConflict) {
            await db.sync_conflicts.update(priorConflict.id, { remoteSnapshot });
          } else if (protectedOperation) {
            const localRaw = protectedOperation.payload.note && typeof protectedOperation.payload.note === 'object'
              ? protectedOperation.payload.note as Record<string, unknown> : protectedOperation.payload;
            await db.sync_conflicts.add({
              id: newId(), workspaceId, operationId: protectedOperation.id, entityType: 'note',
              entityId: record.entity_id, baseRevision: baseRevision(protectedOperation),
              localSnapshot: toRemoteNote(localRaw, record.entity_id), remoteSnapshot,
              reason: 'remote_change_while_local_pending', createdAt: new Date().toISOString(), resolvedAt: null,
            });
          }
          if (protectedOperation) {
            await db.sync_outbox.update(protectedOperation.id, {
              status: 'blocked', lastErrorCode: 'conflict', updatedAt: new Date().toISOString(),
            });
          }
          continue;
        }
        if (existing && ((existing.workspaceId ?? null) !== workspaceId || (existing.serverRevision ?? 0) === 0)) {
          const operationId = newId();
          const timestamp = new Date().toISOString();
          await db.sync_outbox.add({
            id: operationId, workspaceId, command: 'note.workspace_collision', entityType: 'note', entityId: record.entity_id,
            payload: { note: existing }, baseRevisions: { note: existing.serverRevision ?? 0 }, dependencies: [],
            status: 'blocked', attempts: 0, nextAttemptAt: null, lastErrorCode: 'workspace_collision',
            createdAt: timestamp, updatedAt: timestamp,
          });
          await db.sync_conflicts.add({
            id: newId(), workspaceId, operationId, entityType: 'note', entityId: record.entity_id,
            baseRevision: existing.serverRevision ?? 0,
            localSnapshot: toRemoteNote(existing as unknown as Record<string, unknown>, existing.id),
            remoteSnapshot, reason: 'note_workspace_scope_collision', createdAt: timestamp, resolvedAt: null,
          });
          continue;
        }
        if (record.deleted) {
          if (existing) {
            const deletedAt = typeof record.payload.deleted_at === 'string' ? record.payload.deleted_at : new Date().toISOString();
            await db.notes.update(record.entity_id, { workspaceId, deletedAt, updatedAt: deletedAt, serverRevision: record.revision });
            pulled += 1;
          }
        } else {
          await db.notes.put(asNote(record.payload, record.entity_id, record.revision, workspaceId));
          pulled += 1;
        }
      }
      await db.sync_state.put({
        ...latestState,
        cursor: String(started.high_water_sequence),
        lastSuccessfulSyncAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    });
    return { cursor: started.high_water_sequence, pulled };
  } finally {
    try {
      await account.authorized(async (token) => {
        const url = account.apiUrl('/api/v1/sync/snapshot');
        url.searchParams.set('workspace_id', workspaceId);
        url.searchParams.set('snapshot_id', started.snapshot_id);
        const response = await account.fetchWithToken(url, { method: 'DELETE' }, token);
        if (!response.ok) throw new SyncApiError(response.status, 'snapshot_close_failed');
      });
    } catch {
      // Expired snapshots are removed by the server's bounded TTL cleanup.
    }
  }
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
    const blockedForEntity = await db.sync_outbox.where('workspaceId').equals(workspaceId)
      .filter((item) => item.status === 'blocked' && item.entityType === 'note' && item.entityId === op.entityId).first();
    if (blockedForEntity) continue;
    const localNote = await db.notes.get(op.entityId);
    if (!localNote || (localNote.workspaceId ?? null) !== workspaceId
        || localNote.categoryId || localNote.customerId || localNote.projectId || localNote.ideaId) {
      await db.sync_outbox.update(op.id, {
        status: 'blocked', lastErrorCode: 'workspace_scope_mismatch', updatedAt: new Date().toISOString(),
      });
      continue;
    }
    const currentBaseRevision = localNote.serverRevision ?? baseRevision(op);
    const raw = op.payload.note && typeof op.payload.note === 'object' ? op.payload.note as Record<string, unknown> : op.payload;
    const payload = toRemoteNote(raw, op.entityId);
    const command = { workspace_id: workspaceId, operation_id: op.id, entity_id: op.entityId, entity_type: 'note',
      schema_version: 1, base_revision: currentBaseRevision, payload, deleted: payload.deleted_at !== null };
    try {
      const result = await account.authorized(async (token) => {
        const response = await account.fetchWithToken(account.apiUrl('/api/v1/sync/push'), {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(command),
        }, token);
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new SyncApiError(response.status, typeof data.error === 'string' ? data.error : 'sync_failed');
        return data as PushResult;
      });
      if (result.status === 'accepted') {
        if (!Number.isSafeInteger(result.revision) || (result.revision ?? 0) < 1) {
          throw new TypeError('Invalid accepted Sync revision.');
        }
        const committed = await db.transaction('rw', [db.notes, db.sync_outbox], async () => {
          const latest = await db.notes.get(op.entityId);
          if (!latest || (latest.workspaceId && latest.workspaceId !== workspaceId)) {
            await db.sync_outbox.update(op.id, { status: 'blocked', lastErrorCode: 'workspace_scope_mismatch', updatedAt: new Date().toISOString() });
            return false;
          }
          if (latest) await db.notes.update(op.entityId, { workspaceId, serverRevision: result.revision });
          await db.sync_outbox.delete(op.id);
          return true;
        });
        if (committed) pushed += 1;
      }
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
  let resyncAttempted = false;
  for (let page = 0; page < 10; page += 1) {
    let result: PullResult;
    try {
      result = await account.authorized(async (token) => {
        const url = account.apiUrl('/api/v1/sync/pull');
        url.searchParams.set('workspace_id', workspaceId); url.searchParams.set('cursor', String(cursor)); url.searchParams.set('limit', '50');
        const response = await account.fetchWithToken(url, { method: 'GET' }, token);
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new SyncApiError(response.status, typeof data.error === 'string' ? data.error : 'sync_failed');
        return data as PullResult;
      });
    } catch (error) {
      if (error instanceof SyncApiError && error.code === 'resync_required' && !resyncAttempted) {
        const recovered = await recoverNotesFromSnapshot(db, account, workspaceId, cursor);
        pulled += recovered.pulled;
        cursor = recovered.cursor;
        resyncAttempted = true;
        continue;
      }
      throw error;
    }
    if (!Array.isArray(result.changes) || !Number.isSafeInteger(result.next_cursor)
        || result.next_cursor < cursor || typeof result.has_more !== 'boolean') {
      throw new TypeError('Invalid Sync pull response.');
    }
    const committedCursor = await db.transaction('rw', [db.notes, db.sync_state, db.sync_outbox, db.sync_conflicts], async () => {
      for (const item of result.changes) {
        const change = item.change;
        if (change.entity_type !== 'note' || !Number.isSafeInteger(change.revision) || change.revision < 1) continue;
        const existing = await db.notes.get(change.entity_id);
        if (existing && (existing.workspaceId ?? null) === workspaceId
            && (existing.serverRevision ?? 0) >= change.revision) continue;
        const localPending = await db.sync_outbox.where('workspaceId').equals(workspaceId)
          .filter((operation) => operation.status === 'pending' && operation.entityType === 'note' && operation.entityId === change.entity_id).first();
        const localBlocked = await db.sync_outbox.where('workspaceId').equals(workspaceId)
          .filter((operation) => operation.status === 'blocked' && operation.entityType === 'note' && operation.entityId === change.entity_id).first();
        // Never replace a local edit that has not been accepted by the server.
        // A remote change can race with a local edit created after the Push phase
        // began; preserve that snapshot as a conflict before advancing the cursor.
        if (localPending || localBlocked) {
          const protectedOperation = localBlocked ?? localPending!;
          const remoteSnapshot = { ...change.payload, serverRevision: change.revision };
          const conflict = await db.sync_conflicts.where('operationId').equals(protectedOperation.id).first();
          if (conflict) {
            await db.sync_conflicts.update(conflict.id, { remoteSnapshot });
          } else {
            const localRaw = protectedOperation.payload.note && typeof protectedOperation.payload.note === 'object'
              ? protectedOperation.payload.note as Record<string, unknown> : protectedOperation.payload;
            await db.sync_conflicts.add({
              id: newId(), workspaceId, operationId: protectedOperation.id, entityType: 'note',
              entityId: protectedOperation.entityId, baseRevision: baseRevision(protectedOperation),
              localSnapshot: toRemoteNote(localRaw, protectedOperation.entityId), remoteSnapshot,
              reason: 'remote_change_while_local_pending', createdAt: new Date().toISOString(), resolvedAt: null,
            });
          }
          await db.sync_outbox.update(protectedOperation.id, {
            status: 'blocked', lastErrorCode: 'conflict', updatedAt: new Date().toISOString(),
          });
          continue;
        }
        if (existing && ((existing.workspaceId ?? null) !== workspaceId || (existing.serverRevision ?? 0) === 0)) {
          const operationId = newId();
          const timestamp = new Date().toISOString();
          await db.sync_outbox.add({
            id: operationId, workspaceId, command: 'note.workspace_collision', entityType: 'note', entityId: change.entity_id,
            payload: { note: existing }, baseRevisions: { note: existing.serverRevision ?? 0 }, dependencies: [],
            status: 'blocked', attempts: 0, nextAttemptAt: null, lastErrorCode: 'workspace_collision',
            createdAt: timestamp, updatedAt: timestamp,
          });
          await db.sync_conflicts.add({
            id: newId(), workspaceId, operationId, entityType: 'note', entityId: change.entity_id,
            baseRevision: existing.serverRevision ?? 0,
            localSnapshot: toRemoteNote(existing as unknown as Record<string, unknown>, existing.id),
            remoteSnapshot: { ...change.payload, serverRevision: change.revision },
            reason: 'note_workspace_scope_collision', createdAt: timestamp, resolvedAt: null,
          });
          continue;
        }
        if (change.deleted) {
          if (existing) {
            const deletedAt = typeof change.payload.deleted_at === 'string'
              ? change.payload.deleted_at : (typeof change.payload.updated_at === 'string' ? change.payload.updated_at : new Date().toISOString());
            await db.notes.update(change.entity_id, { workspaceId, deletedAt, updatedAt: deletedAt, serverRevision: change.revision });
          }
        } else await db.notes.put(asNote(change.payload, change.entity_id, change.revision, workspaceId));
        pulled += 1;
      }
      const latest = await db.sync_state.get(workspaceId);
      if (!latest?.syncEnabled) throw new SyncApiError(403, 'sync_disabled');
      const latestCursor = Number(latest.cursor ?? '0');
      if (!Number.isSafeInteger(latestCursor) || latestCursor < 0) throw new TypeError('Invalid concurrent Sync cursor.');
      const nextCursor = Math.max(latestCursor, result.next_cursor);
      await db.sync_state.put({ ...latest, cursor: String(nextCursor), lastSuccessfulSyncAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
      return nextCursor;
    });
    cursor = committedCursor;
    if (committedCursor > result.next_cursor || !result.has_more || result.changes.length === 0) break;
  }
  return { pushed, pulled };
}
