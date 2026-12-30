/** Web tokens use HttpOnly cookies; native refresh tokens belong only in the OS credential store. */
import { createTauriNativeCredentialStore, type NativeCredentialStore } from './native-credential-store';
export interface SyncAccount { id: string; email: string }
export interface SyncAccountProfile { id: string; email: string; display_name: string; pending_email: string | null; email_verified_at: string; created_at: string }
export interface SyncWorkspace { id: string; name: string }
export interface SyncWorkspaceMembership extends SyncWorkspace { role: string }
export interface SyncSession { user: SyncAccount; workspace: SyncWorkspace; deviceId: string; accessToken: string; refreshToken: string | null; expiresIn: number }
export interface SyncDeviceInfo {
  deviceKey: string;
  platform: 'web' | 'windows' | 'linux' | 'android';
  appVersion: string;
  label?: string;
}
export class SyncApiError extends Error {
  constructor(public readonly status: number, public readonly code: string) { super(code); this.name = 'SyncApiError'; }
}
type TokenResponse = { access_token: string; refresh_token?: string; expires_in: number };
type LoginResponse = TokenResponse & { user: SyncAccount; workspace: SyncWorkspace; device_id: string };
function isRecord(value: unknown): value is Record<string, unknown> { return !!value && typeof value === 'object' && !Array.isArray(value); }
function tokens(value: unknown, requireRefresh: boolean): TokenResponse {
  if (!isRecord(value)
    || typeof value.access_token !== 'string' || !value.access_token.trim()
    || typeof value.expires_in !== 'number' || !Number.isInteger(value.expires_in)
    || value.expires_in <= 0 || value.expires_in > 900
    || (requireRefresh && (typeof value.refresh_token !== 'string' || !value.refresh_token.trim()))) {
    throw new TypeError('Invalid authentication response.');
  }
  return value as TokenResponse;
}
/** Device key is an identifier, not an authentication secret. */
export function getOrCreateDeviceKey(storage: Pick<Storage, 'getItem' | 'setItem'> = localStorage): string {
  const key = 'daftarkar.sync.device-key.v1'; const existing = storage.getItem(key);
  if (existing && /^[a-f0-9-]{36}$/i.test(existing)) return existing;
  const created = crypto.randomUUID(); storage.setItem(key, created); return created;
}
export class SyncAccountClient {
  #session: SyncSession | null = null;
  #refreshPromise: Promise<void> | null = null;
  #csrfToken: string | null = null;
  #serverWorkspace: SyncWorkspace | null = null;
  #workspaceOverride: SyncWorkspace | null = null;
  constructor(readonly apiBaseUrl: string, private readonly device: SyncDeviceInfo, private readonly fetcher: typeof fetch = fetch, private readonly nativeCredentials: NativeCredentialStore = createTauriNativeCredentialStore()) {
    const url = new URL(apiBaseUrl);
    if (url.protocol !== 'https:' && url.hostname !== 'localhost' && url.hostname !== '127.0.0.1') throw new TypeError('Sync API must use HTTPS.');
    if (!device.deviceKey.trim() || !device.appVersion.trim()) throw new TypeError('Device identity is incomplete.');
  }
  get currentSession(): Readonly<SyncSession> | null { return this.#session; }
  get accessToken(): string | null { return this.#session?.accessToken ?? null; }
  apiUrl(path: string): URL { return new URL(path, this.apiBaseUrl); }
  async fetchWithToken(input: RequestInfo | URL, init: RequestInit, token: string): Promise<Response> {
    const headers = new Headers(init.headers); headers.set('Authorization', 'Bearer ' + token);
    return this.fetcher(input, { ...init, headers, cache: 'no-store', credentials: this.device.platform === 'web' ? 'include' : 'omit' });
  }
  private async request<T>(path: string, body: unknown, accessToken?: string): Promise<T> {
    const headers = new Headers({ 'Content-Type': 'application/json', ...(accessToken ? { Authorization: 'Bearer ' + accessToken } : {}) });
    const csrfRequired = this.device.platform === 'web' && (path === '/api/v1/auth/refresh' || path === '/api/v1/auth/logout' || path === '/api/v1/account/deletion/request' || path === '/api/v1/auth/password/change' || path === '/api/v1/account/profile/update' || path === '/api/v1/account/email/change');
    if (csrfRequired) headers.set('X-CSRF-Token', await this.browserCsrfToken());
    const response = await this.fetcher(this.apiUrl(path), {
      method: 'POST', headers,
      body: JSON.stringify(body), cache: 'no-store', credentials: this.device.platform === 'web' ? 'include' : 'omit',
    });
    const data: unknown = await response.json().catch(() => ({}));
    if (!response.ok) throw new SyncApiError(response.status, isRecord(data) && typeof data.error === 'string' ? data.error : 'service_unavailable');
    return data as T;
  }
  private async browserCsrfToken(): Promise<string> {
    if (this.#csrfToken) return this.#csrfToken;
    const response = await this.fetcher(this.apiUrl('/api/v1/auth/csrf'), {
      method: 'GET', cache: 'no-store', credentials: 'include',
    });
    const data: unknown = await response.json().catch(() => ({}));
    if (!response.ok || !isRecord(data) || typeof data.csrf_token !== 'string' || !/^[a-f0-9]{64}$/.test(data.csrf_token)) {
      throw new SyncApiError(response.status || 503, 'csrf_unavailable');
    }
    this.#csrfToken = data.csrf_token;
    return this.#csrfToken;
  }
  async register(email: string, password: string): Promise<{ status: string; email?: string }> {
    return this.request('/api/v1/auth/register', {
      email, password, device_key: this.device.deviceKey, platform: this.device.platform,
      app_version: this.device.appVersion, device_label: this.device.label ?? 'DaftarKar',
    });
  }
  async verifyEmail(token: string): Promise<{ status: string }> {
    return this.request('/api/v1/auth/verify-email', { token });
  }
  async resendVerification(email: string): Promise<{ status: string }> {
    return this.request('/api/v1/auth/resend-verification', { email });
  }
  async requestPasswordReset(email: string): Promise<{ status: string }> {
    return this.request('/api/v1/auth/password/forgot', { email });
  }
  async resetPassword(token: string, newPassword: string): Promise<{ status: string }> {
    return this.request('/api/v1/auth/password/reset', { token, new_password: newPassword });
  }
  private async persistNativeRefreshToken(token: string, accessToken: string): Promise<void> {
    try {
      await this.nativeCredentials.setRefreshToken(token);
    } catch (error) {
      // The API has already issued/rotated a credential. Revoke that server-side
      // session best-effort so a failed OS-store write does not leave it orphaned.
      try { await this.request('/api/v1/auth/logout', {}, accessToken); } catch { /* fail closed locally */ }
      this.#session = null;
      throw error;
    }
  }
  async login(email: string, password: string): Promise<Readonly<SyncSession>> {
    this.#workspaceOverride = null;
    this.#serverWorkspace = null;
    const result = await this.request<LoginResponse>('/api/v1/auth/login', {
      email, password, device_key: this.device.deviceKey, platform: this.device.platform,
      app_version: this.device.appVersion, device_label: this.device.label ?? 'DaftarKar',
    });
    const t = tokens(result, this.device.platform !== 'web');
    if (!isRecord(result.user) || typeof result.user.id !== 'string' || typeof result.user.email !== 'string' || !isRecord(result.workspace) || typeof result.workspace.id !== 'string' || typeof result.workspace.name !== 'string' || typeof result.device_id !== 'string' || !result.device_id) throw new TypeError('Invalid account response.');
    if (this.device.platform !== 'web') await this.persistNativeRefreshToken(t.refresh_token!, t.access_token);
    this.#serverWorkspace = result.workspace as SyncWorkspace;
    this.#session = { user: result.user as SyncAccount, workspace: this.#workspaceOverride ?? this.#serverWorkspace, deviceId: result.device_id, accessToken: t.access_token, refreshToken: null, expiresIn: t.expires_in };
    return this.#session;
  }
  async refresh(): Promise<void> {
    if (this.#refreshPromise) return this.#refreshPromise;
    const pending = this.performRefresh();
    this.#refreshPromise = pending;
    try {
      await pending;
    } finally {
      if (this.#refreshPromise === pending) this.#refreshPromise = null;
    }
  }
  private async performRefresh(): Promise<void> {
    const isWeb = this.device.platform === 'web';
    const storedRefreshToken = isWeb ? null : await this.nativeCredentials.getRefreshToken();
    if (!isWeb && !storedRefreshToken) throw new SyncApiError(401, 'sign_in_required');
    let result: LoginResponse;
    try {
      result = await this.request<LoginResponse>('/api/v1/auth/refresh', isWeb ? {} : { refresh_token: storedRefreshToken });
    } catch (error) {
      // A revoked/expired native refresh token must not remain available for a later retry.
      if (!isWeb && error instanceof SyncApiError && error.status === 401) {
        this.#session = null;
        this.#serverWorkspace = null;
        this.#workspaceOverride = null;
        await this.nativeCredentials.deleteRefreshToken();
      }
      throw error;
    }
    const t = tokens(result, !isWeb);
    if (!isRecord(result.user) || typeof result.user.id !== 'string' || typeof result.user.email !== 'string' || !isRecord(result.workspace) || typeof result.workspace.id !== 'string' || typeof result.workspace.name !== 'string' || typeof result.device_id !== 'string' || !result.device_id) throw new TypeError('Invalid refreshed account response.');
    if (!isWeb) await this.persistNativeRefreshToken(t.refresh_token!, t.access_token);
    this.#serverWorkspace = result.workspace as SyncWorkspace;
    this.#session = { user: result.user as SyncAccount, workspace: this.#workspaceOverride ?? this.#serverWorkspace, deviceId: result.device_id, accessToken: t.access_token, refreshToken: null, expiresIn: t.expires_in };
  }
  selectWorkspace(workspace: SyncWorkspaceMembership): void {
    if (!this.#session) throw new SyncApiError(401, 'sign_in_required');
    if (!workspace.id.trim() || !workspace.name.trim() || !workspace.role.trim()) throw new TypeError('Invalid workspace membership.');
    this.#workspaceOverride = { id: workspace.id, name: workspace.name };
    this.#session = { ...this.#session, workspace: this.#workspaceOverride };
  }
  clearWorkspaceSelection(): void {
    this.#workspaceOverride = null;
    if (this.#session && this.#serverWorkspace) this.#session = { ...this.#session, workspace: this.#serverWorkspace };
  }
  async restoreSession(): Promise<Readonly<SyncSession> | null> {
    try {
      await this.refresh();
      return this.#session;
    } catch (error) {
      if (error instanceof SyncApiError && error.status === 401) {
        this.#session = null;
        this.#serverWorkspace = null;
        this.#workspaceOverride = null;
        if (this.device.platform !== 'web') await this.nativeCredentials.deleteRefreshToken();
        return null;
      }
      throw error;
    }
  }
  async authorized<T>(operation: (accessToken: string) => Promise<T>): Promise<T> {
    if (!this.#session) throw new SyncApiError(401, 'sign_in_required');
    const attemptedToken = this.#session.accessToken;
    try { return await operation(attemptedToken); }
    catch (error) {
      if (!(error instanceof SyncApiError) || error.status !== 401) throw error;
      if (!this.#session) throw new SyncApiError(401, 'sign_in_required');
      // Another request may have rotated the session while this request was in flight.
      if (this.#session.accessToken === attemptedToken) await this.refresh();
      if (!this.#session) throw new SyncApiError(401, 'sign_in_required');
      return operation(this.#session.accessToken);
    }
  }
  async listWorkspaces(): Promise<SyncWorkspaceMembership[]> {
    return this.authorized(async (token) => {
      const response = await this.fetchWithToken(this.apiUrl('/api/v1/auth/workspaces'), { method: 'GET' }, token);
      const data: unknown = await response.json().catch(() => ({}));
      if (!response.ok) throw new SyncApiError(response.status, isRecord(data) && typeof data.error === 'string' ? data.error : 'service_unavailable');
      if (!isRecord(data) || !Array.isArray(data.workspaces)) throw new TypeError('Invalid workspace list response.');
      return data.workspaces.map((item) => {
        if (!isRecord(item) || typeof item.id !== 'string' || typeof item.name !== 'string' || typeof item.role !== 'string') {
          throw new TypeError('Invalid workspace membership response.');
        }
        return { id: item.id, name: item.name, role: item.role };
      });
    });
  }
  async listDevices(): Promise<Array<{ id: string; platform: string; app_version: string | null; label: string | null; last_seen_at: string | null; created_at: string; revoked: boolean; current: boolean }>> {
    return this.authorized(async (token) => {
      const response = await this.fetchWithToken(this.apiUrl('/api/v1/auth/devices'), { method: 'GET' }, token);
      const data: unknown = await response.json().catch(() => ({}));
      if (!response.ok) throw new SyncApiError(response.status, isRecord(data) && typeof data.error === 'string' ? data.error : 'service_unavailable');
      if (!isRecord(data) || !Array.isArray(data.devices)) throw new TypeError('Invalid device list response.');
      return data.devices as Array<{ id: string; platform: string; app_version: string | null; label: string | null; last_seen_at: string | null; created_at: string; revoked: boolean; current: boolean }>;
    });
  }
  async getProfile(): Promise<SyncAccountProfile> {
    return this.authorized(async (token) => {
      const response = await this.fetchWithToken(this.apiUrl('/api/v1/account/profile'), { method: 'GET' }, token);
      const data: unknown = await response.json().catch(() => ({}));
      if (!response.ok) throw new SyncApiError(response.status, isRecord(data) && typeof data.error === 'string' ? data.error : 'service_unavailable');
      if (!isRecord(data) || !isRecord(data.profile)
        || typeof data.profile.id !== 'string' || typeof data.profile.email !== 'string'
        || typeof data.profile.display_name !== 'string'
        || !(typeof data.profile.pending_email === 'string' || data.profile.pending_email === null)
        || typeof data.profile.email_verified_at !== 'string' || typeof data.profile.created_at !== 'string') {
        throw new TypeError('Invalid account profile response.');
      }
      return data.profile as unknown as SyncAccountProfile;
    });
  }
  async updateProfile(displayName: string): Promise<void> {
    await this.authorized(async (token) => {
      await this.request('/api/v1/account/profile/update', { display_name: displayName }, token);
    });
  }
  async requestEmailChange(currentPassword: string, newEmail: string): Promise<void> {
    await this.authorized(async (token) => {
      await this.request('/api/v1/account/email/change', { current_password: currentPassword, new_email: newEmail }, token);
    });
  }
  async confirmEmailChange(token: string): Promise<void> {
    const result = await this.request<{ status: string }>('/api/v1/auth/verify-email', { token });
    if (result.status !== 'email_changed_sessions_revoked') {
      throw new SyncApiError(422, 'invalid_or_expired_token');
    }
    await this.clearLocalSession();
  }
  async changePassword(currentPassword: string, newPassword: string): Promise<void> {
    await this.authorized(async (token) => {
      await this.request('/api/v1/auth/password/change', {
        current_password: currentPassword, new_password: newPassword,
      }, token);
      await this.clearLocalSession();
    });
  }
  async listSecurityEvents(): Promise<Array<{ id: string; event_type: string; outcome: string; details: Record<string, unknown>; created_at: string }>> {
    return this.authorized(async (token) => {
      const response = await this.fetchWithToken(this.apiUrl('/api/v1/account/security-events'), { method: 'GET' }, token);
      const data: unknown = await response.json().catch(() => ({}));
      if (!response.ok) throw new SyncApiError(response.status, isRecord(data) && typeof data.error === 'string' ? data.error : 'service_unavailable');
      if (!isRecord(data) || !Array.isArray(data.events)) throw new TypeError('Invalid security event response.');
      return data.events as Array<{ id: string; event_type: string; outcome: string; details: Record<string, unknown>; created_at: string }>;
    });
  }
  async exportAccount(): Promise<unknown> {
    return this.authorized(async (token) => {
      const response = await this.fetchWithToken(this.apiUrl('/api/v1/account/export'), { method: 'GET' }, token);
      const data: unknown = await response.json().catch(() => ({}));
      if (!response.ok) throw new SyncApiError(response.status, isRecord(data) && typeof data.error === 'string' ? data.error : 'service_unavailable');
      return data;
    });
  }
  async requestAccountDeletion(password: string): Promise<void> {
    await this.authorized(async (token) => {
      await this.request('/api/v1/account/deletion/request', { password }, token);
    });
  }
  async revokeDevice(deviceId: string): Promise<void> {
    await this.authorized(async (token) => {
      const response = await this.fetchWithToken(this.apiUrl('/api/v1/auth/devices/revoke'), {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ device_id: deviceId }),
      }, token);
      const data: unknown = await response.json().catch(() => ({}));
      if (!response.ok) throw new SyncApiError(response.status, isRecord(data) && typeof data.error === 'string' ? data.error : 'service_unavailable');
    });
  }
  async logout(): Promise<void> {
    const current = this.#session;
    try {
      if (current) await this.request('/api/v1/auth/logout', {}, current.accessToken);
    } finally {
      this.#session = null;
      this.#serverWorkspace = null;
      this.#workspaceOverride = null;
      this.#csrfToken = null;
      if (this.device.platform !== 'web') await this.nativeCredentials.deleteRefreshToken();
    }
  }
  async clearLocalSession(): Promise<void> {
    this.#session = null;
    this.#serverWorkspace = null;
    this.#workspaceOverride = null;
    this.#csrfToken = null;
    if (this.device.platform !== 'web') await this.nativeCredentials.deleteRefreshToken();
  }
}
