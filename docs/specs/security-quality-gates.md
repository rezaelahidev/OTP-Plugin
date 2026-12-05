# M11.9 — Security, compatibility, accessibility, and quality gates

## Supported runtime

The plugin header declares WordPress 7.1.5 or later and PHP 8.3 or later. Composer enforces PHP 8.3. CI runs the real WordPress integration suite, PHP syntax checks, and coding standards on PHP 8.3 and 8.4 using the official wp-env CLI container. The minimal wp-env configuration follows the latest production WordPress release instead of pinning a WordPress version. The project does not claim support for older PHP versions.

WooCommerce-specific behavior is not implemented or activated. The core identity and authentication services do not depend on WooCommerce classes or hooks. The WooCommerce settings tab is explicitly informational/storage-only; checkout and billing-phone integration remain out of scope until a separately scoped integration is tested against supported WooCommerce releases.

## Security coverage matrix

| Area | Automated coverage |
| --- | --- |
| Canonical phone normalization | Persian/Arabic numerals, Iranian national input, international E.164, invalid/ambiguous input |
| Identity uniqueness | Unique user/phone ownership, idempotent claims, concurrent duplicate claim rejection, verified-only lookups |
| Legacy migration | Read-only preview, explicit metadata allowlist, duplicate detection across batches, retry/review, no implicit verification |
| OTP lifecycle | Challenge expiry, single-use/replay rejection, failed-attempt consumption, resend cooldown and phone/IP rate limits |
| Anti-enumeration | Login OTP request response shape is equivalent for existing and unknown phone identities |
| Passwords and sessions | WordPress password hashing/checking, verified-identity requirement, WordPress session cookie/current-user integration |
| Registration | Registration enable/disable, safe role selection, custom field allowlist, validation before challenge consumption, metadata persistence |
| Settings CSRF/capability | manage_options and REST nonce checks; invalid writes do not partially update settings |
| Rendering | Escaped labels/choices/copyright, safe image attachment rendering, unique IDs, accessible status/label relationships |
| Embeds | Dynamic block and shortcode use the same renderer; only allowlisted template presentation overrides are accepted |
| Logging | Opt-in event emission with event/context allowlists; tests prove phone, OTP, password, token, and URL values are discarded |

Public authentication routes intentionally do not require an administrator REST nonce: they are used by unauthenticated visitors. Abuse resistance is provided by short-lived challenges, HMAC-bound phone/IP throttles, attempt limits, one-time consumption, generic authentication failures, and server-side validation. Settings writes remain capability- and nonce-protected.

## Privacy-conscious operational events

When **Enable future error reports** is enabled, the plugin writes a local structured event to the PHP error log and emits the melipayamak_otp_log_event action. The logger accepts only a fixed event allowlist and low-risk context keys (component, reason, status, count, and batch).

Raw phone numbers, user IDs, challenge IDs, OTPs, passwords, API credentials, tokens, URLs, exception messages, and arbitrary payloads are never included. No remote telemetry or external reporting endpoint is used. Logging is disabled by default.

## Accessibility and responsive behavior

The shared renderer uses explicit labels, unique IDs per instance, semantic sections, a live status region, keyboard-operable buttons/selects, and visible field-level feedback. Direction is derived from WordPress RTL state. Template CSS is scoped under .mp-otp-auth, uses logical properties, and includes a mobile breakpoint. PHPUnit tests cover RTL/LTR markup, accessibility attributes, responsive CSS markers, and multiple instances.

The JavaScript browser regression suite checks the authentication stylesheet in Chromium. The wp-env Playwright E2E suite runs against a real WordPress installation: it verifies the admin shell and frontend shortcode rendering, including multiple instances and customization attributes. All browser requests are restricted to the isolated local origin. Tests do not send live SMS, call the production OTP provider, or replace cross-browser and screen-reader certification.

## Migration, rollback, and recovery

1. Back up the database before enabling identity migration or updating the plugin.
2. Run migration preview first. Review duplicate, ambiguous, stale, and invalid candidates before finalization.
3. Migration imports identities as **unverified**. It never authenticates users or merges accounts from legacy metadata.
4. Resolve conflicts through the migration review/retry controls; rerun preview after metadata corrections.
5. For application rollback, disable the plugin and restore the previous plugin release. Preserve the canonical identity table and migration staging table unless a separately reviewed data-retention procedure explicitly authorizes their removal. Do not delete canonical identity rows as a routine code rollback.
6. Re-enable the plugin only after schema and user-ownership integrity have been checked. Existing WordPress user accounts and password hashes are not rewritten by a plugin rollback.

## Support diagnostics

- Check the WordPress/PHP error log only if opt-in operational logging is enabled.
- Use event names and reason codes to diagnose rate limits, delivery failures, verification failures, identity conflicts, and migration conflicts.
- Never ask customers to send OTPs, passwords, API tokens, raw challenge IDs, or full phone numbers in support tickets.
- Ask for the plugin version, WordPress/PHP versions, sanitized event name/reason, HTTP status, and a redacted migration summary.
- The current production OTP adapter intentionally returns unavailable. No provider request or live SMS is sent.

## Release blockers and explicit gates

M11.9 is not a production release approval. The following items remain gated:

1. **OTP delivery:** UnavailableOtpDeliveryGateway remains the production adapter. A provider adapter, credential verification, delivery integration tests, and a separate authorization for live messages are required before OTP authentication can be enabled in production.
2. **Quality gates:** CI requires the full repository PHPCS/WPCS check, full JavaScript lint, CSS lint, TypeScript checking, admin build, JavaScript tests, the Chromium stylesheet regression suite, real WordPress wp-env integration and Playwright E2E, PHP syntax checks, and PHPUnit on PHP 8.3 and 8.4.
3. **Runtime matrix:** CI validates the current production WordPress release on PHP 8.3 and 8.4 in isolated wp-env Docker containers. A broader WordPress-version compatibility matrix and supported WooCommerce integration tests have not been completed.
4. **Browser validation:** end-to-end live OTP delivery, cross-browser behavior, and assistive-technology certification require an authorized provider test environment and a configured WordPress site.

These blockers must remain visible in release review. Do not activate live delivery, enable remote logging, or claim WooCommerce compatibility as part of M11.
