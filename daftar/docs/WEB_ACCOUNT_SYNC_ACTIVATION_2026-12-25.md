# Web account and Notes Sync activation checkpoint — 2026-12-25

## Change

The production Web runtime configuration is now explicitly set to:

```json
{
  "apiBaseUrl": "https://api.psqh.ir",
  "enableAccountSync": true
}
```

This enables the existing Web Account and Notes Sync interface when the user opens Settings → Account and Sync. The production API origin remains runtime-configured and is not embedded in the compiled JavaScript bundle. Runtime config continues to be fetched only from the Account and Sync screen, excluded from Workbox precache, and served with no-store headers.

The existing client still requires explicit account actions and explicit Notes Sync consent. Merely opening the app or checking service health does not upload personal data. Local/offline operation remains available without an account.

## Scope and limits

- Web only. Native Tauri clients remain disabled pending OS credential-store and platform network acceptance.
- Registration, login, verification, recovery and account management UI are exposed against `https://api.psqh.ir`.
- Notes Sync controls are exposed; actual transfer remains subject to account authentication, workspace selection and the user's explicit enable/Sync actions.
- No database migration is included or required. Do not rerun migrations 001–010.
- No purge, cron, retention deletion, store submission or mass account operation is included.
- The private SMTP settings are not part of this repository or deployment archive. Actual verification/recovery email delivery still depends on valid private SMTP provider settings and must be confirmed with a real owner-controlled inbox. Do not treat PHP mail handoff or a successful health check as proof of delivery.
- This change does not claim that cPanel deployment has happened. The generated Web/API package must be installed by the owner through the existing hosting workflow, preserving the private config.

## Verification

- Added a unit test proving that the Web account/Notes Sync client is enabled only when the runtime flag is explicitly true.
- Existing negative test remains: false keeps the client disabled.
- CI must pass before merge/package handoff.
- Post-deployment acceptance: open the Account and Sync page, register with an owner-controlled mailbox, verify the email, log in, then opt in to Notes Sync only after reviewing the displayed consent. Test local/offline use remains intact.

## Security boundary

This is an explicit owner-requested activation of the Web account/Notes Sync entry point. It is not authorization to enable native networking, modify Android permissions, weaken TLS/CSRF/CORS, bypass email verification, or expose credentials. If SMTP delivery is not configured, account verification and recovery cannot be considered operational even though the UI is enabled.
