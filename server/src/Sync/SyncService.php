<?php

declare(strict_types=1);

namespace DaftarKar\Sync;

use DaftarKar\Auth\Principal;
use PDO;
use PDOException;
use RuntimeException;
use Throwable;

final class SyncService
{
    private const ENTITY_TYPES = [
        'category', 'account', 'customer', 'lead', 'project', 'idea', 'task', 'note',
        'interaction', 'follow_up', 'reminder', 'obligation', 'installment_plan',
        'installment', 'transaction', 'channel', 'campaign', 'growth_activity',
        'growth_occurrence', 'growth_goal', 'ai_tool',
        // Retained as a compatibility type for already deployed older clients.
        'contact',
    ];
    private const MAX_PAYLOAD_BYTES = 262144;
    private const PAYLOAD_FIELDS = [
        'category' => ['id', 'kind', 'name', 'color', 'order', 'archived', 'created_at', 'updated_at'],
        'account' => ['id', 'name', 'type', 'opening_balance', 'description', 'is_active', 'order', 'created_at', 'updated_at'],
        'customer' => ['id', 'full_name', 'mobile', 'phone2', 'business_name', 'city', 'instagram', 'whatsapp', 'email', 'type_id', 'source_channel_id', 'campaign_id', 'lead_id', 'notes', 'last_contact_date', 'archived_at', 'created_at', 'updated_at', 'deleted_at'],
        'lead' => ['id', 'name', 'phone', 'business', 'requested_service', 'estimated_value', 'source_channel_id', 'campaign_id', 'initial_contact_date', 'status', 'notes', 'converted_customer_id', 'converted_at', 'last_contact_date', 'created_at', 'updated_at', 'deleted_at'],
        'project' => ['id', 'name', 'customer_id', 'service_type_id', 'description', 'start_date', 'deadline', 'budget', 'contract_value', 'status', 'priority', 'progress', 'progress_mode', 'notes', 'attachments', 'completed_at', 'archived_at', 'created_at', 'updated_at', 'deleted_at'],
        'idea' => ['id', 'title', 'description', 'category_id', 'priority', 'status', 'potential_cost', 'potential_revenue', 'planned_date', 'notes', 'links', 'project_id', 'task_id', 'created_at', 'updated_at', 'deleted_at'],
        'task' => ['id', 'title', 'description', 'project_id', 'customer_id', 'category_id', 'idea_id', 'due_date', 'due_time', 'priority', 'status', 'estimate_minutes', 'notes', 'completed_at', 'order', 'created_at', 'updated_at', 'deleted_at'],
        'note' => ['id', 'title', 'content', 'body', 'category_id', 'tags', 'customer_id', 'project_id', 'idea_id', 'pinned', 'created_at', 'updated_at', 'deleted_at'],
        'interaction' => ['id', 'customer_id', 'lead_id', 'date', 'channel', 'summary', 'created_at', 'updated_at', 'deleted_at'],
        'follow_up' => ['id', 'customer_id', 'lead_id', 'due_date', 'due_time', 'reason', 'notes', 'status', 'completed_at', 'result', 'created_at', 'updated_at', 'deleted_at'],
        'reminder' => ['id', 'title', 'notes', 'entity_type', 'entity_id', 'date', 'time', 'offset_days', 'priority', 'repeat', 'status', 'snoozed_until', 'completed_at', 'created_at', 'updated_at', 'deleted_at'],
        'obligation' => ['id', 'direction', 'title', 'counterparty_name', 'customer_id', 'project_id', 'amount', 'due_date', 'notes', 'cancelled_at', 'created_at', 'updated_at', 'deleted_at'],
        'installment_plan' => ['id', 'direction', 'title', 'counterparty_name', 'customer_id', 'project_id', 'total_amount', 'count', 'first_due_date', 'recurrence', 'interval_days', 'notes', 'cancelled_at', 'created_at', 'updated_at', 'deleted_at'],
        'installment' => ['id', 'plan_id', 'seq', 'amount', 'due_date', 'created_at', 'updated_at'],
        'transaction' => ['id', 'type', 'amount', 'date', 'account_id', 'to_account_id', 'category_id', 'description', 'counterparty', 'customer_id', 'project_id', 'campaign_id', 'obligation_id', 'installment_id', 'reference_number', 'notes', 'created_at', 'updated_at', 'deleted_at'],
        'channel' => ['id', 'name', 'color', 'is_active', 'notes', 'order', 'created_at', 'updated_at'],
        'campaign' => ['id', 'name', 'channel_id', 'start_date', 'end_date', 'budget', 'goal', 'notes', 'result_notes', 'status', 'created_at', 'updated_at', 'deleted_at'],
        'growth_activity' => ['id', 'title', 'description', 'category_id', 'frequency', 'interval_days', 'next_due_date', 'priority', 'is_active', 'notes', 'created_at', 'updated_at', 'deleted_at'],
        'growth_occurrence' => ['id', 'activity_id', 'due_date', 'status', 'completed_at', 'resolved_on', 'note', 'created_at', 'updated_at'],
        'growth_goal' => ['id', 'title', 'description', 'target_value', 'current_value', 'unit', 'due_date', 'status', 'created_at', 'updated_at', 'deleted_at'],
        'ai_tool' => ['id', 'name', 'url', 'category_id', 'description', 'what_it_does', 'pricing_type', 'price_notes', 'favorite', 'rating', 'tags', 'notes', 'is_active', 'created_at', 'updated_at', 'deleted_at'],
    ];

    public function __construct(private readonly PDO $db)
    {
    }

