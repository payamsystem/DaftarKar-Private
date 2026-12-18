-- Network-level authentication throttling and append-only security audit events.
-- Apply after migrations 001 through 005, after a database backup.
-- IP addresses are never stored in clear text; only keyed HMACs are retained.

CREATE TABLE IF NOT EXISTS auth_audit_events (
    id CHAR(36) NOT NULL,
    user_id CHAR(36) NULL,
    event_type VARCHAR(48) NOT NULL,
    outcome VARCHAR(24) NOT NULL,
    ip_hash CHAR(64) NULL,
    details_json LONGTEXT NOT NULL,
    created_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    KEY idx_auth_audit_user_time (user_id, created_at),
    KEY idx_auth_audit_event_time (event_type, created_at),
    CONSTRAINT fk_auth_audit_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
