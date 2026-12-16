---
milestone: 16
issue: 63
title: M16.5 — Custom REST SMS and Voice sender modes
status: complete
---

# M16.5 — Custom REST SMS and sender configuration

## Final sender mode contract

| Public mode | Adapter operation | Configuration |
|---|---|---|
| `default` | REST `SendOTP` | Legacy WebService credentials and sender line |
| `specific` | REST `SendSMS` | Legacy WebService credentials, sender line, and complete custom message |
| `service` | REST `BaseServiceNumber` | Legacy WebService credentials, approved `bodyId`, and ordered pattern arguments |
| `smart` | SmartSMS REST operation | Legacy WebService credentials and three ordered sender values |
| `voice` | Voice SOAP `SendVoiceOtp` | Legacy WebService credentials; no sender line |

`unconfigured` is the disabled state. The previous schema-v2 `specific` value meant Direct OTP and is migrated to `default` by the schema-v3 migration. The final `specific` meaning is exclusively custom REST SendSMS.

## Custom REST SMS mode

The `specific` mode sends the administrator's complete configured message through REST `SendSMS` using form-encoded request fields, including `isFlash=false`. The message is stored as `otp.custom_message` and must contain at least one `{{otp}}` token. Immediately before dispatch, the gateway replaces every occurrence with the generated challenge code. It does not call `BaseServiceNumber`, does not use a pattern body ID, and does not accept arbitrary message text from a browser request.

The same configured mode and message are used by login, registration, resend, and the explicit administrator test action. The test action accepts a recipient only; it generates the test code server-side.

## Admin settings ownership and experimental controls

- The Sender Mode card is in General, immediately after Credentials.
- `provider.pattern_body_id` is shown only for `service`.
- The OTP Provider diagnostic/configuration card is experimental and hidden by default.
- Pattern-variable controls are independently experimental and hidden by default.
- The plugin-root `.env` flags are `MELIPAYAMAK_OTP_EXPERIMENTAL_PROVIDER_CARD` and `MELIPAYAMAK_OTP_EXPERIMENTAL_PATTERN_VARIABLES`. Only exact value `1` enables each independently; they control admin presentation, not delivery-mode selection or provider activation.
- The standard `service` body ID field remains available when the pattern-variable editor flag is off.
- The custom-message OTP shortcut inserts `{{otp}}` at the caret or replaces the selected text and restores the caret after the controlled textarea update.

## Security, architecture, and lifecycle

Provider adapters own endpoint and request details. Authentication challenge creation, expiry, attempt limits, throttling, verification, resend eligibility, and failed-delivery cleanup remain in `AuthenticationService`. Credentials are read from the private Legacy WebService profile and never returned to the browser. Provider selection is server-side; public form payloads contain no sender mode, sender line, body ID, credentials, or provider payload.

The Voice SOAP transport remains isolated from REST transports. All five modes share the provider-independent `OtpDeliveryGateway`. No automatic retry is made for indeterminate provider outcomes. Provider tests use fake transports or intercepted WordPress HTTP requests; no live SMS or Voice request is allowed in CI.

## Migration and compatibility

- Schema-v1 installations migrate the old active provider operation to `default` or `service`, while preserving the canonical sender line or falling back to the old Login/Register line.
- Schema-v2 installations with `otp.sender_mode=specific` migrate to `default`, because that value represented Direct OTP before this issue. Missing custom-message data is initialized without activating the custom SMS mode.
- Legacy pattern-variable flat rows continue to normalize to one-part argument groups. The retained `provider.pattern_variant` compatibility field is ignored by runtime dispatch.
- Unknown/newer settings schema versions are not rewritten.

## Verification references

- Provider configuration: `tests/phpunit/MeliPayamakProviderConfigurationTest.php`
- REST payload and response contracts: `tests/phpunit/MeliPayamakRestOtpTransportTest.php`
- Voice SOAP contract: `tests/phpunit/MeliPayamakVoiceOtpTransportTest.php`
- Schema migration: `tests/phpunit/SettingsTest.php`
- Authentication delivery lifecycle: `tests/phpunit/AuthenticationServiceTest.php`
- Admin mode controls, placeholder insertion, experimental flags, persistence, and RTL: `tests/e2e/sender-modes-admin.spec.ts`
