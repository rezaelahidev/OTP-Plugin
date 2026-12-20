# M19.6 — Elementor automated test coverage

This note records the automated coverage added for issue #111.

## Test isolation

- The existing optional-dependency tests remain in `ElementorIntegrationTest.php` and continue to run without Elementor loaded.
- Active-widget tests use `tests/fixtures/ElementorStubs.php`.
- The fixture is loaded only by PHPUnit tests marked to run in separate processes. It must not be added to the shared unit-test bootstrap because that would make Elementor appear active to unrelated tests.

## Coverage added

| Area | Automated assertion |
|---|---|
| Active registration | One native widget is registered through the Elementor widget manager |
| Widget metadata | Name, General category, and declared style/script dependencies |
| Content controls | Template, registration, logo, branding, terms page, and copyright controls |
| Style controls | Colors, radius, and form alignment |
| Responsive controls | Width, spacing, and font size use Elementor responsive controls |
| Security boundary | Provider, verification-mode, and OTP-expiry settings are not exposed as widget controls |
| Renderer mapping | Elementor presentation values reach the shared renderer and appear in the rendered form |
| Registration policy | Instance-level hide is reflected in the shared-renderer output |
| Editor preview | Preview wrapper is inert and hidden from assistive technology |
| Side-effect boundary | Rendering does not fire application actions or invoke authentication/provider services |
| Multiple instances | Tablet/mobile CSS is scoped to each Elementor element ID |

Existing renderer tests continue to cover the shared allowlist, invalid-value normalization, globally disabled registration, terms-page validation, and RTL/LTR output. Existing block, shortcode, and plugin composition tests remain the regression baseline.

## Verification status

The tests were added but were not executed in this task environment because the repository is available through the GitHub connector rather than a local checkout. PHPUnit, PHPCS, localization checks, and CI therefore remain unverified. The user-reported Elementor runtime verification for the merged M19 implementation remains separate evidence and is not represented as an automated test result.

No translatable source strings changed in this coverage-only task, so POT/PO/MO regeneration was not required.
