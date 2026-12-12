# MeliPayamak OTP Plugin

The plugin provides a WordPress administration interface, canonical phone identity persistence, legacy phone metadata migration, and a shared authentication backend for OTP and password login/registration. The production delivery boundary integrates with the MeliPayamak Legacy WebService profile through fixed HTTPS REST operations: direct `SendOTP` or approved pattern `BaseServiceNumber`. The authentication service owns OTP generation, challenge lifecycle, expiry, attempt limits, throttling, and failed-delivery cleanup; the provider adapter only transports the generated code. Credentials are stored server-side and are never returned to the browser. The admin test panel can send an explicitly requested test code to a number you control. Automated tests use mocked HTTP and never send SMS. Login/register forms, five presentation templates (including a customizable Occasion-based Yalda theme), Gutenberg block, and shortcode share the same renderer and authentication REST contract. WooCommerce checkout/cart behavior is not active; pattern variables can read the allowlisted billing metadata of an existing WordPress user when WooCommerce data is present.

Approved pattern arguments are configured as ordered groups of composable parts. Parts within each group concatenate with a single space into one provider argument; multiple groups preserve the approved pattern order. The exact variable allowlist is OTP, fixed text, selected WordPress user profile fields, OTP-Plugin registration custom fields, selected WooCommerce billing fields, and site name/description. A fixed-text part can optionally be validated as a root-relative link; absolute URLs and domain paths are rejected only when that toggle is enabled. Repeated OTP parts all use the same generated code. Dynamic values are resolved server-side, and user profile fields are unavailable during new-account registration until a verified WordPress account exists.

See the [admin settings specification](docs/specs/admin-settings-panel.md), [unified sender settings and migration](docs/specs/m16-2-unified-sender-settings.md), [credential profiles addendum](docs/specs/provider-credentials-addendum.md), [MeliPayamak provider runtime specification](docs/specs/melipayamak-provider-runtime.md), [authentication backend contract](docs/specs/authentication-backend.md), [phone identity contract](docs/specs/phone-identity-contract.md), [authentication templates](docs/specs/authentication-templates.md), and [security and release gates](docs/specs/security-quality-gates.md) for the configuration, architecture, and security contracts.

## MeliPayamak OTP delivery

1. Configure the **Legacy WebService** username and password/API credential in the General settings section. The Console REST Auth Token profile is separate and is not used by this adapter.
2. In OTP delivery settings, select **Direct OTP**, **Approved pattern**, or **SmartSMS**.
3. Direct OTP uses the provider's fixed OTP message and requires a configured sender line.
4. Approved pattern requires a provider-approved body ID and ordered argument groups. Each group can contain multiple ordered parts that concatenate into one argument. At least one OTP part is required; all OTP parts use the same generated code. The implementation uses the REST `BaseServiceNumber` operation with semicolon-delimited argument groups; fixed text cannot contain semicolons, and each completed argument is capped at 100 bytes.
5. SmartSMS sends the generated code as the message text. Configure the primary sender line and, when available, two fallback sender lines in their separate fields. SmartSMS uses the provider's form-encoded REST `Smartsms/Send` operation.
6. Save the settings. Use the Test tab to send a generated test code to a mobile number you control. This action sends a real SMS and may incur provider charges; it is protected by administrator capability and a WordPress REST nonce and has a per-administrator cooldown. The test uses the selected sender mode.
7. Once configured, the existing login/register OTP forms use the same provider gateway automatically. A failed provider send invalidates the corresponding challenge.

Direct OTP and approved pattern use fixed HTTPS REST endpoints with JSON request bodies (`Content-Type: application/json; charset=utf-8`). SmartSMS uses the fixed HTTPS REST `Smartsms/Send` endpoint with an `application/x-www-form-urlencoded` request body, matching the official PHP REST SDK. TLS verification is enabled for every operation. A response is accepted only when the JSON object contains `RetStatus: 1` and a valid numeric `Value`; a provider receipt means accepted by the provider, not delivered to the handset. The adapter does not fall back to SOAP or plaintext HTTP. The direct operation accepts an integer OTP, so generated codes do not begin with zero. Provider acceptance (`recId`) is not a handset delivery receipt.

## Provider delivery outcome contract

The provider-independent delivery result distinguishes `accepted`, `rejected`, and `indeterminate`. A timeout, non-success HTTP response, or malformed provider response is treated as indeterminate because the provider may already have accepted the request. The challenge is invalidated and no automatic retry is attempted; public authentication responses remain generic. A provider receipt ID is stored in the existing challenge row as internal metadata; no separate provider table is added.

