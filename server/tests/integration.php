<?php

declare(strict_types=1);

use DaftarKar\Account\AccountDeletionService;
use DaftarKar\Account\AccountExportService;
use DaftarKar\Auth\AccountSecurityService;
use DaftarKar\Auth\AuditLogger;
use DaftarKar\Auth\NetworkRateLimiter;
use DaftarKar\Auth\AuthService;
use DaftarKar\Auth\Authenticator;
use DaftarKar\Auth\Principal;
use DaftarKar\Auth\WebSessionCookies;
use DaftarKar\Sync\SyncService;

require_once __DIR__ . '/../src/Account/AccountExportService.php';
require_once __DIR__ . '/../src/Account/AccountDeletionService.php';
require_once __DIR__ . '/../src/Auth/Principal.php';
require_once __DIR__ . '/../src/Auth/AuthService.php';
require_once __DIR__ . '/../src/Auth/AccountMailer.php';
require_once __DIR__ . '/../src/Auth/AccountSecurityService.php';
require_once __DIR__ . '/../src/Auth/NetworkRateLimiter.php';
require_once __DIR__ . '/../src/Auth/AuditLogger.php';
require_once __DIR__ . '/../src/Auth/Authenticator.php';
require_once __DIR__ . '/../src/Auth/WebSessionCookies.php';
require_once __DIR__ . '/../src/Sync/SyncService.php';

$dsn = getenv('DB_DSN') ?: '';
$user = getenv('DB_USER') ?: '';
$password = getenv('DB_PASSWORD') ?: '';
$db = new PDO($dsn, $user, $password, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES => false,
]);

function expect(bool $condition, string $message): void
{
    if (!$condition) {
        throw new RuntimeException('FAIL: ' . $message);
    }
}

function uuid(): string
{
    $bytes = random_bytes(16);
    $bytes[6] = chr((ord($bytes[6]) & 0x0f) | 0x40);
    $bytes[8] = chr((ord($bytes[8]) & 0x3f) | 0x80);
    $hex = bin2hex($bytes);
    return substr($hex, 0, 8) . '-' . substr($hex, 8, 4) . '-' . substr($hex, 12, 4)
        . '-' . substr($hex, 16, 4) . '-' . substr($hex, 20);
}

foreach (['001_identity_workspace.sql', '002_sync_ledger.sql', '003_sync_api.sql', '004_auth_refresh_rotation.sql', '005_account_verification_recovery.sql', '006_auth_network_limits_audit.sql', '007_account_deletion_lifecycle.sql', '008_sync_retained_cursor_floor.sql', '009_sync_snapshot_sessions.sql', '010_account_profile_email_change.sql', '011_sync_device_acknowledgements.sql'] as $migration) {
    $sql = file_get_contents(__DIR__ . '/../migrations/' . $migration);
    if (!is_string($sql)) {
        throw new RuntimeException('Cannot read migration ' . $migration);
    }
    $sql = preg_replace('/^\\s*--.*$/m', '', $sql) ?? $sql;
    foreach (array_filter(array_map('trim', explode(';', $sql))) as $statement) {
        $db->exec($statement);
    }
}

$now = gmdate('Y-m-d H:i:s');
$userId = uuid();
$workspaceId = uuid();
$deviceId = uuid();
$sessionId = uuid();
$accessToken = bin2hex(random_bytes(32));
$accessHash = hash('sha256', $accessToken);

$db->prepare('INSERT INTO users (id, email, password_hash, status, email_verified_at, created_at, updated_at)
 VALUES (?, ?, ?, \'active\', UTC_TIMESTAMP(6), UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))')
    ->execute([$userId, $userId . '@example.test', password_hash('integration-only', PASSWORD_DEFAULT)]);
$db->prepare('INSERT INTO workspaces (id, owner_user_id, name, status, created_at, updated_at)
 VALUES (?, ?, \'Integration\', \'active\', UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))')
    ->execute([$workspaceId, $userId]);
$db->prepare('INSERT INTO workspace_members (id, workspace_id, user_id, role, status, created_at, updated_at)
 VALUES (?, ?, ?, \'owner\', \'active\', UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))')
    ->execute([uuid(), $workspaceId, $userId]);
$db->prepare('INSERT INTO devices (id, user_id, device_key, platform, created_at, updated_at)
 VALUES (?, ?, ?, \'web\', UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))')
    ->execute([$deviceId, $userId, uuid()]);
$db->prepare('INSERT INTO auth_sessions (id, user_id, device_id, refresh_token_hash, expires_at, created_at, updated_at)
 VALUES (?, ?, ?, ?, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 1 DAY), UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))')
    ->execute([$sessionId, $userId, $deviceId, hash('sha256', random_bytes(32))]);
$db->prepare('INSERT INTO auth_access_tokens (id, session_id, user_id, device_id, token_hash, expires_at, created_at)
 VALUES (?, ?, ?, ?, ?, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 1 HOUR), UTC_TIMESTAMP(6))')
    ->execute([uuid(), $sessionId, $userId, $deviceId, $accessHash]);

$principal = (new Authenticator($db))->authenticate('Bearer ' . $accessToken);
expect($principal instanceof Principal, 'valid access token authenticates');
$service = new SyncService($db);
$entityId = uuid();
$create = [
    'workspace_id' => $workspaceId,
    'operation_id' => uuid(),
    'schema_version' => 1,
    'entity_type' => 'note',
    'entity_id' => $entityId,
    'base_revision' => 0,
    'deleted' => false,
    'payload' => ['title' => 'offline note', 'body' => 'hello'],
];

$first = $service->push($principal, $create);
expect($first['status'] === 'accepted' && $first['sequence'] === 1 && $first['revision'] === 1, 'first push creates revision and sequence');
$retry = $service->push($principal, $create);
expect($retry['status'] === $first['status'] && $retry['sequence'] === $first['sequence'] && $retry['revision'] === $first['revision'], 'same operation and body returns stored idempotent result');

$changedRetry = $create;
$changedRetry['payload']['body'] = 'tampered retry';
try {
    $service->push($principal, $changedRetry);
    throw new RuntimeException('FAIL: changed request must not reuse idempotency key');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'idempotency_key_reused', 'changed request is rejected');
}

$update = $create;
$update['operation_id'] = uuid();
$update['base_revision'] = 1;
$update['payload'] = ['title' => 'offline note updated'];
$second = $service->push($principal, $update);
expect($second['status'] === 'accepted' && $second['sequence'] === 2 && $second['revision'] === 2, 'second revision receives next sequence');

$accountExport = (new AccountExportService($db))->export($principal);
expect(!$db->inTransaction(), 'account export closes its consistent-read transaction');
expect(($accountExport['format'] ?? null) === 'daftarkar-account-export' && ($accountExport['format_version'] ?? null) === 1, 'account export has a versioned portable format');
expect(($accountExport['summary']['workspace_count'] ?? null) === 1 && ($accountExport['summary']['record_count'] ?? null) === 1, 'account export includes only active memberships and current workspace records');
expect(($accountExport['workspaces'][0]['records'][0]['payload']['title'] ?? null) === 'offline note updated', 'account export includes the latest synced record payload');
$exportJson = json_encode($accountExport, JSON_THROW_ON_ERROR);
expect(!str_contains($exportJson, 'access_token') && !str_contains($exportJson, 'refresh_token') && !str_contains($exportJson, 'device_key') && !str_contains($exportJson, 'token_hash'), 'account export excludes credentials and device secrets');
expect(!array_key_exists('members', $accountExport['workspaces'][0]), 'account export excludes other members personal identity data');


$stale = $create;
$stale['operation_id'] = uuid();
$stale['base_revision'] = 1;
$stale['payload'] = ['title' => 'stale offline edit'];
$conflict = $service->push($principal, $stale);
expect($conflict['status'] === 'conflict' && $conflict['server_revision'] === 2, 'stale base revision creates conflict instead of overwrite');

$conflictExport = (new AccountExportService($db))->export($principal);
expect(($conflictExport['summary']['conflict_count'] ?? null) === 1 && ($conflictExport['summary']['item_count'] ?? null) === 2, 'account export includes unresolved Sync conflict snapshots in its bounded item count');
expect(($conflictExport['workspaces'][0]['conflicts'][0]['local_payload']['title'] ?? null) === 'stale offline edit', 'account export preserves the local side of a Sync conflict');


$pageOne = $service->pull($principal, $workspaceId, 0, 1);
expect(count($pageOne['changes']) === 1 && $pageOne['next_cursor'] === 1 && $pageOne['has_more'] === true, 'pull page is ordered and bounded');
$pageTwo = $service->pull($principal, $workspaceId, $pageOne['next_cursor'], 50);
expect(count($pageTwo['changes']) === 1 && $pageTwo['next_cursor'] === 2, 'pull continues from committed cursor');
expect($pageOne['min_retained_sequence'] === 1 && $pageOne['high_water_mark'] === 2,
    'pull exposes the retained floor and workspace high-water mark');

// Simulate a future, explicitly approved retention run having removed sequence 1.
// The API must stop an older client rather than returning an apparently complete page.
$db->prepare('UPDATE workspace_sync_state SET min_retained_sequence = 2 WHERE workspace_id = ?')
    ->execute([$workspaceId]);
try {
    $service->pull($principal, $workspaceId, 0, 50);
    throw new RuntimeException('FAIL: cursor below retained floor must require resync');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'resync_required', 'stale cursor is rejected with a typed resync requirement');
}
try {
    $service->pull($principal, $workspaceId, 99, 50);
    throw new RuntimeException('FAIL: cursor ahead of high-water mark must be rejected');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'cursor_ahead', 'cursor ahead of server state is rejected');
}
$db->prepare('UPDATE workspace_sync_state SET min_retained_sequence = 1 WHERE workspace_id = ?')
    ->execute([$workspaceId]);

