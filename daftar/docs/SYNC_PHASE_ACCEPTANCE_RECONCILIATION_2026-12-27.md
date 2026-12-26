# Sync phase acceptance reconciliation — 2026-12-27

## Purpose

این سند محتوای مستنداتی PR #205 را با وضعیت فعلی `main` تطبیق می‌دهد. PR #205 سه فایل مستنداتی دارد و ۳ commit جلو / ۵۸ commit عقب است؛ ادغام مستقیم آن مناسب نیست.

## Corrected implementation status

- Full-App Sync source is present in `main`: canonical 21-entity registry, Workspace scoping, domain Outbox integration, generic Push/Pull, Snapshot staging and restore, conflict handling, local tombstones, legacy `contact` read projection, and authenticated per-device acknowledgement.
- The old PR #205 statement that operational Sync is Notes-only is stale and must not be copied forward as the current source status.
- Source delivery is not Production acceptance. Production Sync remains disabled. The deployed/runtime owner gate remains `enableAccountSync=false`; build-time `VITE_ENABLE_SYNC_ACCOUNT_UI=false` remains the default.
- Migration 011 is present in repository source for per-device acknowledgement but has not been applied to Production. No Production migration or database mutation is authorized by this reconciliation.
- Local tombstone lifecycle exists, but that does not authorize hard-delete, server-side retention pruning, purge, cron or physical deletion of business rows. Those remain separately gated.

## Account and email acceptance

- A previous synthetic login attempt returned `401 invalid_credentials`. That response does not prove whether the account, password or verification state was the cause. The attempt is recorded as **Not Accepted / Blocked**, not as a successful login test.
- Real SMTP inbox delivery, email verification, password recovery delivery and refresh-cookie/session lifecycle against a designated test identity have not been accepted end-to-end.
- Do not create an account using a guessed or personal address. Do not write mailbox credentials, passwords, access tokens, refresh tokens, CSRF values or verification links into project documentation.

## Operational acceptance still required

1. Owner-approved test identity and mailbox; verify registration, real verification email, login, refresh rotation, logout and device revocation.
2. Two physically separate devices and independently authenticated sessions; verify Workspace isolation, Push/Pull, conflict behavior, offline/reconnect, snapshot boundary, resume/replay and restore.
3. Native transport acceptance on Windows, Linux, macOS, Android and iOS, including exact CORS/CSP behavior and real OS credential-store operation. Linux must fail closed if Secret Service is unavailable.
4. Backup/restore rehearsal and schema verification before any Production migration consideration.
5. Independent security review and explicit owner acceptance before any Production Sync activation.

Source/CI assertions are useful evidence but do not replace real mailbox, physical-device, credential-store or Production acceptance. No current all-platform physical acceptance is claimed.

## Explicit non-actions

- No Production Sync activation, database change, migration, deployment, cron, retention cleanup, hard-delete or user-data upload.
- No new staging environment is assumed or claimed to exist.
- No tests or CI were executed as part of this documentation reconciliation.

## Disposition of PR #205

PR #205 should not be merged as-is. This reconciled document and the corresponding changelog/status/roadmap entries supersede its stale Notes-only and staging assertions. After this focused documentation PR is merged, PR #205 can be closed as superseded; its original branch should then be retired through the approved non-release cleanup workflow.