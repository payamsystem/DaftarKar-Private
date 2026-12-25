# Production rollout and acceptance — account module (2026-12-25)

## Purpose and scope

This runbook covers the first deployment of the completed optional account-management module to the existing DaftarKar production environment:

- Web: `https://app.psqh.ir/`
- API: `https://api.psqh.ir/`
- Repository: `payamsystem/DaftarKar-Private`
- Account module merge: PR #208, `c46291464c7783e0e5a8c1b13ff230ea178420d9`

The owner explicitly chose the existing production environment instead of provisioning a separate staging environment. This is a deployment preference, not evidence that deployment access, backup, database readiness, or mail delivery has been verified.

## Current release evidence

For merge commit `c46291464c7783e0e5a8c1b13ff230ea178420d9`, the following push workflows completed successfully:

- Shared Validation — run `51736865665`
- Sync API Integration — run `51736865704`
- API cPanel Package — run `51736865699`
- Web cPanel Package — run `51736865985`

The Web package's final job completed successfully, including artifact upload. These results prove build/test/package workflow completion only; they do not prove that either package was deployed or that production account flows work.

## Hard safety gates

1. Keep account features optional. Local/offline use must continue without an account.
2. Keep `enableAccountSync=false` and `VITE_ENABLE_SYNC_ACCOUNT_UI=false`. This rollout does not authorize public Sync.
3. Do not execute migrations 001–009 again. Migration 008 is not idempotent.
4. Migration 010 is additive but **not idempotent**. Never execute it blindly or twice.
5. No purge, cron cleanup, retention pruning, mass account changes, or store submissions.
6. Never put passwords, API keys, database credentials, verification codes, cookies, CSRF values, or private config into chat, Git, Jira, Confluence, logs, or screenshots.
7. Do not use fabricated user identities or mailboxes for manual acceptance. The owner creates and controls real accounts in the actual app and enters credentials/codes privately.
8. Stop immediately on unexpected schema, backup, deployment, health, or mail behavior. Do not improvise destructive repair SQL.

## Phase A — pre-deployment inventory (read-only)

Before changing anything:

- Confirm the production API and web document roots and the active deployed versions.
- Confirm PHP runtime and required extensions match the server package requirements.
- Inspect the live `users` table metadata read-only. Determine whether `display_name`, `pending_email`, and the unique index `uq_users_pending_email` already exist.
- Check for duplicate non-null values in `pending_email` before adding the unique index.
- Confirm the production database is the expected database and that migrations 001–009 are already recorded as applied.
- Inspect current runtime configuration without copying secrets out of the host. Preserve the existing account/Sync feature flags.
- Confirm the configured mail sender is a verified address and that SPF, DKIM, and DMARC are configured. Do not infer delivery from PHP `mail()` returning success.

**Gate A:** If the schema differs from expectations, any duplicate pending address exists, or migration history is unclear, stop and investigate before deployment.

## Phase B — verified backup

- Create a full production database backup using the hosting provider's supported backup/export facility.
- Confirm the export completed, has non-zero plausible size, and is stored outside the public web root with restricted access.
- Record backup timestamp, database identifier (not credentials), file checksum, and retention location in the private operational record.
- Confirm a restore path is available. A backup that has not been validated as readable is not sufficient.

**Gate B:** No schema or application deployment until a usable pre-change backup is confirmed.

## Phase C — migration 010 review and application

Migration file: `server/migrations/010_account_profile_email_change.sql`

It adds nullable `users.display_name` and `users.pending_email` columns and a unique index on `pending_email`. MySQL DDL may auto-commit; do not assume a transaction can roll this migration back.

- Re-check the live schema immediately before applying.
- If all three schema objects already exist and match the intended definitions, do not re-run the migration; record the existing state and investigate migration history.
- If none exist and Gate A/B passed, apply the exact reviewed migration once using the approved database administration interface.
- If only some objects exist, stop. Do not run the whole file and do not write ad-hoc repair SQL without a reviewed recovery plan.
- Verify column definitions, nullability, and unique index after application.
- Record the migration outcome and timestamp without exposing credentials or personal data.

**Gate C:** API deployment is blocked until migration state is unambiguous and verified.

## Phase D — API then Web deployment

