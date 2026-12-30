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
      .mockResolvedValueOnce(json({ csrf_token: 'a'.repeat(64) }))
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
    expect(fetcher.mock.calls[0][1]?.credentials).toBe('include');
    expect(new URL(String(fetcher.mock.calls[1][0])).pathname).toBe('/api/v1/auth/csrf');
    expect(fetcher.mock.calls[1][1]?.credentials).toBe('include');
    expect(fetcher.mock.calls[2][1]?.body).toBe('{}');
    expect(new Headers(fetcher.mock.calls[2][1]?.headers).get('X-CSRF-Token')).toBe('a'.repeat(64));
    expect(JSON.stringify(fetcher.mock.calls[2][1]?.body)).not.toContain('refresh-1');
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
  it('exports account data and requests deletion with browser CSRF protection', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(json({ user: { id: 'u1', email: 'a@example.test' }, workspace: { id: 'w1', name: 'دفترکار' }, device_id: 'd1', access_token: 'access-1', expires_in: 900 }))
      .mockResolvedValueOnce(json({ format_version: 1, data: { workspaces: [] } }))
      .mockResolvedValueOnce(json({ csrf_token: 'd'.repeat(64) }))
      .mockResolvedValueOnce(json({ status: 'confirmation_email_sent_if_eligible' }, 202));
    const client = new SyncAccountClient('https://api.example.test', device, fetcher);
    await client.login('a@example.test', 'a sufficiently long password');
    await expect(client.exportAccount()).resolves.toMatchObject({ format_version: 1 });
    await client.requestAccountDeletion('a sufficiently long password');
    expect(new URL(String(fetcher.mock.calls[1][0])).pathname).toBe('/api/v1/account/export');
    expect(fetcher.mock.calls[1][1]?.method).toBe('GET');
    expect(new URL(String(fetcher.mock.calls[2][0])).pathname).toBe('/api/v1/auth/csrf');
    expect(new URL(String(fetcher.mock.calls[3][0])).pathname).toBe('/api/v1/account/deletion/request');
    expect(new Headers(fetcher.mock.calls[3][1]?.headers).get('Authorization')).toBe('Bearer access-1');
    expect(new Headers(fetcher.mock.calls[3][1]?.headers).get('X-CSRF-Token')).toBe('d'.repeat(64));
    expect(fetcher.mock.calls[3][1]?.credentials).toBe('include');
  });
  it('loads and updates the account profile and confirms a verified email change', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(json({ user: { id: 'u1', email: 'old@example.test' }, workspace: { id: 'w1', name: 'دفترکار' }, device_id: 'd1', access_token: 'access-1', expires_in: 900 }))
      .mockResolvedValueOnce(json({ profile: { id: 'u1', email: 'old@example.test', display_name: '', pending_email: null, email_verified_at: '2026-12-25 00:00:00', created_at: '2026-12-24 00:00:00' } }))
      .mockResolvedValueOnce(json({ csrf_token: 'e'.repeat(64) }))
      .mockResolvedValueOnce(json({ status: 'profile_updated' }))
      .mockResolvedValueOnce(json({ status: 'email_change_verification_sent' }, 202))
      .mockResolvedValueOnce(json({ status: 'email_changed_sessions_revoked' }));
    const client = new SyncAccountClient('https://api.example.test', device, fetcher);
    await client.login('old@example.test', 'a sufficiently long password');
    await expect(client.getProfile()).resolves.toMatchObject({ email: 'old@example.test', display_name: '' });
    await client.updateProfile('Payam');
    await client.requestEmailChange('a sufficiently long password', 'new@example.test');
    await client.confirmEmailChange('email-change-token');
    expect(client.currentSession).toBeNull();
    expect(fetcher.mock.calls.map((call) => new URL(String(call[0])).pathname)).toEqual([
      '/api/v1/auth/login', '/api/v1/account/profile', '/api/v1/auth/csrf',
      '/api/v1/account/profile/update', '/api/v1/account/email/change', '/api/v1/auth/verify-email',
    ]);
    expect(new Headers(fetcher.mock.calls[3][1]?.headers).get('X-CSRF-Token')).toBe('e'.repeat(64));
    expect(new Headers(fetcher.mock.calls[4][1]?.headers).get('Authorization')).toBe('Bearer access-1');
    expect(new Headers(fetcher.mock.calls[4][1]?.headers).get('X-CSRF-Token')).toBe('e'.repeat(64));
    expect(fetcher.mock.calls[4][1]?.body).toContain('new@example.test');
    expect(fetcher.mock.calls[5][1]?.body).toContain('email-change-token');
  });
  it('restores a Web session using the browser refresh cookie after reload', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(json({ csrf_token: 'b'.repeat(64) }))
      .mockResolvedValueOnce(json({
        user: { id: 'u1', email: 'a@example.test' }, workspace: { id: 'w1', name: 'دفترکار' },
        device_id: 'd1', access_token: 'access-restored', expires_in: 900,
      }));
    const client = new SyncAccountClient('https://app.example.test', device, fetcher);
    expect(await client.restoreSession()).toMatchObject({ accessToken: 'access-restored', refreshToken: null });
    expect(new URL(String(fetcher.mock.calls[0][0])).pathname).toBe('/api/v1/auth/csrf');
    expect(fetcher.mock.calls[0][1]?.credentials).toBe('include');
    expect(fetcher.mock.calls[1][1]?.credentials).toBe('include');
    expect(fetcher.mock.calls[1][1]?.body).toBe('{}');
    expect(new Headers(fetcher.mock.calls[1][1]?.headers).get('X-CSRF-Token')).toBe('b'.repeat(64));
  });

  it('stores native refresh credentials outside the in-memory session and rotates them', async () => {
    const store = {
      token: null as string | null,
      async getRefreshToken() { return this.token; },
      async setRefreshToken(token: string) { this.token = token; },
      async deleteRefreshToken() { this.token = null; },
    };
    const nativeDevice = { ...device, platform: 'windows' as const };
    const fetcher = vi.fn()
      .mockResolvedValueOnce(json({ user: { id: 'u1', email: 'a@example.test' }, workspace: { id: 'w1', name: 'دفترکار' }, device_id: 'd1', access_token: 'access-1', refresh_token: 'refresh-1', expires_in: 900 }))
      .mockResolvedValueOnce(json({ user: { id: 'u1', email: 'a@example.test' }, workspace: { id: 'w1', name: 'دفترکار' }, device_id: 'd1', access_token: 'access-2', refresh_token: 'refresh-2', expires_in: 900 }));
    const client = new SyncAccountClient('https://api.example.test', nativeDevice, fetcher, store);
    await client.login('a@example.test', 'a sufficiently long password');
    expect(store.token).toBe('refresh-1');
    expect(client.currentSession?.refreshToken).toBeNull();
    expect(JSON.stringify(client.currentSession)).not.toContain('refresh-1');
    await client.refresh();
    expect(store.token).toBe('refresh-2');
    expect(client.accessToken).toBe('access-2');
    expect(fetcher.mock.calls[1][1]?.body).toContain('refresh-1');
    expect(fetcher.mock.calls[1][1]?.credentials).toBe('omit');
  });
  it('restores a native session from the credential store after a new client is created', async () => {
    const store = {
      async getRefreshToken() { return 'persisted-refresh'; },
      async setRefreshToken() {},
      async deleteRefreshToken() {},
    };
    const fetcher = vi.fn().mockResolvedValueOnce(json({
      user: { id: 'u1', email: 'a@example.test' }, workspace: { id: 'w1', name: 'دفترکار' },
      device_id: 'd1', access_token: 'restored-access', refresh_token: 'rotated-refresh', expires_in: 900,
    }));
    const client = new SyncAccountClient('https://api.example.test', { ...device, platform: 'linux' }, fetcher, store);
    expect(await client.restoreSession()).toMatchObject({ accessToken: 'restored-access', refreshToken: null });
    expect(fetcher.mock.calls[0][1]?.body).toContain('persisted-refresh');
  });
  it('deletes native credentials on logout even when the API request fails', async () => {
    const store = {
      token: 'refresh-1' as string | null,
      async getRefreshToken() { return this.token; },
      async setRefreshToken(token: string) { this.token = token; },
      async deleteRefreshToken() { this.token = null; },
    };
    const fetcher = vi.fn().mockResolvedValueOnce(json({
      user: { id: 'u1', email: 'a@example.test' }, workspace: { id: 'w1', name: 'دفترکار' },
      device_id: 'd1', access_token: 'access-1', refresh_token: 'refresh-1', expires_in: 900,
    })).mockRejectedValueOnce(new Error('offline'));
    const client = new SyncAccountClient('https://api.example.test', { ...device, platform: 'windows' }, fetcher, store);
    await client.login('a@example.test', 'a sufficiently long password');
    await expect(client.logout()).rejects.toThrow('offline');
    expect(store.token).toBeNull();
    expect(client.currentSession).toBeNull();
  });
  it('clears a revoked native refresh credential after an authorized request receives 401', async () => {
    const store = {
      token: 'revoked-refresh' as string | null,
      async getRefreshToken() { return this.token; },
      async setRefreshToken(token: string) { this.token = token; },
      async deleteRefreshToken() { this.token = null; },
    };
    const fetcher = vi.fn()
      .mockResolvedValueOnce(json({
        user: { id: 'u1', email: 'a@example.test' }, workspace: { id: 'w1', name: 'دفترکار' },
        device_id: 'd1', access_token: 'access-1', refresh_token: 'revoked-refresh', expires_in: 900,
      }))
      .mockResolvedValueOnce(json({ error: 'session_revoked' }, 401));
    const client = new SyncAccountClient('https://api.example.test', { ...device, platform: 'windows' }, fetcher, store);
    await client.login('a@example.test', 'a sufficiently long password');
    await expect(client.authorized(async () => { throw new SyncApiError(401, 'access_expired'); }))
      .rejects.toMatchObject({ status: 401 });
    expect(store.token).toBeNull();
    expect(client.currentSession).toBeNull();
  });

  it('does not create an authenticated native session when secure storage fails', async () => {
    const store = {
      async getRefreshToken() { return null; },
      async setRefreshToken() { throw new Error('backend details must not escape'); },
      async deleteRefreshToken() {},
    };
    const fetcher = vi.fn().mockResolvedValueOnce(json({
      user: { id: 'u1', email: 'a@example.test' }, workspace: { id: 'w1', name: 'دفترکار' },
      device_id: 'd1', access_token: 'access-1', refresh_token: 'refresh-1', expires_in: 900,
    }));
    const client = new SyncAccountClient('https://api.example.test', { ...device, platform: 'android' }, fetcher, store);
    await expect(client.login('a@example.test', 'a sufficiently long password')).rejects.toThrow('backend details must not escape');
    expect(client.currentSession).toBeNull();
  });

  it('shares one refresh across concurrent 401 responses and retries with the rotated access token', async () => {
    const store = {
      token: null as string | null,
      async getRefreshToken() { return this.token; },
      async setRefreshToken(token: string) { this.token = token; },
      async deleteRefreshToken() { this.token = null; },
    };
    const fetcher = vi.fn()
      .mockResolvedValueOnce(json({
        user: { id: 'u1', email: 'a@example.test' }, workspace: { id: 'w1', name: 'دفترکار' },
        device_id: 'd1', access_token: 'access-1', refresh_token: 'refresh-1', expires_in: 900,
      }))
      .mockResolvedValueOnce(json({
        user: { id: 'u1', email: 'a@example.test' }, workspace: { id: 'w1', name: 'دفترکار' },
        device_id: 'd1', access_token: 'access-2', refresh_token: 'refresh-2', expires_in: 900,
      }));
    const client = new SyncAccountClient('https://api.example.test', { ...device, platform: 'windows' }, fetcher, store);
    await client.login('a@example.test', 'a sufficiently long password');
    const operation = async (token: string) => {
      if (token === 'access-1') {
        await Promise.resolve();
        throw new SyncApiError(401, 'access_expired');
      }
      return token;
    };
    await expect(Promise.all([client.authorized(operation), client.authorized(operation)]))
      .resolves.toEqual(['access-2', 'access-2']);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(new URL(String(fetcher.mock.calls[1][0])).pathname).toBe('/api/v1/auth/refresh');
    expect(store.token).toBe('refresh-2');
  });

  it('releases the refresh single-flight lock after failure so a later retry can succeed', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(json({ user: { id: 'u1', email: 'a@example.test' }, workspace: { id: 'w1', name: 'دفترکار' }, device_id: 'd1', access_token: 'access-1', expires_in: 900 }))
      .mockResolvedValueOnce(json({ csrf_token: 'a'.repeat(64) }))
      .mockResolvedValueOnce(json({ error: 'temporary_failure' }, 503))
      .mockResolvedValueOnce(json({ user: { id: 'u1', email: 'a@example.test' }, workspace: { id: 'w1', name: 'دفترکار' }, device_id: 'd1', access_token: 'access-2', expires_in: 900 }));
    const client = new SyncAccountClient('https://api.example.test', device, fetcher);
    await client.login('a@example.test', 'a sufficiently long password');
    await expect(client.refresh()).rejects.toMatchObject({ status: 503 });
    await expect(client.refresh()).resolves.toBeUndefined();
    expect(client.accessToken).toBe('access-2');
    expect(fetcher.mock.calls.filter((call) => new URL(String(call[0])).pathname === '/api/v1/auth/refresh')).toHaveLength(2);
  });

  it('rejects invalid token expiry values and empty token strings', async () => {
    for (const payload of [
      { access_token: 'access', expires_in: 0 },
      { access_token: 'access', expires_in: -1 },
      { access_token: 'access', expires_in: 901 },
      { access_token: ' ', expires_in: 900 },
    ]) {
      const client = new SyncAccountClient('https://api.example.test', device,
        vi.fn().mockResolvedValueOnce(json({ user: { id: 'u1', email: 'a@example.test' }, workspace: { id: 'w1', name: 'دفترکار' }, device_id: 'd1', ...payload })));
      await expect(client.login('a@example.test', 'a sufficiently long password')).rejects.toThrow('Invalid authentication response.');
    }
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


describe('workspace membership listing', () => {
  it('uses the authenticated API and validates workspace membership records', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(json({ user: { id: 'u1', email: 'a@example.test' }, workspace: { id: 'w1', name: 'دفترکار' }, device_id: 'd1', access_token: 'access-token', expires_in: 900 }))
      .mockResolvedValueOnce(json({
        workspaces: [{ id: 'workspace-a', name: 'دفتر اصلی', role: 'owner' }, { id: 'workspace-b', name: 'تیم', role: 'editor' }],
      }));
    const client = new SyncAccountClient('https://api.example.test', device, fetcher);
    await client.login('a@example.test', 'a sufficiently long password');
    const workspaces = await client.listWorkspaces();
    expect(workspaces).toEqual([
      { id: 'workspace-a', name: 'دفتر اصلی', role: 'owner' },
      { id: 'workspace-b', name: 'تیم', role: 'editor' },
    ]);
    expect(new URL(String(fetcher.mock.calls[1][0])).pathname).toBe('/api/v1/auth/workspaces');
    expect(new Headers(fetcher.mock.calls[1][1]?.headers).get('Authorization')).toBe('Bearer access-token');
  });

  it('keeps the selected workspace context across token refresh', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(json({ user: { id: 'u1', email: 'a@example.test' }, workspace: { id: 'w1', name: 'دفتر اصلی' }, device_id: 'd1', access_token: 'access-1', expires_in: 900 }))
      .mockResolvedValueOnce(json({ workspaces: [{ id: 'w1', name: 'دفتر اصلی', role: 'owner' }, { id: 'w2', name: 'تیم دوم', role: 'editor' }] }))
      .mockResolvedValueOnce(json({ csrf_token: 'c'.repeat(64) }))
      .mockResolvedValueOnce(json({ user: { id: 'u1', email: 'a@example.test' }, workspace: { id: 'w1', name: 'دفتر اصلی' }, device_id: 'd1', access_token: 'access-2', expires_in: 900 }));
    const client = new SyncAccountClient('https://api.example.test', device, fetcher);
    await client.login('a@example.test', 'a sufficiently long password');
    const memberships = await client.listWorkspaces();
    client.selectWorkspace(memberships[1]);
    expect(client.currentSession?.workspace).toEqual({ id: 'w2', name: 'تیم دوم' });
    await client.refresh();
    expect(client.currentSession?.workspace).toEqual({ id: 'w2', name: 'تیم دوم' });
    client.clearWorkspaceSelection();
    expect(client.currentSession?.workspace).toEqual({ id: 'w1', name: 'دفتر اصلی' });
  });

  it('rejects malformed workspace membership records', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(json({ user: { id: 'u1', email: 'a@example.test' }, workspace: { id: 'w1', name: 'دفترکار' }, device_id: 'd1', access_token: 'access-token', expires_in: 900 }))
      .mockResolvedValueOnce(json({ workspaces: [{ id: 'workspace-a', name: 'دفتر' }] }));
    const client = new SyncAccountClient('https://api.example.test', device, fetcher);
    await client.login('a@example.test', 'a sufficiently long password');
    await expect(client.listWorkspaces()).rejects.toThrow('Invalid workspace membership response.');
  });
});

