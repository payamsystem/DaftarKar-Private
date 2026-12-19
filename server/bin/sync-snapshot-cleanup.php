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
        'SELECT token_hash, status FROM sync_snapshot_sessions
         WHERE (status = \'active\' AND expires_at <= UTC_TIMESTAMP(6))
            OR (status IN (\'completed\', \'aborted\', \'expired\')
                AND COALESCE(completed_at, aborted_at, expires_at) <= DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 7 DAY))
         ORDER BY expires_at ASC, token_hash ASC
         LIMIT ' . $limit
    );
    $candidatesQuery->execute();
    $candidates = $candidatesQuery->fetchAll();

    $tokenHashes = array_map(static fn (array $row): string => (string) $row['token_hash'], $candidates);
    $recordCount = 0;
    if ($tokenHashes !== []) {
        $placeholders = implode(',', array_fill(0, count($tokenHashes), '?'));
        $recordsQuery = $db->prepare(
            'SELECT COUNT(*) FROM sync_snapshot_records WHERE token_hash IN (' . $placeholders . ')'
        );
        $recordsQuery->execute($tokenHashes);
        $recordCount = (int) $recordsQuery->fetchColumn();
    }

    $markedExpired = 0;
    $deletedSessions = 0;
    $deletedRecords = 0;
    if ($execute) {
        $mark = $db->prepare(
            'UPDATE sync_snapshot_sessions SET status = \'expired\'
             WHERE token_hash = ? AND status = \'active\' AND expires_at <= UTC_TIMESTAMP(6)'
        );
        $deleteRecords = $db->prepare('DELETE FROM sync_snapshot_records WHERE token_hash = ?');
        $deleteSession = $db->prepare(
            'DELETE FROM sync_snapshot_sessions
             WHERE token_hash = ? AND status IN (\'completed\', \'aborted\', \'expired\')
               AND COALESCE(completed_at, aborted_at, expires_at) <= DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 7 DAY)'
        );
        foreach ($candidates as $candidate) {
            $tokenHash = (string) $candidate['token_hash'];
            if ($candidate['status'] === 'active') {
                $mark->execute([$tokenHash]);
                $markedExpired += $mark->rowCount();
                $deleteRecords->execute([$tokenHash]);
                $deletedRecords += $deleteRecords->rowCount();
            } else {
                $deleteSession->execute([$tokenHash]);
                $deletedSessions += $deleteSession->rowCount();
            }
        }
    }

    $db->commit();
    $output = [
        'report' => 'daftarkar-sync-snapshot-cleanup',
        'report_version' => 2,
        'generated_at_utc' => gmdate('Y-m-d\TH:i:s\Z'),
        'mode' => $execute ? 'bounded_cleanup' : 'read_only_dry_run',
        'database_mutations' => $execute && ($markedExpired > 0 || $deletedSessions > 0 || $deletedRecords > 0),
        'limit' => $limit,
        'candidates' => count($candidates),
        'candidate_snapshot_records' => $recordCount,
        'marked_expired' => $markedExpired,
        'deleted_sessions' => $deletedSessions,
        'deleted_records' => $execute ? $deletedRecords : 0,
        'terminal_metadata_retention_days' => 7,
        'remaining_candidates_may_exist' => count($candidates) === $limit,
    ];

    if (array_key_exists('json', $options)) {
        echo json_encode($output, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR) . PHP_EOL;
    } else {
        echo 'Mode: ' . $output['mode'] . PHP_EOL;
        echo 'Cleanup candidates: ' . $output['candidates'] . PHP_EOL;
        echo 'Staged snapshot records: ' . $output['candidate_snapshot_records'] . PHP_EOL;
        echo 'Marked expired: ' . $output['marked_expired'] . PHP_EOL;
        echo 'Deleted sessions: ' . $output['deleted_sessions'] . PHP_EOL;
        echo 'Deleted records: ' . $output['deleted_records'] . PHP_EOL;
    }
} catch (Throwable $error) {
    if (isset($db) && $db instanceof PDO && $db->inTransaction()) {
        $db->rollBack();
    }
    fwrite(STDERR, 'Sync snapshot cleanup failed: ' . $error->getMessage() . PHP_EOL);
    exit(1);
}
