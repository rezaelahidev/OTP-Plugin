---
milestone: 16
issue: 64
title: "M16.6 — Unified Sender Integration Across Authentication Workflows"
status: complete
---

# M16.6 — Unified Sender Integration Across Authentication Workflows

## Objective

Make the canonical `otp.sender_mode` selection authoritative for every OTP request initiated by Login/Register, independent of the selected authentication template or form purpose.

## Architecture decision

Retain the existing provider-independent `OtpDeliveryGateway` boundary and the single `MeliPayamakOtpDeliveryGateway` dispatcher. Do not introduce a second provider registry or duplicate mode-selection logic in controllers, forms, or templates.

- `Settings` owns the persisted schema, validation, migration, and credential redaction.
- `MeliPayamakProviderConfiguration::from_settings()` validates the private configuration and maps the canonical sender mode.
- `Plugin` is the composition root and injects the REST transport and the isolated Voice SOAP transport.
- `MeliPayamakOtpDeliveryGateway` dispatches the selected operation and normalizes provider results.
- `AuthenticationService` owns identity policy, OTP generation, challenge persistence, throttling, verification, resend eligibility, and failed-delivery cleanup.
- `AuthenticationController` is a thin REST adapter. The browser and renderer never choose a provider.

## Final supported mode contract

| `otp.sender_mode` | Runtime operation | Required mode-specific values |
|---|---|---|
| `default` | REST SendOTP | `otp.sender_line` |
| `specific` | REST SendSMS | `otp.sender_line` and `otp.custom_message` containing `{{otp}}` |
| `service` | REST BaseServiceNumber | `provider.pattern_body_id`, ordered pattern arguments containing an OTP part |
| `smart` | SmartSMS REST | Three ordered `otp.smart_backup_lines` values; primary is required |
| `voice` | Voice SOAP SendVoiceOtp | No sender line; Legacy WebService credentials |

`unconfigured` is the disabled state. All modes require the Legacy WebService credential profile. The Console REST/Auth Token profile is not interchangeable. Specific mode substitutes every `{{otp}}` occurrence in the full message at delivery time. Its configuration does not consume a pattern body ID.

Schema version 3 is the current settings contract. Version-1 active provider method values migrate to `default` or `service`; version-2 `specific` (which meant Direct OTP before custom SMS) migrates to `default`. See [M16.2 unified sender settings](m16-2-unified-sender-settings.md) for the full migration contract.

## Authentication workflow

1. Every form submits the canonical phone and `purpose` to `POST /auth/otp/request`.
2. `AuthenticationController` delegates to `AuthenticationService::request_otp()`.
3. The service applies login/registration policy, identity checks, rate limits, and challenge creation.
4. The injected `OtpDeliveryGateway` receives the canonical phone, generated code, and verified user context when available.
5. The configured provider gateway dispatches exactly one operation according to the validated server-side mode.
6. Accepted receipt metadata is retained only on the challenge record. Rejected or indeterminate delivery deletes the newly created challenge and returns a generic error; no automatic retry is attempted.
7. Resend repeats the same request route with the current form purpose and therefore uses the same server-side configuration.
8. Verification and account creation remain independent of provider-specific classes.

The same composition is used by the capability- and nonce-protected administrator test action. It accepts a recipient only, generates the test code server-side, and uses the currently selected configured sender mode.

## Form variants

The Basic, DigiKala, Snapp, Tapsi, and Occasion templates use the shared renderer and browser controller. Separate Login/Register panels appear only when configured registration custom fields require them. The form purpose is the only relevant request distinction; the provider mode is not embedded in markup or submitted by the browser.

## Explicit non-goals

- No dynamic shared sender-line catalogue or unsupported API. M16.3 (#61) was closed as not planned after the M16.1 official-contract audit found no supported enumeration operation.
- No changes to OTP generation, challenge schema, expiry, attempt limits, phone normalization, account policy, or public REST payloads.
- No new provider retry, queue, table, credential profile, or live-provider test.
- No independent provider selection in forms or controllers.

## Verification traceability

| Acceptance criterion | Implementation/evidence |
|---|---|
| All form variants share the canonical mode | Shared renderer/controller plus browser test across all five templates |
| SendOTP, SendSMS, BaseServiceNumber, SmartSMS, and Voice resolve correctly | Server-side provider configuration and gateway integration tests |
| Login and registration use the selected mode | Authentication service integration test exercises both purposes for every mode |
| Resend retains mode and purpose | Service and browser tests exercise resend for both purposes |
| Challenge lifecycle remains provider-independent | AuthenticationService lifecycle suite and accepted/rejected/indeterminate result assertions |
| Invalid configuration fails closed | Provider configuration tests and unavailable-gateway fallback in Plugin |
| No form hardcodes or submits provider selection | Browser payload assertions and repository search |
| No active legacy sender setting/service dependency | M16.2 migration; remaining legacy names are migration or historical documentation only |

## Security and operational constraints

- No live SMS or Voice request in automated tests.
- Credentials, OTPs, full phone numbers, and raw provider payloads are not added to logs or public errors.
- Provider errors remain normalized to `OtpDeliveryResult`; ambiguous outcomes do not trigger automatic retries.
- No changes to `rezaelahidev/melipayamak-agents`; it remains the external engineering team and source of reusable guidance.

## Completion

M16.6 implementation and integration coverage were merged. M16.7 adds the final five-mode admin/feature-flag/RTL/persistence regression coverage.


## M23 delivery-channel separation

This M16 document records the original schema-v3 implementation, where `otp.sender_mode` included the Voice SOAP operation. That five-value contract is historical for schema v3. M23 separates the visitor-facing delivery channel (`sms` or `voice`) from provider transport selection. In schema v4, `otp.sender_mode` selects only the SMS transport (`default`, `specific`, `service`, or `smart`); Voice SOAP is resolved from the server-side voice-channel configuration. Existing schema-v3 voice configurations migrate to the voice channel without changing the active delivery experience. The current M23 contract is [Delivery Channel Architecture](m23-delivery-channel-architecture.md).
