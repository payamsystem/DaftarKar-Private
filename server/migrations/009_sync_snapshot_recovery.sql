-- Immutable, device-bound snapshot sessions for bounded full Sync recovery.
-- The retained cursor floor is defined by migration 008; this migration does not prune sync_changes.

CREATE TABLE IF NOT EXISTS sync_snapshot_sessions (
    token_hash CHAR(64) NOT NULL,
    workspace_id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,
    device_id CHAR(36) NOT NULL,
    high_water_sequence BIGINT UNSIGNED NOT NULL,
    min_retained_sequence BIGINT UNSIGNED NOT NULL,
    record_count INT UNSIGNED NOT NULL,
    status ENUM('active', 'completed', 'aborted', 'expired') NOT NULL DEFAULT 'active',
    expires_at DATETIME(6) NOT NULL,
    created_at DATETIME(6) NOT NULL,
    completed_at DATETIME(6) NULL,
    aborted_at DATETIME(6) NULL,
    PRIMARY KEY (token_hash),
    KEY idx_sync_snapshot_workspace_state (workspace_id, status, expires_at),
    KEY idx_sync_snapshot_owner_created (user_id, device_id, created_at),
    CONSTRAINT fk_sync_snapshot_workspace FOREIGN KEY (workspace_id)
        REFERENCES workspaces (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sync_snapshot_records (
    token_hash CHAR(64) NOT NULL,
    entity_type VARCHAR(24) NOT NULL,
    entity_id CHAR(36) NOT NULL,
    revision BIGINT UNSIGNED NOT NULL,
    payload_json LONGTEXT NOT NULL,
    deleted_at DATETIME(6) NULL,
    updated_at DATETIME(6) NOT NULL,
    PRIMARY KEY (token_hash, entity_type, entity_id),
    CONSTRAINT fk_sync_snapshot_records_session FOREIGN KEY (token_hash)
        REFERENCES sync_snapshot_sessions (token_hash) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
