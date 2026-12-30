---
milestone: 23
issue: 161
title: "M23.1 — Delivery Method Architecture & Requirements Audit"
status: implemented
---

# M23.1 — Delivery Method Architecture & Requirements Audit

## Objective

Separate the visitor-facing delivery channel from the provider transport operation. Visitors choose only how to receive the code (SMS or voice call); administrators configure which channels are available; the server resolves each channel to its configured transport.

This document is the M23 architecture and implementation contract. The approved channel/transport separation is implemented across settings, provider dispatch, challenge persistence, shared authentication forms, and regression coverage.

## Current-state findings

The schema-v3 implementation uses `otp.sender_mode` for five provider operations:

| Existing value | Provider operation | Channel |
|---|---|---|
| `default` | REST SendOTP | SMS |
| `specific` | REST SendSMS | SMS |
| `service` | REST BaseServiceNumber | SMS |
| `smart` | SmartSMS REST | SMS |
| `voice` | Voice SOAP SendVoiceOtp | Voice |

This mixes two different concerns: four SMS transport strategies and one delivery channel. The browser currently submits neither sender mode nor provider details, and that security boundary must remain.

## Architecture decisions

### 1. Two separate configuration dimensions

Introduce a top-level `delivery` settings group:

```php
'delivery' => array(
    'channels' => array(
        'sms'   => array( 'enabled' => true ),
        'voice' => array( 'enabled' => false ),
    ),
    'default_channel' => 'sms',
),
```

The exact serialized shape is subject to the Settings implementation conventions, but the semantic contract is fixed:

- `delivery.channels.sms.enabled` controls whether visitors may request SMS.
- `delivery.channels.voice.enabled` controls whether visitors may request a voice call.
- `delivery.default_channel` is `sms`, `voice`, or null/empty when no usable channel is enabled; a non-empty value must reference an enabled, usable channel.
- SMS transport configuration remains in `otp.sender_mode`, with only `default`, `specific`, `service`, and `smart` as active SMS transport values.
- Voice remains the existing Voice SOAP SendVoiceOtp operation, with its provider credentials/configuration private to the server. It is not a visitor-selectable sender mode.
- `unconfigured` remains the disabled/unconfigured SMS transport state.

Do not create a second provider registry or move transport dispatch into controllers, templates, or browser code.

### 2. Schema migration and compatibility

The persisted settings schema advances from version 3 to version 4 when M23.2 is implemented.

Migration must be deterministic and idempotent:

| Existing schema-v3 state | Schema-v4 result |
|---|---|
| `otp.sender_mode` is `default`, `specific`, `service`, or `smart` | Preserve the exact SMS transport mode; enable SMS; default channel is SMS. Voice remains disabled. |
| `otp.sender_mode` is `voice` | Set SMS transport to `unconfigured`; enable voice; default channel is voice. This preserves the active channel without misclassifying voice as SMS. |
| `otp.sender_mode` is `unconfigured`, missing, or invalid | Keep SMS disabled and voice disabled; no default channel is active. |
| Unknown/newer schema version | Leave untouched, consistent with existing migration policy. |

The migration must preserve credentials, sender lines, pattern data, SmartSMS values, OTP policy, and unrelated settings. It must not issue provider requests.

For fresh installations, both channels default to disabled until a usable provider configuration is saved. The default channel is null/empty while no channel is usable. If existing plugin activation defaults differ, the implementation must reconcile them without silently enabling an unconfigured channel.

### 3. Visitor request contract

The public `POST /auth/otp/request` request gains an optional `channel` field:

- Allowed values: `sms`, `voice`.
- The field represents the delivery channel only.
- It must never accept `default`, `specific`, `service`, `smart`, provider operation names, sender lines, credentials, or raw provider payloads.
- If omitted by an older client, the server resolves the configured `delivery.default_channel`.
- If a channel is explicitly supplied, the server validates that it is enabled and usable before creating or mutating a challenge.
- If no channel is configured or available, fail closed with the existing generic delivery-unavailable behavior.
- Do not silently fall back from an explicitly selected channel to another channel.