// Full Snapshot server materialization is immutable across later Push operations.
$secondEntity = uuid();
$secondRecord = $create;
$secondRecord['operation_id'] = uuid();
$secondRecord['entity_id'] = $secondEntity;
$secondRecord['payload'] = ['title' => 'second record'];
$secondPush = $service->push($principal, $secondRecord);
expect($secondPush['status'] === 'accepted' && $secondPush['sequence'] === 3,
    'second record is committed before snapshot creation');

$snapshot = $service->createSnapshot($principal, $workspaceId, 1);
expect($snapshot['snapshot_sequence'] === 3 && $snapshot['item_count'] === 2,
    'snapshot captures the current workspace boundary and record count');
expect(strlen($snapshot['snapshot_token']) === 64, 'snapshot returns a high-entropy one-time session token');
try {
    $service->finishSnapshot($principal, $snapshot['session_id'], $snapshot['snapshot_token']);
    throw new RuntimeException('FAIL: incomplete snapshot cannot be completed');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'snapshot_incomplete', 'server requires every page before completion');
}
try {
    $service->snapshotPage($principal, $snapshot['session_id'], $snapshot['snapshot_token'], 1);
    throw new RuntimeException('FAIL: snapshot pages cannot be skipped');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'invalid_snapshot_page', 'snapshot pagination rejects skipped pages');
}

$afterSnapshot = $update;
$afterSnapshot['operation_id'] = uuid();
$afterSnapshot['base_revision'] = 2;
$afterSnapshot['payload'] = ['title' => 'changed after snapshot'];
$fourth = $service->push($principal, $afterSnapshot);
expect($fourth['status'] === 'accepted' && $fourth['sequence'] === 4, 'push can continue after snapshot boundary');

$snapshotPageOne = $service->snapshotPage($principal, $snapshot['session_id'], $snapshot['snapshot_token'], 0);
expect($snapshotPageOne['done'] === false && $snapshotPageOne['snapshot_sequence'] === 3,
    'first snapshot page reports stable boundary and continuation');
$snapshotPageTwo = $service->snapshotPage($principal, $snapshot['session_id'], $snapshot['snapshot_token'], 1);
expect($snapshotPageTwo['done'] === true && count($snapshotPageTwo['items']) === 1,
    'last snapshot page completes the bounded page sequence');
$allSnapshotItems = array_merge($snapshotPageOne['items'], $snapshotPageTwo['items']);
$orderedKeys = array_map(
    static fn (array $item): string => $item['entity_type'] . ':' . $item['entity_id'],
    $allSnapshotItems
);
$sortedKeys = $orderedKeys;
sort($sortedKeys, SORT_STRING);
expect($orderedKeys === $sortedKeys, 'snapshot pages preserve deterministic entity ordering');
$capturedOriginal = array_values(array_filter($allSnapshotItems,
    static fn (array $item): bool => $item['entity_id'] === $entityId));
expect(count($capturedOriginal) === 1
    && $capturedOriginal[0]['revision'] === 2
    && ($capturedOriginal[0]['payload']['title'] ?? null) === 'offline note updated',
    'snapshot preserves record state as of boundary despite a later push');
$snapshotRetry = $service->snapshotPage($principal, $snapshot['session_id'], $snapshot['snapshot_token'], 0);
expect($snapshotRetry['page_digest'] === $snapshotPageOne['page_digest'],
    'repeating an earlier snapshot page returns identical content and digest');
try {
    $service->snapshotPage($principal, $snapshot['session_id'], str_repeat('0', 64), 0);
    throw new RuntimeException('FAIL: wrong snapshot token must be rejected');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'invalid_snapshot_session', 'snapshot session token is verified');
}
$replay = $service->pull($principal, $workspaceId, $snapshot['snapshot_sequence'], 50);
expect(count($replay['changes']) === 1 && $replay['changes'][0]['sequence'] === 4,
    'ordinary Pull replays changes committed after snapshot boundary');
$finishedSnapshot = $service->finishSnapshot($principal, $snapshot['session_id'], $snapshot['snapshot_token']);
expect($finishedSnapshot['status'] === 'completed', 'snapshot session completes explicitly');
try {
    $service->snapshotPage($principal, $snapshot['session_id'], $snapshot['snapshot_token'], 0);
    throw new RuntimeException('FAIL: completed snapshot must not serve more pages');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'snapshot_session_inactive', 'completed snapshot session is terminal');
}

// Operational Snapshot lifecycle: membership revocation, explicit abort and expiry fail closed.
$abortSnapshot = $service->createSnapshot($principal, $workspaceId, 50);
$aborted = $service->finishSnapshot($principal, $abortSnapshot['session_id'], $abortSnapshot['snapshot_token'], true);
expect($aborted['status'] === 'aborted', 'client can explicitly abort an active Snapshot session');
try {
    $service->snapshotPage($principal, $abortSnapshot['session_id'], $abortSnapshot['snapshot_token'], 0);
    throw new RuntimeException('FAIL: aborted Snapshot must not serve pages');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'snapshot_session_inactive', 'aborted Snapshot session is terminal');
}

$expiredSnapshot = $service->createSnapshot($principal, $workspaceId, 50);
$db->prepare('UPDATE sync_snapshot_sessions SET expires_at = DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 1 SECOND) WHERE id = ?')
    ->execute([$expiredSnapshot['session_id']]);
try {
    $service->snapshotPage($principal, $expiredSnapshot['session_id'], $expiredSnapshot['snapshot_token'], 0);
    throw new RuntimeException('FAIL: expired Snapshot must not serve pages');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'snapshot_expired', 'expired Snapshot session is rejected');
}
$expiredStatus = $db->prepare('SELECT status FROM sync_snapshot_sessions WHERE id = ?');
$expiredStatus->execute([$expiredSnapshot['session_id']]);
expect($expiredStatus->fetchColumn() === 'expired', 'expired Snapshot state is persisted');

$sharedOwnerId = uuid();
$revokedWorkspaceId = uuid();
$db->prepare("INSERT INTO users (id, email, password_hash, status, email_verified_at, created_at, updated_at)
 VALUES (?, ?, ?, 'active', UTC_TIMESTAMP(6), UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))")
    ->execute([$sharedOwnerId, $sharedOwnerId . '@snapshot-owner.example.test', password_hash('integration-only', PASSWORD_DEFAULT)]);
$db->prepare("INSERT INTO workspaces (id, owner_user_id, name, status, created_at, updated_at)
 VALUES (?, ?, 'Revocation test', 'active', UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))")
    ->execute([$revokedWorkspaceId, $sharedOwnerId]);
