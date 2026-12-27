# M25.1 — Separate Authentication and Password-Recovery Policies

## Status
Implementation in progress.

## Objective
Add password recovery as a separate OTP challenge purpose. Password recovery must remain available when `login_register.verification_mode` is `password`, without enabling OTP login in that mode.

## Policy decisions
- Authentication mode controls only the login method. It does not disable password recovery.
- Recovery requests use only `delivery.default_channel`; a visitor-supplied channel is rejected.
- Resends remain bound to the channel stored on the original challenge.
- Only a verified phone identity may receive a deliverable recovery code.
- Unknown or unverified identities receive a non-deliverable challenge with the same accepted response shape, preserving account-enumeration resistance.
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

## Implementation boundaries
This issue implements the service-layer policy and its focused tests. Public REST routes and the visitor recovery interface belong to M25.3. Password-only channel presentation belongs to M25.2.

## Security invariants
- Preserve phone normalization, keyed phone/IP digests, OTP HMAC, expiry, attempt limits, resend cooldown, request throttles, privacy-safe logging, and failed-delivery cleanup.
- Never expose whether a phone identity exists.
- Never log phone numbers, passwords, OTP values, or challenge identifiers.
- Never invoke a live SMS or voice provider from automated tests.
