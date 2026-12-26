# Authentication MVC architecture and UX reference audit

## Scope and evidence boundary

This document records the authentication architecture and the public reference material that could be verified during the M11 follow-up. It is not a claim of pixel-perfect replication. Third-party source code, proprietary assets, logos, exact CSS, and private application behavior must not be copied.

The audit date is 2026-11-30.

| Reference | Verifiable evidence | Design implication | Confidence |
| --- | --- | --- | --- |
| DigiKala | Its public login route is \`https://www.digikala.com/users/login/\`. The page did not expose readable content to the research browser. A public DigiKala help page describes phone registration using a password followed by SMS phone verification. | Keep phone-first entry, make password and phone verification steps understandable, and avoid asking for unrelated details before the user needs them. | Partial; help article is secondary evidence and not a live UI audit. |
| Snapp | The likely account entry point \`https://accounts.snapp.ir/\` was not accessible to the research browser. Snapp's official public channel reinforces that verification codes are sensitive and must not be shared. | Treat OTPs as secrets, never echo them, and keep code entry and verification feedback explicit. | Partial; live login UI and animations could not be verified. |
| Tapsi | The supplied \`https://join.tapsi.ir/login\` redirected to the official driver onboarding page, not a consumer login page. That page visibly requests a mobile number and national ID for driver registration. | Use a clear phone-first entry and request additional identity fields only in the relevant registration workflow. Do not treat the driver onboarding page as evidence of Tapsi passenger login. | Verified for driver onboarding only; not comparable to passenger authentication. |

Sources:
- DigiKala login: https://www.digikala.com/users/login/
- DigiKala phone registration help: https://digikala.vatantech.com/پرسش-های-متداول/
- Snapp account entry: https://accounts.snapp.ir/
- Snapp official channel: https://t.me/Snappofficial
- Tapsi registration entry: https://join.tapsi.ir/login

A future manual visual audit using a normal browser is still required to claim exact current parity for Snapp and consumer Tapsi. The inaccessible pages must not be reverse-engineered from guesses or third-party clones.

## Architecture contract (MVC)

The authentication experience uses explicit boundaries:

| Layer | Responsibility | Must not do |
| --- | --- | --- |
| Model | \`AuthenticationFormModel\` derives a read-only, allowlisted view state from saved settings: verification mode, registration availability, custom fields, template, and layout selection. The authentication service owns identity, OTP, password, and registration rules. | Render markup, access the DOM, or trust client-supplied policy. |
| View | \`AuthenticationFormRenderer\` renders escaped HTML and semantic form structure from the model. CSS owns presentation and responsive states. | Perform authentication, choose users, issue OTP challenges, or implement validation policy. |
| Controller | \`AuthenticationController\` coordinates REST requests and delegates to \`AuthenticationService\`. The frontend \`AuthenticationFormController\` coordinates form events and calls REST endpoints. | Become the source of truth for authorization, account existence, password validity, or OTP lifecycle. |

The browser-side model exposes form state and builds request payloads. The browser-side view owns DOM updates, focus, accessible messages, loading, OTP step, and resend countdown. The browser-side controller coordinates those objects. WordPress REST validation and \`AuthenticationService\` remain authoritative.

Templates, Gutenberg blocks, and shortcodes must reuse the same renderer and service contract. They may not implement their own authentication policy.

## Form selection contract

- Registration disabled: render the login form only.
- Registration enabled, no custom registration fields: render one integrated form with no Login/Create-account tabs. In OTP or combined mode, a successful phone verification can sign in an existing user or complete registration for a new phone using the backend's generic flow. In password-only mode, a small non-tab registration action switches the same form to the OTP-protected registration purpose.
- Registration enabled, one or more custom fields: render two separate forms behind accessible Login and Create-account tabs. The registration form alone contains the configured custom fields.
- Registration-only values must never be accepted from the login form.
- Tab navigation changes visible panels, not the underlying authentication policy.

## Combined OTP/password interaction

When verification mode is \`both\`:

1. Initially show the phone input and primary Continue action. Do not render a visible Login method selector.
2. Once the visitor has entered a plausible phone value (client-side length heuristic only), reveal the password input progressively. This heuristic does not query the server and does not indicate whether an account exists.
3. If the visitor supplies a password, submit to the password-login endpoint.
4. If the password is left empty, continue through the OTP challenge flow.
5. The server independently checks the configured mode, verified phone identity, rate limits, password, OTP challenge, expiry, attempt count, and replay state.

The client must not probe whether a phone number exists. Passwords and OTPs must never enter local/session storage, URLs, analytics, or logs. Changing the phone value clears an outstanding challenge and any password typed for the previous value.

## UX and accessibility rules

- Phone-first entry, clear labels, predictable primary action, and minimal initial cognitive load.
- Progressive disclosure for password and OTP steps; no abrupt layout shifts that hide focus.
- Inline, actionable errors with \`aria-invalid\`, \`aria-describedby\`, and an announced status region.
- Disable the submit action while a request is pending and expose the busy state with \`aria-busy\`.
- Focus the next required input after a successful step; return focus to the phone field after changing account purpose.
- Show a resend countdown and disable resend until the server-provided cooldown expires.
- Respect \`prefers-reduced-motion\`; motion must be short, non-blocking, and decorative only.
- Use logical CSS properties and preserve RTL/LTR behavior, including mixed-direction phone numbers, passwords, and email addresses.
- Never reveal whether an account exists in user-facing messages.

## Remaining verification

- Capture current desktop and mobile screenshots of the consumer login flows for DigiKala, Snapp, and Tapsi through an ordinary authenticated browser session where permitted.
- Compare spacing, typography, transition timing, focus order, inline error placement, loading states, OTP expiry, and resend behavior.
- Record each observation and map it to an implementation decision and automated regression test.
- Do not claim exact visual parity until the live consumer login pages are actually accessible and reviewed.


## Delivery-channel selector accessibility (M23.5)

The visitor channel control is a native fieldset/legend containing labelled radio inputs. This keeps the browser's built-in keyboard interaction and screen-reader group announcement intact. The visual option label is the complete touch target; each target is at least 48px high. Focus remains visible, the selected option is distinguishable without motion, and the two options stack on narrow mobile screens. UI Kit design tokens are used when globally available, with the authentication form's own scoped tokens as fallbacks. Reduced-motion preferences disable selector transitions. The selector is disabled while an OTP challenge is active, and the existing polite live-status region continues to announce delivery outcomes.