The successful response continues to return the challenge identifier, expiry, and resend delay. It may include the resolved channel identifier so the frontend can retain the selection; it must not include provider mode, sender line, credentials, or transport metadata.

### 4. Resend and challenge consistency

The selected channel must be bound to the active challenge server-side. Resend must use the challenge's original channel and must not silently switch channels based on a later UI selection or changed default.

The current challenge table has no delivery-channel column or generic metadata field. Therefore M23.3 must extend `AuthenticationSchema` with a nullable/allowlisted `delivery_channel` column (stored values: `sms` or `voice`) and update `OtpChallengeRepository::create()` / active-challenge reads accordingly. The schema upgrade must backfill every still-active legacy challenge from the pre-upgrade schema-v3 `otp.sender_mode`: `voice` maps to `voice`; the four SMS modes map to `sms`. Unknown/unconfigured legacy modes must not be assigned an arbitrary channel; expire/consume those active challenges safely. Do not trust a client-supplied channel on resend as an override.

A channel change after a challenge has been issued requires an explicit new challenge flow and must continue to respect existing rate limits and challenge invalidation rules.

### 5. Runtime ownership

- `Settings`: schema-v4 defaults, sanitization, validation, migration, and credential redaction.
- `MeliPayamakProviderConfiguration`: validate private SMS transport configuration and the existing Voice transport configuration.
- `Plugin`: compose the existing gateway and transport dependencies.
- `MeliPayamakOtpDeliveryGateway`: dispatch SMS to the configured SMS mode or voice to Voice SOAP; normalize provider results.
- `AuthenticationService`: validate channel availability, select the transport, bind channel to challenge, preserve rate limiting and lifecycle behavior.
- `AuthenticationController`: accept only the optional channel identifier and delegate.
- `AuthenticationFormModel` / `AuthenticationFormRenderer`: expose only enabled visitor-facing channels and the configured default.
- Browser MVC: submit only `sms` or `voice`; never choose a provider transport.

No provider-specific branching belongs in the five templates.

### 6. Failure and security behavior

- Reject unknown channel identifiers.
- Reject disabled channels before provider invocation and before creating a challenge.
- Treat invalid or incomplete transport configuration as unavailable.
- Keep provider credentials, sender lines, message templates, pattern IDs, SmartSMS fallback lines, and raw provider payloads server-side.
- Preserve phone normalization, account-enumeration protections, rate limiting, OTP generation, expiry, attempt limits, verification, privacy-safe logging, and failed-delivery challenge cleanup.
- Preserve the current no-automatic-retry behavior for rejected or indeterminate delivery.
- Never send live SMS or voice calls in automated tests.

## UX contract for later issues

- Visitor-facing labels are Persian and channel-oriented: «دریافت کد با پیامک» and «دریافت کد با تماس صوتی».
- Provider terms such as SmartSMS, BaseServiceNumber, SendOTP, and sender mode are never shown to visitors.
- If only one usable channel is enabled, do not render a redundant selector.
- If both are enabled, render one accessible, touch-friendly selector in the shared authentication renderer.
- The configured default is selected initially; visitors may change it before requesting a code.
- Retain the selected channel through the challenge and resend states.
- Use the existing UI Kit tokens and logical CSS properties for RTL/LTR support.

## Explicit non-goals

- No changes to OTP/password authentication modes or account policy.
- No new provider, credentials profile, delivery retry, queue, or live-provider check.
- No provider mode selection in the browser.
- No template-specific selector implementations.
- No automatic fallback between SMS and voice.
- No changes to the existing five SMS transport strategies beyond separating voice from the SMS mode enum.

## Implementation sequence

1. M23.1: approve and document this contract.
2. M23.2: add schema-v4 channel configuration, validation, migration, and admin UI.
3. M23.3: implement server-side channel resolution and challenge-bound resend.
4. M23.4–M23.5: integrate the shared frontend selector and Persian UX.
5. M23.6: complete regression tests, localization, and documentation.

## Implementation status

