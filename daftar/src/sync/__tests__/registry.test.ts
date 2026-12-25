import { describe, expect, it } from 'vitest';
import type { EntityType } from '@/db/types';
import {
  SYNC_ENTITY_REGISTRY,
  SYNC_ENTITY_TYPES,
  fromSyncWirePayload,
  isSyncEntityType,
  toSyncWirePayload,
} from '../registry';

describe('full-app Sync registry', () => {
  it('covers every canonical entity exactly once', () => {
    const expected: EntityType[] = [
      'category', 'account', 'customer', 'lead', 'project', 'idea', 'task', 'note',
      'interaction', 'follow_up', 'reminder', 'obligation', 'installment_plan',
      'installment', 'transaction', 'channel', 'campaign', 'growth_activity',
      'growth_occurrence', 'growth_goal', 'ai_tool',
    ];
    expect([...SYNC_ENTITY_TYPES].sort()).toEqual(expected.sort());
    expect(new Set(SYNC_ENTITY_TYPES).size).toBe(expected.length);
  });

  it('maps every canonical entity to an existing Dexie business table', () => {
    const tables = [
      'categories', 'accounts', 'customers', 'leads', 'projects', 'ideas', 'tasks',
      'notes', 'interactions', 'follow_ups', 'reminders', 'obligations',
      'installment_plans', 'installments', 'transactions', 'advertising_channels',
      'advertising_campaigns', 'growth_activities', 'growth_occurrences',
      'growth_goals', 'ai_tools',
    ];
    expect(Object.values(SYNC_ENTITY_REGISTRY).map((entry) => entry.table).sort()).toEqual(tables.sort());
  });

  it('recognizes only canonical entity types', () => {
    expect(isSyncEntityType('growth_occurrence')).toBe(true);
    expect(isSyncEntityType('contact')).toBe(false);
    expect(isSyncEntityType('activity_log')).toBe(false);
  });

  it('converts keys and strips local-only scope and revision metadata', () => {
    expect(toSyncWirePayload({
      customerId: 'customer-1',
      workspaceId: 'private-workspace',
      serverRevision: 4,
      isActive: true,
    })).toEqual({ customer_id: 'customer-1', is_active: true });
  });

  it('exports attachment metadata but never local attachment links', () => {
    expect(toSyncWirePayload({
      attachments: [{ id: 'a1', name: 'contract.pdf', link: 'file:///private/path', note: 'signed' }],
    })).toEqual({ attachments: [{ id: 'a1', name: 'contract.pdf', note: 'signed' }] });
  });

  it('round-trips nested wire keys back to local naming', () => {
    expect(fromSyncWirePayload({ customer_id: 'c1', nested_value: [{ due_date: '2026-12-26' }] }))
      .toEqual({ customerId: 'c1', nestedValue: [{ dueDate: '2026-12-26' }] });
  });

  it('rejects non-JSON values and non-finite numbers', () => {
    expect(() => toSyncWirePayload({ amount: Number.NaN })).toThrow();
    expect(() => toSyncWirePayload({ date: new Date() })).toThrow();
  });
});
