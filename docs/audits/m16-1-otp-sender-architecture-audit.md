---
milestone: 16
issue: 59
title: M16.1 — OTP Sender Architecture & API Contract Audit
status: historical-discovery-snapshot-superseded-by-m16-8
scope: read-only repository and external API discovery
---

# M16.1 — OTP Sender Architecture & API Contract Audit

> **Historical snapshot — superseded:** This audit accurately described the pre-M16.2 repository state when it was written. Its findings about schema version 1, active legacy controls, two supported operations, and missing SmartSMS/Voice runtime are no longer current. M16.2–M16.7 implemented the unified schema-v3 five-mode runtime. For current behavior, use [M16.8 final sender review](m16-8-final-sender-review.md) and [the provider runtime contract](../specs/melipayamak-provider-runtime.md). This file is retained as historical discovery evidence; do not use its old inventory as an implementation checklist.

## 1. Executive findings

The repository already has a sender-mode control and sender-related settings, but they are **not currently the runtime source of truth**.

- The admin UI and settings DTO expose `otp.sender_mode` with `unconfigured`, `specific`, `service`, `smart`, and `voice` values.
- The admin UI also exposes `otp.sender_line` and exactly three `otp.smart_backup_lines` values.
- The legacy `login_register.line_number` remains in the Login/Register panel and is separately persisted.
- The old `general.send_voice_logic` and `general.smart_sms_logic` toggles remain persisted and rendered.
- The production composition root does **not** select a sender based on those controls. `MeliPayamakProviderConfiguration::from_settings()` selects only `provider.delivery_method` (`direct_otp` or `pattern`), and the gateway routes only those two operations.
- The current runtime supports MeliPayamak direct OTP and approved pattern delivery only. SmartSMS and Voice OTP are not wired into the production gateway.

This means the main M16 task is not simply renaming one field. It must reconcile two existing mode axes (`otp.sender_mode` and `provider.delivery_method`), remove the legacy toggles without losing saved settings, and establish one authoritative runtime configuration.

## 2. Repository baseline and exact boundaries

### Settings and admin presentation

| Responsibility | Current source | Observed behavior |
|---|---|---|
| Persisted settings / validation / public DTO | `includes/Admin/Settings.php` | Owns the non-autoloaded `melipayamak_otp_settings` option, defaults, strict full-object validation, normalization, credential write handling and credential redaction |
| Admin settings type/defaults | `src/admin/settings.ts` | Mirrors the PHP settings shape, including `login_register.line_number`, `otp.sender_mode`, `otp.sender_line`, `otp.smart_backup_lines`, and the two General toggles |
| Admin controls | `src/admin/components/SectionPanels.tsx` | Keeps legacy line number under Login/Register; sender-mode and sender-line controls under OTP Settings; Smart mode currently renders three backup-line controls; old SmartSMSLogic and SendVoiceLogic toggles remain under General |
| Tab checklist labels | `src/admin/tabs.ts` | Still mentions SmartSMSLogic and SendVoiceLogic |
| Admin E2E | `tests/e2e/admin-tabs.spec.ts` | Explicitly expects `#login-line-number`, `#send-voice-logic`, and `#smart-sms-logic` |
| Admin settings tests | `tests/admin-settings.test.ts`, `tests/phpunit/SettingsTest.php` | Assert persistence of the legacy line and General toggles |

The current PHP settings schema version is **1**. The PHP validator requires all top-level groups and exact group fields, and returns a normalized settings object. `docs/specs/m15-3-professional-admin-settings-ui.md` also records that M15.3 intentionally preserved existing storage paths and did not change schema version or provider behavior.

### Current sender controls

Current sender-mode values in `SectionPanels.tsx`:

| Value | Current UI meaning |
|---|---|
| `unconfigured` | No sender selected |
| `specific` | Specific line; displays `otp.sender_line` |
| `service` | Service/shared line; currently no verified dynamic line selector |
| `smart` | Smart with three values in `otp.smart_backup_lines` |
| `voice` | Voice |

The UI stores these values, but the provider configuration class does not read `otp.sender_mode` or `otp.smart_backup_lines`. The current smart UI therefore does not cause SmartSMS delivery.

