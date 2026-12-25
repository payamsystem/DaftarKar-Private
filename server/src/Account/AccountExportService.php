<?php

declare(strict_types=1);

namespace DaftarKar\Account;

use DaftarKar\Auth\Principal;
use PDO;
use RuntimeException;
use JsonException;

final class AccountExportService
{
    private const MAX_WORKSPACES = 100;
    private const MAX_ITEMS = 10000;
    private const MAX_PAYLOAD_BYTES = 8 * 1024 * 1024;

    public function __construct(private readonly PDO $db)
    {
    }

    /**
     * Export the authenticated account and data in workspaces where it has
     * active membership. Credentials, sessions, tokens, audit rows, other
     * members' identity data and device secrets are deliberately excluded.
     *
     * @return array<string, mixed>
     */
    public function export(Principal $principal): array
    {
        $ownsTransaction = !$this->db->inTransaction();
        if ($ownsTransaction) {
            $this->db->exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
            $this->db->beginTransaction();
        }

        try {
            $export = $this->buildExport($principal);
            if ($ownsTransaction) {
                $this->db->commit();
            }
            return $export;
        } catch (\Throwable $error) {
            if ($ownsTransaction && $this->db->inTransaction()) {
                $this->db->rollBack();
            }
            throw $error;
        }
    }

