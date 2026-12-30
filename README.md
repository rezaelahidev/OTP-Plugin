# MeliPayamak OTP Plugin

A WordPress authentication plugin with canonical phone identity persistence, legacy phone metadata migration, shared OTP/password login and registration workflows, five presentation templates, a Gutenberg block, and a shortcode. **Requirements:** WordPress 7.0 or later and PHP 8.3 or later.

OTP delivery is implemented through one provider-independent `OtpDeliveryGateway`. The selected sender mode is validated from private server-side settings and dispatched by the MeliPayamak infrastructure adapter. Authentication policy and challenge lifecycle remain in `AuthenticationService`; provider transports do not create or verify challenges. Credentials are stored in the non-autoloaded `melipayamak_otp_settings` option and are never returned to the browser.

## MeliPayamak OTP delivery

Configure the **Legacy WebService** username and password/API key in General settings. This adapter does not use the separate Console REST/Auth Token profile.

Schema v4 separates the visitor-facing delivery channel from the provider transport. Visitors can choose only between **SMS** and **voice call** when both channels are enabled. Administrators enable each channel and choose the default in the Delivery settings card. Provider operations, sender lines, and credentials remain server-side.

| Visitor channel | Server-side transport |
|---|---|
| **sms** | One of the four SMS sender modes configured by **otp.sender_mode** |
| **voice** | Voice SOAP **SendVoiceOtp**; no sender line |

The **otp.sender_mode** setting is SMS-only and accepts these values:

| SMS sender mode | Provider operation | Required configuration |
|---|---|---|
| **default** | REST **SendOTP** | Sender line; provider's fixed OTP message |
| **specific** | REST **SendSMS** | Sender line and complete custom message containing **{{otp}}** |
| **service** | REST **BaseServiceNumber** | Approved **bodyId** and ordered pattern arguments containing at least one OTP part |
| **smart** | SmartSMS REST | Primary sender line and two ordered fallback sender values |

- **Default:** Uses the provider's fixed OTP message and the configured sender line.
- **Specific:** Sends the administrator-authored full message as text. Every **{{otp}}** occurrence is replaced with the generated code immediately before dispatch. The message is sent through REST **SendSMS**, not **BaseServiceNumber**.
- **Service:** Sends the approved body ID as a separate field and the ordered pattern arguments in the provider's text field. Pattern arguments preserve their configured order; parts within each argument are joined with a single space, and outer arguments are serialized with semicolons. Each completed argument is capped at 100 bytes.
- **Smart:** Sends the generated OTP content through the provider's form-encoded **Smartsms/Send** REST operation. The three configured values map in order to **from**, **fromSupportOne**, and **fromSupportTwo**. The primary value is required; the SDK call includes both fallback fields even when their configured values are blank. Whether the provider accepts blank fallback values remains an external contract limitation.
- **Voice:** Uses the separate HTTPS SOAP **SendVoiceOtp** operation. It passes username, password, recipient, and generated code; it does not use a sender line or an SMS sender mode.

The provider REST operations use fixed HTTPS endpoints, verified TLS, redirects disabled, bounded timeouts, and bounded response sizes. Default and Service use JSON request bodies; Specific and Smart use form-encoded request bodies. A provider receipt means the provider accepted the request, not that the handset received the message. Timeouts, malformed responses, and other ambiguous outcomes are not retried automatically.

The provider runtime uses the following official REST references for the documented operations:

