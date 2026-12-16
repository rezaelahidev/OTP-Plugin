---
milestone: 16
issue: 62
title: M16.4 — Smart OTP Sender Provider
status: complete
---

# M16.4 — Smart OTP Sender Provider

## Status and final mode mapping

Smart delivery is selected only when the canonical `otp.sender_mode` is `smart`. It is one of the five production modes documented in [M16.6](m16-6-unified-sender-auth-integration.md) and [the provider runtime contract](melipayamak-provider-runtime.md).

## Verified provider request contract

The official MeliPayamak PHP REST SDK (`src/SmsRest.php`) constructs the SmartSMS endpoint:

`https://rest.payamak-panel.com/api/Smartsms/Send`

It sends a POST request using form-encoded fields:

| Field | Source |
|---|---|
| `username` | Legacy WebService username |
| `password` | Legacy WebService password/API key |
| `to` | Normalized Iranian recipient |
| `text` | Generated OTP content |
| `from` | Primary sender line |
| `fromSupportOne` | First fallback sender line |
| `fromSupportTwo` | Second fallback sender line |

The official PHP SOAP SDK separately exposes `SendSmartSMS` on `Smartsms.asmx` with the same operation parameters. This implementation deliberately uses the REST SDK contract and does not combine SOAP envelopes with the REST endpoint.

Official references:
- https://github.com/Melipayamak/melipayamak-php/blob/master/src/SmsRest.php
- https://github.com/Melipayamak/melipayamak-php/blob/master/src/SmsSoap.php
- https://github.com/Melipayamak/melipayamak-Lua/blob/master/RestClientAsync.lua

## Response handling and known limitation

The official PHP REST wrapper returns the raw response and does not provide a Smart-specific response decoder. The adapter reuses the established plugin REST response contract: a JSON object with `RetStatus` and `Value`; only `RetStatus = 1` and a numeric `Value` are accepted. It does not map undocumented Smart-specific error codes. A malformed response or transport/HTTP failure is indeterminate; an explicit non-success `RetStatus` is a generic provider rejection.

This is a compatibility assumption based on the shared MeliPayamak REST response contract already used by the plugin. If an operation-specific official response schema is supplied later and differs, the Smart decoder must be revised before expanding error-code mapping.

## Settings and validation

The `otp.smart_backup_lines` tuple maps by index:

1. Primary sender (`from`), required by the plugin.
2. First fallback (`fromSupportOne`).
3. Second fallback (`fromSupportTwo`).

All values are trimmed and limited to 32 bytes. The SDK requires both fallback arguments in the method call, but the reviewed official source does not state whether empty fallback strings are accepted by the service. The plugin preserves the three-value settings shape and sends an empty string when either fallback is left blank. Acceptance of blank fallback values remains a provider-contract assumption and should be confirmed before treating the fallback fields as optional. Credentials are taken only from the private Legacy WebService profile; the Console REST Auth Token profile is not interchangeable.

## Delivery and test behavior

- `MeliPayamakProviderConfiguration` validates Smart sender configuration and exposes the ordered sender values.
- `MeliPayamakOtpDeliveryGateway` dispatches Smart mode through the injectable REST transport.
- The Test tab sends through the currently selected mode; it does not force Direct OTP.
- Login, registration, verification, and resend continue to use the existing authentication service and gateway boundary.
- No automatic retries are introduced.
- Automated tests intercept WordPress HTTP requests and never send live SMS.

## Admin layout

Each Smart sender input is a separate `SettingsField` child of the card body. No two Smart inputs share a grid wrapper. The independent full-width layout is checked at desktop, tablet, and mobile viewport widths. Labels, field errors, and input IDs remain associated through the shared `TextControl` component.

## Verification

Configuration and mode validation are covered by `tests/phpunit/MeliPayamakProviderConfigurationTest.php`; request and response behavior is covered by `tests/phpunit/MeliPayamakRestOtpTransportTest.php`; authentication integration is covered by `tests/phpunit/AuthenticationServiceTest.php`. No live provider call is part of CI.
