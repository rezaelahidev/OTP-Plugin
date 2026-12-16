---
milestone: 16
issue: 64
title: "M16.6 — Unified Sender Integration Across Authentication Workflows"
status: in-review
---

# M16.6 — Unified Sender Integration Across Authentication Workflows

## Objective

Make the canonical `otp.sender_mode` selection authoritative for every OTP request initiated by Login/Register, independent of the selected authentication template or form purpose.

## Architecture decision

Retain the existing provider-independent `OtpDeliveryGateway` boundary and the single `MeliPayamakOtpDeliveryGateway` dispatcher. Do not introduce a second provider registry or duplicate mode-selection logic in controllers, forms, or templates.

- `Settings` owns the persisted schema and credential redaction.
- `MeliPayamakProviderConfiguration::from_settings()` validates the private configuration and maps the canonical sender mode.
- `Plugin` is the composition root and injects the REST transport and the isolated Voice SOAP transport.
- `MeliPayamakOtpDeliveryGateway` dispatches the selected operation and normalizes provider results.
- `AuthenticationService` owns identity policy, OTP generation, challenge persistence, throttling, verification, resend eligibility, and failed-delivery cleanup.
- `AuthenticationController` is a thin REST adapter. The browser and renderer never choose a provider.

## Supported mode contract

| `otp.sender_mode` | Runtime operation | Required mode-specific values |
|---|---|---|
| `default` | REST SendOTP | `otp.sender_line` |
| `specific` | REST SendSMS | `otp.sender_line` and `otp.custom_message` containing `{{otp}}` |
| `service` | BaseServiceNumber Pattern | `provider.pattern_body_id`, ordered pattern arguments containing an OTP part. See the M16.5 follow-up for experimental editor behavior |
| `smart` | SmartSMS REST | Three ordered `otp.smart_backup_lines` values; the primary value is required |
| `voice` | Voice SOAP | No sender line; Legacy WebService credentials |

Specific mode substitutes every `{{otp}}` occurrence in the full message at delivery time. Its configuration does not consume a pattern body ID. Settings schema v3 migrates version 2 Direct OTP `specific` values to `default` before the gateway reads the private settings. See the [M16.5 follow-up](m16-5-custom-rest-sms-mode.md) for the sender settings contract.

All modes use the selected Legacy WebService credential profile. The Console REST/Auth Token profile is not substituted.

## Authentication workflow

1. Every form submits the canonical phone and `purpose` to `POST /auth/otp/request`.
2. `AuthenticationController` delegates to `AuthenticationService::request_otp()`.
3. The service applies login/registration policy, identity checks, rate limits, and challenge creation.
4. The injected `OtpDeliveryGateway` receives the canonical phone, generated code, and verified user context when available.
5. The configured provider gateway dispatches exactly one operation according to the validated server-side mode.
6. Accepted receipt metadata is retained only on the challenge record. Rejected or indeterminate delivery deletes the newly created challenge and returns a generic error; no automatic retry is attempted.
7. Resend repeats the same request route with the current form purpose, and therefore uses the same server-side configuration.
8. Verification and account creation remain independent of provider-specific classes.

The same composition is used by the capability- and nonce-protected administrator test action. It accepts a recipient only and never accepts arbitrary provider or message parameters.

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
| SendOTP, SendSMS, BaseServiceNumber, SmartSMS, and Voice resolve correctly | Server-side provider configuration and gateway integration test |
| Login and registration use the selected mode | Integration test exercises both purposes for every mode |
| Resend retains mode and purpose | Service and browser tests exercise resend for both purposes |
| Challenge lifecycle remains provider-independent | Existing AuthenticationService lifecycle suite plus accepted receipt assertions |
| Invalid configuration fails closed | Provider configuration tests and unavailable-gateway fallback in Plugin |
| No form hardcodes or submits provider selection | Browser payload assertions and repository search |
| No active legacy sender setting/service dependency | M16.2 schema/migration; remaining legacy names are migration/history documentation only |

## Security and operational constraints

- No live SMS or Voice request in automated tests.
- Credentials, OTPs, full phone numbers, and raw provider payloads are not added to logs or public errors.
- Provider errors remain normalized to `OtpDeliveryResult`; ambiguous outcomes do not trigger automatic retries.
- No changes to `melipayamak-agents`; it remains the external engineering team and source of reusable guidance.

## Review status

Implementation and focused regression coverage are prepared on the dedicated M16.6 branch. CI and independent review results must be recorded before this specification is marked complete.