$membershipId = uuid();
$db->prepare("INSERT INTO workspace_members (id, workspace_id, user_id, role, status, created_at, updated_at)
 VALUES (?, ?, ?, 'editor', 'active', UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))")
    ->execute([$membershipId, $revokedWorkspaceId, $userId]);
$revokedMembershipSnapshot = $service->createSnapshot($principal, $revokedWorkspaceId, 50);
$db->prepare("UPDATE workspace_members SET status = 'revoked', updated_at = UTC_TIMESTAMP(6) WHERE id = ?")
    ->execute([$membershipId]);
try {
    $service->snapshotPage($principal, $revokedMembershipSnapshot['session_id'], $revokedMembershipSnapshot['snapshot_token'], 0);
    throw new RuntimeException('FAIL: revoked workspace member must not continue Snapshot download');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'workspace_forbidden', 'membership revocation blocks subsequent Snapshot pages');
}
try {
    $service->finishSnapshot($principal, $revokedMembershipSnapshot['session_id'], $revokedMembershipSnapshot['snapshot_token']);
    throw new RuntimeException('FAIL: revoked workspace member must not finish Snapshot');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'workspace_forbidden', 'membership revocation blocks Snapshot completion');
}
echo "PASS: Snapshot lifecycle integration (abort, expiry, membership revocation)" . PHP_EOL;

// Two-device Snapshot boundary: a second enrolled device rebuilds the same workspace and replays a later Push.
$secondDeviceId = uuid();
$secondSessionId = uuid();
$secondAccessToken = bin2hex(random_bytes(32));
$db->prepare('INSERT INTO devices (id, user_id, device_key, platform, created_at, updated_at)
 VALUES (?, ?, ?, \'web\', UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))')
    ->execute([$secondDeviceId, $userId, uuid()]);
$db->prepare('INSERT INTO auth_sessions (id, user_id, device_id, refresh_token_hash, expires_at, created_at, updated_at)
 VALUES (?, ?, ?, ?, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 1 DAY), UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))')
    ->execute([$secondSessionId, $userId, $secondDeviceId, hash('sha256', random_bytes(32))]);
$db->prepare('INSERT INTO auth_access_tokens (id, session_id, user_id, device_id, token_hash, expires_at, created_at)
 VALUES (?, ?, ?, ?, ?, DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 1 HOUR), UTC_TIMESTAMP(6))')
    ->execute([uuid(), $secondSessionId, $userId, $secondDeviceId, hash('sha256', $secondAccessToken)]);
$secondPrincipal = (new Authenticator($db))->authenticate('Bearer ' . $secondAccessToken);
expect($secondPrincipal instanceof Principal && $secondPrincipal->deviceId === $secondDeviceId,
    'second physical-device identity authenticates independently for the same user');

$twoDeviceSnapshot = $service->createSnapshot($secondPrincipal, $workspaceId, 1);
$afterBoundary = $create;
$afterBoundary['operation_id'] = uuid();
$afterBoundary['entity_id'] = uuid();
$afterBoundary['payload'] = ['title' => 'push from device one after snapshot boundary'];
$afterBoundaryPush = $service->push($principal, $afterBoundary);
expect($afterBoundaryPush['status'] === 'accepted'
    && $afterBoundaryPush['sequence'] === $twoDeviceSnapshot['snapshot_sequence'] + 1,
    'device one can push after device two captures its immutable Snapshot boundary');
$twoDevicePageOne = $service->snapshotPage($secondPrincipal, $twoDeviceSnapshot['session_id'], $twoDeviceSnapshot['snapshot_token'], 0);
$twoDevicePageTwo = $service->snapshotPage($secondPrincipal, $twoDeviceSnapshot['session_id'], $twoDeviceSnapshot['snapshot_token'], 1);
expect($twoDevicePageOne['snapshot_sequence'] === $twoDeviceSnapshot['snapshot_sequence']
    && $twoDevicePageTwo['snapshot_sequence'] === $twoDeviceSnapshot['snapshot_sequence'],
    'device two receives a stable Snapshot boundary while device one continues pushing');
$twoDeviceReplay = $service->pull($secondPrincipal, $workspaceId, $twoDeviceSnapshot['snapshot_sequence'], 50);
expect(count($twoDeviceReplay['changes']) === 1
    && $twoDeviceReplay['changes'][0]['sequence'] === $afterBoundaryPush['sequence'],
    'device two replays the later device-one Push from the Snapshot boundary');
$twoDeviceFinished = $service->finishSnapshot($secondPrincipal, $twoDeviceSnapshot['session_id'], $twoDeviceSnapshot['snapshot_token']);
expect($twoDeviceFinished['status'] === 'completed', 'second device completes its Snapshot session');
echo "PASS: two-device Snapshot boundary and cross-device Pull replay" . PHP_EOL;

// Per-device acknowledgement acceptance: each device advances independently,
// retries are idempotent, and the safe floor is the minimum registered watermark.
$deviceAHighWater = (int) $afterBoundaryPush['sequence'];
$deviceAAck = $service->acknowledgeCursor($principal, $workspaceId, $deviceAHighWater);
expect($deviceAAck['acknowledged_sequence'] === $deviceAHighWater
    && $deviceAAck['registered_devices'] === 2
    && $deviceAAck['pending_devices'] === 1
    && $deviceAAck['safe_acknowledgement_floor'] === 0,
    'device A acknowledgement does not advance device B watermark');
$deviceBAck = $service->acknowledgeCursor($secondPrincipal, $workspaceId, $deviceAHighWater);
expect($deviceBAck['acknowledged_sequence'] === $deviceAHighWater
    && $deviceBAck['registered_devices'] === 2
    && $deviceBAck['pending_devices'] === 0
    && $deviceBAck['safe_acknowledgement_floor'] === $deviceAHighWater,
    'safe acknowledgement floor advances only after both devices acknowledge');
$deviceBAckRetry = $service->acknowledgeCursor($secondPrincipal, $workspaceId, $deviceAHighWater);
expect($deviceBAckRetry['acknowledged_sequence'] === $deviceAHighWater
    && $deviceBAckRetry['safe_acknowledgement_floor'] === $deviceAHighWater,
    'repeating the same device acknowledgement is idempotent');
try {
    $service->acknowledgeCursor($secondPrincipal, $workspaceId, $deviceAHighWater - 1);
    throw new RuntimeException('FAIL: device acknowledgement regression must be rejected');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'acknowledgement_regression',
        'a device cannot move its acknowledgement watermark backwards');
}
try {
    $service->acknowledgeCursor($principal, $workspaceId, $deviceAHighWater + 1);
    throw new RuntimeException('FAIL: acknowledgement ahead of server high-water mark must be rejected');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'acknowledgement_ahead',
        'a device cannot acknowledge changes the server has not committed');
}
echo "PASS: per-device acknowledgement monotonicity and two-device safe floor" . PHP_EOL;


$bootstrapMissingId = uuid();
$beforeBootstrapPreview = [
    'records' => (int) $db->query('SELECT COUNT(*) FROM sync_records')->fetchColumn(),
    'operations' => (int) $db->query('SELECT COUNT(*) FROM sync_operations')->fetchColumn(),
    'changes' => (int) $db->query('SELECT COUNT(*) FROM sync_changes')->fetchColumn(),
];
$bootstrapPreview = $service->previewNoteBootstrap($principal, $workspaceId, [$entityId, $bootstrapMissingId]);
expect(($bootstrapPreview['mode'] ?? null) === 'read_only_preview'
    && ($bootstrapPreview['database_mutations'] ?? true) === false, 'Notes bootstrap preview declares a read-only non-mutating mode');
expect(($bootstrapPreview['requested_count'] ?? null) === 2
    && ($bootstrapPreview['existing_ids'] ?? []) === [$entityId]
    && ($bootstrapPreview['missing_ids'] ?? []) === [$bootstrapMissingId]
    && ($bootstrapPreview['existing_count'] ?? null) === 1
    && ($bootstrapPreview['missing_count'] ?? null) === 1, 'Notes bootstrap preview identifies only caller-supplied existing and missing IDs');
