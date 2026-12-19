<?php

declare(strict_types=1);

use DaftarKar\Database\Connection;

require_once __DIR__ . '/../src/Database/Connection.php';

if (PHP_SAPI !== 'cli') {
    fwrite(STDERR, "This command is CLI-only.\n");
    exit(2);
}

$options = getopt('', ['limit:', 'execute', 'json']);
$limit = isset($options['limit']) ? filter_var($options['limit'], FILTER_VALIDATE_INT) : 100;
if (!is_int($limit) || $limit < 1 || $limit > 1000) {
    fwrite(STDERR, "--limit must be an integer from 1 to 1000.\n");
    exit(2);
}
$execute = array_key_exists('execute', $options);

try {
    $db = Connection::connect();
    if (!$execute) {
        $db->exec('SET TRANSACTION READ ONLY');
    }
    $db->beginTransaction();

    $candidatesQuery = $db->prepare(
        'SELECT id FROM sync_snapshot_sessions
         WHERE expires_at <= UTC_TIMESTAMP(6)
         ORDER BY expires_at ASC, id ASC
         LIMIT ' . $limit
    );
    $candidatesQuery->execute();
    $snapshotIds = array_map(static fn (array $row): string => (string) $row['id'], $candidatesQuery->fetchAll());

    $recordCount = 0;
    if ($snapshotIds !== []) {
        $placeholders = implode(',', array_fill(0, count($snapshotIds), '?'));
        $recordsQuery = $db->prepare(
            'SELECT COUNT(*) FROM sync_snapshot_records WHERE snapshot_id IN (' . $placeholders . ')'
        );
        $recordsQuery->execute($snapshotIds);
        $recordCount = (int) $recordsQuery->fetchColumn();
    }

    $deletedSessions = 0;
    if ($execute) {
        $delete = $db->prepare('DELETE FROM sync_snapshot_sessions WHERE id = ? AND expires_at <= UTC_TIMESTAMP(6)');
        foreach ($snapshotIds as $snapshotId) {
            $delete->execute([$snapshotId]);
            $deletedSessions += $delete->rowCount();
        }
    }

    $db->commit();
    $output = [
        'report' => 'daftarkar-sync-snapshot-cleanup',
        'report_version' => 1,
        'generated_at_utc' => gmdate('Y-m-d\TH:i:s\Z'),
        'mode' => $execute ? 'bounded_cleanup' : 'read_only_dry_run',
        'database_mutations' => $execute && $deletedSessions > 0,
        'limit' => $limit,
        'expired_candidates' => count($snapshotIds),
        'expired_snapshot_records' => $recordCount,
        'deleted_sessions' => $deletedSessions,
        'deleted_records' => $execute ? $recordCount : 0,
        'remaining_candidates_may_exist' => count($snapshotIds) === $limit,
    ];

    if (array_key_exists('json', $options)) {
        echo json_encode($output, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR) . PHP_EOL;
    } else {
        echo 'Mode: ' . $output['mode'] . PHP_EOL;
        echo 'Expired snapshot sessions: ' . $output['expired_candidates'] . PHP_EOL;
        echo 'Expired snapshot records: ' . $output['expired_snapshot_records'] . PHP_EOL;
        echo 'Deleted snapshot sessions: ' . $output['deleted_sessions'] . PHP_EOL;
    }
} catch (Throwable $error) {
    if (isset($db) && $db instanceof PDO && $db->inTransaction()) {
        $db->rollBack();
    }
    fwrite(STDERR, 'Sync snapshot cleanup failed: ' . $error->getMessage() . PHP_EOL);
    exit(1);
}
