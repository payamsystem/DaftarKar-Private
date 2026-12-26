import type { Table, Transaction } from 'dexie';
import type { DaftarDB } from '@/db/db';
import type { SyncOutboxOperation } from './types';
import { isSyncEntityType, SYNC_ENTITY_REGISTRY } from './registry';
import { newId } from '@/lib/id';
import { stageWorkspaceTombstone } from './tombstones';

export interface ExecuteLocalCommandInput<T> {
  database: DaftarDB;
  /** Every business table touched by mutate must be included here. */
  tables: Table[];
  workspaceId: string;
  command: string;
  /** Runtime-validated against the canonical registry before persistence. */
  entityType: string;
  entityId: string;
  payload: Record<string, unknown>;
  /** Build the immutable wire snapshot from the committed local result. */
  payloadFromResult?: (result: T) => Record<string, unknown>;
  baseRevisions?: Record<string, number>;
  dependencies?: string[];
  /** Supply an existing ID only when retrying the same logical command. */
  operationId?: string;
  mutate: (transaction: Transaction) => Promise<T>;
}

function assertNonEmpty(value: string, label: string): void {
  if (!value.trim()) throw new TypeError(label + ' must not be empty.');
}

function assertJsonValue(value: unknown, seen: Set<object> = new Set()): void {
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return;
  if (typeof value === 'number' && Number.isFinite(value)) return;
  if (typeof value !== 'object') throw new TypeError('Sync payload must contain only JSON values.');
  if (seen.has(value)) throw new TypeError('Sync payload must not contain circular references.');
  seen.add(value);
  if (Array.isArray(value)) {
    for (const item of value) assertJsonValue(item, seen);
  } else {
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      throw new TypeError('Sync payload objects must be plain JSON objects.');
    }
    for (const item of Object.values(value as Record<string, unknown>)) assertJsonValue(item, seen);
  }
  seen.delete(value);
}

/** Commits a local domain mutation and its Outbox operation atomically. */
export async function executeLocalCommand<T>(input: ExecuteLocalCommandInput<T>): Promise<T> {
  assertNonEmpty(input.workspaceId, 'workspaceId');
  assertNonEmpty(input.command, 'command');
  assertNonEmpty(input.entityType, 'entityType');
  assertNonEmpty(input.entityId, 'entityId');
  if (!isSyncEntityType(input.entityType)) throw new TypeError('Unsupported Sync entity type.');

  if (!input.payload || Array.isArray(input.payload) || typeof input.payload !== 'object') {
    throw new TypeError('Sync payload must be a JSON object.');
  }
  assertJsonValue(input.payload);

  const baseRevisions = input.baseRevisions ?? {};
  for (const [entity, revision] of Object.entries(baseRevisions)) {
    assertNonEmpty(entity, 'base revision entity');
    if (!Number.isSafeInteger(revision) || revision < 0) {
      throw new TypeError('Base revisions must be non-negative safe integers.');
    }
  }

  const dependencies = input.dependencies ?? [];
  if (dependencies.some((id) => !id.trim()) || new Set(dependencies).size !== dependencies.length) {
    throw new TypeError('Dependencies must be non-empty and unique.');
  }

  const transactionTables = [...new Set([...input.tables, input.database.sync_outbox, input.database.sync_tombstones])];
  return input.database.transaction('rw', transactionTables, async (transaction) => {
    const result = await input.mutate(transaction);
    const payload = input.payloadFromResult?.(result) ?? input.payload;
    if (!payload || Array.isArray(payload) || typeof payload !== 'object') {
      throw new TypeError('Sync payload must be a JSON object.');
    }
    assertJsonValue(payload);
    const timestamp = new Date().toISOString();
    const operation: SyncOutboxOperation = {
      id: input.operationId ?? newId(), workspaceId: input.workspaceId, command: input.command,
      entityType: input.entityType, entityId: input.entityId, payload, baseRevisions, dependencies,
      status: 'pending', attempts: 0, nextAttemptAt: null, lastErrorCode: null,
      createdAt: timestamp, updatedAt: timestamp,
    };
    await input.database.sync_outbox.add(operation);
    const deletedAt = typeof payload.deletedAt === 'string' ? payload.deletedAt : null;
    if (deletedAt) await stageWorkspaceTombstone(input.database, {
      workspaceId: input.workspaceId, entityType: input.entityType, entityId: input.entityId,
      deletedAt, baseRevision: baseRevisions[input.entityType] ?? 0,
    });
    return result;
  });
}

/** Local-first domain command; unscoped records stay device-local, scoped records queue only with consent. */
export async function executeLocalCommandForEnabledWorkspace<T>(
  input: Omit<ExecuteLocalCommandInput<T>, 'workspaceId'> & { workspaceId: string | null },
): Promise<T> {
  const transactionTables = [...new Set([
    ...input.tables, input.database.sync_state, input.database.sync_outbox, input.database.sync_tombstones,
  ])];
  return input.database.transaction('rw', transactionTables, async (transaction) => {
    const workspaceId = input.workspaceId;
    if (!workspaceId) return input.mutate(transaction);
    const state = await input.database.sync_state.get(workspaceId);
    if (!state?.syncEnabled) {
      const result = await input.mutate(transaction);
      if (isSyncEntityType(input.entityType)) {
        await input.database.table(SYNC_ENTITY_REGISTRY[input.entityType].table)
          .update(input.entityId, { syncDirty: true });
        const snapshot = input.payloadFromResult?.(result) ?? input.payload;
        const deletedAt = typeof snapshot.deletedAt === 'string' ? snapshot.deletedAt : null;
        if (deletedAt) await stageWorkspaceTombstone(input.database, {
          workspaceId, entityType: input.entityType, entityId: input.entityId,
          deletedAt, baseRevision: input.baseRevisions?.[input.entityType] ?? 0,
        });
      }
      return result;
    }
    return executeLocalCommand({ ...input, workspaceId });
  });
}
