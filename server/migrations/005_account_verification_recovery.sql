-- Email ownership verification and password recovery tokens.
-- Apply after migrations 001 through 004, after a database backup.
-- Raw tokens are never persisted; only SHA-256 token hashes are stored.

CREATE TABLE IF NOT EXISTS account_action_tokens (
    id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,
    purpose VARCHAR(32) NOT NULL,
    token_hash CHAR(64) NOT NULL,
    expires_at DATETIME(6) NOT NULL,
    consumed_at DATETIME(6) NULL,
    created_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_account_action_token_hash (token_hash),
    KEY idx_account_action_user_purpose (user_id, purpose, consumed_at, expires_at),
    CONSTRAINT fk_account_action_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE RESTRICT
 ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;\n\n-- Existing accounts must prove email ownership before using account or Sync APIs.\nUPDATE users SET status = 'pending_email' WHERE status = 'active' AND email_verified_at IS NULL;
