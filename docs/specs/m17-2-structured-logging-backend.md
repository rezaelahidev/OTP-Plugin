# M17.2 — Structured Logging & Log Management Backend

**Status:** Implemented and merged in [PR #83](https://github.com/rezaelahidev/OTP-Plugin/pull/83) on 2026-12-12.  
**Issue:** [#79](https://github.com/rezaelahidev/OTP-Plugin/issues/79)  
**Architecture:** [M17.1 approved design](m17-1-operational-logging-architecture.md)

## Delivered

- Added a versioned, site-prefixed `melipayamak_otp_logs` table with the fixed M17.1 columns and indexes.
- Added a dedicated repository for inserts, newest-first cursor pagination, validated filters, bounded retention cleanup, capacity trimming, and high-water clear.
- Reworked `PrivacySafeLogger` around an immutable event taxonomy. Category and severity are code-owned; component, reason, and migration state are event-specific enums.
- Completed the M17.5 producer contract for nullable metadata: authentication failure events pass their fixed HTTP-like response status, while migration aggregate events pass bounded counts and a monotonic 1-based finalization-batch ordinal. Migration state labels remain restricted to the known lifecycle values.
- Added the reviewed `authentication.delivery_metadata_failed` event with only `component=otp` and `reason=receipt_persistence_failed`.
- Preserved the existing `melipayamak_otp_log_event` action arguments and PHP `error_log()` diagnostic sink.
- Added administrator-only `GET /melipayamak-otp/v1/logs` and `DELETE /melipayamak-otp/v1/logs` routes with `manage_options` and REST nonce checks.
- Added daily, bounded cleanup scheduling. Deactivation unschedules cleanup and preserves history.
- Kept opt-in logging disabled by default; storage failures are isolated from authentication and do not expose database details.
- Added focused isolated and WordPress integration tests.

## Approved policy implemented

- Retention: 30 days.
- Per-site capacity: 10,000 rows.
- Page size: 25 by default, 100 maximum.
- Severity: `info`, `warning`, `error`, centrally mapped by event.
- Clear: capture a high-water ID and delete only rows at or below it, in batches of at most 500.

## Security and data contract

The database schema has no message, serialized context, request, or arbitrary metadata column. Only the fixed event DTO is inserted. Unknown event names and event-specific enum values are discarded. Numeric values are bounded, and the batch ordinal is accepted only for the two migration aggregate events. Authentication status codes are emitted only from fixed known response outcomes. The repository returns only the fixed DTO fields.

No OTP, password/hash, API credential, token, provider receipt, phone number, email, user ID, IP address, challenge/session identifier, URL, exception text, stack trace, request payload, or arbitrary nested context is persisted.

The database remains site-local. No external logging service, remote telemetry, export, or uninstall-time deletion was added.

## Lessons and regression prevention

1. **A character allow-pattern is not a semantic allowlist.** Validate each event's component, reason, and status against event-specific fixed enumerations before invoking compatibility sinks or storage.
2. **Do not persist the generic producer context.** Project the safe values into the fixed record DTO; keep unrecognized fields out of both the database and returned REST objects.
3. **Keep the logger non-blocking.** A database insert or cleanup scheduling failure must never escape into authentication, registration, or migration. Do not recursively log logging failures.
4. **Preserve compatibility contracts deliberately.** The action hook keeps its event/context argument order and the PHP error-log sink remains available.
5. **Treat lifecycle as per-site on multisite.** Resolve the active `$wpdb->prefix`, version schema independently of settings, verify the schema before saving its version, and make activation/upgrade idempotent.
6. **Bound destructive and read operations.** Use cursor pagination, bounded delete batches, and a high-water ID for clear so concurrent new records are not removed.
7. **Do not silently erase history when opt-in is disabled or the plugin is deactivated.** Stop new writes, retain records under normal retention, and unschedule cron on deactivation.
8. **Test both the isolated logger boundary and real WordPress database behavior.** Mock-only tests cannot verify dbDelta, SQL ordering, cursor behavior, or cleanup.
9. **Do not depend on wp-env's wrapper forwarding WP-CLI `--porcelain` output.** Create the fixture through WP-CLI, then resolve published fixture IDs through the WordPress REST API. This keeps the browser suite independent of wrapper stdout behavior.
10. **Do not call translation functions while building persisted defaults.** `LoggingSchema::maybe_upgrade()` runs on `plugins_loaded`, calls `ensure_cleanup_schedule()`, then `Settings::get_settings()`; a translated `copyright_text` default therefore triggered WordPress 6.7 just-in-time loading too early. Keep stored data defaults as canonical literal values, move the text-domain hook to `init`, and cover the bootstrap hook timing in `PluginTest`.

## Validation

- Isolated PHPUnit coverage was expanded for disabled-by-default behavior, unknown events, enum rejection, the new event, secret omission, and database failure isolation.
- WordPress integration coverage was added for schema creation, persistence, pagination, retention/capacity cleanup, high-water clear, and REST authorization/filter validation.
- PR #83's required GitHub checks completed successfully: JavaScript quality, localization quality, and WordPress integration/E2E on PHP 8.3 and PHP 8.4 (2026-12-12).
