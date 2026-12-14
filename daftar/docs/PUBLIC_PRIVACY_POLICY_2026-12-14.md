# Public privacy policy publication — 2026-12-14

## What changed

- Added the Persian static privacy page at `site/privacy/index.html`.
- Based its statements on the in-app policy in `daftar/src/pages/about/Privacy.tsx` (policy content date: 2026-12-12).
- Linked the public page from the in-app privacy policy at `https://psqh.ir/privacy/`.
- Added a privacy-policy link to the public downloads page.
- Kept the same scope and limitations as the in-app policy: local-first storage, no account, no network sync, host request logs may exist for the web version, unencrypted backup/CSV files, Android release manifest has no INTERNET permission, and iOS remains unverified on a physical device.
- Did not invent a support email, phone number, postal address, or legal certification. The only published technical contact path remains the repository Issues page.

## Publication status

The HTML page is committed to the repository, but that does not prove it is live on the public website. It must be deployed to the cPanel web root so that the file is served at:

`https://psqh.ir/privacy/`

After upload, verify:
1. HTTPS loads without redirect or certificate errors.
2. `/privacy/` resolves to the new page.
3. The canonical URL and the in-app link point to the same address.
4. The page is readable on mobile and desktop and remains Persian RTL.
5. The downloads page privacy link resolves to the same page.

## Source and review boundary

This is a public-facing summary of the in-app policy, not a legal certification or a claim that every OS-specific behavior has been device-tested. iOS storage, permissions, notifications and file-picker behavior remain unverified on physical hardware. If implementation, permissions, analytics, hosting, or sync behavior changes, both policy copies must be reviewed together.

