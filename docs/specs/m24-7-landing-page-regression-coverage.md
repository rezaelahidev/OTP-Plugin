# M24.7 — Landing-page regression, localization, and documentation record

## Scope

This issue consolidates regression evidence for the plugin-owned Authentication Landing Page introduced in M24.2–M24.6. It does not change authentication policy, provider delivery, or the shared form renderer.

## Existing automated coverage

| Surface | Existing evidence | Coverage boundary |
|---|---|---|
| Classic template registration and block-template registration | `tests/phpunit/AuthenticationLandingPageTemplateTest.php` | Deterministic registrar callbacks; not a visual test against multiple installed themes. |
| Classic content pipeline | `tests/phpunit/AuthenticationLandingPageEmbedCompatibilityTest.php` | Confirms one `the_content()` call and no manually duplicated block/shortcode/Elementor rendering. |
| Block content pipeline | `tests/phpunit/AuthenticationLandingPageEmbedCompatibilityTest.php` | Confirms one `core/post-content` block for the plugin block template. |
| Gutenberg block and shortcode rendering | `tests/phpunit/AuthenticationLandingPageEmbedCompatibilityTest.php`, `tests/e2e/authentication-frontend.spec.ts`, `tests/e2e/authentication-block-editor.spec.ts` | Covers shared renderer use, unique instance roots, shortcode frontend output, and editor integration. |
| Elementor | Existing M19 integration and test coverage | Elementor remains optional; a live Elementor-enabled landing-page run is a separate environment check. |
| Canonical login path and visitor request classification | `tests/phpunit/AuthenticationLoginPathControllerTest.php` and related M24.5 tests | Controller-level contract coverage; does not replace a live end-to-end redirect/browser check. |
| Styles integration and responsive layout | `tests/phpunit/AuthenticationLandingPageTemplateTest.php`, `tests/e2e/authentication-frontend.spec.ts`, and `docs/specs/m24-6-landing-page-styles-integration.md` | Browser fixture exercises the active block-theme path, RTL/LTR, saved width, and viewport constraints. |
| Embed instance isolation | `tests/phpunit/AuthenticationLandingPageEmbedCompatibilityTest.php` | Four independently rendered block/shortcode instances are checked for unique root IDs. |

## Additional source-contract regression test

`tests/phpunit/AuthenticationLandingPageRegressionContractTest.php` verifies that:

- The classic document retains WordPress's head/body/footer lifecycle and renders the page content once.
- The classic document does not call theme header, footer, or sidebar template functions.
- The block template delegates content once to `core/post-content` and does not include theme template parts.
- The shell stylesheet remains rooted at `body.mp-otp-authentication-page`, does not target the shared form as a whole, and does not introduce global document selectors.

These are structural regression checks. They do not prove that every third-party theme looks correct.

## Localization

No new translatable runtime strings are introduced by this regression/documentation work. Therefore `languages/melipayamak-otp.pot` and `languages/melipayamak-otp-fa_IR.po` require no changes in this issue. Existing translated landing-page labels and login-path messages remain in the catalogs. Generated MO/JSON artifacts are not regenerated when the source catalogs do not change.

## Manual verification matrix

The following checks require a configured WordPress runtime and are intentionally not represented as passed by source-level tests:

| Environment / scenario | Required verification |
|---|---|
| Classic theme | Assign the plugin template; verify the plugin document, no theme header/footer/sidebar, content appears once, and form remains centered at desktop/mobile sizes. |
| Block theme | Verify the registered plugin template, core post content, saved Styles width/alignment, and no theme contentSize leakage. |
| Gutenberg | Save and reload a page containing the authentication block; verify editor preview remains inert and frontend renders once. |
| Shortcode | Verify one and multiple shortcode instances render independently and do not duplicate content. |
| Elementor active | Verify the widget renders through the shared content pipeline and its editor preview causes no authentication/provider action. |
| Elementor inactive | Verify the core landing page still loads and no Elementor class/function is required. |
| Visitor contexts | Compare logged-out and already-authenticated visits; verify existing renderer behavior and no unintended login, logout, registration, or challenge mutation on page view. |
| Feature disabled / invalid custom path | Verify native WordPress login remains available and no custom redirect is applied. |
| Redirect safety | Verify ordinary login GET routing does not loop; login POST, logout, lost-password/reset, registration, interim login, REST, AJAX, cron, and XML-RPC remain excluded as specified by M24.5. |
| Theme isolation | Verify ordinary pages retain theme layout and the landing-page stylesheet is not enqueued on them. |
| Cache/indexing | Verify landing-page responses are not cached and assigned landing pages emit the documented noindex directives. |

## Validation status

- Automated tests are authored; this issue's PHPUnit and browser suites have **not** been executed.
- PHP/JS lint has not been run for this issue.
- CI has intentionally not been run, consistent with the repository workflow.
- Classic-theme visual verification, live Elementor active/inactive checks, visitor-context side-effect checks, redirect-loop browser checks, and ordinary-page theme-leakage verification remain pending.
- No independent reviewer has been recorded. A separate review must be completed before treating the milestone as fully verified.

## Documentation

The user-facing setup guide is `docs/guides/authentication-landing-page.md`. The top-level README links to it from the authentication embedding section.
