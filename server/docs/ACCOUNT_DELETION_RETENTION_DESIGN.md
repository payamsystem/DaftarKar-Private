# Account Deletion, Data Export and Retention — Design Audit
# طراحی حذف حساب، خروجی داده و نگهداری اطلاعات

Date: 2026-12-19
Status: Account export and verified deletion request/confirmation/cancellation APIs implemented on the current feature branch; final purge, retention job and production deployment remain unimplemented.

## 1. Purpose

Define a safe, testable account lifecycle for:
- user-requested data export;
- verified account-deletion requests and cancellation;
- immediate session/device credential revocation;
- delayed purge or anonymization of account-linked data;
- workspace ownership and shared-data preservation;
- retention of security audit events, IP-HMAC metadata and backups;
- Sync ledger/cursor continuity.

This is a design gate, not permission to delete production data. No retention period or grace period is assumed here.

## 2. Current implementation audit

The PHP API supports registration, email verification, login, refresh rotation, logout, device listing/revocation, password recovery, Sync push/pull and (in the current feature branch) authenticated account data export. It now exposes verified deletion request/confirmation/cancellation APIs, but does **not** perform final account or workspace purge.

The following current schema constraints materially affect deletion:

| Table | Current relationship / behavior | Deletion implication |
|---|---|---|
| `users` | Email is UNIQUE and NOT NULL; status exists but no deletion timestamp/state is defined | A deletion lifecycle needs explicit state and email-reuse policy |
| `workspaces` | `owner_user_id → users.id ON DELETE RESTRICT` | An owner cannot be deleted while the workspace exists; ownership transfer or workspace purge is required |
| `workspace_members` | Workspace and user FKs are `ON DELETE RESTRICT` | Membership rows must be removed before either parent; shared workspaces must survive member deletion |
| `devices` | `user_id → users.id ON DELETE RESTRICT` | Devices must be deleted or anonymized before user deletion |
| `auth_sessions` | User/device FKs are `ON DELETE RESTRICT`; replacement session uses `ON DELETE SET NULL` | Sessions and dependent tokens must be handled explicitly |
| `auth_access_tokens` | Session, user and device FKs are `ON DELETE RESTRICT` | Delete before sessions, devices and users |
| `auth_refresh_tokens` | Session FK is `ON DELETE RESTRICT`; replacement token uses `ON DELETE SET NULL` | Delete token history before sessions |
| `account_action_tokens` | User FK is `ON DELETE RESTRICT` | Verification/recovery/deletion tokens must be removed before user deletion |
| `workspace_sync_state` | Workspace FK is `ON DELETE RESTRICT` | Remove only when the workspace itself is eligible for deletion |
| `sync_operations` | Workspace and device FKs are `ON DELETE RESTRICT` | Shared workspace history may require anonymized device provenance |
| `sync_changes` | Workspace and operation FKs are `ON DELETE RESTRICT` | Append-only history cannot be pruned while active workspace cursors depend on it |
| `sync_conflicts` | Operation FK is `ON DELETE RESTRICT`; local/server snapshots are stored | Conflict snapshots can contain workspace content and require an explicit retention rule |
| `sync_records` | Workspace FK is `ON DELETE RESTRICT`; payload is stored | Shared workspace records must not be erased when one member leaves |
| `auth_audit_events` | Nullable user FK uses `ON DELETE SET NULL`; application write path is append-only | Audit records can be pseudonymized on user deletion, but a retention period/job is still missing |
| `auth_rate_limits` | HMAC subject hashes, no user FK | Account/IP rate-limit rows need bounded expiry/cleanup; no raw email/IP is stored here |

Other important facts:
- `auth_audit_events.details_json` is caller-supplied scalar JSON. The audit contract must keep raw email addresses, raw IP addresses, passwords, bearer tokens and refresh tokens out of details.
- IP values are stored as keyed HMACs using `AUTH_RATE_LIMIT_SECRET`; per-account login throttles also use HMACs of normalized email.
- `sync_changes` is intentionally not pruned today. The storage contract requires a stale-cursor bootstrap/full-resync protocol before any active-workspace history compaction.
- Workspace tables use restrictive foreign keys rather than cascading deletes. This is a useful safety default; do not replace it with broad `ON DELETE CASCADE`.
- Migrations 001–006 have not been applied to the production cPanel database. Do not treat CI's ephemeral MariaDB as production evidence.

## 3. Data classes and proposed handling

### 3.1 Account identity and authentication
Includes email, password hash, account status, verification timestamp, device identifiers, labels, app versions, sessions, access-token hashes, refresh-token hashes and one-time action-token hashes.

Expected handling:
- revoke every active session/access token and invalidate refresh-token rotation immediately when a confirmed deletion request enters the pending state;
- remove one-time verification/recovery/deletion tokens during purge;
- delete or irreversibly anonymize the account email and password hash at final purge;
- define whether a deleted email can register again and whether a tombstone/reservation period is required.

### 3.2 Workspace ownership and shared workspace data
A user may own a workspace or be a member of another workspace. The schema supports multiple members even though the current pilot creates a default owner workspace and does not yet expose a complete membership/ownership-transfer UI.

