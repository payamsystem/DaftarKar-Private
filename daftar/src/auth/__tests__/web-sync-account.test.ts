import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkSyncApiHealth, getRuntimeApiBaseUrl, getSyncApiBaseUrl, loadRuntimeApiConfig } from '../web-sync-account';

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
}

afterEach(() => {
  delete window.DAFTARKAR_RUNTIME_CONFIG;
  vi.restoreAllMocks();
});

describe('checkSyncApiHealth', () => {
  it('uses a credential-free GET and accepts only a healthy service response', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(json({ status: 'ok', database: 'ok' }));
    await expect(checkSyncApiHealth('https://api.example.test', fetcher)).resolves.toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(String(fetcher.mock.calls[0][0])).toBe('https://api.example.test/api/v1/health');
    expect(fetcher.mock.calls[0][1]).toMatchObject({
      method: 'GET',
      credentials: 'omit',
      cache: 'no-store',
    });
  });

  it('does not expose database details as a requirement for UI health', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(json({ status: 'ok' }));
    await expect(checkSyncApiHealth('https://api.example.test', fetcher)).resolves.toBe(true);
  });

  it('treats HTTP failures, malformed responses and network errors as unavailable', async () => {
    await expect(checkSyncApiHealth('https://api.example.test', vi.fn().mockResolvedValueOnce(json({}, 503)))).resolves.toBe(false);
    await expect(checkSyncApiHealth('https://api.example.test', vi.fn().mockResolvedValueOnce(json({ error: 'not_found' })))).resolves.toBe(false);
    await expect(checkSyncApiHealth('https://api.example.test', vi.fn().mockRejectedValueOnce(new Error('offline')))).resolves.toBe(false);
    await expect(checkSyncApiHealth(null, vi.fn())).resolves.toBe(false);
  });
});

describe('runtime API configuration', () => {
  it('loads the config only when explicitly requested and keeps account Sync separately disabled', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(json({
      apiBaseUrl: 'https://api.example.test',
      enableAccountSync: false,
    }));
    await expect(loadRuntimeApiConfig(fetcher)).resolves.toBe('https://api.example.test');
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith('/runtime-config.json', expect.objectContaining({
      method: 'GET',
      cache: 'no-store',
      credentials: 'same-origin',
    }));
    expect(getRuntimeApiBaseUrl()).toBe('https://api.example.test');
    expect(getSyncApiBaseUrl()).toBeNull();
  });

  it('enables the Web account and Notes Sync client only when the runtime flag is explicitly true', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(json({
      apiBaseUrl: 'https://api.psqh.ir',
      enableAccountSync: true,
    }));
    await expect(loadRuntimeApiConfig(fetcher)).resolves.toBe('https://api.psqh.ir');
    expect(getSyncApiBaseUrl()).toBe('https://api.psqh.ir');
  });

  it('handles offline, missing, and malformed runtime config without throwing', async () => {
    await expect(loadRuntimeApiConfig(vi.fn().mockRejectedValueOnce(new Error('offline')))).resolves.toBeNull();
    await expect(loadRuntimeApiConfig(vi.fn().mockResolvedValueOnce(json({}, 404)))).resolves.toBeNull();
    await expect(loadRuntimeApiConfig(vi.fn().mockResolvedValueOnce(json('invalid')))).resolves.toBeNull();
  });

  it('rejects API paths, credentials, query strings and insecure remote origins', async () => {
    await loadRuntimeApiConfig(vi.fn().mockResolvedValueOnce(json({ apiBaseUrl: 'https://api.example.test/v1' })));
    expect(getRuntimeApiBaseUrl()).toBeNull();
    await loadRuntimeApiConfig(vi.fn().mockResolvedValueOnce(json({ apiBaseUrl: 'https://user:pass@api.example.test' })));
    expect(getRuntimeApiBaseUrl()).toBeNull();
    await loadRuntimeApiConfig(vi.fn().mockResolvedValueOnce(json({ apiBaseUrl: 'http://api.example.test' })));
    expect(getRuntimeApiBaseUrl()).toBeNull();
  });
});
