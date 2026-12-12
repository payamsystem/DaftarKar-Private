# Daftar — Personal Business Manager

Daftar is a Persian-first, RTL personal-business application targeting Web, Windows, Linux, Android, macOS, and iOS with a Local-First architecture.

> **Status accuracy:** A feature appearing in the UI or documentation does not mean it is complete. Full online multi-device synchronization is not yet an operational end-to-end service; platform installations do not sync automatically.

## Platform status — 2026-12-12
| Platform | Status |
|---|---|
| Web/PWA | `web/v1.0.0` released; the cPanel ZIP was validated in Run #289. The existing Web Release is not immutable. |
| Windows | `windows/v1.0.0` released and immutable; Run #289 installation, upgrade, and data-retention E2E checks passed. |
| Linux | `linux/v1.0.0` released and immutable; AppImage/DEB build and Debian smoke test passed in Run #280. |
| Android | APK/emulator CI passed; public release still requires verified production signing. |
| macOS | Experimental DMG builds; unsigned and not notarized. |
| iOS | Simulator build/install/launch only; no device IPA exists. |

## Guides
- [Project wiki](daftar/docs/wiki/Home.md)
- [Documentation index](daftar/docs/README.md)
- [Web user](daftar/docs/platforms/WEB_USER_GUIDE.md) · [Web developer](daftar/docs/platforms/WEB_DEVELOPER_GUIDE.md)
- [Windows user](daftar/docs/platforms/WINDOWS_USER_GUIDE.md) · [Windows developer](daftar/docs/platforms/WINDOWS_DEVELOPER_GUIDE.md)
- [Linux user](daftar/docs/platforms/LINUX_USER_GUIDE.md) · [Linux developer](daftar/docs/platforms/LINUX_DEVELOPER_GUIDE.md)
- [Android user](daftar/docs/platforms/ANDROID_USER_GUIDE.md) · [Android developer](daftar/docs/platforms/ANDROID_DEVELOPER_GUIDE.md)
- [macOS user](daftar/docs/platforms/MACOS_USER_GUIDE.md) · [macOS developer](daftar/docs/platforms/MACOS_DEVELOPER_GUIDE.md)
- [iOS user](daftar/docs/platforms/IOS_USER_GUIDE.md) · [iOS developer](daftar/docs/platforms/IOS_DEVELOPER_GUIDE.md)

## Architecture and quick start
Application source lives in `daftar/`: React/TypeScript/Vite for UI, Dexie/IndexedDB for local data, and Tauri 2/Rust for native shells. Main boundaries: `src/db`, `src/services`, `src/domain`, `src/store`, `src/platform`, and `src/sync`.

```bash
cd daftar
npm ci
npm run typecheck
npm run lint
npm test
npm run build
```

Native builds require the toolchain documented for each platform.

## Data and synchronization
The Outbox structure and protocol documents do not imply that network transport, Push/Pull, conflict resolution, or multi-device sync is complete. Use Backup/Restore to move data between installations until the full sync service is implemented. Backup files contain confidential business data.

- [GitHub Releases](https://github.com/payamsystem/DaftarKar-Private/releases)
- [GitHub Actions](https://github.com/payamsystem/DaftarKar-Private/actions)
- [Current project status](daftar/docs/PROJECT_STATUS.md)
- [Platform release policy](daftar/docs/PLATFORM_RELEASE_POLICY.md)

## Ownership and license

PR #25 proposes identifying Payam System as the developer/publisher and applying AGPL-3.0-or-later to project-owned code controlled by Payam System. **The change is not yet merged into `main`; the current default-branch license remains MIT until the PR is approved and merged.** This proposed change does not retroactively revoke earlier MIT grants. Third-party components remain under their respective licenses and their original notices must be preserved. The dependency and attribution inventory in `THIRD_PARTY_NOTICES.md` is still incomplete.

Developer and publisher identity proposed by PR #25: Payam System — https://psqh.ir
