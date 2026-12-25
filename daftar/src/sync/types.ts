/** Local persistence contracts for the offline-first sync engine. */
export type SyncOutboxStatus = 'pending' | 'blocked';
export interface SyncState {
  id: string;
  workspaceId: string | null;
  deviceId: string;
  cursor: string | null;
  protocolVersion: number;
  lastSuccessfulSyncAt: string | null;
  createdAt: string;
  updatedAt: string;
  /** Explicit user consent gate; absent/false means no network Sync. */
  syncEnabled?: boolean;
}
/** Persisted entity names remain strings for forward/backward protocol compatibility. */
export interface SyncOutboxOperation {
  id: string; workspaceId: string; command: string; entityType: string; entityId: string;
  payload: Record<string, unknown>; baseRevisions: Record<string, number>; dependencies: string[];
  status: SyncOutboxStatus; attempts: number; nextAttemptAt: string | null; lastErrorCode: string | null;
  createdAt: string; updatedAt: string;
}
export interface SyncConflict {
  id: string; workspaceId: string; operationId: string; entityType: string; entityId: string;
  baseRevision: number | null; localSnapshot: Record<string, unknown>; remoteSnapshot: Record<string, unknown>;
  reason: string; createdAt: string; resolvedAt: string | null;
}
export interface SyncTombstone {
  id: string; workspaceId: string; entityType: string; entityId: string; deletedAt: string;
  baseRevision: number | null; serverRevision: number | null; acknowledgedAt: string | null;
}
