import { SyncAccountClient, getOrCreateDeviceKey } from './sync-client';

/**
 * The Sync API is intentionally opt-in at build configuration level.
 * No guessed production origin is embedded in the application.
 */
export function getSyncApiBaseUrl(): string | null {
  if (import.meta.env.VITE_ENABLE_SYNC_ACCOUNT_UI !== 'true') return null;
  const configured = import.meta.env.VITE_SYNC_API_BASE_URL?.trim();
  if (!configured) return null;
  try {
    const url = new URL(configured);
    if (url.protocol !== 'https:' && url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') return null;
    if (typeof window !== 'undefined' && url.origin !== window.location.origin) return null;
    return url.toString();
  } catch {
    return null;
  }
}

let client: SyncAccountClient | null = null;

/** Web-only singleton: credentials remain in this object and never enter browser storage. */
export function getWebSyncAccountClient(): SyncAccountClient {
  if (typeof window === 'undefined') throw new Error('sync_browser_required');
  if (client) return client;
  const apiBaseUrl = getSyncApiBaseUrl();
  if (!apiBaseUrl) throw new Error('sync_api_not_configured');
  const deviceKey = getOrCreateDeviceKey(window.localStorage);
  client = new SyncAccountClient(apiBaseUrl, {
    deviceKey,
    platform: 'web',
    appVersion: import.meta.env.VITE_APP_VERSION?.trim() || '1.0.0',
    label: 'DaftarKar Web',
  });
  return client;
}
