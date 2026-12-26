import type { DaftarDB } from '@/db/db';
import type { SyncTombstone } from './types';

export function workspaceTombstoneId(workspaceId: string, entityType: string, entityId: string): string {
  return workspaceId + ':' + entityType + ':' + entityId;
}

/** Record a local deletion without permitting physical row or ledger cleanup. */
export async function stageWorkspaceTombstone(
  db: DaftarDB,
  input: { workspaceId: string; entityType: string; entityId: string; deletedAt: string; baseRevision: number | null },
): Promise<void> {
  if (!input.deletedAt || !input.workspaceId || !input.entityType || !input.entityId) return;
  const id = workspaceTombstoneId(input.workspaceId, input.entityType, input.entityId);
  const existing = await db.sync_tombstones.get(id);
  const tombstone: SyncTombstone = {
    id, workspaceId: input.workspaceId, entityType: input.entityType, entityId: input.entityId,
    deletedAt: input.deletedAt, baseRevision: input.baseRevision,
    serverRevision: existing?.serverRevision ?? null, acknowledgedAt: null,
  };
  await db.sync_tombstones.put(tombstone);
}

/** Record a server-accepted or server-observed deletion; a restore clears its ledger entry. */
export async function acknowledgeWorkspaceTombstone(
  db: DaftarDB,
  input: { workspaceId: string; entityType: string; entityId: string; deletedAt: string | null; serverRevision: number },
): Promise<void> {
  const id = workspaceTombstoneId(input.workspaceId, input.entityType, input.entityId);
  if (!input.deletedAt) {
    await db.sync_tombstones.delete(id);
    return;
  }
  const existing = await db.sync_tombstones.get(id);
  await db.sync_tombstones.put({
    id, workspaceId: input.workspaceId, entityType: input.entityType, entityId: input.entityId,
    deletedAt: input.deletedAt, baseRevision: existing?.baseRevision ?? null,
    serverRevision: input.serverRevision, acknowledgedAt: new Date().toISOString(),
  });
}
