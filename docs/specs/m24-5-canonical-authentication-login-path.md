# M24.5 — Canonical authentication login path

## Purpose

Connect the existing `login_register.login_path_enabled` and `login_register.login_path` settings to the plugin-owned Authentication Landing Page. This is a routing adapter only: the shared `AuthenticationFormRenderer`, authentication service, REST routes, registration policy, visitor delivery-channel policy, and provider boundary remain authoritative.

## Activation contract

Custom routing is active only when all conditions below hold:

1. `login_path_enabled` is the boolean `true`.
2. `login_path` is a complete absolute URL whose scheme, host, and port exactly match the site's `home_url()`. Slugs and relative paths (for example `login` or `/login/`) are invalid. For a WordPress installation in a subdirectory, the full URL must include that installation path.
3. Exactly one page in the site is assigned one of the plugin's supported classic/block landing-page templates, counting non-published assignments too.
4. That page is a published WordPress page and is not password-protected.
5. The configured path does not resolve to a different existing public resource, including pages, posts, attachments, and public custom post types.

Any missing, unpublished, trashed, password-protected, ambiguous, malformed, reserved, or conflicting configuration fails closed. WordPress's native login URL and login-page handling remain available. Administrators with `manage_options` receive an actionable warning. The controller does not create, edit, or delete pages.

## Path validation

The runtime accepts only a full same-origin URL. Slugs and relative paths are rejected rather than interpreted as URLs. For the full URL, the scheme, host, and port must match the site's configured home URL; any WordPress home subdirectory is removed before routing. URLs for another host, scheme, or port are rejected. Both forms reject query strings, fragments, credentials, backslashes, percent-encoded input, control characters, empty path segments, dot/traversal segments, and WordPress-reserved root paths (including `wp-admin`, `wp-json`, `wp-content`, `wp-includes`, `wp-login.php`, `wp-cron.php`, and `xmlrpc.php`). Unicode path segments are supported. Invalid stored values are not repaired or silently normalized into a different destination.

The route URL is built with `home_url()` and WordPress's page trailing-slash policy, so a site installed in a subdirectory remains correctly scoped.

## Landing-page resolution and main query

The assigned page is resolved from the `_wp_page_template` metadata for the classic template and both supported block-template slug forms. All assignment states are considered when enforcing uniqueness; a draft or trashed duplicate therefore cannot silently coexist with the active published page.

The canonical path is mapped to the assigned page through the `request` query-variable filter. The resulting request uses the normal WordPress main `WP_Query`, page object, template adapter, and content pipeline. No rewrite rule is persisted or flushed. A collision with another resource disables the route rather than taking ownership of that resource. Candidate public permalinks are compared by their complete normalized path, so a matching final slug under a different parent is not treated as a collision.

When custom routing is active, the page's ordinary permalink redirects temporarily to the configured canonical path with no-cache headers. Core canonical redirects are suppressed for the configured path to prevent WordPress from sending the visitor back to the page's ordinary permalink. Canonical metadata uses the configured URL when routing is active. Every page assigned a plugin-owned landing template receives `noindex,nofollow` robots directives, even when custom routing is disabled or inactive.

## WordPress login integration

- The `login_url` filter returns the canonical URL only while the route is valid and enabled.
- Direct `wp-login.php` requests redirect only for the ordinary login-page GET action (empty action or `login`).
- Login POST submissions are never redirected.
- Logout, lost-password/reset, registration, email confirmation, interim login, logged-out notices, and other core actions remain on `wp-login.php`.
- Safe local `redirect_to` destinations and the `reauth=1` context are preserved. External or otherwise unsafe redirect destinations are omitted. On the assigned landing page only, a safe local `redirect_to` is passed to the existing renderer as its post-authentication destination; unrelated embeds do not inherit query-string redirects.
- Admin, AJAX, REST, cron, and XML-RPC requests are not mapped to the public page.
- Every assigned authentication landing-page response sends no-cache headers, including when custom routing is disabled or invalid. The canonical landing-page response also sends no-cache headers. The page query is forced to the assigned page ID while the safe redirect context remains available to the renderer. No authentication state, challenge, token, or provider data is added to the URL.

## Visitor authentication context

The landing page renders its saved Gutenberg, Elementor, shortcode, or mixed content through the M24.4 native content integration. The existing shared renderer reads the current server-side settings for verification mode, registration availability, custom registration fields, Styles, and enabled visitor delivery channels. The route does not accept page attributes or URL parameters that can change those policies.

Logged-out and already-authenticated visitors continue to receive the same existing renderer/content behavior. M24.5 does not invent a new signed-in redirect or duplicate the renderer's form state. Every authentication action remains subject to the existing server-side service policy.

## Settings UI

The obsolete description that claimed the option was stored without changing login URLs has been replaced with a setup explanation: enabling the feature makes the configured path public, and one published page must use the Authentication Landing Page template. The toggle and URL-field descriptions explain the redirect behavior and require a full-URL example. New administrator-facing messages and setting descriptions are included in the Persian translation catalog.

## Regression coverage

The focused tests cover:

- Valid full same-origin URLs and Unicode URL paths; rejection of slugs, relative paths, foreign origins, and URL query/fragment values.
- Rejection of foreign absolute URLs, query/fragment values, credentials, backslashes, traversal, encoded separators, and reserved WordPress routes.
- Canonical page mapping, generated login URL replacement, and fail-closed behavior for missing, draft, or ambiguous template assignments and permalink collisions.
- Ordinary login GET classification and exclusions for POST, logout, lost-password, registration, interim login, logged-out, confirmation, and malformed actions.
- Noindex and no-cache behavior for assigned landing pages even when custom routing is disabled.
- Hook registration and the plugin composition-root connection.

The repository's PHPUnit, PHPCS, WordPress runtime, and browser suites must still be run in the project environment before release. No CI result is claimed.
