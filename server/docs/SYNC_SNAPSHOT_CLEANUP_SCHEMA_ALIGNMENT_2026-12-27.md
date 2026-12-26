# Snapshot Cleanup — schema-aligned implementation (2026-12-27)

## Authority and schema

این ابزار فقط با Schema موجود در `main` کار می‌کند: `server/migrations/009_sync_snapshot_sessions.sql`. جدول والد `sync_snapshot_sessions` دارای کلید `id` و `expires_at` است؛ جدول فرزند `sync_snapshot_items` با `session_id` به والد متصل است و حذف والد از طریق `ON DELETE CASCADE` اقلام را پاک می‌کند.

نسخه‌های دو شاخه قدیمی با `sync_snapshot_records`، `snapshot_id` یا migration جایگزین 008/009 نوشته شده‌اند و با Schema فعلی سازگار نیستند. هیچ‌یک از migrationهای شاخه‌ای نباید کپی یا اجرا شود.

## Behavior

- CLI-only؛ بدون `--execute` فقط گزارش read-only می‌دهد.
- `--limit` از 1 تا 1000؛ پیش‌فرض 100.
- فقط sessionهایی که `expires_at <= UTC_TIMESTAMP(6)` دارند کاندید می‌شوند.
- در حالت اجرا، ردیف‌های والد در تراکنش قفل می‌شوند و حذف والد، اقلام را با FK cascade پاک می‌کند.
- از ستون‌های `token_hash`، `status`، `completed_at` یا `aborted_at` برای تشخیص retention استفاده نمی‌شود؛ ابزار فقط به ستون‌های موجود و لازم متکی است.
- هیچ cron، زمان‌بندی، retention-floor advance، ledger pruning یا اجرای خودکار اضافه نشده است.

## Operations and safety

Dry-run:
```sh
php server/bin/sync-snapshot-cleanup.php --limit=100 --json
```

Explicit execution (only after separate review, backup and approval):
```sh
php server/bin/sync-snapshot-cleanup.php --limit=100 --execute --json
```

این commit ابزار را اضافه می‌کند، اما آن را اجرا نمی‌کند. هیچ دیتابیس Production، migration، API deployment یا Sync runtime تغییر نمی‌کند. Production Sync همچنان خاموش می‌ماند.

## Branch disposition

- `feat/sync-snapshot-resync-revocation-2026-12-19`: ابزار قدیمی مبتنی بر `id` اما متکی به جدول/ستون‌های `sync_snapshot_records` و migration مستقل؛ پس از استخراج رفتار امن CLI، نامزد حذف است.
- `feat/sync-snapshot-resync-revocation-rebased-2026-12-19`: ابزار دوم با فرض‌های retention مبتنی بر `token_hash/status` و migration شماره 009 متعارض؛ پس از ثبت تفاوت‌ها، نامزد حذف است.
- هیچ‌یک از شاخه‌ها wholesale merge نمی‌شوند؛ `main` تنها مرجع Schema است.
