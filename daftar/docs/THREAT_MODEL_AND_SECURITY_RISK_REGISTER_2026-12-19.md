# Threat Model and Security Risk Register — DaftarKar
# مدل تهدید و دفتر ریسک امنیتی دفتر کار

**Review date:** 2026-12-19
**Repository:** `payamsystem/DaftarKar-Private`
**Review baseline:** `6d48215af165c46b6305f659d251712d443ae7a1`
**Status:** Source-based threat model; not a penetration-test report or production certification.

## 1. Executive summary / خلاصه اجرایی

DaftarKar is a local-first, offline-first application with Browser/PWA and Tauri native clients, a PHP REST/MariaDB backend in source, optional Notes-only workspace synchronization, encrypted portable backup support, and GitHub-based build/release automation.

The most important security boundary is deliberate: the current public Sync UI remains disabled (`VITE_ENABLE_SYNC_ACCOUNT_UI=false`); the Android release manifest has no `INTERNET` permission; native Tauri CSP currently allows only local resources and IPC. Backend migrations and the Sync API exist in source/CI but have not been deployed to production. Therefore no real-user Sync or production migration is authorized by this document.

این سند بر پایه سورس، تنظیمات و آزمون‌های ثبت‌شده تهیه شده است. وجود کد یا موفقیت CI به معنی استقرار عملیاتی، آزمون نفوذ، پذیرش دستگاه واقعی یا تأیید حقوقی نیست.

## 2. Scope, assumptions and security objectives / دامنه و فرض‌ها

**In scope:** Web/PWA, Windows, Linux, macOS, Android, iOS, browser storage, Tauri IPC/capabilities, PHP API, MariaDB schema, account/session lifecycle, Workspace authorization, Notes Sync, Snapshot resync, portable backup/import/export, privacy notices, CI, dependencies, signing material and release artifacts.

**Out of scope for this review:** live cPanel/hosting configuration, production database, actual mail delivery, live website headers, marketplace review, physical iOS/macOS acceptance, external penetration testing and legal advice. These require separate evidence.

Security objectives:
- Keep local business, customer and financial data confidential and intact.
- Preserve offline operation and never make network access a prerequisite for local data entry.
- Enforce server-side identity, membership and Workspace authorization; never trust a client-supplied Workspace identifier.
- Prevent silent loss, cross-Workspace disclosure, replay and partial Snapshot replacement.
- Keep credentials and signing secrets out of application data stores, source, logs and artifacts.
- Make data export, backup, account deletion and retention behavior explicit and recoverable.
- Minimize permissions and network destinations; obtain informed opt-in before transmitting user data.

## 3. Assets and impact / دارایی‌ها

| Asset | Examples | Primary impact if compromised |
|---|---|---|
| Local business database | Notes, Finance, Obligations, CRM, Projects, Tasks, Reminders | Confidentiality, integrity, availability |
| Local sync state | Outbox, conflicts, tombstones, cursors, Snapshot staging | Cross-Workspace disclosure, replay, loss or corruption |
| Portable exports | Encrypted backup, legacy/plaintext backup, CSV | Bulk disclosure or malicious restore |
| Account identity | Email, password hash, verification/recovery tokens | Account takeover and privacy |
| Sessions and devices | Access/refresh token hashes, device registrations, secure-store token | Unauthorized access and persistence |
| Workspace data | Membership, role, owner, shared records | IDOR, privilege escalation, tenant isolation failure |
| Signing material | Android keystore, passwords, certificate fingerprint | Publisher impersonation and malicious releases |
| Build pipeline | Source, lockfiles, Actions, third-party actions, SBOM | Supply-chain compromise |
| Audit and rate-limit data | Security events, IP/email HMAC subjects | Detection failure or privacy leakage |
| Public trust material | Privacy policy, release notes, support and publisher identity | Misleading disclosure and marketplace rejection |

## 4. Trust boundaries and data flows / مرزهای اعتماد