The three Smart line controls are currently wrapped in `.otp-app__field-grid`, so they can share a horizontal grid row. This does not meet the M16 requirement: each Smart input must occupy its own independent full-width row at desktop, tablet and mobile, with its own label, help/validation text and accessible association.

### Production delivery and authentication path

| Boundary | Exact source | Current responsibility |
|---|---|---|
| WordPress composition root | `includes/Plugin.php` | Reads the private option, builds provider configuration, chooses configured or unavailable gateway, injects it into AuthenticationService and the admin test controller |
| Provider configuration | `includes/Provider/MeliPayamakProviderConfiguration.php` | Accepts only Legacy WebService credentials and `provider.delivery_method`; direct OTP requires `otp.sender_line`; pattern requires body ID and valid ordered variables |
| Delivery contract | `includes/Authentication/OtpDeliveryGateway.php` | Single provider-independent delivery boundary |
| Provider gateway | `includes/Provider/MeliPayamakOtpDeliveryGateway.php` | Routes `direct_otp` or `pattern`; no SmartSMS/Voice sender branch |
| REST transport | `includes/Provider/MeliPayamakRestOtpTransport.php` | Fixed HTTPS JSON requests to `SendOTP` and `BaseServiceNumber`; TLS verification enabled, redirects disabled, bounded timeout, strict response envelope |
| Authentication application service | `includes/Authentication/AuthenticationService.php` | Owns phone normalization, verification/registration policy, rate limiting, challenge generation/persistence, delivery invocation, failed-send cleanup, verification and resend cooldown |
| Public REST adapter | `includes/Authentication/AuthenticationController.php` | Exposes request, verify and password-login routes; sender configuration is not accepted from browser input |
| Frontend renderer | `includes/Frontend/AuthenticationFormRenderer.php` | One renderer for all four templates and all embeds |
| Frontend controller | `assets/js/authentication-form.js` | Calls the same OTP request route for first send and resend; does not choose a provider or pass sender mode |

The request flow is:

1. Login or registration form submits `phone` and `purpose` to `POST /wp-json/melipayamak-otp/v1/auth/otp/request`.
2. `AuthenticationController` delegates to `AuthenticationService::request_otp()`.
3. The service validates purpose and policy, resolves verified identity, enforces cooldown/rate limits, generates and stores a challenge, then calls `OtpDeliveryGateway::deliver()`.
4. The configured MeliPayamak gateway dispatches according to `provider.delivery_method`; failed or indeterminate delivery deletes the new challenge and returns a generic error.
5. Resend repeats the same request path and lifecycle; it does not call a separate provider operation.
6. OTP verification uses `/auth/otp/verify`; password login uses `/auth/password/login` and does not send an OTP.

### Form variants

- `AuthenticationFormRenderer::render()` is the shared renderer for Basic, Digikala, Snapp and Tapsi presentation.
- When registration is enabled and registration custom fields exist, `AuthenticationFormModel::uses_separate_forms()` selects two tabbed forms: login and registration. The custom fields are rendered only in registration.
- When there are no custom fields, the renderer uses one unified login/registration form experience. The registration trigger is available in the password-mode path as implemented today.
- Login and registration requests still converge on the same backend OTP request service. The purpose is `login` or `registration`.
- Registration phone ownership is verified by OTP even when password is the selected registration credential. The selected delivery mode must therefore apply to registration OTP as well as login OTP.

## 3. Identifier and persistence inventory

The following exact identifier search was run against the repository default branch.

| Identifier | Current references / meaning |
|---|---|
| `login-line-number` | `src/admin/components/SectionPanels.tsx`; `tests/e2e/admin-tabs.spec.ts` |
| `login_register.line_number` | `src/admin/settings.ts`; `includes/Admin/Settings.php`; `src/admin/components/SectionPanels.tsx`; `docs/specs/admin-settings-panel.md`; `tests/admin-settings.test.ts` |
| `otp.sender_mode` | PHP validation and normalized DTO; TypeScript settings/defaults; OTP Settings UI. Not read by production provider configuration |
| `otp.sender_line` | PHP defaults/validation; TypeScript defaults; sender UI; direct OTP provider configuration; settings tests |
| `otp.smart_backup_lines` | PHP defaults/validation (exactly three strings); TypeScript defaults; Smart sender UI. Not read by production provider configuration |
| `general.send_voice_logic` | PHP defaults/validation/DTO; TypeScript defaults; General toggle; admin settings tests; admin settings spec and translations. No production delivery use found |
| `general.smart_sms_logic` | Same pattern as Voice toggle. No production delivery use found |
| `SendVoiceLogic` / `SmartSMSLogic` | General UI, tab checklist, M15.3/admin settings specs, POT and Persian PO catalogs |

