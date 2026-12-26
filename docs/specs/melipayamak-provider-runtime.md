# MeliPayamak OTP Provider Runtime

## Scope

This specification defines the production OTP provider adapter, its settings contract, and its integration with the existing authentication application service. The provider is an infrastructure adapter; authentication policy and OTP challenge lifecycle remain owned by the authentication service.

## M22 dashboard account overview boundary

The Dashboard account overview is a separate read-only capability and must not be coupled to OTP delivery. Its operation evidence, unresolved provider questions, normalized data contract, transport/security requirements, and caching policy are defined in [M22 Dashboard Account Data Contract](./m22-dashboard-account-data.md). Do not implement candidate operations marked unverified in that specification. In particular, do not copy the official SDK's legacy HTTP SOAP endpoints or disabled TLS verification into this plugin.

## M16.8 final five-mode contract (historical schema-v3 state)

This section records the pre-M23 schema-v3 contract. The operation-specific transport details below remain authoritative, but visitor-facing channel selection and the current settings schema are superseded by the M23.2 addendum below.

| Canonical `otp.sender_mode` | Internal gateway mode | Provider operation | Required configuration |
|---|---|---|---|
| `unconfigured` | No gateway | None | None |
| `default` | `direct_otp` | REST `SendOTP` | Legacy WebService credentials and `otp.sender_line` |
| `specific` | `custom_sms` | REST `SendSMS` | Legacy WebService credentials, `otp.sender_line`, and `otp.custom_message` containing `{{otp}}` |
| `service` | `pattern` | REST `BaseServiceNumber` | Legacy WebService credentials, positive `provider.pattern_body_id`, ordered `provider.pattern_variables` containing an OTP part |
| `smart` | `smart` | SmartSMS REST `/api/Smartsms/Send` | Legacy WebService credentials and exactly three ordered `otp.smart_backup_lines` values; primary required |
| `voice` | `voice` | Voice SOAP `SendVoiceOtp` | Legacy WebService credentials; no sender line |

All configured modes require `credentials.auth_model=legacy_webservice`. The Console REST/Auth Token profile is not interchangeable. Provider selection and credentials are read only from the private server-side settings option.

### Default — REST SendOTP

- Fixed endpoint: `https://rest.payamak-panel.com/api/SendSMS/SendOTP`.
- JSON POST containing `username`, `password`, `from`, `to`, and generated `code`.
- Requires the canonical sender line; provider message text is fixed.

### Specific — REST SendSMS

- Fixed endpoint: `https://rest.payamak-panel.com/api/SendSMS/SendSMS`.
- Form-encoded POST containing `username`, `password`, `from`, `to`, complete `text`, and `isFlash=false`.
- `otp.custom_message` must contain at least one `{{otp}}`. The gateway replaces every occurrence immediately before dispatch.
- This is not the pattern operation: it does not use `bodyId` or pattern variables. The browser/test endpoint cannot supply arbitrary message text; it uses the saved message.

### Service — REST BaseServiceNumber

- Fixed endpoint: `https://rest.payamak-panel.com/api/SendSMS/BaseServiceNumber`.
- JSON POST with `username`, `password`, `to`, integer `bodyId`, and ordered `text` arguments.
- Pattern argument groups retain their order; parts within a group are joined with a single space; groups are joined with semicolons. At least one OTP part is required.
- The approved variable allowlist is `otp`, `text`, `user_login`, `user_display_name`, `user_first_name`, `user_last_name`, `user_nickname`, `user_role`, `user_custom_field`, `user_billing_first_name`, `user_billing_last_name`, `user_billing_company`, `site_name`, and `site_description`.
- User and site values are resolved server-side. No arbitrary user-meta key or browser-supplied profile data is accepted. Missing user-context values use the documented `-` fallback. No sender line is required.

### Smart — SmartSMS REST

