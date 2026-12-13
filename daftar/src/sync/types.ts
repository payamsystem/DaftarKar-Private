/**
 * Local persistence contracts for the offline-first sync engine.
 *
 * These records are internal metadata and are intentionally excluded from
 * business-data backups and DATA_TABLES.
 */

export type SyncOutboxStatus = 'pending' | 'blocked';

export interface SyncState {
  /** 'local' stores device identity; workspace UUIDs store per-workspace cursors. */
  id: string;
  workspaceId: string | null;
  deviceId: string;
  cursor: string | null;
  protocolVersion: number;
  lastSuccessfulSyncAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SyncOutboxOperation {
  /** Stable idempotency key generated once when the local command is created. */
  id: string;
  workspaceId: string;
  command: string;
  entityType: string;
  entityId: string;
  /** JSON-serializable command payload; never an arbitrary class instance. */
  payload: Record<string, unknown>;
  baseRevisions: Record<string, number>;
  /** Operation IDs that must be accepted before this operation is sent. */
  dependencies: string[];
  status: SyncOutboxStatus;
  attempts: number;
  nextAttemptAt: string | null;
  lastErrorCode: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface SyncConflict {
  id: string;
  workspaceId: string;
  operationId: string;
  entityType: string;
  entityId: string;
  baseRevision: number | null;
  localSnapshot: Record<string, unknown>;
  remoteSnapshot: Record<string, unknown>;
  reason: string;
  createdAt: string;
  resolvedAt: string | null;
}

export interface SyncTombstone {
  id: string;
  workspaceId: string;
  entityType: string;
  entityId: string;
  deletedAt: string;
  baseRevision: number | null;
  serverRevision: number | null;
  acknowledgedAt: string | null;
}