No literal `otp-sender-mode` or `otp-sender-line` identifiers were found in the default-branch code search. The existing conceptual control is `otp.sender_mode`; the requested DOM ID/name and canonical setting contract still need to be specified in M16.2.

### Compatibility implications

- `login_register.line_number` is persisted and surfaced to the admin but is not consumed by the M14 provider gateway.
- `otp.sender_line` is consumed by the current direct-OTP configuration and is required when `provider.delivery_method = direct_otp`.
- `otp.smart_backup_lines` is currently stored/validated but unused by delivery.
- `otp.sender_mode`, `general.send_voice_logic`, and `general.smart_sms_logic` are currently UI/storage-only.
- `provider.delivery_method` is the actual runtime selector today.
- The Legacy WebService credential profile is the only credential profile accepted by the current provider configuration. The Console REST/Auth Token profile is not interchangeable and is not used by this adapter.

M16.2 must define a deterministic, idempotent migration/normalization strategy before deleting or renaming any old keys. It must account for conflicting old values, retain existing sender credentials/lines, avoid accidental live-mode changes, and keep the public DTO credential-redacted. The exact precedence for conflicting values is a product decision; do not silently infer it.

## 4. Independently inspected MeliPayamak API evidence

### A. Existing M14 REST methods

M14 PR #49 and `docs/specs/melipayamak-provider-runtime.md` document and implement:

| Mode | REST endpoint | Request contract | Sender-line behavior |
|---|---|---|---|
| Direct OTP | `https://rest.payamak-panel.com/api/SendSMS/SendOTP` | POST JSON: `username`, `password`, `to`, `from`, `code` | Dedicated sender line is mandatory |
| Approved pattern | `https://rest.payamak-panel.com/api/SendSMS/BaseServiceNumber` | POST JSON: `username`, `password`, `to`, `bodyId`, ordered `text` | No `from` parameter; the approved shared-service pattern/body is identified by `bodyId` |

The current REST transport accepts only the documented JSON response object containing `Value` and `RetStatus`, with `RetStatus = 1` and a numeric receipt value. It does not accept a scalar response or alternate envelope.

Official REST references already recorded by M14:
- Direct OTP: https://docs.melipayamak.com/webservice-rest/rest-sending/rest-send-otp?lang=fa
- Shared-service pattern: https://docs.melipayamak.com/webservice-rest/rest-shared-number/rest-base-service-number?lang=fa

### B. SmartSMS

The provider's official PHP sample repository contains `SmsSoap.php`. It builds the Smart service WSDL URL using the service name `Smartsms` and invokes `SendSmartSMS` with these parameters:

- `username`
- `password`
- `to`
- `text`
- `from`
- `fromSupportOne`
- `fromSupportTwo`

Source: https://github.com/Melipayamak/melipayamak-php/blob/master/src/SmsSoap.php

This is a SOAP/ASMX service sample, not evidence for a REST JSON request. The method result is read from `SendSmartSMSResult`. The source sample does not provide a complete, stable typed response schema in the code shown. The endpoint family is `/post/Smartsms.asmx`; the official PHP wrapper constructs its WSDL URL as `http://api.payamak-panel.com/post/Smartsms.asmx?wsdl`.

**Contract status:** method name and seven input parameter names are corroborated by the provider's own PHP sample. The exact production transport scheme, SOAPAction/namespace, request/response types, success/error values, and whether the HTTPS `?op=SendSmartSMS` URL supplied in the task is intended as the SOAP operation endpoint still require confirmation from the provider's current API documentation/WSDL. Do not send JSON or assume form-encoded POST for this ASMX operation.

The three line parameters represent the primary sender plus two fallback/support sender lines. A third-party client description says the provider attempts `from`, then `fromSupportOne`, then `fromSupportTwo`; this ordering should be confirmed against the official SmartSMS contract before it is treated as guaranteed failover behavior.

### C. Voice OTP