1. **Browser/PWA boundary:** application JavaScript executes within a browser origin; IndexedDB and service-worker storage are controlled by the browser profile. A same-origin XSS or compromised dependency can act with the user's application privileges.
2. **Tauri WebView ↔ native commands:** frontend calls a constrained IPC surface. Desktop default capability grants core defaults; Android capability adds local-notification permissions and app exit. Native commands and capability files are privileged boundaries and must remain allowlisted.
3. **Device OS secure storage:** Windows Credential Manager, macOS Keychain, Linux Secret Service, Android Keystore/EncryptedSharedPreferences and iOS Protected Keychain have source implementations. Current Mock/compile evidence is not proof of interactive acceptance on real devices.
4. **Client ↔ API:** web account pilot is conditional on same-origin HTTPS build configuration. Native networking is intentionally not enabled in the current release configuration. Any future API origin, TLS, CSP and platform network permission change must be reviewed together.
5. **PHP API ↔ MariaDB:** server derives principal and membership from authenticated session, validates Workspace access, applies transaction/idempotency/revision rules and stores Sync ledger/Snapshot metadata. CI MariaDB is ephemeral, not production.
6. **Server ↔ email MTA:** verification/recovery messages use host mail transport in source; delivery, bounce handling and sender DNS are not yet operationally accepted.
7. **Source ↔ GitHub Actions ↔ artifacts:** workflows install locked dependencies, run tests/security audit and generate SBOMs. Protected signing Environment and secret configuration must be checked in GitHub Settings; source alone cannot prove secret presence or reviewer rules.

## 5. Threat actors / مهاجمان محتمل

- A person with physical access to an unlocked or stolen device.
- A malicious or compromised browser extension, injected script, dependency or web-hosting account.
- A network attacker attempting interception, downgrade or replay.
- A compromised user account or malicious Workspace member.
- An attacker exploiting IDOR, weak authorization, race conditions or malformed API payloads.
- A compromised cPanel account, PHP runtime, database or mail transport.
- A compromised GitHub account, workflow, third-party Action, package registry or signing secret.
- A user who imports a malicious, malformed or untrusted backup.

## 6. Threat register / دفتر تهدیدها

Ratings are qualitative source-review priorities (Critical / High / Medium / Low), not measured likelihood. A control is considered implemented only where the cited source/test exists; production and physical-device acceptance remain separate.

