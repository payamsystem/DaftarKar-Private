# Account deletion dry-run audit

This CLI report is intentionally non-destructive. It does not authorize or perform account deletion.

## Run

From the repository root, configure the same read-only database credentials used by the PHP API and run:

```sh
php server/bin/account-deletion-dry-run.php
php server/bin/account-deletion-dry-run.php --limit=50 --json
```

The limit is 1–100 and defaults to 20. The command is CLI-only, opens a read-only transaction, and reports only due requests whose account and request are both `deletion_pending`. It never selects email addresses, password hashes, token values, record payloads or raw IP addresses.

## Reported evidence

- Counts for every discovered foreign-key column referencing `users.id` in the current database schema.
- Active owned workspaces and active memberships in workspaces owned by other users.
- Owned workspaces that still have other active members.
- Devices still referenced by Sync operations, which cannot simply be deleted without breaking provenance.
- Explicit hard blockers and a fixed `manual_policy_review_required` disposition.

## Safety boundary

- `SET TRANSACTION READ ONLY` is applied before the transaction.
- No INSERT, UPDATE, DELETE, DDL, token issuance, mail delivery or audit write is performed.
- A request being past its scheduled time is only a candidate for review, not permission to purge.
- This report does not determine legal holds, retention approval, backup expiry/restore replay, email reuse, attachment storage or the final shared-workspace disposition. Those gates remain mandatory.
- The script does not implement a purge runner or cron job. Never schedule it as a deletion job.

The report is an inventory aid for reviewing the foreign-key graph and shared Sync dependencies before a separately approved purge design.

## MariaDB integration coverage

The shared MariaDB integration suite also invokes this CLI against a synthetic due account. It verifies candidate filtering, shared-workspace blocker detection, the fixed manual-review disposition, omission of the account email, and unchanged row counts across users, workspaces, memberships, deletion requests and security audit events. The test runs only against the ephemeral CI database; it does not connect to production or authorize purge.
