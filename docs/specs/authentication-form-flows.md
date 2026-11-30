# Authentication form flows

## Purpose

M11.5 provides a shared frontend authentication form renderer over the M11.4 authentication service. It does not introduce another authentication engine, delivery transport, template system, Gutenberg block, or shortcode.

## Deterministic layout policy

The renderer reads the persisted login/register registration-enabled setting and Advanced custom-field settings:

- Registration disabled: render the login form only.
- Registration enabled and no configured custom fields: render one integrated form with Login and Create an account choices. Both choices share the phone input and form container.
- Registration enabled and one or more configured custom fields: render separate Login and Create an account forms. The login form contains only the phone number and the configured login method. Configured fields are rendered only in registration.

The supported custom field types are text, email, phone, select, and checkbox. Field keys, labels, required flags, choices, and limits come from the validated Advanced settings contract. The renderer escapes all labels, keys, choices, URLs, and attributes.

## Authentication behavior

- OTP login calls the M11.4 OTP request and verification routes with purpose login.
- Password login calls the M11.4 password login route and is offered only for password or both verification modes.
- Registration always verifies phone ownership through the registration OTP purpose. When custom registration fields are configured, an OTP challenge started from the login flow cannot silently create an account; visitors must use the registration flow so the required fields are collected. In password-only mode a registration password is required; in both mode it is optional.
- The browser submits custom registration values only during registration verification. The login form never renders or submits custom fields.
- Server-side validation remains authoritative. The server checks the submitted keys against the current saved schema, rejects unknown keys and invalid choices, normalizes phone values, validates email addresses, sanitizes text, enforces required values, and stores successful values under the melipayamak_otp_field_{key} user metadata key.
- Invalid registration values are rejected before the OTP challenge is consumed, allowing correction without requesting another code.

## Accessibility and direction

The renderer uses explicit labels, semantic sections, keyboard-operable buttons, native form controls, visible focus indicators, live status feedback, and focus movement to the next required step. The root direction follows WordPress RTL state. Styles are scoped to .mp-otp-auth and use logical layout properties for RTL/LTR compatibility.

## Delivery and rollout boundary

The current production composition root still uses UnavailableOtpDeliveryGateway. Rendering a form does not enable message delivery and does not make a provider request. OTP requests will return the backend's delivery-unavailable response until a delivery adapter is separately authorized and configured.

M11.6 owns the presentation template collection. M11.8 owns the Gutenberg block and shortcode integration. The renderer is exposed from the plugin composition root for those later entry points to reuse.