The same official PHP sample builds the Voice service WSDL URL using `Voice` and calls `SendVoiceOtp` with:

- `username`
- `password`
- `to`
- `code`

The method result is read from `SendVoiceOtpResult`.

Source: https://github.com/Melipayamak/melipayamak-php/blob/master/src/SmsSoap.php

Unlike SmartSMS, the Voice OTP method shown has **no sender-line argument**. Do not require or pass a sender line for this method unless current official documentation says otherwise. The endpoint family is `/post/Voice.asmx`; the official PHP sample constructs `http://api.payamak-panel.com/post/Voice.asmx?wsdl`.

**Contract status:** method name and four input parameter names are corroborated by the provider's own PHP sample. Exact production transport scheme, SOAPAction/namespace, return type, success/error mapping, rate/length constraints and the HTTPS `?op=SendVoiceOtp` URL semantics still require verification from current provider documentation/WSDL.

### D. Shared sender-line enumeration

No official API operation for listing **shared sender lines** was found in the inspected official samples or the existing M14 REST contract.

Important distinction:

- The REST `GetUserNumbers` method is documented by provider samples as the list of the account's **dedicated numbers**. It is not evidence that it returns shared-service sender lines.
- The REST `BaseServiceNumber` operation sends through an approved shared-service pattern using `bodyId`; it does not accept a sender-line parameter.
- The SmartSMS operation accepts three configured line values as request parameters; the official sample does not expose a method that enumerates eligible SmartSMS sender lines.

Therefore, the requested dynamic dropdown of all shared sender lines is **not yet backed by a verified endpoint**. Do not call `GetUserNumbers` and label its result as shared lines. Before M16.3 implementation, obtain one of: an official endpoint and response contract from MeliPayamak, a documented static catalogue with its ownership/update policy, or confirmation that the selector should instead select a configured account line/pattern body. This is an explicit unresolved dependency, not an implementation assumption.

## 5. Sender-mode mapping observed today

| Existing UI value | Intended meaning inferred from label | Existing runtime behavior | API evidence / requirements |
|---|---|---|---|
| `specific` | Use a selected dedicated line | Not selected by `otp.sender_mode`; current runtime uses `provider.delivery_method=direct_otp` and `otp.sender_line` | Direct `SendOTP` requires `from` |
| `service` | Use service/shared line | Not selected by `otp.sender_mode`; M14 pattern runtime is selected by `provider.delivery_method=pattern` | `BaseServiceNumber` uses `bodyId`, no sender line |
| `smart` | SmartSMS with primary and fallback lines | Not wired; three strings are stored in `otp.smart_backup_lines` but not read by runtime | Smart SOAP method requires `from`, `fromSupportOne`, `fromSupportTwo` |
| `voice` | Voice OTP call | Not wired; old General toggle and OTP mode are not used by runtime | Voice SOAP method requires `to`, `code`; no line argument shown |
| `unconfigured` | Disable delivery | The actual disabled state is currently selected by absent/invalid provider config, not this sender-mode value | Fail closed; do not silently fall back |

The future canonical sender mode must explicitly map to a provider operation and declare whether a sender-line selection is required. Do not treat the UI's current value as proof of implemented behavior.

## 6. Architecture and change boundaries for M16

Recommended responsibility map (design recommendation, not yet implementation approval):

- **Settings/persistence:** `includes/Admin/Settings.php` owns normalization, migration, validation and redacted public DTO; `src/admin/settings.ts` mirrors the canonical DTO.
- **Admin presentation:** `src/admin/components/SectionPanels.tsx` owns the unified selector and conditional controls; line-list loading should use a capability-protected admin REST route and never expose credentials.
- **Controller/REST:** add a narrowly scoped admin-only shared-line lookup adapter only after an official list contract is verified. Public auth routes must not accept provider mode or sender-line overrides.
- **Application:** `AuthenticationService` remains the sole owner of challenge policy and lifecycle. It should not know SOAP or provider request formats.
- **Provider infrastructure:** preserve `OtpDeliveryGateway` and the existing result semantics. Introduce independently testable SmartSMS and Voice operations behind the provider adapter/transport; keep M14 Direct OTP and Pattern behavior intact.
- **Composition root:** `includes/Plugin.php` constructs the validated sender configuration and provider gateway from private settings.
- **Presentation frontend:** `AuthenticationFormRenderer` and `assets/js/authentication-form.js` remain provider-agnostic. Login, registration, verify and resend must continue using the same service lifecycle.
- **Tests:** unit-test setting migration and mode mapping; mock WordPress HTTP/SOAP transport; exercise login, registration, verify and resend through the shared gateway; cover admin lookup states and authorization. Never send live SMS/voice in CI.

