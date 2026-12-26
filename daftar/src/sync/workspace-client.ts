import type { DaftarDB } from '@/db/db';
import type { EntityType } from '@/db/types';
import { newId } from '@/lib/id';
import { SyncAccountClient, SyncApiError } from '@/auth/sync-client';
import { SYNC_ENTITY_REGISTRY, isSyncEntityType, normalizeIncomingSyncEntity, SYNC_ENTITY_TYPES, toSyncWirePayload, fromSyncWirePayload } from './registry';
import { restoreWorkspaceSnapshot } from './workspace-snapshot-client';
import type { SyncConflict, SyncOutboxOperation, SyncState } from './types';
import { acknowledgeWorkspaceTombstone, stageWorkspaceTombstone } from './tombstones';

interface PushResult { status: 'accepted' | 'conflict' | 'rejected'; conflict_id?: string; revision?: number; server_revision?: number; server_snapshot?: Record<string, unknown> }
interface PullChange {
  sequence: number;
  operation_id: string;
  change: { entity_type: string; entity_id: string; revision: number; deleted: boolean; payload: Record<string, unknown> };
}
interface PullResult { changes: PullChange[]; next_cursor: number; has_more: boolean }

function baseRevision(operation: SyncOutboxOperation): number {
  const value = operation.baseRevisions[operation.entityType] ?? 0;
  if (!Number.isSafeInteger(value) || value < 0) throw new TypeError('Invalid Sync base revision.');
  return value;
}

function recordFromOperation(operation: SyncOutboxOperation): Record<string, unknown> {
  const candidate = operation.payload[operation.entityType];
  if (!candidate || typeof candidate !== 'object' || Array.isArray(candidate)) {
    throw new TypeError('Outbox operation does not contain its entity snapshot.');
  }
  return candidate as Record<string, unknown>;
}

function tableFor(db: DaftarDB, entityType: EntityType) {
  return db.table(SYNC_ENTITY_REGISTRY[entityType].table);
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

function nowIso(): string { return new Date().toISOString(); }

async function acknowledgeWorkspaceCursor(
  account: SyncAccountClient, workspaceId: string, sequence: number,
): Promise<void> {
  const result = await account.authorized(async (token) => {
    const response = await account.fetchWithToken(account.apiUrl('/api/v1/sync/acknowledge'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspace_id: workspaceId, acknowledged_sequence: sequence }),
    }, token);
    const data: unknown = await response.json().catch(() => ({}));
    if (!response.ok) throw new SyncApiError(response.status,
      data && typeof data === 'object' && 'error' in data && typeof data.error === 'string' ? data.error : 'sync_acknowledgement_failed');
    return data as { acknowledged_sequence?: number; safe_acknowledgement_floor?: number };
  });
  if (result.acknowledged_sequence !== sequence
      || !Number.isSafeInteger(result.safe_acknowledgement_floor)
      || Number(result.safe_acknowledgement_floor) < 0) {
    throw new TypeError('Invalid Sync acknowledgement response.');
  }
}

/** Explicit user opt-in for the full business Workspace protocol. No data is sent here. */
export async function enableWorkspaceSync(db: DaftarDB, workspaceId: string, deviceId: string): Promise<void> {
  if (!workspaceId.trim() || !deviceId.trim()) throw new TypeError('Workspace and device are required.');
  const timestamp = nowIso();
  const current = await db.sync_state.get(workspaceId);
  const state: SyncState = {
    id: workspaceId, workspaceId, deviceId, cursor: current?.protocolVersion === 2 ? current.cursor : '0',
    protocolVersion: 2, lastSuccessfulSyncAt: current?.lastSuccessfulSyncAt ?? null,
    createdAt: current?.createdAt ?? timestamp, updatedAt: timestamp, syncEnabled: true,
  };
  await db.sync_state.put(state);
}

export async function disableWorkspaceSync(db: DaftarDB, workspaceId: string): Promise<void> {
  const current = await db.sync_state.get(workspaceId);
  if (current) await db.sync_state.put({ ...current, syncEnabled: false, updatedAt: nowIso() });
}

