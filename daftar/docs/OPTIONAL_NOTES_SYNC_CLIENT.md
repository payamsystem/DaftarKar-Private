# Optional Notes Sync Client

## Implemented foundation

- In-memory account session client for existing PHP login, refresh and logout endpoints.
- Account client methods for registration, email verification, resend, password recovery and reset.
- Server login/refresh responses include account, workspace and server device identity; the client binds Notes Sync consent to the server-issued device ID.
- Stable browser device identifier (identifier only; not a credential).
- Web account and Notes Sync settings UI: sign-in, registration, verification, password recovery, connected-device listing/revocation, explicit consent and manual Sync Now.
- Web UI is gated by both `VITE_ENABLE_SYNC_ACCOUNT_UI=true` and an explicitly configured HTTPS `VITE_SYNC_API_BASE_URL`. Cross-origin Web API use is supported only through the exact `APP_WEB_ORIGIN` CORS allowlist. The production flag remains false and no API origin is embedded by default.
- Native Tauri builds deliberately show Sync as unavailable until OS secure storage and network policy are separately approved and tested.
- Web access tokens remain memory-only. Refresh tokens are held only in a host-only `HttpOnly; Secure; SameSite=Strict` cookie scoped to `/api/v1/auth`; they are not returned in JSON or written to localStorage, IndexedDB, backups or logs.
- For the separate `psqh.ir` Web and `api.psqh.ir` API origins, credentialed CORS is restricted to the exact HTTPS `APP_WEB_ORIGIN`. The API-host `__Host-` CSRF cookie is not readable by the parent Web origin; the Web client obtains its matching token from `GET /api/v1/auth/csrf` and retains it in memory only. Refresh/logout require the matching header, exact Origin, and same-site Fetch Metadata.
- Native clients remain on the JSON refresh-token contract until OS-backed secure storage and signed-device acceptance are complete. Signing out disables local Notes Sync consent; pending Outbox records remain local.
- Explicit per-workspace Notes Sync opt-in flag; disabled by default.
- Bounded Notes push/pull service using the existing authenticated Sync API.
- Pull applies note records and advances the cursor in one Dexie transaction.
- Note create, update, pin, soft-delete and restore are connected to the Outbox.
- Local mutation and Outbox insertion are atomic. Without explicit consent, the same service remains local-only.
- Outbox payload snapshots are built from the committed domain result, not from unvalidated form input.
- Accepted server revisions are stored on Notes and used for subsequent queued edits.
- Pull skips local notes with pending/blocked operations. When a blocked operation has a remote change, the remote snapshot is retained in the conflict record while the local note is preserved.
- Remote tombstones use the server-provided deletion timestamp when available.

## Security and isolation boundaries

- The public Sync/account feature flag remains `VITE_ENABLE_SYNC_ACCOUNT_UI=false`; the CORS and cross-origin session implementation does not enable account creation or network Sync by itself.
- Native account/Sync UI remains disabled. Android release manifest intentionally has no INTERNET permission; Tauri CSP connect-src remains restricted to local app/IPC.
- The API accepts browser origins only when they exactly match the HTTPS `APP_WEB_ORIGIN`; no wildcard origins are used. Credentialed CORS is limited to GET/POST/OPTIONS and explicit request headers.
- Web refresh/logout requests use an API-host HttpOnly refresh cookie and a CSRF double-submit token fetched through the origin-checked bootstrap endpoint. The token stays in memory; no browser storage fallback is used.
- All API calls use HTTPS (localhost is allowed for development) and disable caching.
- No account creation, import, bootstrap or upload occurs automatically. The user must sign in and explicitly enable Notes Sync for a workspace. A separate manual Sync Now action sends queued operations.
- Existing local notes are not automatically uploaded when consent is enabled; a reviewed bootstrap/import workflow is required.
- The current local database is not partitioned by workspace. The Outbox bridge therefore rejects more than one simultaneously opted-in workspace rather than risking cross-workspace data disclosure.
- Demo mode uses a separate database and does not inherit real-workspace consent.
- Server refresh rotates tokens and returns account/workspace/device context. Server stores password hashes and token hashes, not raw refresh/access tokens.
- The backend has authenticated account export and verified deletion request/confirmation/cancellation APIs, but no final purge runner or approved retention schedule.

## Remaining rollout gates

- Permanent API deployment at `api.psqh.ir`, PHP runtime configuration, TLS, mail delivery, trusted proxy configuration and real cPanel acceptance remain outstanding.
- Verify credentialed CORS, HttpOnly refresh-cookie behavior, CSRF bootstrap and persistent session restoration against the actual hosted domains before enabling the feature flag.
- Native Keychain/Keystore/Credential Manager/Secret Service acceptance and native network configuration remain outstanding.
- Final account purge/anonymization, audit/IP-HMAC retention, backup expiry/restore replay, privacy-policy wording and workspace ownership handling remain outstanding.
- Privacy policy URL and content must be published/verified before enabling the build flag.
- Conflict snapshots are retained and operations are blocked, but conflict merge/keep-local/keep-remote UI and resolution API workflow are not implemented.
- Workspace picker and true workspace-partitioned local business data remain outstanding; multiple opted-in workspaces are rejected.
- Multi-device acceptance, offline/reconnect drills, backup/restore compatibility and hosted acceptance remain outstanding.
- Do not deploy the backend, run cPanel migrations, enable the public feature flag, change Android INTERNET permission or publish an app-store build as part of this preparation.
