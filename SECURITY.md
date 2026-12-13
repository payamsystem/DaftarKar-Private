# Security Policy

## Reporting a Vulnerability

This is a private, independent working copy of Daftar (دفتر کار).

- Report security findings privately to the owner of this private repository.
- If GitHub private vulnerability reporting is enabled for this repository, use that channel.
- Otherwise, contact the repository owner through a private channel.
- Do not open public issues or pull requests on the upstream repository or the public fork for findings discovered in this private workspace.

No public security-reporting email address is published in this repository.

## Scope

This policy covers:
- The Daftar application source code in this repository
- The build and CI configuration
- The Android and Windows desktop distributions

Out of scope:
- Third-party dependencies (report to their respective maintainers)
- Issues in already-disclosed public reports

## Security Notes

- Daftar is a **local-first** app — business data is not sent to an application backend under normal operation.
- No cloud accounts, no login, no server-side processing.
- Backup files contain unencrypted business data — treat them like any sensitive document.
- The Android release app requests only the `POST_NOTIFICATIONS` permission. It does not request `INTERNET` or broad storage access.
