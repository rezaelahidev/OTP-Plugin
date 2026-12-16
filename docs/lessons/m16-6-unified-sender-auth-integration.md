---
milestone: 16
issue: 64
title: "M16.6 — Unified Sender Integration Lessons"
status: accepted
---

# M16.6 — Unified Sender Integration Lessons

1. Keep one sender-mode source of truth: `otp.sender_mode`. A second persisted method selector or form-level provider switch creates conflicting configuration.
2. Preserve the existing `OtpDeliveryGateway` boundary. The authentication service must not know SendOTP, custom SendSMS, BaseServiceNumber, SmartSMS, or Voice transport details.
3. Compose all provider transports explicitly at the WordPress plugin root. In particular, keep the Voice SOAP transport independently injectable rather than hiding it inside authentication code.
4. Login, registration, and resend are variations of the same OTP request use case. They differ by the validated purpose, not by provider selection.
5. All visual templates should remain presentation-only. Test the public request payload to ensure it contains no sender mode, sender line, provider, or credential fields.
6. Exercise the real configuration and gateway with deterministic fake transports at the authentication-service boundary. A test that checks only a standalone transport does not prove settings-to-authentication integration.
7. M16.3 (#61) is intentionally not planned. The official-contract audit did not establish a shared-line enumeration API; do not invent one. Each of the five operations receives only the sender values required by its contract.
8. Treat the prior Voice removal from the PR #76 merge result as a regression pattern: provider integration coverage must include Voice in the same all-mode matrix as the SMS modes.
9. Never call live SMS or Voice endpoints in PHPUnit, browser tests, or CI. Preserve generic public errors and do not retry an indeterminate delivery.
