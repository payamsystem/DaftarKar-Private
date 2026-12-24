# Opt-in API connection — Web deployment acceptance checkpoint (2026-12-24)

## Verified build
- PR #204 was merged into `main` at `a1689bebc12350818724ed0d95f75edb3c193c3b`.
- Post-merge runs all completed successfully:
  - Shared Validation: `51567691072`
  - Sync API Integration: `51567690883`
  - DaftarKar Web cPanel Package: `51567690980`
- The cPanel package job completed all steps, including production build, packaging and artifact upload.
- Artifact: `daftarkar-web-app-psqh`, artifact ID `17760915379`, generated from the merge commit.

## Package preflight (archive inspection)
- The artifact ZIP contains `daftarkar-web-cpanel.zip` and its SHA-256 checksum file.
- The deployment ZIP contains the production site files at its root, including `index.html`, `assets/`, `sw.js`, `manifest.webmanifest`, `.htaccess`, and `runtime-config.json`.
- Packaged runtime config is intentionally:
  ```json
  {
    "apiBaseUrl": "",
    "enableAccountSync": false
  }
  ```
- The API origin is not embedded in the compiled application bundle. For the controlled runtime health-check acceptance only, set the server-side public runtime config to:
  ```json
  {
    "apiBaseUrl": "https://api.psqh.ir",
    "enableAccountSync": false
  }
  ```
  This exposes only the public API origin; it contains no secret and does not enable account/Sync UI.
- `.htaccess` sets `runtime-config.json` to `Cache-Control: no-cache, no-store, must-revalidate`.
- The generated service worker precache list does not include `runtime-config.json`.
- Runtime config is fetched lazily only when Account & Sync settings are opened; ordinary startup does not fetch it.
- The health request is `GET /api/v1/health`, with no cookies, Authorization, CSRF header or personal data, and a 7-second timeout.

## Deployment state
- **Not deployed by this checkpoint.** GitHub Actions only produced the artifact; it did not upload anything to cPanel.
- Owner action is required in cPanel File Manager: back up the current app document root, extract the contents of `daftarkar-web-cpanel.zip` directly into that root, then edit `runtime-config.json` to the exact JSON above.
- Do not upload the outer artifact wrapper as the live site; use the inner `daftarkar-web-cpanel.zip`.
- Do not modify the API host, run migrations, or change any Sync gate as part of this web deployment.

## Owner-side acceptance after deployment
1. Open `https://app.psqh.ir` while offline and reload. Confirm the app starts and local data remains available; normal startup must not request `runtime-config.json` or the API.
2. Reconnect, open Settings → Account and Sync, and press the manual connection check/retry. Confirm the runtime config is fetched at that point and report the displayed result.
3. If the check fails, inspect the Network response for `GET https://api.psqh.ir/api/v1/health` and its CORS headers. The exact allowed Web Origin is `https://app.psqh.ir`; do not broaden it to a wildcard.
4. Confirm no registration/login or Sync controls become enabled. `enableAccountSync` must remain `false`.

## Safety and scope
- This is a health-connectivity acceptance only, not authentication, email, session, workspace, or Sync acceptance.
- `VITE_ENABLE_SYNC_ACCOUNT_UI=false` and runtime `enableAccountSync=false` remain required.
- Native network permissions remain unchanged; no Android INTERNET permission is added.
- No real account, production user data, migration, purge/cron, store submission, or GitHub Release change is authorized by this checkpoint.
- KAN-42 remains In Progress until owner-side deployment and tests are observed, followed by the remaining identity/security and multi-device acceptance gates.
