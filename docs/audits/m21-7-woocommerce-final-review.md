# M21.7 — WooCommerce Integration Final Review

## Review result

The M21 WooCommerce implementation is complete at the adapter and unit-regression level. It is **not yet certified against any WooCommerce release**. This distinction is intentional: the repository's WordPress test environment does not install WooCommerce, and M21.6's WooCommerce tests use controlled test doubles.

No WooCommerce minimum/maximum version is published by this review. A real WooCommerce runtime matrix remains a release gate before the project advertises a supported WooCommerce version range.

## Implemented behavior reviewed

| Area | Result | Evidence / boundary |
|---|---|---|
| Optional dependency | Pass | WooCommerce adapters are composed only after the runtime is detected and initialized. The core plugin does not require WooCommerce classes to load. |
| Settings and precedence | Pass | All three existing boolean settings default to false. force_login_before_checkout is effective only when checkout_enabled is true. Billing compatibility is independent. |
| Classic checkout | Pass at adapter level | Guest redirect to My Account, shared OTP form, native login/registration return path, server-side guest validation, and payment/received endpoint exclusions are covered by PHPUnit test doubles. |
| Checkout Block / Store API | Pass at adapter level | Guest checkout POST is rejected with a structured 401 response; checkout preparation requests and existing-order payment routes are not intercepted. The block notice reuses My Account authentication. |
| Billing phone | Pass at adapter level | Only the current customer's verified canonical OTP identity can prefill an empty billing field. Existing values and explicit checkout submissions are preserved. No identity mutation or account linking occurs. |
| Localization | Updated | Added Persian translations and POT entries for the three checkout notice/error strings. Generated catalog consistency must be confirmed by the localization CI job. |
| Admin UI | No redesign | M21 does not replace the settings page layout or add a WooCommerce-specific admin design system. The existing settings schema/defaults remain unchanged. |
| Frontend assets | No new bundle | WooCommerce adapters introduce no dedicated frontend JavaScript or stylesheet. The Checkout Block notice uses WooCommerce's existing woocommerce-info class; classic checkout reuses the existing authentication renderer. |
| Security / privacy | No release-blocking issue found in the reviewed adapter code | Generic sign-in messaging; server-side enforcement; current-user/customer ID match; verified identity read-only; no billing phone identity claim; no raw phone/OTP/session data added to logs or public Store API fields. |

## Settings contract

All settings are under the existing woocommerce settings group and default to false.

- checkout_enabled: enables the checkout integration feature set. When false, the checkout adapters do not impose guest restrictions.
- force_login_before_checkout: requires authentication for checkout only when checkout_enabled is also true. It does not independently enable checkout hooks.
- billing_phone_compatibility: enables non-destructive prefill from the current user's verified OTP phone identity. It can operate while checkout enforcement is disabled.

No new setting or persisted schema migration was introduced by M21.

## Checkout path distinctions

### Classic shortcode checkout

The classic adapter handles the classic [woocommerce_checkout] page. Guests are sent to the My Account page with a local checkout return destination. The existing OTP form and WooCommerce native login/registration forms can return the customer to checkout. A separate server-side checkout validation check rejects direct guest submissions. Order payment and order-received endpoints are excluded from the page redirect.

### Checkout Block and Store API

The Checkout Block is handled separately. The block receives a sign-in notice linking to My Account. The Store API guard rejects guest POST /wc/store/v1/checkout requests with a structured unauthorized error. GET/PUT checkout preparation and /checkout/{order_id} existing-order payment requests are deliberately not blocked.

These behaviors have unit coverage against request and WordPress test doubles. They have not yet been exercised against WooCommerce's real route registration, Store API controller, checkout block rendering, cart/session implementation, or payment gateway lifecycle.

## Billing-phone safety

The billing adapter reads the verified canonical identity for the currently logged-in WordPress user only when the WooCommerce customer ID matches that user. It fills an empty billing phone and preserves any populated value exactly. Classic form submissions and Store API update/order-submission requests are excluded from prefill.

Billing phone remains WooCommerce contact data. It is never treated as proof of ownership and cannot create, verify, claim, replace, transfer, or link a phone identity.

## Platform compatibility statements

- Plugin header requirement: WordPress 7.1.5 or later.
- Composer requirement: PHP 8.3 or later.
- PHP CI matrix: PHP 8.3 and 8.4.
- WordPress CI: the configured wp-env environment; it does not install WooCommerce.
- WooCommerce: no certified version range.

The plugin's declared WordPress minimum is a package requirement, not evidence that every WooCommerce adapter path has been tested on every WordPress/WooCommerce combination. Likewise, the PHP matrix does not imply a WooCommerce version range.

## Remaining release gate

Before publishing a WooCommerce compatibility claim, add a real-runtime CI matrix that installs at least the oldest proposed supported WooCommerce release and a current stable release. It must exercise:

1. WooCommerce activation/bootstrap and missing/inactive dependency behavior.
2. Classic checkout redirect, login return, guest direct POST rejection, cart/session preservation, and payment endpoint exclusions.
3. Checkout Block rendering and Store API guest rejection using the real controller and session.
4. Billing phone prefill for empty and populated values, including classic and block checkout request lifecycles.
5. Existing authentication and payment gateway regression coverage with fake OTP delivery and no production customer data.

Until that gate passes, documentation must continue to say that the adapters are implemented and unit-tested, but WooCommerce release compatibility is unverified.

## Files reviewed

- includes/Plugin.php
- includes/WooCommerce/WooCommerceIntegration.php
- includes/WooCommerce/WooCommerceClassicCheckout.php
- includes/WooCommerce/WooCommerceCheckoutBlock.php
- includes/WooCommerce/WooCommerceBillingPhoneCompatibility.php
- includes/Admin/Settings.php
- src/admin/settings.ts
- tests/phpunit/WooCommerceIntegrationTest.php
- tests/phpunit/PluginWooCommerceBootstrapTest.php
- tests/phpunit/WooCommerceClassicCheckoutTest.php
- tests/phpunit/WooCommerceCheckoutBlockTest.php
- tests/phpunit/WooCommerceBillingPhoneCompatibilityTest.php
- .github/workflows/ci.yml
