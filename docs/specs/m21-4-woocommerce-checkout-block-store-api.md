# M21.4 — WooCommerce Checkout Block and Store API

## Status

Implementation notes for [M21.4 / issue #128](https://github.com/rezaelahidev/OTP-Plugin/issues/128). This document records the extension boundary used by the Checkout Block adapter. It does not declare a general WooCommerce support range; that range must be established by the M21.6 integration matrix.

## Login enforcement

The adapter is active only when both existing settings are enabled:

- \`woocommerce.checkout_enabled\`
- \`woocommerce.force_login_before_checkout\`

It does not add a setting, create an authentication flow, or change the classic checkout adapter.

## Store API enforcement boundary

WooCommerce documents the order-submission route as:

\`\`\`http
POST /wc/store/v1/checkout
\`\`\`

The implementation uses WordPress's \`rest_request_before_callbacks\` filter to reject unauthenticated requests before WooCommerce's route callback can create/process the checkout order. The response is a standard structured \`WP_Error\` with HTTP status 401 and a generic message.

The filter is intentionally narrow:

| Request | Guest behavior |
|---|---|
| \`GET /wc/store/v1/checkout\` | Allowed; WooCommerce can load checkout state. |
| \`PUT /wc/store/v1/checkout\` | Allowed; WooCommerce can update draft checkout state. |
| \`POST /wc/store/v1/checkout\` | Rejected with 401 when login enforcement is enabled. |
| \`POST /wc/store/v1/checkout/{order_id}\` | Not intercepted; this endpoint processes payment for an existing order. |
| Other Store API routes | Unchanged. |

The filter also leaves authenticated requests and any earlier REST short-circuit response unchanged. It does not redirect an API request to an HTML page.

## Checkout Block login entry point

For guests viewing the \`woocommerce/checkout\` block, the adapter prepends a WooCommerce-styled informational notice with a link to the configured My Account page. The link carries the existing \`mp_otp_checkout_login=1\` marker.

The classic checkout adapter already handles this marker on My Account: it renders the shared OTP form and supplies the canonical WooCommerce checkout URL as the post-authentication destination. The existing authentication service therefore remains the only owner of OTP challenges, verification, registration policy, and WordPress session creation.

The integration does not clear or recreate the WooCommerce cart/session. After authentication, the browser returns to the checkout page and the Checkout Block rehydrates from the existing WooCommerce session.

No block-specific JavaScript, custom checkout field, Store API extension schema, or duplicate authentication implementation is introduced.

## Compatibility boundaries

- This implementation targets the documented Store API v1 checkout route.
- The separate existing-order payment endpoint is not blocked to avoid breaking guest payment for previously created orders.
- Checkout Block rendering is detected by the \`woocommerce/checkout\` block name and WooCommerce's checkout conditional.
- No WooCommerce minimum or maximum version is declared here. The exact tested range must be recorded only after M21.6 CI coverage exists.
- Stores that replace the standard My Account page or remove WooCommerce's \`woocommerce_before_customer_login_form\` hook may need a custom login entry point; this scenario must be included in final compatibility review.

## Automated coverage

The unit tests cover:

- Feature switches and hook registration.
- Guest POST rejection with a structured 401 response.
- Authenticated POST pass-through.
- Guest GET/PUT/PATCH pass-through.
- Existing-order payment endpoint pass-through.
- Unrelated Store API route pass-through.
- Checkout Block notice rendering and authenticated/non-checkout behavior.

The M21.6 integration matrix must additionally verify the real WooCommerce REST lifecycle, cart/session continuity across OTP login, Checkout Block rendering, and supported WooCommerce versions with fake OTP delivery.

## Official references

- [Store API overview](https://developer.woocommerce.com/docs/apis/store-api/)
- [Checkout API](https://developer.woocommerce.com/docs/apis/store-api/resources-endpoints/checkout/)
- [Checkout order API](https://developer.woocommerce.com/docs/apis/store-api/resources-endpoints/checkout-order/)
- [WooCommerce hook alternatives for Cart and Checkout blocks](https://developer.woocommerce.com/docs/block-development/reference/hooks/hook-alternatives/)
