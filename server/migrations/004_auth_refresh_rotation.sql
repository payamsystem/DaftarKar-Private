-- DaftarKar authentication hardening: refresh-token rotation and login throttling.
-- Apply after 001_identity_workspace.sql through 003_sync_api.sql, after a database backup.
-- Refresh token values are never stored; only SHA-256 hashes are retained.

CREATE TABLE IF NOT EXISTS auth_refresh_tokens (
    id CHAR(36) NOT NULL,
    session_id CHAR(36) NOT NULL,
    token_hash CHAR(64) NOT NULL,
    expires_at DATETIME(6) NOT NULL,
    consumed_at DATETIME(6) NULL,
    replaced_by_token_id CHAR(36) NULL,
    created_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_auth_refresh_token_hash (token_hash),
    KEY idx_refresh_tokens_session (session_id, expires_at),
    CONSTRAINT fk_refresh_tokens_session FOREIGN KEY (session_id)
        REFERENCES auth_sessions (id) ON DELETE RESTRICT,
    CONSTRAINT fk_refresh_tokens_replacement FOREIGN KEY (replaced_by_token_id)
        REFERENCES auth_refresh_tokens (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS auth_rate_limits (
    scope VARCHAR(24) NOT NULL,
    subject_hash CHAR(64) NOT NULL,
    window_started_at DATETIME(6) NOT NULL,
    attempts SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    blocked_until DATETIME(6) NULL,
    updated_at DATETIME(6) NOT NULL,
    PRIMARY KEY (scope, subject_hash),
    KEY idx_auth_rate_limits_blocked (blocked_until)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
