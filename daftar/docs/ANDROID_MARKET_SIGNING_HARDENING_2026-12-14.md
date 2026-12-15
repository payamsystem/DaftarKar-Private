# Android market signing hardening — 2026-12-14

## Scope

This change prepares an isolated Android package path for the first Iranian marketplace phase (Cafe Bazaar and Myket). It does not publish to either marketplace and does not build other platforms.

Base branch at start: `main`  
Base commit: `86a7a5471f6c94a6b9ce7a6494acb52ed3e83c7e`  
Original PR branch: `fix/android-market-signing-guard`  
Security follow-up branch: `fix/android-market-signing-protection`; PR #46 targets `main` and supersedes PR #44

## Findings corrected

1. The Gradle release build could silently fall back to the Android debug key when the production keystore was absent. This was removed: release variants now use only the production key; every Release task stops before building if that key is missing. Local/device testing uses the actual Debug variant.
2. The APK collector previously treated the mere existence of `keystore.properties` as proof of production signing. An incomplete file or missing keystore could therefore produce a misleading artifact filename.
3. `ANDROID.md` described a workflow named `daftar-android.yml`, but no such workflow existed in the current default branch. The documentation overstated what CI was actually doing.
4. SonarQubeCloud reported a C Security Rating. The workflow had interpolated `inputs.mode` directly into inline shell scripts; this is a script-injection pattern. All shell steps now read the value through a step-scoped `BUILD_MODE` environment variable.
5. The local signing configuration had allowed plaintext passwords in `keystore.properties`. That file-based password path has been removed; local and CI release signing now use process environment variables, while the keystore binary remains outside the repository.

## Implemented safeguards

- Gradle now checks all four signing values and the actual keystore file; release variants never fall back to debug signing.
- The production workflow sets `DAFTAR_REQUIRE_RELEASE_SIGNING=true`; Gradle stops before building if production signing is not configured correctly.
- Signing passwords and alias are passed to Gradle through step-scoped environment variables. Neither CI nor local release builds use a plaintext keystore properties file; the key file is kept at the fixed user-profile path `~/.android/daftar-release.jks` and passwords stay in the current process environment.
- Local/test builds keep the existing debug-signing fallback.
- The collector requires a complete production signing environment and keystore, but deliberately names every Release output `-unverified.apk`. Only the verifier may promote it to the production filename after APK signature verification and exact match with the mandatory certificate fingerprint.
- A new manual-only workflow, `.github/workflows/android-market-release.yml`, provides:
  - `test`: a clearly marked Debug APK (`-debug.apk`);
  - `market`: requires all four Android signing secrets and production signing;
  - checks for application ID `ir.daftar.mobile`, configured version, exact APK-to-generated-Gradle versionCode agreement (the verifier rejects invalid/fallback values `<= 1` and compares the APK versionCode exactly with the generated `tauri.properties` value; it does not enforce a fixed historical `the generated versionCode is required to be a safe integer greater than 1 and must match the generated APK metadata` baseline), APK signature validity, and mandatory pinned certificate SHA-256;
  - temporary Actions artifact retention for 14 days.
- No secret, keystore, or password is committed.
- The workflow input is no longer interpolated into shell source; it is passed through `BUILD_MODE` and read as a shell variable, following GitHub's documented mitigation for script injection.
- External actions are pinned to immutable commit SHAs and updated to current patched releases: checkout v5.0.1, setup-node v7.1.0, setup-java v6.3.0, setup-android v4.0.4, and upload-artifact v7.0.2.
- No GitHub Release, tag, or marketplace upload is created automatically.

## Required environment secrets for market mode

- `DAFTARKAR_ANDROID_PROD_KEYSTORE_BASE64`
- `DAFTARKAR_ANDROID_PROD_KEYSTORE_PASSWORD`
- `DAFTARKAR_ANDROID_PROD_KEY_ALIAS`
- `DAFTARKAR_ANDROID_PROD_KEY_PASSWORD`
- `DAFTARKAR_ANDROID_PROD_CERT_SHA256` (mandatory)

The signing key must be generated and backed up by the project owner. Store all five values as secrets on the protected GitHub Environment `android-production-signing`, not as repository secrets. Configure deployment branches to `main` only and required reviewers (plus prevent self-review where available). The workflow rejects market runs from any ref other than `main`. Environment configuration and secret presence must be verified in GitHub Settings; they cannot be inferred from repository source. Local release builds also use environment variables rather than a plaintext properties file.

## Validation boundary

The branch CI must validate the code and workflow. A successful CI run proves that the configured build and static checks passed; it does not prove installation, upgrade compatibility, marketplace acceptance, or successful operation on a physical phone.

The verifier locates `aapt` and `apksigner.jar` from `ANDROID_HOME`/`ANDROID_SDK_ROOT` and invokes the signer through Java, including on Windows. If `JAVA_HOME` is set, it uses that JDK's platform-specific Java executable; otherwise it falls back to `java` on PATH. The run ID validator rejects `.` and `..` before any output path is resolved or deleted. After successful promotion, the obsolete `-unverified.sha256` sidecar is removed before the `.verified` marker is written. The collector and verifier require the same unique `DAFTAR_ANDROID_RUN_ID`; this isolates concurrent/local runs and prevents one run from promoting another run's APK.

Next acceptance steps after merge:

1. Run the workflow in `test` mode and inspect the APK artifact.
2. Configure and securely back up the permanent signing key, then run `market` mode.
3. Install on a physical Android device; test first install, update over the previous signed build, offline use, backup/restore, notifications, and data persistence.
4. Only then prepare the Persian store listing and submit manually to Cafe Bazaar/Myket.

## Tooling and integrations

- GitHub integration: source inspection, branch/file changes, PR and CI review.
- Context7: current Tauri v2 Android CLI documentation checked before defining the build invocation.
- Shared Validation, Codecov, SonarQubeCloud, CodeRabbit and CodeQL: review through their actual PR checks; their results are reported separately and are not assumed in advance.
- Jira: KAN-30 / KAN-27 / KAN-39 remain the release-readiness tracking context; this Android implementation is added as an execution update.



## Security follow-up — protected signing boundary

- Market jobs now reference the `android-production-signing` GitHub Environment; Debug test jobs use `android-test`.
- Production signing is rejected unless the workflow ref is exactly `refs/heads/main`. Configure the production environment deployment branch rule to `main` and require reviewer approval before the job starts.
- Move the five signing values to environment secrets. Do not retain duplicate repository-level production secrets.
- `DAFTARKAR_ANDROID_PROD_CERT_SHA256` is mandatory. A valid APK signature alone is not proof of the intended publisher key.
- The collector cannot assign a production filename. It emits `-unverified.apk` inside a unique run-owned output directory; after exact signer fingerprint match, the verifier stages the APK/checksum pair and writes a completion marker only after both final files are in place.
- Context7 documentation used: GitHub Actions protected environments/required reviewers and Android `apksigner verify --print-certs`.


PR #46 is the consolidated review target against `main`; the former PR #44 is superseded and should not be merged separately. This documentation commit also refreshes the PR event so the main-target validation workflow evaluates the consolidated change set.


The production secret identifiers use the `DAFTARKAR_ANDROID_PROD_` prefix deliberately. This avoids accidentally reusing legacy repository-level Android secrets with the old generic names. Only create the new identifiers as secrets on the protected `android-production-signing` environment.
