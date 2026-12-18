#!/usr/bin/env bash
set -euo pipefail

migration="server/migrations/002_sync_ledger.sql"
contract="server/docs/SYNC_STORAGE_CONTRACT.md"

test -s "$migration"
test -s "$contract"

grep -q 'PRIMARY KEY (workspace_id)' "$migration"
grep -q 'UNIQUE KEY uq_sync_operation_idempotency (workspace_id, operation_id)' "$migration"
grep -q 'PRIMARY KEY (workspace_id, sequence)' "$migration"
grep -q 'UNIQUE KEY uq_sync_changes_operation (workspace_id, operation_id)' "$migration"
grep -q 'SELECT .*FOR UPDATE\|FOR UPDATE' "$contract"
grep -q 'AUTO_INCREMENT' "$contract"
grep -qi 'same request hash' "$contract"
grep -qi 'full.resync' "$contract"

echo "PASS: Sync ledger schema and contract invariants"
