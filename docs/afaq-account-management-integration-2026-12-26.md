# Afaq Account & Authentication Integration into DaftarKar
# ادغام سیستم کاربران و احراز هویت آفاق در دفترکار

Date: 2026-12-26  
Status: Architecture and implementation baseline — in progress  
Source application: `payamsystem/Afaq`  
Target application: `payamsystem/DaftarKar-Private`

## Objective / هدف

Transfer the useful account, identity, security, administration, role, permission, group, organization, and session-management capabilities observed in Afaq into DaftarKar, while preserving DaftarKar's offline-first/local-first product model and existing API contracts.

انتقال قابلیت‌های مفید حساب کاربری، هویت، امنیت، مدیریت کاربران، نقش‌ها، مجوزها، گروه‌ها، سازمان‌ها و نشست‌های آفاق به دفترکار؛ با حفظ معماری آفلاین‌محور دفترکار و قراردادهای فعلی API.

This is a capability and domain-model integration, not a PHP file copy or a direct import of Afaq's database schema or production user records.

این کار انتقال قابلیت و مدل دامنه است، نه کپی فایل‌های PHP یا انتقال مستقیم ساختار دیتابیس و اطلاعات کاربران Production آفاق.

## Verified DaftarKar baseline / وضعیت موجود دفترکار

The inspected integration branch is `feat/full-app-sync-implementation-2026-12-26`, head at inspection: `1ab0b5a8cf6bcbfb3f509948e66ed8c6891184ad`.

DaftarKar already has:
- PHP API with identity and workspace foundation.
- Users, workspaces, workspace membership, and device identity.
- Access-token authentication with hashed tokens and short-lived access credentials.
- Rotating refresh-token/session lifecycle and device revocation.
- Email verification, password recovery, account profile, pending email change.
- Network rate limiting and security audit events.
- Account deletion/export lifecycle.
- Frontend account client and account settings UI.
- Web refresh credentials in HttpOnly cookies; native refresh credentials in OS credential storage.
- Explicit account/sync UI gating. Account sync must remain disabled in production until separate owner approval.

Relevant existing paths:
- `server/src/Auth/AuthService.php`
- `server/src/Auth/Authenticator.php`
- `server/src/Auth/AccountSecurityService.php`
- `server/src/Auth/NetworkRateLimiter.php`
- `server/src/Auth/AuditLogger.php`
- `server/src/Auth/WebSessionCookies.php`
- `server/public/index.php`
- `server/migrations/001_identity_workspace.sql` through the current account lifecycle migrations
- `daftar/src/auth/sync-client.ts`
- `daftar/src/auth/web-sync-account.ts`
- `daftar/src/pages/settings/AccountSync.tsx`
- `daftar/src/pages/settings/AccountConnectionPanel.tsx`

Current identity model is email-based and workspace-scoped. It is not the same as Afaq's legacy `users.role` model.

## Afaq capabilities to map / قابلیت‌های آفاق برای انتقال

Observed Afaq features include:
- Username, email, full name, password hash, active/inactive status.
- Registration and email activation.
- Login, logout, persistent Remember Me sessions.
- Password reset and session/token revocation after sensitive account changes.
- Login-attempt and IP-based rate limiting.
- User administration: create, edit, activate/deactivate, delete.
- Global administrator/user distinction in legacy `users.role`.
- Group membership and group-scoped access.
- Role/permission tables and organization-scoped roles.
- Security-sensitive actions protected by CSRF checks.
- User-owned data deletion and attachment cleanup.
- Security events and access checks in newer Core services.

Afaq paths reviewed include `login.php`, `register.php`, `activate.php`, `forgot_password.php`, `reset_password.php`, `admin/users.php`, `app/Core/Auth.php`, `app/Core/RememberMe.php`, `app/Core/RateLimiter.php`, `app/Core/Permission.php`, `app/Core/RoleManager.php`, and `app/Core/Access.php`.

## Integration decisions / تصمیم‌های ادغام

1. Keep DaftarKar's current identity and session implementation as the single authentication authority. Do not introduce a parallel Afaq login/session system.
2. Keep offline/local use available without mandatory sign-in. Account and cloud features remain opt-in.
3. Map Afaq's group and organization concepts onto DaftarKar's workspace and membership boundaries where semantics match; introduce separate entities only where required by verified use cases.
4. Replace the legacy single `users.role` assumption with explicit, scoped roles and permissions integrated with workspace membership. Never trust a client-supplied role.
5. Add administrative user-management APIs and UI only behind server-enforced administrative permissions.
6. Add centralized session/device inventory and revocation, including revoke-one-device and revoke-all-sessions.
7. Preserve hashed, expiring, one-time action tokens; do not copy Afaq's plaintext activation/reset-token storage.
8. Keep rate limiting and security auditing server-side, transaction-safe, and privacy-conscious.
9. Do not migrate Afaq's real user records or passwords as part of this feature integration. Any later account/data migration requires a separate explicit plan and approval.
10. Do not run production migrations, enable account sync, or change production runtime configuration as part of this work.

## Work packages / بسته‌های کاری

### WP1 — Domain and authorization audit
- Inventory all Afaq account, role, group, organization, session, and user-data relationships.
- Inventory DaftarKar migrations, routes, authorization checks, workspace membership, and frontend account surfaces.
- Produce a capability mapping and identify schema/API compatibility constraints.

### WP2 — Unified identity and session lifecycle
- Confirm all account routes use the existing DaftarKar AuthService and Authenticator.
- Complete session/device listing and revocation semantics.
- Ensure password change, email change, account disablement, and deletion revoke the correct sessions and credentials.

### WP3 — Scoped roles and permissions
- Define workspace roles, permission catalog, role-permission assignments, and membership lifecycle.
- Add server-side authorization middleware/policies.
- Ensure ownership/admin invariants cannot be bypassed by UI or direct API requests.

