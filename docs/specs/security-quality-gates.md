# M11.9 — Security, compatibility, accessibility, and quality gates

## Supported runtime

The plugin header declares WordPress 7.1.5 or later and PHP 8.3 or later. Composer enforces PHP 8.3. The CI PHP quality matrix runs PHPUnit, syntax checks, and scoped coding standards on PHP 8.3 and 8.4. The project does not claim support for older PHP versions.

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

An isolated Chromium Playwright suite exercises the frontend OTP request, registration custom-field submission/error mapping, and unified login/registration tab behavior using mocked REST responses. It does not send live SMS or replace a production WordPress/browser compatibility matrix or screen-reader certification.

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
2. **Repository-wide code-quality baseline:** the repository-wide PHPCS/WPCS command still reports legacy violations in includes/Admin/Settings.php; the admin JavaScript lint command still reports the pre-existing formatting baseline across src/admin. The strict M11 PHP coding-standard check covers Phone, Authentication, Frontend, Logging, Plugin.php, and the plugin entry file. The strict M11 frontend lint covers the authentication script, block editor script, and Media Library control; CSS lint, TypeScript checking, build, and JavaScript tests also run. The repository-wide PHP and JavaScript formatting checks remain visible as non-blocking legacy-baseline warnings. Do not describe the full quality suite as green until the baseline is resolved.
3. **Runtime matrix:** CI currently validates the declared PHP 8.3 runtime. A broader WordPress/PHP compatibility matrix and supported WooCommerce integration tests have not been completed.
4. **Browser validation:** end-to-end live OTP delivery, cross-browser behavior, and assistive-technology certification require an authorized provider test environment and a configured WordPress site.

These blockers must remain visible in release review. Do not activate live delivery, enable remote logging, or claim WooCommerce compatibility as part of M11.