| ID | Threat / scenario | Current controls and evidence | Residual risk / required gate | Priority |
|---|---|---|---|---|
| T-01 | Device theft or another local OS user reads business data | App-local storage; OS account/device protection; encrypted portable backup option | IndexedDB/WebView database is not application-layer encrypted across platforms; plaintext CSV and legacy/plain backup remain possible. Document device encryption, lock-screen and secure deletion limits. | High |
| T-02 | Backup disclosure or malicious backup import | Versioned Argon2id + AES-256-GCM encrypted backup format; restore validation and local safety snapshots | Plaintext export/import remains; backup password strength and recovery are user-controlled. Fuzz malformed archives and verify restore rollback on real devices. | High |
| T-03 | XSS or dependency compromise steals local data / acts as user | CSP source policy, dependency audit, npm lockfile, browser E2E and CSP preview audit | Live hosting headers are unverified; CSP preview is not a production header test. XSS can read app data within origin. Verify deployed headers and keep dependency/action provenance reviewed. | High |
| T-04 | Unauthorized Tauri IPC or native capability abuse | Explicit Tauri capability files; desktop default limited to core defaults and own save-file command; Android capability limited to notifications/exit | Audit all registered commands/plugins and generated platform permissions against final artifacts; physical OS acceptance remains open. | High |
| T-05 | Network interception or unintended transmission | Android release manifest has no INTERNET permission; native CSP connect-src is self/IPC; Sync UI flag remains false | Web pilot now has an exact-origin credentialed CORS/CSRF path for the planned `psqh.ir` → `api.psqh.ir` topology. Live API origin/TLS, Web CSP `connect-src`, cPanel runtime, privacy wording and browser acceptance remain gates; public Sync stays disabled. | High |
| T-06 | Account takeover via password, refresh token or recovery flow | Password hashing, one-time hashed action tokens, refresh rotation/replay detection, session/device revocation, rate limiting | Actual SMTP delivery, account recovery abuse tests, credential-stuffing controls and production proxy/TLS configuration are not accepted. | High |
| T-07 | IDOR or cross-Workspace access | Server derives principal from session and checks membership; transaction-level membership recheck and fixed membership→Workspace lock order; MariaDB race tests | Real staging with multiple accounts/devices and negative authorization tests is still required. | High |
| T-08 | Revocation race allows Push/Pull after membership removal | Membership row locking and independent-process MariaDB tests for Push and Pull | Test on deployed DB engine/version and under staging load; CI is not production evidence. | High |
| T-09 | Stale cursor or partial Snapshot corrupts local data | Immutable Snapshot pages, canonical SHA-256/metadata validation, Dexie staging and atomic Workspace-scoped swap, collision quarantine and replay from boundary | Two physical devices, network interruption, restore/replay and load testing remain open. Session resume after process restart is not supported. | High |
| T-10 | Duplicate/replayed operation mutates data twice | Operation idempotency, revision checks, deterministic server sequence and transaction tests | Validate behavior against deployed schema and retry behavior on unreliable real networks. | Medium |
| T-11 | Token or PII leaks through logs, screenshots or URLs | Hash-only server token storage; generic native errors; runbooks prohibit recording credentials; IP/email rate-limit subjects use HMAC | Review every new log/audit field and hosting access logs; test redaction in staging. | Medium |
| T-12 | Account deletion removes shared Workspace data or leaves personal data indefinitely | Verified deletion request/confirmation/cancellation API and read-only dry-run tooling; restrictive foreign keys | Final purge/anonymization, grace period, legal holds, email reuse, backup expiry and retention job are not implemented or approved. | High |
| T-13 | Signing key theft or publisher impersonation | Production release requires external keystore + environment secrets; unverified APK naming; verifier checks package/version and pinned certificate SHA-256; protected Environment intended | Verify actual Environment reviewers/deployment rules and secret configuration; confirm offline backup and recovery of permanent key. Never upload secrets to chat or repository. | High |
| T-14 | CI/package supply-chain compromise | npm lockfile + npm ci; dependency advisory audit; npm/Rust SBOM; pinned immutable SHAs for sensitive Android release actions | Continue auditing transitive dependencies, workflow permissions, action SHAs, artifact provenance and SBOM retention. | High |
| T-15 | Malicious or unsafe marketplace artifact | Android collector/verifier separates unverified from verified APK; exact certificate fingerprint gate; release workflow is manual | Submission, store review, listing identity, permissions and exact artifact checksum remain manual gates. | Medium |
| T-16 | Privacy policy misstates live behavior | In-app and public Persian policies describe local-first, conditional account/Notes pilot, exports and platform differences | `https://psqh.ir/privacy/` live deployment and header/content parity are not verified; update both copies together after any behavior change. | High |
| T-17 | Mail or hosting misconfiguration exposes account data | HTTPS intended; PHP API uses server-side auth and prepared DB access | cPanel TLS, trusted proxy, security headers, filesystem permissions, DB backup, MTA delivery and incident recovery need a real staging/hosting review. | High |
| T-18 | Snapshot/ledger retention cleanup deletes data still needed for restore | No pruning/compaction or cleanup scheduler is currently run; stale-cursor full resync exists in code | Do not advance retained floor, prune ledger or delete Snapshot rows until restore/replay, retention and backup expiry are approved and tested. | High |

## 7. Existing security controls and verification map / کنترل‌های موجود

| Control area | Source/test evidence | What it proves | What it does not prove |
|---|---|---|---|
| Web and client quality | Shared Validation: `npm ci`, typecheck, lint, Vitest coverage, architecture/database audits, browser E2E; CSP browser audit on relevant web changes | Repeatable source checks on the tested commit | Live-site headers, absence of all XSS, device behavior |
| Dependency supply chain | Dependency advisory workflow; npm/Rust SBOM workflow; committed `@vitest/coverage-v8@5.1.2` and lockfile | Dependency inventory and configured advisory checks; reproducible npm install | No unknown vulnerabilities or compromised upstream |
| PHP/API | PHP syntax/API contract and MariaDB integration tests | Tested application behavior against ephemeral CI database | Production cPanel configuration, real TLS, mail delivery or production migration |
| Sync correctness | Vitest and MariaDB tests for idempotency, cursor, Snapshot digest, atomic swap, revocation and race | Specific invariants under test fixtures | Physical multi-device acceptance, real network and load behavior |
| Android signing | Manual-only market workflow and certificate fingerprint verifier | Artifact is signed by the configured expected certificate when workflow succeeds | Keystore backup, store acceptance or physical device QA |
| Backup | Argon2id/AES-256-GCM encrypted portable format and restore tests | Encryption/authentication of that export format | Encryption of live IndexedDB, local snapshots, memory or plaintext exports |

## 8. Release and operational security gates / گیت‌های پیش از انتشار و عملیات

