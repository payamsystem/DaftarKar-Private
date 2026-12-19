-- Bounded, stable Sync snapshots for clients whose cursor predates retained history.
-- This migration does not prune sync_changes or schedule any production cleanup.

ALTER TABLE workspace_sync_state
    ADD COLUMN IF NOT EXISTS retained_from_sequence BIGINT UNSIGNED NOT NULL DEFAULT 1
    AFTER last_sequence;

CREATE TABLE IF NOT EXISTS sync_snapshot_sessions (
    id CHAR(36) NOT NULL,
    workspace_id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,
    device_id CHAR(36) NOT NULL,
    high_water_sequence BIGINT UNSIGNED NOT NULL,
    record_count INT UNSIGNED NOT NULL,
    expires_at DATETIME(6) NOT NULL,
    created_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    KEY idx_sync_snapshot_workspace_expiry (workspace_id, expires_at),
    KEY idx_sync_snapshot_owner_created (user_id, device_id, created_at),
    CONSTRAINT fk_sync_snapshot_workspace FOREIGN KEY (workspace_id)
        REFERENCES workspaces (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sync_snapshot_records (
    snapshot_id CHAR(36) NOT NULL,
    entity_type VARCHAR(24) NOT NULL,
    entity_id CHAR(36) NOT NULL,
    revision BIGINT UNSIGNED NOT NULL,
    payload_json LONGTEXT NOT NULL,
    deleted_at DATETIME(6) NULL,
    updated_at DATETIME(6) NOT NULL,
    PRIMARY KEY (snapshot_id, entity_type, entity_id),
    CONSTRAINT fk_sync_snapshot_records_session FOREIGN KEY (snapshot_id)
        REFERENCES sync_snapshot_sessions (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