    /** @param array<string, mixed> $command
     *  @return array<string, mixed>
     */
    public function push(Principal $principal, array $command): array
    {
        $workspaceId = self::uuid($command['workspace_id'] ?? null);
        $operationId = self::uuid($command['operation_id'] ?? null);
        $entityId = self::uuid($command['entity_id'] ?? null);
        $entityType = $command['entity_type'] ?? null;
        $schemaVersion = $command['schema_version'] ?? null;
        $baseRevision = $command['base_revision'] ?? 0;
        $payload = $command['payload'] ?? null;
        $deleted = $command['deleted'] ?? false;

        if ($workspaceId === null || $operationId === null || $entityId === null
            || !is_string($entityType) || !in_array($entityType, self::ENTITY_TYPES, true)
            || !in_array($schemaVersion, [1, 2], true) || !is_int($baseRevision) || $baseRevision < 0
            || !is_array($payload) || array_is_list($payload) || !is_bool($deleted)) {
            throw new RuntimeException('invalid_command');
        }

        self::validatePayload($entityType, $entityId, $schemaVersion, $payload);
        $payloadDeleted = isset($payload['deleted_at']) && is_string($payload['deleted_at']) && $payload['deleted_at'] !== '';
        if ($deleted !== $payloadDeleted) {
            throw new RuntimeException('invalid_payload_value');
        }
        $encodedPayload = self::encodeCanonical($payload);
        if (strlen($encodedPayload) > self::MAX_PAYLOAD_BYTES) {
            throw new RuntimeException('payload_too_large');
        }

        $requestHash = hash('sha256', self::encodeCanonical($command));
        $this->db->beginTransaction();
        try {
            $this->assertPrincipalActive($principal);
            $this->assertMembership($principal, $workspaceId);
            $this->registerDeviceAcknowledgement($workspaceId, $principal->deviceId);
            $existing = $this->db->prepare(
                'SELECT request_hash, status, result_payload FROM sync_operations
                 WHERE workspace_id = :workspace_id AND operation_id = :operation_id FOR UPDATE'
            );
            $existing->execute(['workspace_id' => $workspaceId, 'operation_id' => $operationId]);
            $prior = $existing->fetch();

            if (is_array($prior)) {
                if (!hash_equals((string) $prior['request_hash'], $requestHash)) {
                    $this->db->rollBack();
                    throw new RuntimeException('idempotency_key_reused');
                }
                if ($prior['status'] === 'completed' && is_string($prior['result_payload'])) {
                    $this->db->commit();
                    $result = json_decode($prior['result_payload'], true, 512, JSON_THROW_ON_ERROR);
                    return is_array($result) ? $result : ['status' => 'accepted'];
                }
                $this->db->rollBack();
                throw new RuntimeException('operation_in_progress');
            }

            self::assertReferencesExist($this->db, $workspaceId, $entityType, $payload);

            $insertOperation = $this->db->prepare(
                'INSERT INTO sync_operations
                 (id, workspace_id, operation_id, device_id, operation_type, schema_version, status, request_hash, created_at)
                 VALUES (:id, :workspace_id, :operation_id, :device_id, \'record.upsert\', :schema_version, \'processing\', :request_hash, UTC_TIMESTAMP(6))'
            );
            $insertOperation->execute([
                'id' => self::newUuid(),
                'workspace_id' => $workspaceId,
                'operation_id' => $operationId,
                'device_id' => $principal->deviceId,
                'schema_version' => $schemaVersion,
                'request_hash' => $requestHash,
            ]);

            $stateInsert = $this->db->prepare(
                'INSERT IGNORE INTO workspace_sync_state (workspace_id, last_sequence, updated_at)
                 VALUES (:workspace_id, 0, UTC_TIMESTAMP(6))'
            );
            $stateInsert->execute(['workspace_id' => $workspaceId]);

            $stateQuery = $this->db->prepare(
                'SELECT last_sequence FROM workspace_sync_state WHERE workspace_id = :workspace_id FOR UPDATE'
            );
            $stateQuery->execute(['workspace_id' => $workspaceId]);
            $lastSequence = (int) $stateQuery->fetchColumn();

            $recordQuery = $this->db->prepare(
                'SELECT revision, payload_json, deleted_at FROM sync_records
                 WHERE workspace_id = :workspace_id AND entity_type = :entity_type AND entity_id = :entity_id FOR UPDATE'
            );
            $recordQuery->execute([
                'workspace_id' => $workspaceId,
                'entity_type' => $entityType,
                'entity_id' => $entityId,
            ]);
            $record = $recordQuery->fetch();
            $currentRevision = is_array($record) ? (int) $record['revision'] : 0;

            if ($baseRevision !== $currentRevision) {
                $conflictId = self::newUuid();
                $snapshot = is_array($record) && is_string($record['payload_json'])
                    ? (string) $record['payload_json'] : '{}';
                $conflict = $this->db->prepare(
                    'INSERT INTO sync_conflicts
                     (id, workspace_id, operation_id, entity_type, entity_id, base_revision, server_revision,
                      local_payload, server_snapshot, resolution_status, created_at)
                     VALUES (:id, :workspace_id, :operation_id, :entity_type, :entity_id, :base_revision,
                      :server_revision, :local_payload, :server_snapshot, \'open\', UTC_TIMESTAMP(6))'
                );
                $conflict->execute([
                    'id' => $conflictId,
                    'workspace_id' => $workspaceId,
                    'operation_id' => $operationId,
                    'entity_type' => $entityType,
                    'entity_id' => $entityId,
                    'base_revision' => $baseRevision,
                    'server_revision' => $currentRevision,
                    'local_payload' => $encodedPayload,
                    'server_snapshot' => $snapshot,
                ]);
                $remoteSnapshot = is_array($record) && is_string($record['payload_json'])
                    ? json_decode((string) $record['payload_json'], true, 512, JSON_THROW_ON_ERROR) : [];
                $result = [
                    'status' => 'conflict',
                    'conflict_id' => $conflictId,
                    'server_revision' => $currentRevision,
                    'server_snapshot' => is_array($remoteSnapshot) ? $remoteSnapshot : [],
                ];
                $this->completeOperation($workspaceId, $operationId, $result);
                $this->db->commit();
                return $result;
            }

            $newRevision = $currentRevision + 1;
            $upsert = $this->db->prepare(
                'INSERT INTO sync_records
                 (workspace_id, entity_type, entity_id, revision, payload_json, deleted_at, updated_at)
                 VALUES (:workspace_id, :entity_type, :entity_id, :revision, :payload_json,
                         IF(:is_deleted = 1, UTC_TIMESTAMP(6), NULL), UTC_TIMESTAMP(6))
                 ON DUPLICATE KEY UPDATE revision = VALUES(revision), payload_json = VALUES(payload_json),
                   deleted_at = VALUES(deleted_at), updated_at = UTC_TIMESTAMP(6)'
            );
            $upsert->execute([
                'workspace_id' => $workspaceId,
                'entity_type' => $entityType,
                'entity_id' => $entityId,
                'revision' => $newRevision,
                'payload_json' => $encodedPayload,
                'is_deleted' => $deleted ? 1 : 0,
            ]);

            $sequence = $lastSequence + 1;
            $stateUpdate = $this->db->prepare(
                'UPDATE workspace_sync_state SET last_sequence = :sequence, updated_at = UTC_TIMESTAMP(6)
                 WHERE workspace_id = :workspace_id'
            );
            $stateUpdate->execute(['sequence' => $sequence, 'workspace_id' => $workspaceId]);

            $changePayload = self::encodeCanonical([
                'operation_id' => $operationId,
                'entity_type' => $entityType,
                'entity_id' => $entityId,
                'revision' => $newRevision,
                'deleted' => $deleted,
                'payload' => $payload,
            ]);
            $change = $this->db->prepare(
                'INSERT INTO sync_changes (workspace_id, sequence, operation_id, payload_json, created_at)
                 VALUES (:workspace_id, :sequence, :operation_id, :payload_json, UTC_TIMESTAMP(6))'
            );
            $change->execute([
                'workspace_id' => $workspaceId,
                'sequence' => $sequence,
                'operation_id' => $operationId,
                'payload_json' => $changePayload,
            ]);

            $result = ['status' => 'accepted', 'sequence' => $sequence, 'revision' => $newRevision];
            $this->completeOperation($workspaceId, $operationId, $result);
            $this->db->commit();
            return $result;
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            if ($error instanceof PDOException && (string) $error->getCode() === '23000') {
                throw new RuntimeException('operation_in_progress');
            }
            throw $error;
        }
    }

    /**
     * Acknowledge only a cursor that the authenticated device has durably applied.
     * The client calls this after its local Dexie transaction commits. The minimum
     * watermark is informational/safety metadata only; no history is compacted.
     *
     * @return array<string, int>
     */
    public function acknowledgeCursor(Principal $principal, string $workspaceId, int $sequence): array
    {
        if (self::uuid($workspaceId) === null || $sequence < 0) {
            throw new RuntimeException('invalid_acknowledgement');
        }

        $this->db->beginTransaction();
        try {
            $this->assertPrincipalActive($principal);
            $this->assertMembership($principal, $workspaceId);
            $this->registerDeviceAcknowledgement($workspaceId, $principal->deviceId);

            $state = $this->db->prepare(
                'SELECT last_sequence FROM workspace_sync_state
                 WHERE workspace_id = :workspace_id FOR UPDATE'
            );
            $state->execute(['workspace_id' => $workspaceId]);
            $highWaterMark = (int) $state->fetchColumn();
            if ($sequence > $highWaterMark) {
                throw new RuntimeException('acknowledgement_ahead');
            }

            $current = $this->db->prepare(
                'SELECT acknowledged_sequence FROM sync_device_acknowledgements
                 WHERE workspace_id = :workspace_id AND device_id = :device_id FOR UPDATE'
            );
            $current->execute(['workspace_id' => $workspaceId, 'device_id' => $principal->deviceId]);
            $currentSequence = (int) $current->fetchColumn();
            if ($sequence < $currentSequence) {
                throw new RuntimeException('acknowledgement_regression');
            }

            $update = $this->db->prepare(
                'UPDATE sync_device_acknowledgements
                 SET acknowledged_sequence = :sequence, updated_at = UTC_TIMESTAMP(6)
                 WHERE workspace_id = :workspace_id AND device_id = :device_id'
            );
            $update->execute([
                'sequence' => $sequence,
                'workspace_id' => $workspaceId,
                'device_id' => $principal->deviceId,
            ]);

            $summary = $this->db->prepare(
                'SELECT MIN(acknowledged_sequence) AS safe_floor, COUNT(*) AS device_count,
                        SUM(CASE WHEN acknowledged_sequence < :high_water THEN 1 ELSE 0 END) AS pending_devices
                 FROM sync_device_acknowledgements WHERE workspace_id = :workspace_id'
            );
            $summary->execute(['high_water' => $highWaterMark, 'workspace_id' => $workspaceId]);
            $row = $summary->fetch();
            $this->db->commit();

            return [
                'acknowledged_sequence' => $sequence,
                'safe_acknowledgement_floor' => is_array($row) ? (int) ($row['safe_floor'] ?? 0) : 0,
                'registered_devices' => is_array($row) ? (int) ($row['device_count'] ?? 0) : 0,
                'pending_devices' => is_array($row) ? (int) ($row['pending_devices'] ?? 0) : 0,
                'high_water_mark' => $highWaterMark,
            ];
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $error;
        }
    }

    private function registerDeviceAcknowledgement(string $workspaceId, string $deviceId): void
    {
        $insert = $this->db->prepare(
            'INSERT IGNORE INTO sync_device_acknowledgements
             (workspace_id, device_id, acknowledged_sequence, created_at, updated_at)
             VALUES (:workspace_id, :device_id, 0, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))'
        );
        $insert->execute(['workspace_id' => $workspaceId, 'device_id' => $deviceId]);
    }

    /**
     * Read-only preflight for an explicit local Notes bootstrap.
     *
     * Only caller-supplied UUIDs are checked; note content is never accepted,
     * returned, or written by this endpoint. Batches are deliberately bounded.
     *
     * @param list<string> $noteIds
     * @return array<string, mixed>
     */
    public function previewNoteBootstrap(Principal $principal, string $workspaceId, array $noteIds): array
    {
        if (self::uuid($workspaceId) === null || !array_is_list($noteIds)
            || count($noteIds) < 1 || count($noteIds) > 100) {
            throw new RuntimeException('invalid_command');
        }

        $normalizedIds = [];
        foreach ($noteIds as $noteId) {
            $normalized = self::uuid($noteId);
            if ($normalized === null) {
                throw new RuntimeException('invalid_command');
            }
            $normalizedIds[] = $normalized;
        }
        if (count(array_unique($normalizedIds)) !== count($normalizedIds)) {
            throw new RuntimeException('invalid_command');
        }

        $this->assertMembership($principal, $workspaceId);

        $placeholders = [];
        $parameters = ['workspace_id' => $workspaceId];
        foreach ($normalizedIds as $index => $noteId) {
            $key = 'note_id_' . $index;
            $placeholders[] = ':' . $key;
            $parameters[$key] = $noteId;
        }
        $query = $this->db->prepare(
            "SELECT entity_id FROM sync_records
             WHERE workspace_id = :workspace_id AND entity_type = 'note'
               AND entity_id IN (" . implode(', ', $placeholders) . ')'
        );
        $query->execute($parameters);
        $existingIds = array_map('strval', $query->fetchAll(PDO::FETCH_COLUMN));
        sort($existingIds, SORT_STRING);
        $missingIds = array_values(array_diff($normalizedIds, $existingIds));
        sort($missingIds, SORT_STRING);

        return [
            'mode' => 'read_only_preview',
            'database_mutations' => false,
            'requested_count' => count($normalizedIds),
            'existing_ids' => $existingIds,
            'missing_ids' => $missingIds,
            'existing_count' => count($existingIds),
            'missing_count' => count($missingIds),
        ];
    }

    /** @return array<string, mixed> */
    public function pull(Principal $principal, string $workspaceId, int $cursor, int $limit): array
    {
        if (self::uuid($workspaceId) === null || $cursor < 0) {
            throw new RuntimeException('invalid_cursor');
        }
        $limit = max(1, min($limit, 100));

        // Keep authorization and the returned page in one transaction. The membership
        // row lock makes revocation serialize with an in-flight Pull.
        $this->db->beginTransaction();
        try {
            $this->assertPrincipalActive($principal);
            $this->assertMembership($principal, $workspaceId);
            $this->registerDeviceAcknowledgement($workspaceId, $principal->deviceId);

            $state = $this->db->prepare(
                'SELECT last_sequence, min_retained_sequence FROM workspace_sync_state
                 WHERE workspace_id = :workspace_id'
            );
            $state->execute(['workspace_id' => $workspaceId]);
            $syncState = $state->fetch();
            $highWaterMark = is_array($syncState) ? (int) $syncState['last_sequence'] : 0;
            $retainedFloor = is_array($syncState) ? (int) $syncState['min_retained_sequence'] : 1;

            if ($cursor > $highWaterMark) {
                throw new RuntimeException('cursor_ahead');
            }
            if ($cursor < $retainedFloor - 1) {
                throw new RuntimeException('resync_required');
            }

            $query = $this->db->prepare(
                'SELECT sequence, operation_id, payload_json, created_at
                 FROM sync_changes WHERE workspace_id = :workspace_id AND sequence > :cursor
                 ORDER BY sequence ASC LIMIT ' . ($limit + 1)
            );
            $query->execute(['workspace_id' => $workspaceId, 'cursor' => $cursor]);
            $rows = $query->fetchAll();
            $hasMore = count($rows) > $limit;
            if ($hasMore) {
                $rows = array_slice($rows, 0, $limit);
            }
            $changes = [];
            $nextCursor = $cursor;
            foreach ($rows as $row) {
                $payload = json_decode((string) $row['payload_json'], true, 512, JSON_THROW_ON_ERROR);
                $changes[] = [
                    'sequence' => (int) $row['sequence'],
                    'operation_id' => (string) $row['operation_id'],
                    'change' => $payload,
                ];
                $nextCursor = (int) $row['sequence'];
            }

            $this->db->commit();
            return ['changes' => $changes, 'next_cursor' => $nextCursor, 'has_more' => $hasMore,
                'min_retained_sequence' => $retainedFloor, 'high_water_mark' => $highWaterMark];
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $error;
        }
    }

    /**
     * Materialize a bounded, immutable workspace snapshot while holding the same
     * workspace state lock used by Push sequence allocation.
     *
     * @return array<string, mixed>
     */
    public function createSnapshot(Principal $principal, string $workspaceId, int $pageSize = 50): array
    {
        if (self::uuid($workspaceId) === null || $pageSize < 1 || $pageSize > 100) {
            throw new RuntimeException('invalid_snapshot_request');
        }

        $this->db->beginTransaction();
        try {
            $this->assertPrincipalActive($principal);
            $this->assertMembership($principal, $workspaceId);
            $this->registerDeviceAcknowledgement($workspaceId, $principal->deviceId);
            $this->db->prepare(
                'INSERT IGNORE INTO workspace_sync_state (workspace_id, last_sequence, updated_at)
                 VALUES (:workspace_id, 0, UTC_TIMESTAMP(6))'
            )->execute(['workspace_id' => $workspaceId]);
            $state = $this->db->prepare(
                'SELECT last_sequence, min_retained_sequence FROM workspace_sync_state
                 WHERE workspace_id = :workspace_id FOR UPDATE'
            );
            $state->execute(['workspace_id' => $workspaceId]);
            $syncState = $state->fetch();
            if (!is_array($syncState)) {
                throw new RuntimeException('snapshot_unavailable');
            }

            // Push takes this exact row lock before changing sync_records or last_sequence.
            // Therefore this bounded materialization is a consistent point-in-time view.
            $records = $this->db->prepare(
                'SELECT entity_type, entity_id, revision, payload_json, deleted_at
                 FROM sync_records WHERE workspace_id = :workspace_id
                 ORDER BY entity_type ASC, entity_id ASC'
            );
            $records->execute(['workspace_id' => $workspaceId]);
            $rows = $records->fetchAll();
            if (count($rows) > 10000) {
                throw new RuntimeException('snapshot_limit_exceeded');
            }

            $items = [];
            $totalBytes = 0;
            foreach ($rows as $index => $row) {
                $payload = json_decode((string) $row['payload_json'], true, 512, JSON_THROW_ON_ERROR);
                if (!is_array($payload)) {
                    throw new RuntimeException('snapshot_unavailable');
                }
                $item = [
                    'entity_type' => (string) $row['entity_type'],
                    'entity_id' => (string) $row['entity_id'],
                    'revision' => (int) $row['revision'],
                    'deleted' => $row['deleted_at'] !== null,
                    'payload' => $payload,
                ];
                $encoded = self::encodeCanonical($item);
                $totalBytes += strlen($encoded);
                if ($totalBytes > 8388608) {
                    throw new RuntimeException('snapshot_limit_exceeded');
                }
                $items[] = ['ordinal' => $index, 'item' => $encoded,
                    'entity_type' => $item['entity_type'], 'entity_id' => $item['entity_id'],
                    'revision' => $item['revision']];
            }

            $sessionId = self::newUuid();
            $token = bin2hex(random_bytes(32));
            $insert = $this->db->prepare(
                'INSERT INTO sync_snapshot_sessions
                 (id, workspace_id, user_id, device_id, token_hash, snapshot_sequence, retained_floor,
                  status, item_count, page_size, expires_at, created_at)
                 VALUES (:id, :workspace_id, :user_id, :device_id, :token_hash, :snapshot_sequence,
                         :retained_floor, \'active\', :item_count, :page_size,
                         DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 30 MINUTE), UTC_TIMESTAMP(6))'
            );
            $insert->execute([
                'id' => $sessionId,
                'workspace_id' => $workspaceId,
                'user_id' => $principal->userId,
                'device_id' => $principal->deviceId,
                'token_hash' => hash('sha256', $token),
                'snapshot_sequence' => (int) $syncState['last_sequence'],
                'retained_floor' => (int) $syncState['min_retained_sequence'],
                'item_count' => count($items),
                'page_size' => $pageSize,
            ]);

            $itemInsert = $this->db->prepare(
                'INSERT INTO sync_snapshot_items
                 (session_id, ordinal, entity_type, entity_id, revision, item_json)
                 VALUES (:session_id, :ordinal, :entity_type, :entity_id, :revision, :item_json)'
            );
            foreach ($items as $item) {
                $itemInsert->execute([
                    'session_id' => $sessionId,
                    'ordinal' => $item['ordinal'],
                    'entity_type' => $item['entity_type'],
                    'entity_id' => $item['entity_id'],
                    'revision' => $item['revision'],
                    'item_json' => $item['item'],
                ]);
            }

            $this->db->commit();
            return [
                'session_id' => $sessionId,
                'snapshot_token' => $token,
                'workspace_id' => $workspaceId,
                'snapshot_sequence' => (int) $syncState['last_sequence'],
                'retained_floor' => (int) $syncState['min_retained_sequence'],
                'item_count' => count($items),
                'page_size' => $pageSize,
                'expires_in_seconds' => 1800,
            ];
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $error;
        }
    }

    /** @return array<string, mixed> */
    public function snapshotPage(
        Principal $principal,
        string $sessionId,
        string $token,
        int $pageIndex
    ): array {
        $sessionId = self::uuid($sessionId) ?? throw new RuntimeException('invalid_snapshot_session');
        if ($pageIndex < 0 || $pageIndex > 10000 || !preg_match('/^[a-f0-9]{64}$/D', $token)) {
            throw new RuntimeException('invalid_snapshot_page');
        }
        $this->db->beginTransaction();
        try {
        $this->assertPrincipalActive($principal);
        $query = $this->db->prepare(
            'SELECT * FROM sync_snapshot_sessions WHERE id = :id FOR UPDATE'
        );
        $query->execute(['id' => $sessionId]);
        $session = $query->fetch();
        if (!is_array($session)
            || !hash_equals((string) $session['token_hash'], hash('sha256', $token))
            || $session['user_id'] !== $principal->userId
            || $session['device_id'] !== $principal->deviceId) {
            throw new RuntimeException('invalid_snapshot_session');
        }
        $this->assertMembership($principal, (string) $session['workspace_id']);
        if ($session['status'] !== 'active') {
            throw new RuntimeException('snapshot_session_inactive');
        }
        if (strtotime((string) $session['expires_at'] . ' UTC') <= time()) {
            $this->db->prepare(
                "UPDATE sync_snapshot_sessions SET status = 'expired' WHERE id = :id AND status = 'active'"
            )->execute(['id' => $sessionId]);
            $this->db->commit();
            throw new RuntimeException('snapshot_expired');
        }

        $nextPage = (int) $session['next_page_index'];
        if ($pageIndex > $nextPage) {
            throw new RuntimeException('invalid_snapshot_page');
        }
        $pageSize = (int) $session['page_size'];
        $offset = $pageIndex * $pageSize;
        $itemsQuery = $this->db->prepare(
            'SELECT item_json FROM sync_snapshot_items
             WHERE session_id = :session_id ORDER BY ordinal ASC LIMIT ' . $pageSize . ' OFFSET ' . $offset
        );
        $itemsQuery->execute(['session_id' => $sessionId]);
        $items = [];
        foreach ($itemsQuery->fetchAll() as $row) {
            $items[] = json_decode((string) $row['item_json'], true, 512, JSON_THROW_ON_ERROR);
        }
        $itemCount = (int) $session['item_count'];
        $pageCount = (int) ceil($itemCount / $pageSize);
        if ($pageIndex >= max(1, $pageCount)) {
            throw new RuntimeException('invalid_snapshot_page');
        }
        $encodedItems = array_map(static fn (array $item): string => self::encodeCanonical($item), $items);
        if ($pageIndex === $nextPage) {
            $this->db->prepare(
                'UPDATE sync_snapshot_sessions SET next_page_index = :next_page WHERE id = :id'
            )->execute(['next_page' => $pageIndex + 1, 'id' => $sessionId]);
        }
        $this->db->commit();
        return [
            'session_id' => $sessionId,
            'workspace_id' => (string) $session['workspace_id'],
            'snapshot_sequence' => (int) $session['snapshot_sequence'],
            'page_index' => $pageIndex,
            'next_page' => $pageIndex + 1,
            'done' => $pageIndex + 1 >= max(1, $pageCount),
            'item_count' => $itemCount,
            'page_count' => max(1, $pageCount),
            'page_digest' => hash('sha256', implode("\n", $encodedItems)),
            'items' => $items,
        ];
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $error;
        }
    }

    /** @return array<string, mixed> */
    public function finishSnapshot(Principal $principal, string $sessionId, string $token, bool $abort = false): array
    {
        $sessionId = self::uuid($sessionId) ?? throw new RuntimeException('invalid_snapshot_session');
        if (!preg_match('/^[a-f0-9]{64}$/D', $token)) {
            throw new RuntimeException('invalid_snapshot_session');
        }
        $this->db->beginTransaction();
        try {
            $this->assertPrincipalActive($principal);
            $query = $this->db->prepare(
                'SELECT * FROM sync_snapshot_sessions WHERE id = :id FOR UPDATE'
            );
            $query->execute(['id' => $sessionId]);
            $session = $query->fetch();
            if (!is_array($session)
                || !hash_equals((string) $session['token_hash'], hash('sha256', $token))
                || $session['user_id'] !== $principal->userId
                || $session['device_id'] !== $principal->deviceId) {
                throw new RuntimeException('invalid_snapshot_session');
            }
            $this->assertMembership($principal, (string) $session['workspace_id']);
            $target = $abort ? 'aborted' : 'completed';
            if ($session['status'] === $target) {
                $this->db->commit();
                return ['session_id' => $sessionId, 'status' => $target];
            }
            if ($session['status'] !== 'active') {
                throw new RuntimeException('snapshot_session_inactive');
            }
            $pageCount = max(1, (int) ceil((int) $session['item_count'] / (int) $session['page_size']));
            if (!$abort && (int) $session['next_page_index'] < $pageCount) {
                throw new RuntimeException('snapshot_incomplete');
            }
            if (!$abort && strtotime((string) $session['expires_at'] . ' UTC') <= time()) {
                $this->db->prepare(
                    "UPDATE sync_snapshot_sessions SET status = 'expired' WHERE id = :id"
                )->execute(['id' => $sessionId]);
                $this->db->commit();
                throw new RuntimeException('snapshot_expired');
            }
            $this->db->prepare(
                'UPDATE sync_snapshot_sessions SET status = :status, completed_at = UTC_TIMESTAMP(6)
                 WHERE id = :id'
            )->execute(['status' => $target, 'id' => $sessionId]);
            $this->db->commit();
            return ['session_id' => $sessionId, 'status' => $target];
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $error;
        }
    }

    /**
     * Validate the versioned flat wire DTO before it can enter the shared record store.
     * Version 1 remains permissive for the legacy Notes client; version 2 requires
     * the stable identity/timestamp envelope and the entity's minimum required fields.
     *
     * @param array<string, mixed> $payload
     */
    private static function validatePayload(string $entityType, string $entityId, int $schemaVersion, array $payload): void
    {
        if ($entityType !== 'contact') {
            $allowed = self::PAYLOAD_FIELDS[$entityType] ?? null;
            if (!is_array($allowed)) {
                throw new RuntimeException('unsupported_entity_payload');
            }
            foreach (array_keys($payload) as $key) {
                if (!is_string($key) || !in_array($key, $allowed, true)) {
                    throw new RuntimeException('unknown_payload_field');
                }
            }
        }

        $nodes = 0;
        $walk = static function (mixed $value, int $depth = 0) use (&$walk, &$nodes): void {
            $nodes++;
            if ($nodes > 10000 || $depth > 16) {
                throw new RuntimeException('payload_complexity_exceeded');
            }
            if (is_string($value)) {
                if (strlen($value) > 131072) {
                    throw new RuntimeException('payload_field_too_large');
                }
                return;
            }
            if (is_int($value) || is_bool($value) || $value === null) {
                return;
            }
            if (is_float($value)) {
                if (!is_finite($value)) {
                    throw new RuntimeException('invalid_payload_value');
                }
                return;
            }
            if (!is_array($value)) {
                throw new RuntimeException('invalid_payload_value');
            }
            foreach ($value as $key => $child) {
                if (!is_int($key) && (!is_string($key) || $key === '' || strlen($key) > 80)) {
                    throw new RuntimeException('invalid_payload_key');
                }
                $walk($child, $depth + 1);
            }
        };
        $walk($payload);

        if (isset($payload['id']) && self::uuid($payload['id']) !== $entityId) {
            throw new RuntimeException('payload_identity_mismatch');
        }
        foreach ($payload as $key => $value) {
            if (is_string($key) && str_ends_with($key, '_id') && $value !== null
                && self::uuid($value) === null) {
                throw new RuntimeException('invalid_payload_reference');
            }
        }

        $stringFields = [
            'kind', 'name', 'full_name', 'title', 'content', 'body', 'description', 'mobile', 'phone',
            'phone2', 'business', 'business_name', 'city', 'instagram', 'whatsapp', 'email', 'notes',
            'requested_service', 'status', 'priority', 'progress_mode', 'direction', 'type', 'date',
            'due_date', 'due_time', 'start_date', 'end_date', 'deadline', 'first_due_date', 'next_due_date',
            'initial_contact_date', 'last_contact_date', 'completed_at', 'archived_at', 'cancelled_at',
            'converted_at', 'resolved_on', 'created_at', 'updated_at', 'deleted_at', 'channel', 'summary',
            'reason', 'result', 'counterparty', 'counterparty_name', 'reference_number', 'frequency',
            'recurrence', 'unit', 'url', 'what_it_does', 'pricing_type', 'price_notes', 'color', 'goal',
            'result_notes', 'entity_type', 'time', 'snoozed_until', 'repeat',
        ];
        foreach ($stringFields as $field) {
            if (array_key_exists($field, $payload) && $payload[$field] !== null && !is_string($payload[$field])) {
                throw new RuntimeException('invalid_payload_field_type');
            }
        }
        $booleanFields = ['archived', 'is_active', 'pinned', 'favorite'];
        foreach ($booleanFields as $field) {
            if (array_key_exists($field, $payload) && !is_bool($payload[$field])) {
                throw new RuntimeException('invalid_payload_field_type');
            }
        }
        $arrayFields = ['tags', 'links', 'attachments'];
        foreach ($arrayFields as $field) {
            if (array_key_exists($field, $payload) && !is_array($payload[$field])) {
                throw new RuntimeException('invalid_payload_field_type');
            }
        }
        $numericFields = [
            'amount', 'opening_balance', 'budget', 'contract_value', 'estimated_value',
            'potential_cost', 'potential_revenue', 'total_amount', 'target_value', 'current_value',
            'rating', 'progress', 'order', 'count', 'interval_days', 'estimate_minutes',
            'offset_days', 'seq',
        ];
        foreach ($numericFields as $field) {
            if (array_key_exists($field, $payload) && $payload[$field] !== null
                && (!is_int($payload[$field]) && !is_float($payload[$field]) || !is_finite((float) $payload[$field]))) {
                throw new RuntimeException('invalid_payload_field_type');
            }
        }

        if ($schemaVersion === 2) {
            $required = [
                'category' => ['id', 'kind', 'name', 'created_at', 'updated_at'],
                'account' => ['id', 'name', 'type', 'opening_balance', 'is_active', 'created_at', 'updated_at'],
                'customer' => ['id', 'full_name', 'created_at', 'updated_at'],
                'lead' => ['id', 'name', 'status', 'created_at', 'updated_at'],
                'project' => ['id', 'name', 'status', 'created_at', 'updated_at'],
                'idea' => ['id', 'title', 'status', 'created_at', 'updated_at'],
                'task' => ['id', 'title', 'status', 'created_at', 'updated_at'],
                'note' => ['id', 'title', 'content', 'tags', 'pinned', 'created_at', 'updated_at'],
                'interaction' => ['id', 'date', 'channel', 'summary', 'created_at', 'updated_at'],
                'follow_up' => ['id', 'due_date', 'status', 'created_at', 'updated_at'],
                'reminder' => ['id', 'title', 'date', 'status', 'created_at', 'updated_at'],
                'obligation' => ['id', 'direction', 'counterparty_name', 'amount', 'created_at', 'updated_at'],
                'installment_plan' => ['id', 'direction', 'title', 'total_amount', 'count', 'first_due_date', 'created_at', 'updated_at'],
                'installment' => ['id', 'plan_id', 'seq', 'amount', 'due_date', 'created_at', 'updated_at'],
                'transaction' => ['id', 'type', 'amount', 'date', 'account_id', 'created_at', 'updated_at'],
                'channel' => ['id', 'name', 'is_active', 'created_at', 'updated_at'],
                'campaign' => ['id', 'name', 'status', 'created_at', 'updated_at'],
                'growth_activity' => ['id', 'title', 'frequency', 'next_due_date', 'created_at', 'updated_at'],
                'growth_occurrence' => ['id', 'activity_id', 'due_date', 'status', 'resolved_on', 'created_at', 'updated_at'],
                'growth_goal' => ['id', 'title', 'target_value', 'current_value', 'status', 'created_at', 'updated_at'],
                'ai_tool' => ['id', 'name', 'url', 'pricing_type', 'created_at', 'updated_at'],
            ];
            foreach ($required[$entityType] ?? [] as $field) {
                if (!array_key_exists($field, $payload)) {
                    throw new RuntimeException('missing_payload_field');
                }
            }
            if (!isset($payload['id']) || self::uuid($payload['id']) !== $entityId) {
                throw new RuntimeException('payload_identity_mismatch');
            }
            if ($entityType === 'interaction' && empty($payload['customer_id']) && empty($payload['lead_id'])) {
                throw new RuntimeException('missing_payload_relationship');
            }
            if ($entityType === 'follow_up' && empty($payload['customer_id']) && empty($payload['lead_id'])) {
                throw new RuntimeException('missing_payload_relationship');
            }
        }
    }


    /**
     * Reject cross-Workspace or dangling foreign references before accepting a
     * canonical record. Missing parents are retryable because their Outbox
     * operations may still be in flight on another device.
     *
     * @param array<string, mixed> $payload
     */
    private static function assertReferencesExist(PDO $db, string $workspaceId, string $entityType, array $payload): void
    {
        $relations = [
            'customer' => ['type_id' => 'category', 'source_channel_id' => 'channel', 'campaign_id' => 'campaign'],
            'lead' => ['source_channel_id' => 'channel', 'campaign_id' => 'campaign', 'converted_customer_id' => 'customer'],
            'project' => ['customer_id' => 'customer', 'service_type_id' => 'category'],
            'idea' => ['category_id' => 'category', 'project_id' => 'project'],
            'task' => ['project_id' => 'project', 'customer_id' => 'customer', 'category_id' => 'category', 'idea_id' => 'idea'],
            'note' => ['category_id' => 'category', 'customer_id' => 'customer', 'project_id' => 'project', 'idea_id' => 'idea'],
            'interaction' => ['customer_id' => 'customer', 'lead_id' => 'lead'],
            'follow_up' => ['customer_id' => 'customer', 'lead_id' => 'lead'],
            'obligation' => ['customer_id' => 'customer', 'project_id' => 'project'],
            'installment_plan' => ['customer_id' => 'customer', 'project_id' => 'project'],
            'installment' => ['plan_id' => 'installment_plan'],
            'transaction' => [
                'account_id' => 'account', 'to_account_id' => 'account', 'category_id' => 'category',
                'customer_id' => 'customer', 'project_id' => 'project', 'campaign_id' => 'campaign',
                'obligation_id' => 'obligation', 'installment_id' => 'installment',
            ],
            'campaign' => ['channel_id' => 'channel'],
            'growth_activity' => ['category_id' => 'category'],
            'growth_occurrence' => ['activity_id' => 'growth_activity'],
            'ai_tool' => ['category_id' => 'category'],
        ];
        $references = $relations[$entityType] ?? [];
        if ($entityType === 'reminder' && !empty($payload['entity_id'])) {
            $reminderTypes = [
                'task' => 'task', 'project' => 'project', 'obligation' => 'obligation',
                'installment_plan' => 'installment_plan', 'follow_up' => 'follow_up',
                'customer' => 'customer', 'lead' => 'lead', 'growth' => 'growth_activity',
            ];
            $targetType = is_string($payload['entity_type'] ?? null)
                ? ($reminderTypes[$payload['entity_type']] ?? null) : null;
            if ($targetType === null) {
                throw new RuntimeException('invalid_payload_reference');
            }
            $references['entity_id'] = $targetType;
        }

        $query = $db->prepare(
            'SELECT 1 FROM sync_records
             WHERE workspace_id = :workspace_id AND entity_type = :entity_type
               AND entity_id = :entity_id LIMIT 1'
        );
        foreach ($references as $field => $targetType) {
            $id = $payload[$field] ?? null;
            if ($id === null || $id === '') {
                continue;
            }
            if (!is_string($id) || self::uuid($id) === null) {
                throw new RuntimeException('invalid_payload_reference');
            }
            $query->execute([
                'workspace_id' => $workspaceId,
                'entity_type' => $targetType,
                'entity_id' => $id,
            ]);
            if ($query->fetchColumn() === false) {
                throw new RuntimeException('sync_reference_unavailable');
            }
        }
    }

    private function assertPrincipalActive(Principal $principal): void
    {
        $query = $this->db->prepare(
            'SELECT 1 FROM auth_access_tokens a
             INNER JOIN auth_sessions s ON s.id = a.session_id
             INNER JOIN users u ON u.id = a.user_id
             INNER JOIN devices d ON d.id = a.device_id AND d.user_id = a.user_id
             WHERE a.token_hash = :token_hash AND a.session_id = :session_id
               AND a.user_id = :user_id AND a.device_id = :device_id
               AND a.revoked_at IS NULL AND a.expires_at > UTC_TIMESTAMP(6)
               AND s.revoked_at IS NULL AND s.expires_at > UTC_TIMESTAMP(6)
               AND s.user_id = a.user_id AND s.device_id = a.device_id
               AND d.revoked_at IS NULL AND u.status = \'active\'
             LIMIT 1 FOR UPDATE'
        );
        $query->execute([
            'token_hash' => $principal->accessTokenHash,
            'session_id' => $principal->sessionId,
            'user_id' => $principal->userId,
            'device_id' => $principal->deviceId,
        ]);
        if ($query->fetchColumn() === false) {
            throw new RuntimeException('unauthorized');
        }
    }

    private function assertMembership(Principal $principal, string $workspaceId): void
    {
        // Lock membership first, then the Workspace row in a stable order. A joined
        // locking read can acquire the Workspace before membership and deadlock with
        // a revocation UPDATE that owns the membership row.
        $membership = $this->db->prepare(
            'SELECT id FROM workspace_members
             WHERE workspace_id = :workspace_id AND user_id = :user_id AND status = \'active\'
             LIMIT 1 FOR UPDATE'
        );
        $membership->execute(['workspace_id' => $workspaceId, 'user_id' => $principal->userId]);
        if ($membership->fetchColumn() === false) {
            throw new RuntimeException('workspace_forbidden');
        }

        $workspace = $this->db->prepare(
            'SELECT status FROM workspaces WHERE id = :workspace_id LIMIT 1 FOR UPDATE'
        );
        $workspace->execute(['workspace_id' => $workspaceId]);
        if ($workspace->fetchColumn() !== 'active') {
            throw new RuntimeException('workspace_forbidden');
        }
    }

    /** @param array<string, mixed> $result */
    private function completeOperation(string $workspaceId, string $operationId, array $result): void
    {
        $query = $this->db->prepare(
            'UPDATE sync_operations SET status = \'completed\', result_payload = :result_payload,
             completed_at = UTC_TIMESTAMP(6)
             WHERE workspace_id = :workspace_id AND operation_id = :operation_id'
        );
        $query->execute([
            'result_payload' => self::encodeCanonical($result),
            'workspace_id' => $workspaceId,
            'operation_id' => $operationId,
        ]);
    }

    private static function uuid(mixed $value): ?string
    {
        if (!is_string($value) || !preg_match('/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iD', $value)) {
            return null;
        }
        return strtolower($value);
    }

    /** @param array<string, mixed> $value */
    private static function encodeCanonical(array $value): string
    {
        $normalize = static function (mixed $item) use (&$normalize): mixed {
            if (!is_array($item)) {
                return $item;
            }
            if (array_is_list($item)) {
                return array_map($normalize, $item);
            }
            ksort($item);
            foreach ($item as $key => $child) {
                $item[$key] = $normalize($child);
            }
            return $item;
        };

        return json_encode($normalize($value), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    }

    private static function newUuid(): string
    {
        $bytes = random_bytes(16);
        $bytes[6] = chr((ord($bytes[6]) & 0x0f) | 0x40);
        $bytes[8] = chr((ord($bytes[8]) & 0x3f) | 0x80);
        $hex = bin2hex($bytes);
        return substr($hex, 0, 8) . '-' . substr($hex, 8, 4) . '-' . substr($hex, 12, 4)
            . '-' . substr($hex, 16, 4) . '-' . substr($hex, 20);
    }
}
