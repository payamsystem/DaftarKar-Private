/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_ENABLE_SYNC_ACCOUNT_UI?: string;
  readonly VITE_SYNC_API_BASE_URL?: string;
  readonly VITE_APP_VERSION?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
