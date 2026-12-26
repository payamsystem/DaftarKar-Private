-- Per-device acknowledgement watermark for the append-only Workspace change log.
-- Apply only after a verified database backup and explicit owner-operated schema review.
-- This migration does not prune tombstones, sync_changes, or any user data.

CREATE TABLE IF NOT EXISTS sync_device_acknowledgements (
    workspace_id CHAR(36) NOT NULL,
    device_id CHAR(36) NOT NULL,
    acknowledged_sequence BIGINT UNSIGNED NOT NULL DEFAULT 0,
    created_at DATETIME(6) NOT NULL,
    updated_at DATETIME(6) NOT NULL,
    PRIMARY KEY (workspace_id, device_id),
    KEY idx_sync_device_ack_floor (workspace_id, acknowledged_sequence),
    CONSTRAINT fk_sync_device_ack_workspace FOREIGN KEY (workspace_id)
        REFERENCES workspaces (id) ON DELETE RESTRICT,
    CONSTRAINT fk_sync_device_ack_device FOREIGN KEY (device_id)
        REFERENCES devices (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
