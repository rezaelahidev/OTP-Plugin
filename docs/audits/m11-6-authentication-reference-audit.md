# M11.6 — Authentication Reference Audit and Implementation Mapping

> **Historical snapshot:** This audit predates the M15.5 Occasion/Yalda template. The plugin now has five presentation templates: Basic, Digikala, Snapp, Tapsi, and Occasion. The shared renderer/authentication contract remains the same; use [authentication templates](../specs/authentication-templates.md) for the current inventory.

**Audit date:** 2026-12-01  
**Status:** Public-route audit updated; rendered customer login interfaces remain partially inaccessible. This document does not claim pixel-perfect parity.  
**Safety boundary:** No personal data was submitted, no OTP was requested, and no account was accessed.

## 1. Reference observations

| Reference | Official entry point inspected | Confirmed observation | What remains unverified |
|---|---|---|---|
| DigiKala | https://www.digikala.com/users/login/ | The official login route resolves to DigiKala. The inspection browser exposes no readable page content or controls. | Form hierarchy, typography, spacing, responsive layout, transitions, focus, validation, OTP countdown/resend, and error/recovery states. |
| Snapp | https://app.snapp.taxi/login/?redirect_to=%2F | The login route is not accessible to the inspection browser. Snapp's official public channel documents signing into its web app with a phone number or email. | Rendered form, captcha placement, validation, OTP timing/resend, focus, loading, and error/recovery states. The public channel is evidence of supported identity choices, not a visual reference. |
| Tapsi | https://app.tapsi.cab/ | Tapsi's official passenger web-app link is reachable but exposes a JavaScript-required shell only. The older https://join.tapsi.ir/login route redirects to driver onboarding and is not a passenger login reference. | Passenger form layout, typography, validation, OTP countdown/resend, focus, loading, and error/recovery states. |

### Evidence links

- DigiKala official login: https://www.digikala.com/users/login/
- Snapp official web-app login: https://app.snapp.taxi/login/?redirect_to=%2F
- Snapp official public channel (web-app sign-in instructions): https://t.me/s/SnappOfficial?before=851
- Tapsi official passenger web app: https://app.tapsi.cab/
- Tapsi's former join/login route currently redirects to driver onboarding: https://join.tapsi.ir/login

The browser-visible Tapsi driver-registration page must not be used to infer passenger authentication behavior. Likewise, the Snapp phone/email statement is not evidence for the visual layout or the exact OTP interaction.

## 2. Implementation-to-evidence and regression mapping

The available public evidence is insufficient to attribute detailed visual or interaction patterns to the three products. The following are therefore implemented as original MeliPayamak UX and accessibility decisions, not as claims about unseen reference behavior.

| Pattern | Reference evidence | MeliPayamak implementation | Regression evidence / exclusion |
|---|---|---|---|
| Shared authentication contract | Snapp's public instructions confirm phone/email as sign-in identifiers; no reference exposes a complete flow. | Keep all template variants on the existing shared authentication renderer, controller, REST actions, and server validation. | PHP renderer tests assert the same form/action markup across all four templates. No template-specific authentication logic is allowed. |
| Initial layout and visual identity | DigiKala and Tapsi rendered forms are inaccessible; Snapp exposes no form. | Keep four original, presentation-only variations and MeliPayamak branding. Do not copy logos, assets, source, or protected layout details. | Template rendering and responsive CSS checks; exact visual parity intentionally excluded pending interactive reference access. |
| Keyboard navigation | No reference keyboard behavior could be observed. | Implement horizontal tab navigation with ArrowLeft/ArrowRight, Home, and End; reverse horizontal arrow behavior for RTL. | Playwright tests cover LTR and RTL keyboard navigation, focus, selected tab, and panel visibility. |
| Loading feedback | Not observable on the reference pages. | Expose `aria-busy` and disable the submit control while a request is pending. | Playwright test holds the mocked request open and asserts busy/disabled state before releasing it. |
| Error and expired challenge | No reliable reference error message or expiry behavior was observable. | Keep server-provided errors inline; expose errors as an assertive alert while success/status messages remain polite. Never reveal account existence. | Playwright test simulates HTTP 410 expiry and asserts inline message, alert role, and assertive announcement. |
| OTP resend | No reference countdown or resend timing was observable. | Continue using the server-provided `resend_after` value; request a fresh challenge only after the control becomes available. | Playwright test verifies the resend control and second challenge request with mocked REST responses. |
| Reduced motion | No reference motion preference behavior was observable. | Preserve the existing `prefers-reduced-motion: reduce` rule so decorative transitions do not delay feedback. | CSS includes a reduced-motion override; a live visual comparison is excluded until interactive reference pages can be inspected. |
| Responsive RTL/LTR | No rendered reference layout was available for comparison. | Use scoped template styles and CSS logical properties; render direction from WordPress locale. | PHP direction assertions and responsive CSS checks remain in the renderer suite. Full viewport screenshot comparison remains outstanding. |

## 3. Interactive audit still required

A complete visual reference audit cannot be honestly completed from the available public browser evidence. Before claiming visual parity, use a clean interactive browser profile and inspect the actual customer-facing flows for all three products. Do not enter real phone numbers, request live OTPs, or authenticate. Capture dated screenshots with personal data redacted and record:

1. Desktop and mobile initial layout, hierarchy, typography, spacing, and responsive transitions.
2. Labels, input types, masks, helper text, validation timing, and focus order.
3. Keyboard-only operation, visible focus, accessible names, and screen-reader announcements.
4. Loading, disabled, success, failure, expired challenge, resend, and recovery states.
5. Reduced-motion behavior and whether critical feedback is immediate.
6. Whether any response or transition discloses account existence.

For every new observation, add a Playwright assertion or record an explicit exclusion rationale. Keep issue #6 open until this interactive evidence is available and reviewed.

## 4. Security and design boundaries

- Templates are presentation-only. Authentication policy, phone identity, challenge lifecycle, expiry, attempt/rate limits, registration policy, and password checks remain server-authoritative.
- Do not probe whether an account exists.
- Do not persist passwords or OTP values in browser storage.
- Do not request real OTPs or send provider messages during browser tests.
- Do not copy third-party source code, logos, images, fonts, or protected visual details.
- Keep all selectors scoped under `.mp-otp-auth`; do not style generic host-theme elements globally.