const BOOTSTRAP_REFERENCES: Partial<Record<EntityType, readonly [string, EntityType][]>> = {
  customer: [['typeId', 'category'], ['sourceChannelId', 'channel'], ['campaignId', 'campaign']],
  lead: [['sourceChannelId', 'channel'], ['campaignId', 'campaign'], ['convertedCustomerId', 'customer']],
  project: [['customerId', 'customer'], ['serviceTypeId', 'category']],
  idea: [['categoryId', 'category'], ['projectId', 'project']],
  task: [['projectId', 'project'], ['customerId', 'customer'], ['categoryId', 'category'], ['ideaId', 'idea']],
  note: [['categoryId', 'category'], ['customerId', 'customer'], ['projectId', 'project'], ['ideaId', 'idea']],
  interaction: [['customerId', 'customer'], ['leadId', 'lead']],
  follow_up: [['customerId', 'customer'], ['leadId', 'lead']],
  reminder: [['entityId', 'task']],
  obligation: [['customerId', 'customer'], ['projectId', 'project']],
  installment_plan: [['customerId', 'customer'], ['projectId', 'project']],
  installment: [['planId', 'installment_plan']],
  transaction: [['accountId', 'account'], ['toAccountId', 'account'], ['categoryId', 'category'],
    ['customerId', 'customer'], ['projectId', 'project'], ['campaignId', 'campaign'],
    ['obligationId', 'obligation'], ['installmentId', 'installment']],
  campaign: [['channelId', 'channel']],
  growth_activity: [['categoryId', 'category']],
  growth_occurrence: [['activityId', 'growth_activity']],
  ai_tool: [['categoryId', 'category']],
};
const REMINDER_REFERENCE_TYPES: Record<string, EntityType> = {
  task: 'task', project: 'project', obligation: 'obligation', installment_plan: 'installment_plan',
  follow_up: 'follow_up', customer: 'customer', lead: 'lead', growth: 'growth_activity',
};

function bootstrapReferences(type: EntityType, record: Record<string, unknown>): Array<[string, EntityType]> {
  if (type !== 'reminder') return [...(BOOTSTRAP_REFERENCES[type] ?? [])];
  const entityId = record.entityId;
  if (typeof entityId !== 'string' || !entityId) return [];
  const target = typeof record.entityType === 'string' ? REMINDER_REFERENCE_TYPES[record.entityType] : undefined;
  return target ? [['entityId', target]] : [];
}

/**
 * Queue a one-time bootstrap for explicitly Workspace-scoped records. It never
 * sends network requests. Local-only records are not auto-assigned or imported.
 */
