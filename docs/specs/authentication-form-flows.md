# Authentication form flows

## Purpose

M11.5 provides a shared frontend authentication form renderer over the M11.4 authentication service. It does not introduce another authentication engine, delivery transport, template system, Gutenberg block, or shortcode.

## Deterministic layout policy

The renderer reads the persisted login/register registration-enabled setting and Advanced custom-field settings:

- Registration disabled: render the login form only.
- Registration enabled and no configured custom fields: render one integrated form without Login/Create-account tabs. In OTP and combined modes, the backend can complete login or registration after phone verification without disclosing account existence. In password-only mode, a small non-tab registration action switches the same form to the OTP-protected registration purpose.
- Registration enabled and one or more configured custom fields: render separate Login and Create-account forms behind accessible tabs. The login form contains only the phone number and the configured verification inputs. Configured fields are rendered only in registration.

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

Phone, password, and text/email/phone registration inputs keep their explicit associated labels and present them as floating labels: the label appears inside an empty field and moves above the field on focus or when a value is present. Phone content is right-aligned while its digit direction remains LTR in RTL layouts. Verification uses a separate accessible group of OTP digit controls and does not use this floating-label treatment.

## OTP password recovery (M25)

- Every shared authentication experience exposes a «گذرواژه را فراموش کرده‌اید؟» entry point, regardless of whether login verification mode is OTP, Password, or Both.
- The recovery panel is rendered once by `AuthenticationFormRenderer` outside the login/registration view container so it can replace the authentication view without being hidden by its parent.
- Recovery asks for the account phone number, requests an OTP with purpose `password_reset`, then collects the code, new password, and password confirmation.
- The request body contains only `phone` and `purpose=password_reset`. It never contains a `channel` value or provider transport configuration. The server selects `delivery.default_channel`.
- The browser displays the same generic accepted message whether or not a verified phone identity exists. The service sends only for a verified identity and creates a silent challenge otherwise. Definitively rejected delivery is normalized to a silent challenge; indeterminate delivery keeps the possibly delivered challenge active while preserving the same accepted response shape.
- Password and confirmation must match in the browser and again at the REST boundary. The service enforces the password length policy and validates the one-time recovery challenge.
- A successful reset returns the visitor to the login form. It does not create an authenticated session or redirect as if login succeeded.
- The recovery request response supplies `expires_in` and `resend_after`; the form displays the expiry countdown and disables resend until the server-provided resend delay elapses. A successful resend clears the previously entered code and refreshes both countdowns from the new response.

## Delivery and rollout boundary

All templates use the same OTP request route for login, registration, and resend. WordPress validates the private delivery-channel configuration and resolves the selected visitor channel to the server-configured transport through the shared delivery gateway. The browser may submit only `sms` or `voice`; it never selects an SMS sender mode or provider operation. Resend remains bound to the challenge's original channel. Invalid or unavailable configuration uses the delivery-unavailable fallback. See [M23 delivery-channel architecture](m23-delivery-channel-architecture.md) for the current channel/transport contract and [M16.6 sender integration](m16-6-unified-sender-auth-integration.md) for the historical schema-v3 implementation.

M11.6 owns the presentation template collection. M11.8 owns the Gutenberg block and shortcode integration. The renderer is exposed from the plugin composition root for those later entry points to reuse.


## MVC and adaptive combined mode

The PHP `AuthenticationFormModel` is the read-only settings/view model, `AuthenticationFormRenderer` is the View, and `AuthenticationController` delegates server requests to `AuthenticationService`. The browser script uses separate `AuthenticationFormModel`, `AuthenticationFormView`, and `AuthenticationFormController` classes. The server remains authoritative for all authentication policy and validation.

When verification mode is `both`, no visible Login method selector is rendered. The password input is progressively revealed after plausible phone input; entering a password selects password login, while leaving it empty continues through OTP. This client-side behavior never checks account existence. See [authentication MVC architecture and UX reference audit](authentication-mvc-and-ux.md).


### Visitor delivery-channel selection (M23.4)

- `AuthenticationFormModel` exposes only the allowlisted enabled visitor channels (`sms`, `voice`) when the configured default is also enabled. An invalid or missing default produces no client-side channel controls; the server remains authoritative and fails closed.
- `AuthenticationFormRenderer` renders the selector once per shared login/registration form, not in individual Basic, DigiKala, Snapp, Tapsi, or Occasion templates. When both channels are enabled it uses a labelled native radio group with the configured default selected. When exactly one channel is enabled it emits only a hidden channel value and no redundant visible selector.
- The selector uses Persian channel-oriented labels and is omitted entirely in password-only verification mode, for both login and registration. No hidden channel input or channel-selection interaction is rendered in that mode. Registration still requires phone-ownership OTP; its request omits the visitor channel so the server resolves the configured default. In OTP and Both modes, the selector is disabled while an OTP challenge is active so the channel cannot change mid-challenge; changing the phone resets the challenge UI and re-enables selection.
- The browser sends only the selected `channel` identifier. A resend includes the current `resend_challenge_id` and the same channel; the server binds delivery to the challenge record. A failed initial request leaves selection available for recovery, including retrying after choosing the other channel.
- The resolved server response channel is retained in the form state. Provider sender modes, credentials, sender lines, and provider operation names are never rendered or submitted.


### Delivery selector UX and accessibility (M23.5)

- Use a native fieldset/legend and native radio inputs for the two-channel choice. Keep the labels visible and channel-oriented in Persian; do not replace native radio semantics with clickable generic elements or custom ARIA roles.
- Each selectable option provides at least a 48px target, a persistent selected treatment, hover feedback, and a clearly visible keyboard focus indicator. Keep the visual order natural in RTL and preserve logical CSS properties.
- At narrow mobile widths, stack the options into one column and prevent horizontal page overflow. Keep the default channel selected and retain the existing disabled state while a challenge is active.
- Consume MeliPayamak UI Kit brand, neutral, spacing, radius, and motion tokens when present, with local form-token fallbacks for contexts where the global UI Kit stylesheet is not loaded.
- Respect prefers-reduced-motion; do not rely on animation to communicate selection, loading, success, or error.
