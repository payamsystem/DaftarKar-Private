# Safe manual branch cleanup
# پاک‌سازی امن و دستی شاخه‌ها

## Purpose
This workflow provides an explicitly manual, auditable way to delete reviewed branches in `payamsystem/DaftarKar-Private`. It does not automatically discover or delete branches.

## Safety controls
- Runs only when dispatched from the repository's `main` branch.
- Requires the operator to paste exact branch names; wildcards are rejected.
- Requires the exact confirmation phrase `DELETE THESE BRANCHES`.
- Maximum 50 branch names per run.
- Refuses `main`, `master`, `develop`, `release/*`, `production/*`, and the repository's current default branch.
- Skips branches used as the head of any open pull request.
- Skips GitHub-protected branches.
- Reports every deletion, skip, and failure in the Actions run summary.
- Uses the workflow's short-lived `GITHUB_TOKEN`; no PAT or repository secret is needed.

## Operator procedure
1. Merge this workflow into `main`.
2. Open **Actions → Safe manual branch cleanup → Run workflow**.
3. Ensure the branch selector is `main`.
4. Paste only exact branch names that have been independently reviewed and approved, one per line.
5. Enter `DELETE THESE BRANCHES` and start the workflow.
6. Review the run summary. Re-check remaining branches before another batch.

Do not paste branches merely because they are old or far behind. Preserve branches with unique work, open PRs, release/deployment purpose, or unresolved provenance. In particular, keep the currently open PR branches `feature/native-sync-production-readiness` and `docs/sync-phase-next-acceptance-2026-12-25` out of cleanup lists.

## وضعیت فارسی
این Workflow شاخه‌ای را خودکار انتخاب یا حذف نمی‌کند؛ فقط نام دقیق شاخه‌هایی را حذف می‌کند که اپراتور پس از بررسی وارد کرده باشد. شاخه اصلی، شاخه‌های محافظت‌شده، شاخه‌های دارای PR باز و نام‌های حساس رد می‌شوند. هر اجرا حداکثر ۵۰ شاخه را می‌پذیرد و نتیجه تک‌تک موارد در خلاصه اجرای GitHub Actions ثبت می‌شود.

برای اجرا:
1. ابتدا این تغییر باید وارد `main` شود.
2. از بخش **Actions → Safe manual branch cleanup → Run workflow** اجرا را آغاز کنید.
3. شاخه اجرا را روی `main` قرار دهید.
4. فقط نام دقیق شاخه‌های تأییدشده را، هرکدام در یک خط، وارد کنید.
5. عبارت `DELETE THESE BRANCHES` را وارد و اجرا کنید.
6. خلاصه نتیجه را بررسی کنید.

قدیمی بودن یا عقب‌ماندگی به‌تنهایی دلیل حذف نیست. شاخه‌های دارای کار یکتا، PR باز، کاربرد انتشار یا منشأ نامشخص باید حفظ شوند.
