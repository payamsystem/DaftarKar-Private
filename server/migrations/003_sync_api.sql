-- Runtime support for authenticated Sync pilot.
-- Apply after 001_identity_workspace.sql and 002_sync_ledger.sql, after a backup.
-- Access tokens are opaque random bearer values; only SHA-256 hashes are stored.

CREATE TABLE IF NOT EXISTS auth_access_tokens (
    id CHAR(36) NOT NULL,
    session_id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,
    device_id CHAR(36) NOT NULL,
    token_hash CHAR(64) NOT NULL,
    expires_at DATETIME(6) NOT NULL,
    revoked_at DATETIME(6) NULL,
    created_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_auth_access_token_hash (token_hash),
    KEY idx_access_tokens_session (session_id, revoked_at),
    KEY idx_access_tokens_user_device (user_id, device_id),
    CONSTRAINT fk_access_tokens_session FOREIGN KEY (session_id)
        REFERENCES auth_sessions (id) ON DELETE RESTRICT,
    CONSTRAINT fk_access_tokens_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE RESTRICT,
    CONSTRAINT fk_access_tokens_device FOREIGN KEY (device_id)
        REFERENCES devices (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sync_records (
    workspace_id CHAR(36) NOT NULL,
    entity_type VARCHAR(24) NOT NULL,
    entity_id CHAR(36) NOT NULL,
    revision BIGINT UNSIGNED NOT NULL,
    payload_json LONGTEXT NOT NULL,
    deleted_at DATETIME(6) NULL,
    updated_at DATETIME(6) NOT NULL,
    PRIMARY KEY (workspace_id, entity_type, entity_id),
    KEY idx_sync_records_updated (workspace_id, updated_at),
    CONSTRAINT fk_sync_records_workspace FOREIGN KEY (workspace_id)
        REFERENCES workspaces (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
