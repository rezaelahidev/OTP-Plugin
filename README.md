# MeliPayamak OTP Plugin

The current first-stage implementation is a WordPress administration shell with nine static checklist panels. It does not generate or verify OTPs, send SMS, call an API, persist settings, modify login behavior, or implement WooCommerce behavior.

## Requirements and setup

- WordPress with the `@wordpress/element` and `@wordpress/i18n` packages available in the admin runtime.
- Node.js LTS and npm to build the admin assets.
- Composer 2 for local PHP quality tools. Development dependencies are installed under `vendor-dev/`; the checked-in `vendor/autoload.php` remains the site-runtime autoloader.
- PHP CLI for syntax and bootstrap checks.

From the plugin directory:

```sh
npm install
npm run typecheck
npm run build
npm test
php -l otp-plugin.php
php tests/php-bootstrap-smoke.php
```

Activate **MeliPayamak OTP** from the WordPress Plugins screen after building. The page is limited to users with `manage_options`, and the shell assets are enqueued only on its admin screen. The native WordPress admin toolbar remains visible. At narrow viewports, the sidebar becomes a full-screen section list; selecting a section opens its panel with a keyboard-accessible “Back to sections” control.

### Localization and direction

English is the source language. Persian (`fa_IR`) translations are provided through WordPress gettext and script translations. The shell uses the current WordPress user's locale to choose its language and direction.
Tab labels, descriptions, checklist headings, and checklist entries use literal WordPress translation calls with the literal `melipayamak-otp` text domain in the tab definitions so gettext extraction can discover them; components render those translated values directly.

### Design assets and font licensing

The app uses selected Melipayamak UI Kit color, spacing, radius, and shadow tokens adapted into styles scoped to `#otp-plugin-admin-app`; it does not import the kit's global `html` or `body` rules. The four IRANSans WOFF2 font files are copied into `assets/fonts/` and loaded only for Persian users. The kit requires license confirmation before public distribution, so these files are for local/internal use only until that license is confirmed. Do not include them in a public release before confirmation.

## Local quality checks

Install the JavaScript and PHP development dependencies before running the checks. Composer keeps these tools under the ignored `vendor-dev/` directory so they do not rewrite or enter the plugin's site-runtime autoloader:

```sh
npm install
composer install
```

Run individual suites or the aggregate non-browser check:

```sh
npm run lint:js
npm run lint:css
npm run typecheck
npm test
composer phpcs
composer phpunit
npm run check:local
```

The Playwright end-to-end suite targets the existing local WordPress installation. Activate the plugin, build its assets, and provide a local administrator test account through environment variables; do not put credentials in the repository. The test runner accepts only local hostnames resolving to loopback/private addresses, blocks requests outside the configured origin, and disables trace capture so authentication values are not retained:

```powershell
$env:WP_BASE_URL = 'http://otpplugins.local'
$env:WP_ADMIN_USERNAME = '<local test user>'
$env:WP_ADMIN_PASSWORD = '<local test password>'
npm run test:e2e
```

Install the Playwright Chromium browser once if it is not already available:

```sh
npx playwright install chromium
```

The browser suite checks the static admin shell only. It does not send SMS, call external APIs, or change plugin settings. These quality checks are local-only; this setup does not add a CI workflow.

## Scope limitations

Dashboard values and all checklist entries are informational placeholders. There are no save/reset controls, test-SMS form, REST/AJAX write endpoints, login/front-end forms, or WooCommerce integration. Browser, locale, and viewport smoke testing must be performed separately in the target WordPress site.