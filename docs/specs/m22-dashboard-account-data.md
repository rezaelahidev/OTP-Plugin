# M22 Dashboard Account Data Contract

## Document control

- Specification: M22 dashboard account data contract
- Status: implemented for the verified GetCredit account check and Dashboard presentation; dedicated-line and daily-sent metrics remain blocked by missing provider contracts, and final site-side acceptance is pending
- Milestone: M22 (GitHub milestone #12)
- Issue: [#143 — Research and Define Dashboard Account Data Contracts](https://github.com/rezaelahidev/OTP-Plugin/issues/143)
- Baseline: main after PR #141 (UI Kit design-system alignment)
- Scope: read-only account overview for the OTP-Plugin Dashboard
- Last reviewed: 2026-12-26

## 1. Purpose and dashboard inventory

M22 turns the existing Dashboard placeholders into a secure account overview. The intended concepts are:

1. Connection status
2. Dedicated sender lines (active/inactive status not yet verified)
3. Today's sent SMS
4. Provider-reported account credit
5. Purchased credentials / service entitlements, only if the provider exposes this concept

The Today Received SMS card and its dashboard checklist item are removed under issue #148. The Dashboard must not query or display received-message counts. This does not remove or alter independent receiving features or APIs.

This specification is deliberately conservative: the public SDK demonstrates that methods exist, but it does not by itself establish the complete current provider contract, entitlement meanings, account permissions, or secure transport availability. Do not promote an SDK method into production solely because it appears in a wrapper.

## 2. Existing plugin constraints

- The OTP provider currently accepts only the `legacy_webservice` credential profile.
- Credentials are read from the private, non-autoloaded `melipayamak_otp_settings` option.
- The Legacy WebService username/password pair must remain separate from the Console REST/Auth Token profile.
- The public settings DTO redacts credential values. Credentials, raw provider payloads, and sensitive diagnostics must never be returned to the browser or written to logs.
- The admin REST boundary must check `manage_options` and a valid WordPress REST nonce.
- Provider operations must be read-only for this dashboard. No SMS, voice call, payment, account mutation, or purchase operation is allowed.
- Use the existing PHP PSR-4 architecture under `includes/`; do not introduce a second provider SDK or change OTP delivery behavior.
- All requests require HTTPS with TLS peer and hostname verification, redirects disabled, bounded timeouts and response sizes. An SDK example that uses HTTP or disables TLS verification is evidence of a method name only, not an acceptable transport implementation.

## 3. Evidence and operation assessment

### 3.1 Evidence sources

Primary public references reviewed:

- [MeliPayamak WebService documentation portal](https://docs.melipayamak.com/)
- [MeliPayamak API overview](https://www.melipayamak.com/api/)
- [Official MeliPayamak PHP SDK README](https://github.com/Melipayamak/melipayamak-php/blob/master/readme.md)
- [Official SDK SmsRest implementation](https://github.com/Melipayamak/melipayamak-php/blob/master/src/SmsRest.php)
- [Official SDK REST response model](https://github.com/Melipayamak/melipayamak-Asp.net-Core/blob/master/RestClientAsync.cs)
- [Official SDK Branch implementation](https://github.com/Melipayamak/melipayamak-php/blob/master/src/Branch.php)
- [Official SDK Users implementation](https://github.com/Melipayamak/melipayamak-php/blob/master/src/Users.php)
- [Official SDK Webservices index](https://github.com/Melipayamak/Webservices)

The SDK README explicitly distinguishes the REST SMS service from SOAP services and says advanced methods may require SOAP. Its code is useful to locate operations, but its transport implementation contains legacy HTTP URLs and disables TLS verification in the REST client. OTP-Plugin must not copy those unsafe transport settings.

### 3.2 Candidate operations

| Dashboard concept | SDK evidence | Current assessment | Implementation decision |
|---|---|---|---|
| Connection status | `SmsRest::getCredit()` calls `/api/SendSMS/GetCredit` with username/password; the existing REST credential profile is the same Legacy WebService pair. | Implemented as a read-only probe. The service requires HTTP 200 with application/json, RetStatus = 1, StrRetStatus = Ok, and a non-negative decimal-string Value; transport failure is unavailable and malformed data is error. | The Dashboard performs this request server-side. It reports connected only after the complete success envelope is validated; it does not infer disconnected from generic provider rejection codes. |
| Dedicated lines | `SmsRest::getNumbers()` calls `/api/SendSMS/GetUserNumbers` with username/password. The official PHP SDK README describes this as a dedicated-number list; official .NET SDKs also expose the HTTPS REST operation. | The endpoint and authentication transport are evidenced, but the official C# SDK returns the raw response body as a string and does not define a parsed response model. No first-party schema for `Value`, number fields, or active/inactive state was found. | Keep the card explicitly unavailable. Do not parse undocumented shapes or label a raw list length as active lines. Request the current response example/schema and active-state semantics from MeliPayamak. |
| Today's sent SMS | `Branch::getTodaySent()` calls SOAP `GetTodaySent` with username/password on the Actions service. | Candidate operation only. SDK Branch WSDL constant uses `http://api.payamak-panel.com/post/Actions.asmx?wsdl`; no authoritative HTTPS equivalent, timezone boundary, count definition, or account scope was confirmed in reviewed sources. | Block production use until MeliPayamak confirms a secure HTTPS SOAP endpoint (or documented REST equivalent), result semantics, and timezone. Never downgrade to HTTP. |
| Account credit | `SmsRest::getCredit()` calls `/api/SendSMS/GetCredit` with username/password. The README lists it under REST SMS balance. | Implemented. Value is validated as a non-negative decimal string; the SDK response does not define a currency or display unit. | Display the exact provider value without a currency/unit suffix or floating-point conversion. |
| Purchased credentials / entitlements | `Users::getDetails(targetUsername)`, `getTransactions(targetUsername, creditType, dateFrom, dateTo, keyword)`, `getExpireDate()`, and `getNumbers()` are exposed by the SDK Users service. | No reviewed source proves these methods return a “purchased credentials” or service-entitlements collection. The Users SOAP class uses `http://api.payamak-panel.com/post/users.asmx?wsdl`; methods such as transaction/detail lookup may require a management account and target username. | Unsupported for this dashboard until the provider confirms the concept, access rights, exact response fields, and HTTPS endpoint. Do not substitute transaction rows, expiry date, account details, numbers, or SMS credits. |

### 3.3 SDK request details (candidate evidence, not final API approval)

The official `SmsRest` source constructs the REST base as `https://rest.payamak-panel.com/api/` and appends the `SendSMS` service path. Its `getCredit()` and `getNumbers()` methods POST form-encoded fields `username` and `password` to:

- `https://rest.payamak-panel.com/api/SendSMS/GetCredit`
- `https://rest.payamak-panel.com/api/SendSMS/GetUserNumbers`

The SDK's `execute()` disables SSL peer and host verification and does not impose bounded timeout/response-size behavior. This code must not be reused. OTP-Plugin implements its own WordPress HTTP request for GetCredit with TLS verification enabled, redirects disabled, a bounded timeout, a bounded response size, and strict response validation. The account probe uses form encoding to match the official PHP SDK request.

The official `Branch` source invokes SOAP `GetTodaySent` with username/password. Its WSDL constant is HTTP, which is not acceptable for the plugin. No HTTP fallback is permitted.

The official `Users` source uses a separate Users SOAP WSDL constant with HTTP. `getDetails` and `getTransactions` require a `targetUsername`; `getExpireDate` does not. These signatures do not establish that a normal customer Legacy WebService account is authorized to call user-management methods, nor that the returned information means purchased credentials.

### 3.4 Direct documentation gap

The reviewed public docs portal is the provider's source of truth, but the operation-specific account-information pages for the above methods could not be located/verified during this research. The SDK and its README are official supporting evidence, not a substitute for missing endpoint documentation.

Before implementation of any candidate method whose contract is not explicitly published, obtain confirmation from MeliPayamak support or a provider-maintained current specification covering:
- operation availability for a normal Legacy WebService account;
- secure endpoint/WSDL URL;
- HTTP method, content type, parameter names and casing;
- response schema, units, status/error codes and examples;
- authorization scope and whether an administrator/parent account is required;
- date/timezone definition for daily counters;
- whether dedicated-number records expose active status;
- whether “purchased credentials” is an actual provider data concept.

Until then, mark that metric unavailable/deferred. Do not use production account credentials to reverse-engineer responses.

## 4. Connection status contract

Connection status must represent a verified provider response, not credential presence.

Normalized states:

| State | Meaning | UI treatment |
|---|---|---|
| `unconfigured` | Legacy WebService profile is not selected or one/both required credentials are absent. | Explain that provider credentials are not configured; link to General settings. |
| `connected` | A verified, read-only provider operation completed and its response passed the documented success contract. | Show connected status and last successful check time. |
| `disconnected` | Provider explicitly returned a documented invalid-credential/authentication response. | Explain that credentials need attention; never reveal provider raw response. |
| `unavailable` | Provider endpoint/operation is unsupported, disabled, or cannot currently be reached. | Explain that status could not be verified; do not imply invalid credentials. |
| `error` | Malformed/unexpected response or an internal failure prevented a trustworthy determination. | Show a generic error and retain only safe internal diagnostics. |

Preferred probe: the read-only GetCredit operation. The implementation now treats a valid HTTP 200 JSON response with RetStatus = 1, StrRetStatus = Ok, and a numeric non-negative Value string as connected and exposes that value as account credit. A network/HTTP failure or provider rejection is unavailable/indeterminate, not disconnected. A malformed response is error, not connected. The value is rendered without a unit because the verified response contract does not define one.

## 5. Normalized dashboard data contract

The server-side account overview response should be a stable, provider-independent DTO. The exact DTO can be finalized in issue #144 after operation contracts are approved.

Conceptual shape:

```json
{
  "connection": {
    "status": "unconfigured|connected|disconnected|unavailable|error",
    "checked_at": null
  },
  "dedicated_lines": {
    "status": "unavailable",
    "items": [],
    "count": null
  },
  "today_sent": {
    "status": "unavailable",
    "count": null,
    "date": null,
    "timezone": null
  },
  "credits": {
    "status": "unavailable",
    "amount": null,
    "unit": null
  },
  "purchased_entitlements": {
    "status": "unavailable",
    "items": []
  },
  "fetched_at": null,
  "stale": false
}
```

Rules:

- Missing/unsupported/error values use `null` with an explicit status; never use zero as a placeholder.
- Counts are non-negative integers only after validating the provider's documented response.
- Credit amount is a decimal/string-safe value with an explicit provider-defined unit. Do not use floating-point arithmetic for money-like values.
- No credential fields, raw provider response, target usernames, or internal exception text appear in the DTO.
- Entitlement entries must use provider-defined labels and fields; no inferred package or purchase records.
- UI strings must say “unavailable” or “could not be verified” rather than showing fabricated data.

## 6. Time, cache, and refresh policy

- “Today” must be defined by the provider's documented date boundary. If the provider defines it in its own panel timezone, display that semantic and do not silently reinterpret it as the WordPress site's day.
- If the provider confirms a date/timezone parameter or returns a timestamp, normalize it explicitly and document the conversion. Do not assume UTC, Tehran, or WordPress timezone without evidence.
- Account overview is non-critical admin information. Cache successful read-only values for a short bounded period (initial proposal: 5 minutes); cache failures only briefly to prevent request storms.
- Include fetched/last-checked metadata and a stale indicator when serving cached data after a provider failure.
- Provide an explicit administrator refresh action. It must be capability/nonce protected and rate-limited; avoid a provider request on every React render or every tab switch.
- A refresh must invalidate only the account overview cache. It must not send a test message or alter OTP settings.
- Cache keys must be site/account scoped without embedding raw credentials. Cache values must not be exposed to non-administrators.

## 7. Security and transport requirements

- Use only the selected Legacy WebService credentials from the private settings option.
- Require `manage_options` and a valid REST nonce at the WordPress endpoint.
- Keep provider calls server-side. Never localize credentials or raw provider response data.
- Use fixed provider URLs; do not accept a URL from browser input.
- Require HTTPS, TLS peer and hostname verification, redirects disabled, bounded timeout and bounded response size.
- Validate HTTP status, content type, JSON/XML structure, expected fields, and operation-specific success codes.
- Parse SOAP only if a current HTTPS WSDL/endpoint is confirmed and the implementation can enforce safe XML parsing (no external entities/DTD).
- Do not log username, password, request bodies, raw responses, phone numbers, or provider tokens.
- Never retry automatically when a request outcome is ambiguous.
- Do not call write or messaging methods from the dashboard.
- Automated tests must use injected transports/HTTP API interception and synthetic fixtures only. No live provider request, SMS, voice call, or production credential.

## 8. UI and localization requirements

- Follow the UI Kit token source and card patterns integrated by PR #141; do not create a parallel dashboard design language.
- Keep card hierarchy, padding, radius, typography, and spacing consistent. Use Tabler icon conventions only where they improve meaning and do not conflict with existing card guidance.
- Support Persian RTL and English LTR; use logical CSS properties and localized numeric formatting.
- Each card needs loading, available, empty (where meaningful), unavailable, error, and stale states.
- Connection state must be announced accessibly. Refresh controls must have clear labels and keyboard focus.
- Keep the dashboard responsive with balanced card spans and no horizontal overflow.
- [x] Remove Today Received SMS from dashboard labels, cards, and obsolete dashboard-only state in issue #148. Preserve any unrelated receiving feature.

## 9. Implementation gates

1. Issue #143: provider contract and this specification. Any operation still marked candidate/unverified is blocked from production implementation.
2. Issue #144: secure backend service and REST DTO using only verified operations.
3. Issue #145: connection status card.
4. Issue #146: dedicated lines and today's sent SMS, only if their contracts are verified; otherwise report the blocker and keep the metric unavailable.
5. Issue #147: credits and purchased entitlements; the purchased-entitlements card remains blocked unless the provider confirms it.
6. Issue #148: remove Today Received SMS.
7. Issue #149: final UI, localization, security, regression and documentation gate.

## 10. Decision log and unresolved provider questions

| ID | Decision/question | Current status |
|---|---|---|
| D-01 | Legacy WebService credentials remain the only credential profile for this integration. | Confirmed by existing plugin contract. |
| D-02 | GetCredit may be used as the connection probe and credit source. | Implemented server-side; validated response establishes connection and supplies the exact credit value. No currency/unit is inferred. |
| D-03 | GetUserNumbers represents dedicated sender-number inventory. | SDK describes it this way; exact response fields and active status remain unverified. |
| D-04 | GetTodaySent is a candidate daily count. | Blocked: SDK exposes SOAP over HTTP; secure HTTPS endpoint and timezone semantics unverified. |
| D-05 | Purchased credentials/entitlements are available from the account WebService. | Not established; blocked pending explicit provider evidence. |
| D-06 | The dashboard should remove received SMS. | User-requested; implement in issue #148. |
| D-07 | Use short-lived caching and explicit refresh. | Proposed for issue #144; finalize with implementation review. |

## 11. Backend implementation status (issue #144)

The account overview service and administrator REST boundary now call the provider's read-only GetCredit endpoint using only the private Legacy WebService credential profile. A valid provider success response sets the connection to connected and populates the account-credit amount. Credentials and raw provider payloads are never returned. Generic provider rejection is not mapped to disconnected without an operation-specific authentication error contract. Dedicated lines, today's sent count, and purchased entitlements remain unavailable.

Routes:

- `GET /wp-json/melipayamak-otp/v1/dashboard/account` returns the cached normalized snapshot.
- `POST /wp-json/melipayamak-otp/v1/dashboard/account/refresh` invalidates the account-overview transient and rebuilds the snapshot. Both routes require `manage_options` and a valid `X-WP-Nonce` REST nonce.

The account snapshot is cached for five minutes per credential pair using a keyed HMAC-SHA-256 cache-key suffix derived from the WordPress authentication salt; failed refreshes are briefly cached and the last successful normalized snapshot may be returned with stale: true. The explicit refresh route performs a fresh read-only GetCredit request, is protected by manage_options and a REST nonce, and is rate-limited per administrator. Neither route sends an SMS, changes settings, or affects OTP delivery. The DTO contains no credentials or raw provider response. Daily count/date/timezone, dedicated-line records, and purchased entitlements remain unavailable pending verified contracts.

## 12. Change log

- 2026-12-22: Initial M22 research specification. Recorded official SDK method evidence, transport/security gaps, operation status, normalized DTO proposal, timezone/cache rules, and implementation gates.
- 2026-12-22: Documented issue #144's fail-closed backend scaffold, protected REST routes, five-minute cache, and the continued provider-contract gate.
- 2026-12-26: Recorded the merged read-only GetCredit integration, the confirmed-but-unparsed GetUserNumbers REST operation, final UI/CSS/localization audit, and remaining provider/runtime verification gates.
- 2026-12-26: Reconciled issue status after the implementation PRs: #145 and #148 completed; #146 remains blocked by provider contract gaps; #149 remains open for site-side acceptance.


## 13. Connection status card (issue #145)

The Dashboard connection card reads the normalized account snapshot from `GET /wp-json/melipayamak-otp/v1/dashboard/account`. The endpoint URL is localized as a same-origin admin bootstrap value; the request includes the WordPress REST nonce and browser cookies. No provider credentials or raw provider payload are localized.

The UI renders only the documented `unconfigured`, `connected`, `disconnected`, `unavailable`, and `error` states. It validates the response shape before rendering and never derives connection status from the saved-credential flags in the editable settings draft. A failed/malformed REST response is presented as a dashboard loading error, not as disconnected credentials. A stale snapshot receives a separate cached-data notice.

The card announces loading and status changes with accessible live regions, exposes a retry action for REST load failures and a clear route to General settings for credential management, and uses logical CSS properties plus UI Kit tokens for RTL/LTR support. The backend now performs the verified read-only GetCredit operation server-side. It reports `connected` only after the complete provider success envelope passes validation; it does not infer connectivity from saved credentials, and it does not send an SMS or voice verification.

The English POT, Persian PO, and generated Persian JavaScript catalog were updated in the merged implementation. Compiled `.mo` files were not regenerated. The card now reflects the verified GetCredit probe; it does not claim that saved credentials alone establish connectivity.



## 14. Dedicated lines and today's sent SMS presentation (issue #146)

The Dashboard reads the `dedicated_lines` and `today_sent` fields from the same administrator-only account overview response used by the connection card. The browser validates both metric objects and only renders a numeric count when the normalized metric status is `available` and the count is a non-negative safe integer. A provider-reported zero is distinct from an unavailable value; unavailable values remain `null` and are never displayed as zero.

The current service intentionally returns both metrics as `unavailable` with `count: null`. The `GetUserNumbers` HTTPS REST operation is confirmed in official SDKs, but the official C# wrapper exposes only the raw response body and does not define the returned list schema or active/inactive semantics. The secure endpoint/response contract for today's sent count and the provider's daily reporting date/timezone have not been verified. When the daily metric becomes available, its normalized response must include both a reporting date and timezone; the UI validates and displays that context alongside the count. The UI therefore explains why each metric is unavailable instead of inferring line ownership or displaying an unverified count. No additional provider request is made, no received-SMS API is used, and no OTP delivery behavior changes.

All account overview cards share one request. Loading, request-error, unavailable, verified numeric, and stale-cache states are represented. The Today Received SMS card is removed; the remaining account overview cards continue to share one request.

Issue #146 remains open until provider contracts are confirmed and the metric values can be verified end to end.


## 15. Account credit and purchased credentials presentation (issue #147)

The Dashboard account overview includes dedicated cards for account credit and purchased credentials. Both values are read from the existing normalized account-overview response; the frontend does not make additional provider requests.

The account-credit DTO is populated by the read-only GetCredit request only after RetStatus = 1 and a non-negative decimal Value are validated. The amount is rendered as the exact provider string without floating-point conversion. unit remains null and the UI deliberately displays no currency or unit suffix because the verified response contract does not define one.

Purchased credentials are accepted only as a provider-defined list of non-empty labels when the metric status is `available`. An empty list is shown as empty only when the provider explicitly reports the metric as available. The current backend returns `status: unavailable` and an empty array; the UI does not present that array as a verified empty account. Transaction history, expiry dates, account details, dedicated numbers, and SMS credits are not substituted for purchased entitlements.

The cards use the existing account overview loading, request-error, provider-error, unavailable, and stale-cache states and follow the existing UI Kit dashboard card styles. GetCredit is called server-side; purchased entitlements remain unavailable because no verified provider contract establishes this concept. Issue #147 was closed as implemented with the unsupported purchased-entitlements metric deliberately deferred, not as confirmation that the provider supports it.


## 16. Today Received SMS removal (issue #148)

The Dashboard no longer renders the Today Received SMS card, and the dashboard checklist no longer advertises a received-SMS counter. The corresponding dashboard-only message IDs were removed from the POT, Persian PO, and generated Persian JavaScript catalog because repository search found no remaining source usage.

No received-message query, provider request, REST route, or receiving feature was introduced or removed as part of this issue. Independent inbound/received-message functionality and APIs remain unchanged. The existing card grid continues to use its responsive auto-fit layout; no CSS override was necessary for the removed card.

A focused admin-tabs source assertion protects against reintroducing either removed Dashboard label. The change does not require or imply any backend or provider-contract change.


## 17. Live GetCredit integration and final dashboard audit (issue #149)

The dashboard now makes a real, read-only request to:

- POST https://rest.payamak-panel.com/api/SendSMS/GetCredit
- Request body: application/x-www-form-urlencoded with username and password, matching the official PHP SDK operation.
- Credentials: only the selected Legacy WebService username and API password from the private settings option.
- Success contract: HTTP 200 with an application/json content type, a JSON object with RetStatus equal to integer/string 1, StrRetStatus equal to Ok (case-insensitive), and Value as a non-negative decimal string. The official SDK response model also defines StrRetStatus; raw response text is never returned or logged. Non-JSON content types, missing fields, non-Ok text status, and non-string/non-decimal values fail closed.

The backend uses WordPress HTTP APIs with TLS verification, redirects disabled, a 15-second timeout, and a 16 KiB response limit. It does not reuse the SDK's insecure TLS settings. A valid response establishes connected and supplies the account-credit amount. The UI shows the amount as a provider-reported value without assigning a currency or unit. A generic provider rejection remains unavailable; it is not misclassified as invalid credentials. A malformed response is error.

The cache is keyed by a keyed HMAC-SHA-256 of the credential pair using the WordPress authentication salt, avoiding collisions when an administrator changes accounts without storing credentials in a transient key. Successful normalized data is cached for five minutes. A failed refresh may return the previous successful snapshot with stale: true; failures without a previous success are briefly cached to avoid repeated provider requests. The explicit refresh route performs a new provider check and is rate-limited per administrator. Both routes remain administrator- and nonce-protected.

The duplicate static Credits and entitlements placeholder card was removed because the account overview already renders the provider-backed account-credit card and the separate unsupported purchased-credentials card. The existing card grid, UI Kit tokens, and responsive auto-fit styles are reused; no CSS change was needed. The connection card now exposes an explicit refresh action.

Remaining provider-dependent metrics:

- GetUserNumbers is present in the official SDK, but the active/inactive semantics and current response schema have not been established from the primary provider contract. The Dashboard does not label a number inventory as active lines.
- GetTodaySent remains blocked because the SDK's SOAP WSDL uses plaintext HTTP; no secure HTTPS equivalent or provider-defined daily timezone has been verified. No HTTP fallback is allowed.
- Purchased credentials/entitlements remain unsupported until MeliPayamak confirms this is an actual customer-facing data concept and documents its endpoint, permissions, and fields.

No live provider request, real credential, SMS, or voice call was used during implementation or automated tests. The tests intercept the WordPress HTTP API and use synthetic credentials/fixtures. CSS was reviewed; no new stylesheet rule was necessary. English POT and Persian PO plus the generated Persian JavaScript catalog are updated; compiled .mo files are not regenerated in this source-only change.

## 18. Final integration audit (issue #149)

The final source audit after PR #156 confirms the following:

- The Dashboard renders five distinct concepts: connection status, dedicated lines, today's sent SMS, account credit, and purchased credentials/entitlements. Today Received SMS and its checklist label are absent. The duplicate static credits/entitlements placeholder is absent.
- The account overview uses one same-origin read request for the normalized snapshot. A separate explicit POST refresh triggers the rate-limited provider recheck. Both routes require `manage_options` and a valid REST nonce.
- The only live provider operation implemented is read-only `GetCredit`. It is called server-side with the Legacy WebService credential pair. No provider credentials or raw response enter the browser or logs. No OTP send, voice call, inbound-message request, or account mutation is introduced.
- `GetUserNumbers` is confirmed as a secure REST operation in official SDKs, but the returned `Value` schema is not documented by the official .NET wrapper (it returns the raw response body as a string). The card remains unavailable until MeliPayamak supplies a stable response example/schema and confirms whether line status is exposed.
- `GetTodaySent` remains blocked: the official PHP Branch SDK points to an HTTP SOAP WSDL, and no HTTPS equivalent or provider-defined date boundary/timezone was verified. No plaintext HTTP request is implemented.
- Purchased credentials/entitlements remain unavailable because no reviewed provider contract establishes this account concept or its permissions/fields.
- CSS audit: all 28 used `otp-app__*` class selectors have corresponding rules in `assets/css/admin.css`; one unused `otp-app__connection-card` class was removed. Existing UI Kit tokens, logical inline spacing/borders, and responsive `SettingsCard` layout are reused. No new CSS rule was required. This is a source audit, not a browser-based RTL/LTR visual acceptance test.
- Localization audit: 255 unique literal translation calls across `SectionPanels.tsx` and `tabs.ts` were checked against POT, Persian PO, and the generated Persian admin Jed catalog; no missing keys or empty Persian translations were found. Compiled `.mo` was not regenerated.
- Focused PHP/JS tests exist for DTO validation, provider response handling, caching, refresh rate limiting, authorization, and removed dashboard content. No test command, build, CI workflow, or real provider request was executed for this audit. All automated provider fixtures use synthetic credentials and intercept WordPress HTTP.

Issue #149 remains open for final site-side acceptance: a real WordPress admin runtime review must confirm the live GetCredit result, RTL/LTR, responsive layout, and keyboard/focus behavior. Issue #146 remains separately open because the provider contracts for dedicated-line semantics and today's sent count are not verified. These unsupported metrics may remain unavailable; they must not be fabricated to satisfy the final gate.


## 19. Site-side provider verification runbook

The implementation is ready for an administrator to verify against a real MeliPayamak account. This check must be performed on the target WordPress site because this repository workflow has no access to the site's saved credentials or live provider account.

### 19.1 Verify the implemented GetCredit operation

1. Update OTP-Plugin to a build containing the merged GetCredit integration.
2. In WordPress, open OTP-Plugin → General and select the Legacy WebService credential profile.
3. Save the provider username and password/API key using the plugin's normal credential form. Do not paste credentials into GitHub issues, pull requests, screenshots, support tickets, or ChatGPT.
4. Open the Dashboard. The plugin makes its read-only GetCredit request server-side when the account overview is loaded. A valid provider success envelope produces the Connected state and displays the provider's exact credit value without a guessed unit.
5. Use **Refresh account data** to bypass the five-minute account snapshot cache. The action is administrator-only, nonce-protected, and rate-limited; wait for the cooldown before retrying.
6. Confirm that a provider/network failure is shown as unavailable or stale, not as connected or as a fabricated zero. A malformed response must not be accepted as success.

Do not test invalid credentials by changing a production site's saved credentials unless the account owner has an approved recovery path. Do not share raw provider responses; report only the displayed state, timestamp, and a redacted screenshot if support is needed.

### 19.2 Provider contract evidence still required

Before adding further provider requests or enabling the remaining cards, obtain provider-maintained documentation or a written response from MeliPayamak support for each item:

- **GetUserNumbers:** a current successful and empty response example; exact Value serialization and field names; whether each record is an account-owned dedicated sender number; whether an active/inactive state exists and how it is defined; required credential permissions; and confirmation that the documented HTTPS REST endpoint is supported for normal Legacy WebService accounts.
- **GetTodaySent:** a supported HTTPS endpoint/WSDL (or REST alternative), method and parameters, response example, account scope, exact count definition, date boundary, and timezone. The SDK's plaintext HTTP WSDL must not be used as a fallback.
- **Purchased credentials:** confirmation that this is a customer-facing account concept, its exact meaning, supported read-only operation, authorization scope, and response fields. Do not substitute transactions, expiry information, numbers, or SMS credit.

A method name in an SDK is not sufficient evidence to enable a metric. Keep unsupported values unavailable until these details are confirmed and covered by synthetic contract tests.

### 19.3 Evidence to record for final acceptance

Record the plugin version/commit, WordPress and PHP versions, selected credential profile (never its values), Dashboard connection state, whether the credit value was returned, and the time of the successful refresh. Record any provider error only as a redacted category; do not retain credentials, request bodies, raw payloads, phone numbers, or account identifiers. Verify the Dashboard in Persian RTL and English LTR, at desktop and narrow viewport widths, and with keyboard-only navigation. The repository-level source audit does not replace this runtime acceptance.

No production credentials or live account request are required for automated tests. Keep all automated tests intercepted and synthetic.


## 20. Current milestone disposition (2026-12-26)

The implementation and issue tracker are reconciled as follows:

| Issue | Status | Disposition |
|---|---|---|
| #143 — Account data contracts | Closed | Research and contract boundaries documented. |
| #144 — Secure account overview service | Closed | Protected service, REST routes, caching, refresh controls, and verified GetCredit integration implemented. |
| #145 — Connection status card | Closed | Card is backed by the server-side GetCredit result; it does not infer connectivity from credential presence. |
| #146 — Active lines and today's sent SMS | Open / blocked | Keep both metrics unavailable until provider-maintained response schemas, line-state semantics, secure endpoint, and daily timezone are confirmed. |
| #147 — Credits and purchased credentials | Closed | Provider-backed credits implemented; unsupported purchased-entitlements data remains explicitly unavailable and deferred. |
| #148 — Remove Today Received SMS | Closed | Dashboard card and dashboard-only label removed; independent receiving features remain unchanged. |
| #149 — Final integration and acceptance | Open | Source-level integration, CSS, and localization audits are recorded. Site-side runtime acceptance remains outstanding. |

### Remaining work

1. **Site-side GetCredit acceptance:** On the target WordPress site, follow section 19.1 and record only the plugin/WordPress/PHP versions, selected credential profile, displayed state/value, and successful refresh time. Never share credentials or raw provider payloads.
2. **Provider contract follow-up for #146:** Obtain the evidence listed in section 19.2. If the provider cannot supply it, leave the affected metrics unavailable and close/defer #146 with that explicit reason rather than implementing an undocumented parser or insecure SOAP request.
3. **Browser acceptance for #149:** Verify Persian RTL and English LTR, desktop and narrow viewports, keyboard-only navigation, focus visibility, live status announcements, refresh cooldown, and stale/error states on a real WordPress admin instance.
4. **Quality checks:** Run only the repository-approved checks when authorized and record exact commands/results. This document does not claim that build, tests, or CI have passed. Compiled .mo catalogs remain outside the completed source/catalog audit.

The remaining site-side checks cannot be truthfully completed from repository access alone because this workflow has neither the target site's saved provider credentials nor its WordPress browser session.
