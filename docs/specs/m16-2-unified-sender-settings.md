# M16.2 — Unified OTP sender settings (schema v3)

This document records the unified settings foundation. M16.5 follow-up extends its sender contract to five active methods while preserving the original option groups.

## Canonical configuration

- `otp.sender_mode` is the only sender-strategy selector.
- `otp.sender_line` stores the sender line for `default` and `specific` modes.
- `otp.custom_message` stores the complete custom REST SMS body for `specific`; `{{otp}}` is replaced with the generated challenge code immediately before sending.
- `provider` contains approved-pattern data only: `pattern_body_id`, retained `pattern_variant`, and ordered `pattern_variables`.

| Sender mode | Provider operation | Required configuration |
|---|---|---|
| `unconfigured` | None | None |
| `default` | REST SendOTP | Sender line |
| `specific` | REST Send SMS (`Send`) | Sender line and custom message containing `{{otp}}` |
| `service` | REST BaseServiceNumber | Positive `bodyId` and ordered pattern arguments |
| `smart` | SmartSMS REST operation | Three ordered sender-line values |
| `voice` | Voice SOAP operation | Legacy WebService credentials |

## Schema version 3 and migration

Schema v3 adds `otp.custom_message` and gives `specific` its new meaning. Existing schema-v2 installations that used `specific` for Direct OTP are migrated to `default`; all other sender modes and settings are preserved. Schema-v1 migration maps the old active `direct_otp` provider method to `default` and `pattern` to `service`. Migration is idempotent and performs no network requests.

## Runtime boundary

Provider adapters own endpoint details. The authentication service continues to own challenge creation, expiry, resend limits, and verification. Provider credentials remain private and are never exposed in browser bootstrap or REST settings responses. Custom messages are validated server-side and OTP substitution occurs immediately before the REST request.

All provider tests use intercepted WordPress HTTP requests or fake transports. CI must never send live SMS or Voice calls.
