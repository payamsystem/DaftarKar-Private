# DaftarKar Sync API — isolated staging deployment runbook

**Status:** deployment package and preflight only. No staging host, DNS, database, secrets, or deployment has been provisioned by this change.

## Scope and hard boundaries

- Staging must use a dedicated hostname and a dedicated database/user. Never point staging at the production database or reuse production credentials.
- HTTPS is mandatory. Do not expose the API over plain HTTP on a public interface.
- Keep the public document root at `server/public`. The `server/src`, `server/migrations`, `server/bin`, and this runbook must remain outside the web document root.
- No credentials, database dumps, email verification codes, refresh tokens, or real user data belong in Git, CI artifacts, issue comments, or deployment logs.
- Do not enable Sync in public clients. Keep `VITE_ENABLE_SYNC_ACCOUNT_UI=false`; no production API origin, Android INTERNET permission, release, store submission, or production deployment is part of this runbook.
- Use synthetic test accounts and synthetic records only. Disable outbound mail or route it to an explicitly controlled staging mailbox before testing registration/recovery.

## Required staging resources

1. A separate subdomain (for example, an owner-selected staging hostname; do not assume or create one).
2. A separate cPanel application/document root whose web root is exactly the repository's `server/public` contents.
3. A new MariaDB/MySQL database and least-privilege database user limited to that database.
4. PHP 8.2+ with `pdo_mysql`, HTTPS certificate, and a supported mail transport or controlled mail sink.
5. Environment variables available to the PHP-FPM/Apache runtime, not only to an interactive shell:
   - `DB_HOST`, `DB_PORT` (optional), `DB_NAME`, `DB_USER`, `DB_PASSWORD`; alternatively a MySQL `DB_DSN` plus user/password.
   - `AUTH_RATE_LIMIT_SECRET`: independently generated random value of at least 32 bytes.
   - `APP_WEB_ORIGIN`: exact HTTPS origin of the staging Web client, with no path.
   - `MAIL_FROM` and optional ASCII `MAIL_FROM_NAME`.
   - `ACCOUNT_DELETION_GRACE_DAYS`: explicit integer from 1 to 3650.
6. A tested backup/snapshot of the empty staging database before migrations.

## Pre-deployment checks

Run from a trusted shell with the staging environment variables loaded. Do not paste secret values into commands, tickets, or logs.

```bash
php -v
php -m
php server/bin/staging-preflight.php
php server/bin/staging-preflight.php --check-db
```

The first preflight checks configuration shape without printing values. The second additionally opens the configured database and executes `SELECT 1`. It does not create tables or mutate data. Run it in the same environment/context that supplies variables to PHP; a successful CLI check does not prove PHP-FPM receives the same variables.

Run the repository checks before deployment:

```bash
php server/tests/run.php
bash server/tests/sync-schema.sh
bash server/tests/sync-api-contract.sh
bash server/tests/auth-api-contract.sh
bash server/tests/staging-preflight.sh
```

## Deployment sequence (manual, staging only)

1. Create the staging hostname, HTTPS certificate, database and dedicated DB user in the hosting control panel.
2. Configure environment variables in the PHP runtime's supported secret/environment facility. Do not store a plaintext `.env` file under the document root.
3. Upload only the contents intended for the application; set the document root to `server/public`. Confirm `server/src`, `server/migrations`, `server/bin` and repository metadata cannot be fetched over HTTP.
4. Run the preflight from a trusted server shell (if available) with `--check-db`. If cPanel does not provide shell access, verify the same checks through the host's supported secure deployment mechanism; do not add a public diagnostic endpoint.
5. Review each numbered SQL migration in order against the staging schema and take a database backup. Apply migrations manually to the staging database only. This repository does not currently provide an automatic migration runner; do not invent one or run migrations against production.
6. Check `GET /api/v1/health` over HTTPS. It should return only generic service/database status. Confirm unknown routes return 404 and sensitive files are not web-accessible.
7. Verify mail delivery to the controlled staging mailbox. A successful PHP `mail()` return only means the local mail transport accepted the message.
8. Execute the multi-device acceptance matrix below. Capture sanitized status codes and timestamps only; never capture tokens or verification codes.

## Multi-device acceptance matrix

- Register synthetic account; verify email; login from two independently enrolled test devices.
- Confirm access token expiry and refresh rotation; confirm replay of an already-used refresh token revokes the session.
- Revoke one device and prove its refresh/session cannot be reused while the other device remains valid.
- Exercise Sync push idempotency, conflicting operation ID rejection, pull cursor progression and snapshot create/resume/complete paths using synthetic note/task/contact data only.
- Disconnect/reconnect one client and verify it applies a complete pull batch before persisting the cursor.
- Confirm no financial entity is accepted by the pilot allowlist.
- Verify logout, password reset and account deletion confirmation/revocation paths with staging-only accounts.
- Verify logs and HTTP errors contain no passwords, access/refresh tokens, verification/reset codes, SQL details or raw exception messages.

Record each case as Pass/Fail/Blocked with build SHA, API revision, platform/OS, sanitized timestamp and evidence location. Do not mark KAN-16 complete until required operational acceptance has been executed and reviewed.

## Rollback and teardown

- Before schema changes, take a database backup and record the migration files applied.
- If application deployment fails before migrations, restore the previous application files.
- If a migration has been applied, do not blindly roll back or drop tables. Stop writes, preserve logs, restore the staging DB snapshot into a separate database, and review a forward-fix/restore plan.
- Teardown only the isolated staging resources after retaining approved sanitized evidence. Never run teardown commands against production.

## Current blockers

- No staging hostname, database, runtime secrets, or controlled mail destination has been supplied/provisioned.
- A CI MariaDB service is disposable and is not a hosted staging environment.
- Real two-device session/Sync acceptance and native OS credential-store acceptance remain Not Run until staging and devices are available.
