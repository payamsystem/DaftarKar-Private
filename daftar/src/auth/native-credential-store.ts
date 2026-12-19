import { invoke } from '@tauri-apps/api/core';

/**
 * Narrow native credential boundary. Implementations must use the OS credential
 * store and must never fall back to browser storage, files, or app preferences.
 */
export interface NativeCredentialStore {
  getRefreshToken(): Promise<string | null>;
  setRefreshToken(token: string): Promise<void>;
  deleteRefreshToken(): Promise<void>;
}

export class NativeCredentialStoreError extends Error {
  constructor() {
    super('Secure credential storage is unavailable.');
    this.name = 'NativeCredentialStoreError';
  }
}

/** Tauri commands are deliberately fixed; callers cannot select arbitrary keys. */
export function createTauriNativeCredentialStore(): NativeCredentialStore {
  return {
    async getRefreshToken() {
      try {
        const token = await invoke<string | null>('sync_get_refresh_token');
        if (token !== null && (typeof token !== 'string' || token.length === 0)) throw new Error('invalid');
        return token;
      } catch {
        throw new NativeCredentialStoreError();
      }
    },
    async setRefreshToken(token) {
      if (!token) throw new NativeCredentialStoreError();
      try {
        await invoke<void>('sync_set_refresh_token', { token });
      } catch {
        throw new NativeCredentialStoreError();
      }
    },
    async deleteRefreshToken() {
      try {
        await invoke<void>('sync_delete_refresh_token');
      } catch {
        throw new NativeCredentialStoreError();
      }
    },
  };
}
