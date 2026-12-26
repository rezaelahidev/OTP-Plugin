---
milestone: 22
issue: 149
title: M22 Dashboard Account Overview — Implementation Lessons
status: implementation
---

# M22 Dashboard Account Overview — Implementation Lessons

## Provider contract and account verification

- A provider method name in an SDK is not enough to implement a dashboard metric. Verify endpoint transport, request fields, response envelope, returned data shape, access scope, and business meaning independently.
- The Dashboard connection check uses the read-only Legacy WebService `GetCredit` REST operation. A valid provider response is required before rendering `Connected`; saved credentials alone never establish connection.
- Keep provider credit as the exact validated decimal string. Do not assign a currency, SMS unit, or other unit unless MeliPayamak defines it.
- The official SDK exposes `GetUserNumbers` over HTTPS REST, but the reviewed official .NET wrapper returns a raw response body string and does not provide a typed list schema. Do not guess its JSON shape or derive active-line counts until MeliPayamak confirms the response contract and active/inactive semantics.
- The official PHP Branch SDK's `GetTodaySent` method uses an HTTP SOAP WSDL. Do not downgrade transport security. Require a provider-confirmed HTTPS endpoint, account scope, daily boundary, and timezone before implementing this metric.
- Do not reinterpret Users-service account details, transactions, expiry dates, dedicated numbers, or SMS credit as purchased credentials/entitlements.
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
- Keep translation source strings in POT/PO and the generated admin Jed catalog synchronized. Regenerate compiled MO artifacts through the repository localization workflow when the required build tooling is available.
- Provider tests must intercept `pre_http_request`, use synthetic credentials, and never call a live provider endpoint or send SMS/voice messages.
- Report static source inspection, automated test execution, build/CI, and browser-based RTL/LTR runtime verification as separate evidence. Never claim visual acceptance from source inspection alone.

## Remaining M22 provider questions

- Confirm the `GetUserNumbers` response schema and whether each number exposes an active/inactive state.
- Confirm a secure `GetTodaySent` endpoint and the provider's daily reporting timezone/date boundary.
- Confirm whether purchased credentials/entitlements are a real customer-facing account concept, and if so provide its endpoint, permissions, and fields.
