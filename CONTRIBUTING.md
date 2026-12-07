# Contributing to the private DaftarKar workspace

This repository is the private, independent development workspace for Daftar (دفتر کار).

## Repository and branch rules

- Do all development in this private repository: `payamsystem/DaftarKar-Private`.
- The working branch is `development`; `main` is the internal stable baseline.
- Create feature and fix branches from `development` when work needs isolation.
- Push changes only to this private repository.
- **Do not add the public upstream as a Git remote, sync from it, open issues or pull requests against it, or push any development changes to the upstream repository or the public fork.**
- Do not publish builds or artifacts from this private workspace without explicit approval.

The original project is available at https://github.com/Tigerir43/DaftarKar for provenance and license history only. The MIT license and copyright notices must remain in redistributed copies.

## Development checks

The application lives in `daftar/`.

```bash
cd daftar
npm ci
npm run typecheck
npm run lint
npm test
npm run build
```

Platform checks:

```bash
npm run test:e2e
npm run test:desktop
npm run test:android
cargo test --manifest-path src-tauri/Cargo.toml
```

Desktop and Android packaged-app tests require their respective platforms and test devices/emulators. Do not mark a check as passed unless it has actually been run.

## Branch naming

- `feature/` — new features
- `fix/` — bug fixes
- `docs/` — documentation only
- `refactor/` — code changes that neither fix bugs nor add features
- `chore/` — build, CI, dependencies

## Development conventions

- UI is Persian / RTL — test with RTL direction.
- Money is stored as integer تومان. Dates are ISO `YYYY-MM-DD`, displayed in Jalali.
- Platform-specific code belongs in `daftar/src/platform/`; pages and services should not check the platform directly.
- Database schema changes require a new Dexie version and a corresponding backup schema update. Never edit an already-released migration in place.
- Keep backup/restore, financial calculations, and notification scheduling covered by regression tests.

## Internal review

Before merging into `main` in this private repository:

1. Review the full diff and its effect on existing modules.
2. Run the relevant typecheck, lint, unit, browser, and platform tests.
3. Confirm that no secrets, signing keys, personal data, or unrelated build artifacts are committed.
4. Confirm that no change has been sent to the public upstream or public fork.
