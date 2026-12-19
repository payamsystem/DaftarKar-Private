# Security Policy

## Reporting a Vulnerability

This repository is maintained by Payam System. Prefer GitHub's **private vulnerability reporting** for this repository when enabled (repository **Security** tab → **Report a vulnerability**). If it is unavailable, contact the project owner through a private channel before sharing technical details.

Do not publish exploit details, personal data, tokens, signing material, backup contents or unredacted logs in public issues or discussions. No dedicated security-reporting email address is currently published.

## Scope

This policy covers:
- DaftarKar application source and local data handling
- Web/PWA and Tauri native integrations
- PHP REST API and MariaDB schema in the repository
- account, device, Workspace and Notes Sync functionality
- backup/export/import and account deletion lifecycle
- build, CI, dependency, signing and release configuration

## Current Security Posture

DaftarKar remains local-first and offline-first. Local use does not require account registration. Account and Notes synchronization code exists, but public Sync remains disabled by default (`VITE_ENABLE_SYNC_ACCOUNT_UI=false`). The current Android release manifest intentionally has no `INTERNET` permission, and native Tauri network access remains constrained. Do not enable network Sync or add platform network permissions until the staging, privacy, TLS, API-origin, CSP and credential-store gates have been accepted together.

The PHP API and migrations are present in source and tested in ephemeral CI environments. Production deployment and migrations have not been performed. CI success is not production security certification or a substitute for real-device and staging acceptance.

## Data Protection Notes

- Portable encrypted backup uses a versioned format with Argon2id and AES-256-GCM.
- Plaintext CSV and legacy/plain backup paths remain available; treat those files as highly sensitive.
- Portable backup encryption does **not** encrypt IndexedDB, local WebView databases, local snapshots or data in application memory. Application-layer at-rest encryption is not established across all platforms.
- Native credential-store implementations exist for supported platforms, but Mock/compile tests do not establish interactive acceptance on real OS stores.
- Android production signing requires an external keystore, environment-provided secrets and a pinned certificate SHA-256 verification step. Never commit signing material or passwords.
- The Android release manifest is intended to request notification permission only and does not request `INTERNET`; verify the final merged manifest of each artifact rather than relying only on source files.
- Account purge, retention scheduling and production backup/restore operations are not yet implemented/approved. Do not infer deletion or retention guarantees from the request APIs.

## Security Evidence and Limitations

The repository includes dependency advisory checks, npm/Rust SBOM generation, PHP/API contract checks, MariaDB integration tests, Vitest coverage, browser E2E and CSP preview audits on relevant changes. These provide source/CI evidence only. They do not prove live hosting headers, production TLS, mail delivery, physical-device secure storage, marketplace acceptance or absence of vulnerabilities.

See `daftar/docs/THREAT_MODEL_AND_SECURITY_RISK_REGISTER_2026-12-19.md` for the source-based threat model, residual risks and release gates.

## Handling Secrets and Sensitive Data

Never include signing keys, passwords, access tokens, refresh tokens, customer data or backup contents in source code, issues, CI logs or public artifacts. Use protected GitHub Environments or an approved secure secret store for CI signing credentials.