The M23 architecture has been implemented through M23.1–M23.6:

- Schema-v4 settings store independent SMS/voice enablement and the default visitor channel. Existing schema-v3 SMS modes are preserved; legacy voice configuration migrates to the voice channel without remaining in the SMS sender-mode enum.
- The provider configuration resolves the server-selected visitor channel to the existing SMS transports or the isolated Voice SOAP transport. Credentials and transport details are never exposed to the browser.
- Authentication challenges persist the allowlisted delivery_channel. Resend reads that value from the active challenge, validates any supplied channel against it, and does not switch channels when the site default changes.
- The shared renderer is the only source of visitor selector markup. It renders a native Persian radio group for two channels or a hidden value for one channel, and is reused across all supported templates and embeds.
- Selector presentation includes RTL-aware responsive layout, visible keyboard focus, minimum touch targets, and reduced-motion handling.
- Automated tests use fake gateways/transports and intercepted browser requests only. No live SMS or voice calls are part of the test suite.

## M23.2 — Administrator delivery-channel configuration

The schema-v4 settings contract is implemented as an independent `delivery` group:

- `delivery.channels.sms.enabled` and `delivery.channels.voice.enabled` are independent booleans.
- `delivery.default_channel` accepts `sms`, `voice`, or an empty value only when no channel is enabled. A non-empty default must identify an enabled channel.
- SMS can be enabled only after an SMS transport mode other than `unconfigured` has been selected. The existing `otp.sender_mode` remains limited to the four SMS transports.
- Voice can be enabled only while the Legacy WebService authentication profile is selected; credentials and provider operations remain server-side.
- The OTP Settings tab owns the visitor-facing delivery card as its third and final card, separate from provider transport controls in General. Disabling the current default selects the remaining enabled channel, or clears the default when none remain.
- The controls use the existing WordPress settings components and UI Kit styling, with explanatory Persian translations in the locale catalog.

### Schema-v3 migration

- Existing SMS modes are preserved exactly, SMS is enabled, voice is disabled, and SMS becomes the default.
- Existing `voice` mode is moved out of `otp.sender_mode`; the SMS mode becomes `unconfigured`, voice is enabled, and voice becomes the default.
- Missing, invalid, or unconfigured modes leave both channels disabled and no default selected.
- The provider configuration adapter resolves the schema-v4 default channel to the existing transport during this transitional issue. This preserves current default-channel authentication behavior until M23.3 adds explicit visitor-selected channel handling and challenge-bound resend.
- Schema migrations remain idempotent and preserve credentials and unrelated settings.


### M23.2 credential availability guard

Enabling either SMS or voice requires the Legacy WebService profile to be selected and both its username and password to be present in the server-side credential store. SMS additionally requires a configured SMS sender mode and its mode-specific values. The admin UI uses the redacted configured-state flags to guide the administrator, but the server validates the actual stored credential values after applying any credential updates in the same settings request. Client-submitted `username_configured` / `password_configured` booleans are informational only and must never authorize either channel. Clearing credentials while a channel is enabled must fail safely until the channel is disabled or valid credentials are supplied.


## M23.3 — Server-side multi-channel delivery integration

- `POST /auth/otp/request` accepts an optional visitor channel (`sms` or `voice`) and an optional `resend_challenge_id`; provider transport names and configuration remain rejected by omission from the request contract.
- An omitted channel resolves to `delivery.default_channel`. An explicit channel must be enabled and have a valid channel-specific provider configuration before challenge creation.
- SMS configuration is validated independently from voice configuration. The SMS channel retains the four existing SMS sender modes; voice uses the existing Voice SOAP transport with the same private credentials.
- Each new challenge stores its allowlisted `delivery_channel`. The successful response includes only the resolved visitor channel, not provider metadata.
- Resend looks up the active challenge by challenge ID and phone hash, validates purpose and cooldown, and takes its channel from the persisted challenge. A mismatched client channel is rejected; it cannot switch transports. The previous challenge is consumed only after a replacement challenge has been successfully delivered.
- Authentication schema `1.2.0` adds the nullable `delivery_channel` column. Active legacy challenges are backfilled from the schema-v4 migrated default channel; if no safe channel is available, active legacy challenges are consumed.
- Disabled or unavailable channels fail before challenge creation/provider invocation. Delivery rejection and indeterminate outcomes retain the existing cleanup behavior. Automated tests use fake gateways/transports only.


