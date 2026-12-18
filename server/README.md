# DaftarKar PHP API foundation

This directory starts the cPanel-compatible backend track defined in `daftar/docs/ARCHITECTURE_SYNC.md`.

## Runtime

- PHP 8.2 or newer.
- MySQL/MariaDB with InnoDB and `utf8mb4`.
- HTTPS is required at the hosting layer.
- No long-running Node process, queue worker, WebSocket server, or SSH access is required at runtime.

## Deployment layout

Point the web document root at `server/public`. Do not expose `server/src`, `server/migrations`, or configuration files as public files. The included `.htaccess` routes API requests to the front controller and denies access to dotfiles.

## Configuration

Set these environment variables in the hosting environment:

- `DB_HOST`
- `DB_PORT` (optional; defaults to `3306`)
- `DB_NAME`
- `DB_USER`
- `DB_PASSWORD`

Alternatively, provide a complete `DB_DSN`. Never commit credentials or place them in a public PHP file.

## Current scope

The first increment is deliberately infrastructure-only:

- a small JSON front controller;
- a database connectivity health endpoint that does not reveal exception details;
- an additive identity/workspace/device/session schema migration;
- a PHP syntax and routing smoke-test entry point.

Authentication, account recovery, workspace authorization, device enrollment, sync push/pull, and production deployment are **not implemented** by this foundation. Do not connect the desktop/mobile client or expose the endpoint publicly until those controls and staging tests are complete.

## Local checks

```sh
php -l server/public/index.php
php -l server/src/Database/Connection.php
php -l server/src/Http/Response.php
php -l server/src/Http/Router.php
php server/tests/run.php
```

Apply SQL migrations only after reviewing the target database and taking a backup. Migration 001 creates new tables and does not alter or import local IndexedDB data.
