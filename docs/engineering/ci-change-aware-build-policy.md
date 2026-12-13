# Change-aware CI and build policy

## Purpose

Keep feedback fast and avoid rebuilding unrelated platform installers on every change, without weakening required validation.

## Default policy

1. Classify changed paths before running expensive jobs.
2. Run shared checks only when the changed area can affect them.
3. Build and test only the platform(s) affected by the change:
   - Linux-only configuration, packaging, or Linux E2E changes: Linux track.
   - Windows-only packaging or desktop E2E changes: Windows track.
   - Android-only Gradle/Tauri Android configuration or Android E2E changes: Android track.
   - Web/PWA-only changes: web typecheck, lint, unit tests, relevant browser E2E, and web build; do not rebuild native installers unless the change also affects native code.
   - Shared Rust/core, database, sync, shared contracts, or cross-platform runtime changes: shared validation plus the platform tracks whose behavior may be affected.
   - Documentation-only changes: documentation/whitespace validation; no application builds.
4. A release candidate or explicit full-validation run must exercise all supported platform tracks.

## Safety rules

- Changes to CI workflows, change-classification scripts, build configuration with broad impact, or unknown/unclassified paths must fail closed to full validation until their impact is understood.
- If classification fails, the diff is empty/ambiguous, or base/head SHAs are unavailable, run full validation rather than silently skipping jobs.
- Keep classifier unit tests and add regression cases whenever path rules change.
- Do not use a successful classifier result as a substitute for the platform tests it selects.
- Never claim a platform build passed unless its job completed successfully on the exact commit under review.
- Do not merge a PR until all required checks selected for that exact HEAD are green and relevant artifacts/smoke tests have been checked.

## Workflow for each change

1. Inspect the changed-file list and confirm the classifier's intended outputs.
2. Review whether shared contracts, Rust/core, database, sync, security, or packaging boundaries are affected.
3. Run only the required jobs selected by the policy; avoid rebuilding unrelated Windows/Android/Linux installers.
4. Review failed job logs and fix the root cause before proceeding.
5. For platform packaging changes, verify artifact presence, package identity, checksums, and smoke-test results.
6. Record the change, rationale, CI run/commit, artifacts, and any manual test still required in Jira and the project development log.

## Current implementation note

The live workflow is `.github/workflows/shared-validation.yml`. It uses `daftar/scripts/classify-ci-changes.mjs` with regression tests in `daftar/scripts/classify-ci-changes.test.mjs`. Markdown-only changes skip application checks; code, configuration, workflow, empty, or unknown diffs fail closed to shared validation. The current workflow does not build platform installers or publish Releases; platform-specific workflows must be restored separately and must require an explicit platform selection. After editing classifier/workflow logic, validate that full run once, then use targeted execution for subsequent unrelated changes.

## Assistant operating rule

For every future project change, first inspect the diff and classify its impact. Do not trigger or recommend Windows, Android, or other platform builds merely because a commit exists. Select only relevant validation. Use full cross-platform builds for release candidates, explicit full-validation requests, or changes whose impact is broad/uncertain. When in doubt, investigate the impact; if it remains uncertain, fail closed to full validation and explain why.
