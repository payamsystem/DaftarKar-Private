# cPanel SPA Routing Acceptance — 2026-12-25

## Purpose

Resolve hard-reload/deep-link 404 responses for React Router routes such as `https://app.psqh.ir/dashboard`.

## Observed evidence

The owner reports that `https://app.psqh.ir/index.html` loads, but pressing Ctrl+F5 while on `/dashboard` returns the hosting provider's 404 page. This is consistent with the server not applying the client-side route fallback. The production host could not be independently probed from this environment, so the exact Apache configuration cause remains unverified.

## Source change

The Web root `daftar/public/.htaccess` now declares:

```apache
FallbackResource /index.html
```

This Apache core fallback supplements the existing `mod_rewrite` rules. Existing files (including JS/CSS bundles) should continue to be served directly. The existing API-path exclusion remains in the rewrite block; the production API is hosted separately at `https://api.psqh.ir`.

## Owner-side acceptance after deploying the updated Web payload

1. Confirm `.htaccess` and `index.html` are side by side in the actual `app.psqh.ir` Document Root.
2. Open `https://app.psqh.ir/index.html`.
3. Open `https://app.psqh.ir/dashboard` directly in a new tab.
4. Press Ctrl+F5 on `/dashboard`; it must render the application rather than the host 404 page.
5. Refresh another client-side route if available.
6. Confirm JS/CSS assets load and the separate API health endpoint remains unaffected.

## Failure interpretation

- **404 persists:** the domain may target a different Document Root, the deployed `.htaccess` may not be the updated file, or Apache may not be honoring per-directory configuration.
- **HTTP 500 appears:** the host may disallow `FallbackResource` in `.htaccess` through its `AllowOverride` policy. Ask the host to permit the directive or ensure `mod_rewrite` is enabled and permitted.
- **Static asset returns HTML:** inspect the asset path/deployment contents; do not treat this as successful routing.

## Safety and scope

- This is a source-level fix only; no cPanel deployment is performed or claimed.
- No database or migration operation is needed.
- Do not change production `runtime-config.json`; keep `enableAccountSync=false`.
- This routing fix does not enable registration, login, or public Sync.
- Do not expose private configuration, credentials, cookies, tokens, or user data during verification.

## Completion state

Source change and documentation are prepared in the GitHub branch. Production acceptance remains pending until the owner deploys the updated Web files and confirms the deep-link reload behavior.
