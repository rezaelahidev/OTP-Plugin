# Development tooling

This repository uses the same quality tools in GitHub Actions and in every developer environment. VS Code workspace recommendations and settings are provided under `.vscode/`; install the recommended extensions when prompted.

## Runtime versions

- Node.js: 22 (minimum `22.13.0`, see `package.json`).
- PHP: 8.3 or 8.4 for the current CI matrix (see `composer.json` and `.github/workflows/ci.yml`).
- Use the committed `package-lock.json` and `composer.lock`; do not install floating dependency versions.

## Install dependencies

```bash
npm ci
composer install
```

## Quality commands

Run the same focused checks used by CI:

```bash
# Legacy frontend files and Gutenberg block source.
npm run lint:js:legacy

# Admin application JavaScript and TypeScript/TSX.
npm run lint:js

# Project CSS using the WordPress Stylelint configuration.
npm run lint:css

# TypeScript type checking.
npm run typecheck

# All JavaScript/CSS/type checks in one command.
npm run lint:all

# PHP WordPress Coding Standards (production source; tests are excluded by phpcs.xml).
composer run phpcs

# PHP syntax check for an individual file.
php -l path/to/file.php
```

PHPUnit, WordPress integration tests, and Playwright E2E are run through the repository's CI workflow. Follow the project task instructions before running tests locally.

## Editor behavior

- ESLint uses the WordPress ESLint recommended rules and the same installed `@wordpress/scripts` toolchain as CI.
- Stylelint extends `@wordpress/stylelint-config`, matching `wp-scripts lint-style`.
- PHPCS uses the committed `phpcs.xml` ruleset and `vendor/bin/phpcs`.
- EditorConfig defines line endings and indentation: two spaces for JavaScript/TypeScript/JSON/YAML, tabs for PHP/CSS/XML.
- Format-on-save is intentionally disabled. Use the repository lint commands and their configured fixes rather than an IDE formatter that could introduce differences from CI.

If an IDE reports a different result from CI, first run `npm ci` and `composer install` from the repository root, then run the exact quality command above. Do not weaken project rules to silence an editor-only warning.
