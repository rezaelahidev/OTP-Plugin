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

## Delivery and rollout boundary

The production composition root reads the private saved settings for each WordPress request and selects the configured MeliPayamak delivery gateway only when the Legacy WebService credential profile and the selected sender mode are valid. Otherwise it uses `UnavailableOtpDeliveryGateway` and fails closed. This selection is server-side and is shared by every rendered template, login/registration purpose, resend request, and the administrator test action.

Basic, DigiKala, Snapp, Tapsi, and Occasion are presentation variants over the same renderer and public authentication routes. The browser never receives provider credentials or chooses the sender mode. It submits only the phone and purpose; the application service creates and manages the challenge, and the provider gateway resolves the configured Direct OTP, Pattern, SmartSMS, or Voice operation. Automated tests use fake transports and never contact MeliPayamak.

M11.6 owns the presentation template collection. M11.8 owns the Gutenberg block and shortcode integration. The renderer is exposed from the plugin composition root for those later entry points to reuse.


## MVC and adaptive combined mode

The PHP `AuthenticationFormModel` is the read-only settings/view model, `AuthenticationFormRenderer` is the View, and `AuthenticationController` delegates server requests to `AuthenticationService`. The browser script uses separate `AuthenticationFormModel`, `AuthenticationFormView`, and `AuthenticationFormController` classes. The server remains authoritative for all authentication policy and validation.

When verification mode is `both`, no visible Login method selector is rendered. The password input is progressively revealed after plausible phone input; entering a password selects password login, while leaving it empty continues through OTP. This client-side behavior never checks account existence. See [authentication MVC architecture and UX reference audit](authentication-mvc-and-ux.md).
