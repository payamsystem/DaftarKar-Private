# Security Policy

## Reporting a Vulnerability

This is the public DaftarKar repository maintained by Payam System.

- Prefer GitHub's **private vulnerability reporting** for this repository when the feature is enabled (repository **Security** tab → **Report a vulnerability**).
- If private reporting is unavailable, contact the project owner through a private channel before sharing technical details.
- Do not publish exploit details, personal data, tokens, or unredacted logs in public issues or discussions.
- No dedicated security-reporting email address is currently published in this repository.

## Scope

This policy covers:
- DaftarKar application source code
- Build, CI and release configuration
- Web/PWA and native platform integrations
- Android and desktop distributions

Third-party dependency vulnerabilities should also be reported to the relevant upstream maintainers; dependency findings affecting DaftarKar are tracked and remediated in this repository.

## Security Notes

- DaftarKar is local-first. In the current release, business data is stored locally and is not sent to an application backend during normal operation.
- Account login, operational backend and multi-device synchronization are not implemented yet.
- Encrypted portable Backup export/import is implemented (PR #74) using a versioned container with Argon2id and AES-256-GCM. Legacy plaintext JSON import and an explicit plaintext export option remain; treat every backup as highly sensitive.\n- Portable backup encryption does not encrypt IndexedDB, local snapshots, or data in application memory. Local-at-rest encryption is not established across all platforms.
- Local database encryption at the application layer has not been established across all platforms; protection currently depends in part on the operating system and device security.
- The Android release is documented as requesting `POST_NOTIFICATIONS` only, without `INTERNET` or broad storage access. Verify the final manifest of each release artifact rather than relying only on source configuration.
- Never include signing keys, passwords, access tokens, customer data or backup contents in source code, issues, CI logs or artifacts.
