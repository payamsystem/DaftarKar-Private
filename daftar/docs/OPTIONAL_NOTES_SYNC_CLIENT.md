# Optional Notes Sync Client

## Implemented foundation

- In-memory account session client for existing PHP login, refresh and logout endpoints.
- Stable device identifier (identifier only; not a credential).
- Explicit per-workspace Notes Sync opt-in flag; disabled by default.
- Bounded Notes push/pull service using the existing authenticated Sync API.
- Pull applies note records and advances the cursor in one Dexie transaction.
- Note create, update, pin, soft-delete and restore are connected to the Outbox.
- Local mutation and Outbox insertion are atomic. Without explicit consent, the same service remains local-only.
- Outbox payload snapshots are built from the committed domain result, not from unvalidated form input.
- Accepted server revisions are stored on Notes and used for subsequent queued operations.
- Pull skips local notes with pending/blocked operations. When a blocked operation has a remote change, the remote snapshot is retained in the conflict record while the local note is preserved.
- Remote tombstones use the server-provided deletion timestamp when available.

## Security and isolation boundaries

- Access and refresh tokens exist only in JavaScript runtime memory. They are never written to browser storage, IndexedDB, backups or logs.
- Reloading ends the local session and requires sign-in again until a reviewed OS-backed secure-storage adapter exists for every native target and a separate HttpOnly-cookie + CSRF design is implemented for Web/PWA.
- API calls use HTTPS (localhost is allowed for development), omit ambient cookies and disable caching.
- No account creation, import, bootstrap or upload occurs automatically. The user must sign in and explicitly enable Notes Sync for a workspace.
- The current local database is not partitioned by workspace. The Outbox bridge therefore rejects more than one simultaneously opted-in workspace rather than risking cross-workspace data disclosure.
- Demo mode uses a separate database and does not inherit real-workspace consent.

## Remaining rollout gates

- This is still a service foundation, not a user-facing sign-in/consent screen. Existing Notes screens are not silently switched to cloud writes.
- Native secure token persistence, Web HttpOnly refresh cookies/CSRF, registration/verification UI, workspace picker, device-management UI and background scheduling remain outstanding.
- Conflict snapshots are retained and operations are blocked, but conflict merge/keep-local/keep-remote UI and resolution API workflow are not implemented.
- Existing local notes are not automatically uploaded when consent is enabled; a reviewed bootstrap/import workflow is required.
- Multi-device acceptance, offline/reconnect drills, backup/restore compatibility and staging deployment remain outstanding.
- Do not deploy the backend or run cPanel migrations as part of this change.
