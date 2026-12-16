---
milestone: 16
issue: 65
title: M16.7 — Five-Mode Sender Test Coverage
status: complete
---

# M16.7 — Five-Mode Sender Test Coverage

## Objective

Provide deterministic automated evidence for the final five-mode sender contract across provider configuration, transport contracts, authentication workflows, admin settings, and supported frontend templates. All tests use fake transports, intercepted WordPress HTTP requests, or isolated wp-env fixtures; no live SMS or Voice request is permitted.

## Canonical sender contract

| Mode | Operation | Mode-specific configuration |
|---|---|---|
| `default` | REST SendOTP | Legacy WebService credentials and sender line |
| `specific` | REST SendSMS | Legacy WebService credentials, sender line, and full custom message containing `{{otp}}`; every token is substituted |
| `service` | REST BaseServiceNumber | Legacy WebService credentials, approved `bodyId`, and ordered arguments containing OTP |
| `smart` | SmartSMS REST | Legacy WebService credentials and three ordered sender values; primary required |
| `voice` | Voice SOAP SendVoiceOtp | Legacy WebService credentials; no sender line |

The unsupported shared-line enumeration/selector remains out of scope. M16.3 / #61 remains not planned.

## Requirement-to-test traceability

| Requirement | Test evidence |
|---|---|
| Configuration validation and fail-closed behavior for all modes | `tests/phpunit/MeliPayamakProviderConfigurationTest.php` |
| Specific mode requires sender and OTP token; multiple tokens are replaced; service mode is separate from SendSMS | Provider configuration and `MeliPayamakRestOtpTransportTest.php` |
| Smart sender order and Voice SOAP arguments/error semantics | `MeliPayamakProviderConfigurationTest.php` and `MeliPayamakVoiceOtpTransportTest.php` |
| REST operation payloads, response envelopes, rejection, malformed response, and indeterminate outcomes | `MeliPayamakRestOtpTransportTest.php` |
| Version-1 active provider method migration and version-2 Direct OTP rename to default | `tests/phpunit/SettingsTest.php` |
| All five modes share login, registration, and resend delivery; challenge policy remains in AuthenticationService | `tests/phpunit/AuthenticationServiceTest.php` |
| Authentication forms remain provider-independent across supported templates | `tests/browser/authentication-form.spec.ts` |
| Experimental provider-card and pattern-editor flags are independent, default off, and enabled only by explicit `1` | `tests/phpunit/AssetsTest.php` |
| Mode-specific admin controls, conditional pattern body ID, custom message shortcut at caret/selection, experimental panel visibility, save/reload persistence, and RTL/LTR rendering | `tests/e2e/sender-modes-admin.spec.ts` |
| No live provider requests | Fake provider transports and intercepted WordPress HTTP API requests in provider tests; wp-env E2E uses the local test environment |

## Experimental flags

The plugin-root `.env` flags are:

- `MELIPAYAMAK_OTP_EXPERIMENTAL_PROVIDER_CARD`
- `MELIPAYAMAK_OTP_EXPERIMENTAL_PATTERN_VARIABLES`

Each flag is independently disabled when absent. Only the exact value `1` enables it. These flags control admin presentation only; they do not enable or select a delivery mode. The standard sender-mode controls and Service `bodyId` field remain available independently of the experimental pattern-variable editor.

## Security assertions

Provider test fixtures must not contain real credentials, OTPs, or customer data. Public authentication errors remain generic. Provider response bodies, full recipient numbers, credentials, and OTP values must not be logged or exposed to the browser. Provider acceptance is not handset delivery confirmation; ambiguous outcomes remain indeterminate and do not trigger automatic retries.

## CI completion evidence

Issue #65 was implemented in PR #102, merged to `main` on 2026-12-16 after all required CI checks passed. The merged PR contains the test traceability and the M16.7 implementation lessons. The CI workflow covers JavaScript quality/build/unit/browser checks, WordPress integration and Playwright E2E on PHP 8.3 and 8.4, and localization quality.