Official REST contracts: [Direct OTP](https://docs.melipayamak.com/webservice-rest/rest-sending/rest-send-otp?lang=fa) · [Approved pattern](https://docs.melipayamak.com/webservice-rest/rest-shared-number/rest-base-service-number?lang=fa)

## Provider data storage

MeliPayamak delivery settings and Legacy WebService credentials reuse the existing non-autoloaded `melipayamak_otp_settings` WordPress option. OTP challenges and canonical phone identities continue to use their existing dedicated tables. Provider receipt IDs are stored only in the existing challenge row as internal metadata and are never exposed to users.

M14 does not add a database table: synchronous delivery does not require a durable provider queue, send-history store, or receipt ledger. A future requirement for delivery history, asynchronous dispatch, delivery-report polling, or audit retention must be separately specified with privacy, retention, access-control, indexing, multisite, and uninstall behavior before introducing a table.

## Embedding the authentication form

- Add the **MeliPayamak Login/Register** block in the WordPress block editor. Its React-based inspector exposes native **Settings** and **Styles** tabs for per-instance presentation overrides. The plugin admin **Styles** tab configures the shared frontend defaults (template, branding, logo, copyright, colors, radius, width, spacing, font size, and alignment); explicit block/shortcode values override those defaults.
- Or use the advanced shortcode: `[melipayamak_otp_auth]`. Presentation attributes include `template`, `registration_visibility`, `logo_visibility`, `logo_id`, `copyright_visibility`, `copyright_text`, `background_color`, `text_color`, `accent_color`, `border_color`, `border_radius`, `content_width`, `spacing`, `font_size`, and `alignment`.
- Example: `[melipayamak_otp_auth template="snapp" accent_color="#16a34a" border_radius="18" content_width="640" alignment="center"]`.
- Explicit block/shortcode presentation attributes override the corresponding site-wide presentation defaults. Empty/inherited block controls and omitted shortcode attributes use the saved site-wide value, then the documented plugin/template default. The block's spacing and font-size controls can be reset independently to inherit site defaults. A block or shortcode can hide registration for one instance, but cannot re-enable it when disabled globally. Authentication and security policy (verification mode, roles, custom fields, rate limits, OTP configuration, and credentials) remains controlled by the plugin admin settings and backend.
- See the [customizable authentication embed specification](docs/specs/authentication-embeds.md) for all accepted attributes, ranges, and examples.
- Multiple instances on one page receive unique control IDs, isolated CSS variables, and independent JavaScript state.

## Requirements and setup

- Node.js 22.13 or later and npm.
- Docker with Docker Compose v2.
- No host PHP, Composer, MySQL, or WordPress installation is required for the integrated test command. wp-env supplies the PHP runtime, Composer, PHPUnit, WP-CLI, and WordPress test library in its CLI container.

Install JavaScript dependencies and build the admin assets:

```sh
npm ci
npm run typecheck
npm run build
```

The repository pins `@wordpress/env@12.2.0`. The intentionally minimal `.wp-env.json` lets wp-env use its standard defaults: the latest production WordPress release, its default PHP version, MariaDB LTS, and the development site at `http://localhost:8888`. The plugin directory is mounted and activated automatically. CI runs the same environment with PHP 8.3 and 8.4 by setting the supported `WP_ENV_PHP_VERSION` environment variable; no second test-site containers are created.

Activate **MeliPayamak OTP** from the WordPress Plugins screen after building. The page is limited to users with `manage_options`, and the shell assets are enqueued only on its admin screen. The native WordPress admin toolbar remains visible. At narrow viewports, the sidebar becomes a full-screen section list; selecting a section opens its panel with a keyboard-accessible “Back to sections” control.

### Localization and direction

English is the source language. Persian (`fa_IR`) translations are provided through WordPress gettext and script translations. The shell uses the current WordPress user's locale to choose its language and direction.
Tab labels, descriptions, checklist headings, and checklist entries use literal WordPress translation calls with the literal `melipayamak-otp` text domain in the tab definitions so gettext extraction can discover them; components render those translated values directly.

### Design assets and font licensing

The app uses selected Melipayamak UI Kit color, spacing, radius, and shadow tokens adapted into styles scoped to `#otp-plugin-admin-app`; it does not import the kit's global `html` or `body` rules. The four IRANSans WOFF2 font files are copied into `assets/fonts/` and loaded only for Persian users. The kit requires license confirmation before public distribution, so these files are for local/internal use only until that license is confirmed. Do not include them in a public release before confirmation.

## Local quality checks

Install JavaScript dependencies:

```sh
npm ci
```

Run the frontend checks independently:

```sh
npm run lint:js
npm run lint:css
npm run typecheck
npm test
npm run test:auth-browser
```

Run the complete isolated WordPress suite with Docker running:

```sh
npm run test:wp-env
```

This command builds assets, starts and resets the wp-env development site, installs Composer dependencies inside the wp-env CLI container, runs isolated PHPUnit unit tests and genuine WordPress integration tests, checks PHP syntax and PHPCS, creates a temporary page with two shortcode instances, and runs Playwright against the real WordPress frontend and admin. It removes the temporary page and stops wp-env even when a test fails. The integration bootstrap uses the real WordPress test library exposed through `WP_TESTS_DIR`; it does not declare fake WordPress APIs.

The local site defaults to `http://localhost:8888` with the wp-env-only account `admin` / `password`. Never reuse production credentials. Optional overrides:

```sh
WP_ENV_PHP_VERSION=8.4 npm run test:wp-env
WP_ENV_PORT=8890 npm run test:wp-env
```

For manual environment debugging:

```sh
npm run env:start
npm run wp-env -- run cli wp plugin list
npm run wp-env -- run cli sh -lc 'find /var/www/html/wp-content/plugins -type f -name otp-plugin.php -print'
npm run env:stop
```

The separate `npm run test:e2e` command remains available for an explicitly configured local WordPress site. It requires `WP_BASE_URL`, `WP_ADMIN_USERNAME`, and `WP_ADMIN_PASSWORD`; the target is restricted to loopback/private addresses, browser requests are limited to that origin, and Playwright traces are disabled.

The suites never send SMS or call live OTP providers. Provider transport tests intercept the WordPress HTTP API; do not add real provider credentials to test configuration or repository files.

## Scope limitations

Dashboard credit and delivery metrics remain unavailable because this integration does not poll account or delivery-report APIs. Credential values are saved in the site's non-autoloaded WordPress option without encryption at rest; credential writes require HTTPS except for the verified local-development allowance. Saved values are never sent back to the browser. Provider settings are not proof that credentials or a pattern are valid; the administrator-triggered test action is the explicit way to request a test send.