- Download the API and Web cPanel artifacts produced by the successful workflows for the exact merge commit above. Verify artifact identity and checksum where available.
- Preserve the existing private configuration outside the public document root. Do not overwrite it with sample configuration.
- Deploy API files to the existing API document root, preserving private config and host-managed files.
- Run the documented non-mutating API preflight/health checks. Confirm the API responds over HTTPS and the database is healthy.
- Deploy the Web package to the existing app document root. Preserve the intended runtime configuration and verify account Sync remains disabled.
- Confirm the public runtime config contains no secrets. Do not introduce production API networking into the client build beyond the already approved runtime health-check configuration.
- Verify app shell, static assets, SPA deep-link refresh, and offline/local data behavior.

**Gate D:** If API health, Web loading, or offline behavior regresses, stop account acceptance and restore the previous application package. Do not reverse database DDL casually; use a reviewed forward-fix or restore plan.

## SMTP transport implementation and configuration

The API now supports authenticated SMTP with mandatory TLS certificate verification. See [ACCOUNT_SMTP_CONFIGURATION.md](ACCOUNT_SMTP_CONFIGURATION.md) for private configuration keys, provider setup, and real-inbox acceptance. SMTP settings belong only in the existing private configuration file; do not commit them or put them in public runtime JSON. Legacy PHP `mail()` remains a compatibility fallback when no SMTP host is configured, but it does not prove inbox delivery.

## Phase E — owner-operated real-account acceptance

The owner creates multiple accounts with real inboxes directly in the production application and privately enters all credentials and verification codes. No credentials or codes are shared in chat.

Test in this order:

1. Registration returns a neutral pending-verification response.
2. Verification message arrives in the intended real inbox; sender and delivery headers are checked independently.
3. Email verification succeeds once; replay is rejected.
4. Login succeeds with the owner-entered credentials.
5. Logout invalidates the current session.
6. Password recovery sends a usable one-time link/code; reset succeeds once and old credentials fail.
7. Change password revokes existing sessions as designed.
8. Profile display-name update persists.
9. Email-change request requires current-password reauthentication; old email remains primary until the new address is verified.
10. Successful email change promotes the new address and revokes existing sessions; re-login is required.
11. Device/session listing and revocation work only within the authenticated account.
12. Account export downloads valid JSON for the authenticated account.
13. Account deletion request requires password confirmation and follows the email confirmation/grace-period policy; no immediate physical deletion is expected.
14. A second owner-created account remains isolated from the first account's profile, devices, security history, export, and records.
15. Local/offline app usage remains available without logging in.

Record only pass/fail, timestamps, app version, and non-sensitive diagnostic identifiers. Never record passwords, verification codes, cookies, tokens, full email contents, or personal exported data.

## Rollback and incident handling

- Web-only regression: restore the previously deployed Web package.
- API regression: restore the previously deployed API package and private configuration snapshot; confirm backward compatibility with the already-applied additive schema.
- Migration issue: do not drop columns or indexes in an emergency. Preserve the backup and logs, stop writes if data integrity is at risk, and prepare a reviewed forward-fix or database restore decision.
- Mail failure: do not repeatedly submit registrations or password resets. Check hosting mail logs, sender authentication, provider rejection/bounce data, and rate limits.
- Security issue: disable the affected optional account entry point through an approved feature flag, preserve local/offline functionality, and investigate without enabling Sync.

## Acceptance status at authoring time

- [x] Authenticated SMTP transport implemented (STARTTLS/implicit TLS, verified certificates); configuration guide included in source and unified package.
- [ ] Production private SMTP provider settings configured and real inbox delivery accepted.

- [x] Account module merged (PR #206, #207, #208).
- [x] API package workflow successful for merge commit.
- [x] Web package workflow successful for merge commit; artifact upload completed.
- [ ] Production backup verified.
- [ ] Production schema inventory completed.
- [ ] Migration 010 applied and verified (or confirmed already present).
- [ ] API deployed.
- [ ] Web deployed.
- [ ] Real inbox delivery and sender authentication verified.
- [ ] Owner-operated multi-account lifecycle accepted.
- [ ] Security/privacy and offline regression acceptance completed.

No production deployment, database mutation, or live account test is claimed by this document. The current connected GitHub/Atlassian tools do not provide cPanel or database-console access; those host-side steps require an authorized hosting control session. Do not request secrets in chat.