## M23.4 — Shared authentication form selector

- `AuthenticationFormModel` exposes only the allowlisted enabled visitor channels when the configured default is valid and enabled.
- `AuthenticationFormRenderer` renders the selector consistently for every shared form and template. Two enabled channels render a native accessible radio group; one enabled channel renders no visible selector and submits the single channel value; invalid/missing default state exposes no client-side selection.
- M25 supersedes the original password-only presentation detail: when `login_register.verification_mode` is `password`, all visitor delivery-channel controls are omitted from both login and registration forms, including the one-channel hidden input. Password login never requests an OTP; registration still requires phone-ownership OTP and omits the visitor channel so the server resolves `delivery.default_channel`. In OTP and Both modes, the selector remains available as configured and is disabled after a challenge is issued. Changing phone resets the challenge UI and makes the selector available again.
- The browser submits the selected `channel` only. Resend sends `resend_challenge_id` and retains the challenge's original channel. Failed initial delivery leaves the user able to change channel and retry.
- Persian labels are «روش دریافت کد»، «دریافت کد با پیامک»، and «دریافت کد با تماس صوتی». Error and confirmation copy is channel-neutral.


## M23.5 — Persian delivery selector UX and accessibility

- The selector remains a native HTML fieldset and radio group with a Persian legend and explicit, visible labels. Native radio semantics provide the expected keyboard selection behavior; no custom ARIA radio implementation is introduced.
- Each option has a minimum 48px target height, clear selected and hover states, and a visible focus ring. The group uses two columns when space permits and stacks at narrow widths without horizontal overflow.
- Layout and spacing use logical CSS properties. Brand, neutral, spacing, radius, and motion values consume the shared MeliPayamak UI Kit tokens when available, with the existing form tokens as scoped fallbacks so embeds remain self-contained.
- The selector respects prefers-reduced-motion. Existing live status feedback continues to announce request success and failure; selector labels remain concise and provider-neutral.
- These presentation rules apply through the shared renderer to Basic, DigiKala, Snapp, Tapsi, Occasion, shortcode, block, Elementor, and WooCommerce contexts. No template-specific selector markup is permitted.
- Automated browser coverage verifies the labelled radio group, native keyboard operation, narrow RTL layout, minimum target size, and reduced-motion behavior.


## M23.6 — Regression, localization, and final documentation

The final regression contract covers:

- Server-side channel resolution: omitted channel uses the configured default; explicit sms and voice values are accepted only when enabled; provider transport names and unknown values are rejected as visitor channels.
- Challenge lifecycle: the channel is persisted on the challenge, resend remains bound to that original channel even if the configured default changes, and a mismatched client channel is rejected.
- Failure handling: rejected and indeterminate provider results invalidate the newly created challenge and return a generic delivery error. Tests inject fake delivery gateways; they never call provider endpoints.
- Provider mapping: SMS sender modes remain default, specific, service, and smart; voice remains the isolated SOAP operation.
- Frontend behavior: selected channel submission, resend payload, recovery after a failed initial request, one-channel hidden input, shared templates, accessible radio semantics, keyboard operation, narrow RTL layout, touch target size, and reduced motion.
- Localization: the Persian selector strings are present in the POT and Persian PO with matching source references. The Persian locale retains all existing entries; the M23 selector labels are already Persian source strings and are translated identically.

The relevant tests are added to tests/phpunit/AuthenticationServiceTest.php, tests/phpunit/MeliPayamakProviderConfigurationTest.php, tests/browser/authentication-form.spec.ts, and the existing schema/renderer suites. Execution status must be reported separately from the presence of test coverage; adding a test does not mean it has passed.
