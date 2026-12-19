import { describe, expect, it, vi } from 'vitest';
import { SyncAccountClient, SyncApiError } from '../sync-client';

const device = { deviceKey: '2a45e780-35f4-4f4a-9b91-5f63bb2d9e71', platform: 'web' as const, appVersion: '1.1.2' };
function json(data: unknown, status = 200) { return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } }); }

describe('SyncAccountClient', () => {
  it('rejects non-HTTPS API endpoints', () => {
    expect(() => new SyncAccountClient('http://example.test', device)).toThrow('HTTPS');
  });
  it('keeps Web refresh credentials in HttpOnly cookies and clears on logout', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(json({ user: { id: 'u1', email: 'a@example.test' }, workspace: { id: 'w1', name: 'دفترکار' }, device_id: 'd1', access_token: 'access-1', expires_in: 900 }))
      .mockResolvedValueOnce(json({ user: { id: 'u1', email: 'a@example.test' }, workspace: { id: 'w1', name: 'دفترکار' }, device_id: 'd1', access_token: 'access-2', expires_in: 900 }))
      .mockResolvedValueOnce(json({ status: 'signed_out' }));
    const client = new SyncAccountClient('https://api.example.test', device, fetcher);
    await client.login('a@example.test', 'a sufficiently long password');
    expect(client.accessToken).toBe('access-1');
    await client.refresh();
    expect(client.accessToken).toBe('access-2');
    expect(client.currentSession?.deviceId).toBe('d1');
    expect(client.currentSession?.refreshToken).toBeNull();
    expect(JSON.stringify(client)).not.toContain('refresh-2');
    await client.logout();
    expect(client.currentSession).toBeNull();
    expect(fetcher.mock.calls[0][1]?.credentials).toBe('same-origin');
    expect(JSON.stringify(fetcher.mock.calls[1][1]?.body)).toBe('{}');
    expect(JSON.stringify(fetcher.mock.calls[1][1]?.body)).not.toContain('refresh-1');
    expect(JSON.stringify(fetcher.mock.calls[0][1]?.body)).not.toContain('access-1');
  });
  it('supports registration, verification, recovery and device lifecycle endpoints', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(json({ status: 'verification_required' }, 202))
      .mockResolvedValueOnce(json({ status: 'email_verified' }))
      .mockResolvedValueOnce(json({ status: 'if_account_requires_verification_email_sent' }, 202))
      .mockResolvedValueOnce(json({ status: 'if_account_exists_recovery_email_sent' }, 202))
      .mockResolvedValueOnce(json({ status: 'password_reset_sessions_revoked' }))
      .mockResolvedValueOnce(json({ user: { id: 'u1', email: 'a@example.test' }, workspace: { id: 'w1', name: 'دفترکار' }, device_id: 'd1', access_token: 'access-1', expires_in: 900 }))
      .mockResolvedValueOnce(json({ devices: [{ id: 'd1', platform: 'web', app_version: '1.1.2', label: 'Web', last_seen_at: null, created_at: '2026-12-19', revoked: false, current: true }] }))
      .mockResolvedValueOnce(json({ status: 'device_revoked' }));
    const client = new SyncAccountClient('https://api.example.test', device, fetcher);
    await client.register('a@example.test', 'a sufficiently long password');
    await client.verifyEmail('verify-token');
    await client.resendVerification('a@example.test');
    await client.requestPasswordReset('a@example.test');
    await client.resetPassword('reset-token', 'another sufficiently long password');
    await client.login('a@example.test', 'a sufficiently long password');
    expect((await client.listDevices())[0]?.current).toBe(true);
    await client.revokeDevice('d2');
    expect(fetcher.mock.calls.map((call) => new URL(String(call[0])).pathname)).toEqual([
      '/api/v1/auth/register', '/api/v1/auth/verify-email', '/api/v1/auth/resend-verification',
      '/api/v1/auth/password/forgot', '/api/v1/auth/password/reset', '/api/v1/auth/login',
      '/api/v1/auth/devices', '/api/v1/auth/devices/revoke',
    ]);
  });
  it('restores a Web session using the browser refresh cookie after reload', async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(json({
      user: { id: 'u1', email: 'a@example.test' }, workspace: { id: 'w1', name: 'دفترکار' },
      device_id: 'd1', access_token: 'access-restored', expires_in: 900,
    }));
    const client = new SyncAccountClient('https://app.example.test', device, fetcher);
    expect(await client.restoreSession()).toMatchObject({ accessToken: 'access-restored', refreshToken: null });
    expect(fetcher.mock.calls[0][1]?.credentials).toBe('same-origin');
    expect(JSON.stringify(fetcher.mock.calls[0][1]?.body)).toBe('{}');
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
