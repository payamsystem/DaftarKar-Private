-- Immutable, bounded server-side materialization for Full Snapshot Resync.
-- Apply after 008_sync_retained_cursor_floor.sql and only after backup/review.
CREATE TABLE IF NOT EXISTS sync_snapshot_sessions (
    id CHAR(36) NOT NULL,
    workspace_id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,
    device_id CHAR(36) NOT NULL,
    token_hash CHAR(64) NOT NULL,
    snapshot_sequence BIGINT UNSIGNED NOT NULL,
    retained_floor BIGINT UNSIGNED NOT NULL,
    status VARCHAR(16) NOT NULL DEFAULT 'active',
    item_count INT UNSIGNED NOT NULL DEFAULT 0,
    page_size SMALLINT UNSIGNED NOT NULL,
    next_page_index INT UNSIGNED NOT NULL DEFAULT 0,
    expires_at DATETIME(6) NOT NULL,
    created_at DATETIME(6) NOT NULL,
    completed_at DATETIME(6) NULL,
    PRIMARY KEY (id),
    KEY idx_snapshot_workspace_status (workspace_id, status, expires_at),
    KEY idx_snapshot_user_created (user_id, created_at),
    CONSTRAINT fk_snapshot_workspace FOREIGN KEY (workspace_id)
        REFERENCES workspaces (id) ON DELETE RESTRICT,
    CONSTRAINT fk_snapshot_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE RESTRICT,
    CONSTRAINT fk_snapshot_device FOREIGN KEY (device_id)
        REFERENCES devices (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sync_snapshot_items (
    session_id CHAR(36) NOT NULL,
    ordinal INT UNSIGNED NOT NULL,
    entity_type VARCHAR(24) NOT NULL,
    entity_id CHAR(36) NOT NULL,
    revision BIGINT UNSIGNED NOT NULL,
    item_json LONGTEXT NOT NULL,
    PRIMARY KEY (session_id, ordinal),
    UNIQUE KEY uq_snapshot_session_entity (session_id, entity_type, entity_id),
    CONSTRAINT fk_snapshot_items_session FOREIGN KEY (session_id)
        REFERENCES sync_snapshot_sessions (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
