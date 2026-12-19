<?php

declare(strict_types=1);

use DaftarKar\\Database\\Connection;

require_once __DIR__ . '/../src/Database/Connection.php';

if (PHP_SAPI !== 'cli') {
    fwrite(STDERR, "This command is CLI-only.\\n");
    exit(2);
}

$options = getopt('', ['limit:', 'json']);
$limit = isset($options['limit']) ? filter_var($options['limit'], FILTER_VALIDATE_INT) : 20;
if (!is_int($limit) || $limit < 1 || $limit > 100) {
    fwrite(STDERR, "--limit must be an integer from 1 to 100.\\n");
    exit(2);
}

try {
    $db = Connection::connect();
    // Set the next transaction read-only before beginning it. No write statements exist below.
    $db->exec('SET TRANSACTION READ ONLY');
    $db->beginTransaction();

    $candidatesQuery = $db->prepare(
        "SELECT r.id AS request_id, r.user_id, r.status, r.grace_period_days,
                r.confirmed_at, r.scheduled_purge_at, r.created_at
         FROM account_deletion_requests r
         INNER JOIN users u ON u.id = r.user_id
         WHERE r.status = 'deletion_pending'
           AND u.status = 'deletion_pending'
           AND r.scheduled_purge_at IS NOT NULL
           AND r.scheduled_purge_at <= UTC_TIMESTAMP(6)
         ORDER BY r.scheduled_purge_at, r.id
         LIMIT {$limit}"
    );
    $candidatesQuery->execute();
    $candidates = $candidatesQuery->fetchAll();

    $foreignKeysQuery = $db->prepare(
        'SELECT TABLE_NAME, COLUMN_NAME
         FROM information_schema.KEY_COLUMN_USAGE
         WHERE TABLE_SCHEMA = DATABASE()
           AND REFERENCED_TABLE_SCHEMA = DATABASE()
           AND REFERENCED_TABLE_NAME = :parent_table
           AND REFERENCED_COLUMN_NAME = :parent_column
         ORDER BY TABLE_NAME, COLUMN_NAME'
    );
    $foreignKeysQuery->execute([
        'parent_table' => 'users',
        'parent_column' => 'id',
    ]);
    $userReferences = $foreignKeysQuery->fetchAll();

    $reports = [];
    foreach ($candidates as $candidate) {
        $userId = (string) $candidate['user_id'];
        $references = [];
        foreach ($userReferences as $reference) {
            $table = (string) $reference['TABLE_NAME'];
            $column = (string) $reference['COLUMN_NAME'];
            if (!preg_match('/^[A-Za-z0-9_]+$/', $table) || !preg_match('/^[A-Za-z0-9_]+$/', $column)) {
                throw new RuntimeException('Unexpected database identifier in foreign-key metadata.');
            }
            $countQuery = $db->prepare(
                'SELECT COUNT(*) FROM `' . $table . '` WHERE `' . $column . '` = :user_id'
            );
            $countQuery->execute(['user_id' => $userId]);
            $references[$table . '.' . $column] = (int) $countQuery->fetchColumn();
        }

        $workspaceQuery = $db->prepare(
            "SELECT
                COUNT(DISTINCT CASE WHEN w.owner_user_id = :owner_id THEN w.id END) AS owned_workspaces,
                COUNT(DISTINCT CASE WHEN w.owner_user_id <> :member_owner THEN w.id END) AS shared_memberships,
                COUNT(DISTINCT CASE
                    WHEN w.owner_user_id = :shared_owner
                     AND EXISTS (
                        SELECT 1 FROM workspace_members other_member
                        WHERE other_member.workspace_id = w.id
                          AND other_member.user_id <> :other_user
                          AND other_member.status = 'active'
                     )
                    THEN w.id END) AS owned_workspaces_with_other_members
             FROM workspace_members m
             INNER JOIN workspaces w ON w.id = m.workspace_id
             WHERE m.user_id = :member_user
               AND m.status = 'active'
               AND w.status = 'active'"
        );
        $workspaceQuery->execute([
            'owner_id' => $userId,
            'member_owner' => $userId,
            'shared_owner' => $userId,
            'other_user' => $userId,
            'member_user' => $userId,
        ]);
        $workspaces = $workspaceQuery->fetch() ?: [];

        $deviceSyncQuery = $db->prepare(
            'SELECT COUNT(DISTINCT d.id)
             FROM devices d
             INNER JOIN sync_operations o ON o.device_id = d.id
             WHERE d.user_id = :user_id'
        );
        $deviceSyncQuery->execute(['user_id' => $userId]);
        $devicesReferencedBySync = (int) $deviceSyncQuery->fetchColumn();

        $hardBlockers = [];
        if ((int) ($workspaces['owned_workspaces_with_other_members'] ?? 0) > 0) {
            $hardBlockers[] = 'owned_workspace_has_other_active_members';
        }
        if ($devicesReferencedBySync > 0) {
            $hardBlockers[] = 'device_provenance_referenced_by_sync_operations';
        }

        $reports[] = [
            'request_id' => (string) $candidate['request_id'],
            'user_id' => $userId,
            'status' => (string) $candidate['status'],
            'grace_period_days_snapshot' => (int) $candidate['grace_period_days'],
            'confirmed_at_utc' => $candidate['confirmed_at'],
            'scheduled_purge_at_utc' => $candidate['scheduled_purge_at'],
            'workspace_summary' => [
                'owned_active_workspaces' => (int) ($workspaces['owned_workspaces'] ?? 0),
                'active_shared_memberships' => (int) ($workspaces['shared_memberships'] ?? 0),
                'owned_workspaces_with_other_active_members' => (int) ($workspaces['owned_workspaces_with_other_members'] ?? 0),
            ],
            'devices_referenced_by_sync_operations' => $devicesReferencedBySync,
            'user_foreign_key_reference_counts' => $references,
            'hard_blockers' => $hardBlockers,
            // Policy, legal-hold, backup/restore and retention gates are not implemented.
            'disposition' => 'manual_policy_review_required',
        ];
    }

    $db->commit();

    $output = [
        'report' => 'daftarkar-account-deletion-dry-run',
        'report_version' => 1,
        'generated_at_utc' => gmdate('Y-m-d\\TH:i:s\\Z'),
        'mode' => 'read_only_dry_run',
        'database_mutations' => false,
        'purge_performed' => false,
        'candidate_limit' => $limit,
        'candidate_count' => count($reports),
        'candidates' => $reports,
        'safety_note' => 'A due deletion request is not automatically eligible for purge. Policy, legal-hold, backup/restore, email-reuse and workspace disposition approvals remain mandatory.',
    ];

    $json = json_encode($output, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR);
    if (isset($options['json'])) {
        fwrite(STDOUT, $json . PHP_EOL);
    } else {
        fwrite(STDOUT, "DaftarKar account deletion dry-run (read-only)\\n");
        fwrite(STDOUT, "Due candidates: " . count($reports) . "\\n");
        foreach ($reports as $report) {
            fwrite(STDOUT, sprintf(
                "- request %s | user %s | blockers: %s | disposition: %s\\n",
                $report['request_id'],
                $report['user_id'],
                $report['hard_blockers'] === [] ? 'none detected' : implode(', ', $report['hard_blockers']),
                $report['disposition']
            ));
        }
        fwrite(STDOUT, "No records were changed or deleted. Use --json for the complete count report.\\n");
    }
} catch (Throwable $error) {
    if (isset($db) && $db instanceof PDO && $db->inTransaction()) {
        $db->rollBack();
    }
    fwrite(STDERR, 'Dry-run failed closed: ' . $error->getMessage() . PHP_EOL);
    exit(1);
}
