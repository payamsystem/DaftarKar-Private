# DaftarKar — Documentation & Downloads

Welcome to the project documentation hub. The source of truth is the current code and verified CI evidence; a guide or design document does not mean a feature is fully implemented.

## Start here
- [Persian project overview](../../README.fa.md)
- [English project overview](../../README.en.md)
- [Download and installation guide](../../site/downloads/index.html)
- [Current project status](PROJECT_STATUS.md)
- [Product feature & MVP acceptance matrix](PRODUCT_FEATURE_ACCEPTANCE_MATRIX.md)
- [Roadmap](ROADMAP.md)
- [Changelog](CHANGELOG.md)

## Platform guides

| Platform | User guide | Developer guide |
|---|---|---|
| Web / PWA | [User](platforms/WEB_USER_GUIDE.md) | [Developer](platforms/WEB_DEVELOPER_GUIDE.md) |
| Windows | [User](platforms/WINDOWS_USER_GUIDE.md) | [Developer](platforms/WINDOWS_DEVELOPER_GUIDE.md) |
| Linux | [User](platforms/LINUX_USER_GUIDE.md) | [Developer](platforms/LINUX_DEVELOPER_GUIDE.md) |
| Android | [User](platforms/ANDROID_USER_GUIDE.md) | [Developer](platforms/ANDROID_DEVELOPER_GUIDE.md) |
| macOS | [User](platforms/MACOS_USER_GUIDE.md) | [Developer](platforms/MACOS_DEVELOPER_GUIDE.md) |
| iOS | [User](platforms/IOS_USER_GUIDE.md) | [Developer](platforms/IOS_DEVELOPER_GUIDE.md) |

## Architecture and engineering
- [Module boundaries](MODULE_BOUNDARIES.md)
- [Module architecture audit](MODULE_ARCHITECTURE_AUDIT.md)
- [Read/write matrix](MODULE_READ_WRITE_MATRIX.md)
- [Dependency graph](MODULE_DEPENDENCY_GRAPH.md)
- [Sync architecture](ARCHITECTURE_SYNC.md)
- [Sync protocol](SYNC_PROTOCOL.md)
- [Sync scope and platform audit](SYNC_SCOPE_AND_PLATFORM_AUDIT.md)
- [cPanel deployment guide](WEB_DEPLOYMENT_CPANEL.md)

## Release and governance
- [Platform release policy](PLATFORM_RELEASE_POLICY.md)
- [Project status](PROJECT_STATUS.md)
- [Third-party notices](../../THIRD_PARTY_NOTICES.md)
- [Security policy](../../SECURITY.md)

## Local development

Requirements: Node.js 22 and npm. Native builds also require the relevant platform SDK and toolchain.

~~~bash
cd daftar
npm ci
npm run typecheck
npm run lint
npm test
npm run build
npm run audit:modules
npm run audit:database
~~~

## Delivery vocabulary
- **Implemented:** source code exists.
- **CI-verified:** a named automated job passed for a specific commit.
- **Built:** a specific artifact was produced from a specific source SHA.
- **Released:** a versioned GitHub Release exists and its asset was checked.
- **Experimental:** useful for controlled local testing, not a general distribution promise.
- **Blocked:** a required account, certificate, permission or toolchain is missing.

## Sync status
The Outbox schema and protocol documents do not prove that network transport, push/pull or conflict resolution is operational. Until the complete sync service is implemented and tested, move data between installations with Backup/Restore. Treat backups as confidential.


- [Commercial release runbook](COMMERCIAL_RELEASE_TRAIN.md)
- [Commercial release readiness](COMMERCIAL_RELEASE_READINESS_2026-12-27.md)
- [Branch reconciliation record](BRANCH_RECONCILIATION_2026-12-27.md)
- [Snapshot cleanup branch disposition](../../server/docs/SYNC_SNAPSHOT_CLEANUP_BRANCH_DISPOSITION_2026-12-27.md)