describe('account security controls', () => {
  it('changes the password with CSRF protection and clears the local session', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(json({ user: { id: 'u1', email: 'a@example.test' }, workspace: { id: 'w1', name: 'دفترکار' }, device_id: 'd1', access_token: 'access-1', expires_in: 900 }))
      .mockResolvedValueOnce(json({ csrf_token: 'f'.repeat(64) }))
      .mockResolvedValueOnce(json({ status: 'password_changed_sessions_revoked' }));
    const client = new SyncAccountClient('https://api.example.test', device, fetcher);
    await client.login('a@example.test', 'a sufficiently long password');
    await client.changePassword('old sufficiently long password', 'new sufficiently long password');
    expect(client.currentSession).toBeNull();
    expect(new URL(String(fetcher.mock.calls[2][0])).pathname).toBe('/api/v1/auth/password/change');
    expect(new Headers(fetcher.mock.calls[2][1]?.headers).get('X-CSRF-Token')).toBe('f'.repeat(64));
    expect(fetcher.mock.calls[2][1]?.body).toContain('current_password');
  });

  it('loads only the authenticated account security event feed', async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(json({ user: { id: 'u1', email: 'a@example.test' }, workspace: { id: 'w1', name: 'دفترکار' }, device_id: 'd1', access_token: 'access-1', expires_in: 900 }))
      .mockResolvedValueOnce(json({ events: [{ id: 'e1', event_type: 'auth.login', outcome: 'success', details: {}, created_at: '2026-12-25 10:00:00' }] }));
    const client = new SyncAccountClient('https://api.example.test', device, fetcher);
    await client.login('a@example.test', 'a sufficiently long password');
    const events = await client.listSecurityEvents();
    expect(events).toHaveLength(1);
    expect(new URL(String(fetcher.mock.calls[1][0])).pathname).toBe('/api/v1/account/security-events');
    expect(new Headers(fetcher.mock.calls[1][1]?.headers).get('Authorization')).toBe('Bearer access-1');
  });
});
