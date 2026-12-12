import { beforeEach, describe, expect, it } from 'vitest';
import type { DaftarDB } from '@/db/db';
import { freshDb } from '@/test/helpers';
import { markNotificationsRead } from '../notificationState';

let db: DaftarDB;

beforeEach(async () => {
  db = await freshDb();
});

describe('markNotificationsRead', () => {
  it('stores unique keys with the supplied timestamp and updates existing rows', async () => {
    await markNotificationsRead(['task:1', 'note:2', 'task:1'], '2026-12-12T10:00:00.000Z');

    expect(await db.notification_state.orderBy('key').toArray()).toEqual([
      { key: 'note:2', readAt: '2026-12-12T10:00:00.000Z' },
      { key: 'task:1', readAt: '2026-12-12T10:00:00.000Z' },
    ]);

    await markNotificationsRead(['task:1'], '2026-12-12T11:00:00.000Z');
    expect(await db.notification_state.get('task:1')).toEqual({ key: 'task:1', readAt: '2026-12-12T11:00:00.000Z' });
    expect(await db.notification_state.count()).toBe(2);
  });

  it('does nothing for an empty or whitespace-only key list', async () => {
    await markNotificationsRead([], '2026-12-12T10:00:00.000Z');
    await markNotificationsRead(['', '   '], '2026-12-12T10:00:00.000Z');
    expect(await db.notification_state.count()).toBe(0);
  });
});