$afterBootstrapPreview = [
    'records' => (int) $db->query('SELECT COUNT(*) FROM sync_records')->fetchColumn(),
    'operations' => (int) $db->query('SELECT COUNT(*) FROM sync_operations')->fetchColumn(),
    'changes' => (int) $db->query('SELECT COUNT(*) FROM sync_changes')->fetchColumn(),
];
expect($afterBootstrapPreview === $beforeBootstrapPreview, 'Notes bootstrap preview does not mutate Sync records, operations, or change ledger');
expect(!array_key_exists('payload', $bootstrapPreview) && !array_key_exists('notes', $bootstrapPreview), 'Notes bootstrap preview never returns note content');

foreach ([[], [$entityId, $entityId], ['not-a-uuid']] as $invalidIds) {
    try {
        $service->previewNoteBootstrap($principal, $workspaceId, $invalidIds);
        throw new RuntimeException('FAIL: malformed Notes bootstrap preview IDs must be rejected');
    } catch (RuntimeException $error) {
        expect($error->getMessage() === 'invalid_command', 'Notes bootstrap preview rejects empty, duplicate, and malformed ID lists');
    }
}

$unsharedWorkspace = uuid();
$db->prepare('INSERT INTO workspaces (id, owner_user_id, name, status, created_at, updated_at)
 VALUES (?, ?, \'Unshared\', \'active\', UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))')
    ->execute([$unsharedWorkspace, $userId]);

try {
    $service->previewNoteBootstrap($principal, $unsharedWorkspace, [$entityId]);
    throw new RuntimeException('FAIL: non-member cannot preview Notes bootstrap for workspace');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'workspace_forbidden', 'Notes bootstrap preview enforces workspace membership');
}
$forbidden = $create;
$forbidden['workspace_id'] = $unsharedWorkspace;
$forbidden['operation_id'] = uuid();
try {
    $service->push($principal, $forbidden);
    throw new RuntimeException('FAIL: non-member cannot push to workspace');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'workspace_forbidden', 'workspace membership is enforced');
}

$db->prepare('UPDATE auth_access_tokens SET revoked_at = UTC_TIMESTAMP(6) WHERE token_hash = ?')->execute([$accessHash]);
try {
    $service->push($principal, $create);
    throw new RuntimeException('FAIL: revoked access token must not push');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'unauthorized', 'revoked token is rechecked inside transaction');
}

echo "PASS: MariaDB Sync API integration (idempotency, revisions, conflict, pull cursor, token revocation)
";


$auth = new AuthService($db, '203.0.113.10');
$authEmail = 'Auth-' . bin2hex(random_bytes(5)) . '@example.test';
$authDeviceKey = uuid();
$mailMessages = [];
$mailer = static function (string $to, string $subject, string $body) use (&$mailMessages): void {
    $mailMessages[] = ['to' => $to, 'subject' => $subject, 'body' => $body];
};
$security = new AccountSecurityService($db, $mailer, '203.0.113.10');
$registration = $auth->register([
    'email' => $authEmail,
    'password' => 'correct horse battery',
    'device_key' => $authDeviceKey,
    'platform' => 'web',
    'app_version' => 'test',
    'device_label' => 'Integration browser',
]);
expect(($registration['verification_required'] ?? false) === true && isset($registration['workspace']['id']), 'registration creates a pending account and owner workspace without a session');
$pending = $db->prepare('SELECT status, email_verified_at FROM users WHERE id = ?');
$pending->execute([$registration['user']['id']]);
$pendingRow = $pending->fetch();
expect($pendingRow['status'] === 'pending_email' && $pendingRow['email_verified_at'] === null, 'new account remains inactive until email ownership is verified');
$security->sendVerification($registration['user']['id']);
preg_match('/[a-f0-9]{64}/', $mailMessages[array_key_last($mailMessages)]['body'], $verifyMatch);
$verifyToken = $verifyMatch[0] ?? '';
expect(strlen($verifyToken) === 64, 'verification message contains a high-entropy one-time code');
$verifyHash = hash('sha256', $verifyToken);
$tokenLookup = $db->prepare("SELECT COUNT(*) FROM account_action_tokens WHERE purpose = 'email_verification' AND token_hash = ?");
$tokenLookup->execute([$verifyHash]);
expect((int) $tokenLookup->fetchColumn() === 1, 'only verification token hash is persisted');
$rawTokenLookup = $db->prepare('SELECT COUNT(*) FROM account_action_tokens WHERE token_hash = ?');
$rawTokenLookup->execute([$verifyToken]);
expect((int) $rawTokenLookup->fetchColumn() === 0, 'raw verification token is never persisted');
try {
    $auth->login(['email' => $authEmail, 'password' => 'correct horse battery', 'device_key' => $authDeviceKey, 'platform' => 'web']);
    throw new RuntimeException('FAIL: unverified account must not login');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'invalid_credentials', 'unverified account login is denied generically');
}
expect($security->verifyEmail($verifyToken) === false, 'initial registration verification does not revoke unrelated browser sessions');
expect((new Authenticator($db))->authenticate('Bearer invalid') === null, 'email verification does not create an implicit session');
try {
    $security->verifyEmail($verifyToken);
    throw new RuntimeException('FAIL: verification token replay must fail');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'invalid_or_expired_token', 'verification code is single-use');
}

for ($attempt = 0; $attempt < 5; $attempt++) {
    try {
        $auth->register([
            'email' => $authEmail,
            'password' => 'correct horse battery',
            'device_key' => uuid(),
            'platform' => 'web',
        ]);
        throw new RuntimeException('FAIL: duplicate registration must be rejected');
    } catch (RuntimeException $error) {
        expect($error->getMessage() === 'registration_unavailable', 'duplicate registration returns a generic conflict');
    }
}
try {
    $auth->register([
        'email' => $authEmail,
        'password' => 'correct horse battery',
        'device_key' => uuid(),
        'platform' => 'web',
    ]);
    throw new RuntimeException('FAIL: repeated registration attempts must be throttled');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'rate_limited', 'registration attempts are throttled');
}

$login = $auth->login([
    'email' => strtoupper($authEmail),
    'password' => 'correct horse battery',
    'device_key' => $authDeviceKey,
    'platform' => 'web',
    'app_version' => 'test',
]);
expect(isset($login['access_token'], $login['refresh_token'], $login['device_id']) && $login['device_id'] !== '', 'login normalizes email and returns the enrolled device identity');
expect(($login['user']['email'] ?? null) === strtolower($authEmail) && isset($login['workspace']['id']), 'login returns account and workspace context');
$loginPrincipal = (new Authenticator($db))->authenticate('Bearer ' . $login['access_token']);
expect($loginPrincipal instanceof Principal, 'login access token authenticates');
$rotated = $auth->refresh($login['refresh_token']);
expect(isset($rotated['access_token'], $rotated['refresh_token'], $rotated['device_id']) && $rotated['device_id'] === $login['device_id'], 'refresh rotates tokens and restores account/device context');
expect(($rotated['user']['id'] ?? null) === ($login['user']['id'] ?? null) && ($rotated['workspace']['id'] ?? null) === ($login['workspace']['id'] ?? null), 'refresh returns the same account and workspace context');
expect((new Authenticator($db))->authenticate('Bearer ' . $login['access_token']) === null, 'refresh revokes previous access token');
expect((new Authenticator($db))->authenticate('Bearer ' . $rotated['access_token']) instanceof Principal, 'rotated access token authenticates');

try {
    $auth->refresh($login['refresh_token']);
    throw new RuntimeException('FAIL: consumed refresh token reuse must be rejected');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'refresh_token_reuse_detected', 'refresh-token replay is detected');
}
expect((new Authenticator($db))->authenticate('Bearer ' . $rotated['access_token']) === null, 'refresh-token replay revokes the whole session');

foreach (['ios', 'macos'] as $unsupportedPlatform) {
    try {
        $auth->login([
            'email' => $authEmail,
            'password' => 'changed correct horse battery',
            'device_key' => uuid(),
            'platform' => $unsupportedPlatform,
        ]);
        throw new RuntimeException('FAIL: unsupported Apple platform must be rejected');
    } catch (RuntimeException $error) {
        expect($error->getMessage() === 'invalid_device', 'unsupported platform is rejected: ' . $unsupportedPlatform);
    }
}

