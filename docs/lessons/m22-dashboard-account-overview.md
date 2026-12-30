---
milestone: 22
issue: 149
title: M22 Dashboard Account Overview — Implementation Lessons
status: implementation
---

# M22 Dashboard Account Overview — Implementation Lessons

## Provider contract and account verification

- A provider method name in an SDK is not enough to implement a dashboard metric. Verify endpoint transport, request fields, response envelope, returned data shape, access scope, and business meaning independently.
- The Dashboard connection check uses the read-only Legacy WebService `GetCredit2` REST operation, which also supplies the remaining balance in Iranian rials. A valid provider response is required before rendering `Connected`; saved credentials alone never establish connection.
- Keep the provider balance as the exact validated decimal string and preserve its documented unit (`rial`) in the DTO. Localize the number for the WordPress locale and display «ریال» explicitly; do not silently convert it to tomans.
- `GetUserNumbers` is used as a read-only HTTPS REST operation to display the account's dedicated lines. Validate the provider status envelope and each `Data[].Number` value. Display the line strings only; do not infer active/inactive status or calculate an active-line count.
- `GetTodaySent` uses the official Go SDK's HTTPS Actions SOAP endpoint (`https://api.payamak-panel.com/post/actions.asmx`). Parse `GetTodaySentResult` as a non-negative integer and display it directly; do not derive a local date or timezone.
- Keep generic provider rejection separate from an invalid-credentials state until MeliPayamak documents stable authentication-specific error codes.

## Security and lifecycle

- Keep the Legacy WebService username/password pair server-side and separate from Console REST/Auth Token credentials.
- Use fixed provider URLs, WordPress HTTP APIs, verified TLS, redirects disabled, bounded timeouts and response sizes, strict response validation, and safe public error states.
- Scope cache keys to the credential pair with a keyed HMAC; never place raw credentials in transient names, browser bootstrap data, or logs.
- Cache normalized provider data briefly and preserve the last successful snapshot as explicitly stale after a failed refresh. Never silently present stale data as freshly verified.
- Protect both REST routes with `manage_options` and a valid REST nonce. Rate-limit the explicit refresh action.
- Dashboard account reads must never send SMS/voice messages, mutate provider settings, or be coupled to OTP delivery.

## UI, localization, and verification

- Keep unsupported metrics explicitly unavailable (`null` counts), not zero. A provider-reported zero is a valid value only when the metric itself is verified and marked available.
- Use the UI Kit dashboard card primitives and existing responsive grid. Prefer logical CSS properties and shared tokens; audit every component class against the scoped admin stylesheet before adding new rules.
- Keep one normalized account-overview request for the cards; do not make a separate frontend provider request per card.
- Write Dashboard descriptions for site owners, not API developers: explain what the number means, use familiar Persian wording, and label the balance as «ریال». Keep source strings in POT/PO and the generated admin Jed catalog synchronized. Regenerate compiled MO artifacts through the repository localization workflow when the required build tooling is available.
- Provider tests must intercept `pre_http_request`, use synthetic credentials, and never call a live provider endpoint or send SMS/voice messages.
- Report static source inspection, automated test execution, build/CI, and browser-based RTL/LTR runtime verification as separate evidence. Never claim visual acceptance from source inspection alone.

## Remaining M22 site-side verification

- Confirm that the GetUserNumbers list matches the dedicated lines shown in the provider account.
- Confirm that the Dashboard's GetTodaySent counter matches the provider's GetTodaySentResult value.
- Complete the Persian RTL/English LTR, responsive, keyboard/focus, loading/error/stale, and manual-refresh acceptance checks on the target WordPress site.


## Presentation-only dashboard refactor — 2026-12-30

- Keep the four provider-backed account concepts in four distinct `SettingsCard` elements, with each card's `otp-divider__label` naming its own concept. Do not merge the metrics into a single card merely because they share one normalized snapshot.
- A divider/card presentation change must not add frontend provider requests, alter the DTO, change unavailable/stale semantics, or introduce a local date/time calculation.
- Verify the four labels and order in E2E coverage; treat actual RTL/LTR spacing, narrow viewport rendering, and focus/keyboard behavior as separate browser acceptance evidence.
