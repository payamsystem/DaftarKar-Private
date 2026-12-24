# DaftarKar permanent API deployment — cPanel runbook

**Target:** `https://api.psqh.ir`

**Web origin:** `https://app.psqh.ir`
**Status:** partial cPanel host and database bootstrap completed (owner-confirmed 2026-12-24); full account/Sync production acceptance is still pending.

## Current owner-confirmed host checkpoint — 2026-12-24

- `https://api.psqh.ir/api/v1/health` returns `status=ok` and `database=ok`.
- The web PHP runtime was reported as PHP 8.3.38 with `pdo_mysql` enabled; the HTTP request successfully connects to the configured database.
- The owner imported all nine ordered migrations (001–009) into the dedicated database and confirmed the expected 18 tables.
- This confirms API bootstrap, web-runtime database connectivity and schema installation only. It does **not** prove successful email delivery, complete account lifecycle acceptance, Workspace isolation, Sync push/pull, multi-device recovery, backup restoration or production privacy/retention readiness.
- Never re-import the migration bundle. In particular, migration 008 performs a non-repeatable schema alteration. Record a backup and inspect the existing schema before any future migration.
- The expected Web origin for the API allowlist is `https://app.psqh.ir`; verify the actual deployed value before browser acceptance. Do not confuse this application origin with the public project website `https://psqh.ir`.
- Keep `VITE_ENABLE_SYNC_ACCOUNT_UI=false`; do not add a public API origin or Android INTERNET permission, create real accounts, enable public Sync, publish a release or submit to app stores as part of this checkpoint.

## 1. Deployment boundary

- Keep the local/offline-first application fully usable without an account or network.
- Public account/Sync UI remains disabled: `VITE_ENABLE_SYNC_ACCOUNT_UI=false`.
- Public GitHub Releases and their download assets remain available and unchanged. App-store submissions remain paused.
- Do not set a production API origin in a public client build or add Android INTERNET permission until the owner explicitly approves the rollout.
- The owner has installed the API package/configuration and imported migrations 001–009 into the dedicated database. The live health endpoint reports API and database status as ok. Do not re-run migrations or make further schema changes casually; migration 008 is not repeatable. Remaining mail, security, backup, privacy/retention and end-to-end acceptance gates still block public account/Sync rollout.
- CI's disposable MariaDB/HTTP server is not the production database or a hosted staging service.

## 2. cPanel application layout

Create a private application directory outside the web document root. Example layout (replace the account home path with the actual cPanel home directory):

```text
/home/CPANEL_ACCOUNT/daftarkar-api/
  server/
    public/          <- document root for api.psqh.ir
      index.php
      .htaccess
    src/             <- never web-accessible
    migrations/      <- never web-accessible
    bin/             <- never web-accessible
    docs/             <- never web-accessible
  private-config/    <- secrets/configuration, outside public/\n    bootstrap.php    <- PHP array; never upload into server/public/
```

The subdomain's Document Root must point to the `server/public` directory only. Do not point it at the repository root or `server/`. Keep `src`, `migrations`, `bin`, Git metadata, backups and private configuration outside the document root.

The existing `server/public/.htaccess` disables directory listings, denies dotfiles and routes non-file requests through `index.php`. Confirm the hosting account permits Apache rewrite rules. Do not expose a diagnostic PHP file to inspect environment variables.


## 2.1 Build the cPanel upload package

From a clean checkout of the exact reviewed commit, run:

```bash
bash server/bin/build-cpanel-package.sh
```

The script creates `dist/daftarkar-api-cpanel.zip`. It refuses a dirty Git worktree, copies only the deployment runtime (`public`, `src`, `migrations`, `bin`, and `README.md`), adds a source-commit manifest and SHA-256 inventory, validates the ZIP, and rejects secret/key/backup file patterns. Tests, development docs, Git metadata and local environment files are excluded.

The archive contains this layout:

```text
daftarkar-api/
  DEPLOYMENT-MANIFEST.txt
  SHA256SUMS.txt
  server/
    public/       <- set api.psqh.ir Document Root here
    src/          <- private; outside Document Root
    migrations/   <- private; outside Document Root
    bin/          <- private; outside Document Root
    README.md
```