$deviceEmail = 'device-' . bin2hex(random_bytes(5)) . '@example.test';
$deviceKey = uuid();
$deviceRegistration = $auth->register([
    'email' => $deviceEmail,
    'password' => 'another correct horse',
    'device_key' => $deviceKey,
    'platform' => 'android',
]);
$security->sendVerification($deviceRegistration['user']['id']);
preg_match('/[a-f0-9]{64}/', $mailMessages[array_key_last($mailMessages)]['body'], $deviceVerifyMatch);
$security->verifyEmail($deviceVerifyMatch[0]);
$deviceLogin = $auth->login(['email' => $deviceEmail, 'password' => 'another correct horse', 'device_key' => $deviceKey, 'platform' => 'android']);
$devicePrincipal = (new Authenticator($db))->authenticate('Bearer ' . $deviceLogin['access_token']);
expect($devicePrincipal instanceof Principal, 'second registered device authenticates');
$deviceList = $auth->listDevices($devicePrincipal);
expect(count($deviceList['devices']) === 1 && $deviceList['devices'][0]['current'] === true, 'authenticated user can list their enrolled devices');

$workspaceList = $auth->listWorkspaces($devicePrincipal);
expect(count($workspaceList['workspaces']) === 1 && $workspaceList['workspaces'][0]['id'] === $deviceLogin['workspace']['id'], 'workspace list returns only active memberships for authenticated user');
$secondWorkspaceId = uuid();
$db->prepare('INSERT INTO workspaces (id, owner_user_id, name, status, created_at, updated_at)
 VALUES (?, ?, ?, \'active\', UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))')
    ->execute([$secondWorkspaceId, $deviceLogin['user']['id'], 'Shared Workspace']);
$db->prepare('INSERT INTO workspace_members (id, workspace_id, user_id, role, status, created_at, updated_at)
 VALUES (?, ?, ?, \'editor\', \'active\', UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))')
    ->execute([uuid(), $secondWorkspaceId, $deviceLogin['user']['id']]);
$inactiveWorkspaceId = uuid();
$db->prepare('INSERT INTO workspaces (id, owner_user_id, name, status, created_at, updated_at)
 VALUES (?, ?, ?, \'active\', UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))')
    ->execute([$inactiveWorkspaceId, $deviceLogin['user']['id'], 'Inactive Membership']);
$db->prepare('INSERT INTO workspace_members (id, workspace_id, user_id, role, status, created_at, updated_at)
 VALUES (?, ?, ?, \'editor\', \'revoked\', UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))')
    ->execute([uuid(), $inactiveWorkspaceId, $deviceLogin['user']['id']]);
$workspaceList = $auth->listWorkspaces($devicePrincipal);
expect(count($workspaceList['workspaces']) === 2, 'workspace list includes all and only active memberships');
expect($workspaceList['workspaces'][1]['id'] === $secondWorkspaceId && $workspaceList['workspaces'][1]['role'] === 'editor', 'workspace list exposes the current users membership role');
expect(!in_array($inactiveWorkspaceId, array_column($workspaceList['workspaces'], 'id'), true), 'revoked workspace membership is excluded');

// Prove that in-flight Pull and Push wait for an uncommitted membership revocation.
foreach (['pull', 'push'] as $raceMode) {
    $db->prepare("UPDATE workspace_members SET status = 'active', updated_at = UTC_TIMESTAMP(6) WHERE workspace_id = ? AND user_id = ?")
        ->execute([$secondWorkspaceId, $deviceLogin['user']['id']]);

    $lockDb = new PDO($dsn, $user, $password, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
    $lockDb->beginTransaction();
    // Publish the revocation inside an uncommitted transaction before starting the worker.
    // A non-locking authorization read would still see the old active row and incorrectly proceed.
    $lockDb->prepare("UPDATE workspace_members SET status = 'revoked', updated_at = UTC_TIMESTAMP(6) WHERE workspace_id = ? AND user_id = ?")
        ->execute([$secondWorkspaceId, $deviceLogin['user']['id']]);

    $marker = tempnam(sys_get_temp_dir(), 'daftarkar-sync-lock-');
    if (!is_string($marker)) {
        $lockDb->rollBack();
        throw new RuntimeException('Cannot create Sync membership race marker.');
    }
    @unlink($marker);
    $worker = __DIR__ . '/sync-membership-lock-worker.php';
    $process = proc_open(
        [PHP_BINARY, $worker, $raceMode, $secondWorkspaceId, $deviceLogin['access_token'], $marker],
        [0 => ['pipe', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']],
        $pipes
    );
    if (!is_resource($process)) {
        $lockDb->rollBack();
        @unlink($marker);
        throw new RuntimeException('Cannot start Sync membership race worker.');
    }
    fclose($pipes[0]);

    $deadline = microtime(true) + 5;
    while (!file_exists($marker) && microtime(true) < $deadline) {
        usleep(10000);
    }
    if (!file_exists($marker)) {
        $lockDb->rollBack();
        proc_terminate($process);
        fclose($pipes[1]);
        fclose($pipes[2]);
        proc_close($process);
        @unlink($marker);
        throw new RuntimeException('Sync membership race worker did not authenticate in time.');
    }

    // The worker has authenticated and is entering Sync while revocation is uncommitted.
    // A locking authorization read must wait; after commit it must observe revoked.
    usleep(250000);
    $workerWasBlockedByMembershipRevocation = proc_get_status($process)['running'] === true;
    $lockDb->commit();

    $workerOutput = stream_get_contents($pipes[1]);
    $workerError = stream_get_contents($pipes[2]);
    fclose($pipes[1]);
    fclose($pipes[2]);
    $workerExit = proc_close($process);
    @unlink($marker);

    expect($workerWasBlockedByMembershipRevocation, 'concurrent ' . $raceMode . ' waits for uncommitted membership revocation');
    expect($workerExit === 0 && trim($workerOutput) === 'workspace_forbidden' && trim($workerError) === '',
        'membership revocation denies concurrent ' . $raceMode . ' after commit');
}


$auth->revokeDevice($devicePrincipal, $devicePrincipal->deviceId);
expect((new Authenticator($db))->authenticate('Bearer ' . $deviceLogin['access_token']) === null, 'device revocation invalidates its access token');

$limitedEmail = 'limited-' . bin2hex(random_bytes(5)) . '@example.test';
$limitedDevice = uuid();
$limitedRegistration = $auth->register([
    'email' => $limitedEmail,
    'password' => 'valid test password',
    'device_key' => $limitedDevice,
    'platform' => 'linux',
]);
$security->sendVerification($limitedRegistration['user']['id']);
preg_match('/[a-f0-9]{64}/', $mailMessages[array_key_last($mailMessages)]['body'], $limitedVerifyMatch);
$security->verifyEmail($limitedVerifyMatch[0]);
for ($attempt = 0; $attempt < 5; $attempt++) {
    try {
        $auth->login(['email' => $limitedEmail, 'password' => 'wrong password', 'device_key' => $limitedDevice, 'platform' => 'linux']);
        throw new RuntimeException('FAIL: invalid password must be rejected');
    } catch (RuntimeException $error) {
        expect($error->getMessage() === 'invalid_credentials', 'invalid credentials use a generic failure');
    }
}
try {
    $auth->login(['email' => $limitedEmail, 'password' => 'valid test password', 'device_key' => $limitedDevice, 'platform' => 'linux']);
    throw new RuntimeException('FAIL: login throttle must block after repeated failures');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'rate_limited', 'repeated login attempts are rate limited');
}


$recoveryLogin = $auth->login(['email' => $authEmail, 'password' => 'correct horse battery', 'device_key' => $authDeviceKey, 'platform' => 'web']);
$security->requestPasswordReset($authEmail);
preg_match('/[a-f0-9]{64}/', $mailMessages[array_key_last($mailMessages)]['body'], $resetMatch);
$resetToken = $resetMatch[0] ?? '';
expect(strlen($resetToken) === 64, 'password recovery sends a high-entropy one-time code');
$resetHash = hash('sha256', $resetToken);
$resetLookup = $db->prepare("SELECT COUNT(*) FROM account_action_tokens WHERE purpose = 'password_reset' AND token_hash = ?");
$resetLookup->execute([$resetHash]);
expect((int) $resetLookup->fetchColumn() === 1, 'only password recovery token hash is persisted');
$security->resetPassword($resetToken, 'new correct horse battery');
expect((new Authenticator($db))->authenticate('Bearer ' . $recoveryLogin['access_token']) === null, 'password reset revokes every existing access session');
try {
    $security->resetPassword($resetToken, 'another correct horse battery');
    throw new RuntimeException('FAIL: password reset token replay must fail');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'invalid_or_expired_token', 'password reset code is single-use');
}
$newLogin = $auth->login(['email' => $authEmail, 'password' => 'new correct horse battery', 'device_key' => $authDeviceKey, 'platform' => 'web']);
expect((new Authenticator($db))->authenticate('Bearer ' . $newLogin['access_token']) instanceof Principal, 'new password authenticates after recovery');

$passwordChangePrincipal = (new Authenticator($db))->authenticate('Bearer ' . $newLogin['access_token']);
expect($passwordChangePrincipal instanceof Principal, 'account can authenticate before password change');
try {
    $security->changePassword($passwordChangePrincipal, 'incorrect current password', 'changed correct horse battery');
    throw new RuntimeException('FAIL: password change must verify the current password');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'invalid_credentials', 'password change rejects an incorrect current password');
}
expect((new Authenticator($db))->authenticate('Bearer ' . $newLogin['access_token']) instanceof Principal, 'rejected password change leaves the current session intact');
$rejectedChangeAudit = $db->prepare("SELECT COUNT(*) FROM auth_audit_events WHERE user_id = ? AND event_type = 'auth.password_change' AND outcome = 'rejected'");
$rejectedChangeAudit->execute([$passwordChangePrincipal->userId]);
expect((int) $rejectedChangeAudit->fetchColumn() === 1, 'rejected password change is recorded in the security audit trail');
$security->changePassword($passwordChangePrincipal, 'new correct horse battery', 'changed correct horse battery');
expect((new Authenticator($db))->authenticate('Bearer ' . $newLogin['access_token']) === null, 'password change revokes all existing access sessions');
$changedLogin = $auth->login(['email' => $authEmail, 'password' => 'changed correct horse battery', 'device_key' => $authDeviceKey, 'platform' => 'web']);
expect((new Authenticator($db))->authenticate('Bearer ' . $changedLogin['access_token']) instanceof Principal, 'new password authenticates after password change');

$profilePrincipal = (new Authenticator($db))->authenticate('Bearer ' . $changedLogin['access_token']);
expect($profilePrincipal instanceof Principal, 'authenticated account can load profile');
$security->updateProfile($profilePrincipal, 'DaftarKar Test User');
$profileQuery = $db->prepare('SELECT display_name, email, pending_email FROM users WHERE id = ?');
$profileQuery->execute([$profilePrincipal->userId]);
$profileRow = $profileQuery->fetch();
expect($profileRow['display_name'] === 'DaftarKar Test User' && $profileRow['pending_email'] === null, 'profile display name updates without exposing or changing email ownership');
$profileExport = (new AccountExportService($db))->export($profilePrincipal);
expect(($profileExport['account']['display_name'] ?? null) === 'DaftarKar Test User', 'portable account export includes the display name');

$newVerifiedEmail = 'Changed-' . bin2hex(random_bytes(5)) . '@example.test';
$security->requestEmailChange($profilePrincipal, 'changed correct horse battery', $newVerifiedEmail);
$pendingEmailQuery = $db->prepare('SELECT email, pending_email FROM users WHERE id = ?');
$pendingEmailQuery->execute([$profilePrincipal->userId]);
$pendingEmailRow = $pendingEmailQuery->fetch();
expect($pendingEmailRow['email'] === strtolower($authEmail) && $pendingEmailRow['pending_email'] === strtolower($newVerifiedEmail), 'email change keeps the original address active until verification');
$emailChangeMessage = $mailMessages[array_key_last($mailMessages)];
expect($emailChangeMessage['to'] === strtolower($newVerifiedEmail), 'email change verification is sent to the proposed new address');
preg_match('/[a-f0-9]{64}/', $emailChangeMessage['body'], $emailChangeMatch);
$emailChangeToken = $emailChangeMatch[0] ?? '';
expect(strlen($emailChangeToken) === 64, 'email change message contains a one-time verification code');
$emailChangeHash = hash('sha256', $emailChangeToken);
$emailChangeTokenQuery = $db->prepare("SELECT COUNT(*) FROM account_action_tokens WHERE user_id = ? AND purpose = 'email_change' AND token_hash = ?");
$emailChangeTokenQuery->execute([$profilePrincipal->userId, $emailChangeHash]);
expect((int) $emailChangeTokenQuery->fetchColumn() === 1, 'email change stores only the token hash');
try {
    $security->requestEmailChange($profilePrincipal, 'changed correct horse battery', 'second-pending@example.test');
    throw new RuntimeException('FAIL: rapid email change request must be rate limited');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'rate_limited', 'rapid email change request is rate limited');
}
$pendingAfterRateLimit = $db->prepare('SELECT pending_email FROM users WHERE id = ?');
$pendingAfterRateLimit->execute([$profilePrincipal->userId]);
expect($pendingAfterRateLimit->fetchColumn() === strtolower($newVerifiedEmail), 'rate-limited request cannot replace the address bound to the existing token');
expect($security->verifyEmail($emailChangeToken) === true, 'email-change verification is distinguished and revokes existing sessions');
expect((new Authenticator($db))->authenticate('Bearer ' . $changedLogin['access_token']) === null, 'verified email change revokes all previous sessions');
$verifiedEmailQuery = $db->prepare('SELECT email, pending_email FROM users WHERE id = ?');
$verifiedEmailQuery->execute([$profilePrincipal->userId]);
$verifiedEmailRow = $verifiedEmailQuery->fetch();
expect($verifiedEmailRow['email'] === strtolower($newVerifiedEmail) && $verifiedEmailRow['pending_email'] === null, 'new email becomes primary only after one-time verification');
try {
    $security->verifyEmail($emailChangeToken);
    throw new RuntimeException('FAIL: email change verification token replay must fail');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'invalid_or_expired_token', 'email change verification token is single-use');
}
$authEmail = strtolower($newVerifiedEmail);
$changedLogin = $auth->login(['email' => $authEmail, 'password' => 'changed correct horse battery', 'device_key' => $authDeviceKey, 'platform' => 'web']);
expect((new Authenticator($db))->authenticate('Bearer ' . $changedLogin['access_token']) instanceof Principal, 'new email authenticates after verification');

$auditCheck = $db->prepare("SELECT COUNT(*) FROM auth_audit_events WHERE user_id = ? AND event_type = 'auth.password_change' AND outcome = 'success'");
$auditCheck->execute([$passwordChangePrincipal->userId]);
expect((int) $auditCheck->fetchColumn() === 1, 'password change is recorded in the security audit trail');

$deletionPrincipal = (new Authenticator($db))->authenticate('Bearer ' . $changedLogin['access_token']);
expect($deletionPrincipal instanceof Principal, 'active account can authenticate before deletion request');
putenv('ACCOUNT_DELETION_GRACE_DAYS');
$unconfiguredDeletion = new AccountDeletionService($db, $mailer, '203.0.113.10');
try {
    $unconfiguredDeletion->requestDeletion($deletionPrincipal, 'changed correct horse battery');
    throw new RuntimeException('FAIL: deletion lifecycle must fail closed without an approved grace period');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'deletion_policy_not_configured', 'deletion grace period has no implicit production default');
}
putenv('ACCOUNT_DELETION_GRACE_DAYS=30');

expect($deletionPrincipal instanceof Principal, 'active account can authenticate before deletion request');
$sharedMemberId = uuid();
$db->prepare("INSERT INTO users (id, email, password_hash, status, email_verified_at, created_at, updated_at) VALUES (?, ?, ?, 'active', UTC_TIMESTAMP(6), UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))")
    ->execute([$sharedMemberId, $sharedMemberId . '@example.test', password_hash('temporary member password', PASSWORD_DEFAULT)]);
$db->prepare("INSERT INTO workspace_members (id, workspace_id, user_id, role, status, created_at, updated_at) VALUES (?, ?, ?, 'member', 'active', UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))")
    ->execute([uuid(), $newLogin['workspace']['id'], $sharedMemberId]);
$deletion = new AccountDeletionService($db, $mailer, '203.0.113.10');
try {
    $deletion->requestDeletion($deletionPrincipal, 'changed correct horse battery');
    throw new RuntimeException('FAIL: shared workspace owner must not start deletion without ownership transfer');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'workspace_ownership_transfer_required', 'deletion blocks owned workspaces with other active members');
}
$db->prepare('DELETE FROM workspace_members WHERE workspace_id = ? AND user_id = ?')->execute([$newLogin['workspace']['id'], $sharedMemberId]);
$db->prepare('DELETE FROM users WHERE id = ?')->execute([$sharedMemberId]);
$deletion = new AccountDeletionService($db, $mailer, '203.0.113.10');
try {
    $deletion->requestDeletion($deletionPrincipal, 'wrong password');
    throw new RuntimeException('FAIL: deletion request must require password re-authentication');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'invalid_credentials', 'deletion request requires current password');
}
$deletion->requestDeletion($deletionPrincipal, 'changed correct horse battery');
$firstConfirmMessage = $mailMessages[array_key_last($mailMessages)];
preg_match('/[a-f0-9]{64}/', $firstConfirmMessage['body'], $firstDeleteConfirmMatch);
$firstDeleteConfirmToken = $firstDeleteConfirmMatch[0] ?? '';
expect(strlen($firstDeleteConfirmToken) === 64, 'deletion request sends a high-entropy confirmation code');
$db->prepare("UPDATE account_deletion_requests SET requested_at = DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 25 HOUR) WHERE user_id = ? AND active_slot = 1")->execute([$newLogin['user']['id']]);
$db->prepare("UPDATE account_action_tokens SET expires_at = DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 25 HOUR) WHERE user_id = ? AND purpose = 'account_delete_confirm' AND consumed_at IS NULL")->execute([$newLogin['user']['id']]);
$deletion->requestDeletion($deletionPrincipal, 'changed correct horse battery');
$oldTokenState = $db->prepare("SELECT consumed_at IS NOT NULL FROM account_action_tokens WHERE token_hash = ?");
$oldTokenState->execute([hash('sha256', $firstDeleteConfirmToken)]);
expect((int) $oldTokenState->fetchColumn() === 1, 'expired confirmation token is consumed before a new request is issued');
$confirmMessage = $mailMessages[array_key_last($mailMessages)];
preg_match('/[a-f0-9]{64}/', $confirmMessage['body'], $deleteConfirmMatch);
$deleteConfirmToken = $deleteConfirmMatch[0] ?? '';
expect(strlen($deleteConfirmToken) === 64, 'replacement deletion confirmation code is issued after expiry');
$confirmHash = hash('sha256', $deleteConfirmToken);
$confirmLookup = $db->prepare("SELECT COUNT(*) FROM account_action_tokens WHERE purpose = 'account_delete_confirm' AND token_hash = ?");
$confirmLookup->execute([$confirmHash]);
expect((int) $confirmLookup->fetchColumn() === 1, 'only deletion confirmation token hash is persisted');
$lateSharedMemberId = uuid();
$db->prepare("INSERT INTO users (id, email, password_hash, status, email_verified_at, created_at, updated_at) VALUES (?, ?, ?, 'active', UTC_TIMESTAMP(6), UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))")
    ->execute([$lateSharedMemberId, $lateSharedMemberId . '@example.test', password_hash('temporary member password', PASSWORD_DEFAULT)]);
