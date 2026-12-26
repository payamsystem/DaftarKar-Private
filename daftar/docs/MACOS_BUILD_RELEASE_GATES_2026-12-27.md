# macOS universal build and release gates — 2026-12-27

## Scope

Adds a manually dispatched universal macOS DMG build to `.github/workflows/mvp-platform-release.yml`. The workflow still accepts only `workflow_dispatch`; no push, tag, schedule or automatic publishing trigger was added.

## Build behavior

- `platform=macos` runs on `macos-15` and builds `universal-apple-darwin` for Apple Silicon and Intel.
- `publish_release=false` remains the default. This produces an unsigned build artifact only; it does not create a GitHub Release.
- `publish_release=true` is an explicit manual choice. The job enters the protected `desktop-production-signing` environment, requires the Apple Developer ID certificate/password, signing identity, Apple ID, app-specific password and Team ID, and passes the documented Tauri environment variables to the Tauri build.
- Tauri performs signing/notarization/stapling using its documented environment-variable flow. A separate verification step checks the app signature, Gatekeeper assessment and DMG staple before the draft-release job can proceed.
- The publish job can create only a GitHub **draft** release. It does not publish the release or submit anything to an app store.
- The workflow requires `refs/heads/main`; this branch's change becomes usable only after its PR is merged.

## Security and owner gates

- No credentials or secrets are committed. Configure the named secrets only in the GitHub Environment که باید توسط مالک با قواعد تأیید و اسرار لازم پیکربندی شود.
- No signing credentials means artifact-only build; it must be labelled unsigned and cannot pass the draft-release gate.
- App Store / Mac App Store / other store submission remains paused until separately authorized.
- No tests, CI, workflow dispatch, build, signing, notarization, release, deployment or production change was performed while preparing this PR.

## References

- Tauri v2 environment variables: `APPLE_CERTIFICATE`, `APPLE_CERTIFICATE_PASSWORD`, `APPLE_SIGNING_IDENTITY`, `APPLE_ID`, `APPLE_PASSWORD`, `APPLE_TEAM_ID`.
- Tauri v2 macOS signing and notarization guide.
- Snapshot cleanup schema alignment: `server/docs/SYNC_SNAPSHOT_CLEANUP_SCHEMA_ALIGNMENT_2026-12-27.md`.

---

## خلاصه فارسی

قابلیت ساخت DMG یکپارچه macOS برای هر دو معماری Apple Silicon و Intel به‌صورت دستی اضافه شده است. Trigger فقط `workflow_dispatch` است؛ هیچ انتشار خودکار با push/tag/schedule فعال نشده است. پیش‌فرض `publish_release=false` است و فقط Artifact بدون امضا می‌سازد. انتخاب دستی `publish_release=true` به Environment محافظت‌شده و اسرار واقعی Apple نیاز دارد؛ Tauri امضا و notarization را انجام می‌دهد و قبل از ساخت Draft، امضا و staple بررسی می‌شوند. حتی در این حالت فقط GitHub Draft ساخته می‌شود؛ انتشار نهایی و ارسال فروشگاهی همچنان متوقف و نیازمند مجوز جداگانه است.