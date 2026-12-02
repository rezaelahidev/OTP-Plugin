# Local Testing and Tooling Specification

**Status:** Original local tooling implementation complete; M13.2 wp-env integration added
**Target:** OTP-Plugin
**Baseline:** WordPress 7.1.5, PHP 8.3/8.4, Node.js 22.13+, and Docker Compose v2

## Objective

Provide reliable, clearly separated local quality checks for the existing OTP Plugin admin shell. The project owner will run the checks in the local development environment.

## Scope

- Stabilize JavaScript/TypeScript and CSS linting so the existing project commands run against the current source without broad rule suppression.
- Add PHP_CodeSniffer with WordPress Coding Standards and PHPUnit as development-only quality tools.
- Keep PHP, JavaScript unit, and browser end-to-end checks independently runnable, with a convenient aggregate local command.
- Add Playwright end-to-end coverage for the existing static WordPress admin shell, using the local WordPress installation.
- Document setup, commands, prerequisites, and how to run each suite locally.
- Add only development dependencies/configuration needed for these checks; preserve runtime dependencies and existing product behavior.

## Out of Scope

- GitHub Actions or other CI workflows.
- Changes to OTP, login, SMS, persistence, WooCommerce, or any other plugin runtime behavior. Test-related fixes may be made only when necessary to enable the specified checks and must not introduce new product behavior.
- Live SMS, voice, or external API calls.
- Changes to `melipayamak-agents`.
- Dependency upgrades or remediation unrelated to the approved tooling.

## Requirements

1. Existing lint and test commands must remain available or be replaced with clearly documented equivalents.
2. JavaScript/TypeScript, CSS, PHP, unit, and browser tests must be runnable as separate suites.
3. PHP standards and tests must support the stated minimum PHP/WordPress baseline.
4. Browser tests must target the local WordPress admin page and must not require committing credentials or authenticated browser state.
5. Browser tests must cover the existing shell's critical behavior, including tab selection and matching panel display, and report actionable failures.
6. No test may send messages or call live service APIs.
7. Added dependencies must be development-only; existing runtime behavior and production build output must remain intact.
8. The local test setup and limitations must be documented in the OTP Plugin repository.

## Acceptance Criteria

| ID | Criterion | Evidence |
|---|---|---|
| AC-01 | JavaScript/TypeScript and CSS lint commands complete reliably with the configured project toolchain. | Run both lint suites and record exact results. |
| AC-02 | PHP_CodeSniffer runs the configured WordPress standards against the plugin's PHP source. | Run PHPCS and record exact results. |
| AC-03 | PHPUnit is configured and runs focused PHP tests for existing plugin bootstrap/admin behavior. | Run PHPUnit and record exact results. |
| AC-04 | Existing Jest tests remain independently runnable and passing. | Run the Jest suite. |
| AC-05 | Playwright E2E tests run against the local WordPress instance without repository-stored credentials and verify the current admin shell. | Run the browser suite locally and record the tested environment. |
| AC-06 | Each suite has a distinct command, and an aggregate command runs all non-browser checks without hiding individual failures. | Inspect package scripts and execute the relevant commands. |
| AC-07 | Setup and test instructions clearly state prerequisites, commands, and local WordPress/authentication requirements. | Review the updated project documentation. |
| AC-08 | No CI, live API activity, or unrelated runtime behavior/dependency changes are introduced. | Review the complete diff and dependency changes. |

## Implementation and Approval Gates

The user approved this specification and the implementation plan on 2026-11-25. Implementation is isolated on `chore/local-testing-tooling`; existing staged, unstaged, and untracked shell work was carried forward intact. No staging, commits, or remote operations were performed during this implementation.

## Approved Design

