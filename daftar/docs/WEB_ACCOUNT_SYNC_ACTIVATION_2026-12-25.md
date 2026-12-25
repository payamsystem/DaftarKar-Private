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

## Unified package handoff — 2026-12-25

- Unified archive: `DaftarKar-ONE-PACK-Production-Account-Sync-Enabled-2026-12-25.zip`.
- SHA-256: `6f367d5685a9aef92fc9970dfb679dfe8e7d23c7cb3bc2cfe163c9f03701f2b0`; 158 files; ZIP integrity and every internal SHA-256 entry verified.
- The package reuses the already CI-built PR #214 Web/API artifacts (Web artifact `17868314256`, API artifact `17869234127`) and changes only the public runtime config plus package manifest/README/checksum files. Compiled Web assets and API source are unchanged from those CI artifacts; runtime config is now `apiBaseUrl=https://api.psqh.ir`, `enableAccountSync=true`.
- Private host configuration and SMTP credentials remain excluded; the existing host private config must be preserved. No migrations are to be executed; Migration 010 is already applied.
- PR #215 merged as `05b8e2da3b42a577c5ab47bf530c673b443d4364`. No new Actions run/artifact was returned for PR #215, so this package is a controlled repackaging of prior CI artifacts, not a new CI build. Do not claim a fresh full test suite for PR #215.
- Host deployment and real mailbox/account lifecycle are not claimed. SMTP must be configured privately and real delivery verified in an owner-controlled inbox.
