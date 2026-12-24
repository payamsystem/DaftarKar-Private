import { SyncAccountClient, getOrCreateDeviceKey } from './sync-client';

declare global {
  interface Window {
    /** Public, non-secret configuration supplied by runtime-config.js outside the app bundle. */
    DAFTARKAR_RUNTIME_CONFIG?: { apiBaseUrl?: string; enableAccountSync?: boolean };
  }
}

/**
 * The production API origin is supplied at runtime, not compiled into public
 * application assets. The build-time option remains available for isolated
 * development/test deployments, but defaults to disabled.
 */
export function getRuntimeApiBaseUrl(): string | null {
  const runtimeConfigured = typeof window !== 'undefined'
    ? window.DAFTARKAR_RUNTIME_CONFIG?.apiBaseUrl?.trim()
    : undefined;
  const buildConfigured = import.meta.env.VITE_ENABLE_SYNC_ACCOUNT_UI === 'true'
    ? import.meta.env.VITE_SYNC_API_BASE_URL?.trim()
    : undefined;
  const configured = runtimeConfigured || buildConfigured;
  if (!configured) return null;
  try {
    const url = new URL(configured);
    if (url.protocol !== 'https:' && url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') return null;
    if (url.username || url.password || url.search || url.hash || url.pathname !== '/') return null;
    return url.origin;
  } catch {
    return null;
  }
}

/** Account and Sync endpoints stay disabled until a separate runtime consent gate is enabled. */
export function getSyncApiBaseUrl(): string | null {
  const runtimeEnabled = typeof window !== 'undefined'
    && window.DAFTARKAR_RUNTIME_CONFIG?.enableAccountSync === true;
  const buildEnabled = import.meta.env.VITE_ENABLE_SYNC_ACCOUNT_UI === 'true';
  return runtimeEnabled || buildEnabled ? getRuntimeApiBaseUrl() : null;
}


/**
 * A deliberately minimal, unauthenticated availability check.
 * It sends no cookies, credentials, account identifiers or personal data.
 */
export async function checkSyncApiHealth(
  apiBaseUrl: string | null = getSyncApiBaseUrl(),
  fetcher: typeof fetch = fetch,
): Promise<boolean> {
  if (!apiBaseUrl) return false;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const response = await fetcher(new URL('/api/v1/health', apiBaseUrl), {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      credentials: 'omit',
      signal: controller.signal,
    });
    if (!response.ok) return false;
    const payload: unknown = await response.json().catch(() => null);
    return !!payload && typeof payload === 'object' && !Array.isArray(payload)
      && (payload as Record<string, unknown>).status === 'ok';
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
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
