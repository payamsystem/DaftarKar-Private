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
    private const ENTITY_TYPES = ['note', 'task', 'contact'];
    private const MAX_PAYLOAD_BYTES = 262144;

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
            || $schemaVersion !== 1 || !is_int($baseRevision) || $baseRevision < 0
            || !is_array($payload) || !is_bool($deleted)) {
            throw new RuntimeException('invalid_command');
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

            $insertOperation = $this->db->prepare(
                'INSERT INTO sync_operations
                 (id, workspace_id, operation_id, device_id, operation_type, schema_version, status, request_hash, created_at)
                 VALUES (:id, :workspace_id, :operation_id, :device_id, \'record.upsert\', 1, \'processing\', :request_hash, UTC_TIMESTAMP(6))'
            );
            $insertOperation->execute([
                'id' => self::newUuid(),
                'workspace_id' => $workspaceId,
                'operation_id' => $operationId,
                'device_id' => $principal->deviceId,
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
                $result = ['status' => 'conflict', 'conflict_id' => $conflictId, 'server_revision' => $currentRevision];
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

    /** @return array<string, mixed> */
    public function pull(Principal $principal, string $workspaceId, int $cursor, int $limit): array
    {
        if (self::uuid($workspaceId) === null || $cursor < 0) {
            throw new RuntimeException('invalid_cursor');
        }
        $limit = max(1, min($limit, 100));
        $this->db->beginTransaction();
        try {
            $this->assertPrincipalActive($principal);
            $this->assertMembership($principal, $workspaceId);
            $stateInsert = $this->db->prepare(
                'INSERT IGNORE INTO workspace_sync_state (workspace_id, last_sequence, min_retained_sequence, updated_at)
                 VALUES (:workspace_id, 0, 1, UTC_TIMESTAMP(6))'
            );
            $stateInsert->execute(['workspace_id' => $workspaceId]);
            $stateQuery = $this->db->prepare(
                'SELECT last_sequence, min_retained_sequence FROM workspace_sync_state
                 WHERE workspace_id = :workspace_id FOR UPDATE'
            );
            $stateQuery->execute(['workspace_id' => $workspaceId]);
            $state = $stateQuery->fetch();
            if (!is_array($state)) {
                throw new RuntimeException('sync_state_unavailable');
            }
            $highWaterMark = (int) $state['last_sequence'];
            $retainedFloor = max(1, (int) $state['min_retained_sequence']);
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
            return [
                'changes' => $changes,
                'next_cursor' => $nextCursor,
                'has_more' => $hasMore,
                'min_retained_sequence' => $retainedFloor,
                'high_water_mark' => $highWaterMark,
            ];
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $error;
        }
    }

    /** @return array<string, mixed> */
    public function beginSnapshot(Principal $principal, string $workspaceId): array
    {
        if (self::uuid($workspaceId) === null) {
            throw new RuntimeException('invalid_snapshot');
        }
        $this->db->beginTransaction();
        try {
            $this->assertPrincipalActive($principal);
            $this->assertMembership($principal, $workspaceId);
            $stateInsert = $this->db->prepare(
                'INSERT IGNORE INTO workspace_sync_state (workspace_id, last_sequence, min_retained_sequence, updated_at)
                 VALUES (:workspace_id, 0, 1, UTC_TIMESTAMP(6))'
            );
            $stateInsert->execute(['workspace_id' => $workspaceId]);
            $stateQuery = $this->db->prepare(
                'SELECT last_sequence, min_retained_sequence FROM workspace_sync_state
                 WHERE workspace_id = :workspace_id FOR UPDATE'
            );
            $stateQuery->execute(['workspace_id' => $workspaceId]);
            $state = $stateQuery->fetch();
            if (!is_array($state)) {
                throw new RuntimeException('sync_state_unavailable');
            }
            $highWater = (int) $state['last_sequence'];
            $retainedFloor = max(1, (int) $state['min_retained_sequence']);

            $sizeQuery = $this->db->prepare(
                'SELECT COUNT(*) AS record_count, COALESCE(SUM(OCTET_LENGTH(payload_json)), 0) AS payload_bytes
                 FROM sync_records WHERE workspace_id = :workspace_id'
            );
            $sizeQuery->execute(['workspace_id' => $workspaceId]);
            $size = $sizeQuery->fetch();
            $recordCount = (int) ($size['record_count'] ?? 0);
            $payloadBytes = (int) ($size['payload_bytes'] ?? 0);
            if ($recordCount > 10000 || $payloadBytes > 8388608) {
                throw new RuntimeException('snapshot_too_large');
            }

            $activeQuery = $this->db->prepare(
                'SELECT COUNT(*) FROM sync_snapshot_sessions
                 WHERE workspace_id = :workspace_id AND user_id = :user_id AND device_id = :device_id
                   AND status = \'active\' AND expires_at > UTC_TIMESTAMP(6)'
            );
            $activeQuery->execute([
                'workspace_id' => $workspaceId,
                'user_id' => $principal->userId,
                'device_id' => $principal->deviceId,
            ]);
            if ((int) $activeQuery->fetchColumn() >= 3) {
                throw new RuntimeException('snapshot_limit_reached');
            }

            $snapshotToken = bin2hex(random_bytes(32));
            $tokenHash = hash('sha256', $snapshotToken);
            $insert = $this->db->prepare(
                'INSERT INTO sync_snapshot_sessions
                 (token_hash, workspace_id, user_id, device_id, high_water_sequence, min_retained_sequence,
                  record_count, status, expires_at, created_at)
                 VALUES (:token_hash, :workspace_id, :user_id, :device_id, :high_water, :retained_floor,
                         :record_count, \'active\', DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 30 MINUTE), UTC_TIMESTAMP(6))'
            );
            $insert->execute([
                'token_hash' => $tokenHash,
                'workspace_id' => $workspaceId,
                'user_id' => $principal->userId,
                'device_id' => $principal->deviceId,
                'high_water' => $highWater,
                'retained_floor' => $retainedFloor,
                'record_count' => $recordCount,
            ]);
            $copy = $this->db->prepare(
                'INSERT INTO sync_snapshot_records
                 (token_hash, entity_type, entity_id, revision, payload_json, deleted_at, updated_at)
                 SELECT :token_hash, entity_type, entity_id, revision, payload_json, deleted_at, updated_at
                 FROM sync_records WHERE workspace_id = :workspace_id'
            );
            $copy->execute(['token_hash' => $tokenHash, 'workspace_id' => $workspaceId]);
            $expiry = $this->db->prepare(
                "SELECT DATE_FORMAT(expires_at, '%Y-%m-%dT%H:%i:%sZ') FROM sync_snapshot_sessions WHERE token_hash = :token_hash"
            );
            $expiry->execute(['token_hash' => $tokenHash]);
            $expiresAt = (string) $expiry->fetchColumn();
            $this->db->commit();
            return [
                'snapshot_id' => $snapshotToken,
                'high_water_sequence' => $highWater,
                'min_retained_sequence' => $retainedFloor,
                'record_count' => $recordCount,
                'expires_at' => $expiresAt,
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
        string $workspaceId,
        string $snapshotToken,
        int $offset,
        int $limit,
    ): array {
        if (self::uuid($workspaceId) === null || !preg_match('/^[a-f0-9]{64}$/', $snapshotToken)
            || $offset < 0 || $offset > 10000) {
            throw new RuntimeException('invalid_cursor');
        }
        $tokenHash = hash('sha256', $snapshotToken);
        $limit = max(1, min($limit, 100));
        $this->db->beginTransaction();
        try {
            $this->assertPrincipalActive($principal);
            $this->assertMembership($principal, $workspaceId);
            $sessionQuery = $this->db->prepare(
                'SELECT high_water_sequence, min_retained_sequence, record_count FROM sync_snapshot_sessions
                 WHERE token_hash = :token_hash AND workspace_id = :workspace_id AND user_id = :user_id
                   AND device_id = :device_id AND status = \'active\' AND expires_at > UTC_TIMESTAMP(6) FOR UPDATE'
            );
            $sessionQuery->execute([
                'token_hash' => $tokenHash,
                'workspace_id' => $workspaceId,
                'user_id' => $principal->userId,
                'device_id' => $principal->deviceId,
            ]);
            $session = $sessionQuery->fetch();
            if (!is_array($session)) {
                throw new RuntimeException('snapshot_not_found');
            }
            $query = $this->db->prepare(
                'SELECT entity_type, entity_id, revision, payload_json, deleted_at
                 FROM sync_snapshot_records WHERE token_hash = :token_hash
                 ORDER BY entity_type ASC, entity_id ASC LIMIT ' . ($limit + 1) . ' OFFSET ' . $offset
            );
            $query->execute(['token_hash' => $tokenHash]);
            $rows = $query->fetchAll();
            $hasMore = count($rows) > $limit;
            if ($hasMore) {
                $rows = array_slice($rows, 0, $limit);
            }
            $records = [];
            foreach ($rows as $row) {
                $payload = json_decode((string) $row['payload_json'], true, 512, JSON_THROW_ON_ERROR);
                if (!is_array($payload)) {
                    throw new RuntimeException('snapshot_invalid');
                }
                $payload['deleted_at'] = $row['deleted_at'];
                $records[] = [
                    'entity_type' => (string) $row['entity_type'],
                    'entity_id' => (string) $row['entity_id'],
                    'revision' => (int) $row['revision'],
                    'deleted' => $row['deleted_at'] !== null,
                    'payload' => $payload,
                ];
            }
            $nextOffset = $offset + count($rows);
            $this->db->commit();
            return [
                'snapshot_id' => $snapshotToken,
                'high_water_sequence' => (int) $session['high_water_sequence'],
                'min_retained_sequence' => (int) $session['min_retained_sequence'],
                'record_count' => (int) $session['record_count'],
                'records' => $records,
                'next_offset' => $nextOffset,
                'has_more' => $hasMore,
            ];
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $error;
        }
    }

    /** @return array<string, mixed> */
    public function completeSnapshot(Principal $principal, string $workspaceId, string $snapshotToken): array
    {
        return $this->finishSnapshot($principal, $workspaceId, $snapshotToken, 'completed');
    }

    /** @return array<string, mixed> */
    public function abortSnapshot(Principal $principal, string $workspaceId, string $snapshotToken): array
    {
        return $this->finishSnapshot($principal, $workspaceId, $snapshotToken, 'aborted');
    }

    /** @return array<string, mixed> */
    private function finishSnapshot(Principal $principal, string $workspaceId, string $snapshotToken, string $terminalStatus): array
    {
        if (self::uuid($workspaceId) === null || !preg_match('/^[a-f0-9]{64}$/', $snapshotToken)) {
            throw new RuntimeException('invalid_snapshot');
        }
        $tokenHash = hash('sha256', $snapshotToken);
        $this->db->beginTransaction();
        try {
            $this->assertPrincipalActive($principal);
            $this->assertMembership($principal, $workspaceId);
            $sessionQuery = $this->db->prepare(
                'SELECT status FROM sync_snapshot_sessions
                 WHERE token_hash = :token_hash AND workspace_id = :workspace_id AND user_id = :user_id AND device_id = :device_id
                 FOR UPDATE'
            );
            $sessionQuery->execute([
                'token_hash' => $tokenHash,
                'workspace_id' => $workspaceId,
                'user_id' => $principal->userId,
                'device_id' => $principal->deviceId,
            ]);
            $status = $sessionQuery->fetchColumn();
            if (!is_string($status)) {
                throw new RuntimeException('snapshot_not_found');
            }
            if ($status === $terminalStatus) {
                $this->db->commit();
                return [$terminalStatus => true, 'status' => $status];
            }
            if ($status !== 'active') {
                throw new RuntimeException('snapshot_not_found');
            }
            $timestampColumn = $terminalStatus === 'completed' ? 'completed_at' : 'aborted_at';
            $update = $this->db->prepare(
                'UPDATE sync_snapshot_sessions SET status = :status, ' . $timestampColumn . ' = UTC_TIMESTAMP(6)
                 WHERE token_hash = :token_hash AND status = \'active\''
            );
            $update->execute(['status' => $terminalStatus, 'token_hash' => $tokenHash]);
            $deleteRecords = $this->db->prepare('DELETE FROM sync_snapshot_records WHERE token_hash = :token_hash');
            $deleteRecords->execute(['token_hash' => $tokenHash]);
            $this->db->commit();
            return [$terminalStatus => true, 'status' => $terminalStatus];
        } catch (Throwable $error) {
            if ($this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $error;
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
        $query = $this->db->prepare(
            'SELECT 1 FROM workspace_members m
             INNER JOIN workspaces w ON w.id = m.workspace_id AND w.status = \'active\'
             WHERE m.workspace_id = :workspace_id AND m.user_id = :user_id AND m.status = \'active\' LIMIT 1 FOR UPDATE'
        );
        $query->execute(['workspace_id' => $workspaceId, 'user_id' => $principal->userId]);
        if ($query->fetchColumn() === false) {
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