- Keep `@wordpress/scripts` 30.27.0 and pin TypeScript to the 5.3 line supported by the currently resolved ESLint TypeScript parser; this is the smaller compatibility change than upgrading the WordPress scripts stack.
- Correct the reported CSS lint violations without disabling rules or applying broad suppressions.
- Add development-only PHPUnit 9.6, PHP_CodeSniffer 3.x, and WordPress Coding Standards 3.x, with isolated WordPress stubs for focused tests of existing plugin behavior.
- Add `@playwright/test` 1.65.x and local end-to-end coverage. Base URL and test-account credentials must be provided through environment variables; never commit credentials or browser state.
- Keep PHP quality-tool dependencies under the standard ignored `vendor/` directory.
- Keep each local check independently runnable and provide one aggregate command for non-browser checks. Document local environment prerequisites and commands.
- Preserve PSR-4 class filenames; the PHPCS ruleset excludes only the two WordPress filename sniffs that conflict with this existing autoloading convention. Keep the tests outside the production PHP WPCS ruleset.
- Disable execution of the optional PHPCS Composer installer plugin and configure PHPCS standards paths explicitly instead.
- Resolve local test hostnames and reject any DNS result outside loopback/private IPv4 or IPv6 ranges; restrict browser requests to the configured origin and do not retain Playwright traces that could record the admin password.
- Identify tabs by their stable IDs rather than translated labels so the E2E test works with Persian and other WordPress user locales.
- Do not add CI, change runtime dependencies or product behavior, or call live APIs/SMS.

## Repository Evidence and Baseline Results

- Target environment: WordPress 7.1.5; PHP 8.0.30; Node 26.13.1; npm 11.20.0; Composer 2.11.2.
- Baseline tooling: `@wordpress/scripts` 30.27.0, TypeScript 7.0.2, `@typescript-eslint` parser 6.21.0, Jest, and transitive Playwright 1.65.1. Chromium was already cached locally.
- No PHP_CodeSniffer, WordPress Coding Standards, PHPUnit, or Playwright project configuration was present during inspection.
- Baseline `npm run typecheck` passed; `npm test` passed one suite/six tests.
- Baseline PHP lint and `php tests/php-bootstrap-smoke.php` passed. `composer validate --no-check-publish` passed with a warning that no license is specified; license selection is outside this scope.
- Baseline JavaScript lint failed loading `@typescript-eslint` with TypeScript 7.0.2. After pinning TypeScript to 5.3.3, lint exposed 43 formatting errors in existing frontend files; these were corrected without behavior changes. Baseline CSS lint reported 11 violations in `assets/css/admin.css` and six in `assets/fonts.css`; all were corrected without rule suppression.
- Composer resolved the minimum PHP platform to PHPUnit 9.6.39, PHPCS 3.13.6, and WPCS 3.4.1. The optional Composer installer plugin remains explicitly disabled.
- Browser E2E execution requires local WordPress test-account credentials from the user; no credentials have been requested or captured.

## Traceability Status

| Requirement | Status | Evidence |
|---|---|---|
| AC-01 | Passed | `npm run lint:js` and `npm run lint:css` passed for all configured frontend source, tests, and stylesheets. |
| AC-02 | Passed | `composer phpcs` passed for four production PHP files; only PSR-4-incompatible filename sniffs are excluded. |
| AC-03 | Passed | `composer phpunit` passed 7 tests / 21 assertions. |
| AC-04 | Passed | `npm test` passed 2 suites / 20 tests, including local-target address validation. |
| AC-05 | Partial | Playwright test discovery passed with local-only test configuration; the authenticated E2E run remains for the user because credentials were not supplied. |
| AC-06 | Passed | `npm run check:local` passed all non-browser checks. |
| AC-07 | Passed | README documents install, individual and aggregate commands, local credentials, and browser prerequisites. |
| AC-08 | Passed | Independent review findings were corrected; no CI, live API activity, or runtime behavior changes remain. PHP development tools install to the standard ignored `vendor/` directory. |

## Validation Evidence

- `npm run check:local`: passed; includes JavaScript/CSS lint, typecheck, Jest (2 suites / 20 tests), PHPCS (4 production PHP files), and PHPUnit (7 tests / 21 assertions).
- `npm run test:e2e -- --list`: passed and discovered one Chromium test. The browser test itself was not run without the user's local WordPress test-account environment variables.
- `composer install --no-interaction --prefer-dist`: passed with PHP tools installed under the standard ignored `vendor/` directory.
- `npm run build -- --output-path=<temporary directory>`: passed; the existing `build/` outputs were not overwritten.
- PHP syntax checks passed for the plugin entry, production classes, PHPUnit tests, smoke test, and built asset manifest.
- `php tests/php-bootstrap-smoke.php`: passed.
- `composer validate --no-check-publish`: passed with the existing warning that no license is specified.
- Independent review findings were addressed: DNS results are restricted to loopback/private ranges and browser requests to the configured origin, Playwright traces are disabled, E2E tab checks use stable IDs instead of localized labels, and Composer development dependencies no longer modify the runtime autoloader.
- npm reported 48 dependency advisories (1 low, 23 moderate, 24 high) during installation. They were not audited or remediated because unrelated dependency remediation is out of scope.


