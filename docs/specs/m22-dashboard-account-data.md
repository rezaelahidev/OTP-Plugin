# M22 Dashboard Account Data Contract

## Document control

- Specification: M22 dashboard account data contract
- Status: backend implementation now covers GetCredit2 (Rial balance), display-only GetUserNumbers dedicated lines, and the GetTodaySent daily counter; final site-side acceptance is pending
- Milestone: M22 (GitHub milestone #12)
- Issue: [#143 — Research and Define Dashboard Account Data Contracts](https://github.com/rezaelahidev/OTP-Plugin/issues/143)
- Baseline: main after PR #141 (UI Kit design-system alignment)
- Scope: read-only account overview for the OTP-Plugin Dashboard
- Last reviewed: 2026-12-26

## 1. Purpose and dashboard inventory

M22 turns the existing Dashboard placeholders into a secure account overview. The intended concepts are:

1. Connection status
2. Dedicated sender lines returned by GetUserNumbers (display-only; no active/inactive status is inferred)
3. Today's sent SMS counter returned by GetTodaySent
4. Provider-reported account credit

The Today Received SMS card and its dashboard checklist item are removed under issue #148. The Dashboard must not query or display received-message counts. This does not remove or alter independent receiving features or APIs.

This specification is deliberately conservative: provider operations are implemented only with validated response contracts, secure transport, and explicit display semantics. Do not promote an SDK method into production solely because it appears in a wrapper.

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
- [MeliPayamak GetTodaySent documentation](https://docs.melipayamak.com/webservice-soap/actions-reports/actions-get-today-sent)
- [Official Go SDK SOAP endpoint definitions](https://github.com/Melipayamak/melipayamak-Go-golang/blob/master/soap/soap_base.go)
- [Official Go SDK GetTodaySent method](https://github.com/Melipayamak/melipayamak-Go-golang/blob/master/soap/soap_client.go)
- [MeliPayamak GetCredit2 documentation](https://docs.melipayamak.com/webservice-rest/rest-account/rest-get-credit-rial)
- [Official Go SDK GetCredit2 method](https://github.com/Melipayamak/melipayamak-Go-golang/blob/master/rest/rest_client.go)
- [Official SDK Webservices index](https://github.com/Melipayamak/Webservices)

The SDK README explicitly distinguishes the REST SMS service from SOAP services and says advanced methods may require SOAP. Its code is useful to locate operations, but its transport implementation contains legacy HTTP URLs and disables TLS verification in the REST client. OTP-Plugin must not copy those unsafe transport settings.

### 3.2 Provider operations

| Dashboard concept | SDK evidence | Current assessment | Implementation decision |
|---|---|---|---|
| Connection status | `SmsRest::getCredit2()` calls `/api/SendSMS/GetCredit2` with the Legacy WebService username/password; the provider documents this operation as the account balance in Iranian rials. | Implemented as a read-only probe. The service sends JSON to the HTTPS GetCredit2 endpoint and requires HTTP 200 with application/json, RetStatus = 1, StrRetStatus = Ok, and a non-negative decimal-string Value. | The Dashboard performs this request server-side. A valid response establishes connection and returns the account balance with the explicit `rial` unit; it does not infer disconnected from generic provider rejection codes. |
| Dedicated lines | The read-only REST GetUserNumbers operation uses the Legacy WebService username/password at https://rest.payamak-panel.com/api/SendSMS/GetUserNumbers. The response contract used by this integration is the MyBase status envelope plus Data[] records with a Number string. | Implemented as a display-only list. A successful provider envelope and valid Number values are required; an empty Data array is a valid empty list. | Display only the returned line values. Do not infer active/inactive status or sender-mode compatibility. |
| Today's sent SMS | Branch::getTodaySent() invokes SOAP GetTodaySent on the Actions service with username/password. | Implemented against the HTTPS Actions endpoint https://api.payamak-panel.com/post/actions.asmx, confirmed by the official Go SDK. The SOAP response contains the integer GetTodaySentResult counter. | Display the validated non-negative integer returned by the provider. No local date or timezone is derived or required for this counter. Negative provider results are unavailable, never displayed as a count. |
| Account credit | SmsRest::getCredit2() calls /api/SendSMS/GetCredit2 with username/password. The provider documents the returned balance in Iranian rials. | Implemented. Value is validated as a non-negative decimal string and the normalized DTO identifies its unit as Iranian rials. | Display the balance in localized digits followed by «ریال». Do not silently convert it to tomans or use floating-point arithmetic. |

### 3.3 SDK request details and secure transport

The official `SmsRest` source constructs the REST base as `https://rest.payamak-panel.com/api/` and appends the `SendSMS` service path. The provider's [GetCredit2 documentation](https://docs.melipayamak.com/webservice-rest/rest-account/rest-get-credit-rial) defines the balance in Iranian rials. The official Go SDK sends JSON to GetCredit2; the PHP SDK's legacy `execute()` uses form encoding. OTP-Plugin follows the provider documentation and Go SDK for GetCredit2, while retaining form encoding for GetUserNumbers. The relevant endpoints are:

- `https://rest.payamak-panel.com/api/SendSMS/GetCredit2`
- `https://rest.payamak-panel.com/api/SendSMS/GetUserNumbers`

The SDK's `execute()` disables SSL peer and host verification and does not impose bounded timeout/response-size behavior. This code must not be reused. OTP-Plugin implements its own WordPress HTTP requests for GetCredit2 and GetUserNumbers with TLS verification enabled, redirects disabled, a bounded timeout, a bounded response size, and strict response validation. GetCredit2 uses a JSON request body; GetUserNumbers retains its documented form-encoded request.

The official Go SDK invokes SOAP GetTodaySent with username/password against https://api.payamak-panel.com/post/actions.asmx and uses the SOAPAction http://tempuri.org/GetTodaySent. The provider response contract exposes GetTodaySentResult as an integer counter. The plugin uses this HTTPS endpoint directly with TLS verification, redirects disabled, bounded timeout/response size, and a strict scalar-result parser. No timezone conversion is performed.

The dashboard does not call the Users SOAP service or query account-management, transaction, expiry, or purchase data.

### 3.4 Contract and runtime verification boundary

The provider's [GetTodaySent SOAP documentation](https://docs.melipayamak.com/webservice-soap/actions-reports/actions-get-today-sent) defines the operation result as GetTodaySentResult. The official Go SDK confirms the HTTPS Actions endpoint and request fields. GetUserNumbers is called through the documented HTTPS REST operation; the implementation accepts only the provider status envelope and Data[].Number string records.

The repository cannot verify the user's live account response without the target site's saved credentials. The site-side runbook therefore requires comparing the returned dedicated-line list and daily counter against the provider account. A malformed record or non-scalar GetTodaySent result remains an error/unavailable state, never a guessed display value.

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

Preferred probe: the read-only GetCredit2 operation. A valid HTTP 200 JSON response with RetStatus = 1, StrRetStatus = Ok, and a numeric non-negative Value string establishes connection and exposes the remaining account balance in Iranian rials. A network/HTTP failure or provider rejection is unavailable/indeterminate, not disconnected. A malformed response is error, not connected.

## 5. Normalized dashboard data contract

The implemented server-side account overview response is a stable DTO. The following shape reflects the current service and frontend validator; it is no longer a conceptual proposal.

Available response shape:

```json
{
  "connection": {
    "status": "connected",
    "checked_at": "2026-12-26T08:30:00Z"
  },
  "dedicated_lines": {
    "status": "available",
    "items": ["5000XXXXXXX", "+9821XXXXXXX"]
  },
  "today_sent": {
    "status": "available",
    "count": 125
  },
  "credits": {
    "status": "available",
    "amount": "125000.5",
    "unit": "rial"
  },
  "fetched_at": "2026-12-26T08:30:00Z",
  "stale": false
}
```

For unconfigured or failed reads, the connection and metric statuses change to the corresponding truthful state. The metric status union is `available | unavailable | error`; unavailable/error counts and amounts are `null`, and the dedicated-line list is empty. A valid empty dedicated-line response is `status: available` with `items: []`. The credit unit is `rial` only when a validated balance is available; otherwise it is `null`.

Rules:

- Connection states are `unconfigured | connected | disconnected | unavailable | error`. Generic provider rejection/network failure is not assumed to mean invalid credentials; it maps to unavailable unless a documented authentication-specific result is available.
- Counts are non-negative safe integers only after validating the provider response. A provider-returned zero is valid.
- Credit amount remains a validated decimal string and uses the provider-defined `rial` unit. Do not use floating-point arithmetic or silently convert the amount to tomans.
- Dedicated-line values are validated strings returned by GetUserNumbers. Do not infer active/inactive status, sender eligibility, or a separate active-line count.
- No credential fields, raw provider response, target usernames, or internal exception text appear in the DTO.
- UI strings must explain unavailable/error states rather than showing fabricated data.
- `fetched_at` is the snapshot timestamp; `connection.checked_at` is populated only when the connection probe succeeds; `stale` explicitly indicates a fallback to the last successful snapshot.

## 6. Time, cache, and refresh policy

- The daily sent metric is the provider's GetTodaySentResult integer counter. Display that value directly; do not calculate it from message logs or derive a local date/timezone boundary.
- A zero returned by the provider is a valid count. Negative values, malformed XML, SOAP faults, and transport failures are not counts.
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
4. Issue #146: use GetUserNumbers to display dedicated lines and GetTodaySentResult as the provider's daily sent counter; do not infer active/inactive line status or a local timezone.
5. Issue #147: implement the account-credit card. Purchased credentials/entitlements are removed from Dashboard scope.
6. Issue #148: remove Today Received SMS.
7. Issue #149: final UI, localization, security, regression and documentation gate.

## 10. Decision log and unresolved provider questions

| ID | Decision/question | Current status |
|---|---|---|
| D-01 | Legacy WebService credentials remain the only credential profile for this integration. | Confirmed by existing plugin contract. |
| D-02 | GetCredit2 may be used as the connection probe and credit source. | Implemented server-side; validated response establishes connection and supplies the account balance in Iranian rials. |
| D-03 | GetUserNumbers supplies dedicated lines for display. | Implemented using the provider response's Data[].Number values; no active/inactive status is inferred. |
| D-04 | GetTodaySent supplies today's sent counter. | Implemented using the official HTTPS Actions SOAP endpoint and integer GetTodaySentResult; no timezone conversion is required. |
| D-06 | The dashboard should remove received SMS. | User-requested; implement in issue #148. |
| D-07 | Use short-lived caching and explicit refresh. | Proposed for issue #144; finalize with implementation review. |

## 11. Backend implementation status (issue #144)

The account overview service and administrator REST boundary call the read-only GetCredit2 operation first, using only the private Legacy WebService credential profile. The JSON request returns the balance in Iranian rials. After a successful GetCredit2 response, the service fetches dedicated lines through REST GetUserNumbers and the daily counter through HTTPS Actions SOAP GetTodaySent. The dedicated-lines metric exposes only validated Number strings; the daily metric exposes only a validated non-negative GetTodaySentResult integer. Credentials and raw provider payloads are never returned.

## 12. Change log

- 2026-12-22: Initial M22 research specification. Recorded official SDK method evidence, transport/security gaps, operation status, normalized DTO proposal, timezone/cache rules, and implementation gates.
- 2026-12-22: Documented issue #144's fail-closed backend scaffold, protected REST routes, five-minute cache, and the continued provider-contract gate.
- 2026-12-26: Recorded the read-only GetCredit2 integration, the confirmed-but-unparsed GetUserNumbers REST operation, final UI/CSS/localization audit, and remaining provider/runtime verification gates.
- 2026-12-26: Reconciled issue status after the implementation PRs: #145 and #148 completed; #149 remains open for site-side acceptance.
- 2026-12-26: Added GetUserNumbers dedicated-line display and HTTPS GetTodaySentResult counter implementation; removed purchased credentials/entitlements and the daily timezone requirement.


## 13. Connection status card (issue #145)

The Dashboard connection card reads the normalized account snapshot from `GET /wp-json/melipayamak-otp/v1/dashboard/account`. The endpoint URL is localized as a same-origin admin bootstrap value; the request includes the WordPress REST nonce and browser cookies. No provider credentials or raw provider payload are localized.

The UI renders only the documented `unconfigured`, `connected`, `disconnected`, `unavailable`, and `error` states. It validates the response shape before rendering and never derives connection status from the saved-credential flags in the editable settings draft. A failed/malformed REST response is presented as a dashboard loading error, not as disconnected credentials. A stale snapshot receives a separate cached-data notice.

The card announces loading and status changes with accessible live regions, exposes a retry action for REST load failures and a clear route to General settings for credential management, and uses logical CSS properties plus UI Kit tokens for RTL/LTR support. The backend now performs the verified read-only GetCredit2 operation server-side. It reports `connected` only after the complete provider success envelope passes validation; it does not infer connectivity from saved credentials, and it does not send an SMS or voice verification.

The English POT, Persian PO, and generated Persian JavaScript catalog were updated in the merged implementation. Compiled `.mo` files were not regenerated. The card now reflects the verified GetCredit2 probe; it does not claim that saved credentials alone establish connectivity.



## 14. Dedicated lines and today's sent SMS implementation (issue #146)

The Dashboard reads both metrics from the same administrator-only account overview response. The backend calls the read-only REST GetUserNumbers endpoint and validates the provider status envelope plus every Data[].Number string before returning the list. The UI displays the returned line strings in LTR direction. It does not label them active/inactive, calculate an active-line count, or infer whether a line is compatible with a configured sender mode. An empty provider Data array is a valid empty list; malformed records make the metric unavailable/error rather than being silently dropped.

Today's sent SMS is fetched from the HTTPS Actions SOAP endpoint using GetTodaySent and the existing Legacy WebService credentials. The response's GetTodaySentResult is parsed as a scalar integer and displayed directly. A provider-returned zero is valid; negative values, malformed XML, SOAP faults, and transport errors are not displayed as counts. No local date or timezone is required or derived.

All account overview cards continue to share one read request and the existing five-minute cache/manual refresh behavior. Provider requests are server-side, TLS-verified, bounded, and intercepted with synthetic fixtures in automated tests. No received-SMS API, SMS send, voice call, or OTP delivery change is introduced.

Issue #146 implementation is included in the current PR; site-side verification against the configured provider account remains part of final acceptance.


## 15. Account credit presentation (issue #147)

The Dashboard balance card reads the normalized credits metric populated by the read-only GetCredit2 operation. The backend validates the complete provider success envelope and a non-negative decimal string before exposing the value with the `rial` unit. The frontend formats the amount using the WordPress locale and displays «ریال» explicitly without converting it to tomans.

The card uses the shared account overview loading, request-error, provider-error, unavailable, and stale-cache states and follows the existing UI Kit dashboard styles. Purchased credentials/entitlements are not part of the Dashboard scope or DTO.


## 16. Today Received SMS removal (issue #148)

The Dashboard no longer renders the Today Received SMS card, and the dashboard checklist no longer advertises a received-SMS counter. The corresponding dashboard-only message IDs were removed from the POT, Persian PO, and generated Persian JavaScript catalog because repository search found no remaining source usage.

No received-message query, provider request, REST route, or receiving feature was introduced or removed as part of this issue. Independent inbound/received-message functionality and APIs remain unchanged. The existing card grid continues to use its responsive auto-fit layout; no CSS override was necessary for the removed card.

A focused admin-tabs source assertion protects against reintroducing either removed Dashboard label. The change does not require or imply any backend or provider-contract change.


## 17. Live GetCredit2 integration and final dashboard audit (issue #149)

The dashboard now makes a real, read-only request to:

- POST https://rest.payamak-panel.com/api/SendSMS/GetCredit2
- Request body: JSON with `username` and `password`, matching the provider's GetCredit2 documentation and the official Go SDK.
- Credentials: only the selected Legacy WebService username and API password from the private settings option.
- Success contract: HTTP 200 with an application/json content type, a JSON object with RetStatus equal to integer/string 1, StrRetStatus equal to Ok (case-insensitive), and Value as a non-negative decimal string. The official SDK response model also defines StrRetStatus; raw response text is never returned or logged. Non-JSON content types, missing fields, non-Ok text status, and non-string/non-decimal values fail closed.

The backend uses WordPress HTTP APIs with TLS verification, redirects disabled, an 8-second per-operation timeout, and a 16 KiB response limit. It does not reuse the SDK's insecure TLS settings. A valid response establishes connected and supplies the account balance in Iranian rials. The normalized DTO sets `unit: rial`; the UI formats the number with the active WordPress locale and labels it «ریال». A generic provider rejection remains unavailable; it is not misclassified as invalid credentials. A malformed response is error.

The cache is keyed by a keyed HMAC-SHA-256 of the credential pair using the WordPress authentication salt, avoiding collisions when an administrator changes accounts without storing credentials in a transient key. Successful normalized data is cached for five minutes. A failed refresh may return the previous successful snapshot with stale: true; failures without a previous success are briefly cached to avoid repeated provider requests. The explicit refresh route performs a new provider check and is rate-limited per administrator. Both routes remain administrator- and nonce-protected.

The duplicate static Credits and entitlements placeholder was removed. Purchased credentials/entitlements are no longer part of the Dashboard. The four remaining cards reuse the existing UI Kit tokens and responsive auto-fit grid; no CSS change was needed. The connection card exposes an explicit refresh action.

Provider-backed dashboard metrics now implemented:

- GetUserNumbers populates the dedicated-lines card from validated Data[].Number values. The UI displays the provider-returned lines only and does not infer active/inactive state.
- GetTodaySent uses the official HTTPS Actions SOAP endpoint and validates GetTodaySentResult as a non-negative integer. No timezone/date conversion is required.
- Purchased credentials/entitlements have been removed from the Dashboard scope and data contract.

No live provider request, real credential, SMS, or voice call was used during implementation or automated tests. The tests intercept the WordPress HTTP API and use synthetic credentials/fixtures. CSS was reviewed; no new stylesheet rule was necessary. English POT and Persian PO plus the generated Persian JavaScript catalog are updated; compiled .mo files are not regenerated in this source-only change.

## 18. Final integration audit (issue #149)

The final source audit for the current M22 implementation branch confirms the following:

- The Dashboard renders four concepts: connection status, dedicated lines, today's sent SMS, and account credit. Purchased credentials/entitlements and Today Received SMS are absent; the duplicate static credits placeholder is also absent.
- The account overview uses one same-origin read request for the normalized snapshot. A separate explicit POST refresh triggers the rate-limited provider recheck. Both routes require `manage_options` and a valid REST nonce.
- The read-only provider operations implemented are `GetCredit2`, REST `GetUserNumbers`, and HTTPS Actions SOAP `GetTodaySent`. They run server-side with the Legacy WebService credential pair. No provider credentials or raw response enter the browser or logs. No OTP send, voice call, inbound-message request, or account mutation is introduced.
- `GetUserNumbers` now populates the dedicated-lines card from validated Data[].Number values. The UI displays the provider-returned lines only and does not infer active/inactive state.
- `GetTodaySent` uses the official Go SDK's HTTPS Actions SOAP endpoint and parses GetTodaySentResult as an integer counter. The value is displayed directly without a local timezone/date calculation.
- Purchased credentials/entitlements are removed from the Dashboard scope, normalized DTO, UI, and checklist.
- CSS audit: all 28 used `otp-app__*` class selectors have corresponding rules in `assets/css/admin.css`; one unused `otp-app__connection-card` class was removed. Existing UI Kit tokens, logical inline spacing/borders, and responsive `SettingsCard` layout are reused. No new CSS rule was required. This is a source audit, not a browser-based RTL/LTR visual acceptance test.
- Localization audit: 270 unique literal translation IDs across `SectionPanels.tsx`, `dashboardConnection.ts`, and `tabs.ts` are present in the English POT, Persian PO, and generated Persian admin Jed catalog; no missing IDs or empty Persian values were found. The dedicated-lines empty state and updated unavailable descriptions are included, and obsolete purchased-credentials/date-timezone strings are removed. Compiled `.mo` was not regenerated; no build or extraction command was run.
- Focused PHP/JS tests exist for DTO validation, provider response handling, caching, refresh rate limiting, authorization, and removed dashboard content. No test command, build, CI workflow, or real provider request was executed for this audit. All automated provider fixtures use synthetic credentials and intercept WordPress HTTP.

Issue #149 remains open for final site-side acceptance: a real WordPress admin runtime review must confirm the live GetCredit2 balance, dedicated-line list, GetTodaySent counter, RTL/LTR, responsive layout, and keyboard/focus behavior. Issue #146 implementation is included in the current PR and is pending merge/site-side verification.


## 19. Site-side provider verification runbook

The implementation is ready for an administrator to verify against a real MeliPayamak account. This check must be performed on the target WordPress site because this repository workflow has no access to the site's saved credentials or live provider account.

### 19.1 Verify the implemented GetCredit2 operation

1. Update OTP-Plugin to a build containing the GetCredit2 integration.
2. In WordPress, open OTP-Plugin → General and select the Legacy WebService credential profile.
3. Save the provider username and password/API key using the plugin's normal credential form. Do not paste credentials into GitHub issues, pull requests, screenshots, support tickets, or ChatGPT.
4. Open the Dashboard. The plugin makes its read-only GetCredit2 request server-side when the account overview is loaded. A valid provider success envelope produces the connected state and displays the remaining balance in Iranian rials.
5. Use **Update account information** to bypass the five-minute account snapshot cache. The action is administrator-only, nonce-protected, and rate-limited; wait for the cooldown before retrying.
6. Confirm that a provider/network failure is shown as unavailable or stale, not as connected or as a fabricated zero. A malformed response must not be accepted as success.

Do not test invalid credentials by changing a production site's saved credentials unless the account owner has an approved recovery path. Do not share raw provider responses; report only the displayed state, timestamp, and a redacted screenshot if support is needed.

### 19.2 Verify the two additional provider metrics

- **GetUserNumbers:** compare the displayed dedicated-line list with the lines shown in the provider account. Confirm that an empty provider list is rendered as empty and that returned line strings are displayed without active/inactive labels.
- **GetTodaySent:** compare the Dashboard counter with the provider's GetTodaySentResult value. The implementation reads the integer result directly; it does not calculate a local date boundary or timezone.
- If the live response differs from the documented envelope, record only a redacted error category and update the parser/tests from provider-maintained evidence. Never share credentials or raw response payloads.

### 19.3 Evidence to record for final acceptance

Record the plugin version/commit, WordPress and PHP versions, selected credential profile (never its values), Dashboard connection state, whether the credit value was returned, and the time of the successful refresh. Record any provider error only as a redacted category; do not retain credentials, request bodies, raw payloads, phone numbers, or account identifiers. Verify the Dashboard in Persian RTL and English LTR, at desktop and narrow viewport widths, and with keyboard-only navigation. The repository-level source audit does not replace this runtime acceptance.

No production credentials or live account request are required for automated tests. Keep all automated tests intercepted and synthetic.


## 20. Current milestone disposition (2026-12-26)

The implementation and issue tracker are reconciled as follows:

| Issue | Status | Disposition |
|---|---|---|
| #143 — Account data contracts | Closed | Research and contract boundaries documented. |
| #144 — Secure account overview service | Closed | Protected service, REST routes, caching, refresh controls, and verified GetCredit2 integration implemented. |
| #145 — Connection status card | Closed | Card is backed by the server-side GetCredit2 result; it does not infer connectivity from credential presence. |
| #146 — Dedicated lines and today's sent SMS | Implementation in this PR | GetUserNumbers displays validated dedicated-line strings; GetTodaySent displays the validated integer result. Site-side account verification remains part of #149. |
| #147 — Account credits | Closed | Provider-backed account balance in Iranian rials implemented with GetCredit2. Purchased credentials/entitlements have been removed from Dashboard scope. |
| #148 — Remove Today Received SMS | Closed | Dashboard card and dashboard-only label removed; independent receiving features remain unchanged. |
| #149 — Final integration and acceptance | Open | Source-level integration, CSS, and localization audits are recorded. Site-side runtime acceptance remains outstanding. |

### Remaining work

1. **Site-side GetCredit2 acceptance:** On the target WordPress site, follow section 19.1 and record only the plugin/WordPress/PHP versions, selected credential profile, displayed state/value, and successful refresh time. Never share credentials or raw provider payloads.
2. **Site-side metric verification for #146:** Confirm that GetUserNumbers displays the account's dedicated lines and GetTodaySent matches the provider's counter. No active/inactive inference or timezone calculation is part of this acceptance.
3. **Browser acceptance for #149:** Verify Persian RTL and English LTR, desktop and narrow viewports, keyboard-only navigation, focus visibility, live status announcements, refresh cooldown, and stale/error states on a real WordPress admin instance.
4. **Quality checks:** Run only the repository-approved checks when authorized and record exact commands/results. This document does not claim that build, tests, or CI have passed. Compiled .mo catalogs remain outside the completed source/catalog audit.

The remaining site-side checks cannot be truthfully completed from repository access alone because this workflow has neither the target site's saved provider credentials nor its WordPress browser session.


## 21. Dashboard card presentation follow-up — 2026-12-30

The current admin UI groups each of the four approved account-overview concepts in its own `SettingsCard`. Each card uses the shared `otp-divider` presentation with a visible, localized section label:

1. MeliPayamak connection
2. Dedicated sender numbers
3. SMS messages sent today
4. Account balance

This is a presentation-only refactor. It does not change the normalized account-overview DTO, provider endpoints, validation rules, cache behavior, refresh authorization/rate limit, stale-state handling, or the one-request frontend data flow. Today Received SMS and purchased credentials/entitlements remain outside the Dashboard.

The divider label must follow the admin app's inline direction in Persian RTL and English LTR. Keep the dashed radius as an OTP-Plugin-local CSS value when the pinned UI Kit does not define an equivalent token; never add a guessed `--mp-*` token to the generated distribution. E2E coverage asserts the four card labels and their order. Browser-based RTL/LTR visual acceptance remains a separate runtime check.