The following must remain closed until independently evidenced:
1. Do not enable public Sync or add Android `INTERNET` permission until API staging, threat review, API origin, TLS, CSP, privacy notice, consent UX and platform-specific network policy are accepted together.
2. Do not run production migrations or deploy backend migrations 001–009 until staging migration, backup and recovery rehearsal, hosting compatibility and rollback are approved.
3. Do not prune/compact Sync ledger or delete Snapshot data until restore/replay and retention policy are approved.
4. Do not run account purge until grace period, legal/operational holds, shared Workspace disposition, backup expiry/replay and audit retention are approved.
5. Do not submit a marketplace artifact until exact APK/AAB, checksum, signing fingerprint, package/version, permissions, publisher identity, listing text, privacy URL and physical-device acceptance are verified.
6. Do not claim macOS/iOS acceptance without signed device builds and real hardware tests.
7. Keep signing keys outside Git and chat; store only in protected GitHub Environment secrets or approved secure offline custody.

## 9. Priority remediation plan / برنامه اصلاحی اولویت‌دار

**P0 — before any network Sync rollout**
- Provision isolated, disposable API + MariaDB staging and run the operational acceptance runbook with two accounts and two physical devices.
- Verify native credential storage interactively on each target OS intended for Sync.
- Verify real HTTPS/TLS, API origin, CSP/connect-src, Android network permission, privacy disclosure and opt-in as one coordinated change.
- Run backup/restore/replay and measure Snapshot locking under controlled load.

**P1 — before marketplace submission**
- Verify protected Android signing Environment configuration and permanent keystore backup/recovery.
- Verify final artifact signature/fingerprint, versionCode, package ID and merged permissions.
- Complete license notices, Persian store listing, support route and live privacy URL; submit manually and record actual review outcome.

**P1 — before account lifecycle production use**
- Approve retention and deletion policy; implement purge/anonymization only after legal/operational decisions.
- Verify mail delivery, trusted proxy, hosting headers, DB backup/restore and incident response.

**P2 — cross-platform assurance**
- Complete signed macOS/iOS device builds and acceptance.
- Complete Windows Authenticode and exact Release artifact acceptance.
- Perform independent penetration test and document findings before enabling network Sync broadly.

## 10. Review cadence and change triggers

Re-review this model whenever any of the following changes: API origin or deployment, Sync feature flag, platform network permissions, Tauri capabilities/plugins/commands, auth/session lifecycle, backup/import/export format, account deletion/retention, CSP, dependency/workflow/signing configuration, telemetry/analytics, or marketplace distribution.

**Evidence rule:** each risk can move to Accepted/Closed only with a linked commit or configuration, named test/evidence, target platform/environment, date and explicit residual-risk owner. CI success alone never closes a production or physical-device gate.

## 11. References

- `SECURITY.md`
- `daftar/docs/ROADMAP.md`
- `daftar/docs/PROJECT_STATUS.md`
- `daftar/docs/SYNC_OPERATIONAL_ACCEPTANCE_RUNBOOK_2026-12-19.md`
- `daftar/docs/MVP_RELEASE_ACCEPTANCE_RUNBOOK_2026-12-18.md`
- `daftar/docs/ANDROID_MARKET_SIGNING_HARDENING_2026-12-14.md`
- `daftar/docs/PUBLIC_PRIVACY_POLICY_2026-12-14.md`
- `daftar/src/pages/about/Privacy.tsx`, `site/privacy/index.html`
- `server/src/Auth`, `server/src/Sync`, `server/src/Account`, `server/migrations/001–009`
- `daftar/src-tauri/capabilities`, Android release manifest and Gradle signing configuration

---

## خلاصه فارسی وضعیت ریسک

- **بالا و مسدودکننده Sync:** نبود staging واقعی و آزمون دو دستگاه، پذیرش تعاملی OS credential store، عدم تأیید API origin/TLS/CSP/permission، و عدم انتشار/تطبیق زنده سیاست حریم خصوصی.
- **بالا و مسدودکننده انتشار Android:** تأیید تنظیمات Environment و پشتیبان امن keystore، تطبیق امضای artifact دقیق، permission inventory، license notices و پذیرش فروشگاه.
- **بالا و مسدودکننده عملیات حساب:** سیاست retention و purge نهایی تصویب/پیاده نشده؛ ایمیل واقعی و تنظیمات هاست هنوز عملیاتی تأیید نشده‌اند.
- **محدودیت بنیادی داده محلی:** رمزگذاری Backup قابل‌حمل به معنی رمزگذاری سراسری IndexedDB/WebView یا فایل CSV نیست.
- هیچ‌یک از موارد بالا با سبزشدن CI به‌تنهایی بسته نمی‌شوند.
