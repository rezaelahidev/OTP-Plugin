# M21.5 — WooCommerce Billing Phone Compatibility

## Contract

This implementation follows the approved M21.1 architecture and the canonical phone-identity contract. WooCommerce billing_phone remains editable contact data; the verified OTP identity remains the sole authoritative phone-ownership record.

The existing woocommerce.billing_phone_compatibility setting remains unchanged and is independent of checkout_enabled and force_login_before_checkout.

## One-way, non-destructive prefill

When the setting is enabled, OTP-Plugin filters WooCommerce's customer billing-phone getter:

1. The current request must belong to a logged-in WordPress user.
2. The WooCommerce customer object's ID must match the current WordPress user ID.
3. The customer's existing billing phone must be empty (null, empty string, or whitespace).
4. The phone identity service must return a canonical phone associated with that user whose identity is verified.

Only then is the verified E.164 number returned as the billing-field value. This is a read-time prefill; OTP-Plugin does not write WooCommerce metadata or order data itself.

The getter is used only while rendering classic checkout and while the Checkout Block reads initial checkout data through GET /wc/store/v1/checkout. Classic form submissions and Store API update/order-submission requests are excluded, so an explicitly submitted empty value is not replaced. Each surface continues to use its native WooCommerce persistence lifecycle.

## Existing, new, and conflicting customer data

- Existing customer with verified identity and empty billing phone: the verified number is offered as a non-destructive default.
- Existing customer with a populated billing phone: the value is preserved exactly, even if it differs from the verified identity or is formatted differently.
- New customer created through OTP registration: no billing prefill is available before verification/account creation. Once the new account has a verified identity, an empty billing field can be prefilled on subsequent WooCommerce customer reads.
- Guest checkout: no identity lookup or prefill occurs.
- Customer ID mismatch: no identity lookup or prefill occurs.
- Unverified, missing, malformed, or unavailable identity: the original billing value is returned unchanged.
- Checkout billing phone updates: WooCommerce continues to accept and persist the shopper's submitted billing contact value. OTP-Plugin does not normalize, validate, reject, or copy it into the identity record.

No submitted billing phone can create, claim, verify, replace, or transfer an OTP identity. No billing-phone match is used for account linking. Conflicts never produce public phone-specific errors or logs.

## Disabled behavior

When woocommerce.billing_phone_compatibility is false, the adapter registers no WooCommerce filter and does not read or write billing phone values.

## WooCommerce extension points

- WooCommerce's WC_Data getter applies the object-specific getter filter in view context: [WC_Data code reference](https://woocommerce.github.io/code-reference/files/woocommerce-includes-abstracts-abstract-wc-data.html).
- Checkout Block initial data is returned by [GET /wc/store/v1/checkout](https://developer.woocommerce.com/docs/apis/store-api/resources-endpoints/checkout/).

## Automated coverage

Unit coverage verifies feature gating, current-user/customer ownership checks, verified-only lookup, non-destructive behavior for populated billing fields, guest behavior, and post-registration verified prefill. M21.6 must exercise these paths against real supported WooCommerce versions for classic checkout, customer account forms, and Checkout Block / Store API.

## Implementation boundary

The integration is implemented in a dedicated WooCommerce adapter. The shared identity service exposes a read-only verified-phone lookup by user ID; no identity mutation method is called by the WooCommerce adapter.
