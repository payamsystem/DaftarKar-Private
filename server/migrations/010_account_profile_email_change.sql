-- Minimal account profile fields and pending email ownership verification.
-- Apply only after a database backup. This migration is additive.
ALTER TABLE users
    ADD COLUMN display_name VARCHAR(160) NULL AFTER email,
    ADD COLUMN pending_email VARCHAR(254) NULL AFTER display_name,
    ADD UNIQUE KEY uq_users_pending_email (pending_email);
