# Account deletion purge policy and execution design

**Status:** Design proposal only — not approved for production execution.  
**Date:** 2026-12-19  
**Related implementation:** migrations 001–007, account deletion request/confirmation/cancellation lifecycle, and `ACCOUNT_DELETION_DRY_RUN.md`.

## 1. Non-negotiable boundary

A due `deletion_pending` request is a candidate for review, not authorization to erase data. The current dry-run command is read-only and every candidate is `manual_policy_review_required`.

This document defines the gates and technical contract for a future purge implementation. It does **not** approve a retention period, legal basis, workspace disposition, cron schedule, schema migration, or destructive operation. Until each policy decision is explicitly approved and the staging gates pass:

- Do not create a purge runner or schedule a deletion cron.
- Do not issue DELETE/UPDATE/DDL against production account data.
- Do not treat a successful dry-run report as purge approval.
- Keep account deletion and Sync public activation behind their existing feature gates.

## 2. Current schema facts that constrain deletion

Verified from migrations 001–007:

- `users.email` has a unique index; immediate deletion/reuse semantics must be decided before deleting or anonymizing the user row.
- `workspaces.owner_user_id`, `workspace_members.user_id`, and `devices.user_id` use `ON DELETE RESTRICT`.
- `auth_sessions` references users and devices with RESTRICT; session replacement references itself with SET NULL.
- `auth_access_tokens` references sessions, users, and devices with RESTRICT.
- `sync_operations` references workspaces and devices with RESTRICT; `sync_changes` and `sync_conflicts` preserve operation provenance through RESTRICT relationships.
- `sync_records` and workspace sync state reference workspaces with RESTRICT.
- `auth_audit_events.user_id` uses `ON DELETE SET NULL`; the audit table is documented as append-only and stores only keyed IP HMACs, not raw IP addresses.
- `account_deletion_requests.user_id` uses RESTRICT. The lifecycle snapshots the configured grace period at request time.

These constraints mean a generic recursive foreign-key cascade or blind user-row delete is unsafe. The current schema does not define a universal retention/deletion policy for Sync history, audit events, workspaces, or email identity.

## 3. Decisions required before implementation

Every item below is a release-blocking policy decision, not an engineering default.

| Decision | Required approval / evidence | Safe default until decided |
|---|---|---|
| Grace period | Product + legal/privacy approval; policy version and effective date | Keep the request's snapshotted grace period; do not shorten existing requests |
| Legal/operational holds | Defined hold source, authorized role, audit trail, release process | Any unknown/unavailable hold state blocks purge |
| Security audit retention | Retention period by event class; minimum evidence needed after account deletion | Retain events under approved schedule; detach user identity only if policy permits |
| IP-HMAC retention | HMAC key ownership/rotation and retention window | Do not expose or reverse-map; do not purge before approved retention decision |
| Backups and restore replay | Backup expiry, restore point handling, deletion tombstones/replay process | No purge until old backups cannot resurrect deleted personal data |
| Email reuse | Immediate reuse vs cooldown vs irreversible reservation; privacy consequences | Do not release or rewrite unique email identity until approved |
| Workspace ownership | Transfer, archive, block, or delete rules; co-owner/member consent | Block accounts owning active workspaces with other active members |
| Shared workspace content | Ownership and retention of notes/records/conflicts after a member leaves | Preserve workspace data; never delete shared workspace payload as a side effect of one account purge |
| Sync provenance | Required lifetime of device IDs, operations, conflicts, and actor attribution | Preserve provenance until retention and anonymization are approved |
| Export scope | Attachments, local-only data, workspace data, and export availability during grace | Existing API export scope remains unchanged; do not claim a complete personal-data export |
| External storage | Inventory of attachments, object storage, logs, mail queues and hosting backups | No assumption that database FK inventory covers external files |
| Execution environment | Verified PHP CLI, cron limits, database privileges, backup/restore and alerting on target cPanel plan | No scheduled job until tested in staging |

Record each decision with approver, date, policy version, scope, and implementation/test reference. A missing decision is a blocking condition.

## 4. Proposed eligibility contract

A future worker may consider an account only when all checks pass in one locked revalidation:

1. Request exists, belongs to the same user, is confirmed, remains `deletion_pending`, and its snapshotted `scheduled_purge_at` is due.
2. User remains `deletion_pending`; no cancellation or newer active request supersedes it.
3. No legal, operational, security, fraud, or support hold exists; hold service failure is fail-closed.
4. Retention and backup/restore replay gates are satisfied for the account and all linked data.
5. Workspace ownership and membership have a policy-approved disposition. A shared active workspace is a blocker until transfer/archive/member treatment is complete.
6. All direct and indirect FK references are classified. Every table has an explicit delete, retain, anonymize, or detach rule; unknown tables block.
7. Sync operations, conflicts, device attribution, and workspace records have an approved provenance disposition.
8. Email reuse, audit retention, IP-HMAC retention, exports, and external storage gates are satisfied.
9. The policy version used for approval is still current. A material policy change requires re-review, not silent application of new rules to old requests.

