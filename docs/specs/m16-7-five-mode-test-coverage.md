---
milestone: 16
issue: 65
title: M16.7 — Five-Mode Sender Test Coverage
status: implementation
---

# M16.7 — Five-Mode Sender Test Coverage

## Objective

Provide deterministic automated evidence for the final five-mode sender contract across provider configuration, transport contracts, authentication workflows, admin settings, and supported frontend templates. All tests must use fake transports, intercepted WordPress HTTP requests, or isolated wp-env fixtures; no live SMS or Voice request is permitted.

## Canonical sender contract

| Mode | Operation | Mode-specific configuration |
|---|---|---|
| `default` | REST SendOTP | Sender line |
| `specific` | REST SendSMS | Sender line and full custom message containing `{{otp}}`; every token is substituted |
| `service` | REST BaseServiceNumber | Approved `bodyId` and ordered arguments containing OTP |
| `smart` | SmartSMS REST | Three ordered sender lines |
| `voice` | Voice SOAP | Legacy WebService credentials; no sender line |

The unsupported shared-line enumeration/selector remains out of scope. M16.3 / #61 remains not planned.

## Requirement-to-test traceability

| Requirement | Test evidence |
|---|---|
| Configuration validation and fail-closed behavior for all modes | `tests/phpunit/MeliPayamakProviderConfigurationTest.php` |
| Specific mode requires a sender and OTP token; multiple tokens are replaced; service mode is separate from SendSMS | Provider configuration and `MeliPayamakRestOtpTransportTest.php` |
| Smart sender order and Voice SOAP arguments/error semantics | `MeliPayamakProviderConfigurationTest.php` and `MeliPayamakVoiceOtpTransportTest.php` |
| REST operation payloads, response envelopes, rejection, malformed response, and indeterminate outcomes | `MeliPayamakRestOtpTransportTest.php` |
| Legacy schema-v2 Direct OTP `specific` migrates to `default` without changing the operation | `tests/phpunit/SettingsTest.php` |
| All five modes share login, registration, and resend delivery; challenge policy remains in AuthenticationService | `tests/phpunit/AuthenticationServiceTest.php` |
| Authentication forms remain provider-independent across supported templates | `tests/browser/authentication-form.spec.ts` |
| Experimental provider-card and pattern-editor flags are independent, default off, and enabled only by explicit `1` | `tests/phpunit/AssetsTest.php` |
| Mode-specific admin controls, conditional pattern body ID, custom message shortcut at caret/selection, experimental panel visibility, save/reload persistence, and RTL/LTR rendering | `tests/e2e/sender-modes-admin.spec.ts` |
| No live provider requests | Fake provider transports and intercepted WordPress HTTP API requests in provider tests; wp-env E2E uses the local test environment |

## Experimental flags

The plugin-root `.env` flags are:

- `MELIPAYAMAK_OTP_EXPERIMENTAL_PROVIDER_CARD=1`
- `MELIPAYAMAK_OTP_EXPERIMENTAL_PATTERN_VARIABLES=1`

Each flag is independently disabled when absent. Only the exact value `1` enables it. The standard sender-mode controls and the service `bodyId` field remain available independently of the experimental pattern-variable editor.

## Security assertions

Provider test fixtures must not contain real credentials, OTPs, or customer data. Public authentication errors remain generic. Provider response bodies, full recipient numbers, credentials, and OTP values must not be logged or exposed to the browser. Provider acceptance is not handset delivery confirmation; ambiguous outcomes remain indeterminate and do not trigger automatic retries.

## Completion gate

Mark this specification complete only after the relevant PHPUnit, WordPress integration, JavaScript/CSS lint, typecheck, localization, and Playwright suites have passed on the issue branch and their run evidence is recorded in the PR.
