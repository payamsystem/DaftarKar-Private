# Per-device Sync acknowledgement and retention policy

Date: 2026-12-26
Scope: Full-App Sync protocol v2, PR #219

## Purpose
A server Push acknowledgement proves that one operation was accepted; it does not prove that every other device has downloaded and durably applied the corresponding Workspace change. This policy adds a monotonic acknowledgement watermark per authenticated device and Workspace.

## Protocol
- Migration `011_sync_device_acknowledgements.sql` creates `sync_device_acknowledgements`, keyed by `(workspace_id, device_id)`.
- Device identity comes exclusively from the authenticated Principal; clients cannot choose or override it.
- A device is registered with watermark zero when it first Pushes, Pulls, creates a Snapshot, or acknowledges a cursor.
- After a Pull page is fully applied in one committed local Dexie transaction, the client posts `workspace_id` and `acknowledged_sequence` to `POST /api/v1/sync/acknowledge`.
- After a complete Snapshot is atomically applied locally, the client acknowledges its snapshot high-water mark, covering all changes and tombstones through that boundary.
- The server accepts only a sequence no greater than the Workspace high-water mark and no lower than that device's previous acknowledgement. Repeated acknowledgement of the same sequence is idempotent.
- The server returns the device watermark, minimum watermark across registered devices (safe acknowledgement floor), registered-device count, pending-device count, and Workspace high-water mark.
- The client re-sends its last committed cursor at the start of each Sync pass. A failed acknowledgement after local commit is repaired on the next pass.
- A Push acknowledgement does not advance the global cursor: doing so could skip unrelated changes created by other devices.

## Retention and deletion safety
- Tombstones and `sync_changes` remain append-only. No cleanup, compaction, purge, cron, TTL expiry, or hard deletion is implemented.
- The minimum per-device watermark is informational and is a prerequisite for a future, separately approved compaction design; it is not permission to delete anything.
- A newly registered device starts at zero and conservatively lowers the safe floor until it catches up.
- Revoked/inactive device acknowledgement rows are retained. This can hold the safe floor back, intentionally preferring storage growth over loss of offline-device history.
- No automatic device retirement, account deletion cascade, or acknowledgement-row pruning is inferred.
- Any future retention policy must separately define device retirement, maximum offline duration, forced Snapshot recovery, legal/account deletion obligations, backup expiry, and an owner-approved recovery window.

## Migration and rollout gate
- Migration 011 is source-only in this PR. It has not been run against Production or any live database.
- Before deployment, the owner must take and verify a database backup, inspect the target schema, and apply migration 011 exactly once through the established owner-operated procedure.
- Application code requiring the new table must not be deployed before that migration is confirmed.
- Account Sync remains disabled. No production config, account, user data, or host was changed.

## Acceptance matrix (not executed)
- Pull pages are acknowledged only after the local transaction commits.
- Failed acknowledgement is repaired by re-acknowledging the persisted local cursor on the next pass.
- Snapshot acknowledgement equals its committed snapshot sequence.
- Cursor values ahead of the Workspace high-water mark and cursor regressions are rejected.
- Two devices maintain independent watermarks; the safe floor is their minimum.
- New devices start at zero; revoked-device rows are retained.
- No retention or purge path exists in this protocol slice.

No tests or CI were run, per owner instruction. Physical two-device and cross-platform acceptance remains owner-operated and is not claimed.