## 7. Risks and open questions

1. **Mode ambiguity:** existing `otp.sender_mode` and `provider.delivery_method` can disagree. A single canonical selector needs explicit mapping for direct, shared-pattern, SmartSMS and Voice.
2. **Legacy settings conflicts:** `login_register.line_number`, `otp.sender_line`, `otp.smart_backup_lines`, and the old toggles may contain conflicting values. Migration precedence must be approved and tested.
3. **Smart/Voice transport mismatch:** M14 is HTTPS REST/JSON; SmartSMS and Voice evidence currently points to SOAP/ASMX. They must not be forced into the M14 REST transport abstraction if the contracts differ.
4. **Credential profile:** current provider runtime accepts Legacy WebService username/password only. Console REST/Auth Token must not be silently substituted.
5. **Shared-line catalogue:** no verified enumeration endpoint has been identified. This blocks an honest dynamic shared-line selector until the provider confirms the API.
6. **Response semantics:** provider PHP sample exposes SOAP result properties but does not by itself establish typed success/error mappings. WSDL/docs must be checked before implementation.
7. **Security and cost:** admin lookup must be capability/nonce protected; credentials and provider payloads must stay server-side; live sends are administrator-triggered only and excluded from CI.
8. **Current tests/specs:** update stale assertions, admin tab checklist, English/Persian translation catalogs, and M15.3 documentation that currently lists the old toggles/line field.

## 8. Test and validation inventory

Existing commands documented by README/package.json:

- `npm run lint:js`
- `npm run lint:css`
- `npm run typecheck`
- `npm test`
- `npm run test:auth-browser`
- `npm run test:wp-env`

`npm run test:wp-env` runs the integrated WordPress suite, including PHP syntax/PHPCS, PHPUnit unit and WordPress integration tests, and Playwright against real WordPress. CI is configured for PHP 8.3 and 8.4. Existing provider tests intercept WordPress HTTP requests; README explicitly states automated suites do not send SMS or make live provider calls.

M16 should add tests for:
- migration from each legacy configuration and conflicting combinations;
- canonical sender mode normalization and backend validation;
- each provider operation's exact transport, request fields, response parsing, errors and indeterminate outcome;
- line list authorization, schema, cache, loading/empty/error/retry behavior (only if an endpoint is verified);
- every Login/Register form layout and registration mode;
- first request, resend, OTP verify and password-only login;
- Smart admin fields each in a distinct independent row at desktop, tablet and mobile breakpoints;
- credential redaction, no provider secrets in browser bootstrap/logs, and no live network calls in CI.

## 9. Sources

### Repository evidence
- M14 merged PR #49: https://github.com/rezaelahidev/OTP-Plugin/pull/49
- M15.3 PR #58: https://github.com/rezaelahidev/OTP-Plugin/pull/58
- Authentication backend contract: `docs/specs/authentication-backend.md`
- Provider runtime contract: `docs/specs/melipayamak-provider-runtime.md`
- Admin settings contract: `docs/specs/admin-settings-panel.md`
- M15.3 admin settings UI specification: `docs/specs/m15-3-professional-admin-settings-ui.md`

### Provider references
- Official PHP web-service client: https://github.com/Melipayamak/melipayamak-php
- Official PHP SOAP implementation: https://github.com/Melipayamak/melipayamak-php/blob/master/src/SmsSoap.php
- Official REST client sample: https://github.com/Melipayamak/melipayamak-Asp.net-Core/blob/master/RestClientAsync.cs
- Official Node.js service overview: https://github.com/Melipayamak/melipayamak-node
- Existing M14 REST docs: the two links in section 4A.

---

**Review gate:** This is a discovery artifact only. No production behavior, settings, database schema, credentials, or live provider operations were changed. The user must review this audit and approve the M16.2 settings/migration contract before implementation proceeds.
