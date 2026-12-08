---
milestone: 16
issue: 63
title: M16.5 — Voice OTP Provider Lessons
status: implementation
---

# M16.5 — Voice OTP Provider Lessons

## Decisions

- Voice OTP is a separate SOAP operation on the Voice service. Do not route it through the SmartSMS REST operation or assume their payloads match.
- The provider-maintained PHP SDK calls SendVoiceOtp with username, password, to, and code. No sender-line argument is present.
- The canonical otp.sender_mode value is voice. The runtime requires the Legacy WebService credential profile but not otp.sender_line.
- Keep Voice behind the shared OTP delivery gateway while isolating its SOAP transport from the SMS REST transport.
- Do not add a second Voice-specific admin toggle. M16.2 already removed the obsolete SendVoiceLogic setting and migrated legacy configuration safely.

## Safety and compatibility

- Always use the fixed HTTPS SOAP endpoint, TLS verification, redirects disabled, bounded timeout, and bounded response size.
- XML-escape all request values. Never log credentials, OTPs, recipient numbers, or raw provider response content.
- Explicit known provider error codes are rejections. Transport/HTTP failures, SOAP faults, malformed responses, and unknown scalar results are indeterminate.
- Never retry an indeterminate voice call automatically.
- Automated tests must intercept WordPress HTTP requests; no live voice calls belong in CI.

## Remaining provider evidence

The official PHP SDK confirms the SOAP method, operation result element, service and request parameter names. The live WSDL could not be fetched in this environment, so do not claim a fully verified Voice-specific result catalogue. The implementation intentionally avoids guessing undocumented success/error values.
