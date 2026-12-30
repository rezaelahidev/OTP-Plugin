# PHP testing

The PHP test setup separates isolated unit tests from tests that boot the real WordPress core test suite.

## Test suites

- `phpunit-unit.xml` runs the isolated unit tests. Their test doubles are loaded from `tests/unit/bootstrap.php`.
- `phpunit.xml` runs WordPress integration tests. Its bootstrap is `tests/phpunit/bootstrap.php`; it loads the real WordPress core test framework through Yoast WP Test Utils and then loads the plugin.
- `composer phpunit` runs both suites.
- `composer phpunit:unit` and `composer phpunit:integration` run an individual suite.
- The Playwright suite is separate from PHPUnit. `npm run test:wp-env` starts an isolated wp-env site, prepares temporary fixtures, and runs browser-level WordPress E2E tests.

## Requirements

- PHP 8.3 or newer with the `mysqli`, `mbstring`, and `intl` extensions.
- Composer.
- MySQL or MariaDB and a dedicated, disposable test database.
- A checkout of [WordPress/wordpress-develop](https://github.com/WordPress/wordpress-develop), including its `tests/phpunit` directory.
- The plugin Composer dependencies.

The WordPress test suite drops and recreates tables using its configured test table prefix. Never point it at a production or shared database.

## Local setup

Install the plugin dependencies:

```bash
composer install
```

Clone WordPress core and create its test configuration:

```bash
git clone --depth 1 https://github.com/WordPress/wordpress-develop.git /path/to/wordpress-develop
cp /path/to/wordpress-develop/wp-tests-config-sample.php /path/to/wordpress-develop/wp-tests-config.php
```

Edit `wp-tests-config.php` in that checkout and set `DB_NAME`, `DB_USER`, `DB_PASSWORD`, and `DB_HOST` to a dedicated test database. Keep the configuration and credentials outside this plugin repository.

Export the core checkout path and run the suites:

```bash
export WP_DEVELOP_DIR=/path/to/wordpress-develop
composer run phpunit:unit
composer run phpunit:integration
```

The integration bootstrap defines these plugin-test constants:

- `TESTS_PLUGIN_DIR`: absolute plugin root directory.
- `TESTS_PLUGIN_FILE`: plugin entry file.
- `TESTS_PLUGIN_DATA_DIR`: test data directory.
- `WP_CORE_DIR`: WordPress core source directory, derived from `WP_DEVELOP_DIR` when it is not already defined.

`WP_TESTS_DIR` may also be set directly to the WordPress core `tests/phpunit` directory. When both are available, Yoast WP Test Utils follows its documented path-resolution order.

## CI coverage

The GitHub Actions workflow runs the following checks:

- JavaScript legacy and repository-wide linting, CSS linting, TypeScript checking, production asset build, Jest tests, and authentication browser tests.
- On PHP 8.3 and 8.4: PHP syntax checks across source and test files, isolated PHPUnit tests, real WordPress PHPUnit integration tests against a disposable MySQL database, PHPCS, and WordPress Playwright E2E tests.
- Localization extraction and validation of the Persian translation catalog.

The integration suite uses a separately checked-out `WordPress/wordpress-develop` tree and a disposable database service. It must not be pointed at a production or shared database.
