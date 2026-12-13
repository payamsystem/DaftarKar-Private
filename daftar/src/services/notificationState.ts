import { db, now } from './base';

/** Records that the supplied device-local notifications have been read. */
export async function markNotificationsRead(keys: readonly string[], at = now()): Promise<void> {
  const uniqueKeys = [...new Set(keys.filter((key) => key.trim().length > 0))];
  if (uniqueKeys.length === 0) return;

  await db().notification_state.bulkPut(uniqueKeys.map((key) => ({ key, readAt: at })));
}