Extract the archive into a private directory under the cPanel account home, then point the subdomain Document Root to the extracted `daftarkar-api/server/public` directory. Do not extract into `public_html` as a whole or expose the archive's parent directory. Verify the SHA-256 inventory after upload. The package builder does not upload files, configure secrets, run migrations or activate Sync.


### Build and download through GitHub Actions

The repository now provides the **DaftarKar API cPanel Package** workflow:

1. Open the repository's **Actions** tab.
2. Select **DaftarKar API cPanel Package** and choose **Run workflow** on `main`.
3. Open the completed run and download the artifact named `daftarkar-api-cpanel-<commit>`.
4. The artifact contains the ZIP and its adjacent `.sha256` checksum file. Verify the checksum before extracting or uploading.
5. Keep the artifact tied to its source commit; do not substitute a package built from an unreviewed branch.

The workflow only builds and uploads a 30-day GitHub Actions artifact. It does not connect to cPanel, upload files, configure environment values, create tables, run migrations, or enable Sync. A successful package workflow is not a production deployment approval.

## 3. Database

The owner reports that the dedicated database and database user have been created. Their identifiers are intentionally not copied into this public repository or deployment documentation.

Before connecting PHP:

- Confirm the exact cPanel-prefixed database name and username shown by MySQL Databases.
- Confirm the host value supplied by cPanel (often `localhost`, but do not assume).
- Set a unique strong database password privately in cPanel; never send it in chat or commit it.
- Confirm the database uses InnoDB and supports `utf8mb4`.
- Ensure the user is assigned to this database only.

The application runtime needs only the DML privileges required by its routes (SELECT, INSERT, UPDATE, DELETE). Apply DDL privileges only when manually installing reviewed migrations, then remove unnecessary DDL privileges if cPanel permits separate migration/runtime users.

## 4. PHP runtime and private configuration

Required runtime:

- PHP 8.2 or newer.
- `pdo_mysql` enabled.
- HTTPS enabled for `api.psqh.ir`.
- PHP-FPM/Apache configured to make application configuration available to the actual web request process, not merely an interactive shell.

Required settings:

| Setting | Value / rule |
|---|---|
| `DB_HOST` | Exact database host shown by cPanel |
| `DB_NAME` | Dedicated database identifier created by the owner |
| `DB_USER` | Dedicated database username created by the owner |
| `DB_PASSWORD` | Set privately in the host control panel |
| `DB_PORT` | Optional; normally 3306 if required by host |
| `AUTH_RATE_LIMIT_SECRET` | Independently generated random secret, at least 32 bytes |
| `APP_WEB_ORIGIN` | `https://app.psqh.ir` (exact origin, no path) |
| `MAIL_FROM` | Owner-selected valid sender address on a domain with SPF/DKIM/DMARC |
| `MAIL_FROM_NAME` | Optional ASCII sender display name |
| `ACCOUNT_DELETION_GRACE_DAYS` | Explicit owner-approved integer from 1 to 3650 |

The API now supports a private PHP configuration bootstrap for hosts that do not expose per-application environment settings. Create `private-config/bootstrap.php` beside the `server/` directory (not inside `server/public/`) and make it return an associative array containing only the required setting names. The front controller loads this file before routes and exposes its values to `getenv()`; values already supplied by the hosting process take precedence. The loader rejects unknown keys and any resolved config path inside the public document root.\n\nUse this file format, replacing every placeholder privately (never paste real values into chat or Git):\n\n```php\n<?php\n\nreturn [\n    'DB_HOST' => 'HOST_FROM_CPANEL',\n    'DB_NAME' => 'CPANEL_DATABASE_NAME',\n    'DB_USER' => 'CPANEL_DATABASE_USER',\n    'DB_PASSWORD' => 'SET_A_UNIQUE_DATABASE_PASSWORD',\n    'AUTH_RATE_LIMIT_SECRET' => 'GENERATE_AT_LEAST_32_RANDOM_BYTES',\n    'APP_WEB_ORIGIN' => 'https://app.psqh.ir',\n    'MAIL_FROM' => 'OWNER_CHOSEN_VERIFIED_SENDER_ADDRESS',\n    'ACCOUNT_DELETION_GRACE_DAYS' => '30',\n];\n```\n\n`DB_PORT` is optional (normally `3306` if the host requires it); `DB_DSN` may be used instead of `DB_HOST` and `DB_NAME`. `MAIL_FROM_NAME` is optional. The example `30` is only a placeholder and is not an approved deletion policy: the owner must choose the value before real accounts are enabled. Do not create the file with real credentials until the database identifiers/host, sender address and deletion policy have been confirmed.\n\nSet the directory permission to `700` and the file permission to `600` where the file manager supports permissions. The private directory must be a sibling of `server`, so it resolves to `/home/CPANEL_ACCOUNT/daftarkar-api/private-config/bootstrap.php` in the documented layout. Do not put it under `public_html`, `server/public`, or any other web-accessible directory. The API continues to operate with configuration absent, but database health remains unavailable and account/Sync routes must not be activated. Verify the file through the normal health endpoint only after configuration; never create a public diagnostic file.\n\nDo not assume that Apache `SetEnv`, a CLI shell variable, or a `.env` file is automatically visible to PHP-FPM. The private bootstrap is loaded by the application itself for actual web requests; external process environment values take precedence. Keep the bootstrap out of GitHub, backups accessible from the web, and deployment ZIP uploads.

