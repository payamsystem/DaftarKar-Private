-- DaftarKar server-side Sync ledger.
-- Apply after 001_identity_workspace.sql and only after a database backup.
-- JSON payloads are LONGTEXT intentionally for broad MySQL/MariaDB compatibility;
-- the API must validate JSON and enforce payload-size/schema limits before inserts.
-- Sequence allocation MUST lock workspace_sync_state inside the same transaction
-- that inserts sync_changes and commits the corresponding domain mutations.

CREATE TABLE IF NOT EXISTS workspace_sync_state (
    workspace_id CHAR(36) NOT NULL,
    last_sequence BIGINT UNSIGNED NOT NULL DEFAULT 0,
    updated_at DATETIME(6) NOT NULL,
    PRIMARY KEY (workspace_id),
    CONSTRAINT fk_sync_state_workspace FOREIGN KEY (workspace_id)
        REFERENCES workspaces (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sync_operations (
    id CHAR(36) NOT NULL,
    workspace_id CHAR(36) NOT NULL,
    operation_id CHAR(36) NOT NULL,
    device_id CHAR(36) NOT NULL,
    operation_type VARCHAR(48) NOT NULL,
    schema_version SMALLINT UNSIGNED NOT NULL,
    status VARCHAR(16) NOT NULL,
    request_hash CHAR(64) NOT NULL,
    result_payload LONGTEXT NULL,
    created_at DATETIME(6) NOT NULL,
    completed_at DATETIME(6) NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_sync_operation_idempotency (workspace_id, operation_id),
    KEY idx_sync_operations_device_created (workspace_id, device_id, created_at),
    KEY idx_sync_operations_status_created (workspace_id, status, created_at),
    CONSTRAINT fk_sync_operations_workspace FOREIGN KEY (workspace_id)
        REFERENCES workspaces (id) ON DELETE RESTRICT,
    CONSTRAINT fk_sync_operations_device FOREIGN KEY (device_id)
        REFERENCES devices (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sync_changes (
    workspace_id CHAR(36) NOT NULL,
    sequence BIGINT UNSIGNED NOT NULL,
    operation_id CHAR(36) NOT NULL,
    payload_json LONGTEXT NOT NULL,
    created_at DATETIME(6) NOT NULL,
    PRIMARY KEY (workspace_id, sequence),
    UNIQUE KEY uq_sync_changes_operation (workspace_id, operation_id),
    CONSTRAINT fk_sync_changes_workspace FOREIGN KEY (workspace_id)
        REFERENCES workspaces (id) ON DELETE RESTRICT,
    CONSTRAINT fk_sync_changes_operation FOREIGN KEY (workspace_id, operation_id)
        REFERENCES sync_operations (workspace_id, operation_id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sync_conflicts (
    id CHAR(36) NOT NULL,
    workspace_id CHAR(36) NOT NULL,
    operation_id CHAR(36) NOT NULL,
    entity_type VARCHAR(48) NOT NULL,
    entity_id CHAR(36) NOT NULL,
    base_revision BIGINT UNSIGNED NULL,
    server_revision BIGINT UNSIGNED NOT NULL,
    local_payload LONGTEXT NOT NULL,
    server_snapshot LONGTEXT NOT NULL,
    resolution_status VARCHAR(16) NOT NULL DEFAULT 'open',
    created_at DATETIME(6) NOT NULL,
    resolved_at DATETIME(6) NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_sync_conflict_operation_entity (workspace_id, operation_id, entity_type, entity_id),
    KEY idx_sync_conflicts_workspace_status (workspace_id, resolution_status, created_at),
    CONSTRAINT fk_sync_conflicts_operation FOREIGN KEY (workspace_id, operation_id)
        REFERENCES sync_operations (workspace_id, operation_id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