### WP4 — User administration
- Add secure admin APIs for listing/searching users, viewing account status, activation/suspension, role assignment, and deletion lifecycle.
- Add an administration UI with audit trail and confirmation for destructive actions.
- Do not expose password hashes, bearer tokens, recovery tokens, or unnecessary personal data.

### WP5 — Groups and organization capability
- Map Afaq groups and organizations to workspace constructs where appropriate.
- Support scoped membership and role assignment without leaking records across workspaces.
- Preserve offline-first behavior for local data.

### WP6 — Security hardening and acceptance
- Verify CSRF/origin handling for browser cookie flows.
- Verify rate limits, one-time tokens, session rotation/revocation, and audit coverage.
- Review account enumeration and error-message behavior.
- Add focused automated coverage after implementation is ready; avoid unnecessary full-platform CI runs.

## Dependencies and constraints / وابستگی‌ها و محدودیت‌ها

- The current DaftarKar API and account schema are the source of truth.
- Full application sync remains incomplete and currently has limited entity coverage; account integration must not imply all application data is synchronized.
- Production account sync remains disabled until separate owner approval.
- Production database and migrations must not be changed during this integration branch.
- Do not copy Afaq's legacy PHP page controllers into DaftarKar's API.
- Any Jira/Confluence updates must reflect the same scope, decisions, evidence, and status as this document.

## Acceptance criteria / معیارهای پذیرش

- One authentication authority and one canonical session/device lifecycle.
- Local offline use does not require an account.
- Role and permission enforcement is server-side and workspace-scoped.
- Admin functions cannot be invoked by ordinary users through direct API calls.
- User/device/session lifecycle is auditable and supports targeted and global revocation.
- Account security actions invalidate affected credentials consistently.
- No Afaq production user records, credentials, or database schema are copied.
- No production migration or sync activation occurs without a separate explicit approval.
- Persian and English documentation remain aligned.

## Welcome and entry experience / تجربه صفحه شروع

The default application entry now opens a Word-style welcome screen. The account connection/login area is presented first, with a clearly separated **Continue offline** action directly beneath it. The offline action opens the existing local dashboard without requiring registration, sign-in, network access, or enabling cloud sync. The screen reuses the existing `AccountConnectionPanel`; it does not introduce a second authentication implementation. If production account UI remains disabled by runtime/build configuration, the page must continue to communicate that account access is unavailable until the separate owner approval is granted. This UI change does not enable account sync or alter production runtime configuration.

صفحه شروع پیش‌فرض برنامه اکنون به شکل صفحه خوش‌آمدگویی مشابه Word طراحی شده است: بخش ورود/اتصال حساب در ابتدا نمایش داده می‌شود و گزینه «ادامه به‌صورت آفلاین» بلافاصله زیر آن قرار دارد. این گزینه مستقیماً داشبورد محلی را باز می‌کند و به ثبت‌نام، ورود، اینترنت یا فعال‌سازی Sync نیاز ندارد. برای ورود حساب از `AccountConnectionPanel` موجود استفاده می‌شود و سیستم احراز هویت موازی ساخته نشده است. اگر رابط حساب در تنظیمات Production همچنان غیرفعال باشد، صفحه باید غیرفعال‌بودن ورود را تا زمان تأیید جداگانه مالک شفاف نشان دهد. این تغییر رابط کاربری، Sync را فعال نمی‌کند و تنظیمات Production را تغییر نمی‌دهد.

## Production account login gate / کلید مستقل ورود حساب در Production

Account login is now independently controlled from Workspace synchronization. The public runtime configuration for the next web deployment is:

```json
{
  "apiBaseUrl": "https://api.psqh.ir",
  "enableAccountLogin": true,
  "enableAccountSync": false
}
```

The account client uses the account-login gate; the Workspace synchronization controls and actions remain hidden unless the separate sync gate is true. The build-time login flag is `VITE_ENABLE_ACCOUNT_LOGIN_UI=true`; the legacy sync flag continues to control sync and is not required to enable login. No account data is migrated and no production database migration is executed by this change.

**Deployment boundary:** this commit updates the repository's public runtime-config template and application code only. The live file served from `https://app.psqh.ir/runtime-config.json` and the deployed web bundle are hosted outside the GitHub repository; no cPanel/hosting write connection is available in this session. Therefore the production site is not yet confirmed enabled. To complete activation, deploy this branch's web build and publish the exact runtime JSON above to the live app document root. Keep `enableAccountSync: false`.

ورود حساب اکنون کلید مستقل از همگام‌سازی فضای کاری دارد. فایل تنظیمات عمومی برای استقرار بعدی وب، مقدار `enableAccountLogin: true` و `enableAccountSync: false` را تنظیم می‌کند. کلاینت حساب از کلید ورود استفاده می‌کند و کنترل‌ها و عملیات Sync فقط با روشن‌شدن کلید مستقل Sync نمایش داده می‌شوند. مقدار ساخت `VITE_ENABLE_ACCOUNT_LOGIN_UI=true` نیز فقط رابط ورود را فعال می‌کند؛ کلید قدیمی Sync همچنان مخصوص همگام‌سازی است.

**محدودیت استقرار:** این Commit فقط کد و الگوی runtime config مخزن را تغییر می‌دهد. فایل زنده روی هاست `app.psqh.ir` و bundle مستقرشده خارج از GitHub هستند و در این نشست اتصال نوشتن به cPanel/هاست در دسترس نیست. بنابراین فعال‌شدن روی سایت Production هنوز تأیید نشده است. برای تکمیل، build وب این شاخه و JSON بالا باید روی document root سایت منتشر شوند؛ مقدار `enableAccountSync` حتماً false باقی بماند.