The repository preflight can verify values and optionally perform `SELECT 1`, but a CLI pass does not prove that PHP-FPM receives the same settings. If the host has no SSH, use the control panel's supported configuration path and do not create a public preflight endpoint.

## 5. Browser-to-API security boundary

The planned topology is cross-origin but same-site:

- Web app: `https://app.psqh.ir`
- API: `https://api.psqh.ir`

The API implementation merged into `main` adds:

- Credentialed CORS restricted to the exact configured `APP_WEB_ORIGIN`; no wildcard origin.
- A strict allowlist for GET/POST/OPTIONS and the required Authorization, Content-Type, CSRF and snapshot headers.
- Same-site Fetch Metadata support for the sibling subdomain while rejecting cross-site requests.
- A host-only HttpOnly refresh cookie on the API host.
- `GET /api/v1/auth/csrf` to bootstrap a matching CSRF token into Web memory. The parent Web origin cannot read the API host's `__Host-` cookie directly.
- Web requests use `credentials: include`; refresh/logout require the CSRF header and exact Origin.

Do not remove these checks to work around browser errors. Verify actual browser preflight, cookie delivery, refresh after reload and logout against both real HTTPS domains before enabling Sync. A same-origin-only build URL or `credentials: same-origin` is not compatible with this two-subdomain topology.

## 6. Email

The current default transport uses PHP `mail()` and the hosting provider's local MTA (normally Exim on cPanel). A successful return means the local MTA accepted the message; it does not prove delivery to an inbox.

Before real accounts are allowed:

1. Select the sender address.
2. Configure and verify SPF, DKIM and DMARC for the sender domain.
3. Confirm outbound mail is permitted by the hosting plan.
4. Verify registration, email verification, resend and password recovery delivery, bounce handling and rate limits.
5. Keep test messages and recipient data synthetic until the mail path is accepted.

## 7. Migration review and controlled installation

The current ordered schema set is:

1. `001_identity_workspace.sql`
2. `002_sync_ledger.sql`
3. `003_sync_api.sql`
4. `004_auth_refresh_rotation.sql`
5. `005_account_verification_recovery.sql`
6. `006_auth_network_limits_audit.sql`
7. `007_account_deletion_lifecycle.sql`
8. `008_sync_retained_cursor_floor.sql`
9. `009_sync_snapshot_sessions.sql`

Important migration behavior:

- Migration 005 updates existing active accounts without `email_verified_at` to `pending_email`. A genuinely empty new database has no existing accounts to update, but verify the database is empty before applying.
- Migration 008 uses `ALTER TABLE` to add `min_retained_sequence`; it is not a repeatable migration.
- Migration 009 creates snapshot-session and snapshot-item tables.
- The repository does not run migrations automatically.
- The migration set must be checked against the exact deployed revision and the host's MariaDB/MySQL version.

Controlled procedure, only after explicit authorization:

1. Export a backup of the newly created database and confirm it can be read.
2. Verify there are no existing tables or user records that would be affected.
3. Review the nine SQL files in order against the deployed source revision.
4. Apply each file once, in order, through phpMyAdmin or an approved database tool.
5. Record the exact migration filenames and completion time.
6. Verify expected tables, indexes and foreign keys.
7. Do not use `IF NOT EXISTS` as proof that an already partially applied migration is safe to rerun.

