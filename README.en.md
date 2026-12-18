![DaftarKar — دفتر کار](assets/daftarkar-banner.svg)

# DaftarKar — Personal Business Workspace

**A Persian-first, RTL, local-first workspace for independent work and small businesses.**

DaftarKar brings everyday finance, customer relationships, projects, tasks, reminders, growth activities and reports into one application. It is designed for a single user, opens without an account, and keeps core business data locally.

[![CI](https://github.com/payamsystem/DaftarKar-Private/actions/workflows/shared-validation.yml/badge.svg?branch=main)](https://github.com/payamsystem/DaftarKar-Private/actions/workflows/shared-validation.yml)
![Web](https://img.shields.io/badge/Web-PWA-2563eb) ![Windows](https://img.shields.io/badge/Windows-Tauri-2563eb) ![Linux](https://img.shields.io/badge/Linux-Tauri-2563eb) ![Android](https://img.shields.io/badge/Android-Tauri-16a34a) ![macOS](https://img.shields.io/badge/macOS-Experimental-f59e0b) ![iOS](https://img.shields.io/badge/iOS-Personal%20Test-f59e0b) ![Publisher](https://img.shields.io/badge/Publisher-Payam%20System-0f172a)

## What it helps you manage

- **Finance:** accounts, income and expenses, cash flow, receivables, payables, installments and categories.
- **Customers:** customer records, leads, interactions, follow-ups and lead conversion.
- **Work:** projects, tasks, priorities, due dates and Kanban workflow.
- **Calendar:** reminders, events, deadlines and Jalali calendar presentation.
- **Business growth:** goals, growth activities, advertising channels and campaigns.
- **Knowledge:** ideas, AI tools, notes, global search and reports.
- **Data safety:** validated backup export and restore.

## Platform readiness

> Implementation, CI validation and distribution are different states. This matrix describes current evidence, not a promise of public availability.

| Platform | Current state | Important note |
|---|---|---|
| Web / PWA | Web ZIP 1.0.0 is included in unified v1.1.2 Release | Final acceptance and live CSP checks remain |
| Windows | Version 1.0.0 installer is included | Authenticode is not verified; current asset name is poor |
| Linux | Version 1.0.0 AppImage and DEB are included | Installation acceptance on target distributions remains |
| Android | Version 1.1.2 APK and AAB are included | Production signature is verified; store submission is separate |
| macOS | No package in current unified Release | Signing, notarization and device testing remain |
| iOS | No package in current unified Release | Device signing and real-device testing remain |

## Downloads

Open the [DaftarKar download guide](site/downloads/index.html) for platform notes and installation guidance, or view [shared CI validation](https://github.com/payamsystem/DaftarKar-Private/actions/workflows/shared-validation.yml) for personal test builds.

| Platform | Release asset name |
|---|---|
| Web | Web-DaftarKar-vX.Y.Z.zip |
| Windows | Windows-DaftarKar-vX.Y.Z.exe |
| Linux | Linux-DaftarKar-vX.Y.Z.AppImage |
| Android | Android-DaftarKar-vX.Y.Z.apk |
| macOS | macOS-DaftarKar-vX.Y.Z.dmg |
| iOS | Simulator CI artifact; a real-device package requires Xcode signing |

The one-primary-package-per-platform rule remains. The public repository has a published immutable unified Release, all-platforms/v1.1.2, with 16 assets for Web, Windows, Linux and Android. This is not equivalent to store approval. macOS/iOS are not included. Windows Authenticode is not verified; its current asset filename must be corrected in a future release.

## Offline-first and privacy

- Business data is stored in the local browser or application profile.
- Web/PWA is designed to continue working offline after its first successful load.
- Routine business data is not sent to an external server for the app to function.
- Full online multi-device synchronization is not yet an operational end-to-end service. Use Backup/Restore to move data between installations until sync is complete.
- Backups may contain financial and customer information. Keep them private.

## Technology

- **Frontend:** React 19, TypeScript, Vite and Tailwind CSS 4
- **Native shells:** Tauri 2 and Rust
- **Local persistence:** Dexie and IndexedDB
- **Architecture:** separate database, services, domain, store and platform layers
- **Localization:** Persian, RTL and Jalali date presentation
- **App typography:** Vazirmatn is bundled as a local project dependency

~~~mermaid
flowchart TD
  UI[React UI] --> S[Services]
  S --> D[Domain rules]
  S --> DB[(Dexie / IndexedDB)]
  UI --> ST[Reactive Store]
  DB --> ST
  UI --> P[Platform adapters]
  P --> T[Tauri / Native OS]
  DB -. future transport .-> SY[Sync layer]
~~~

## Development quick start

Requirements: Node.js 22, npm, and the platform toolchain for native builds.

~~~bash
git clone https://github.com/payamsystem/DaftarKar-Private.git
cd DaftarKar-Private/daftar
npm ci
npm run dev
~~~

Run the local checks:

~~~bash
npm run typecheck
npm run lint
npm test
npm run build
npm run audit:modules
npm run audit:database
~~~

Native builds require the matching operating-system SDK. Read the platform developer guide before building.

## Documentation

- [Documentation hub](daftar/docs/README.md)
- [Roadmap](daftar/docs/ROADMAP.md) · [Project status](daftar/docs/PROJECT_STATUS.md)
- [Module boundaries](daftar/docs/MODULE_BOUNDARIES.md) · [Sync architecture](daftar/docs/ARCHITECTURE_SYNC.md)
- [Platform release policy](daftar/docs/PLATFORM_RELEASE_POLICY.md)
- [cPanel Web deployment](daftar/docs/WEB_DEPLOYMENT_CPANEL.md)
- [Apple platforms](daftar/docs/APPLE.md)

## Publisher

**Payam System**