- Fixed endpoint: `https://rest.payamak-panel.com/api/Smartsms/Send`.
- Form-encoded POST fields: `username`, `password`, `to`, `text`, `from`, `fromSupportOne`, and `fromSupportTwo`.
- The three configured sender values are passed in this exact order. The primary is required; fallback values may be blank in plugin settings, but provider acceptance of blank fallbacks is not confirmed by the reviewed SDK contract.
- The adapter requires the shared REST `RetStatus`/`Value` response envelope. This is a compatibility assumption because the SDK does not document a Smart-specific decoder; do not describe it as a separately verified Smart response contract.

### Voice — SOAP SendVoiceOtp

- Fixed HTTPS SOAP endpoint: `https://api.payamak-panel.com/post/Voice.asmx`.
- The SDK confirms the four request fields: username, password, recipient, and generated code. No sender line is passed.
- TLS verification, bounded timeout/response size, XML escaping, and redirects disabled are required.
- The SDK confirms the method and result element, but the live WSDL/result catalogue was not independently verified. Unknown results and SOAP faults remain indeterminate; do not expand error mapping without authoritative evidence.

### Shared transport and authentication rules

- `MeliPayamakOtpTransport` exposes separate REST operations for default, specific, service, and smart. Voice is injected through the separate `MeliPayamakVoiceOtpTransport` SOAP contract.
- REST calls use fixed HTTPS URLs, verified TLS, redirects disabled, a 15-second timeout, and a 16 KiB response limit. Default and Service use JSON; Specific and Smart use form encoding.
- REST acceptance requires a JSON object with `RetStatus=1` and a numeric `Value`. Service additionally requires its documented long record ID. A provider receipt means accepted by the provider, not delivered to the handset.
- Network failures, non-200 responses, malformed responses, and unknown outcomes are not automatically retried. Rejected or indeterminate delivery invalidates the newly created challenge and returns a generic public error.
- The administrator test route is capability- and nonce-protected, accepts only a recipient, generates the test code server-side, uses the currently selected configured mode, and applies a 60-second per-administrator cooldown. It is an explicit live operation and is never called by automated tests.
- Login, registration, and resend use the same gateway. AuthenticationService owns OTP/challenge policy; provider transports do not.

### Schema and experimental flags

The current settings schema is version 4. The v1→v3 and v2→v3 migrations remain unchanged, then the v3→v4 migration separates the visitor-facing delivery channel from the provider transport: SMS modes (`default`, `specific`, `service`, `smart`) are preserved and migrate to SMS enabled/default; `voice` migrates to `otp.sender_mode=unconfigured` with voice enabled/default; unconfigured or invalid modes leave both channels disabled. Unknown/newer versions remain untouched. See the M23.2 addendum below for the current channel contract.

The plugin-root `.env` flags `MELIPAYAMAK_OTP_EXPERIMENTAL_PROVIDER_CARD` and `MELIPAYAMAK_OTP_EXPERIMENTAL_PATTERN_VARIABLES` control admin presentation only. They are independent, default off, and only the exact value `1` enables each. Neither flag selects a sender mode or activates provider delivery. The Service `bodyId` field is not gated by the pattern-variable flag.

No shared sender-line enumeration or selector is supported. M16.3 / #61 remains not planned. The `provider.pattern_variant` setting is retained for compatibility and ignored by runtime dispatch, which always uses REST `BaseServiceNumber`.

## M23.2 — Schema-v4 delivery-channel configuration

The active persisted settings contract is now schema version 4. Provider transport and visitor-facing channel are separate:

| Setting | Meaning |
|---|---|
| `otp.sender_mode` | SMS transport only: `default`, `specific`, `service`, or `smart`; `unconfigured` disables SMS transport. |
| `delivery.channels.sms.enabled` | Whether visitors may request SMS delivery. |
| `delivery.channels.voice.enabled` | Whether visitors may request a voice call. |
| `delivery.default_channel` | Current default channel, `sms`, `voice`, or empty when no channel is enabled. |

Voice is no longer an SMS sender mode. It continues to use the existing Voice SOAP `SendVoiceOtp` transport and the Legacy WebService credentials. SMS requires a configured SMS sender mode. The General tab exposes independent channel availability controls and a default-channel selector; it does not expose provider operation names to visitors. The server validates that the default is enabled and that each enabled channel has its required configuration.

