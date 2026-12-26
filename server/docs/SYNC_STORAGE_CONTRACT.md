# DaftarKar Sync storage and API contract

Status: authenticated PHP Sync push/pull, account sessions, verified-email activation, password recovery, IP-level throttling and security audit writes are implemented in code and covered by CI. Native refresh-token storage backends are implemented for all five target OS families; signed-device/runtime acceptance remains pending. Not production-activated: cPanel migrations, real mail delivery, trusted-proxy configuration, account deletion/export, audit retention/monitoring, client Outbox integration, conflict UI, staging deployment and recovery drills remain gates.

## API

- `POST /api/v1/sync/push`: accepts one version-1 command for `note`, `task`, or `contact`.
- `GET /api/v1/sync/pull?workspace_id=UUID&cursor=N&limit=50`: returns ordered batches after the cursor, with a maximum page size of 100.
- `POST /api/v1/auth/register`: creates a pending account and owner Workspace; no session is issued until email verification.
- `POST /api/v1/auth/verify-email` and `POST /api/v1/auth/resend-verification`: verify ownership with single-use codes and generic resend responses.
- `POST /api/v1/auth/password/forgot` and `POST /api/v1/auth/password/reset`: generic recovery request and one-time reset; reset revokes all sessions/access tokens.
- Login, refresh, logout, device inventory/revocation remain as specified below.
- `POST /api/v1/auth/login`: verifies credentials, enrolls/updates the supplied device and creates a session.
- `POST /api/v1/auth/refresh`: rotates refresh and access tokens; reuse of a consumed refresh token revokes the session.
- `POST /api/v1/auth/logout`: revokes the current session and all its access tokens.
- `GET /api/v1/auth/devices`: lists the authenticated user's enrolled devices.
- `POST /api/v1/auth/devices/revoke`: revokes a device and all sessions/access tokens attached to it.
- Registration/login require `email`, `password`, `device_key` (client-generated UUID) and `platform` (`web`, `android`, `ios`, `windows`, `linux`, `macos`); optional `app_version` and `device_label` are bounded. Passwords currently require 12–72 bytes. Access tokens expire after 15 minutes; refresh sessions after 30 days. New accounts remain `pending_email` until a 24-hour single-use verification code is redeemed.
- Both routes require a valid opaque bearer token mapped to an active access-token row, active session, active user and non-revoked device. Every workspace operation independently verifies active membership.
- Financial entity types are deliberately excluded; financial mutations need domain-specific balance/overpayment invariants and cannot use generic last-write-wins.

## Native credential storage

The API response contract remains refresh-token JSON for native clients and an HttpOnly refresh cookie for Web clients. Native client code now stores the refresh token only through fixed OS-backed Tauri commands. Backends exist for Windows Credential Manager, macOS Keychain, Linux Secret Service, Android Keystore/encrypted SharedPreferences and iOS Protected Keychain. Access tokens remain memory-only. This is compile/CI evidence only; real OS-store and signed-device acceptance is still required.

## Account deletion and retention

Account deletion and data export are not implemented. The current schema uses restrictive foreign keys for users, devices, sessions, workspaces and Sync history. Active workspace ledger history must not be pruned until a stale-cursor bootstrap/full-resync protocol exists. Audit-event, IP-HMAC and backup retention periods are not yet approved or automated. See [Account Deletion, Data Export and Retention Design](ACCOUNT_DELETION_RETENTION_DESIGN.md) before implementing destructive migrations or purge jobs.

## Migration order

1. Back up the target database.
2. Apply `001_identity_workspace.sql`.
3. Apply `002_sync_ledger.sql`.
4. Apply `003_sync_api.sql`.
5. Apply `004_auth_refresh_rotation.sql`.
6. Apply `005_account_verification_recovery.sql` after planning legacy-user re-verification; it moves active users without `email_verified_at` to `pending_email`.
7. Apply `006_auth_network_limits_audit.sql`.
8. Verify table definitions and indexes before deploying application code.

Schema changes are additive and do not import, rewrite, or delete local IndexedDB data. Migration 005 intentionally updates active legacy accounts without `email_verified_at` to `pending_email`; this is a user-visible backfill and requires a re-verification communication plan. No migration has been run on the production cPanel host.

## Tables

