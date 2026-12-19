# Sync membership revocation atomicity

## Security invariant

A Sync request must not read or mutate Workspace data after the request's active membership has been revoked. Authorization and the protected Sync operation therefore share one database transaction.

## Required transaction behavior

- Push already executes inside a transaction. It locks and revalidates the principal, then locks the matching active workspace_members row before touching idempotency, Notes, or the change ledger.
- Pull must also run inside a transaction. It locks and revalidates the principal and active membership before reading the cursor boundary and page rows. The transaction remains open until the page is fully materialized.
- Snapshot create/page/finish operations retain their existing transactions and use the same membership row lock.
- Lock order is explicit: lock the membership row first, then the Workspace row. Separate locking reads avoid an optimizer-selected join order that could deadlock against a revocation UPDATE.
- Revocation updates the same membership row. Whichever transaction obtains the row lock first defines the order: an already-running operation completes before revocation commits, or revocation commits first and the Sync operation is denied. There is no authorization check/use gap.

## Automated concurrency evidence

The MariaDB integration suite starts an independent PHP worker for Pull and Push while a separate connection holds the membership row lock. The test revokes membership and commits while each worker is waiting. Both workers must remain blocked until the lock is released and then return workspace_forbidden.

This is stronger than testing only a request made after revocation: it exercises the in-flight race using separate database connections and processes.

## Operational boundary

This code and test do not enable Sync, add a production migration, deploy the API, or change Android network permissions. Real staging, physical-device, native credential-store, backup/restore and load acceptance remain separate gates.
