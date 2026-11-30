# M11.6 — Authentication Reference Audit

**Audit date:** 2026-11-30  
**Status:** Partial public-web inspection; visual and interactive parity is not verified.  
**Scope:** Public passenger/customer authentication entry points for DigiKala, Snapp, and Tapsi. This document records only evidence observable without submitting personal data, requesting OTPs, or authenticating.

## Executive summary

The available public-web inspection does not provide enough evidence to claim a complete visual or interaction audit of all three references:

- **DigiKala:** The official `/users/login/` route is reachable, but the inspection interface returned no readable page content. Layout, fields, transitions, validation, OTP resend, and error states remain unverified.
- **Snapp:** The official web app route `https://app.snapp.taxi/` is reachable but responds with a JavaScript-app shell ("You need to enable JavaScript to run this app"). The actual form and its interaction states were not exposed to this inspection.
- **Tapsi:** The previously used `https://join.tapsi.ir/login` URL currently redirects to the driver registration page at `/driver`, not a passenger/customer login page. That page visibly contains mobile-number and national-ID inputs for driver onboarding; it must not be treated as evidence for the passenger authentication flow.

Consequently, no unsupported claims about exact visual design, typography, spacing, focus management, OTP timing, resend behavior, or error messaging are made here. The M11.6 reference-driven refinement acceptance criteria remain open until the correct customer-facing routes can be inspected interactively.

## Evidence log

| Reference | URL inspected | Observation | Confidence / limitation |
|---|---|---|---|
| DigiKala | https://www.digikala.com/users/login/ | Official login route resolved to DigiKala, but no readable page lines or interactive controls were exposed. | Route identity is observable; UI behavior is unverified. |
| Snapp | https://app.snapp.taxi/ | Official web app returned a JavaScript-required shell and version marker `v18.50.1`; no login controls were exposed in the text inspection. | App availability is observable; rendered UI and behavior are unverified. |
| Tapsi | https://join.tapsi.ir/login | Redirected to https://join.tapsi.ir/driver. The resulting page is explicitly driver onboarding and shows phone and national-ID inputs. | Redirect and driver-page content are observable; this is not evidence of passenger login. |

## Source links

- DigiKala official login route: https://www.digikala.com/users/login/
- Snapp official web app: https://app.snapp.taxi/
- Tapsi URL currently used for login: https://join.tapsi.ir/login
- Tapsi redirect destination observed: https://join.tapsi.ir/driver

## Required interactive audit before visual-parity claims

Use a clean browser profile and inspect each correct customer-facing flow without entering a real phone number or requesting a live OTP. Capture dated screenshots or screen recordings with personal data redacted. Record:

1. Initial layout, hierarchy, typography, spacing, and responsive behavior at desktop and mobile widths.
2. Input labels, input types, masks, helper text, validation timing, and focus order.
3. Keyboard-only operation, visible focus, accessible names, and screen-reader announcements.
4. Loading, disabled, success, failure, expired challenge, resend, and recovery states.
5. Reduced-motion behavior and whether critical feedback is immediate.
6. Whether account-existence information is disclosed by errors or state transitions.

For each observation, map the pattern to an existing or new Playwright assertion, or document why it is intentionally excluded. Do not copy third-party source, logos, images, or protected visual details; translate useful interaction patterns into original MeliPayamak UI.

## Current implementation alignment checklist

- [ ] Compare each reference's observed initial form structure with Basic, DigiKala-inspired, Snapp-inspired, and Tapsi-inspired templates.
- [ ] Verify all templates share the same backend actions and validation contract.
- [ ] Verify mobile and desktop layouts in both RTL and LTR.
- [ ] Verify keyboard access, focus visibility, accessible announcements, and reduced-motion preferences.
- [ ] Verify loading, error, success, expired-challenge, and resend states in browser tests.
- [ ] Link each accepted reference observation to a browser test or a documented exclusion rationale.

## Decision

This audit is a truthful record of what was and was not observable on 2026-11-30. It does **not** satisfy the full reference-driven UI/UX refinement acceptance criteria. Keep issue #6 open until interactive evidence is collected and the implementation-to-observation mapping and regression coverage are complete.