No migration has been authorized or applied by this runbook.

## 8. Operations and privacy gates

Before real user data is accepted, the owner must approve and document:

- Audit-event retention and restricted audit access.
- IP-HMAC/rate-limit metadata retention.
- Database backup frequency, encryption/access control, retention/expiry and restore procedure.
- How completed account deletions are replayed after restoring an older backup.
- Account deletion grace period and eventual purge/anonymization process. The API currently has no purge runner or automatic destructive cron.
- Shared workspace ownership transfer and shared-record preservation.
- Published privacy-policy wording for account, email, device, security-audit and Sync data.
- Operational monitoring, incident response, access control and host support contacts.

Do not invent retention periods or add a destructive cron job without explicit approval.

## 9. Trusted client IP and proxy

The application intentionally trusts only the web server's `REMOTE_ADDR`; it ignores arbitrary `X-Forwarded-For` and `CF-Connecting-IP` headers. If Cloudflare or another reverse proxy is in front of cPanel, configure a host-supported trusted real-IP module (for example Apache `mod_remoteip`) with only the provider's published proxy ranges. Never trust arbitrary client-supplied forwarding headers.

## 10. Acceptance before activation

Run a bounded acceptance pass once the owner authorizes it:

- `GET /api/v1/health` over HTTPS returns generic status only.
- Requests to `/server/src`, `/server/migrations`, `/server/bin`, Git metadata and private configuration are not web-accessible.
- Exact-origin CORS preflight succeeds for `https://app.psqh.ir`; a different origin is rejected.
- CSRF bootstrap works; refresh cookie is HttpOnly, Secure, host-only and SameSite=Strict.
- Registration, email verification, login, refresh rotation/replay, logout, device revocation and password recovery work with synthetic accounts.
- Two-device Sync acceptance, cursor progression, snapshots, conflict behavior and offline/reconnect acceptance pass before any real Sync opt-in.
- Logs and errors contain no passwords, tokens, verification codes, SQL details or raw exception messages.
- Backups and restore behavior are demonstrated; no destructive deletion/purge is run.

Record only sanitized result, revision, platform and timestamp. Never record tokens, passwords, verification codes or raw personal data.

## 11. Rollback

- Keep the previous application revision and database backup.
- If code deployment fails before schema changes, restore the previous application files.
- If migrations have started, stop writes and preserve the database; do not blindly rerun, drop tables or apply ad hoc rollback SQL.
- Restore only into a separately verified database after reviewing the data-loss window and deletion tombstone implications.
- Public GitHub releases are independent of this API deployment and must remain untouched.


## Web client runtime API configuration — 2026-12-24

The DaftarKar Web client now has a user-triggered, credential-free health-check milestone on branch `feat/opt-in-runtime-api-connection`. This is a client-side change; it does not deploy or alter this API.

- After the client branch is merged and its Web package is deployed to the app host, the public file `runtime-config.js` in the application document root may be edited through cPanel File Manager.
- Set only `apiBaseUrl` to the approved HTTPS API origin (for this installation: `https://api.psqh.ir`). This file is public configuration, not a secret store.
- Keep `enableAccountSync: false`. A successful health check only reports API availability; it does not enable account registration, login, or Sync.
- The client checks `GET /api/v1/health` only when the user opens Settings → Account and Sync or explicitly retries. It sends no cookies, credentials, Authorization header or personal data.
- The runtime file is excluded from Workbox precache and receives no-store cache headers so the API origin can be changed without rebuilding the app.
- CORS must allow the exact Web Origin `https://app.psqh.ir`; until that is verified, the UI may correctly report that the service cannot be reached from the app origin.
- This branch is not merged or deployed yet. Do not edit the live file until the new client package is deployed. Keep account/Sync disabled until the separate acceptance checklist is complete.


## Client runtime configuration format correction — 2026-12-24

Use runtime-config.json in the Web app document root (not runtime-config.js). The client fetches it only after the user opens Settings → Account and Sync or explicitly retries; it is not loaded by index.html and is excluded from Workbox precache. Serve it with Cache-Control: no-cache, no-store, must-revalidate. Its public contents may contain only a non-secret API origin and the boolean feature gate. Keep enableAccountSync: false until the complete security and operational acceptance gates are approved. Do not edit the live app host before PR #204 is merged and the new Web package is deployed.
