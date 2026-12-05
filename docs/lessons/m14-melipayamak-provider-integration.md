---
title: M14 MeliPayamak OTP provider integration lessons
type: engineering-lessons
status: accepted
milestone: 14
scope: direct OTP and approved-pattern REST delivery
---

# M14 — MeliPayamak OTP provider integration lessons

## Source-of-truth discipline

- Use the two official REST references as the contract for this integration:
  - [Direct OTP — SendOTP](https://docs.melipayamak.com/webservice-rest/rest-sending/rest-send-otp?lang=fa)
  - [Shared number — BaseServiceNumber](https://docs.melipayamak.com/webservice-rest/rest-shared-number/rest-base-service-number?lang=fa)
- Do not infer REST behavior from SOAP examples, legacy SDK variants, unrelated API pages, or method names from another transport.
- Keep the exact operation path and request schema from the REST reference. The direct operation is `SendOTP`; the pattern operation is `BaseServiceNumber`.
- Both operations use HTTPS REST with JSON request bodies. Do not silently fall back to SOAP or plaintext HTTP.

## Response and receipt handling

- `RetStatus = 1` is the documented success condition. Do not treat a numeric-looking `Value` by itself as success.
- `Value` carries the receipt/record identifier on success. Preserve it as a string; large numeric identifiers must not pass through floating-point conversion or an unsafe integer cast.
- The example `RetStatus = 35` with `StrRetStatus = InvalidData` is not evidence of a blacklist code. Unknown or undocumented values must remain generic provider rejections.
- Error codes are operation-specific. The same number can have different meanings in direct OTP and pattern delivery; keep method-aware mapping and test the differences explicitly.

## Delivery outcome semantics

- Keep provider-specific HTTP/JSON details behind `MeliPayamakOtpDeliveryGateway`.
- The application boundary uses `OtpDeliveryResult` with `accepted`, `rejected`, and `indeterminate` outcomes.
- Network failures, non-success HTTP responses, and malformed responses are indeterminate when the provider may have accepted the send before the response was lost or corrupted.
- Never automatically retry an indeterminate send. Invalidate the newly created challenge and return a generic public error; retain the internal outcome distinction for safe diagnostics.
- Do not expose provider response bodies, credentials, OTP values, phone numbers, or raw provider codes to public responses or logs.

## Persistence decision

- M14 does not need a new table. Provider settings reuse the existing WordPress settings option; challenge state and canonical phone identity continue using their existing dedicated tables.
- A receipt ID is stored in the existing challenge row's `provider_receipt_id` column as internal metadata, never user-facing. Its retention follows the challenge row lifecycle and it is not a durable delivery-history record.
- The nullable `provider_receipt_id` column is added to the existing challenge table through `AuthenticationSchema` version `1.1.0`; upgrades must be in-place and must not create a provider-specific table.

- Revisit a dedicated table only when a separately approved requirement needs asynchronous delivery, durable send history, delivery-report polling, audit retention, or reconciliation. Specify privacy, retention, access control, indexing, multisite, and uninstall behavior before adding it.

## Verification and localization

- Test HTTP requests with WordPress HTTP API preemption; automated tests must never send live SMS.
- Cover exact endpoints, JSON headers/body, strict `RetStatus` handling, large receipt IDs, operation-specific error mapping, and indeterminate outcomes.
- Keep the Persian PO, POT, MO, and script Jed JSON catalogs synchronized. A source string existing in PO/MO does not prove that the JavaScript Jed catalog contains it.
- When a JavaScript string contains a positional placeholder such as `%1$d`, add a translator comment explaining the placeholder.

## Handoff guidance for future agents

1. Read `docs/specs/melipayamak-provider-runtime.md` and `docs/specs/authentication-backend.md` before changing the provider.
2. Re-open the official REST references before adding fields, response codes, or delivery modes.
3. Preserve the provider-independent result boundary; do not let provider-specific `WP_Error` codes leak into authentication policy.
4. Do not add a provider table unless a new durable persistence requirement is approved.
5. Keep tests offline and verify every localization artifact, not only the PO file.
