# M11.8 — Gutenberg block and shortcode integration

## Public embedding interfaces

- Dynamic Gutenberg block: `melipayamak-otp/authentication`, displayed as **MeliPayamak Login/Register**.
- Shortcode: `[melipayamak_otp_auth]`.
- Optional presentation override: `template="basic|digikala|snapp|tapsi"`.

Both entry points delegate to the same `AuthenticationFormRenderer`. They do not duplicate form markup, REST calls, field validation, authentication policy, or message delivery behavior.

## Presentation-only attributes

The only supported block and shortcode attribute is `template`. It is allowlisted to the four registered templates. An empty value uses the saved site-wide template; an invalid value is ignored and falls back to the saved setting.

The embed interfaces cannot override registration enablement, verification mode, default role, custom fields, rate limits, REST endpoints, or credential settings. Server-side settings and authentication services remain authoritative.

## Gutenberg editor behavior

The block is registered from `blocks/authentication/block.json` as a dynamic block. Its editor script exposes a template selector and a server-side rendered preview. If the editor preview dependency is unavailable, the block displays a concise fallback message and remains saveable as a dynamic block.

## Frontend assets and multiple instances

Frontend CSS and JavaScript are enqueued by the shared renderer only when the block or shortcode is rendered. The editor script is loaded only by the block editor through block metadata.

Every render receives a unique root ID, and all labels, headings, method selectors, phone/password/code inputs, and custom-field controls are scoped to that instance. The frontend script marks initialized roots to avoid duplicate event listeners if it is evaluated more than once. Each root maintains independent form state.

## Security and compatibility

- Block and shortcode attributes are presentation-only and server-allowlisted.
- All authentication requests still use the M11.4 REST/service contract.
- Custom fields remain registration-only and server-validated.
- No credentials or OTP values are embedded in block attributes or saved post content.
- No provider API requests or SMS messages are sent by this integration.
- If the block API is unavailable, block registration exits safely; the shortcode remains separately registered when shortcode support is available.
