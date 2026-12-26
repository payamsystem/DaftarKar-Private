import type { DaftarDB } from '@/db/db';
import type { EntityType } from '@/db/types';
import type { SyncAccountClient } from '@/auth/sync-client';
import { SyncApiError } from '@/auth/sync-client';
import { newId } from '@/lib/id';
import { normalizeIncomingSyncEntity, SYNC_ENTITY_REGISTRY, SYNC_ENTITY_TYPES } from './registry';
import type { SyncConflict, SyncOutboxOperation, SyncState } from './types';
import { acknowledgeWorkspaceTombstone } from './tombstones';

interface SnapshotItem {
  entity_type: string; entity_id: string; revision: number; deleted: boolean;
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
interface StagedItem {
  id: string; sessionId: string; workspaceId: string; ordinal: number; createdAt: string;
  item: Record<string, unknown>;
}
export interface WorkspaceSnapshotResult {
  workspaceId: string; snapshotSequence: number; received: number; applied: number;
  conflicts: number; preservedLocal: number;
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const isoNow = () => new Date().toISOString();
function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
function isInteger(value: unknown, min = 0): value is number {
  return Number.isSafeInteger(value) && (value as number) >= min;
}
function canonical(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  if (isRecord(value)) return '{' + Object.keys(value).sort().map((key) => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}';
  const encoded = JSON.stringify(value);
  if (encoded === undefined) throw new TypeError('Invalid Snapshot JSON.');
  return encoded;
}
async function pageDigest(items: SnapshotItem[]): Promise<string> {
  const bytes = new TextEncoder().encode(items.map(canonical).join('\n'));
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
}
async function snapshotApi<T>(
  account: SyncAccountClient, method: 'GET' | 'POST', path: string, token: string, body?: unknown,
): Promise<T> {
  return account.authorized(async (accessToken) => {
    const headers = new Headers(body === undefined ? {} : { 'Content-Type': 'application/json' });
    if (token) headers.set('X-Snapshot-Token', token);
    const response = await account.fetchWithToken(account.apiUrl(path), {
      method, headers, ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    }, accessToken);
    const data: unknown = await response.json().catch(() => ({}));
    if (!response.ok) throw new SyncApiError(response.status,
      isRecord(data) && typeof data.error === 'string' ? data.error : 'snapshot_failed');
    if (!isRecord(data)) throw new TypeError('Invalid Snapshot API response.');
    return data as T;
  });
}
async function finishSnapshot(account: SyncAccountClient, sessionId: string, token: string, abort = false): Promise<void> {
  await snapshotApi(account, 'POST', '/api/v1/sync/snapshot/finish', token, {
    session_id: sessionId, snapshot_token: token, ...(abort ? { abort: true } : {}),
  });
}
function tableFor(db: DaftarDB, type: EntityType) {
  return db.table(SYNC_ENTITY_REGISTRY[type].table);
}

async function findUniqueCollision(
  db: DaftarDB, type: EntityType, remote: Record<string, unknown>,
): Promise<Record<string, unknown> | undefined> {
  const name = typeof remote.name === 'string' ? remote.name : null;
  if (!name) return undefined;
  const candidate = type === 'account' ? await db.accounts.where('name').equals(name).first()
    : type === 'channel' ? await db.advertising_channels.where('name').equals(name).first()
    : type === 'category' && typeof remote.kind === 'string'
      ? await db.categories.where('[kind+name]').equals([remote.kind, name]).first() : undefined;
  return candidate && candidate.id !== remote.id ? candidate as unknown as Record<string, unknown> : undefined;
}
function topologicalEntityTypes(): EntityType[] {
  const result: EntityType[] = [];
  const visiting = new Set<EntityType>();
  const visited = new Set<EntityType>();
  const visit = (type: EntityType) => {
    if (visited.has(type)) return;
    if (visiting.has(type)) return;
    visiting.add(type);
    for (const dependency of SYNC_ENTITY_REGISTRY[type].dependencies) visit(dependency);
    visiting.delete(type); visited.add(type); result.push(type);
  };
  for (const type of SYNC_ENTITY_TYPES) visit(type);
  return result;
}
function normalizeSnapshotItem(item: SnapshotItem, workspaceId: string): { type: EntityType; value: Record<string, unknown>; legacyContact: boolean } {
  if (!isRecord(item) || typeof item.entity_type !== 'string' || !UUID.test(item.entity_id)
      || !isInteger(item.revision, 1) || typeof item.deleted !== 'boolean' || !isRecord(item.payload)) {
    throw new TypeError('Invalid generic Snapshot item.');
  }
  const normalized = normalizeIncomingSyncEntity(item.entity_type, item.payload);
  const value = normalized.payload;
  if (!isRecord(value) || (value.id !== undefined && value.id !== item.entity_id)) {
    throw new TypeError('Snapshot entity identity mismatch.');
  }
  if (typeof value.createdAt !== 'string' || typeof value.updatedAt !== 'string') {
    throw new TypeError('Snapshot entity timestamps are missing.');
  }
  const deletedAt = typeof value.deletedAt === 'string' ? value.deletedAt : null;
  if (item.deleted !== (deletedAt !== null)) throw new TypeError('Snapshot tombstone marker mismatch.');
  return {
    type: normalized.type,
    legacyContact: normalized.legacyContact,
    value: { ...value, id: item.entity_id, workspaceId, serverRevision: item.revision, syncDirty: false, deletedAt },
  };
}

/**
 * Generic all-entity snapshot restore. It stages and verifies every page before
 * touching live stores, then applies the snapshot atomically. Local-only records
 * are never imported implicitly; pending edits and cross-Workspace ID collisions
 * are quarantined as conflicts instead of being overwritten or deleted.
 */
export async function restoreWorkspaceSnapshot(
  db: DaftarDB, account: SyncAccountClient, workspaceId: string,
): Promise<WorkspaceSnapshotResult> {
  const state = await db.sync_state.get(workspaceId);
  const session = account.currentSession;
  if (!state?.syncEnabled || state.protocolVersion !== 2) throw new SyncApiError(403, 'sync_not_enabled');
  if (!session || session.workspace.id !== workspaceId) throw new SyncApiError(403, 'workspace_mismatch');
  if (session.deviceId !== state.deviceId) throw new SyncApiError(403, 'device_mismatch');

  const created = await snapshotApi<SnapshotCreate>(account, 'POST', '/api/v1/sync/snapshot/create', '',
    { workspace_id: workspaceId, page_size: 50 });
  if (created.workspace_id !== workspaceId || !UUID.test(created.session_id)
      || !/^[a-f0-9]{64}$/.test(created.snapshot_token) || !isInteger(created.snapshot_sequence)
      || !isInteger(created.item_count) || created.item_count > 10000
      || !isInteger(created.page_size, 1) || created.page_size > 100
      || !isInteger(created.expires_in_seconds, 1)) throw new TypeError('Invalid Snapshot creation response.');

  const { session_id: sessionId, snapshot_token: token } = created;
  let completed = false;
  try {
    const staleBefore = Date.now() - 30 * 60 * 1000;
    await db.snapshot_staging.where('workspaceId').equals(workspaceId)
      .filter((entry) => !Number.isFinite(Date.parse(entry.createdAt)) || Date.parse(entry.createdAt) < staleBefore).delete();
    const stagedAt = isoNow();
    const pageCount = Math.max(1, Math.ceil(created.item_count / created.page_size));
    let received = 0;
    for (let pageIndex = 0; pageIndex < pageCount; pageIndex += 1) {
      const result = await snapshotApi<SnapshotPage>(account, 'GET',
        '/api/v1/sync/snapshot/page?session_id=' + encodeURIComponent(sessionId) + '&page=' + pageIndex, token);
      const expectedLength = Math.min(created.page_size, created.item_count - pageIndex * created.page_size);
      if (result.session_id !== sessionId || result.workspace_id !== workspaceId
          || result.snapshot_sequence !== created.snapshot_sequence || result.page_index !== pageIndex
          || result.page_count !== pageCount || result.item_count !== created.item_count
          || result.next_page !== pageIndex + 1 || !Array.isArray(result.items)
          || result.items.length !== expectedLength || typeof result.done !== 'boolean'
          || result.done !== (pageIndex + 1 >= pageCount) || !/^[a-f0-9]{64}$/.test(result.page_digest)) {
        throw new TypeError('Snapshot page metadata mismatch.');
      }
      if (await pageDigest(result.items) !== result.page_digest) throw new SyncApiError(409, 'snapshot_digest_mismatch');
      const staged: StagedItem[] = result.items.map((item, index) => {
        normalizeSnapshotItem(item, workspaceId);
        return { id: sessionId + ':' + (pageIndex * created.page_size + index), sessionId, workspaceId,
          ordinal: pageIndex * created.page_size + index, createdAt: stagedAt, item: item as unknown as Record<string, unknown> };
      });
      await db.snapshot_staging.bulkPut(staged);
      received += staged.length;
    }
    if (received !== created.item_count
        || await db.snapshot_staging.where('sessionId').equals(sessionId).count() !== created.item_count) {
      throw new SyncApiError(409, 'snapshot_item_count_mismatch');
    }

    const staged = await db.snapshot_staging.where('sessionId').equals(sessionId).sortBy('ordinal');
    const remoteRecords = staged.map((entry) => normalizeSnapshotItem(entry.item as unknown as SnapshotItem, workspaceId));
    const unique = new Set<string>();
    for (const entry of remoteRecords) {
      const key = entry.type + ':' + String(entry.value.id);
      if (unique.has(key)) throw new SyncApiError(409, 'snapshot_duplicate_entity');
      unique.add(key);
    }

    const domainTables = SYNC_ENTITY_TYPES.map((type) => tableFor(db, type));
    const result = await db.transaction('rw',
      [...domainTables, db.sync_state, db.sync_outbox, db.sync_conflicts, db.sync_tombstones, db.snapshot_staging],
      async () => {
        const latest = await db.sync_state.get(workspaceId);
        const currentSession = account.currentSession;
        if (!latest?.syncEnabled || latest.protocolVersion !== 2 || !currentSession
            || currentSession.workspace.id !== workspaceId || currentSession.deviceId !== latest.deviceId) {
          throw new SyncApiError(403, 'workspace_selection_changed');
        }
        const outbox = await db.sync_outbox.where('workspaceId').equals(workspaceId).toArray();
        const protectedOps = outbox.filter((op) => op.status === 'pending' || op.status === 'blocked');
        const protectedKeys = new Set(protectedOps.map((op) => op.entityType + ':' + op.entityId));
        const remoteKeys = new Set(remoteRecords.map((entry) => entry.type + ':' + String(entry.value.id)));
        let applied = 0; let conflicts = 0; let preservedLocal = 0;

        for (const entry of remoteRecords) {
          const key = entry.type + ':' + String(entry.value.id);
          const table = tableFor(db, entry.type);
          const local = await table.get(String(entry.value.id)) as Record<string, unknown> | undefined;
          const uniqueCollision = await findUniqueCollision(db, entry.type, entry.value);
          const localScopeCollision = !!local && (local.workspaceId ?? null) !== workspaceId;
          const collisionRecord = localScopeCollision ? local : uniqueCollision ?? local;
          const matchingOp = protectedOps.find((op) => op.entityType === entry.type && op.entityId === entry.value.id);
          const legacyContactCollision = entry.legacyContact && !!local;
          if (localScopeCollision || uniqueCollision || matchingOp || legacyContactCollision) {
            const localSnapshot = matchingOp?.payload?.[entry.type] && isRecord(matchingOp.payload[entry.type])
              ? matchingOp.payload[entry.type] as Record<string, unknown> : (collisionRecord ?? {});
            const operationId = matchingOp?.id ?? newId();
            const now = isoNow();
            if (matchingOp) {
              await db.sync_outbox.update(operationId, { status: 'blocked', lastErrorCode: 'snapshot_conflict', updatedAt: now });
            } else {
              const collision: SyncOutboxOperation = {
                id: operationId, workspaceId, command: entry.type + '.snapshot_collision',
                entityType: entry.type, entityId: String(entry.value.id),
                payload: { [entry.type]: localSnapshot }, baseRevisions: { [entry.type]: Number(collisionRecord?.serverRevision ?? matchingOp?.baseRevisions[entry.type] ?? 0) },
                dependencies: [], status: 'blocked', attempts: 0, nextAttemptAt: null,
                lastErrorCode: 'snapshot_workspace_collision', createdAt: now, updatedAt: now,
              };
              await db.sync_outbox.add(collision);
            }
            const remoteSnapshot = entry.value;
            const prior = await db.sync_conflicts.where('operationId').equals(operationId)
              .filter((conflict) => conflict.resolvedAt === null).first();
            if (prior) await db.sync_conflicts.update(prior.id, {
              localSnapshot, remoteSnapshot, baseRevision: Number(collisionRecord?.serverRevision ?? matchingOp?.baseRevisions[entry.type] ?? 0),
              reason: localScopeCollision ? 'snapshot_workspace_collision' : uniqueCollision ? 'snapshot_unique_index_collision' : legacyContactCollision ? 'legacy_contact_customer_collision' : 'snapshot_local_pending',
            });
            else {
              const conflict: SyncConflict = {
                id: newId(), workspaceId, operationId, entityType: entry.type, entityId: String(entry.value.id),
                baseRevision: Number(collisionRecord?.serverRevision ?? matchingOp?.baseRevisions[entry.type] ?? 0),
                localSnapshot, remoteSnapshot,
                reason: localScopeCollision ? 'snapshot_workspace_collision' : uniqueCollision ? 'snapshot_unique_index_collision' : legacyContactCollision ? 'legacy_contact_customer_collision' : 'snapshot_local_pending',
                createdAt: now, resolvedAt: null,
              };
              await db.sync_conflicts.add(conflict);
            }
            conflicts += 1; preservedLocal += collisionRecord || matchingOp ? 1 : 0;
            continue;
          }
          await table.put(entry.value);
          await acknowledgeWorkspaceTombstone(db, { workspaceId, entityType: entry.type,
            entityId: String(entry.value.id),
            deletedAt: typeof entry.value.deletedAt === 'string' ? entry.value.deletedAt : null,
            serverRevision: Number(entry.value.serverRevision),
          });
          if (entry.type === 'installment') {
            // Installments may be referenced by transactions; their IDs remain stable.
          }
          applied += 1;
        }

        // A server snapshot is authoritative for its Workspace, but absence never
        // causes local data loss. Missing local scoped rows are retained and flagged.
        for (const type of topologicalEntityTypes()) {
          const table = tableFor(db, type);
          const localRows = await table.where('workspaceId').equals(workspaceId).toArray() as Array<Record<string, unknown>>;
          for (const local of localRows) {
            const key = type + ':' + String(local.id);
            if (remoteKeys.has(key) || protectedKeys.has(key)) continue;
            const existing = protectedOps.find((op) => op.entityType === type && op.entityId === local.id);
            const operationId = existing?.id ?? newId();
            const now = isoNow();
            if (!existing) {
              await db.sync_outbox.add({
                id: operationId, workspaceId, command: type + '.snapshot_missing_remote',
                entityType: type, entityId: String(local.id), payload: { [type]: local },
                baseRevisions: { [type]: Number(local.serverRevision ?? 0) }, dependencies: [],
                status: 'blocked', attempts: 0, nextAttemptAt: null,
                lastErrorCode: 'snapshot_missing_remote', createdAt: now, updatedAt: now,
              });
            }
            const prior = await db.sync_conflicts.where('operationId').equals(operationId)
              .filter((conflict) => conflict.resolvedAt === null).first();
            if (!prior) await db.sync_conflicts.add({
              id: newId(), workspaceId, operationId, entityType: type, entityId: String(local.id),
              baseRevision: Number(local.serverRevision ?? 0), localSnapshot: local, remoteSnapshot: {},
              reason: 'snapshot_missing_remote_record', createdAt: now, resolvedAt: null,
            });
            conflicts += 1; preservedLocal += 1;
          }
        }
        await db.sync_state.put({ ...latest, cursor: String(created.snapshot_sequence), lastSuccessfulSyncAt: isoNow(), updatedAt: isoNow() });
        await db.snapshot_staging.where('sessionId').equals(sessionId).delete();
        return { applied, conflicts, preservedLocal };
      });

    // The full snapshot has been atomically applied locally. Its high-water mark
    // acknowledges every change (including tombstones) through that sequence.
    const acknowledgement = await snapshotApi<{ acknowledged_sequence: number }>(
      account, 'POST', '/api/v1/sync/acknowledge', '', {
        workspace_id: workspaceId, acknowledged_sequence: created.snapshot_sequence,
      },
    );
    if (acknowledgement.acknowledged_sequence !== created.snapshot_sequence) {
      throw new TypeError('Invalid Snapshot acknowledgement response.');
    }
    await finishSnapshot(account, sessionId, token);
    completed = true;
    return { workspaceId, snapshotSequence: created.snapshot_sequence, received, ...result };
  } catch (error) {
    if (!completed) {
      try { await finishSnapshot(account, sessionId, token, true); } catch { /* server session expires automatically */ }
    }
    throw error;
  } finally {
    await db.snapshot_staging.where('sessionId').equals(sessionId).delete().catch(() => undefined);
  }
}
