# Optional Notes Sync Client

## Included
- In-memory account session client for existing PHP login, refresh and logout endpoints.
- Stable device identifier (identifier only; not a credential).
- Explicit per-workspace Notes Sync opt-in flag; disabled by default.
- Bounded Notes push/pull service using the existing authenticated Sync API.
- Pull applies note records and advances the cursor in one Dexie transaction.

## Security
- Access and refresh tokens exist only in JavaScript runtime memory. They are never written to browser storage, IndexedDB, backups or logs.
- Reloading ends the local session and requires sign-in again until a reviewed OS-backed secure-storage adapter exists for every native target and a separate HttpOnly-cookie + CSRF design is implemented for Web/PWA.
- API calls use HTTPS (localhost is allowed for development), omit ambient cookies and disable caching.
- No account creation, import, bootstrap or upload occurs automatically. The user must sign in and explicitly enable Notes Sync for a workspace.

## Remaining rollout gates
- This is a service foundation, not a user-facing sign-in/consent screen. Existing Notes screens are not silently switched to cloud writes.
- Native secure token persistence, Web HttpOnly refresh cookies/CSRF, registration/verification UI, workspace picker, device-management UI and background scheduling remain outstanding.
- Conflict responses are retained locally and blocked; no merge UI is included.
- Notes Outbox write-path integration into all existing create/update/pin/delete actions must be completed before end-user rollout.
- Do not deploy the backend or run cPanel migrations as part of this change.
