import { describe, expect, it, vi } from 'vitest';
import { SyncAccountClient, SyncApiError } from '../sync-client';

const device = { deviceKey: '2a45e780-35f4-4f4a-9b91-5f63bb2d9e71', platform: 'web' as const, appVersion: '1.1.2' };
function json(data: unknown, status = 200) { return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } }); }

describe('SyncAccountClient', () => {
  it('rejects non-HTTPS API endpoints', () => {
    expect(() => new SyncAccountClient('http://example.test', device)).toThrow('HTTPS');
  });
  it('keeps tokens in memory, rotates them on refresh and clears on logout', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(json({ user: { id: 'u1', email: 'a@example.test' }, workspace: { id: 'w1', name: 'دفترکار' }, device_id: 'd1', access_token: 'access-1', refresh_token: 'refresh-1', expires_in: 900 }))
      .mockResolvedValueOnce(json({ user: { id: 'u1', email: 'a@example.test' }, workspace: { id: 'w1', name: 'دفترکار' }, device_id: 'd1', access_token: 'access-2', refresh_token: 'refresh-2', expires_in: 900 }))
      .mockResolvedValueOnce(json({ status: 'signed_out' }));
    const client = new SyncAccountClient('https://api.example.test', device, fetcher);
    await client.login('a@example.test', 'a sufficiently long password');
    expect(client.accessToken).toBe('access-1');
    await client.refresh();
    expect(client.accessToken).toBe('access-2');
    expect(client.currentSession?.deviceId).toBe('d1');
    expect(JSON.stringify(client)).not.toContain('refresh-2');
    await client.logout();
    expect(client.currentSession).toBeNull();
    expect(fetcher.mock.calls[0][1]?.credentials).toBe('omit');
    expect(JSON.stringify(fetcher.mock.calls[0][1]?.body)).not.toContain('access-1');
  });
  it('does not refresh or retry non-authentication failures', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(json({ error: 'rate_limited' }, 429));
    const client = new SyncAccountClient('https://api.example.test', device, fetcher);
    await expect(client.login('a@example.test', 'password')).rejects.toMatchObject({ status: 429, code: 'rate_limited' });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it('requires an active in-memory session for authorized requests', async () => {
    const client = new SyncAccountClient('https://api.example.test', device, vi.fn());
    await expect(client.authorized(async () => 'ok')).rejects.toBeInstanceOf(SyncApiError);
  });
});
