# M17.1 — Operational Logging Storage, Retention & Management Architecture

**Status:** Approved architecture; specification merged in [PR #82](https://github.com/rezaelahidev/OTP-Plugin/pull/82). Backend implementation delivered by [PR #83](https://github.com/rezaelahidev/OTP-Plugin/pull/83).  
**Issue:** [#78](https://github.com/rezaelahidev/OTP-Plugin/issues/78)  
**Milestone:** M17 — Operational Logging & Admin Log Viewer  
**Scope:** Architecture decision record and implementation contract. Runtime storage and backend behavior are delivered by M17.2; the Logs interface and security verification are tracked by M17.3 and M17.4.

## 1. Executive decision

Use a dedicated, site-local WordPress database table for structured operational log records:

`{$wpdb->prefix}melipayamak_otp_logs`

A custom table is the appropriate fit because the Logs tab needs bounded, indexed, newest-first queries, retention deletion, and predictable storage limits. The existing PHP error log is useful as a secondary diagnostic sink, but it is not a plugin-owned, queryable history. WordPress options are unsuitable for an append-heavy collection; custom post types add unrelated content/editor semantics and overhead.

The table is per site (including a site-specific prefix on multisite). It stores only a fixed set of validated fields. It does not store a free-form message, serialized context, request payload, stack trace, or arbitrary JSON.

## 2. Current implementation audit

### Existing behavior

- `PrivacySafeLogger::log()` accepts a fixed event-name allowlist and a fixed context-key allowlist.
- Logging is gated by `logs.error_reports_enabled`, whose default is `false`.
- The current logger emits `melipayamak_otp_log_event` and writes a JSON payload to PHP's `error_log()`.
- The event action receives the event name and sanitized context as separate arguments.
- The current settings UI exposes only the opt-in toggle in the Logs tab.
- The plugin composition root constructs one shared logger and injects it into authentication and legacy phone-migration services.
- Existing PHP tests verify disabled-by-default behavior, unknown-event rejection, allowlisted context, and removal of representative phone/OTP/password/token/URL values.

### Current event inventory

| Event | Producer | Current safe context observed | Proposed category | Proposed severity |
|---|---|---|---|---|
| `authentication.request_blocked` | `AuthenticationService::request_otp()` | component, reason | authentication | warning |
| `authentication.delivery_failed` | `AuthenticationService::request_otp()` | component, reason | delivery | error |
| `authentication.verification_failed` | `AuthenticationService::verify_otp()`, `password_login()` | component, reason | authentication | warning |
| `authentication.succeeded` | `AuthenticationService::authenticate_user()` | component, reason | authentication | info |
| `authentication.registration_succeeded` | `AuthenticationService::register_verified_phone()` | component, reason | authentication | info |
| `phone_identity.conflict` | `AuthenticationService::register_verified_phone()` | component, reason | identity | warning |
| `phone_migration.conflict` | `LegacyPhoneMetadataMigrator::finalize_batch()` | component, reason, count | migration | warning |
| `phone_migration.batch_completed` | `LegacyPhoneMetadataMigrator::finalize_batch()` | component, status, count | migration | info |

### Producer value inventory

The source audit identifies these producer values (these are implementation inputs, not permission to accept arbitrary strings):

| Event | Component values | Reason values | Status values | Numeric values |
|---|---|---|---|---|
| `authentication.request_blocked` | `otp` | `invalid_request`, `mode_disabled`, `rate_limited`, `challenge_unavailable` | 400, 429, 503 (reason-specific) | — |
| `authentication.delivery_failed` | `otp` | `delivery_indeterminate`, `delivery_rejected` | 503 | — |
| `authentication.verification_failed` | `otp`, `password` | `invalid_request`, `challenge_unavailable`, `invalid_code`, `mode_or_input_invalid`, `rate_limited`, `invalid_credentials` | 400 | — |
| `authentication.succeeded` | `authentication` | `verified_identity` | — | — |
| `authentication.registration_succeeded` | `registration` | `verified_phone` | — | — |
| `phone_identity.conflict` | `registration` | `identity_claim_conflict` | — | — |
| `phone_migration.conflict` | `migration` | `duplicate_phone`, `identity_conflict` | — | `count` = duplicate + identity-conflict candidates; `batch` = finalization ordinal |
| `phone_migration.batch_completed` | `migration` | — | `finalizing`, `needs_review`, `completed` | `count` = migrated candidates; `batch` = finalization ordinal |
| `authentication.delivery_metadata_failed` (currently rejected) | `otp` | `receipt_persistence_failed` | — | — |

The migrator may also transition through `scanning` and `ready` during its own scan workflow, but the `phone_migration.batch_completed` event is emitted after finalization and carries only the allowlisted finalization states. M17.5 confirms the live producer mapping and adds the bounded finalization ordinal to both migration aggregate events.

The M17.5 review has now approved a concrete producer for `batch`: the legacy phone migrator supplies a 1-based finalization-batch sequence to its two migration aggregate events. The logger accepts it only for those events and only as an integer from 1 through 1,000,000,000. This supersedes the earlier audit observation that no producer supplied the field; it does not authorize batch values on unrelated events.

### Audit findings to resolve in implementation

1. `AuthenticationService` calls `authentication.delivery_metadata_failed` when provider-receipt persistence fails, but that event is absent from the logger's event allowlist. It is currently discarded. M17.2 should add it only as an explicitly reviewed, fixed event with the safe reason `receipt_persistence_failed`.
2. `authentication.succeeded` and `authentication.registration_succeeded` are success/operational events, not errors. The record model and UI must therefore support severity/category rather than label every row an error.
3. The current context sanitizer checks key names, primitive types, length, and a character pattern. A character pattern alone is not a semantic allowlist for values. M17.2 must validate component/reason/status values against per-event enumerations before persistence.
4. The current `status` context is polymorphic: it can be an HTTP status integer or a migration state string. The database contract separates these into `status_code` and `status_label`.
5. The existing event hook and PHP error-log output are compatibility surfaces. The new database sink must not change their argument order or remove them.

## 3. Record schema

One row represents one accepted operational event.

| Field | Type | Contract |
|---|---|---|
| `id` | BIGINT UNSIGNED, primary key, auto-increment | Stable record identifier and pagination cursor. |
| `created_at` | DATETIME, UTC, not null | Event creation time in UTC; never site-local formatted storage. |
| `severity` | VARCHAR(10), not null | One of `info`, `warning`, `error`. |
| `category` | VARCHAR(32), not null | Fixed category derived from the event taxonomy. |
| `event` | VARCHAR(100), not null | Exact event identifier from the event allowlist. |
| `component` | VARCHAR(32), nullable | Per-event allowlisted component identifier. |
| `reason` | VARCHAR(64), nullable | Per-event allowlisted reason code. |
| `status_code` | SMALLINT UNSIGNED, nullable | HTTP-like status only when it is an integer from 100 through 599. |
| `status_label` | VARCHAR(32), nullable | Fixed state label, such as a known migration state; never arbitrary text. |
| `count` | INT UNSIGNED, nullable | Bounded aggregate count only. |
| `batch` | INT UNSIGNED, nullable | Bounded batch number only. |

Indexes:
- Primary key on `id`.
- `created_at` for retention and date-range filtering.
- (`severity`, `id`) for severity filters.
- (`category`, `id`) for category filters.
- (`event`, `id`) for event filters.

Do not add a generic `context`, `message`, `details`, `request`, or `metadata` column. The schema deliberately makes storing unreviewed values difficult.

## 4. Event taxonomy and validation

- Event name, category, severity, component, and reason must come from code-owned allowlists.
- Category and severity are assigned by the event definition, never accepted from a producer-supplied context array.
- Validate values with event-specific enumerations. Do not rely on a regular expression as the only value-safety control.
- Preserve the current eight events and their accepted producer behavior. Add `authentication.delivery_metadata_failed` as a narrowly scoped correction, with `component=otp` and `reason=receipt_persistence_failed`.
- For `phone_migration.batch_completed`, allow only the known state labels produced by the migrator; never accept arbitrary status strings.
- Unknown events, unknown context keys, invalid enum values, invalid types, and out-of-range numbers are discarded before both persistence and existing emission.
- Severity mapping is deterministic and centrally defined. Producers cannot downgrade or upgrade severity.

### M17.5 producer contract reconciliation

The M17.5 review completed the producer mapping for the nullable metadata columns without changing the record schema or REST DTO:

| Field | Approved producer | Validation and meaning |
|---|---|---|
| `status_code` | `AuthenticationService` authentication failure events | Fixed WordPress response status for the known outcome: 400 for generic invalid/mode-disabled/verification failures, 429 for OTP-request throttling, and 503 for challenge creation or delivery failure. Verification failures, including an unavailable verification challenge, retain their generic 400 response. The logger still accepts only integer values 100–599. |
| `status_label` | `LegacyPhoneMetadataMigrator::finalize_batch()` | Only `finalizing`, `needs_review`, or `completed`; remains null for unrelated events. |
| `count` | Migration conflict and batch-completed events | Bounded aggregate number of affected or migrated candidates; no user IDs or per-user data. |
| `batch` | Migration conflict and batch-completed events | 1-based finalization-batch ordinal for the current migration run, bounded to 1–1,000,000,000; increments across retries and resets only when a new migration starts. |

The migration conflict and batch-completed records emitted during one finalization call carry the same batch ordinal. The batch field is not populated for authentication events or other event types. All fields remain nullable when an event has no meaningful value for them.

## 5. Privacy and security contract

The logger is an intentionally lossy boundary. It must not retain or emit:

- OTP values, password values/hashes, API credentials, auth tokens, provider receipts, or secret configuration.
- Full or partial phone numbers, email addresses, names, user IDs, IP addresses, challenge IDs, session identifiers, or other direct/indirect identity keys.
- URLs, hostnames, request headers/bodies, query strings, cookies, arbitrary user input, or submitted registration fields.
- Exception objects/messages, stack traces, SQL strings, filesystem paths, serialized objects, or arbitrary provider responses.

Only fixed event identifiers, fixed enum codes, bounded numeric aggregates, and UTC timestamps are persisted. Do not store masked phone numbers; masking still creates an identity-linked record. Do not add a raw payload column for future convenience.

The database table is private application data:
- No public REST route, public query var, public post type, or unauthenticated access.
- Every list, detail (if later introduced), clear, and export operation must require `manage_options` and a valid WordPress REST nonce for cookie-authenticated requests.
- SQL must use `$wpdb->prepare()` for values and trusted internally constructed table identifiers.
- Escape output at render time; treat stored values as untrusted even though writes are allowlisted.
- No remote telemetry, external log transport, or automatic support upload.

## 6. Retention, volume limits, and cleanup

Recommended initial policy (requires product confirmation during architecture review):

- Retain records for **30 days**.
- Enforce a maximum of **10,000 records per site**.
- Run cleanup through a daily WP-Cron event, deleting expired rows in bounded batches of at most **500 rows per run**. If more work remains, schedule/continue a subsequent bounded run rather than issuing an unbounded delete.
- When the row cap is exceeded, trim the oldest records first until the cap is restored. Concurrent inserts may briefly exceed the cap; the cleanup path must converge safely.
- Keep cleanup idempotent and safe to retry. A cleanup failure must not block authentication or settings operations.
- Do not use a recurring event while logging is disabled and no records require cleanup; ensure activation/upgrade scheduling and deactivation unscheduling are explicit and idempotent.
- Store and compare timestamps in UTC. The UI may format them using the WordPress site's configured timezone.

Turning logging off stops new operational records. It does **not** silently clear existing history. Existing rows remain subject to normal retention and administrator clear action. Turning logging on again resumes recording without changing old rows.

## 7. Query and pagination contract

The repository/query service must expose a small, typed contract:

- Newest-first order, deterministic by `id DESC`.
- Default page size: **25**; maximum page size: **100**; reject or clamp invalid values consistently.
- Cursor pagination using an exclusive `before_id` cursor, not unbounded offset pagination.
- Optional filters: severity, category, exact event, and bounded UTC date range.
- Validate all filter values against the same code-owned enumerations used for writes.
- Return only the fixed record DTO fields needed by the UI; never expose database internals or raw context.
- Return `has_more` and the next cursor. Do not run a separate unbounded total-count query for every page.
- Empty result sets are successful empty states, not errors.
- Query failures return a safe, generic error; SQL errors and database details are not exposed to the browser.

No free-text search is included because records have no message/body field. If future requirements need search, review the data model and privacy impact separately.

## 8. Administrator management operations

Initial management scope:
- List/filter/paginate records.
- Clear all records through an explicit confirmation flow.
- No individual row editing, arbitrary field mutation, or public export endpoint.

Clear semantics:
1. Capture the maximum record ID present when the clear operation begins (the high-water mark).
2. Delete only records with `id <= high_water_mark`, in bounded batches.
3. Records inserted after the operation begins have IDs above the high-water mark and are retained.
4. The operation is idempotent and reports a safe completion result; it never disables logging or changes the opt-in setting.
5. Protect overlapping clear/cleanup operations with a short-lived lock or an equivalent concurrency-safe mechanism. Expired locks must be recoverable.

The UI must distinguish a successful clear from a failed or incomplete operation. Never optimistically show an empty state before the server confirms the operation.

## 9. Lifecycle, upgrades, and failure handling

- Introduce a focused logging schema/lifecycle class and repository; do not expand `Settings` into a log-storage owner.
- Create/upgrade the table with WordPress `dbDelta()`, using the active site's `$wpdb->prefix` and `$wpdb->get_charset_collate()`.
- Track the logging table schema version separately from `melipayamak_otp_settings.schema_version`.
- Run idempotent schema checks during activation and the plugin's established upgrade path. Never drop the table during a normal plugin upgrade.
- Do not import historic PHP error-log lines; they are outside the plugin's structured data contract and cannot be safely normalized.
- Preserve the existing `melipayamak_otp_log_event` action and PHP `error_log()` sink as compatibility/diagnostic outputs, using exactly the same validated event and context values.
- Database insert/query/cleanup failure must never throw into or change an authentication, registration, migration, or settings request. Do not recursively log a logging failure.
- If database persistence fails, preserve the existing safe action and PHP error-log emission; the Logs UI must not claim that the event was durably stored.
- Logging remains disabled by default and local-only. No schema creation may turn logging on.
- Deactivation clears scheduled cleanup hooks but preserves stored records. Uninstall deletion is not added by this milestone unless separately approved.

## 10. Admin REST and capability boundary

The Logs tab data boundary should use dedicated routes under the existing namespace `melipayamak-otp/v1`:

- `GET /logs`: list records with validated filters and cursor pagination.
- `DELETE /logs`: clear records up to the captured high-water mark.

For both routes:
- `permission_callback` checks `current_user_can( 'manage_options' )`.
- Cookie-authenticated browser requests include a valid REST nonce.
- No public or unauthenticated route is registered.
- Responses use a stable, documented DTO and generic safe error codes.
- Clear is a state-changing operation and must reject missing/invalid nonce.
- The opt-in setting remains owned by the existing settings contract and is not duplicated in the log API.

The route contract is design guidance for M17.2/M17.3; route registration is not part of this issue.

## 11. Implementation and test traceability

| Work item | Implementation responsibility | Required evidence |
|---|---|---|
| M17.2 storage schema | Dedicated schema/lifecycle class; site-prefixed table; versioned dbDelta upgrade | Activation/upgrade idempotence; multisite prefix isolation; no settings reset |
| M17.2 repository | Insert, cursor query, filters, bounded retention, cap trimming, high-water clear | Ordering, filters, page bounds, concurrency, cleanup retry/failure |
| M17.2 logger integration | Validate event-specific fields, map severity/category, persist only when opt-in | Disabled default; exact event allowlist; safe hook compatibility; database failure isolation |
| M17.3 list API | Authenticated GET route and stable DTO | manage_options, nonce, invalid filters, bounded results, no secret fields |
| M17.3 clear API | Authenticated DELETE route and high-water clear | nonce/capability, concurrent insert preservation, overlapping operation handling |
| M17.3 Logs UI | Professional Logs panel with filters, table, pagination, empty/loading/error states, explicit clear confirmation | RTL/LTR, responsive, keyboard, accessibility, localization, no optimistic success |
| M17.4 privacy | Synthetic canary values passed through every producer and storage boundary | Assert forbidden values are absent from DB rows, hook arguments, PHP log payloads, REST responses, and UI |
| M17.4 quality | PHPUnit, JS/unit, wp-env integration, Playwright E2E, full CI | Full green CI on final PR head; no live provider calls |

Required synthetic canaries include a phone number, OTP, password, API token, provider receipt, URL, IP address, user/challenge identifiers, exception message, and arbitrary nested payload. Assertions must inspect the persisted row and every externally observable logging surface, not only the in-memory event action.

## 12. Confirmed policy implemented

The M17.1 policy was accepted and implemented by M17.2 (issue [#79](https://github.com/rezaelahidev/OTP-Plugin/issues/79), [PR #83](https://github.com/rezaelahidev/OTP-Plugin/pull/83)):

1. Retention: 30 days.
2. Maximum: 10,000 records per site.
3. Default/max page size: 25 / 100.
4. Severity taxonomy: info / warning / error, with fixed event-to-severity mapping.
5. Clear operation: clear all rows up to a high-water ID, preserving events created during the clear.

These are implemented contracts, not pending confirmations. Changes to the event taxonomy or retention policy beyond the approved decisions require explicit review.