## M13.2 Addendum — Isolated wp-env Integration

**Status:** Implemented on `feat/m13-wpenv-integration`; CI validation pending.

This addendum supersedes the earlier local-WordPress-only browser instructions and the original statement that CI was out of scope. The M13.2 issue requires one repeatable runtime for local development and CI.

### Supported test runtime

| Component | Pinned/configured value |
|---|---|
| wp-env | `@wordpress/env@12.2.0` (invoked through the repository npm script) |
| WordPress | `WordPress/WordPress#7.1.5` |
| PHP | 8.3 by default; CI matrix also runs 8.4 |
| Database | MariaDB 11.8 |
| Node.js | 22.13 or later |
| Runtime isolation | Dedicated Docker containers and wp-env database; no host WordPress database is mounted |

The environment is configured in `.wp-env.json`. The plugin is mounted at the stable container path `wp-content/plugins/melipayamak-otp`. A developer-specific `.wp-env.override.json` is ignored by Git.

### PHPUnit bootstrap contract

- `phpunit-unit.xml` remains the fast isolated unit suite. Its dedicated `tests/unit/bootstrap.php` loads test doubles for unit-only tests.
- `phpunit.xml` is the WordPress integration suite. `tests/phpunit/bootstrap.php` requires `WP_TESTS_DIR`, loads Yoast WP Test Utils and the WordPress test library, and loads the plugin through the real WordPress bootstrap.
- The integration bootstrap does not declare or load fake WordPress functions/classes. Integration assertions verify that `add_action()` and `WP_Error` resolve to files inside the actual WordPress core installation.
- Run PHPUnit from the wp-env CLI container so its `WP_TESTS_DIR`, PHP runtime, and WordPress test library are available in the same filesystem namespace.

### Playwright contract

- `playwright.config.ts` runs `tests/e2e` against the wp-env WordPress site.
- The suite covers the real admin shell and a published page rendered by WordPress containing two actual `[melipayamak_otp_auth]` shortcode instances.
- The shortcode fixture verifies renderer output, template overrides, width variables, and the loaded frontend stylesheet. It is created for the run and removed during teardown.
- Browser navigation is restricted to the configured local origin; host resolution must remain loopback/private. Playwright traces remain disabled.
- The separate `tests/browser` suite remains a browser-level stylesheet regression check and is not represented as a WordPress integration test.

### Commands and lifecycle

```sh
npm ci
npm run test:wp-env
```

The lifecycle runner builds assets, starts wp-env, resets its dedicated database, activates the plugin, installs Composer dependencies in the CLI container, runs both PHPUnit suites, PHP syntax checks, PHPCS, prepares the deterministic page fixture, and executes the real-site Playwright suite. It removes the fixture and stops wp-env in a `finally` block.

Manual commands for debugging:

```sh
npm run env:start
npm run wp-env -- run cli wp plugin activate melipayamak-otp/otp-plugin.php
npm run wp-env -- run cli --env-cwd=wp-content/plugins/melipayamak-otp composer install --no-interaction --prefer-dist
npm run wp-env -- run cli --env-cwd=wp-content/plugins/melipayamak-otp composer phpunit
npm run env:stop
```

### CI

The PHP quality job now uses a PHP 8.3/8.4 matrix through `WP_ENV_PHP_VERSION`. Each matrix job starts its own wp-env containers and runs PHPUnit, PHP syntax checks, PHPCS, and real WordPress Playwright E2E. The previous hand-managed MySQL service and wordpress-develop clone are no longer required.

No test sends an SMS or contacts a live OTP provider. The plugin's production delivery adapter remains unavailable.
