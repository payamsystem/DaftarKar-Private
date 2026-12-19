<?php

declare(strict_types=1);

use DaftarKar\Auth\Authenticator;
use DaftarKar\Sync\SyncService;
use DaftarKar\Database\Connection;

require_once __DIR__ . '/../src/Database/Connection.php';
require_once __DIR__ . '/../src/Auth/Principal.php';
require_once __DIR__ . '/../src/Auth/Authenticator.php';
require_once __DIR__ . '/../src/Sync/SyncService.php';

if (PHP_SAPI !== 'cli' || $argc !== 5) {
    fwrite(STDERR, "CLI usage: sync-membership-lock-worker.php <pull|push> <workspace-id> <access-token> <ready-marker>\n");
    exit(2);
}

[$script, $mode, $workspaceId, $accessToken, $marker] = $argv;
try {
    $db = Connection::connect();
    $principal = (new Authenticator($db))->authenticate('Bearer ' . $accessToken);
    if ($principal === null) {
        fwrite(STDOUT, 'unauthorized');
        exit(0);
    }
    file_put_contents($marker, 'ready');
    $service = new SyncService($db);
    if ($mode === 'pull') {
        $service->pull($principal, $workspaceId, 0, 10);
    } elseif ($mode === 'push') {
        $service->push($principal, [
            'workspace_id' => $workspaceId,
            'operation_id' => 'f15e3c18-3ec1-42b6-bf5d-95b3a5d97d3a',
            'entity_id' => 'f15e3c18-3ec1-42b6-bf5d-95b3a5d97d3b',
            'entity_type' => 'note',
            'schema_version' => 1,
            'base_revision' => 0,
            'payload' => ['title' => 'concurrent membership test'],
            'deleted' => false,
        ]);
    } else {
        fwrite(STDERR, 'invalid_mode');
        exit(2);
    }
    fwrite(STDOUT, 'allowed');
} catch (RuntimeException $error) {
    fwrite(STDOUT, $error->getMessage());
} catch (Throwable $error) {
    fwrite(STDERR, $error->getMessage());
    exit(1);
}