$db->prepare("INSERT INTO workspace_members (id, workspace_id, user_id, role, status, created_at, updated_at) VALUES (?, ?, ?, 'member', 'active', UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))")
    ->execute([uuid(), $newLogin['workspace']['id'], $lateSharedMemberId]);
try {
    $deletion->confirmDeletion($deleteConfirmToken);
    throw new RuntimeException('FAIL: confirmation must recheck workspace ownership');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'workspace_ownership_transfer_required', 'confirmation blocks a workspace that became shared after request');
}
$db->prepare('DELETE FROM workspace_members WHERE workspace_id = ? AND user_id = ?')->execute([$newLogin['workspace']['id'], $lateSharedMemberId]);
$db->prepare('DELETE FROM users WHERE id = ?')->execute([$lateSharedMemberId]);
putenv('ACCOUNT_DELETION_GRACE_DAYS=7');
$deletion->confirmDeletion($deleteConfirmToken);
$cancelMessage = $mailMessages[array_key_last($mailMessages)];
preg_match('/[a-f0-9]{64}/', $cancelMessage['body'], $deleteCancelMatch);
$deleteCancelToken = $deleteCancelMatch[0] ?? '';
expect(strlen($deleteCancelToken) === 64, 'confirmed deletion sends a separate cancellation code');
$pendingDeletion = $db->prepare('SELECT status FROM users WHERE id = ?');
$pendingDeletion->execute([$newLogin['user']['id']]);
expect($pendingDeletion->fetchColumn() === 'deletion_pending', 'confirmed deletion moves account into pending state');
expect((new Authenticator($db))->authenticate('Bearer ' . $newLogin['access_token']) === null, 'confirmed deletion revokes existing access immediately');
$revokedSessions = $db->prepare('SELECT COUNT(*) FROM auth_sessions WHERE user_id = ? AND revoked_at IS NULL');
$revokedSessions->execute([$newLogin['user']['id']]);
expect((int) $revokedSessions->fetchColumn() === 0, 'confirmation revokes every active account session');
$activeDeviceRows = $db->prepare('SELECT COUNT(*) FROM devices WHERE user_id = ? AND revoked_at IS NULL');
$activeDeviceRows->execute([$newLogin['user']['id']]);
expect((int) $activeDeviceRows->fetchColumn() === 1, 'device identifiers remain enrolled but cannot authenticate while the account is deletion-pending');
$deletionSchedule = $db->prepare("SELECT status, scheduled_purge_at > DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 29 DAY) AS future_due FROM account_deletion_requests WHERE user_id = ? AND active_slot = 1");
$deletionSchedule->execute([$newLogin['user']['id']]);
$scheduleRow = $deletionSchedule->fetch();
expect($scheduleRow['status'] === 'deletion_pending' && (int) $scheduleRow['future_due'] === 1, 'deletion schedule uses the explicitly configured grace period');
$db->prepare("UPDATE account_deletion_requests SET scheduled_purge_at = DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 1 DAY) WHERE user_id = ? AND active_slot = 1")->execute([$newLogin['user']['id']]);
$deletion->cancelDeletion($deleteCancelToken);
$restored = $db->prepare('SELECT status FROM users WHERE id = ?');
$restored->execute([$newLogin['user']['id']]);
expect($restored->fetchColumn() === 'active', 'single-use cancellation restores account status');
expect((new Authenticator($db))->authenticate('Bearer ' . $newLogin['access_token']) === null, 'cancellation never resurrects previously revoked sessions');
$relogin = $auth->login(['email' => $authEmail, 'password' => 'changed correct horse battery', 'device_key' => $authDeviceKey, 'platform' => 'web']);
expect((new Authenticator($db))->authenticate('Bearer ' . $relogin['access_token']) instanceof Principal, 'account can create a fresh session after deletion cancellation');
try {
    $deletion->cancelDeletion($deleteCancelToken);
    throw new RuntimeException('FAIL: cancellation token replay must fail');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'invalid_or_expired_token', 'deletion cancellation token is single-use');
}

