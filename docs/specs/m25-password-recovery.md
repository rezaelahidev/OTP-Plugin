# M25 — OTP Password Recovery

## Status
M25.1 service policy, M25.2 password-only channel presentation, and M25.3 REST/shared frontend implementation are merged. M25.4 security, regression, localization, and documentation verification remains in progress.

## Objective
Add password recovery as a separate OTP challenge purpose. Password recovery must remain available when `login_register.verification_mode` is `password`, without enabling OTP login in that mode.

## Policy decisions
- Authentication mode controls only the login method. It does not disable password recovery.
- Recovery requests use only `delivery.default_channel`; a visitor-supplied channel is rejected.
- Resends remain bound to the channel stored on the original challenge.
- Only a verified phone identity may receive a deliverable recovery code.
- Unknown or unverified identities receive a non-deliverable challenge. If delivery for a verified identity is definitively rejected, the service substitutes the same silent challenge; if delivery is indeterminate, it keeps the possibly delivered challenge active. Both recovery outcomes return the same accepted response shape, preserving account-enumeration resistance.
- A recovery challenge can authorize only a password reset. It cannot authenticate a user or register an account.
- A login or registration challenge cannot authorize a password reset.
- A successful reset uses WordPress password/session APIs, consumes the challenge once, and does not sign the visitor in.

## Acceptance criteria
- [ ] Password-only mode continues to reject OTP login requests and login verification.
- [ ] Password-only mode accepts a recovery OTP request and uses the configured default channel.
- [ ] Recovery requests reject explicit visitor channel selection.
- [ ] Unknown/unverified identities do not receive a deliverable code and receive a generic accepted response.
- [ ] Challenge purpose is enforced in both ordinary OTP verification and password-reset verification.
- [ ] A valid recovery challenge resets only the password of the matching verified phone identity.
- [ ] Wrong, expired, exhausted, consumed, mismatched, or wrong-purpose challenges cannot change a password.
- [ ] Password reset does not create an authentication cookie or log the user in.
- [ ] Tests use fake delivery only.
- [ ] REST password reset rejects missing or mismatched confirmation without consuming a challenge.
- [ ] The shared forgot-password entry point and flow are available in OTP, Password, and Both modes.
- [ ] Recovery request and reset payloads contain no visitor-selected channel.
- [ ] A successful reset can be followed by password login using the new password.

## M25.1 — Service policy

The service accepts a dedicated `password_reset` challenge purpose independent of the configured login verification mode. Requests use only `delivery.default_channel`; an explicit visitor channel is rejected. Unknown or unverified identities receive a silent, non-deliverable challenge with the accepted response shape. Recovery challenges cannot authenticate or register users, and ordinary login/registration challenges cannot authorize password reset.

A successful reset consumes the challenge, updates the password through `wp_set_password()`, invalidates existing WordPress sessions, clears the phone password-login lockout, and fires the standard `password_reset` action. It never authenticates the visitor.

## M25.2 — Password-only presentation

When verification mode is `password`, login and registration forms omit every visitor delivery-channel control, including a one-channel hidden input. Registration ownership OTP remains enabled and omits the visitor channel so the service selects the configured default.

## M25.3 — Public API and visitor flow

- `POST /auth/otp/request` accepts `purpose=password_reset` with `phone`; the browser does not submit `channel`.
- `POST /auth/password/reset` accepts `phone`, `challenge_id`, `code`, `password`, and `password_confirmation`.
- The REST controller requires an exact password/confirmation match before calling the service. The service independently validates password length and the active recovery challenge.
- The shared authentication renderer exposes a forgot-password entry point in OTP, Password, and Both modes, and renders one recovery panel for all templates and embed surfaces.
- The visitor flow requests a code, then submits the code, new password, and confirmation. It returns to the login form after success; it does not automatically sign the visitor in.
- Recovery feedback is generic for existing and unknown phone identities. The request payload never includes a visitor-selected delivery channel.

## Recovery timing feedback

The accepted OTP request response includes `expires_in` and `resend_after`. The shared recovery panel displays the expiry countdown and disables its resend action for the configured resend delay, then enables it when the countdown reaches zero. These values are server-provided durations; the browser does not infer or hardcode the OTP policy. Browser regression coverage asserts both displayed values.

## Implementation boundaries

M25.1 owns service policy and challenge security. M25.2 owns password-only channel presentation. M25.3 owns the public REST boundary and shared visitor recovery flow. M25.4 owns the final regression/security review and remaining documentation reconciliation.

## M25.4 — Verification traceability

| Requirement area | Evidence in repository | Current evidence status |
|---|---|---|
| Recovery in OTP, Password, and Both modes | `AuthenticationServiceTest::test_password_recovery_is_independent_of_every_login_verification_mode`; browser test `completes OTP password recovery without a visitor-selected delivery channel in every verification mode` | Tests authored; not executed |
| Default channel and no visitor override | `test_password_recovery_is_available_in_password_mode_and_uses_the_configured_default_channel`; `test_password_recovery_rejects_a_visitor_selected_channel`; browser request-payload assertions | Tests authored; not executed |
| Account-enumeration resistance | Known/unknown response-shape test plus rejected and indeterminate delivery regression tests | Tests authored; not executed |
| Challenge purpose, expiry, attempts, and replay | Wrong-purpose, invalid-code, expired-challenge, replay, and failed-attempt-limit service tests | Tests authored; not executed |
| No automatic login after reset | `test_recovery_challenge_resets_password_without_authenticating_the_user` | Test authored; not executed |
| Recovery timing and resend behavior | Browser assertions for `expires_in` and `resend_after`; recovery resend regression asserts code clearing and refreshed countdowns | Tests authored; not executed |
| Persian localization catalogs | Recovery strings present in POT and PO; PO/POT msgid sets both contain 636 entries; compiled MO contains all 13 recovery strings | Static catalog inspection only; `msgfmt` not run |

### Validation status

- PHPUnit, Playwright, PHP lint, JavaScript lint, and the repository's localization validation commands have not been executed for this task.
- No CI run has been initiated.
- The security review in this task is a focused source-code inspection and remediation, not an independent review by a separate agent/context. The independent-review acceptance criterion remains open until a distinct reviewer examines the integrated diff.
- Automated tests use the repository's fake delivery gateway; no live SMS or voice delivery is part of this work.

## Security invariants
- Preserve phone normalization, keyed phone/IP digests, OTP HMAC, expiry, attempt limits, resend cooldown, request throttles, privacy-safe logging, and failed-delivery cleanup.
- Never expose whether a phone identity exists.
- Never log phone numbers, passwords, OTP values, or challenge identifiers.
- Never invoke a live SMS or voice provider from automated tests.


M25.1 owns service policy and challenge security. M25.2 owns password-only channel presentation. M25.3 owns the public REST boundary and shared visitor recovery flow. M25.4 owns the final regression/security review and remaining documentation reconciliation.

## Security invariants
- Preserve phone normalization, keyed phone/IP digests, OTP HMAC, expiry, attempt limits, resend cooldown, request throttles, privacy-safe logging, and failed-delivery cleanup.
- Never expose whether a phone identity exists.
- Never log phone numbers, passwords, OTP values, or challenge identifiers.
- Never invoke a live SMS or voice provider from automated tests.
