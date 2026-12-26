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


export interface IncomingSyncEntity {
  type: EntityType;
  payload: Record<string, unknown>;
  legacyContact: boolean;
}

function readLegacyContactField(source: Record<string, unknown>, aliases: readonly string[], required = false): unknown {
  const values = aliases.filter((key) => Object.prototype.hasOwnProperty.call(source, key)).map((key) => source[key]);
  if (values.some((value) => value !== values[0])) throw new TypeError('Ambiguous legacy contact fields: ' + aliases.join(', '));
  const value = values[0];
  if (required && (typeof value !== 'string' || value.trim() === '')) throw new TypeError('Legacy contact is missing a required name or timestamp.');
  return value;
}

/** Read-only compatibility projection; unknown or conflicting fields fail closed. */
export function normalizeIncomingSyncEntity(entityType: string, payload: Record<string, unknown>): IncomingSyncEntity {
  if (isSyncEntityType(entityType)) return { type: entityType, payload: fromSyncWirePayload(payload), legacyContact: false };
  if (entityType !== 'contact') throw new TypeError('Unsupported Sync entity type.');
  const allowed = new Set([
    'id', 'name', 'full_name', 'fullName', 'first_name', 'last_name',
    'mobile', 'phone', 'phone_number', 'phone2', 'secondary_phone',
    'business', 'company', 'business_name', 'businessName', 'city', 'instagram', 'whatsapp', 'email',
    'type_id', 'typeId', 'source_channel_id', 'sourceChannelId', 'campaign_id', 'campaignId', 'lead_id', 'leadId', 'notes',
    'last_contact_date', 'lastContactDate', 'archived_at', 'archivedAt',
    'created_at', 'createdAt', 'updated_at', 'updatedAt', 'deleted_at', 'deletedAt',
  ]);
  if (Object.keys(payload).some((key) => !allowed.has(key))) throw new TypeError('Legacy contact contains fields that cannot be mapped safely.');
  const first = readLegacyContactField(payload, ['first_name']);
  const last = readLegacyContactField(payload, ['last_name']);
  if ((first !== undefined || last !== undefined)
      && (typeof first !== 'string' || !first.trim() || typeof last !== 'string' || !last.trim())) {
    throw new TypeError('Legacy contact contains an incomplete split name.');
  }
  const splitName = [first, last].filter((part) => typeof part === 'string' && part.trim()).join(' ').trim();
  const fullName = readLegacyContactField(payload, ['full_name', 'fullName', 'name']);
  if (typeof fullName === 'string' && splitName && fullName.trim() !== splitName) {
    throw new TypeError('Legacy contact contains conflicting full-name representations.');
  }
  const createdAt = readLegacyContactField(payload, ['created_at', 'createdAt'], true);
  const updatedAt = readLegacyContactField(payload, ['updated_at', 'updatedAt']) ?? createdAt;
  const mapped: Record<string, unknown> = {
    id: payload.id,
    full_name: fullName ?? splitName,
    mobile: readLegacyContactField(payload, ['mobile', 'phone', 'phone_number']) ?? '',
    phone2: readLegacyContactField(payload, ['phone2', 'secondary_phone']) ?? '',
    business_name: readLegacyContactField(payload, ['business_name', 'businessName', 'business', 'company']) ?? '',
    city: readLegacyContactField(payload, ['city']) ?? '',
    instagram: readLegacyContactField(payload, ['instagram']) ?? '',
    whatsapp: readLegacyContactField(payload, ['whatsapp']) ?? '',
    email: readLegacyContactField(payload, ['email']) ?? '',
    type_id: readLegacyContactField(payload, ['type_id', 'typeId']) ?? null,
    source_channel_id: readLegacyContactField(payload, ['source_channel_id', 'sourceChannelId']) ?? null,
    campaign_id: readLegacyContactField(payload, ['campaign_id', 'campaignId']) ?? null,
    lead_id: readLegacyContactField(payload, ['lead_id', 'leadId']) ?? null,
    notes: readLegacyContactField(payload, ['notes']) ?? '',
    last_contact_date: readLegacyContactField(payload, ['last_contact_date', 'lastContactDate']) ?? null,
    archived_at: readLegacyContactField(payload, ['archived_at', 'archivedAt']) ?? null,
    created_at: createdAt, updated_at: updatedAt,
    deleted_at: readLegacyContactField(payload, ['deleted_at', 'deletedAt']) ?? null,
  };
  if (typeof mapped.full_name !== 'string' || mapped.full_name.trim() === ''
      || typeof mapped.created_at !== 'string' || typeof mapped.updated_at !== 'string'
      || (mapped.id !== undefined && typeof mapped.id !== 'string')) {
    throw new TypeError('Legacy contact identity or required fields are invalid.');
  }
  const textFields = ['mobile', 'phone2', 'business_name', 'city', 'instagram', 'whatsapp', 'email', 'notes'];
  if (textFields.some((key) => typeof mapped[key] !== 'string')
      || ['last_contact_date', 'archived_at', 'deleted_at'].some((key) => mapped[key] !== null && typeof mapped[key] !== 'string')
      || ['type_id', 'source_channel_id', 'campaign_id', 'lead_id'].some((key) =>
        mapped[key] !== null && (typeof mapped[key] !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(mapped[key] as string)))) {
    throw new TypeError('Legacy contact contains values incompatible with Customer fields.');
  }
  return { type: 'customer', payload: fromSyncWirePayload(mapped), legacyContact: true };
}