export async function queueWorkspaceBootstrap(
  db: DaftarDB, workspaceId: string,
): Promise<{ queued: number; skippedReferences: number; alreadyQueued: number; otherWorkspace: number }> {
  const state = await db.sync_state.get(workspaceId);
  if (!state?.syncEnabled || state.protocolVersion !== 2) throw new SyncApiError(403, 'sync_not_enabled');
  const domainTables = SYNC_ENTITY_TYPES.map((type) => tableFor(db, type));
  return db.transaction('rw', [...domainTables, db.sync_outbox, db.sync_tombstones], async () => {
    const rowsByType = new Map<EntityType, Array<Record<string, unknown>>>();
    for (const type of SYNC_ENTITY_TYPES) {
      rowsByType.set(type, await tableFor(db, type).toArray() as Array<Record<string, unknown>>);
    }
    const allOutbox = await db.sync_outbox.where('workspaceId').equals(workspaceId).toArray();
    const operationsByKey = new Map<string, SyncOutboxOperation[]>();
    for (const operation of allOutbox) {
      const key = operation.entityType + ':' + operation.entityId;
      operationsByKey.set(key, [...(operationsByKey.get(key) ?? []), operation]);
    }
    const candidates: Array<{ type: EntityType; record: Record<string, unknown>; key: string }> = [];
    let alreadyQueued = 0;
    let otherWorkspace = 0;
    for (const type of SYNC_ENTITY_TYPES) {
      for (const record of rowsByType.get(type) ?? []) {
        const owner = record.workspaceId ?? null;
        if (owner !== workspaceId) { if (owner) otherWorkspace += 1; continue; }
        const key = type + ':' + String(record.id);
        const existing = operationsByKey.get(key) ?? [];
        const pending = existing.some((operation) => operation.status === 'pending');
        const blocked = existing.some((operation) => operation.status === 'blocked');
        if (blocked) continue;
        if (pending && record.syncDirty !== true) { alreadyQueued += 1; continue; }
        const revision = Number(record.serverRevision ?? 0);
        if (!Number.isSafeInteger(revision) || revision < 0) throw new TypeError('Invalid local server revision.');
        if (revision > 0 && record.syncDirty !== true) continue;
        candidates.push({ type, record, key });
      }
    }

    const candidateIds = new Map<string, string>();
    for (const candidate of candidates) candidateIds.set(candidate.key, newId());
    let queued = 0;
    let skippedReferences = 0;
    for (const candidate of candidates.sort((a, b) =>
      String(a.record.createdAt ?? '').localeCompare(String(b.record.createdAt ?? '')))) {
      const dependencies = new Set<string>();
      const existing = operationsByKey.get(candidate.key) ?? [];
      for (const operation of existing) {
        if (operation.status === 'pending' || operation.status === 'blocked') dependencies.add(operation.id);
      }
      let valid = true;
      for (const [field, targetType] of bootstrapReferences(candidate.type, candidate.record)) {
        const targetId = candidate.record[field];
        if (targetId == null || targetId === '') continue;
        if (typeof targetId !== 'string') { valid = false; break; }
        const target = (rowsByType.get(targetType) ?? []).find((row) => row.id === targetId);
        if (!target || (target.workspaceId ?? null) !== workspaceId) { valid = false; break; }
        const targetKey = targetType + ':' + targetId;
        const targetOperationId = candidateIds.get(targetKey);
        if (targetOperationId) dependencies.add(targetOperationId);
        for (const operation of operationsByKey.get(targetKey) ?? []) {
          if (operation.status === 'pending' || operation.status === 'blocked') dependencies.add(operation.id);
        }
      }
      if (!valid) { skippedReferences += 1; continue; }
      const revision = Number(candidate.record.serverRevision ?? 0);
      const timestamp = new Date(Date.now() + queued).toISOString();
      const operation: SyncOutboxOperation = {
        id: candidateIds.get(candidate.key)!, workspaceId, command: candidate.type + '.bootstrap',
        entityType: candidate.type, entityId: String(candidate.record.id),
        payload: { [candidate.type]: candidate.record },
        baseRevisions: { [candidate.type]: revision }, dependencies: [...dependencies],
        status: 'pending', attempts: 0, nextAttemptAt: null, lastErrorCode: null,
        createdAt: timestamp, updatedAt: timestamp,
      };
      await db.sync_outbox.add(operation);
      if (typeof candidate.record.deletedAt === 'string' && candidate.record.deletedAt) {
        await stageWorkspaceTombstone(db, { workspaceId, entityType: candidate.type, entityId: String(candidate.record.id),
          deletedAt: candidate.record.deletedAt, baseRevision: revision });
      }
      await tableFor(db, candidate.type).update(String(candidate.record.id), { syncDirty: false });
      queued += 1;
    }
    return { queued, skippedReferences, alreadyQueued, otherWorkspace };
  });
}


/**
 * Generic bounded Push/Pull pass for all canonical business entities.
 * Network access occurs only after explicit local Workspace opt-in and an
 * authenticated matching account session. Snapshot/bootstrap is deliberately
 * not attempted here; a stale cursor fails closed until generic restore exists.
 */
