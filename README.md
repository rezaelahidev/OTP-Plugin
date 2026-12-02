# MeliPayamak OTP Plugin

The plugin provides a nine-tab WordPress administration interface for OTP settings, canonical phone identity persistence, legacy phone metadata migration services, and a template-independent authentication backend. The backend supports OTP challenges and password authentication through public WordPress REST routes, but its production delivery adapter is intentionally unavailable until a provider integration is separately authorized. Settings and the two documented MeliPayamak credential profiles can be stored, but credentials are never returned to the browser and are not verified. Login/register forms and four presentation templates (Basic, Digikala-inspired, Snapp-inspired, and Tapsi-inspired) now share one authentication renderer. The administration interface exposes OTP/password mode, registration policy, template selection, WordPress Media Library logo selection, copyright text, and registration-only custom fields. The Gutenberg block and shortcode are available for embedding the shared form. M11.9 documents the security and quality gates; production OTP delivery remains disabled until a provider adapter is separately authorized and tested. WooCommerce behavior is not active.

See the [admin settings specification](docs/specs/admin-settings-panel.md), [credential profiles addendum](docs/specs/provider-credentials-addendum.md), [phone identity contract](docs/specs/phone-identity-contract.md), [legacy migration operations](docs/specs/legacy-phone-migration-operations.md), and [authentication backend contract](docs/specs/authentication-backend.md), [authentication templates](docs/specs/authentication-templates.md), and [Login/Register settings and branding](docs/specs/login-register-settings.md), [security and release gates](docs/specs/security-quality-gates.md) for the approved scope and security contract.

## Embedding the authentication form

- Add the **MeliPayamak Login/Register** block in the WordPress block editor. Its inspector can override the site-wide template without changing authentication policy.
- Or use the shortcode: `[melipayamak_otp_auth]`.
- Optional shortcode presentation override: `[melipayamak_otp_auth template="snapp"]`. Supported values are `basic`, `digikala`, `snapp`, and `tapsi`; invalid values fall back to the saved site default.
- Multiple instances on one page receive unique control IDs and independent JavaScript state.

## Requirements and setup

- PHP 8.3 or later.
- WordPress with the `@wordpress/element` and `@wordpress/i18n` packages available in the admin runtime.
- Node.js LTS and npm to build the admin assets.
- Composer 2 to install the runtime phone-number metadata library and local PHP quality tools. Dependencies are installed under the standard `vendor/` directory.
- PHP CLI for syntax and bootstrap checks.

From the plugin directory, install dependencies and build the admin assets:

```sh
npm install
npm run typecheck
npm run build
php -l otp-plugin.php
```

Activate **MeliPayamak OTP** from the WordPress Plugins screen after building. The page is limited to users with `manage_options`, and the shell assets are enqueued only on its admin screen. The native WordPress admin toolbar remains visible. At narrow viewports, the sidebar becomes a full-screen section list; selecting a section opens its panel with a keyboard-accessible “Back to sections” control.

### Localization and direction

English is the source language. Persian (`fa_IR`) translations are provided through WordPress gettext and script translations. The shell uses the current WordPress user's locale to choose its language and direction.
Tab labels, descriptions, checklist headings, and checklist entries use literal WordPress translation calls with the literal `melipayamak-otp` text domain in the tab definitions so gettext extraction can discover them; components render those translated values directly.

The Persian catalog covers the complete administration interface, Gutenberg block controls, public login and registration forms, all authentication presentation templates, JavaScript form-state messages, and user-visible validation/REST feedback. The admin bundle and Gutenberg block editor script use separate WordPress script-translation JSON catalogs. Machine-readable error codes, option keys, provider identifiers, internal logs, and administrator-entered content are not translated. After changing source strings or translations, follow [the localization pipeline](docs/specs/localization-pipeline.md) and run `npm run i18n:check` before submitting changes. This gate checks source-to-PO coverage, PO/MO consistency, both generated Jed script catalogs, and frontend JavaScript-to-PHP localization-key parity.

### Design assets and font licensing

The app uses selected Melipayamak UI Kit color, spacing, radius, and shadow tokens adapted into styles scoped to `#otp-plugin-admin-app`; it does not import the kit's global `html` or `body` rules. The four IRANSans WOFF2 font files are copied into `assets/fonts/` and loaded only for Persian users. The kit requires license confirmation before public distribution, so these files are for local/internal use only until that license is confirmed. Do not include them in a public release before confirmation.

## Local quality checks

Install the JavaScript and PHP development dependencies before running the checks:

```sh
npm install
composer install
```

GitHub Actions runs the JavaScript and PHP suites, linting, type-checking, and production build for pull requests and pushes to `main`. For local quality checks:

```sh
npm run lint:js
npm run lint:css
npm run typecheck
npm test
composer phpcs
composer phpunit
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

The browser suite checks the admin shell only. It does not send SMS or call external APIs. Do not use real provider credentials in tests or commit them to the repository.

## Scope limitations

Dashboard metrics remain unavailable until a separately approved provider integration exists. The authentication backend currently uses an unavailable delivery adapter and cannot send OTPs; do not enable a user-facing login form until a delivery adapter and the remaining frontend milestones are complete. Credential values are saved in the site's non-autoloaded WordPress option without encryption at rest; credential writes require HTTPS except for the verified local-development allowance. Saved values are never sent back to the browser. Do not treat stored credentials as verified or make a provider request without separate scope and approval.