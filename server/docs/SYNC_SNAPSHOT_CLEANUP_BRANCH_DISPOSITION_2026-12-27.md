# Snapshot cleanup branch disposition — 2026-12-27

Repository: `payamsystem/DaftarKar-Private`  
Current reference: `main`  
Status: **No cleanup utility is approved or installed. No database or production action was performed.**

## Actual schema on main

Migration `server/migrations/009_sync_snapshot_sessions.sql` defines:

- `sync_snapshot_sessions`: primary key `id`; workspace/user/device binding; `token_hash`; `status`; `expires_at`; `completed_at`; page progress and metadata.
- `sync_snapshot_items`: `session_id`, `ordinal`, entity metadata and `item_json`.
- `sync_snapshot_items.session_id` references `sync_snapshot_sessions.id` with `ON DELETE CASCADE`.

The schema does **not** define `sync_snapshot_records`, `snapshot_id`, or `aborted_at`.

## Candidate A — feat/sync-snapshot-resync-revocation-2026-12-19

Its `server/bin/sync-snapshot-cleanup.php`:
- selects expired sessions by `id` and `expires_at`;
- counts records from `sync_snapshot_records` using `snapshot_id`;
- deletes session rows by `id`, relying on a different child-table name.

The record-count query is incompatible with main and fails because `sync_snapshot_records` does not exist. Its migration 008 and associated service/client changes are from an older, divergent Notes-era implementation and must not be merged wholesale.

## Candidate B — feat/sync-snapshot-resync-revocation-rebased-2026-12-19

Its script:
- selects by `token_hash` and terminal status;
- refers to `aborted_at`, which is absent from the current migration;
- counts/deletes `sync_snapshot_records` by `token_hash`, also absent from the current schema;
- assumes seven-day terminal metadata retention and deletion semantics not approved in the current policy.

Its branch migration named `009_sync_snapshot_recovery.sql` is not interchangeable with main's `009_sync_snapshot_sessions.sql`. Do not apply it.

## Decision

1. **Do not merge either cleanup script.**
2. **Do not execute either script against any database.**
3. Do not create a cron/scheduler or retention process as part of this branch cleanup.
4. Keep snapshot sessions/items intact until an explicit retention policy is approved, including:
   - whether expired active sessions are retained or removed;
   - retention for completed/aborted/expired sessions;
   - audit/recovery requirements;
   - bounded batch size and locking behavior;
   - whether deleting a session and cascading its items is acceptable;
   - dry-run evidence, backup and rollback plan.
5. The two branches contain older Notes-era service/client/test changes superseded by main's current generic Workspace Sync and Full Snapshot implementation. After the branch audit record is preserved and no open PR references either head, both branches are deletion candidates.

## Safety evidence

- No migration was executed.
- No production or staging database was queried or mutated.
- No cleanup command, cron, purge, pruning or retention task was run.
- Production Sync remains disabled.


## خلاصه فارسی

- ساختار فعلی Migration شماره 009 شامل `sync_snapshot_sessions` و جدول فرزند `sync_snapshot_items` با کلید `session_id` است؛ جدول `sync_snapshot_records` در Schema وجود ندارد.
- هر دو ابزار قدیمی پاک‌سازی به جدول ناموجود `sync_snapshot_records` وابسته‌اند. نسخه rebased علاوه بر آن از ستون ناموجود `aborted_at` و سیاست نگهداری هفت‌روزه‌ای استفاده می‌کند که تصویب نشده است.
- بنابراین هیچ‌کدام نباید ادغام یا اجرا شوند. هیچ Cron، حذف داده، Purge، Migration یا عملیات دیتابیس انجام نمی‌شود.
- تا تصویب سیاست رسمی نگهداری، Snapshotها حفظ می‌شوند. هر دو شاخه پس از ثبت این ممیزی و کنترل PRهای باز، نامزد حذف هستند.
