# M21.1 — WooCommerce Integration Architecture

## Status and scope

This document defines the architecture and implementation contract for the existing WooCommerce settings in OTP-Plugin. The initial architecture research was completed in [issue #125](https://github.com/rezaelahidev/OTP-Plugin/issues/125); runtime implementation and regression coverage were delivered by M21.2–M21.6.

The architecture keeps WooCommerce-specific behavior in optional adapters and preserves the existing settings keys, defaults, core authentication boundaries, and admin layout. This document records both the original design constraints and the implementation/compatibility status after M21.

## Repository findings

### Existing settings

The settings contract exists in both `src/admin/settings.ts` and `includes/Admin/Settings.php`. All three values default to `false` and are validated/persisted as booleans:

| Setting | Current behavior | M21 runtime contract |
|---|---|---|
| `woocommerce.checkout_enabled` | Stored only; no WooCommerce hooks are registered. | Master switch for checkout integration. When false, OTP-Plugin must not change checkout access, validation, redirects, cart state, or customer data. When true, only the explicitly enabled checkout features below may run. |
| `woocommerce.billing_phone_compatibility` | Stored only; no WooCommerce billing-phone synchronization is active. | Enables the narrowly scoped billing-phone compatibility behavior defined below. It does not verify a phone, claim an identity, or link accounts. It may operate independently of the checkout master switch for customer/account billing metadata compatibility. |
| `woocommerce.force_login_before_checkout` | Stored only; no checkout login enforcement is active. | Requires an authenticated WordPress customer before checkout only when `checkout_enabled` is also true. If the master switch is false, this option is inert. |

No new setting is required by M21. Existing option names, types, defaults, and persisted values are backward-compatible and must remain unchanged.

### Existing architecture and boundaries

- `includes/Plugin.php` is the composition root. It constructs the phone identity service and authentication service and registers their hooks.
- `AuthenticationService` owns OTP challenge lifecycle, identity policy, verification, registration, and WordPress session creation. It is not a WooCommerce service.
- `PhoneIdentityService` centralizes phone normalization and identity operations. `PhoneIdentityRepository` persists the authoritative identity.
- A phone identity is canonical E.164 and has an explicit verification state. The repository enforces unique ownership. Legacy metadata is not proof of phone ownership.
- WooCommerce-specific behavior is implemented in optional adapters under `includes/WooCommerce/`. The core authentication and identity services remain usable when WooCommerce is not installed or active. Runtime bootstrap and feature registration are covered by M21.2/M21.6 tests.
- Existing dynamic pattern variables can read supported WooCommerce billing profile fields, but that does not make `billing_phone` an authenticated identity source.

### Declared platform support

The plugin header declares WordPress 7.1.5+ and PHP 8.3+. Composer also requires PHP 8.3. Existing CI covers PHP 8.3 and 8.4 with the current production WordPress release.

The repository does **not** currently declare a supported WooCommerce version range and does not run a real WooCommerce integration matrix. M21 adds adapter-level unit coverage using test doubles, but that is not a real WooCommerce compatibility matrix. The project must not claim general WooCommerce compatibility until real WooCommerce releases are installed and the relevant checkout, Store API, cart/session, and payment lifecycle paths pass integration tests.

The Checkout Block Additional Checkout Fields API documented by WooCommerce requires WooCommerce 8.9.0+. If a future implementation uses that API, 8.9.0 is its minimum API version; this is not, by itself, proof that every M21 feature supports all WooCommerce 8.9+ releases. The implementation issues must record the exact tested minimum and current stable version in CI and documentation.

## Settings behavior and precedence

1. `checkout_enabled = false`: no checkout integration is active. `force_login_before_checkout` is ignored. The billing-phone compatibility option remains independently applicable only to its own narrowly scoped customer metadata behavior.
2. `checkout_enabled = true` and `force_login_before_checkout = false`: checkout remains available according to the store's existing guest/customer settings. OTP-Plugin must not impose a new login requirement.
3. `checkout_enabled = true` and `force_login_before_checkout = true`: a guest cannot submit checkout. The restriction must be enforced server-side for both classic checkout and Checkout Block / Store API requests; hiding or disabling a browser button is not sufficient.
4. `billing_phone_compatibility = false`: OTP-Plugin does not read or write WooCommerce `billing_phone` for compatibility synchronization.
5. `billing_phone_compatibility = true`: enable only the compatibility behavior described below. It must not implicitly enable checkout integration or force login.

A malformed or missing settings group must fail closed: all WooCommerce integration features are inactive.

## Billing phone compatibility contract

WooCommerce's `billing_phone` is a billing/contact field, not evidence that the customer controls that number.

- Use the existing centralized `PhoneNumberNormalizer` / `PhoneIdentityService` for any comparison or normalization. Do not introduce a WooCommerce-specific phone parser or accept arbitrary user-meta keys.
- Never create, claim, verify, replace, or transfer an OTP phone identity solely because a billing phone was entered, imported, or changed in checkout.
- Never link a WordPress account to another account based on a matching billing phone.
- A billing phone that differs from the user's verified OTP identity remains a separate WooCommerce billing value. Do not overwrite the verified identity or silently replace the billing value.
- Any future one-way prefill from an already verified OTP identity must be non-destructive (fill only an empty billing field), use the canonical identity service, and be covered by tests. It must not overwrite a shopper's explicit billing choice.
- Let WooCommerce own persistence of its billing address data. Do not write directly to WooCommerce internal tables.
- Do not expose billing phone values in logs, notices, URLs, analytics, or public Store API extension data.

If the implementation cannot determine that a phone value is safe to use, it must preserve the existing value and leave the identity unchanged.

## Checkout integration architecture

### Optional dependency and lifecycle

- Add a dedicated WooCommerce integration component under the existing `includes/` PSR-4 structure. Keep WooCommerce-specific hooks and APIs out of `AuthenticationService`, `PhoneIdentityService`, and the core identity repository.
- Detect WooCommerce using documented runtime functions/classes (for example, `class_exists( 'WooCommerce' )` and `function_exists( 'WC' )`) before constructing or registering WooCommerce-dependent behavior.
- Register integration hooks only after WooCommerce has initialized sufficiently for the relevant APIs to exist. Do not reference WooCommerce classes in files that are loaded unconditionally by the core plugin.
- If WooCommerce is missing, inactive, or too old for a specific integration path, the plugin must continue loading normally; the WooCommerce feature must remain inactive and must not produce PHP fatals.
- Feature-detect version-specific APIs. Do not rely solely on a version string when a callable/class check is available.

### Classic shortcode checkout

Classic checkout is rendered through WooCommerce's shortcode/template lifecycle. It can use the classic checkout validation and page lifecycle hooks, but all enforcement must happen on the server.

- When login-before-checkout is enabled, preserve the cart and redirect guests to the store's My Account/login destination with a validated local return to checkout. Exclude order-received, order-pay, and other post-checkout/payment endpoints from blanket redirects.
- Add a server-side checkout validation guard as a second line of defense. A guest must not be able to bypass the restriction by submitting a crafted checkout request.
- Do not replace WooCommerce's checkout form or payment processing. Do not interfere with existing checkout fields, gateways, shipping, taxes, coupons, or third-party validation.
- Do not clear, recreate, or mutate the cart to enforce authentication.

### Checkout Block and Store API

The Checkout Block is not a rendering of the classic shortcode template. Classic-only display hooks and JavaScript changes are not a compatibility strategy for it.

- Treat `/wc/store/v1/checkout` as a server-side checkout surface. It uses the current customer/session context and can be called without visiting the checkout page.
- Implement guest restriction using a Store API-compatible server-side validation/lifecycle extension point that runs before order/payment completion. Do not assume `woocommerce_before_checkout_form` or `woocommerce_checkout_process` alone protects block checkout.
- Return a structured Store API error for an unauthenticated checkout attempt; do not return HTML redirects from a JSON API request.
- Do not introduce a custom Checkout Block field or JavaScript-only gate unless a field is genuinely required. If a custom field becomes necessary, use the official Additional Checkout Fields API and its documented validation/persistence lifecycle rather than manipulating block markup.
- Keep the existing WooCommerce customer session, cart, draft order, and checkout state intact when rejecting a guest attempt.

The exact Store API hook/API chosen for the guest guard must be verified against each WooCommerce version in the implementation test matrix. The Store API is versioned and render-target agnostic; extension code must follow its documented schema and validation contracts.

## Identity, account, session, and redirect rules

- An existing logged-in WordPress user remains the account authority. Never infer a different user from the checkout billing phone or email.
- A guest who is blocked by force-login must authenticate through an ordinary supported login path. M21 does not silently create an account or treat checkout billing data as registration proof.
- OTP registration continues to require a successfully verified phone before account creation. WooCommerce checkout must not bypass that flow.
- Do not reveal whether a phone number or account exists in a guest-facing checkout error. Use generic, non-enumerating messaging.
- Return URLs must be local, validated, and constrained to the intended checkout destination. Reject external schemes/hosts and avoid open redirects.
- Preserve WooCommerce's existing customer session and cart across the login round trip. Do not store OTPs, credentials, or raw personal data in session values beyond what is strictly required by the existing authentication lifecycle.
- Do not automatically create a WooCommerce customer or change customer roles. WooCommerce remains responsible for its normal customer/order lifecycle.

## Security and privacy requirements

- No account linking, ownership transfer, or verified-phone update from untrusted checkout fields.
- No account enumeration through different errors or response timing for unknown phone identities.
- Server-side enforcement for both classic checkout and Store API; frontend-only restrictions are insufficient.
- Escape output and sanitize/validate all return URLs and incoming metadata.
- Never log phone numbers, OTP values, credentials, session tokens, billing addresses, or raw Store API request bodies.
- Keep WooCommerce customer/order access within the current authenticated customer context. Do not use privileged WooCommerce REST APIs for storefront checkout.
- Fail closed for the requested restriction if the integration cannot safely determine authentication state; fail open only for optional compatibility/prefill behavior, without modifying identity data.

## Compatibility and test matrix

The implementation must establish an explicit WooCommerce support range before claiming compatibility. The current M21.6 CI adds PHPUnit and PHPCS to PHP 8.3/8.4 jobs, but does not install WooCommerce; the adapter tests use controlled test doubles. At minimum, a future real-runtime matrix must cover:

| Dimension | Required coverage |
|---|---|
| WordPress / PHP | Existing supported baseline: WordPress 7.1.5+ and PHP 8.3/8.4. |
| WooCommerce | Oldest version explicitly selected by M21 and current stable WooCommerce. If the Additional Checkout Fields API is used, the oldest version must be at least 8.9.0. |
| Checkout rendering | Classic shortcode checkout and Checkout Block tested separately. |
| Account state | Guest, existing logged-in customer, and newly OTP-registered customer. |
| Settings | All three options disabled; each enabled independently; all relevant combinations. |
| Cart/session | Cart preserved before and after login redirect; no cart loss on Store API validation failure; order/payment endpoints not redirected. |
| Phone values | Empty billing phone, valid matching phone, valid different phone, invalid phone, legacy metadata, and phone owned by another user. |
| Dependency | WooCommerce absent, inactive, supported version, and below the selected minimum. |
| Security | Crafted classic form submission, direct Store API checkout request, external return URL, duplicate phone ownership, and account-enumeration checks. |

Automated tests must use local WooCommerce fixtures/test environments and fake OTP delivery. They must never send live SMS/voice messages or access production/customer data.

## Issue sequencing recommendation

The proposed issue order is valid with the following gates:

1. **M21.1 / #125** — establish this architecture and explicit compatibility contract.
2. **M21.2 / #126** — add optional integration bootstrap and absence/version feature detection; no checkout behavior yet.
3. **M21.3 / #127** — implement classic checkout using server-side enforcement and cart-preserving login flow.
4. **M21.4 / #128** — implement and test the independent Checkout Block / Store API path.
5. **M21.5 / #129** — implement billing-phone compatibility without changing verified identity semantics.
6. **M21.6 / #130** — complete the integration/regression matrix, including absent WooCommerce and both checkout surfaces.
7. **M21.7 / #131** — document the exact tested support range and perform final review.

M21.3 and M21.4 depend on the optional bootstrap from M21.2. M21.5 can be implemented after the bootstrap and must not be coupled to checkout enforcement. M21.6 validates the complete behavior; M21.7 records only compatibility that CI has actually demonstrated.

## References

Repository sources:
- `otp-plugin.php` — declared WordPress and PHP requirements.
- `composer.json` — PHP 8.3 runtime requirement.
- `docs/specs/security-quality-gates.md` — current CI/runtime support policy and the absence of a WooCommerce test matrix.
- `docs/specs/phone-identity-contract.md` — canonical phone and verified-ownership rules.
- `includes/Plugin.php`, `includes/Authentication/AuthenticationService.php`, `includes/Phone/PhoneIdentityService.php`, and `includes/Phone/PhoneIdentityRepository.php` — current composition and identity boundaries.
- `src/admin/settings.ts` and `includes/Admin/Settings.php` — existing WooCommerce settings schema and defaults.

Official WooCommerce developer documentation:
- [Additional Checkout Fields API](https://developer.woocommerce.com/docs/block-development/extensible-blocks/cart-and-checkout-blocks/additional-checkout-fields/) — registration lifecycle, validation, and persistence for Checkout Block fields.
- [Additional Checkout Fields tutorial](https://developer.woocommerce.com/docs/block-development/tutorials/how-to-additional-checkout-fields-guide/) — documents the WooCommerce 8.9.0 minimum for that API.
- [Store API overview](https://developer.woocommerce.com/docs/apis/store-api/) — Store API endpoints, customer/session model, and API boundaries.
- [Checkout API](https://developer.woocommerce.com/docs/apis/store-api/resources-endpoints/checkout/) — Store API checkout endpoint and request requirements.
- [Checkout hook alternatives](https://developer.woocommerce.com/docs/block-development/reference/hooks/hook-alternatives/) — classic hook compatibility limitations and block-specific alternatives.
