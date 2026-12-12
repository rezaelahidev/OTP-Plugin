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


## Localization quality CI lessons

- Treat the freshly generated POT as the authoritative set of runtime messages; a PO entry alone does not prove that the source string is extractable or used.
- When CI reports an untranslated/unused message, inspect the exact msgid in the generated merged catalog. Never infer it from the reported line number because msgmerge can reorder entries.
- Add each new user-facing gettext message to the Persian PO with a non-empty translation, then regenerate the MO from that exact PO.
- Keep source references accurate and remove obsolete entries only after confirming they are absent from the freshly generated POT.
- Validate the full chain: build and extract POT, merge PO, reject untranslated/unused messages, run msgfmt format checks, compare MO back to PO with msgunfmt/msgcmp, then validate Jed JSON assets.
- In normal development, never hand-edit MO bytes; use npm run i18n:make-mo so the binary catalog is reproducible from the PO source.
- For JavaScript runtime strings, use the PHP wp_localize_script map and a stable key. Do not assume wp.i18n.__() calls are extracted unless the current make-pot command demonstrably includes them.