    /** @return array<string, mixed> */
    private function buildExport(Principal $principal): array
    {
        $accountQuery = $this->db->prepare(
            'SELECT id, email, display_name, pending_email, status, email_verified_at, created_at
             FROM users
             WHERE id = :user_id AND status = \'active\' AND email_verified_at IS NOT NULL
             LIMIT 1'
        );
        $accountQuery->execute(['user_id' => $principal->userId]);
        $account = $accountQuery->fetch();
        if (!is_array($account)) {
            throw new RuntimeException('account_unavailable');
        }

        $deviceQuery = $this->db->prepare(
            'SELECT id, platform, app_version, label, last_seen_at, revoked_at, created_at
             FROM devices
             WHERE user_id = :user_id
             ORDER BY created_at, id'
        );
        $deviceQuery->execute(['user_id' => $principal->userId]);
        $devices = $deviceQuery->fetchAll();

        $workspaceQuery = $this->db->prepare(
            'SELECT w.id, w.name, w.created_at AS workspace_created_at,
                    m.role, m.created_at AS membership_created_at,
                    CASE WHEN w.owner_user_id = m.user_id THEN 1 ELSE 0 END AS is_owner
             FROM workspace_members m
             INNER JOIN workspaces w ON w.id = m.workspace_id
             WHERE m.user_id = :user_id
               AND m.status = \'active\'
               AND w.status = \'active\'
             ORDER BY w.created_at, w.id
             LIMIT ' . (self::MAX_WORKSPACES + 1)
        );
        $workspaceQuery->execute(['user_id' => $principal->userId]);
        $workspaceRows = $workspaceQuery->fetchAll();

        if (count($workspaceRows) > self::MAX_WORKSPACES) {
            throw new RuntimeException('export_limit_exceeded');
        }

        $recordQuery = $this->db->prepare(
            'SELECT entity_type, entity_id, revision, payload_json, deleted_at, updated_at
             FROM sync_records
             WHERE workspace_id = :workspace_id
             ORDER BY entity_type, entity_id'
        );

        $conflictQuery = $this->db->prepare(
            'SELECT entity_type, entity_id, base_revision, server_revision,
                    local_payload, server_snapshot, resolution_status, created_at, resolved_at
             FROM sync_conflicts
             WHERE workspace_id = :workspace_id
             ORDER BY created_at, id'
        );

        $workspaces = [];
        $recordCount = 0;
        $conflictCount = 0;
        $payloadBytes = 0;

        foreach ($workspaceRows as $workspace) {
            $recordQuery->execute(['workspace_id' => $workspace['id']]);
            $records = [];
            while ($record = $recordQuery->fetch()) {
                $recordCount++;
                $payloadBytes += strlen((string) $record['payload_json']);
                if ($recordCount + $conflictCount > self::MAX_ITEMS || $payloadBytes > self::MAX_PAYLOAD_BYTES) {
                    throw new RuntimeException('export_limit_exceeded');
                }

                try {
                    $payload = json_decode((string) $record['payload_json'], true, 64, JSON_THROW_ON_ERROR);
                } catch (JsonException) {
                    throw new RuntimeException('export_unavailable');
                }
                if (!is_array($payload)) {
                    throw new RuntimeException('export_unavailable');
                }

                $records[] = [
                    'entity_type' => (string) $record['entity_type'],
                    'entity_id' => (string) $record['entity_id'],
                    'revision' => (int) $record['revision'],
                    'payload' => $payload,
                    'deleted_at' => $record['deleted_at'],
                    'updated_at' => (string) $record['updated_at'],
                ];
            }

            $conflictQuery->execute(['workspace_id' => $workspace['id']]);
            $conflicts = [];
            while ($conflict = $conflictQuery->fetch()) {
                $conflictCount++;
                $localJson = (string) $conflict['local_payload'];
                $serverJson = (string) $conflict['server_snapshot'];
                $payloadBytes += strlen($localJson) + strlen($serverJson);
                if ($recordCount + $conflictCount > self::MAX_ITEMS || $payloadBytes > self::MAX_PAYLOAD_BYTES) {
                    throw new RuntimeException('export_limit_exceeded');
                }

                try {
                    $localPayload = json_decode($localJson, true, 64, JSON_THROW_ON_ERROR);
                    $serverSnapshot = json_decode($serverJson, true, 64, JSON_THROW_ON_ERROR);
                } catch (JsonException) {
                    throw new RuntimeException('export_unavailable');
                }
                if (!is_array($localPayload) || !is_array($serverSnapshot)) {
                    throw new RuntimeException('export_unavailable');
                }

                $conflicts[] = [
                    'entity_type' => (string) $conflict['entity_type'],
                    'entity_id' => (string) $conflict['entity_id'],
                    'base_revision' => $conflict['base_revision'] === null ? null : (int) $conflict['base_revision'],
                    'server_revision' => (int) $conflict['server_revision'],
                    'local_payload' => $localPayload,
                    'server_snapshot' => $serverSnapshot,
                    'resolution_status' => (string) $conflict['resolution_status'],
                    'created_at' => (string) $conflict['created_at'],
                    'resolved_at' => $conflict['resolved_at'],
                ];
            }

            $workspaces[] = [
                'id' => (string) $workspace['id'],
                'name' => (string) $workspace['name'],
                'role' => (string) $workspace['role'],
                'is_owner' => (bool) $workspace['is_owner'],
                'created_at' => (string) $workspace['workspace_created_at'],
                'membership_created_at' => (string) $workspace['membership_created_at'],
                'records' => $records,
                'conflicts' => $conflicts,
            ];
        }

        return [
            'format' => 'daftarkar-account-export',
            'format_version' => 1,
            'generated_at' => gmdate('Y-m-d\\TH:i:s\\Z'),
            'account' => [
                'id' => (string) $account['id'],
                'email' => (string) $account['email'],
                'display_name' => is_string($account['display_name']) ? $account['display_name'] : null,
                'pending_email' => is_string($account['pending_email']) ? $account['pending_email'] : null,
                'status' => (string) $account['status'],
                'email_verified_at' => $account['email_verified_at'],
                'created_at' => (string) $account['created_at'],
            ],
            'devices' => $devices,
            'workspaces' => $workspaces,
            'summary' => [
                'workspace_count' => count($workspaces),
                'record_count' => $recordCount,
                'conflict_count' => $conflictCount,
                'item_count' => $recordCount + $conflictCount,
            ],
            'exclusions' => [
                'authentication_credentials_and_sessions',
                'other_members_personal_identity_data',
                'security_audit_and_rate_limit_metadata',
                'sync_operation_provenance_and_internal_cursors',
                'external_or_unmanaged_attachments',
                'local_only_device_data_not_uploaded_to_sync',
            ],
        ];
    }
}
