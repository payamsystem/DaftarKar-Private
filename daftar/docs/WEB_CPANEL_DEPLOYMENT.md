# DaftarKar Web — cPanel deployment guide

**Target:** `https://app.psqh.ir`  
**Document root:** the cPanel document root assigned to `app.psqh.ir` (expected to be `public_html/app`, but verify in cPanel).  
**Package:** `daftarkar-web-cpanel.zip`, built by GitHub Actions.

## Build the package

1. Open the repository's **Actions** tab.
2. Select **DaftarKar Web cPanel Package**.
3. Choose **Run workflow** on the reviewed `main` branch.
4. Wait for the build job to finish successfully.
5. Download the `daftarkar-web-app-psqh` artifact and extract the ZIP inside it.

The artifact contains the site files and a SHA-256 checksum file. Verify the checksum before uploading. The ZIP contains the *contents* of Vite's production `dist/` directory, including hidden files such as `.htaccess`; it is not intended to create an extra nested `dist` directory on the host.

## Upload safely

1. In cPanel File Manager, confirm the exact Document Root for `app.psqh.ir`.
2. Back up the current contents of that directory before replacing anything.
3. Upload `daftarkar-web-cpanel.zip` and extract it directly into the subdomain's Document Root.
4. Confirm `.htaccess` is present (enable display of hidden files in File Manager).
5. Confirm `index.html`, `assets/`, the PWA manifest, service worker files and icons are present.
6. Visit `https://app.psqh.ir`, then test a direct route and refresh (for example `/dashboard`).

Do not place the files in the main site's document root. Do not upload the source repository, `node_modules`, environment files, or API server files.

## Current safety boundary

- This build explicitly sets `VITE_ENABLE_SYNC_ACCOUNT_UI=false` and an empty `VITE_SYNC_API_BASE_URL`.
- The package is a static, local/offline-first web application. It does not activate cloud accounts, Sync, or the API.
- Do not change those settings or point the app at the API until the API's exact CORS origin is deliberately changed to `https://app.psqh.ir`, and the API deployment, mail, TLS, backups, privacy/retention and acceptance gates have been approved.
- No database migrations or API deployment are part of this web package workflow.
- Public GitHub Releases remain independent and untouched; app-store submissions remain paused.

## Troubleshooting

- **404 on a client-side route:** verify `.htaccess` exists in the Document Root and Apache `mod_rewrite` is enabled.
- **Old UI after deployment:** close installed PWA windows, refresh, and allow the service worker to update; the workflow build uses Vite PWA auto-update.
- **Blank page:** check browser console and confirm the archive was extracted directly into the Document Root, not into a nested folder.
- **SSL warning:** resolve the cPanel AutoSSL certificate for `app.psqh.ir` before using the site.

This workflow builds and publishes a downloadable artifact in GitHub Actions. It does not upload files to cPanel or perform a live deployment.

## Opt-in API health-check build — 2026-12-24

The post-merge artifact for commit `a1689bebc12350818724ed0d95f75edb3c193c3b` is available as `daftarkar-web-app-psqh` (Actions artifact ID `17760915379`). Its inner ZIP contains the site root contents.

For this opt-in connectivity checkpoint, the package ships with `runtime-config.json` set to an empty `apiBaseUrl` and `enableAccountSync: false`. After the owner deploys the package through cPanel File Manager, the public runtime file may be set to:

```json
{
  "apiBaseUrl": "https://api.psqh.ir",
  "enableAccountSync": false
}
```

This config is fetched only when the user opens Settings → Account and Sync or explicitly retries. It is not in the service-worker precache and `.htaccess` applies no-store headers. This exposes the public API origin only; it does not enable account registration, login or Sync.

**Deployment is not performed by GitHub Actions.** Back up the current document root, extract the inner `daftarkar-web-cpanel.zip` directly into the verified app document root, and preserve the Sync gate. Follow [the deployment acceptance checkpoint](OPT_IN_API_WEB_DEPLOYMENT_ACCEPTANCE_2026-12-24.md) for owner-side offline and manual health/CORS tests. Do not deploy API files or run migrations as part of this web package step.
