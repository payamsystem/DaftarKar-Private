# Account email delivery — SMTP configuration

DaftarKar account verification, resend-verification, email-change verification and password recovery use the shared `AccountMailer`.

## Supported transport

- Preferred: authenticated SMTP over implicit TLS (`ssl`, normally port 465) or STARTTLS (`tls`, normally port 587).
- Peer and hostname certificate verification are enabled; certificate validation is never disabled.
- SMTP credentials are read only from process environment/private configuration and must never be committed, logged, copied into tickets, or shared in chat.
- If `SMTP_HOST` is absent, the legacy PHP `mail()` transport remains available. A successful local mail handoff is not proof of inbox delivery.

## Private configuration keys

Add these keys to the existing private PHP configuration array at the host's already-established private path. Keep the existing database and application values unchanged.

```php
return [
    // Keep all existing private settings here.
    'MAIL_FROM' => 'verified-sender@example.com',
    'MAIL_FROM_NAME' => 'DaftarKar',
    'SMTP_HOST' => 'smtp.example.com',
    'SMTP_PORT' => '587',
    'SMTP_ENCRYPTION' => 'tls',
    'SMTP_USERNAME' => 'smtp-account@example.com',
    'SMTP_PASSWORD' => 'PROVIDED-PRIVATELY-BY-MAIL-PROVIDER',
];
```

The example values are placeholders, not working credentials. Use the provider's exact SMTP hostname, port, TLS mode, username and generated SMTP password. The sender must be authorized by that provider.

## Delivery acceptance

1. Confirm the sender domain's SPF and DKIM records and a suitable DMARC policy with the mail provider.
2. Trigger one registration verification email to an owner-controlled real inbox.
3. Confirm arrival, sender identity, message headers, and that the one-time code works once.
4. Trigger one password-recovery message and confirm the same delivery and one-time-use behavior.
5. Check provider delivery/bounce logs if the message is delayed or rejected. Do not repeatedly submit requests; rate limits apply.
6. Record only pass/fail, UTC time, provider message identifier (if non-sensitive), and sanitized diagnostics. Never record the code, full message, credentials, or personal account data.

## Security and operations

- SMTP requires TLS; authenticated SMTP over cleartext is not supported.
- The application intentionally does not expose SMTP configuration through public runtime JSON or account API responses.
- Delivery errors are logged as sanitized application error identifiers; SMTP passwords and one-time codes must not be logged.
- Changing transport configuration does not enable Account Sync. Keep `enableAccountSync=false` and `VITE_ENABLE_SYNC_ACCOUNT_UI=false`.