The dry-run report is evidence for review only. It must not be used as an authorization token.

## 5. Proposed execution contract (future implementation)

### Claim and concurrency

- Use a dedicated purge-run/claim record with a unique account/request key, policy version, attempt count, lease owner/expiry, and immutable outcome history.
- In a short transaction, lock the deletion request and user rows with `SELECT ... FOR UPDATE`, re-check all eligibility gates, then create or renew a single claim.
- Cancellation and purge must serialize on the same request/user lock. If cancellation wins before the irreversible boundary, the worker must stop. If purge has crossed the documented irreversible boundary, cancellation must be rejected with a clear audited outcome.
- Never rely only on a scheduler's single-instance behavior; duplicate cron invocations and retries are expected.

### Bounded work and idempotency

- Process one account per bounded unit of work. Use deterministic phases with durable checkpoints; each phase must be safe to retry.
- Record phase completion and row counts, not personal payloads or credentials.
- Before every destructive phase, revalidate claim ownership, request state, policy version, hold state, and workspace disposition.
- On any unexpected FK, schema, permission, timeout, or external-storage failure: stop that account, retain the claim for bounded retry/backoff, alert, and never skip the failing dependency.
- Use explicit per-table handlers derived from the reviewed schema. Do not generate destructive SQL from arbitrary `information_schema` names.
- Preserve a minimal non-identifying completion record according to the approved audit policy; never store raw tokens, passwords, email, payload JSON, or raw IP in job logs.

### Data ordering

- Revoke active sessions/tokens at confirmation (already part of the lifecycle); purge must verify revocation, not re-issue credentials.
- Resolve workspace ownership and shared data before deleting memberships, devices, or user identity.
- Handle Sync ledger and device provenance according to the approved retention policy before removing device/user rows.
- Handle audit records under the approved retention/anonymization rule.
- Delete or anonymize user identity only after every dependency is accounted for and the unique email reuse policy is applied.
- Mark the deletion request completed only after all required phases and external-storage acknowledgements succeed. Completion must be atomic with the final durable outcome record.

This ordering is conceptual. The final implementation order must be generated from the actual FK graph plus explicit domain policy, then verified against MariaDB integration tests.

## 6. Failure, recovery, and observability

Required before production:

- Duplicate worker invocation test; stale lease recovery; concurrent cancel-vs-purge test.
- Crash after every phase and safe resume test.
- FK introduced by a future migration must fail closed until a handler and test are added.
- Database backup/restore rehearsal proving deleted data cannot be resurrected without replaying deletion tombstones.
- External storage failure and partial-delete reconciliation.
- Bounded retry, dead-letter/manual-review state, operator alert, and redacted logs.
- Metrics: candidates, blocked reasons, claims, retries, completed/failed jobs and oldest due request. Never expose personal identifiers in metrics.
- Dry-run vs execution diff report with policy version and schema fingerprint.

## 7. Staging acceptance gates

1. Test fixture matrix: standalone user; owner-only workspace; shared workspace owner; member of another owner's workspace; device with Sync operations; open conflicts; audit events; active and expired sessions; cancellation race; legal hold; backup restore.
2. Run dry-run before and after each fixture mutation and compare expected counts/dispositions.
3. Verify no unrelated user's data changes and no shared workspace content is removed.
4. Verify all DB work is transactional or checkpointed/idempotent as designed.
5. Rehearse restore from backup plus deletion replay.
6. Verify cPanel CLI/cron limits, database least-privilege account, lock behavior, monitoring and operator recovery.
7. Obtain explicit product/legal/privacy approval for all policy decisions and sign off the release gate.

Only after all gates pass may a separate implementation PR introduce schema/worker changes. Production rollout requires a reviewed backup, a staged dry-run, explicit operator authorization, and a rollback/recovery plan.

## 8. Current status

- Implemented: account deletion request/confirmation/cancellation lifecycle; read-only due-candidate audit.
- Not implemented: purge runner, cron, legal-hold registry, backup deletion replay, workspace transfer/archive flow, external-storage inventory/cleanup, anonymization, audit/IP retention jobs.
- Not approved: grace-period policy, email reuse, final shared-workspace disposition, data retention windows, legal holds and production execution.
- No production migration, deployment, cron schedule, or destructive operation is authorized by this document.
