import type { Table, Transaction } from 'dexie';
import type { DaftarDB } from '@/db/db';
import type { SyncOutboxOperation } from './types';
import type { EntityType } from '@/db/types';
import { newId } from '@/lib/id';

export interface ExecuteLocalCommandInput<T> {
  database: DaftarDB;
  /** Every business table touched by mutate must be included here. */
  tables: Table[];
  workspaceId: string;
  command: string;
  entityType: EntityType;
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

/**
 * Commits a local domain mutation and its Outbox operation atomically.
 *
 * The callback must use only the supplied transaction and the tables listed in
 * tables. A failed mutation or a failed Outbox insert rolls the entire
 * transaction back. Remote-apply code must not call this helper.
 */
export async function executeLocalCommand<T>(input: ExecuteLocalCommandInput<T>): Promise<T> {
  assertNonEmpty(input.workspaceId, 'workspaceId');
  assertNonEmpty(input.command, 'command');
  assertNonEmpty(input.entityType, 'entityType');
  assertNonEmpty(input.entityId, 'entityId');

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

  const transactionTables = [...new Set([...input.tables, input.database.sync_outbox])];
  return input.database.transaction('rw', transactionTables, async (transaction) => {
    const result = await input.mutate(transaction);
    const payload = input.payloadFromResult?.(result) ?? input.payload;
    if (!payload || Array.isArray(payload) || typeof payload !== 'object') {
      throw new TypeError('Sync payload must be a JSON object.');
    }
    assertJsonValue(payload);
    const timestamp = new Date().toISOString();
    const operation: SyncOutboxOperation = {
      id: input.operationId ?? newId(),
      workspaceId: input.workspaceId,
      command: input.command,
      entityType: input.entityType,
      entityId: input.entityId,
      payload,
      baseRevisions,
      dependencies,
      status: 'pending',
      attempts: 0,
      nextAttemptAt: null,
      lastErrorCode: null,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    await input.database.sync_outbox.add(operation);
    return result;
  });
}


/**
 * Runs a local-first command and queues it only when exactly one workspace has
 * explicit Notes Sync consent. The consent lookup and business mutation share
 * one outer transaction, so disabling consent cannot race an Outbox insert.
 * Multiple opted-in workspaces are safe because each Note supplies its immutable
 * workspace scope and the consent check is performed for that exact workspace.
 */
/**
 * Runs a Notes mutation in an explicit data scope. Local-only notes never enter
 * the Outbox, and a workspace note is queued only when that exact workspace has
 * explicit consent. Multiple opted-in workspaces are safe because every note
 * carries its immutable workspaceId.
 */
export async function executeLocalCommandForEnabledWorkspace<T>(
  input: Omit<ExecuteLocalCommandInput<T>, 'workspaceId'> & { workspaceId: string | null },
): Promise<T> {
  const transactionTables = [...new Set([
    ...input.tables,
    input.database.sync_state,
    input.database.sync_outbox,
  ])];
  return input.database.transaction('rw', transactionTables, async (transaction) => {
    const workspaceId = input.workspaceId;
    if (!workspaceId) return input.mutate(transaction);
    const state = await input.database.sync_state.get(workspaceId);
    if (!state?.syncEnabled) return input.mutate(transaction);
    return executeLocalCommand({ ...input, workspaceId });
  });
}
