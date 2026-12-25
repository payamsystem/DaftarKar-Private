# Unified production deployment package — 2026-12-25

## Artifact
- File: `DaftarKar-ONE-PACK-Production-2026-12-25.zip`
- SHA-256: `0bfccc1d6741a52ee132d55b203e58212232c1b782aab7c6f779dd651c1d815a`
- Payload: 158 files; ZIP integrity verified.
- Source commit for Web and API build payloads: `c46291464c7783e0e5a8c1b13ff230ea178420d9`.

## One-extraction layout
Extract at `/home/payamsystem/`:
- `app.psqh.ir/*` → Web document root.
- `daftarkar-api/server/*` → API application.
- Preserve `daftarkar-api/private-config/bootstrap.php`; it is not included.
- Web runtime config: `apiBaseUrl=https://api.psqh.ir`, `enableAccountSync=false`.

## Safety
- Do not delete existing host files as part of extraction.
- Do not execute migrations 001–010; Migration 010 was already applied once and verified in Production.
- Do not change private config, enable public Sync, run purge/cron, or submit to app stores.
- Account remains optional and Local-first/Offline-first.

## Acceptance boundary
The archive was assembled and verified in the build environment. cPanel deployment, SMTP inbox delivery, and owner-operated real-account lifecycle acceptance are not claimed because direct host/mailbox control is not connected.
