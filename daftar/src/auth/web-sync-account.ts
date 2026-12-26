import { SyncAccountClient, getOrCreateDeviceKey } from './sync-client';

declare global {
  interface Window {
    /** Public, non-secret configuration loaded only after explicit navigation to Account and Sync. */
    DAFTARKAR_RUNTIME_CONFIG?: { apiBaseUrl?: string; enableAccountLogin?: boolean; enableAccountSync?: boolean };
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
  const buildConfigured = import.meta.env.VITE_ENABLE_ACCOUNT_LOGIN_UI === 'true'
    || import.meta.env.VITE_ENABLE_SYNC_ACCOUNT_UI === 'true'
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

/**
 * Fetch the public runtime config only from the Account and Sync screen.
 * A missing file, offline browser, malformed JSON, or invalid origin is a
 * normal "not configured/unavailable" state and never blocks local features.
 */
export async function loadRuntimeApiConfig(fetcher: typeof fetch = fetch): Promise<string | null> {
  if (typeof window !== 'undefined') {
    // Clear stale runtime values before retrying; a failed refresh must not
    // leave a previously loaded API origin or Sync gate active.
    window.DAFTARKAR_RUNTIME_CONFIG = { apiBaseUrl: '', enableAccountLogin: false, enableAccountSync: false };
  }
  try {
    const response = await fetcher('/runtime-config.json', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      credentials: 'same-origin',
    });
    if (!response.ok) return null;
    const payload: unknown = await response.json();
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) return null;

    const config = payload as Record<string, unknown>;
    if (typeof window !== 'undefined') {
      window.DAFTARKAR_RUNTIME_CONFIG = {
        apiBaseUrl: typeof config.apiBaseUrl === 'string' ? config.apiBaseUrl : '',
        enableAccountLogin: config.enableAccountLogin === true,
        enableAccountSync: config.enableAccountSync === true,
      };
    }
    return getRuntimeApiBaseUrl();
  } catch {
    return null;
  }
}

/** Account sign-in can be enabled independently from cloud data synchronization. */
export function getAccountApiBaseUrl(): string | null {
  const runtime = typeof window !== 'undefined' ? window.DAFTARKAR_RUNTIME_CONFIG : undefined;
  const runtimeEnabled = runtime?.enableAccountLogin === true || runtime?.enableAccountSync === true;
  const buildEnabled = import.meta.env.VITE_ENABLE_ACCOUNT_LOGIN_UI === 'true'
    || import.meta.env.VITE_ENABLE_SYNC_ACCOUNT_UI === 'true';
  return runtimeEnabled || buildEnabled ? getRuntimeApiBaseUrl() : null;
}

/** Workspace data synchronization remains behind its own explicit gate. */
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

/** Native account authentication uses the account-login gate, never the Workspace Sync gate. */
export function getNativeSyncAccountClient(): SyncAccountClient {
  if (typeof window === 'undefined') throw new Error('sync_native_runtime_required');
  const apiBaseUrl = getAccountApiBaseUrl();
  if (!apiBaseUrl) throw new Error('sync_api_not_configured');
  const ua = navigator.userAgent.toLowerCase();
  const isAppleMobile = /iphone|ipad|ipod/.test(ua)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const platform: 'windows' | 'linux' | 'macos' | 'ios' | 'android' =
    /android/.test(ua) ? 'android'
      : isAppleMobile ? 'ios'
        : /windows/.test(ua) ? 'windows'
          : /macintosh|mac os/.test(ua) ? 'macos' : 'linux';
  const deviceKey = getOrCreateDeviceKey(window.localStorage);
  return new SyncAccountClient(apiBaseUrl, {
    deviceKey, platform,
    appVersion: import.meta.env.VITE_APP_VERSION?.trim() || '1.1.2',
    label: `DaftarKar ${platform}`,
  });
}

/** Web-only singleton: credentials remain in this object and never enter browser storage. */
export function getWebSyncAccountClient(): SyncAccountClient {
  if (typeof window === 'undefined') throw new Error('sync_browser_required');
  if (client) return client;
  const apiBaseUrl = getAccountApiBaseUrl();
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