$security->requestPasswordReset('not-an-account@example.test');
expect(count($mailMessages) >= 4, 'unknown account recovery request does not fail or disclose account state');

$security->resendVerification($authEmail);
$networkIp = '198.51.100.77';
$networkAuth = new AuthService($db, $networkIp);
try {
    $networkAuth->login(['email' => 'unknown-network@example.test', 'password' => 'wrong password', 'device_key' => uuid(), 'platform' => 'web']);
    throw new RuntimeException('FAIL: unknown account login must fail');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'invalid_credentials', 'network login failure is generic');
}
$networkHash = hash_hmac('sha256', 'login_ip:' . $networkIp, getenv('AUTH_RATE_LIMIT_SECRET'));
$networkQuery = $db->prepare("SELECT attempts FROM auth_rate_limits WHERE scope = 'login_ip' AND subject_hash = ?");
$networkQuery->execute([$networkHash]);
expect((int) $networkQuery->fetchColumn() === 1, 'network failures are counted under an HMAC IP key');
$db->prepare("UPDATE auth_rate_limits SET attempts = 19, blocked_until = DATE_ADD(UTC_TIMESTAMP(6), INTERVAL 15 MINUTE) WHERE scope = 'login_ip' AND subject_hash = ?")->execute([$networkHash]);
try {
    $networkAuth->login(['email' => $authEmail, 'password' => 'changed correct horse battery', 'device_key' => $authDeviceKey, 'platform' => 'web']);
    throw new RuntimeException('FAIL: blocked network must be throttled');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'rate_limited', 'network-level rate limit blocks before credential processing');
}
$auditQuery = $db->prepare('SELECT event_type, outcome, ip_hash FROM auth_audit_events WHERE user_id = ?');
$auditQuery->execute([$registration['user']['id']]);
$auditRows = $auditQuery->fetchAll();
$auditEvents = array_column($auditRows, 'event_type');
expect(in_array('auth.register', $auditEvents, true), 'registration security event is audited');
expect(in_array('auth.email_verified', $auditEvents, true), 'email verification security event is audited');
expect(in_array('auth.login', $auditEvents, true), 'login security event is audited');
expect(in_array('auth.password_reset', $auditEvents, true), 'password reset security event is audited');
$expectedAuditIpHash = hash_hmac('sha256', 'audit-ip:203.0.113.10', getenv('AUTH_RATE_LIMIT_SECRET'));
expect(count(array_filter($auditRows, static fn (array $row): bool => $row['ip_hash'] === $expectedAuditIpHash)) > 0, 'audit stores only a keyed IP hash');
echo "PASS: MariaDB network rate limiting and append-only security audit integration" . PHP_EOL;
echo "PASS: MariaDB email verification and password recovery integration (pending activation, one-time hashes, session revocation)" . PHP_EOL;


