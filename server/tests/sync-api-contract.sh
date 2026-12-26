#!/usr/bin/env bash
set -euo pipefail

test -s server/src/Auth/Authenticator.php
test -s server/src/Sync/SyncService.php
test -s server/migrations/003_sync_api.sql

grep -q 'auth_access_tokens' server/src/Auth/Authenticator.php
grep -q 'workspace_members' server/src/Sync/SyncService.php
grep -q 'hash_equals' server/src/Sync/SyncService.php
grep -q 'FOR UPDATE' server/src/Sync/SyncService.php
grep -q 'sync_conflicts' server/src/Sync/SyncService.php
grep -q 'sync_changes' server/src/Sync/SyncService.php
grep -q 'MAX_PAYLOAD_BYTES' server/src/Sync/SyncService.php
grep -q 'previewNoteBootstrap' server/src/Sync/SyncService.php
grep -q '/api/v1/sync/notes/bootstrap/preview' server/public/index.php
grep -q 'read_only_preview' server/src/Sync/SyncService.php
grep -q "'growth_occurrence', 'growth_goal', 'ai_tool'" server/src/Sync/SyncService.php
grep -q 'auth_access_tokens' server/migrations/003_sync_api.sql
grep -q 'sync_records' server/migrations/003_sync_api.sql
grep -q 'acknowledgeCursor' server/src/Sync/SyncService.php
grep -q '/api/v1/sync/acknowledge' server/public/index.php
grep -q 'sync_device_acknowledgements' server/migrations/011_sync_device_acknowledgements.sql
grep -q 'per-device acknowledgement monotonicity' server/tests/integration.php

echo "PASS: authenticated Sync API contract invariants"