export async function syncWorkspaceOnce(
  db: DaftarDB,
  account: SyncAccountClient,
  workspaceId: string,
): Promise<{ pushed: number; pulled: number }> {
  const state = await db.sync_state.get(workspaceId);
  if (!state?.syncEnabled || state.protocolVersion !== 2) throw new SyncApiError(403, 'sync_not_enabled');
  const session = account.currentSession;
  if (!session || session.workspace.id !== workspaceId) throw new SyncApiError(403, 'workspace_mismatch');
  if (session.deviceId !== state.deviceId) throw new SyncApiError(403, 'device_mismatch');

  let pushed = 0;
  const timestamp = nowIso();
  const queued = (await db.sync_outbox.where('workspaceId').equals(workspaceId).toArray())
    .filter((operation) => operation.status === 'pending' && (!operation.nextAttemptAt || operation.nextAttemptAt <= timestamp))
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .slice(0, 100);

  for (const queuedOperation of queued) {
    const operation = await db.sync_outbox.get(queuedOperation.id);
    if (!operation || operation.status !== 'pending') continue;
    if (!isSyncEntityType(operation.entityType)) {
      await db.sync_outbox.update(operation.id, { status: 'blocked', lastErrorCode: 'unsupported_entity_type', updatedAt: nowIso() });
      continue;
    }
    const dependencies = await Promise.all((operation.dependencies ?? []).map((dependencyId) => db.sync_outbox.get(dependencyId)));
    if (dependencies.some((dependency) => dependency?.status === 'blocked')) {
      await db.sync_outbox.update(operation.id, { status: 'blocked', lastErrorCode: 'dependency_blocked', updatedAt: nowIso() });
      continue;
    }
    if (dependencies.some((dependency) => dependency?.status === 'pending')) continue;

    const raw = recordFromOperation(operation);
    let dependencyBlocked = false;
    let dependencyPending = false;
    for (const [field, targetType] of bootstrapReferences(operation.entityType, raw)) {
      const targetId = raw[field];
      if (typeof targetId !== 'string' || !targetId) continue;
      const related = (await db.sync_outbox.where('workspaceId').equals(workspaceId).toArray())
        .filter((item) => item.id !== operation.id && item.entityType === targetType && item.entityId === targetId);
      if (related.some((item) => item.status === 'blocked')) dependencyBlocked = true;
      if (related.some((item) => item.status === 'pending')) dependencyPending = true;
    }
    if (dependencyBlocked) {
      await db.sync_outbox.update(operation.id, { status: 'blocked', lastErrorCode: 'dependency_blocked', updatedAt: nowIso() });
      continue;
    }
    if (dependencyPending) continue;
    const payload = toSyncWirePayload(raw);
    payload.id = operation.entityId;
    const deletedAt = typeof raw.deletedAt === 'string' && raw.deletedAt.length > 0 ? raw.deletedAt : null;
    const deleted = deletedAt !== null;
    const command = {
      workspace_id: workspaceId,
      operation_id: operation.id,
      entity_id: operation.entityId,
      entity_type: operation.entityType,
      schema_version: 2,
      base_revision: baseRevision(operation),
      payload,
      deleted,
    };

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
        if (typeof result.revision !== 'number' || !Number.isSafeInteger(result.revision) || result.revision < 1) throw new TypeError('Invalid accepted Sync revision.');
        const acceptedRevision = result.revision;
        const table = tableFor(db, operation.entityType as EntityType);
        await db.transaction('rw', [table, db.sync_outbox, db.sync_tombstones], async () => {
          const latest = await table.get(operation.entityId) as Record<string, unknown> | undefined;
          if (latest && (latest.workspaceId ?? null) !== workspaceId) {
            await db.sync_outbox.update(operation.id, { status: 'blocked', lastErrorCode: 'workspace_scope_mismatch', updatedAt: nowIso() });
            return;
          }
          if (latest) await table.update(operation.entityId, { workspaceId, serverRevision: acceptedRevision, syncDirty: false });
          const laterOperations = await db.sync_outbox.where('workspaceId').equals(workspaceId).toArray();
          const laterForEntity = laterOperations.filter((later) => later.id !== operation.id
            && later.entityType === operation.entityType && later.entityId === operation.entityId
            && later.status === 'pending');
          for (const later of laterForEntity) {
            if ((later.baseRevisions[operation.entityType] ?? 0) !== baseRevision(operation)) continue;
            await db.sync_outbox.update(later.id, {
              baseRevisions: Object.assign(
                Object.fromEntries(Object.entries(later.baseRevisions).filter((entry): entry is [string, number] => typeof entry[1] === 'number')),
                { [operation.entityType]: acceptedRevision },
              ),
              updatedAt: nowIso(),
            });
          }
          await acknowledgeWorkspaceTombstone(db, { workspaceId, entityType: operation.entityType,
            entityId: operation.entityId, deletedAt, serverRevision: acceptedRevision });
          const newestPendingDelete = laterForEntity
            .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
            .map((later) => recordFromOperation(later))
            .find((snapshot) => typeof snapshot.deletedAt === 'string' && snapshot.deletedAt);
          if (newestPendingDelete && typeof newestPendingDelete.deletedAt === 'string') {
            await stageWorkspaceTombstone(db, { workspaceId, entityType: operation.entityType,
              entityId: operation.entityId, deletedAt: newestPendingDelete.deletedAt,
              baseRevision: acceptedRevision });
          }
          await db.sync_outbox.delete(operation.id);
          pushed += 1;
        });
      } else if (result.status === 'conflict') {
        const remotePayload = result.server_snapshot && typeof result.server_snapshot === 'object'
          ? fromSyncWirePayload(result.server_snapshot) : {};
        const remoteSnapshot = {
          ...remotePayload, id: operation.entityId, workspaceId,
          serverRevision: Number.isSafeInteger(result.server_revision) ? result.server_revision : 0,
        };
        const conflict: SyncConflict = {
          id: result.conflict_id ?? newId(), workspaceId, operationId: operation.id,
          entityType: operation.entityType, entityId: operation.entityId,
          baseRevision: baseRevision(operation), localSnapshot: raw, remoteSnapshot,
          reason: 'server_revision_conflict', createdAt: nowIso(), resolvedAt: null,
        };
        await db.transaction('rw', [db.sync_outbox, db.sync_conflicts], async () => {
          await db.sync_outbox.update(operation.id, { status: 'blocked', lastErrorCode: 'conflict', updatedAt: nowIso() });
          await db.sync_conflicts.put(conflict);
        });
      } else {
        await db.sync_outbox.update(operation.id, { status: 'blocked', lastErrorCode: 'rejected', updatedAt: nowIso() });
      }
    } catch (error) {
      const attempts = operation.attempts + 1;
      const permanent = error instanceof SyncApiError && [400, 413, 422].includes(error.status);
      const retrySeconds = Math.min(3600, 5 * (2 ** Math.min(attempts, 9)));
      await db.sync_outbox.update(operation.id, {
        attempts,
        status: permanent ? 'blocked' : 'pending',
        nextAttemptAt: permanent ? null : new Date(Date.now() + retrySeconds * 1000).toISOString(),
        lastErrorCode: error instanceof SyncApiError ? error.code : 'network_error',
        updatedAt: nowIso(),
      });
      if (error instanceof SyncApiError && error.status === 409 && error.code === 'sync_reference_unavailable') continue;
      if (error instanceof SyncApiError && error.status >= 400 && error.status < 500 && error.status !== 429) throw error;
      break;
    }
  }

  let pulled = 0;
  let cursor = Number(state.cursor ?? '0');
  if (!Number.isSafeInteger(cursor) || cursor < 0) throw new TypeError('Invalid local Sync cursor.');
  // Re-send the last committed cursor so a prior network failure cannot leave a
  // device permanently absent from the acknowledgement floor.
  await acknowledgeWorkspaceCursor(account, workspaceId, cursor);

  for (let page = 0; page < 10; page += 1) {
    let result: PullResult;
    try {
      result = await account.authorized(async (token) => {
        const url = account.apiUrl('/api/v1/sync/pull');
        url.searchParams.set('workspace_id', workspaceId);
        url.searchParams.set('cursor', String(cursor));
        url.searchParams.set('limit', '50');
        const response = await account.fetchWithToken(url, { method: 'GET' }, token);
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new SyncApiError(response.status, typeof data.error === 'string' ? data.error : 'sync_failed');
        return data as PullResult;
      });
    } catch (error) {
      if (error instanceof SyncApiError && error.status === 409 && error.code === 'resync_required') {
        const restored = await restoreWorkspaceSnapshot(db, account, workspaceId);
        return { pushed, pulled: restored.applied };
      }
      throw error;
    }

    if (!Array.isArray(result.changes) || !Number.isSafeInteger(result.next_cursor) || result.next_cursor < cursor || typeof result.has_more !== 'boolean') {
      throw new TypeError('Invalid Sync pull response.');
    }

    const domainTables = SYNC_ENTITY_TYPES.map((entityType) => tableFor(db, entityType));
    await db.transaction('rw', [...domainTables, db.sync_state, db.sync_outbox, db.sync_conflicts, db.sync_tombstones], async () => {
      for (const item of result.changes) {
        const change = item.change;
        if (!change || typeof change.entity_type !== 'string' || typeof change.entity_id !== 'string'
            || !Number.isSafeInteger(change.revision) || change.revision < 1 || !change.payload || typeof change.payload !== 'object') {
          throw new TypeError('Invalid Sync change payload.');
        }
        const normalized = normalizeIncomingSyncEntity(change.entity_type, change.payload);
        const entityType = normalized.type;
        const table = tableFor(db, entityType);
        const existing = await table.get(change.entity_id) as Record<string, unknown> | undefined;
        const relatedOperations = await db.sync_outbox.where('workspaceId').equals(workspaceId)
          .filter((operation) => operation.entityType === entityType && operation.entityId === change.entity_id).toArray();
        const protectedOperation = relatedOperations.find((operation) => operation.status === 'blocked')
          ?? relatedOperations.find((operation) => operation.status === 'pending');

        const remote = {
          ...normalized.payload,
          id: change.entity_id,
          workspaceId,
          serverRevision: change.revision,
          syncDirty: false,
        } as Record<string, unknown>;

        if (protectedOperation) {
          const previous = await db.sync_conflicts.where('operationId').equals(protectedOperation.id).first();
          if (previous) await db.sync_conflicts.update(previous.id, { remoteSnapshot: remote });
          else {
            const conflict: SyncConflict = {
              id: newId(), workspaceId, operationId: protectedOperation.id,
              entityType, entityId: change.entity_id,
              baseRevision: baseRevision(protectedOperation),
              localSnapshot: recordFromOperation(protectedOperation), remoteSnapshot: remote,
              reason: 'remote_change_while_local_pending', createdAt: nowIso(), resolvedAt: null,
            };
            await db.sync_conflicts.add(conflict);
          }
          await db.sync_outbox.update(protectedOperation.id, { status: 'blocked', lastErrorCode: 'conflict', updatedAt: nowIso() });
          continue;
        }

        const uniqueCollision = await findUniqueCollision(db, entityType, remote);
        const legacyContactCollision = normalized.legacyContact && !!existing;
        if ((existing && (existing.workspaceId ?? null) !== workspaceId) || uniqueCollision || legacyContactCollision) {
          const localCollision = existing ?? uniqueCollision;
          if (!localCollision) throw new SyncApiError(409, 'legacy_contact_collision_snapshot_unavailable');
          const operationId = newId();
          const timestamp = nowIso();
          const collision: SyncOutboxOperation = {
            id: operationId, workspaceId, command: entityType + '.workspace_collision',
            entityType, entityId: change.entity_id,
            payload: { [entityType]: localCollision }, baseRevisions: { [entityType]: Number(localCollision.serverRevision ?? 0) },
            dependencies: [], status: 'blocked', attempts: 0, nextAttemptAt: null,
            lastErrorCode: uniqueCollision ? 'unique_index_collision' : 'workspace_collision', createdAt: timestamp, updatedAt: timestamp,
          };
          const conflict: SyncConflict = {
            id: newId(), workspaceId, operationId, entityType, entityId: change.entity_id,
            baseRevision: Number(localCollision.serverRevision ?? 0), localSnapshot: localCollision, remoteSnapshot: remote,
            reason: legacyContactCollision ? 'legacy_contact_customer_collision' : uniqueCollision ? 'snapshot_unique_index_collision' : 'workspace_scope_collision',
            createdAt: timestamp, resolvedAt: null,
          };
          await db.sync_outbox.add(collision);
          await db.sync_conflicts.add(conflict);
          continue;
        }

        if (change.deleted) {
          if (!Object.prototype.hasOwnProperty.call(remote, 'deletedAt')) {
            throw new SyncApiError(422, 'unsupported_remote_tombstone');
          }
          remote.deletedAt = typeof remote.deletedAt === 'string' ? remote.deletedAt : String(remote.updatedAt ?? nowIso());
        } else if (Object.prototype.hasOwnProperty.call(remote, 'deletedAt')) {
          remote.deletedAt = null;
        }
        await table.put(remote);
        await acknowledgeWorkspaceTombstone(db, { workspaceId, entityType, entityId: change.entity_id,
          deletedAt: change.deleted ? String(remote.deletedAt) : null, serverRevision: change.revision });
        pulled += 1;
      }

      const latest = await db.sync_state.get(workspaceId);
      if (!latest?.syncEnabled || latest.protocolVersion !== 2) throw new SyncApiError(403, 'sync_disabled');
      await db.sync_state.put({ ...latest, cursor: String(result.next_cursor), lastSuccessfulSyncAt: nowIso(), updatedAt: nowIso() });
    });

    // The local page transaction has committed; only now may the server record
    // this device as having applied the page (including any tombstones).
    await acknowledgeWorkspaceCursor(account, workspaceId, result.next_cursor);
    cursor = result.next_cursor;
    if (!result.has_more || result.changes.length === 0) break;
  }

  return { pushed, pulled };
}


