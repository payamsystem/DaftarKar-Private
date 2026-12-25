# Account Module — Staging and End-to-End Acceptance Runbook

Status: prepared; execution is blocked until an isolated staging environment and a verified test mailbox are provisioned.

## Scope and safety

This runbook covers the account lifecycle only: registration, email verification, login, refresh rotation, logout, password recovery/reset/change, device listing/revocation, account export/deletion request, and security-event visibility.

- Use a dedicated staging hostname, database, private bootstrap file, and credentials. Never point this runbook at the production database.
- Use real email addresses and inboxes controlled by the owner and participating users. The owner creates each real account directly in the DaftarKar staging app; do not fabricate identities or use reserved example.test addresses for manual acceptance.
- Do not paste passwords, API tokens, CSRF values, SMTP credentials, or database credentials into chat, GitHub, Jira, or Confluence.
- Do not manually mark a user verified or modify account rows with SQL to make a test pass.
- Do not enable public Sync. Keep `VITE_ENABLE_SYNC_ACCOUNT_UI=false` and runtime `enableAccountSync=false`.
- Do not run migrations 001–009 again. Migration 008 is not idempotent.
- No account purge, deletion cron, or retention automation is part of this acceptance.

## Stage 1 — Provision isolated staging and mail delivery

An operator with cPanel access must provision:

1. A separate staging hostname (for example, a dedicated non-production API subdomain).
2. A new empty MariaDB database and least-privilege database user.
3. A private bootstrap file outside the document root, with staging-only DB settings and an exact staging Web Origin.
4. HTTPS for both staging API and staging web origin.
5. A verified sender identity configured through server environment variables:
   - `MAIL_FROM`: an address on a domain controlled by the project.
   - `MAIL_FROM_NAME`: optional display name.
6. SPF and DKIM aligned with the sender domain; publish a DMARC policy appropriate to the domain.
7. Confirm PHP mail transport acceptance and then verify delivery to the controlled test mailbox. A successful PHP `mail()` return value alone is not proof of inbox delivery.

Keep all secret values in the hosting control panel/private config only. Record only pass/fail, timestamps, hostname names, and non-secret diagnostic identifiers in project documentation.

## Stage 2 — Create real accounts in the application

After Stage 1 passes:

1. Open the same DaftarKar application build configured for the isolated staging API.
2. The owner and participating users create their own accounts in the app, using real email addresses whose inboxes they can access.
3. Each participant completes email verification themselves in the app; do not share verification codes with the assistant or record them in project artifacts.
4. Confirm each verified account can log in independently and receives its own default workspace and device enrollment.
5. Use passwords chosen and entered privately by each participant; never share or record them.

Expected result: multiple independently owned, real accounts and inboxes in the same DaftarKar application, backed by the isolated staging database. No fabricated user identity or production record is required.

## Stage 3 — Run lifecycle tests

Run with the real accounts created by the participants and record each result as PASS/FAIL/NOT RUN:

| Scenario | Expected result |
|---|---|
| Registration | Pending-verification account and default workspace created |
| Duplicate registration | Generic response; no duplicate account |
| Verification | Valid one-time code activates account |
| Expired/replayed verification code | Rejected |
| Login before verification | Rejected without session |
| Login after verification | Session created |
| Refresh | Token rotates; prior refresh token becomes unusable |
| Refresh replay | Session revoked; replay rejected |
| Forgot password | Generic response; recovery email delivered |
| Password reset | Valid one-time code changes password; sessions revoked |
| Change password | Current password required; all sessions revoked |
| Logout | Current session and access tokens revoked |
| Device list/revoke | Only own devices visible; revoked device cannot refresh |
| Security events | Only authenticated user's events returned |
| Account export | Export is scoped to authenticated user |
| Deletion request | Requires password and confirmation workflow; no immediate purge |

For browser sessions, verify cookies are Secure, HttpOnly where applicable, SameSite as configured, and CSRF checks reject missing/mismatched tokens. Verify CORS accepts only the configured staging Web Origin.

## Stage 4 — Repeatability and negative checks

- Repeat the lifecycle with a second real account on an independent browser profile/device, not a copied browser database.
- Verify user A cannot read user B's devices, workspaces, export, or security events.
- Verify invalid credentials, expired tokens, replayed tokens, rate limits, and revoked devices fail closed.
- Verify offline/local app use remains available without signing in.
- Do not test Sync push/pull or enable Sync as part of account acceptance.

## Stage 5 — Evidence and closeout

Record:
- Staging hostname and deployment commit (non-secret).
- Database migration versions applied to the staging database.
- Sender domain and SPF/DKIM/DMARC pass/fail (no DNS secrets).
- Mailbox delivery timestamps and message subject only; never include verification codes.
- Test matrix results, browser/platform versions, and sanitized request IDs.
- GitHub Actions run URLs and commit SHA.
- Remaining failures and owner-approved remediation.

Update GitHub ROADMAP, PROJECT_STATUS, CHANGELOG, Jira KAN-24/KAN-42, and the linked Confluence account checkpoint. Do not mark KAN-24 or KAN-42 Done until operational evidence is complete.

## Current known blockers

- No isolated staging hostname/database/private bootstrap has been confirmed available to this execution.
- Production sender configuration and SPF/DKIM/DMARC have not been independently inspected.
- Previous production test registration did not produce a verifiable delivery record in cPanel Track Delivery; no further production signup/login attempts are authorized by this runbook.
- Profile editing and email change with re-verification are implemented in PR #208 and remain subject to CI and staging acceptance before being declared operationally accepted.