- `workspace_sync_state`: serialized sequence allocator per workspace.
- `sync_operations`: idempotency receipt per client operation, including canonical request hash and stable result.
- `sync_changes`: immutable ordered change batches addressed by (workspace_id, sequence).
- `sync_conflicts`: retained local/server snapshots for explicit conflict resolution.
- `sync_records`: pilot server-side records with optimistic revision numbers.
- `auth_access_tokens`: SHA-256 token hashes linked to a specific user, device and session; raw bearer values are never stored.
- `auth_refresh_tokens`: one-way token history supporting single-use rotation and replay detection.
- `auth_rate_limits`: per-account and per-IP HMAC attempt counters; raw email and raw IP are not copied into this table. Requires `AUTH_RATE_LIMIT_SECRET` (at least 32 bytes) from server environment.
- `account_action_tokens`: SHA-256 hashes for one-time email-verification and password-reset codes.
- `auth_audit_events`: append-only application security events with HMAC IP values; no raw IP, email, password or bearer token is stored.
- `account_action_tokens`: one-time email-verification and password-reset token hashes with expiry/consumption timestamps.
- `auth_audit_events`: append-only security event records with user reference, event/outcome, HMAC IP and JSON details; no raw IP, email, password or bearer token.

Payload columns use LONGTEXT for MySQL/MariaDB compatibility. The API decodes JSON, rejects invalid schema/type combinations, and enforces a 256 KiB request/payload limit.

## Push transaction

For each accepted command, one InnoDB transaction:

1. Revalidates access token, session, user and device under row locks.
2. Verifies active membership in the selected workspace.
3. Checks the idempotency receipt keyed by (workspace_id, operation_id). Same request hash returns the stored result; a different hash is rejected with HTTP 409.
4. Locks the workspace's `workspace_sync_state` row with `SELECT ... FOR UPDATE`.
5. Locks the target record and compares `base_revision`.
6. On revision mismatch, stores both local and server snapshots in `sync_conflicts`, completes the operation receipt and commits without overwriting the record.
7. Otherwise writes the new record revision, increments the workspace sequence, inserts exactly one change batch, stores the stable result and commits all changes together.

A failed command rolls back its record mutation, sequence increment, change batch and unfinished idempotency receipt. Sequence allocation is never done outside the transaction and AUTO_INCREMENT is not used as a Pull cursor.

## Pull invariants

- Query only the authenticated workspace and sequences greater than the supplied cursor.
- Return batches in ascending sequence order, with a bounded page size and accurate `has_more`.
- Advance the client cursor only after every returned record has been applied successfully in one local transaction.
- Workspace identifiers supplied by clients are selectors only; membership is checked on every request.
- This pilot does not yet prune change history. A future retention/compaction feature must add an explicit stale-cursor bootstrap/full-resync protocol before deleting history.

## Activation gates

The authentication pilot now issues and rotates opaque tokens and supports device revocation. Passwords use PHP `password_hash(PASSWORD_DEFAULT)`, verification uses `password_verify`, and successful login rehashes when PHP reports that the stored hash needs an update. Raw access/refresh tokens are returned once by the API and only SHA-256 hashes are persisted server-side. The native client stores refresh tokens through the platform OS credential store; Web uses an HttpOnly cookie. Refresh tokens are single-use; replay revokes the session and all associated access tokens. Login is throttled after five failures per normalized-email HMAC in a 15-minute window.

This is still not production-ready. Email verification and recovery are implemented, but actual MTA delivery and sender-domain DNS are not verified. IP throttling uses only the validated web-server `REMOTE_ADDR`; do not trust forwarding headers in PHP. Behind Cloudflare/reverse proxy, configure Apache `mod_remoteip` or the host's trusted real-IP module before applying IP limits. Audit events are written, but retention, backup coverage, restricted read access and operational alerting still need a production policy. Self-service account deletion and data export are not implemented; workspace ownership, shared-ledger continuity and backup expiry need explicit rules. Keep public deployment and client Sync activation disabled until those gates, deployment hardening, backups/recovery and end-to-end client Outbox/apply tests are complete. No migration has been run on cPanel.

MariaDB integration tests cover migrations, authentication, idempotency, revision updates, conflict capture, pull pagination, workspace isolation and token revocation. They run only against an ephemeral CI database.


## Per-device applied-cursor acknowledgement — 2026-12-26

Migration `011_sync_device_acknowledgements.sql` adds `sync_device_acknowledgements`, keyed by Workspace and authenticated device. The device is registered at sequence zero when it first Pushes, Pulls, creates a Snapshot, or acknowledges. `POST /api/v1/sync/acknowledge` accepts a Workspace UUID and a monotonic `acknowledged_sequence`; it derives the device from the authenticated Principal, checks active session and Workspace membership, rejects values beyond the Workspace high-water mark and cursor regressions, and returns the minimum registered-device watermark as a conservative safe floor.

Clients acknowledge Pull pages only after local transaction commit and Snapshot high-water marks only after atomic local restore. A failed acknowledgement is retried from the persisted local cursor on the next Sync pass. Push acknowledgement does not advance the global cursor because that could skip changes from other devices.

The safe floor is informational only. Tombstones, `sync_changes`, and acknowledgement rows are retained; no compaction, purge, TTL, cron, or pruning is implemented. Migration 011 is source-only and has not been applied to Production. Require a verified backup and owner-operated schema review before deployment. Production Sync remains disabled.