During M23.2, `MeliPayamakProviderConfiguration` resolves the schema-v4 default channel to the existing provider transport. This is a compatibility bridge: until M23.3 introduces request-level visitor selection and challenge-bound resend, authentication continues to use the administrator's default channel. Do not remove this bridge before the M23.3 request and challenge integration is complete.

## Delivery boundary

The authentication application service continues to depend only on `OtpDeliveryGateway`. The configured MeliPayamak gateway returns the provider-independent `OtpDeliveryResult` with `accepted`, `rejected`, or `indeterminate` status; the unconfigured fallback may return `WP_Error`, which the application service normalizes to a rejection. The provider adapter lives under `Melipayamak\\Otp\\Provider` and is composed in `Plugin`; provider HTTP behavior does not belong in authentication controllers or domain services. An accepted result may carry a provider receipt ID; the application persists it in the existing challenge row's nullable `provider_receipt_id` column as internal metadata. Its retention follows the challenge row lifecycle.

## Authentication profile

Only the explicitly selected `legacy_webservice` profile is accepted by this WebService provider adapter. Its `username` and `password` values are read from the private `melipayamak_otp_settings` option. The password field is also the API-key slot for WebService methods whose documentation requires an API key. The Console REST/Auth Token profile is not interchangeable and is rejected by this adapter.

The public settings DTO remains responsible for redacting all credential values. Provider configuration must never be serialized into frontend bootstrap data, REST responses, logs, or diagnostics.

## Recipient format

The authentication layer stores canonical E.164 phone identities. The official direct-OTP and pattern examples pass Iranian mobile recipients in national `09xxxxxxxxx` format (for example, `09123456789`). The provider adapter converts `+989xxxxxxxxx` to that national representation before dispatch. Other country formats are rejected rather than guessed; international recipient formatting needs explicit confirmation from MeliPayamak.

## Delivery modes

### Direct OTP

The direct method is `SendOTP`. The official REST example uses the fixed endpoint:

`https://rest.payamak-panel.com/api/SendSMS/SendOTP`

It requires `username`, `password`, `to`, `from`, and `code`. The official REST example sends a JSON request body with `Content-Type: application/json; charset=utf-8`; `code` is represented as a string in the documented parameter schema. The message text is fixed by the provider, so this method does not accept a custom OTP message template. The configured OTP sender line is mandatory for this mode. Since the provider accepts the code as an integer, generated OTPs do not begin with zero.

Official source of truth: https://docs.melipayamak.com/webservice-rest/rest-sending/rest-send-otp?lang=fa

### Approved pattern

Pattern delivery requires an approved `pattern_body_id` and ordered variables. The runtime uses the REST `BaseServiceNumber` operation and serializes ordered variables into the `text` string using the M14 semicolon-delimited serialization contract. This is a plugin-level encoding decision, not a selectable provider method variant; any previously stored `pattern_variant` value is ignored. Unlike `SendOTP`, the documented pattern methods do not accept a sender-line parameter; the provider's shared service line is used. A sender line is therefore not required by this configuration mode.

The REST `BaseServiceNumber` operation accepts `text` as a string, `to` as one recipient, and integer `bodyId` as a separate field. The official REST example sends JSON with `Content-Type: application/json; charset=utf-8`. M14 standardizes ordered variables as a semicolon-delimited `text` string; this is the single supported pattern serialization and is not an administrator-selectable method variant. Existing stored `pattern_variant` values are ignored by the runtime adapter for backward compatibility. Fixed text variables must not contain semicolons because semicolons delimit the ordered values.

Each outer pattern argument is an ordered `{ "parts": [...] }` group. The parts are joined with a single space, in order, to produce one provider argument; the outer argument groups are then serialized with semicolons. Supported part types are exactly: `otp`, `text`, `user_login`, `user_display_name`, `user_first_name`, `user_last_name`, `user_nickname`, `user_role`, `user_custom_field`, `user_billing_first_name`, `user_billing_last_name`, `user_billing_company`, `site_name`, and `site_description`.

