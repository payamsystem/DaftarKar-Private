# Branch reconciliation audit — 2026-12-26
# ممیزی تطبیق شاخه‌ها — ۲۰۲۶-۱۲-۲۶

## Scope and method
This is a targeted review of high-impact branches against the current `main`, not a claim that every repository branch has been audited. Comparisons were made against `main` at commit `94bde85ecef1db14121092309d7a5eafe2deac5e`, followed by direct file-content checks where branch divergence could hide regressions.

این گزارش ممیزی هدفمند شاخه‌های مهم در برابر `main` است و به معنی بررسی تک‌تک شاخه‌های مخزن نیست. مقایسه‌ها در برابر commit فوق انجام شد و در موارد واگرا، محتوای فایل‌ها نیز بررسی شد.

## Confirmed already represented in main
The following work is already present in `main`; re-merging the old branches would be duplicate or could reintroduce older implementations:

| Branch | Finding |
|---|---|
| `feat/notes-sync-conflict-resolution-2026-12` | Notes conflict resolution and newer race/workspace protections already exist in main; main's tests cover more cases. |
| `feat/account-security-controls` | Main has the newer AccountSecurityService, email verification, profile/email operations, device endpoints and expanded CSRF coverage. Branch is 39 commits behind. |
| `feat/complete-account-management` | Its client/UI changes are based on an older AccountSync implementation; account lifecycle capabilities are already in main. |
| `feat/account-data-export-2026-12` | AccountExportService and `GET /api/v1/account/export` exist in main; main includes newer account profile fields. |
| `feat/account-deletion-lifecycle-2026-12` | Migration 007, AccountDeletionService and request/confirm/cancel routes exist in main. |
| `feat/account-profile-email-management` | Migration 010, profile update/email change endpoints, service logic and client methods exist in main. |
| `feat/full-app-sync-implementation-2026-12-26` | Canonical 21-entity registry, Workspace client, Snapshot restore and device acknowledgements are already present in main; main's architecture docs record PR #219 as merged. |
| `feat/app-psqh-cpanel-web-package` | Web package script is byte-for-byte identical; main intentionally keeps package creation manual rather than auto-triggering on every push/PR. |
| `feat/cpanel-deployment-package` | API cPanel package builder and package boundary test are already identical in main. |

## Not safe or not appropriate to merge
| Branch | Finding / disposition |
|---|---|
| `security/production-dependencies-2026-12` | 392 commits behind; package manifest is stale and its backup schema imports `zod/v3` while main uses the current Zod API. Do not merge its lockfile or source wholesale. Review individual security advisories against current dependencies instead. |
| `feat/enable-production-web-account-sync` | Runtime config sets `enableAccountSync: true`; do not merge because production Sync remains intentionally disabled. |
| `fix/sync-runtime-gate-audit-2026-12-26` | Its runtime config omits the independent `enableAccountLogin` flag now present in main; superseded. |
| `feat/unified-all-platforms-release` | Legacy workflow hardcodes old platform tags and the v1.1.2 aggregate tag; not suitable as a current release workflow without redesign. |
| `feat/complete-notes-outbox-sync` | Branch ref was not found during comparison; no source was available to assess. |

## Merge record
- PR #224 merged Welcome/account-login/PWA routing into main.
- Merge commit: `94bde85ecef1db14121092309d7a5eafe2deac5e`.
- No other PR was created from the reviewed branches because their useful work is already represented in main, their changes are obsolete/unsafe, or their refs were unavailable.

## Safety and remaining work
- No branch was deleted by this audit.
- No production database, migration, account, user data, runtime configuration or Sync activation was changed.
- Production account login remains independently configured; production Sync remains disabled.
- No tests or CI were run for this audit.
- Continue the repository-wide branch inventory in batches. Before deleting any branch, confirm its unique commits are merged or intentionally archived; branch deletion is a separate cleanup action and is not implied by this report.

## نتیجه اجرایی
- قابلیت‌های تکراری یا قدیمی به main بازگردانده نشدند.
- شاخه‌ای حذف نشد.
- هیچ Migration یا تغییری روی دیتابیس Production اجرا نشد.
- Sync تولیدی خاموش باقی ماند.
- این گزارش فقط شاخه‌های فهرست‌شده را پوشش می‌دهد؛ ممیزی کامل سایر شاخه‌ها ادامه دارد.
