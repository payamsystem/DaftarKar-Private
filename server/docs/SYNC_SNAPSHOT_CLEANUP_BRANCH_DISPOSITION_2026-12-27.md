# Snapshot cleanup branch disposition — 2026-12-27

Repository: `payamsystem/DaftarKar-Private`  
Schema authority: `main`, `server/migrations/009_sync_snapshot_sessions.sql`  
Status: **Schema-aligned CLI is present in main; it has not been executed. No database or production action occurred.**

## Actual schema on main

Migration 009 defines:
- `sync_snapshot_sessions`: primary key `id`, workspace/user/device binding, `token_hash`, `status`, `expires_at`, `completed_at`, page progress and metadata.
- `sync_snapshot_items`: `session_id`, `ordinal`, entity metadata and `item_json`.
- `sync_snapshot_items.session_id` references `sync_snapshot_sessions.id` with `ON DELETE CASCADE`.

The current schema does not define `sync_snapshot_records`, `snapshot_id` or `aborted_at`.

## Historical branch A — `feat/sync-snapshot-resync-revocation-2026-12-19`

Its cleanup script selects session `id` and `expires_at`, but counts children from `sync_snapshot_records` using `snapshot_id`. The child table/column do not exist in current main. Its migration 008 and associated service/client changes are an older divergent implementation and must not be merged wholesale.

## Historical branch B — `feat/sync-snapshot-resync-revocation-rebased-2026-12-19`

Its script selects by `token_hash` and terminal status, references `aborted_at`, and counts/deletes `sync_snapshot_records` by `token_hash`. Those schema elements do not exist in current main. Its branch migration `009_sync_snapshot_recovery.sql` is not interchangeable with main's `009_sync_snapshot_sessions.sql`; it also introduces an unapproved seven-day terminal retention policy. Do not apply it.

## Current main utility

`server/bin/sync-snapshot-cleanup.php` was added by PR #234 (merge commit `032b81abfc14bf89897e5385d8e7676860af702d`). It:
- uses the actual parent/child tables and keys from migration 009;
- defaults to a read-only transaction and dry-run report;
- accepts a bounded `--limit` from 1 to 1000;
- selects only rows whose `expires_at` has passed;
- requires explicit `--execute` for mutation and locks the candidate parent rows;
- deletes only the parent session rows; the schema's foreign-key cascade removes the corresponding `sync_snapshot_items` rows;
- adds no cron, scheduler, retention-floor advancement, ledger pruning or automatic cleanup.

The CLI is not a retention-policy approval. Before any execution, the owner must separately approve expiry semantics, backup/rollback, batch size, lock impact and whether cascading deletion of expired Snapshot items is acceptable. No production or staging DB has been queried or mutated by this work.

## Branch disposition

After the new utility and this disposition record are merged, both historical branches are redundant cleanup implementations and become deletion candidates, subject to a fresh open-PR/protection preflight. Do not merge either historical migration or script. Keep the local-first/Production Sync gate unchanged.

## Safety record

- No migration was executed.
- No cleanup command, cron, purge, pruning or retention task was run.
- No production or staging database was queried or mutated.
- Production Sync remains disabled.

## خلاصه فارسی

Schema مرجع همان Migration 009 در `main` است: جدول والد `sync_snapshot_sessions` با کلید `id` و جدول فرزند `sync_snapshot_items` با `session_id` و `ON DELETE CASCADE`. هر دو ابزار قدیمی به جدول ناموجود `sync_snapshot_records` وابسته‌اند؛ نسخه rebased علاوه بر آن از ستون ناموجود `aborted_at` و سیاست نگهداری هفت‌روزه تأییدنشده استفاده می‌کند.

ابزار جدید در main فقط Dry-run خواندنی اجرا می‌کند و برای حذف محدود باید `--execute` صریح داده شود. این ابزار هنوز اجرا نشده و هیچ Cron، Migration، پاک‌سازی خودکار یا عملیات دیتابیس انجام نشده است. دو شاخه قدیمی پس از ثبت این تصمیم و بررسی PRهای باز، نامزد حذف هستند.