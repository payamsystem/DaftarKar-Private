-- Account deletion request/confirmation/cancellation lifecycle.
-- Apply after migrations 001 through 006, only after a production backup.
-- This migration does not delete or anonymize user/workspace data.
CREATE TABLE IF NOT EXISTS account_deletion_requests (
    id CHAR(36) NOT NULL,
    user_id CHAR(36) NOT NULL,
    status VARCHAR(32) NOT NULL,
    grace_period_days SMALLINT UNSIGNED NOT NULL,
    active_slot TINYINT NULL DEFAULT 1,
    requested_at DATETIME(6) NOT NULL,
    confirmed_at DATETIME(6) NULL,
    scheduled_purge_at DATETIME(6) NULL,
    cancelled_at DATETIME(6) NULL,
    completed_at DATETIME(6) NULL,
    created_at DATETIME(6) NOT NULL,
    updated_at DATETIME(6) NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_account_deletion_active_user (user_id, active_slot),
    KEY idx_account_deletion_due (status, scheduled_purge_at),
    CONSTRAINT fk_account_deletion_user FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
