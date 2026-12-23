# Documentation Synchronization — 2026-12-24

This file records a cross-system reconciliation checkpoint. It does not claim that open acceptance work is complete.

## Canonical references
- Repository: https://github.com/payamsystem/DaftarKar-Private
- Branch: `main`
- HEAD observed: `2f3d67bcbeba3da3d26499fa35f7be56a623855b`
- [ROADMAP.md](ROADMAP.md)
- [PROJECT_STATUS.md](PROJECT_STATUS.md)
- [CHANGELOG.md](CHANGELOG.md)
- [cPanel API deployment guide](../../server/docs/API_CPANEL_PERMANENT_DEPLOYMENT.md)
- [Confluence Project Home](https://hassanmasnavi.atlassian.net/wiki/spaces/SD/pages/294943)

## Verified infrastructure checkpoint
As reported by the project owner on 2026-12-24:
- `https://api.psqh.ir/api/v1/health` returned `status=ok` and `database=ok`.
- PHP 8.3.38 and `pdo_mysql` are enabled.
- Migrations 001–009 were imported and 18 tables were observed.
- This verifies base hosting/database connectivity only, not end-to-end authentication, email, authorization, backup recovery, or multi-device Sync.

## Live Jira state observed
| Issue | State | Current boundary |
|---|---|---|
| KAN-24 | In Progress | Hosting/API end-to-end acceptance remains open. |
| KAN-16 | In Progress | Operational Backup/Restore and real OS credential-store acceptance remain open; Sync staging is blocked. |
| KAN-29 | In Progress | Documentation reconciliation is ongoing; complete PR/history and document audit remains open. |
| KAN-30 | In Progress | `main` branch protection and required checks are not enabled. |
| KAN-32 | To Do | Starts only after KAN-16 exit criteria are met. |

## Non-negotiable release and safety gates
- Keep `VITE_ENABLE_SYNC_ACCOUNT_UI=false`; deployment alone does not authorize public Sync.
- Do not add the production API origin or Android INTERNET permission to public client builds without explicit approval.
- App-store submissions remain paused; public GitHub Releases remain available.
- Do not rerun migrations 001–009; migration 008 is not safely repeatable.
- Do not create/enable automated purge jobs before explicit retention and deletion-policy approval.
- Use synthetic accounts/data for acceptance; never put credentials or personal data in documentation.

## Documentation ownership
- GitHub: versioned engineering truth (code, ADRs, ROADMAP, PROJECT_STATUS, CHANGELOG, runbooks).
- Jira: work ownership, status, dependencies and acceptance criteria.
- Confluence: navigable product/architecture/operations knowledge, linked back to Jira and GitHub.
- A stage is complete only when implementation evidence and all relevant documentation are reconciled.
