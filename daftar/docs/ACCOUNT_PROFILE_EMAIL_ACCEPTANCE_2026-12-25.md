# Account Profile and Email Ownership Acceptance — 2026-12-25

## Scope
This checkpoint completes the application-side profile and email-change workflow for optional DaftarKar accounts. Local-first use remains independent of account availability. This is not authorization to deploy the API, apply migration 010 to production, or enable public Sync.

## Schema
Migration `010_account_profile_email_change.sql` adds:
- `users.display_name` — optional display label (up to 160 Unicode characters).
- `users.pending_email` — proposed address, retained separately until ownership is verified.
- A unique nullable index on `pending_email` to prevent two accounts reserving the same pending address.

Migration 010 is additive. It has not been applied to production. Before any deployment: take a verified backup, confirm migration history 001–009, apply only migration 010 once in the approved environment, then verify schema and rollback/restore readiness. Do not replay migrations 001–009.

## API contract
- `GET /api/v1/account/profile` — authenticated profile read; returns the current address, display name, pending address and timestamps.
- `POST /api/v1/account/profile/update` — authenticated display-name update; browser cookie requests require CSRF.
- `POST /api/v1/account/email/change` — authenticated request with current-password verification; browser cookie requests require CSRF.
- `POST /api/v1/auth/verify-email` — accepts either initial account verification or an email-change token. Email-change verification atomically swaps the primary address, clears pending address, consumes sibling tokens and revokes all sessions/access tokens.

## Security properties
- The original email remains the account's primary address until the new address proves ownership.
- Proposed email and one-time token hash are created in the same DB transaction; a pending address cannot be silently replaced by a rapid second request.
- Verification token is random, single-use, expires after 24 hours, and only SHA-256 hash is stored.
- Current password is required to request an email change.
- A successful email change revokes all active sessions and access tokens; the user must log in again with the new address.
- Email collisions (existing or pending) are rejected. If an address becomes unavailable between request and confirmation, verification fails without changing the primary address.
- Profile and email-change security events are audited without recording the email address, password, or token.
- Account export now includes display name and pending email.

## Tests added
- API contract checks for profile and email-change routes and migration presence.
- Client tests for profile retrieval/update, CSRF-protected mutations, email-change request and confirmation/session clearing.
- MariaDB integration checks for profile update/export, new-address mailer invocation, token-hash-only persistence, primary-email preservation before verification, atomic promotion after verification, old-session revocation and token replay rejection.

## Acceptance still required
1. Run CI for the exact PR head and review all required jobs.
2. Provision isolated staging with its own hostname, database, private config and test-only credentials; never reuse production DB or production user credentials.
3. Configure a staging sender address and validate MTA acceptance, actual inbox delivery, bounce handling, SPF, DKIM and DMARC.
4. Execute the full registration → verification → login → profile update → email-change request → new-address verification → forced re-login → password recovery → logout/device revocation → export/deletion-request flow in staging.
5. Record redacted evidence in Jira KAN-24/KAN-42 and Confluence page 66462.

## Explicit non-actions
- No production migration, database mutation, API deployment or email test.
- No production credential testing.
- No account deletion purge, retention job or cron.
- No Sync activation: `enableAccountSync=false`, `VITE_ENABLE_SYNC_ACCOUNT_UI=false`.
- No store submission or release change.
