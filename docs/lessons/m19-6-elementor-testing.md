# M19.6 — Elementor testing lessons

- Keep the fake Elementor API in a fixture loaded only by separate-process tests. Shared test bootstraps must not define optional third-party classes.
- Test both control registration and control-to-renderer mapping. A visible editor control does not prove that its saved value reaches the shared renderer.
- Test the preview boundary at rendered markup level: inert interaction state and hidden accessibility state are both required.
- Assert the absence of authentication/provider side effects while rendering a preview; do not make real transport calls in widget tests.
- Generate responsive CSS for at least two widget IDs with different values. Assert that each stylesheet fragment contains only its own Elementor selector.
- Keep existing no-Elementor, Gutenberg, shortcode, and shared-renderer tests as regression coverage rather than replacing them with adapter-only tests.
- Clearly separate user-reported browser verification from automated tests and CI. A test file being added is not evidence that PHPUnit or PHPCS passed.
