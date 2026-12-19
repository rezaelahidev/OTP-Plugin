# M18.2 — Basic Authentication Preview in the First-Use Guide

## Status
Implemented and merged in [PR #99](https://github.com/rezaelahidev/OTP-Plugin/pull/99). The implementation and verification work for issue #88 is complete; issue #88 is closed.

## Goal
Extend the first welcome page of the native WordPress usage guide with a concise introduction and a deterministic animated preview of the Basic login/registration template. The preview explains existing frontend behavior; it is not a real authentication form.

## Source of truth
- The Basic template is the default and safe fallback defined in `docs/specs/authentication-templates.md`.
- Shared form behavior is defined in `docs/specs/authentication-form-flows.md`.
- Runtime settings are supplied from the already-normalized admin bootstrap; the preview must not invent a separate authentication policy.
- The demo is always styled as the Basic template even if the administrator has selected another site-wide template, because this page is an introduction to the baseline experience.

## Preview behavior
- Show a compact Basic-style card with the same neutral surface, restrained blue accent, rounded controls, spacing hierarchy, and phone/OTP visual states as the frontend template.
- If registration is enabled and custom registration fields exist, show Login and Create account tabs and a brief illustrative registration-field state. This mirrors the renderer's separate-form rule.
- If registration is enabled and there are no custom fields, show the unified-form explanation; do not invent Login/Create account tabs. In password-only mode, mirror the renderer's Create account action link.
- If registration is disabled, show only the login experience and a short registration-disabled note.
- Respect the active verification mode: `otp` shows phone entry then OTP cells; `password` shows phone/password sign-in only; `both` shows the optional password path and OTP continuation.
- OTP cell count follows the validated current setting (4–8).
- Use synthetic, masked example values only. Never display actual site users, credentials, phone numbers, OTP values, or other stored data.
- The demo may loop through its explanatory visual states using CSS animation; it must not require JavaScript timers or interaction to understand the preview.

## Safety and interaction boundaries
- The preview is decorative and non-interactive: no form element, submit control, live input, event handler, or authentication endpoint.
- No REST calls, OTP challenge creation, provider calls, SMS sending, authentication, cookies, or account-existence checks.
- No settings are saved or changed.
- Screen-reader users receive a concise textual explanation of the illustrated states; decorative animation is hidden from the accessibility tree.
- Honor `prefers-reduced-motion: reduce`: disable animation and leave a stable phone-entry preview.
- Preserve keyboard operation and native WordPress Guide focus/navigation semantics.

## Localization and direction
- All new UI strings use the `melipayamak-otp` text domain.
- Update POT, Persian PO/MO, and the Jed catalog generated for `build/index.js`.
- Apply the current admin user's RTL/LTR direction to the guide preview; keep phone and OTP samples LTR-isolated.

## Verification
- Jest covers unified registration, separate forms with custom fields, registration-disabled behavior, OTP/password modes, configured OTP length, and absence of interactive form controls.
- Playwright verifies the preview appears on the welcome page, has the Basic template identity, does not call authentication routes, and disables animation for reduced-motion users.
- Existing frontend authentication browser tests remain unchanged and continue to validate the real Basic template.
- Automated tests use synthetic values and never send SMS.
- PR #99 CI passed JavaScript quality, localization, and WordPress integration/E2E on PHP 8.3 and PHP 8.4.

## Scope boundary
M18.2 adds only the welcome-page preview. Frontend publishing instructions are covered separately by issue #89 and M18.3. Do not add a configuration step or change authentication settings/runtime behavior.
