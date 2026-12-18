# Optional Notes Sync Client

## Implemented foundation

- In-memory account session client for existing PHP login, refresh and logout endpoints.
- Account client methods for registration, email verification, resend, password recovery and reset.
- Server login/refresh responses include account, workspace and server device identity; the client binds Notes Sync consent to the server-issued device ID.
- Stable browser device identifier (identifier only; not a credential).
- Web account and Notes Sync settings UI: sign-in, registration, verification, password recovery, connected-device listing/revocation, explicit consent and manual Sync Now.
- Web UI is gated by both `VITE_ENABLE_SYNC_ACCOUNT_UI=true` and an HTTPS same-origin `VITE_SYNC_API_BASE_URL`. No default API origin is embedded. The current project build does not set this flag or API URL, so the feature remains unavailable by default.
- Native Tauri builds deliberately show Sync as unavailable until OS secure storage and network policy are implemented and tested.
- Access and refresh tokens exist only in JavaScript runtime memory; they are never written to browser storage, IndexedDB, backups or logs. Reloading the Web app ends the session and requires sign-in again. Signing out also disables local Notes Sync consent for that workspace; pending Outbox records remain local and are not sent unless the user signs in and explicitly opts in again.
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

- Web account UI requires an explicit build-time feature flag and a same-origin HTTPS API URL; cross-origin API calls are rejected because no CORS allowlist is configured in the PHP API.
- Native account/Sync UI is disabled. Android release manifest intentionally has no INTERNET permission; Tauri CSP connect-src is currently restricted to local app/IPC.
- No refresh token persistence in Web until a reviewed HttpOnly Secure SameSite cookie flow with CSRF protection is implemented.
- No native token persistence until an OS-backed Keychain/Keystore/Credential Manager/Secret Service adapter is integrated and validated. Third-party plugins with insufficient release/provenance confidence must not be added merely to accelerate this step.
- API calls use HTTPS (localhost is allowed for development), omit ambient cookies and disable caching.
- No account creation, import, bootstrap or upload occurs automatically. The user must sign in and explicitly enable Notes Sync for a workspace. A separate manual Sync Now action sends queued operations.
- Existing local notes are not automatically uploaded when consent is enabled; a reviewed bootstrap/import workflow is required.
- The current local database is not partitioned by workspace. The Outbox bridge therefore rejects more than one simultaneously opted-in workspace rather than risking cross-workspace data disclosure.
- Demo mode uses a separate database and does not inherit real-workspace consent.
- Server refresh rotates tokens and returns account/workspace/device context. Server stores password hashes and token hashes, not raw refresh/access tokens.
- The backend currently has no self-service account deletion/export workflow for server-held account data. Public account creation/Sync activation remains blocked until retention, deletion, support and operational procedures are approved.

## Remaining rollout gates

- Public production API deployment and same-origin route are not configured or verified.
- Web HttpOnly refresh cookie + CSRF and persistent session restoration remain outstanding.
- Native Keychain/Keystore/Credential Manager/Secret Service integration and native network configuration remain outstanding.
- Account deletion and server-side data retention/deletion procedures remain outstanding.
- Privacy policy URL and content must be published/verified before enabling the build flag.
- Email MTA delivery, trusted proxy, audit retention/backup and monitoring remain unverified.
- Conflict snapshots are retained and operations are blocked, but conflict merge/keep-local/keep-remote UI and resolution API workflow are not implemented.
- Workspace picker and true workspace-partitioned local business data remain outstanding; multiple opted-in workspaces are rejected.
- Multi-device acceptance, offline/reconnect drills, backup/restore compatibility and staging deployment remain outstanding.
- Do not deploy the backend or run cPanel migrations as part of this change.
