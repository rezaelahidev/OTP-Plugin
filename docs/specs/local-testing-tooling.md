# Local Testing and Tooling Specification

**Status:** M13.2 wp-env integration implemented; CI validation pending
**Target:** OTP-Plugin
**Baseline:** Node.js 22.13+, Docker Compose v2, wp-env 12.2.0, PHP 8.3/8.4

## Objective

Provide repeatable local and CI quality checks for the OTP Plugin using one isolated WordPress runtime. WordPress integration tests must use genuine WordPress APIs and the official WordPress test library. Browser tests must exercise the actual WordPress frontend and admin rather than a mocked server or DOM.

## Scope

- Keep JavaScript/TypeScript, CSS, PHP, unit, integration, and browser checks independently diagnosable.
- Use the official `@wordpress/env` package to provision WordPress and MariaDB in Docker.
- Keep the committed `.wp-env.json` minimal and use wp-env defaults for WordPress, PHP, MariaDB, and the development port.
- Use the wp-env CLI container for Composer, PHPUnit, WP-CLI, and the WordPress test library.
- Keep pure unit tests isolated from WordPress; run integration tests against the real WordPress bootstrap.
- Run Playwright against the same wp-env development site and use deterministic temporary fixtures.
- Ensure environment teardown and fixture cleanup happen after both successful and failed test runs.
- Document prerequisites, commands, environment variables, and the isolation contract.

## Out of Scope

- Live SMS, voice, or external provider calls.
- Production credentials or production database access.
- Changes to `melipayamak-agents`.
- Unrelated dependency upgrades or runtime product behavior changes.

## Environment configuration

The committed `.wp-env.json` is intentionally limited to:

```json
{
  "testsEnvironment": false,
  "plugins": [
    "."
  ]
}
```

The repository pins `@wordpress/env@12.2.0` in the npm script. wp-env uses its standard defaults for the latest production WordPress release, the default PHP version for that release, MariaDB LTS, and port 8888. The plugin in the repository root is mounted and activated automatically. `testsEnvironment: false` avoids a second set of test-site containers; the CLI container still exposes the WordPress test library through `WP_TESTS_DIR`.

CI runs the same setup twice, with `WP_ENV_PHP_VERSION=8.3` and `WP_ENV_PHP_VERSION=8.4`. WordPress itself follows the current production release because the user explicitly requested the minimal default configuration rather than a pinned core version.

## PHPUnit bootstrap contract

- `phpunit-unit.xml` remains the isolated unit suite. Its dedicated `tests/unit/bootstrap.php` may load test-only doubles for unit tests.
- `phpunit.xml` is the WordPress integration suite. `tests/phpunit/bootstrap.php` requires `WP_TESTS_DIR`, loads Yoast WP Test Utils and the WordPress test library, and loads the plugin through the genuine WordPress bootstrap.
- The integration bootstrap must not declare or load fake WordPress functions or classes.
- Integration assertions verify that WordPress core APIs resolve to files inside the actual WordPress installation.
- Composer dependencies are installed and PHPUnit is executed inside the wp-env CLI container so PHP, `WP_TESTS_DIR`, and WordPress core share the same filesystem namespace.

## Playwright contract

- `playwright.config.ts` runs `tests/e2e` against the wp-env development site.
- The suite covers the real admin shell and a published page containing two actual `[melipayamak_otp_auth]` shortcode instances.
- The frontend test verifies both rendered instances, the customized template and width, and the frontend stylesheet.
- The admin test verifies login, all stable tab IDs, and the corresponding visible/accessible panels. It avoids unrelated profile-page navigation and duplicate authentication diagnostics.
- Browser navigation is restricted to the configured local origin; host resolution must remain loopback/private. Playwright traces remain disabled.
- The separate `tests/browser` suite remains a browser-level stylesheet regression check and is not represented as a WordPress integration test.

## Commands and lifecycle

```sh
npm ci
npm run test:wp-env
```

The lifecycle runner builds assets, starts and resets the wp-env development site, installs Composer dependencies in the CLI container, runs both PHPUnit suites, PHP syntax checks and PHPCS, creates the deterministic page fixture, and executes the real-site Playwright suite. It removes the fixture and stops wp-env in a `finally` block.

Manual environment commands:

```sh
npm run env:start
npm run wp-env -- run cli wp plugin list
npm run env:stop
```

Optional environment overrides:

```sh
WP_ENV_PHP_VERSION=8.4 npm run test:wp-env
WP_ENV_PORT=8890 npm run test:wp-env
```

## CI

The JavaScript and localization jobs retain their existing quality gates. The WordPress job installs Node dependencies and Chromium, then runs the same `npm run test:wp-env` lifecycle used locally. Its PHP matrix is 8.3 and 8.4, configured through wp-env's supported `WP_ENV_PHP_VERSION` environment variable. Host PHP, Composer, a separately managed MySQL service, and a manually cloned `wordpress-develop` checkout are not required.

No test sends an SMS or contacts a live OTP provider. The plugin's production delivery adapter remains unavailable.