putenv('APP_WEB_ORIGIN=https://app.example.test');
$_SERVER['HTTP_ORIGIN'] = 'https://app.example.test';
$_SERVER['HTTP_SEC_FETCH_SITE'] = 'same-site';
$_SERVER['HTTP_X_CSRF_TOKEN'] = str_repeat('a', 64);
$_COOKIE[WebSessionCookies::CSRF_COOKIE] = str_repeat('a', 64);
WebSessionCookies::assertCsrf();
expect(true, 'same-site subdomain request with matching double-submit CSRF token is accepted');

$_SERVER['HTTP_ORIGIN'] = 'https://attacker.example.test';
try {
    WebSessionCookies::assertCsrf();
    throw new RuntimeException('FAIL: cross-origin refresh must be rejected');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'web_origin_rejected', 'cross-origin request is rejected');
}
$_SERVER['HTTP_ORIGIN'] = 'https://app.example.test';
$_SERVER['HTTP_X_CSRF_TOKEN'] = str_repeat('b', 64);
try {
    WebSessionCookies::assertCsrf();
    throw new RuntimeException('FAIL: mismatched CSRF token must be rejected');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'csrf_rejected', 'mismatched double-submit token is rejected');
}
$_SERVER['HTTP_X_CSRF_TOKEN'] = str_repeat('a', 64);
$_SERVER['HTTP_SEC_FETCH_SITE'] = 'cross-site';
try {
    WebSessionCookies::assertCsrf();
    throw new RuntimeException('FAIL: cross-site fetch metadata must be rejected');
} catch (RuntimeException $error) {
    expect($error->getMessage() === 'web_origin_rejected', 'cross-site Fetch Metadata is rejected');
}
putenv('APP_WEB_ORIGIN');
echo "PASS: Web refresh cookie origin and CSRF integration checks" . PHP_EOL;


// Exercise the read-only account deletion audit against a due synthetic account.
$dryRunUserId = uuid();
$dryRunWorkspaceId = uuid();
$dryRunOtherUserId = uuid();
$dryRunEmail = $dryRunUserId . '@dry-run.example.test';
$db->prepare("INSERT INTO users (id, email, password_hash, status, email_verified_at, created_at, updated_at)
 VALUES (?, ?, ?, 'deletion_pending', UTC_TIMESTAMP(6), UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))")
    ->execute([$dryRunUserId, $dryRunEmail, password_hash('integration-only', PASSWORD_DEFAULT)]);
$db->prepare("INSERT INTO users (id, email, password_hash, status, email_verified_at, created_at, updated_at)
 VALUES (?, ?, ?, 'active', UTC_TIMESTAMP(6), UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))")
    ->execute([$dryRunOtherUserId, $dryRunOtherUserId . '@dry-run.example.test', password_hash('integration-only', PASSWORD_DEFAULT)]);
$db->prepare("INSERT INTO workspaces (id, owner_user_id, name, status, created_at, updated_at)
 VALUES (?, ?, 'Dry-run shared workspace', 'active', UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))")
    ->execute([$dryRunWorkspaceId, $dryRunUserId]);
$db->prepare("INSERT INTO workspace_members (id, workspace_id, user_id, role, status, created_at, updated_at)
 VALUES (?, ?, ?, 'owner', 'active', UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))")
    ->execute([uuid(), $dryRunWorkspaceId, $dryRunUserId]);
$db->prepare("INSERT INTO workspace_members (id, workspace_id, user_id, role, status, created_at, updated_at)
 VALUES (?, ?, ?, 'member', 'active', UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))")
    ->execute([uuid(), $dryRunWorkspaceId, $dryRunOtherUserId]);
$db->prepare("INSERT INTO account_deletion_requests
 (id, user_id, status, grace_period_days, active_slot, requested_at, confirmed_at, scheduled_purge_at, created_at, updated_at)
 VALUES (?, ?, 'deletion_pending', 7, 1, DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 8 DAY),
         DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 8 DAY), DATE_SUB(UTC_TIMESTAMP(6), INTERVAL 1 DAY),
         UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))")
    ->execute([uuid(), $dryRunUserId]);

$beforeDryRun = [];
foreach (['users', 'workspaces', 'workspace_members', 'account_deletion_requests', 'auth_audit_events'] as $table) {
    $beforeDryRun[$table] = (int) $db->query('SELECT COUNT(*) FROM ' . $table)->fetchColumn();
}
$command = [PHP_BINARY, __DIR__ . '/../bin/account-deletion-dry-run.php', '--json', '--limit=10'];
$descriptors = [0 => ['pipe', 'r'], 1 => ['pipe', 'w'], 2 => ['pipe', 'w']];
$process = proc_open($command, $descriptors, $pipes);
expect(is_resource($process), 'dry-run CLI process starts in the MariaDB integration environment');
fclose($pipes[0]);
$dryRunStdout = stream_get_contents($pipes[1]);
$dryRunStderr = stream_get_contents($pipes[2]);
fclose($pipes[1]);
fclose($pipes[2]);
$dryRunExit = proc_close($process);
expect($dryRunExit === 0, 'dry-run CLI exits successfully: ' . trim((string) $dryRunStderr));
$dryRunReport = json_decode((string) $dryRunStdout, true, 512, JSON_THROW_ON_ERROR);
expect(($dryRunReport['mode'] ?? null) === 'read_only_dry_run' && ($dryRunReport['database_mutations'] ?? true) === false, 'dry-run report declares a read-only non-mutating mode');
expect(($dryRunReport['candidate_count'] ?? null) === 1, 'dry-run includes only the single due synthetic candidate');
$dryRunCandidate = $dryRunReport['candidates'][0] ?? [];
expect(($dryRunCandidate['user_id'] ?? null) === $dryRunUserId, 'dry-run reports the expected candidate without selecting unrelated accounts');
expect(in_array('owned_workspace_has_other_active_members', $dryRunCandidate['hard_blockers'] ?? [], true), 'dry-run detects a shared active workspace as a hard blocker');
expect(($dryRunCandidate['disposition'] ?? null) === 'manual_policy_review_required', 'a due candidate never becomes automatically purge-authorized');
expect(!str_contains((string) $dryRunStdout, $dryRunEmail), 'dry-run output excludes the candidate email address');
$afterDryRun = [];
foreach (array_keys($beforeDryRun) as $table) {
    $afterDryRun[$table] = (int) $db->query('SELECT COUNT(*) FROM ' . $table)->fetchColumn();
}
expect($afterDryRun === $beforeDryRun, 'dry-run CLI leaves all protected table row counts unchanged');
echo "PASS: MariaDB account deletion dry-run integration (due candidate, shared-workspace blocker, redacted output, read-only invariants)" . PHP_EOL;