- `otp`: generated authentication code; at least one OTP part is required, its value is empty, and every OTP part receives the same generated code.
- `text`: administrator-defined text, limited to 100 bytes per part, non-empty, and cannot contain semicolons. Multiple text and dynamic parts can be composed into one argument.
- `user_custom_field`: value is the key of a currently configured OTP-Plugin registration custom field. Arbitrary user-meta keys are not supported.
- All other dynamic types require an empty `value` and resolve only from the corresponding allowlisted WordPress or WooCommerce field.

Fixed text parts do not expose a link toggle. The sanitizer automatically recognizes relative-path-shaped values, with or without a leading slash (for example `/account`, `/account?tab=profile`, and `account/profile?ref=123`). It rejects URL schemes, protocol-relative URLs, domain/base-domain patterns (a Unicode letter followed by a dot and another letter), control characters, and semicolons. Ordinary Persian/Unicode and mixed-language text remains valid when it contains no domain-like sequence. Legacy `is_link` properties are ignored and are not written back; legacy flat `{ "type": "...", "value": "..." }` settings remain normalized as one-part arguments for backward compatibility.

At OTP request time, `AuthenticationService` passes the verified identity's WordPress user ID to the delivery boundary when one exists. The provider-side resolver reads only the allowlisted WordPress user properties, configured OTP-Plugin registration metadata, and known WooCommerce billing metadata. It never reads arbitrary user metadata, passwords, session data, API keys, or authentication tokens. All resolved values are sanitized, truncated to the provider argument limit, and stripped of semicolons/control characters before serialization.

A new registration has no WordPress user until OTP verification completes. For registration requests without an existing verified identity, user and WooCommerce fields resolve to the non-empty `-` fallback; site fields remain available. This avoids relying on undocumented empty pattern-argument behavior. Administrators must ensure their approved pattern can accept those empty user slots or use only site/static/OTP variables for registration patterns. Dynamic values are resolved on the server for every delivery; the browser never supplies user or site values.

Official source of truth: https://docs.melipayamak.com/webservice-rest/rest-shared-number/rest-base-service-number?lang=fa


### SmartSMS

Smart mode uses the provider's REST SmartSMS operation rather than SOAP. The official MeliPayamak PHP REST SDK constructs the endpoint as `https://rest.payamak-panel.com/api/Smartsms/Send` and submits a form-encoded POST with these exact fields:

- `username`, `password`
- `to`: normalized recipient
- `text`: generated OTP content
- `from`: primary sender line
- `fromSupportOne`, `fromSupportTwo`: optional configured fallback sender lines

The plugin maps the three existing `otp.smart_backup_lines` values to `from`, `fromSupportOne`, and `fromSupportTwo`, respectively. The primary sender is required; the two fallback values may remain empty. No dynamic sender-line enumeration is attempted. The ASMX `SendSmartSMS` SOAP operation is a separate supported interface and is not mixed with this REST request.

The REST wrapper returns the raw provider response and does not itself document a Smart-specific response parser. The adapter therefore applies the established REST response envelope used by this plugin (`RetStatus` and `Value`): only `RetStatus = 1` with a numeric `Value` is accepted. Smart-specific undocumented error codes are not mapped; failures return a generic provider rejection. This response assumption must be revisited if MeliPayamak publishes an operation-specific response schema that differs from the shared REST envelope.

The three Smart sender controls are independent full-width fields at every viewport. Their order is primary, fallback one, fallback two. The test tab uses the currently selected delivery mode, so a Smart test request exercises SmartSMS rather than silently switching to Direct OTP.

Official implementation references:
- https://github.com/Melipayamak/melipayamak-php/blob/master/src/SmsRest.php
- https://github.com/Melipayamak/melipayamak-php/blob/master/src/SmsSoap.php
- https://github.com/Melipayamak/melipayamak-Lua/blob/master/RestClientAsync.lua

## Transport boundary and rollout