Proposed invariants:
- Deleting a non-owner member must remove that membership but must not delete the workspace, its records, or its Sync ledger.
- Deleting the sole owner/member may delete the workspace and its dependent Sync data after the grace period, subject to export and backup policy.
- If the account owns a workspace with other active members, deletion must be blocked until ownership is explicitly transferred, or a separately reviewed transfer workflow must complete. Never silently assign ownership.
- Shared workspace records and Sync history belong to the workspace and remain available to remaining members. Actor/device metadata for the departing user may need anonymization without breaking ledger references.

### 3.3 Sync ledger, operations and conflicts
Do not delete active-workspace `sync_changes`, `sync_operations`, `sync_conflicts` or `sync_records` merely because one member deletes an account. Pull cursors are ordered per workspace and offline devices may return with old cursors.

Before active-workspace pruning, the protocol needs:
- a server-defined retention floor per workspace;
- explicit stale-cursor response;
- full-resync/bootstrap contract;
- atomic cursor reset and local snapshot replacement;
- acceptance tests for devices offline beyond the retention window.

For a workspace that is itself being deleted because it has no remaining members, its complete ledger and records can be purged as one workspace-scoped operation after the approved grace period.

### 3.4 Security audit and rate-limit metadata
- `auth_audit_events.user_id` is nullable and uses `ON DELETE SET NULL`; this supports preserving a security event without retaining a direct user foreign key.
- Preserve only allowlisted event type/outcome, minimal non-sensitive details and keyed IP HMAC. Never retain raw credentials, raw email, raw IP or free-form user payload in audit details.
- Define separate retention periods for audit events, IP-HMAC values and rate-limit counters. These periods must be documented in the public privacy policy.
- Expired rate-limit rows should be cleaned by a bounded maintenance job. The account-specific email-HMAC row can be removed during purge if its scope/hash is recomputed using the current secret; IP-HMAC rows should expire under their own policy.

### 3.5 Backups
Deleting live database rows does not immediately remove copies from database backups. Define backup retention, expiry and restore handling. A restored backup must re-apply deletion tombstones/requests that were completed after that backup was taken, otherwise deleted accounts can reappear.

## 4. Proposed lifecycle (not yet approved)

1. **Request:** authenticated user passes recent-password/re-authentication check and requests an export or deletion.
2. **Confirm:** send a single-use, hashed email confirmation token. Do not reveal account existence in unauthenticated responses.
3. **Pending:** after confirmation, mark the account `deletion_pending`, revoke all sessions/access tokens and set a configurable scheduled purge time; device identifiers remain non-authorizing metadata while the account is pending.
4. **Cancel:** provide a single-use cancellation path during the approved grace period; cancellation must restore only the account status, never resurrect revoked sessions or old refresh tokens.
5. **Purge:** a bounded scheduled process rechecks ownership, memberships, legal/operational holds and workspace eligibility before deleting or anonymizing rows in a single transaction per account/workspace batch.
6. **Audit:** record request/confirmation/cancellation/completion events without raw email, IP or tokens. On final user deletion, use the existing audit FK's `ON DELETE SET NULL` behavior.
7. **Backup expiry:** backups containing the deleted data expire under the approved backup policy; restores must replay deletion records/tombstones.

The exact grace period, confirmation requirements, and whether sessions are revoked at request-time or confirmation-time require an explicit product/security decision.

## 5. Foreign-key-aware purge ordering

This is an inventory for implementation planning, not executable SQL. The exact order must be validated against the final migration and transaction tests.

For a **workspace that is approved for deletion**:
1. `sync_conflicts` and `sync_changes` (both depend on operations; changes also depend on workspace);
2. `sync_operations` (depends on workspace and device);
3. `sync_records` and `workspace_sync_state`;
4. `workspace_members`;
5. `workspaces`.

For an **account being purged** after its owned/shared workspace decisions are resolved:
1. `account_action_tokens`;
2. `auth_refresh_tokens` and `auth_access_tokens`;
3. `auth_sessions`;
4. membership rows for workspaces where the user is not the owner;
5. devices that are not referenced by retained shared-workspace Sync operations; retained device rows require a reviewed anonymization migration because `devices.user_id` is currently NOT NULL and `ON DELETE RESTRICT`;
6. transfer or purge owned workspaces before deleting the user;
7. delete the user; audit rows are detached through `ON DELETE SET NULL`;
8. clean account-specific HMAC rate-limit rows according to the approved policy.

For a user with operations in a shared workspace, deleting the referenced device would violate `sync_operations.device_id`. A migration may need to make `devices.user_id` nullable with `ON DELETE SET NULL`, randomize `device_key`, clear label/app-version and preserve only the minimum non-identifying platform/provenance needed by the shared ledger. This must be reviewed before implementation.

## 6. Decisions required before destructive implementation

Do not hardcode these values or semantics without approval:

