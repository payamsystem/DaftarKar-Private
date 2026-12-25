# Production account deployment checkpoint — 2026-12-25

## Confirmed owner-side production state

- A full production database backup/export was created and saved before the schema change.
- Migration 010 was applied exactly once through the hosting database console.
- The owner verified `users.display_name VARCHAR(160) NULL`, `users.pending_email VARCHAR(254) NULL`, and unique index `uq_users_pending_email` on `pending_email`.
- **Migration 010 must not be executed again.** The expected objects are present.
- The API cPanel package associated with account-module merge `c46291464c7783e0e5a8c1b13ff230ea178420d9` was uploaded/extracted according to the owner. The owner reports `GET https://api.psqh.ir/api/v1/health` returns `status=ok` and `database=ok`.
- Health/database connectivity does not independently prove every account route is deployed or accepted.
- The Web account-module artifact from the same merge is available in GitHub Actions. Its deployment to `/home/payamsystem/app.psqh.ir` is **not confirmed**.
- Preserve production `runtime-config.json` after Web deployment:
  ```json
  {
    "apiBaseUrl": "https://api.psqh.ir",
    "enableAccountSync": false
  }
  ```
- The earlier registration/mail attempt did not deliver a verification message; login returned `invalid_credentials`. The owner chose to defer manual email/account acceptance and will create real accounts directly in the application later. Do not invent manual identities or request passwords, cookies, tokens, or verification codes.

## Next execution package

1. Deploy the Web account-module artifact from the successful workflow for merge commit `c46291464c7783e0e5a8c1b13ff230ea178420d9`, preserving the existing runtime configuration and offline-first startup.
2. Verify account UI/API compatibility against the deployed API package.
3. Validate real mailbox delivery and owner-operated registration, verification, login/logout, password recovery/change, profile/email change, devices, export and deletion-request lifecycle when the owner creates real accounts.
4. Verify account and Workspace isolation and local/offline usage without login.
5. Keep public Sync disabled until its separate security and operational acceptance is explicitly approved.

## Hard safety gates

- Do not rerun migrations 001–009 or 010.
- Keep `enableAccountSync=false` and `VITE_ENABLE_SYNC_ACCOUNT_UI=false`.
- Do not introduce production API networking into native/public client builds or add Android INTERNET permission.
- No purge/cron, retention pruning, mass account changes, store submissions, or public Sync activation.
- No secrets or personal account data in GitHub, Jira, Confluence, chat or screenshots.

## Evidence boundary

This checkpoint records owner-reported backup, schema verification, API package extraction and health response. It does not claim independent cPanel access, successful deployment of every account route, Web account-module deployment, SMTP delivery, real-account acceptance, or Sync acceptance.
