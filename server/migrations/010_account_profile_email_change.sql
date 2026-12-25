-- Account profile fields and pending email ownership verification.
-- Apply manually only after backup; do not rerun migrations 001-009.
ALTER TABLE users
    ADD COLUMN display_name VARCHAR(240) NULL AFTER email,
    ADD COLUMN pending_email VARCHAR(254) NULL AFTER display_name,
    ADD UNIQUE KEY uq_users_pending_email (pending_email);