`MeliPayamakOtpTransport` is injectable and defines separate direct, pattern, and Smart operations. All operations use fixed HTTPS endpoints, TLS peer and hostname verification, bounded timeouts, and response normalization. Direct and pattern use JSON request bodies; SmartSMS uses the official REST wrapper's form-encoded request body. A successful response must be a JSON object containing `RetStatus: 1` and a non-empty numeric `Value`; missing fields, malformed JSON, or any other `RetStatus` must fail closed. For `BaseServiceNumber`, the documented record ID must contain more than 15 digits. Do not accept raw numeric response bodies, `ReturnValue`-only envelopes, or a receipt-shaped `Value` without `RetStatus`. Credentials and OTP values must never be logged. The documented provider `Value` receipt ID is persisted in the existing challenge row's `provider_receipt_id` column as internal metadata; it is not exposed in REST responses or logs and does not prove handset delivery. A delivery timeout must not trigger an automatic retry because the provider may already have accepted the message.

The official REST reference pages define `SendOTP` and `BaseServiceNumber`; the official PHP REST SDK defines the SmartSMS REST operation and its form fields. The adapter uses only these fixed HTTPS REST endpoints and never falls back to SOAP or plaintext HTTP.

Do not copy the insecure TLS options shown in some provider documentation examples. Keep TLS peer and hostname verification enabled. Never blindly retry a send operation: a timeout can occur after the provider has accepted the message.

No live provider request, test SMS, or production credential is used by automated tests.

## Documented response-code mapping

The REST pages list operation-specific values in `Value`; `RetStatus = 1` is the success condition. When `RetStatus` is not `1`, prefer a recognized operation-specific `Value` code for internal mapping. If neither field yields a documented code, return a generic provider rejection. Never reinterpret the example `RetStatus = 35` (`InvalidData`) as a documented blacklist code.

| Code | Direct `SendOTP` meaning | Pattern `BaseServiceNumber` meaning |
|---|---|---|
| `-112` | WebService access disabled | WebService access disabled |
| `-111` | Requesting IP is not allowed | Requesting IP is not allowed |
| `-110` | API Key required | API Key required |
| `-109` | API allowed-IP configuration required | API allowed-IP configuration required |
| `-108` | Requesting IP blocked | Requesting IP blocked |
| `0` | Invalid username/password | Invalid username/password |
| `2` | Insufficient credit | Insufficient credit |
| `7` | Filtered message content | Filtered message content |
| `10` | Account inactive | Account inactive |
| `11` | Send failed | Send failed |
| `12` | Account documents incomplete | Account documents incomplete |
| `18` | Invalid mobile number | Invalid mobile number |
| `19` | Daily API limit reached | Daily API limit reached |
| `-100` | Internal error or invalid parameter | Not listed by this REST reference |
| `3` | Daily sending limit reached | Not listed by this REST reference |
| `4` | Volume limit exceeded | Not listed by this REST reference |
| `5` | Invalid sender | Not listed by this REST reference |
| `6` | Sender not allowed or provider updating | Provider updating |
| `9` | Public sender line cannot be used through WebService | Not listed by this REST reference |
| `14` | Message contains a link | Not listed by this REST reference |
| `15` | Required cancellation suffix is missing | Not listed by this REST reference |
| `16` | Recipient not found | Not listed by this REST reference |
| `17` | Empty message | Not listed by this REST reference |
| `-10` | Not listed by this REST reference | Link in pattern variables is not allowed |
| `-6` | Not listed by this REST reference | Provider internal error |
| `-5` | Not listed by this REST reference | Text does not match approved pattern variables |
| `-4` | Not listed by this REST reference | Invalid or unapproved pattern ID |
| `-3` | Not listed by this REST reference | Sender line is not configured in provider |
| `-2` | Not listed by this REST reference | One recipient per request |
| `-1` | Not listed by this REST reference | Pattern WebService access disabled |

Unknown codes must remain generic. Do not copy undocumented codes from unrelated SOAP variants or older SDK examples into the REST mapping.
## Authentication and administrator test integration

