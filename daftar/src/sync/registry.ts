import type { EntityType } from '@/db/types';

/**
 * Canonical wire registry for the full local business model.
 *
 * System/protocol stores, activity history, notification state, backups and
 * device-local settings are deliberately not part of this registry.
 */
export interface SyncEntityDefinition {
  readonly table: string;
  readonly dependencies: readonly EntityType[];
  readonly strategy: 'record';
}

export const SYNC_ENTITY_REGISTRY = {
  category: { table: 'categories', dependencies: [], strategy: 'record' },
  account: { table: 'accounts', dependencies: [], strategy: 'record' },
  customer: { table: 'customers', dependencies: ['channel', 'campaign'], strategy: 'record' },
  lead: { table: 'leads', dependencies: ['channel', 'campaign', 'customer'], strategy: 'record' },
  project: { table: 'projects', dependencies: ['customer', 'category'], strategy: 'record' },
  idea: { table: 'ideas', dependencies: ['category', 'project'], strategy: 'record' },
  task: { table: 'tasks', dependencies: ['project', 'customer', 'category'], strategy: 'record' },
  note: { table: 'notes', dependencies: ['category', 'customer', 'project', 'idea'], strategy: 'record' },
  interaction: { table: 'interactions', dependencies: ['customer', 'lead'], strategy: 'record' },
  follow_up: { table: 'follow_ups', dependencies: ['customer', 'lead'], strategy: 'record' },
  reminder: { table: 'reminders', dependencies: ['task', 'project', 'customer', 'lead'], strategy: 'record' },
  obligation: { table: 'obligations', dependencies: ['customer', 'project'], strategy: 'record' },
  installment_plan: { table: 'installment_plans', dependencies: ['customer', 'project'], strategy: 'record' },
  installment: { table: 'installments', dependencies: ['installment_plan'], strategy: 'record' },
  transaction: { table: 'transactions', dependencies: ['account', 'category', 'customer', 'project', 'campaign', 'obligation', 'installment'], strategy: 'record' },
  channel: { table: 'advertising_channels', dependencies: [], strategy: 'record' },
  campaign: { table: 'advertising_campaigns', dependencies: ['channel'], strategy: 'record' },
  growth_activity: { table: 'growth_activities', dependencies: ['category'], strategy: 'record' },
  growth_occurrence: { table: 'growth_occurrences', dependencies: ['growth_activity'], strategy: 'record' },
  growth_goal: { table: 'growth_goals', dependencies: [], strategy: 'record' },
  ai_tool: { table: 'ai_tools', dependencies: ['category'], strategy: 'record' },
} as const satisfies Record<EntityType, SyncEntityDefinition>;

export const SYNC_ENTITY_TYPES = Object.freeze(
  Object.keys(SYNC_ENTITY_REGISTRY) as EntityType[],
);

export function isSyncEntityType(value: unknown): value is EntityType {
  return typeof value === 'string'
    && Object.prototype.hasOwnProperty.call(SYNC_ENTITY_REGISTRY, value);
}

/** Convert domain objects to plain JSON without leaking local-only metadata. */
export function toSyncWirePayload(value: Record<string, unknown>): Record<string, unknown> {
  const excluded = new Set(['workspaceId', 'serverRevision', 'syncDirty', 'notifiedAt']);
  const convertKey = (key: string) => key.replace(/[A-Z]/g, (letter) => '_' + letter.toLowerCase());
  const visit = (item: unknown): unknown => {
    if (item === null || typeof item === 'string' || typeof item === 'boolean') return item;
    if (typeof item === 'number') {
      if (!Number.isFinite(item)) throw new TypeError('Sync payload contains a non-finite number.');
      return item;
    }
    if (Array.isArray(item)) return item.map(visit);
    if (!item || typeof item !== 'object' || Object.getPrototypeOf(item) !== Object.prototype) {
      throw new TypeError('Sync payload must contain plain JSON values.');
    }
    const result: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(item as Record<string, unknown>)) {
      if (excluded.has(key)) continue;
      if (key === 'attachments' && Array.isArray(child)) {
        result.attachments = child.map((attachment) => {
          if (!attachment || typeof attachment !== 'object') throw new TypeError('Invalid attachment metadata.');
          const metadata = attachment as Record<string, unknown>;
          return { id: metadata.id, name: metadata.name, note: metadata.note };
        });
        continue;
      }
      result[convertKey(key)] = visit(child);
    }
    return result;
  };
  const payload = visit(value);
  if (!payload || Array.isArray(payload) || typeof payload !== 'object') {
    throw new TypeError('Sync payload must be a JSON object.');
  }
  return payload as Record<string, unknown>;
}

/** Convert canonical wire keys back to local domain naming conventions. */
export function fromSyncWirePayload(value: Record<string, unknown>): Record<string, unknown> {
  const convertKey = (key: string) => key.replace(/_([a-z])/g, (_match, letter: string) => letter.toUpperCase());
  const visit = (item: unknown): unknown => {
    if (Array.isArray(item)) return item.map(visit);
    if (item && typeof item === 'object') {
      const result: Record<string, unknown> = {};
      for (const [key, child] of Object.entries(item as Record<string, unknown>)) {
        if (key === 'attachments' && Array.isArray(child)) {
          result.attachments = child.map((attachment) => {
            if (!attachment || typeof attachment !== 'object' || Array.isArray(attachment)) return attachment;
            const metadata = visit(attachment) as Record<string, unknown>;
            return { ...metadata, link: '' };
          });
          continue;
        }
        result[convertKey(key)] = visit(child);
      }
      return result;
    }
    return item;
  };
  return visit(value) as Record<string, unknown>;
}