| Decision | Required choice |
|---|---|
| Deletion grace period | Number of days; whether the period begins at request or email confirmation |
| Audit-event retention | Number of days/months and any event-specific exceptions |
| IP-HMAC retention | Separate duration from general audit retention |
| Backup retention | cPanel/database backup expiry and how deletion tombstones are replayed after restore |
| Workspace ownership | Transfer required before deletion, or block deletion while other active members remain |
| Shared workspace data | Confirm it remains for other members; define actor/device anonymization |
| Email reuse | Whether the address can register immediately after purge or after a reservation window |
| Export | JSON format, included workspace data, attachments, size limits and delivery method |
| Legal/operational holds | Whether any categories must be retained and who can authorize a hold |

## 7. Implementation phases after decisions

1. Finalize and publish the retention/deletion policy and privacy-policy wording.
2. Add additive migration(s) for deletion requests, scheduling fields and any reviewed device-anonymization/ownership-transfer requirements.
3. Implement authenticated export and deletion request/confirmation/cancellation endpoints with generic responses and one-time token hashes.
4. Implement a cPanel-compatible CLI/cron purge runner with batch limits, database lock, transaction boundaries, retry safety and non-sensitive audit events.
5. Implement workspace transfer/blocking behavior and safe workspace deletion.
6. Add MariaDB integration tests for sole-owner workspace, shared member, shared owner, multiple devices, token revocation, conflict/history preservation, cancellation, partial failure/rollback, backup replay and retention expiry.
7. Run staging acceptance and restore drills before any production migration. Keep public Sync disabled until every gate is closed.

## 9. Implemented export boundary (feature branch)

The current feature branch adds `GET /api/v1/account/export`:
- Requires a currently valid bearer access token; the account must remain active and email-verified.
- Exports the requesting account's basic identity, its own device metadata (never device keys), active workspace memberships, current `sync_records` payloads and Sync conflict snapshots for those workspaces.
- Shared workspace records are included because the authenticated member already has workspace-level read access; other members' identity data is not exported.
- Soft-deleted records remain represented with their `deleted_at` timestamp so the export does not silently erase the user's recovery context.
- Excludes password/token hashes, raw credentials, sessions, device keys, other members' personal identity data, security audit/rate-limit data, internal Sync cursors/operation provenance and unmanaged external attachments.
- Uses format identifier `daftarkar-account-export`, version 1; the response is JSON with `Cache-Control: no-store`.
- Records a minimal `account.export_requested` audit event with counts only; no email, IP, token or record content is copied into audit details.
- Fails closed instead of returning partial data when the export exceeds 100 active workspaces, 10,000 records/conflict snapshots combined or 8 MiB of stored payloads.
- This is an API capability only; no account/settings UI or external attachment archive is included. It exports server-side Sync records only and cannot include local-only device data that has not been uploaded. No database migration or production deployment is required for this export implementation.

## 10. Implemented deletion lifecycle boundary (feature branch)

The current feature branch adds migration `007_account_deletion_lifecycle.sql` and:
- `POST /api/v1/account/deletion/request`: authenticated access token plus current password; sends a one-time email confirmation token. The account remains active until confirmation.
- `POST /api/v1/account/deletion/confirm`: consumes the confirmation token, marks the account `deletion_pending`, schedules a purge timestamp from the explicitly configured `ACCOUNT_DELETION_GRACE_DAYS`, revokes all sessions/access tokens, retains device identifiers as non-authorizing metadata, and sends a separate high-entropy cancellation token that remains valid until purge completion; cancellation is still possible after the scheduled time if the purge has not actually started/completed.
- `POST /api/v1/account/deletion/cancel`: consumes the cancellation token before the scheduled timestamp and restores account status to `active` until purge actually completes (the schedule timestamp alone does not close cancellation); previously revoked sessions remain revoked and a fresh login is required.
- Confirmation and cancellation tokens are high-entropy, single-use, SHA-256 hashes in `account_action_tokens`; IP attempts are rate-limited and lifecycle events are audited without raw tokens.
- Requests are blocked when the account owns an active workspace with other active members. No ownership is silently transferred.
- `ACCOUNT_DELETION_GRACE_DAYS` is mandatory at runtime and accepts an explicit integer from 1 to 3650. There is no guessed production default; the selected grace-period value is snapshotted on the request, and confirmation uses that immutable request value. Expired unconfirmed requests are closed so the user can safely request again.
- The migration is additive. This implementation does not delete/anonymize user data, workspaces, shared records, Sync ledger, devices, action tokens or audit rows. No purge runner, cron, backup replay or retention job is included.

This is a lifecycle-control milestone, not completion of account deletion. Before destructive purge, the owner must approve the actual grace period, audit/IP-HMAC retention, backup expiry/restore replay, email reuse, legal holds and workspace disposition. A later purge milestone must implement bounded transactional batches, workspace eligibility checks, shared-device provenance anonymization and restore-safe tombstones, then pass MariaDB rollback/replay tests.

## 8. Current release boundary

- Account export and verified deletion request/confirmation/cancellation APIs are implemented in the current feature branch; final purge/anonymization endpoints and scheduled runner do not exist yet.
- Additive migration 007 adds deletion request state; no destructive migration or retention/purge cron exists.
- Audit retention and backup expiry are undefined.
- No production migration has been applied on cPanel.
- No production deployment or public Sync activation is authorized by this design.