The public login and registration forms call the existing `/auth/otp/request` endpoint. That endpoint delegates to `AuthenticationService`, which generates and persists the challenge before calling `OtpDeliveryGateway`. The provider adapter receives only the canonical phone identity and generated code; it does not create challenges, apply account policy, or verify users. Definitive rejection and indeterminate outcomes both invalidate the newly created challenge and return a generic unavailable response; the system never automatically retries an ambiguous send. Indeterminate status is retained internally so diagnostics do not misrepresent a timeout or malformed response as a confirmed provider rejection.

The administrator test panel uses a separate capability- and nonce-protected test action. It accepts a recipient only, generates a short-lived synthetic OTP server-side, and sends through the same configured provider gateway. It must not accept arbitrary message text because the direct OTP operation controls its own message template. The test action must return a generic result and must not expose credentials or raw provider responses.

The test action is an explicit administrator-triggered live SMS operation. It must be rate-limited and must not run during page load, settings save, or automated tests.

## Persistence and database decision

Provider configuration reuses the existing non-autoloaded `melipayamak_otp_settings` WordPress option and its credential-redaction rules. OTP challenges continue to use the existing authentication challenge table; canonical phone identities continue to use the existing phone-identity table. Provider receipt IDs are stored on existing challenge rows as internal metadata; no new provider table is added.

**M14 does not require a new database table.** Do not add a provider log, delivery, queue, or receipt table merely to support synchronous OTP transport. Reconsider a dedicated table only if a separately approved requirement introduces durable delivery history, asynchronous dispatch/retries, delivery-report polling, reconciliation, or retention/audit queries. Such a future schema must define data minimization, retention, access control, indexing, multisite scope, and uninstall behavior before implementation.

## Implementation lessons and future-agent handoff

1. Treat the two linked REST reference pages as the contract for endpoint names, parameter names/types, JSON request encoding, and the RetStatus/Value response envelope. Do not copy SOAP examples or form-encoding assumptions into the REST adapter.
2. A numeric HTTP 200 response is not proof of acceptance. Require a valid JSON object, RetStatus exactly equal to 1, and a valid Value; reject malformed, scalar, incomplete, and unknown response shapes. Keep method-aware provider error mapping separate from the public error message.
3. Keep the delivery adapter stateless. Authentication owns OTP generation, hashing, challenge persistence, expiry, attempt limits, throttling, and failed-send cleanup. The provider adapter transports the already-generated code only.
4. Keep credential profiles distinct. This integration accepts only the Legacy WebService profile; the Console REST Auth Token must never be substituted for the Legacy WebService credential.
5. Keep the endpoint fixed, use HTTPS and verified TLS, disable redirects, set a bounded timeout, and do not automatically retry an ambiguous timeout. The provider may already have accepted the message.
6. Normalize the canonical Iranian E.164 identity at the provider boundary to the documented national mobile format. Reject unsupported country formats rather than guessing.
7. Pattern values must preserve the approved order and include at least one generated-OTP slot. Any variable type, including OTP, may be repeated; resolve dynamic values server-side from an explicit allowlist. Do not expose a pattern method-variant selector when the implementation intentionally standardizes on the REST BaseServiceNumber operation.
8. Tests must intercept the WordPress HTTP API and assert the exact endpoint, JSON content type, decoded JSON parameters, response envelope, error mapping, TLS options, and absence of live network traffic. Never use real credentials or send SMS in CI.
9. When behavior changes, update this runtime specification, the authentication/settings contract, README, Persian catalogs and extraction artifacts, plus focused tests. Re-run the full CI matrix and inspect the resulting run before marking the PR ready.

### Future-agent completion checklist

- [ ] Verify endpoint and request/response details against the two official REST pages before changing transport code.
- [ ] Confirm MVC/Clean Architecture boundaries and reuse existing settings/challenge/identity persistence.
- [ ] Add positive, negative, malformed-response, network-failure, and security-redaction tests for each implemented operation.
- [ ] Verify the admin test action is capability- and nonce-protected, rate-limited, explicit, and never accepts arbitrary SMS text.
- [ ] Update documentation and localization artifacts in the same change.
- [ ] Validate PHP 8.3 and 8.4, JavaScript quality, localization quality, WordPress integration, and Playwright E2E checks.
- [ ] Report exact commit, CI run, remaining risks, and whether any real SMS/network request occurred.