- [REST SendOTP](https://docs.melipayamak.com/webservice-rest/rest-sending/rest-send-otp?lang=fa)
- [REST BaseServiceNumber](https://docs.melipayamak.com/webservice-rest/rest-shared-number/rest-base-service-number?lang=fa)

SmartSMS request fields are grounded in the [official PHP REST SDK](https://github.com/Melipayamak/melipayamak-php/blob/master/src/SmsRest.php). Voice SOAP request fields are grounded in the [official PHP SOAP SDK](https://github.com/Melipayamak/melipayamak-php/blob/master/src/SmsSoap.php). The exact Voice-specific result catalogue and Smart-specific response schema are not independently documented by those sources; the implementation handles unknown outcomes conservatively.

### Approved pattern variables

Pattern arguments support exactly these variable types:

`otp`, `text`, `user_login`, `user_display_name`, `user_first_name`, `user_last_name`, `user_nickname`, `user_role`, `user_custom_field`, `user_billing_first_name`, `user_billing_last_name`, `user_billing_company`, `site_name`, and `site_description`.

Dynamic values are resolved on the server from the verified WordPress user, configured OTP-Plugin registration fields, supported WooCommerce billing metadata, and site context. Arbitrary user-meta keys and browser-supplied profile values are not accepted. During registration, a WordPress user does not yet exist; user-specific values resolve to the documented `-` fallback. Repeated OTP parts all receive the same generated code.

There is no shared sender-line enumeration API or selector. M16.3 / issue #61 remains not planned. The `provider.pattern_variant` setting is retained only for compatibility; runtime always uses REST `BaseServiceNumber` and does not expose a method-variant selector.

### Experimental admin controls

The plugin-root `.env` file supports two independent presentation flags:

- `MELIPAYAMAK_OTP_EXPERIMENTAL_PROVIDER_CARD=1`
- `MELIPAYAMAK_OTP_EXPERIMENTAL_PATTERN_VARIABLES=1`

Both default to disabled. Only the exact value `1` enables the corresponding admin UI. These flags do not select a sender mode, enable provider delivery, or change server-side behavior. The Service-mode `bodyId` field remains available independently of the experimental pattern-variable editor.

The Test tab sends only after an administrator enters a recipient and explicitly clicks the action. It uses the currently selected sender mode and saved configuration, generates the test code server-side, and is capability/nonce protected and rate-limited. It can send a real SMS or Voice call and may incur provider charges. Automated tests never invoke this action or contact live provider endpoints.

## Authentication architecture and security

- `Settings` owns the persisted schema, validation, migration, and credential redaction.
- `MeliPayamakProviderConfiguration` validates private settings and maps the canonical sender mode.
- `Plugin` is the composition root and injects REST and isolated Voice SOAP transports.
- `MeliPayamakOtpDeliveryGateway` dispatches the selected operation and normalizes provider outcomes.
- `AuthenticationService` owns OTP generation, challenge persistence, expiry, attempt limits, throttling, identity policy, verification, resend eligibility, and failed-delivery cleanup.
- `AuthenticationController` is a thin REST adapter. Forms and templates never select the provider.

Login, registration, verification, and resend use the same delivery path. Password recovery is a separate `password_reset` challenge purpose available in OTP, Password, and Both modes; it always uses the configured default delivery channel and never signs the visitor in. The recovery form displays the server-provided OTP expiry and resend-delay countdowns. Public authentication payloads do not contain sender mode, sender lines, body IDs, credentials, or raw provider responses. Public errors remain generic. Credentials, OTPs, full recipient numbers, and raw provider response bodies are not logged. For login and registration, definitive rejection and indeterminate delivery invalidate the new challenge and return a generic delivery error. Recovery normalizes definitive rejection to a silent challenge and preserves a possibly delivered challenge for indeterminate outcomes, returning the same accepted response shape as unknown or unverified identities. No automatic provider retry is attempted.

Settings schema version 3 migrates recognized older installations in place. Version-1 `provider.delivery_method=direct_otp` becomes `default`; `pattern` becomes `service`. The old Login/Register sender line is used only when the canonical sender line is empty. Version-2 `otp.sender_mode=specific` (which meant Direct OTP before custom SMS was introduced) becomes `default`. The migration initializes the custom message field when absent and does not activate Specific mode. Unknown/newer schema versions are left untouched.

## Embedding the authentication form

- Add the **MeliPayamak Login/Register** block in the WordPress block editor. Its inspector exposes native **Settings** and **Styles** tabs for per-instance presentation overrides. The plugin admin **Styles** tab configures shared frontend defaults (template, logo visibility/image/alignment, site name/position, terms page, copyright, colors, radius, width, spacing, font size, and form alignment); explicit block/shortcode/Elementor values override those defaults.
- Or use the shortcode: `[melipayamak_otp_auth]`.
- In Elementor, add the **MeliPayamak Login/Register** widget from the **General** category. Elementor is optional; the widget appears only when Elementor is active.
- Elementor exposes the complete existing embed customization surface: template, registration visibility, logo visibility/image/alignment, site name/position, terms page, copyright visibility/text, background/text/accent/border colors, border radius, form width, field spacing, font size, and form alignment. Width, spacing, and font size support responsive overrides.
- Elementor uses the same server-side renderer as Gutenberg and shortcode. Authentication/security policy remains controlled by plugin settings; editor preview is inert and does not send OTPs or invoke provider actions.
- Presentation attributes include `template`, `registration_visibility`, `logo_visibility`, `logo_id`, `logo_alignment`, `site_name`, `site_name_position`, `terms_page_id`, `copyright_visibility`, `copyright_text`, `background_color`, `text_color`, `accent_color`, `border_color`, `border_radius`, `content_width`, `spacing`, `font_size`, and `alignment`.
- Example: `[melipayamak_otp_auth template="snapp" accent_color="#16a34a" border_radius="18" content_width="640" alignment="center"]`.
- Explicit block/shortcode presentation attributes override the corresponding site-wide presentation defaults. Empty/inherited block controls and omitted shortcode attributes use the saved site-wide value, then the documented plugin/template default.
- A block or shortcode can hide registration for one instance, but cannot re-enable it when disabled globally. Authentication and security policy remains controlled by plugin admin settings and the backend.
- Multiple instances on one page receive unique control IDs, isolated CSS variables, and independent JavaScript state.

See the [M16.8 final sender review](docs/audits/m16-8-final-sender-review.md), [M16.8 implementation lessons](docs/lessons/m16-8-final-sender-review.md), [authentication embeds](docs/specs/authentication-embeds.md), [admin settings](docs/specs/admin-settings-panel.md), [provider runtime](docs/specs/melipayamak-provider-runtime.md), [authentication backend](docs/specs/authentication-backend.md), and [phone identity](docs/specs/phone-identity-contract.md) for detailed contracts.

### Authentication Landing Page

The optional [Authentication Landing Page guide](docs/guides/authentication-landing-page.md) explains how to assign the plugin-owned page template, embed the existing authentication form, and configure the optional canonical WordPress login path. The template works with classic and block themes without editing theme files. Existing authentication policy and Styles settings remain authoritative.

## WooCommerce integration

WooCommerce is an optional dependency. The core authentication plugin continues to work when WooCommerce is not installed or active. The integration currently provides separate checkout authentication and billing-phone compatibility features; all three options are disabled by default.

| Setting | Default | Behavior |
|---|---:|---|
| `woocommerce.checkout_enabled` | `false` | Enables the checkout integration adapters. When disabled, OTP-Plugin does not change checkout access or submission behavior. |
| `woocommerce.force_login_before_checkout` | `false` | Requires a signed-in WordPress customer before placing an order. This option is effective only when `checkout_enabled` is also enabled. |
| `woocommerce.billing_phone_compatibility` | `false` | On supported checkout reads, fills an empty WooCommerce billing phone from the current customer's already verified OTP phone identity. This option is independent of checkout enforcement. |

### Checkout behavior

- **Classic shortcode checkout:** When both checkout options are enabled, guests are directed to the WooCommerce My Account page and can authenticate through the existing OTP form or WooCommerce's native login/registration flow. A server-side validation guard also rejects guest checkout submissions. Order-payment and order-received endpoints are excluded from the page redirect.
- **Checkout Block / Store API:** The block displays a My Account sign-in notice. A guest's Store API `POST /wc/store/v1/checkout` order submission is rejected with a structured unauthorized response. Checkout preparation reads/updates and existing-order payment routes are not blocked by this guard.
- These are separate WooCommerce execution paths. The classic checkout redirect does not secure Store API requests by itself.

### Billing phone safety

The billing-phone option only prefills an empty field for the currently authenticated WordPress customer when that same user owns a verified canonical OTP phone identity. Existing billing values are preserved exactly. Explicit classic checkout submissions and Store API update/order-submission requests are not overwritten. A billing phone is contact data, not proof of phone ownership: it never creates, verifies, claims, transfers, or links an OTP identity.

### Compatibility status and testing limits

The plugin declares WordPress 7.1.5 or later and PHP 8.3 or later. CI's PHP matrix covers PHP 8.3 and 8.4. This does **not** establish a WooCommerce support range: the repository does not yet install real WooCommerce releases in CI, and the M21 WooCommerce adapter tests use controlled WordPress/WooCommerce test doubles. No minimum or maximum WooCommerce version is currently certified. Real WooCommerce checkout, cart/session, Store API, and payment lifecycle testing is required before publishing a WooCommerce version-support claim.

WooCommerce-specific adapters register only when the WooCommerce runtime is detected and their corresponding feature is enabled. No WooCommerce-specific admin redesign or dedicated frontend JavaScript/CSS bundle is introduced by this integration. The Checkout Block notice uses WooCommerce's existing notice class; the classic path reuses the plugin's existing authentication renderer.

See [M21.1 architecture](docs/specs/m21-1-woocommerce-integration-architecture.md), [M21.4 Checkout Block / Store API behavior](docs/specs/m21-4-woocommerce-checkout-block-store-api.md), [M21.5 billing-phone compatibility](docs/specs/m21-5-woocommerce-billing-phone-compatibility.md), [M21.6 regression matrix](docs/specs/m21-6-woocommerce-regression-test-matrix.md), and the [M21.7 final review](docs/audits/m21-7-woocommerce-final-review.md) for implementation contracts and test boundaries.

## Requirements and setup

- Node.js 22.13 or later and npm.
- Docker with Docker Compose v2.
- No host PHP, Composer, MySQL, or WordPress installation is required for the integrated test command. wp-env supplies the PHP runtime, Composer, PHPUnit, WP-CLI, and WordPress test library in its CLI container.

Create a production-ready WordPress plugin ZIP:

```sh
npm run build:zip
```

The command builds the admin assets, stages only runtime files, installs Composer production dependencies (without development packages), and writes `dist/melipayamak-otp.zip`. It requires PHP 8.3+, Composer, and the system `zip` utility. Development files such as tests, docs, Node dependencies, Git metadata, and local configuration are not included. The ZIP contains a `melipayamak-otp/` root directory suitable for WordPress plugin installation.

Install dependencies and build the admin assets:

```sh
npm ci
npm run typecheck
npm run build
```

The repository pins `@wordpress/env@12.2.0`. The minimal `.wp-env.json` lets wp-env use its standard defaults and mounts/activates the plugin automatically. CI runs the same environment with PHP 8.3 and 8.4.

## Localization and direction

English is the source language. Persian (`fa_IR`) translations are provided through WordPress gettext and script translations. The shell uses the current WordPress user's locale to choose its language and direction. Keep the POT, Persian PO/MO, and generated Jed JSON catalogs synchronized; run the repository's localization commands rather than hand-editing binary MO files.

## Design system and assets

The WordPress admin app and plugin-owned Gutenberg/Elementor inspector labels follow the [Melipayamak UI Kit](https://github.com/rezaelahidev/melipayamak-ui-kit), which is the single source of truth for shared tokens and visual patterns. OTP-Plugin uses a pinned, generated token-only distribution at `assets/css/ui-kit-tokens.css`; `tools/ui-kit-source.json` records the upstream revision and SHA-256, and `tools/generate-ui-kit-tokens.mjs` generates/checks the artifact. Never edit the generated CSS manually or load the UI Kit's global `styles/components.css` into WordPress.

Admin tokens are scoped to `#otp-plugin-admin-app` and plugin-owned modal/log-filter portals. Editor-only tokens and component rules use `.otp-auth-block__inspector` and `.otp-elementor-editor-control`; Gutenberg and Elementor retain ownership of their native controls. The frontend authentication form and its templates remain a separate styling surface and were not redesigned by PR #141. See the [UI Kit implementation guide](docs/design-system/ui-kit-implementation-guide.md), [design-system verification record](docs/design-system/verification.md), and [UI Kit integration lessons](docs/lessons/ui-kit-design-system.md) before making visual changes.

The four IRANSans WOFF2 font files are separate from token generation and are loaded only for Persian users. Their public redistribution license must be confirmed before including them in a public release. Do not duplicate UI Kit font-face declarations or copy additional fonts without confirming licensing.

## Local quality checks

Install JavaScript dependencies:

```sh
npm ci
```

Run frontend checks:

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

This command builds assets, starts/resets wp-env, installs Composer dependencies inside the wp-env CLI container, runs isolated PHPUnit unit and WordPress integration tests, checks PHP syntax and PHPCS, creates a temporary page with two shortcode instances, and runs Playwright against the real WordPress frontend and admin. It removes the temporary page and stops wp-env even when a test fails.

The local site defaults to `http://localhost:8888` with the wp-env-only account `admin` / `password`. Never reuse production credentials. Optional overrides:

```sh
WP_ENV_PHP_VERSION=8.4 npm run test:wp-env
WP_ENV_PORT=8890 npm run test:wp-env
```

The separate `npm run test:e2e` command requires `WP_BASE_URL`, `WP_ADMIN_USERNAME`, and `WP_ADMIN_PASSWORD`; the target is restricted to loopback/private addresses and browser requests are limited to that origin.

Automated tests use fake provider transports and intercepted WordPress HTTP requests. Never add real provider credentials, real phone numbers, OTP values, or live API calls to test configuration or fixtures.

## Operational limitations

- The Dashboard verifies the Legacy WebService connection and reads the remaining account balance through the read-only REST `GetCredit2` operation. The balance is displayed in Iranian rials, as defined by the provider. The result is cached for five minutes and administrators can request a rate-limited manual refresh.
- The Dashboard displays dedicated lines returned by the read-only REST `GetUserNumbers` operation and today's sent count from the `GetTodaySentResult` integer returned by the HTTPS Actions SOAP operation. Dedicated lines are display-only; the UI does not infer active/inactive status. The daily counter is displayed directly without a local timezone calculation. Purchased credentials/entitlements are not part of Dashboard scope.
- Credential values are stored in the site's non-autoloaded WordPress option without encryption at rest. Credential writes require HTTPS except for the verified local-development allowance. Saved values are never sent back to the browser.
- A configured sender mode and saved credentials do not prove that the provider account, sender line, approved pattern, or message is valid. The explicit administrator test action is the live verification step.
- Provider acceptance is not handset delivery confirmation. SmartSMS response decoding reuses the established REST `RetStatus`/`Value` envelope because a Smart-specific response schema is not documented in the reviewed SDK. Blank Smart fallback acceptance remains to be confirmed with the provider.
- The provider SDK confirms the Voice SOAP method and request fields, but a full Voice-specific response/error catalogue has not been independently verified. Unknown results remain indeterminate.


## Dashboard account overview verification

The Dashboard's read-only account check uses the saved Legacy WebService credentials on the server and calls MeliPayamak's HTTPS REST GetCredit2 operation with a JSON request body. A valid provider success response establishes the connected state and supplies the account balance in Iranian rials; no credentials or raw provider response are sent to the browser. The five-minute snapshot cache can be bypassed with the administrator-only **Update account information** action, which is rate-limited.

To verify the integration against a real account, configure the Legacy WebService profile in WordPress → OTP-Plugin → General, then open the Dashboard and use **Update account information**. Do not share credentials or raw provider responses in issues, logs, screenshots, or support requests. The site-side account and browser acceptance checklist is maintained in [the M22 account-data specification](docs/specs/m22-dashboard-account-data.md#19-site-side-provider-verification-runbook).

Verify the dedicated-line list and daily sent counter against the provider account using the M22 site-side verification runbook. Do not infer active/inactive status or calculate a timezone boundary for the daily counter. No production credentials or raw provider responses should be shared in support requests.