export type WorkspaceConflictChoice = 'keep_local' | 'use_remote';

/**
 * Resolve a conflict only when both snapshots are complete and the local record
 * still belongs to this Workspace. Cross-Workspace ID collisions require a
 * deliberate manual remap and are never auto-overwritten.
 */
export async function resolveWorkspaceConflict(
  db: DaftarDB, conflictId: string, choice: WorkspaceConflictChoice,
): Promise<void> {
  const conflict = await db.sync_conflicts.get(conflictId);
  if (!conflict || conflict.resolvedAt !== null) throw new SyncApiError(404, 'conflict_not_found');
  if (!isSyncEntityType(conflict.entityType)) throw new SyncApiError(422, 'unsupported_conflict_entity');
  if (['snapshot_workspace_collision', 'workspace_scope_collision', 'snapshot_unique_index_collision', 'legacy_contact_customer_collision'].includes(conflict.reason)) {
    throw new SyncApiError(409, 'workspace_collision_requires_manual_remap');
  }
  const state = await db.sync_state.get(conflict.workspaceId);
  if (!state?.syncEnabled || state.protocolVersion !== 2) throw new SyncApiError(403, 'sync_not_enabled');
  const operation = await db.sync_outbox.get(conflict.operationId);
  if (!operation) throw new SyncApiError(409, 'conflict_operation_missing');
  const table = tableFor(db, conflict.entityType);
  const remote = conflict.remoteSnapshot;
  const remoteRevision = remote.serverRevision;
  if (!Number.isSafeInteger(remoteRevision) || Number(remoteRevision) < 1
      || remote.workspaceId !== conflict.workspaceId || remote.id !== conflict.entityId) {
    throw new SyncApiError(409, 'conflict_remote_snapshot_incomplete');
  }
  const related = (await db.sync_outbox.where('workspaceId').equals(conflict.workspaceId).toArray())
    .filter((item) => item.id !== operation.id && item.entityType === conflict.entityType && item.entityId === conflict.entityId
      && (item.status === 'pending' || item.status === 'blocked'));
  if (related.length) throw new SyncApiError(409, 'conflict_has_following_operations');
  const now = nowIso();
  await db.transaction('rw', [table, db.sync_outbox, db.sync_conflicts, db.sync_tombstones], async () => {
    const latestConflict = await db.sync_conflicts.get(conflictId);
    if (!latestConflict || latestConflict.resolvedAt !== null) throw new SyncApiError(409, 'conflict_already_resolved');
    const local = await table.get(conflict.entityId) as Record<string, unknown> | undefined;
    if (local && (local.workspaceId ?? null) !== conflict.workspaceId) {
      throw new SyncApiError(409, 'workspace_collision_requires_manual_remap');
    }
    if (choice === 'keep_local') {
      const snapshot = latestConflict.localSnapshot;
      if (!isRecordSnapshot(snapshot) || snapshot.id !== conflict.entityId
          || (snapshot.workspaceId ?? null) !== conflict.workspaceId) {
        throw new SyncApiError(409, 'conflict_local_snapshot_incomplete');
      }
      await table.put({ ...snapshot, serverRevision: Number(remoteRevision), workspaceId: conflict.workspaceId, syncDirty: true });
      if (typeof snapshot.deletedAt === 'string' && snapshot.deletedAt) await stageWorkspaceTombstone(db, {
        workspaceId: conflict.workspaceId, entityType: conflict.entityType, entityId: conflict.entityId,
        deletedAt: snapshot.deletedAt, baseRevision: Number(remoteRevision),
      });
      await db.sync_outbox.put({
        ...operation, status: 'pending', attempts: 0, nextAttemptAt: null, lastErrorCode: null,
        baseRevisions: { ...operation.baseRevisions, [conflict.entityType]: Number(remoteRevision) },
        payload: { ...operation.payload, [conflict.entityType]: snapshot }, updatedAt: now,
      });
    } else if (choice === 'use_remote') {
      await table.put({ ...remote, syncDirty: false });
      await acknowledgeWorkspaceTombstone(db, { workspaceId: conflict.workspaceId, entityType: conflict.entityType,
        entityId: conflict.entityId, deletedAt: typeof remote.deletedAt === 'string' ? remote.deletedAt : null,
        serverRevision: Number(remoteRevision) });
      await db.sync_outbox.delete(operation.id);
    } else {
      throw new TypeError('Unsupported conflict resolution.');
    }
    await db.sync_conflicts.update(conflictId, { resolvedAt: now });
  });
}
function isRecordSnapshot(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}