## M22 dashboard account overview

The administrator dashboard account overview is isolated from OTP delivery. It uses only the private `melipayamak_otp_settings` Legacy WebService username/password pair and never reuses Console REST/Auth Token credentials. The backend now calls the read-only REST `GetCredit2` operation at `https://rest.payamak-panel.com/api/SendSMS/GetCredit2` using a JSON body containing `username` and `password`. It requires HTTP 200 with an application/json response, `RetStatus = 1`, `StrRetStatus = Ok` (case-insensitive), and a non-negative decimal-string `Value` before reporting `connected` and exposing the account balance. The provider defines this balance in Iranian rials; the normalized DTO carries `unit: rial`.

The read endpoint is `GET /wp-json/melipayamak-otp/v1/dashboard/account`; the explicit cache refresh endpoint is `POST /wp-json/melipayamak-otp/v1/dashboard/account/refresh`. Both require `manage_options` and a valid `X-WP-Nonce` REST nonce. Successful normalized snapshots are cached for five minutes per credential pair; failed checks are briefly cached and can fall back to the last successful snapshot with `stale: true`. The explicit refresh is rate-limited per administrator. Credentials and raw provider payloads never enter the browser or logs. No account overview request sends an SMS, initiates OTP delivery, or changes provider settings. The snapshot contains provider-backed GetCredit2 balance in Iranian rials, display-only GetUserNumbers lines, and the GetTodaySent integer counter; purchased credentials/entitlements are outside Dashboard scope.

See [M22 Dashboard Account Data Contract](./m22-dashboard-account-data.md) for the provider-operation gates and DTO.


### M22 GetCredit2 account balance and connection probe

The account overview service calls only the fixed HTTPS REST GetCredit2 endpoint. The request uses the Legacy WebService credential pair in a JSON body, matching the provider's GetCredit2 documentation and official Go SDK. It sets TLS verification on, disables redirects, bounds the timeout and response size, and never logs request or response content. The normalized DTO exposes only a validated non-negative decimal balance string, the explicit `rial` unit, and connection state. The Dashboard localizes the number and labels it «ریال»; it does not silently convert the amount to tomans.

Tests intercept pre_http_request and assert the endpoint, request fields, TLS/redirect/size options, success parsing, mismatched text-status rejection, malformed response, transport failure, cache behavior, and credential redaction. No live API call is part of automated tests.

### M22 GetUserNumbers dedicated-line display

The Dashboard calls the HTTPS REST operation `https://rest.payamak-panel.com/api/SendSMS/GetUserNumbers` with the Legacy WebService username/password. The parser validates the provider status envelope and every `Data[].Number` string before returning the list. An empty `Data` array is a valid empty result. The UI displays only the provider-returned strings; it does not infer active/inactive state, sender-mode eligibility, or a line count beyond the returned list.

### M22 GetTodaySent counter

The official Go SDK defines the Actions SOAP endpoint as `https://api.payamak-panel.com/post/actions.asmx` and invokes `GetTodaySent` with username/password. The response's `GetTodaySentResult` is an integer counter. OTP-Plugin posts SOAP 1.1 over HTTPS with TLS verification, redirects disabled, bounded timeout/response size, and a strict scalar parser. A non-negative integer including zero is displayed directly; negative results, SOAP faults, malformed XML, and transport failures are not counts. No local timezone/date calculation is required.


M23.2 channel availability is valid only when the Legacy WebService profile is selected and both WebService credentials are stored. SMS additionally requires its configured sender transport and mode-specific values. The settings endpoint validates actual stored credentials after applying any submitted credential updates; public configured-state booleans are never treated as proof of credentials. This ensures an enabled/default channel always has a usable server-side provider profile.
