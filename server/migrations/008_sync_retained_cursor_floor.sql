-- Track the first sequence still available to Pull.
-- Keep this at 1 until a separately reviewed retention process has safely
-- pruned history and advanced the floor under a workspace-level lock.
ALTER TABLE workspace_sync_state
    ADD COLUMN min_retained_sequence BIGINT UNSIGNED NOT NULL DEFAULT 1;
