---
milestone: 16
issue: 63
title: M16.5 — Voice OTP Sender Provider
status: complete
---

# M16.5 — Voice OTP Sender Provider

## Verified provider contract

The provider-maintained PHP SDK constructs the Voice SOAP client for Voice.asmx and invokes `SendVoiceOtp` with exactly these fields:

- `username`: Legacy WebService username
- `password`: Legacy WebService password/API key
- `to`: normalized Iranian recipient
- `code`: generated OTP

The SDK reads the scalar `SendVoiceOtpResult`. No sender-line field is passed. The SDK's WSDL URL is under `/post/Voice.asmx?wsdl`; the production SOAP request uses the HTTPS service endpoint `https://api.payamak-panel.com/post/Voice.asmx`.

References:
- https://github.com/Melipayamak/melipayamak-php/blob/master/src/SmsSoap.php
- https://github.com/Melipayamak/melipayamak-Go-golang
- https://api.payamak-panel.com/post/Voice.asmx?op=SendVoiceOtp

## Implementation boundary

- `MeliPayamakVoiceOtpTransport` is the independently injectable Voice operation contract.
- `MeliPayamakSoapVoiceOtpTransport` owns the SOAP 1.1 request, XML escaping, fixed HTTPS endpoint, TLS verification, bounded timeout/response size, response extraction, and stable error mapping.
- `MeliPayamakProviderConfiguration` maps canonical `otp.sender_mode=voice` to Voice and requires only the selected Legacy WebService credentials. It intentionally ignores `otp.sender_line`.
- `MeliPayamakOtpDeliveryGateway` dispatches Voice through the same provider-independent OTP delivery result used by SMS modes.
- Authentication services, public REST routes, templates, login, registration, and resend remain provider-agnostic.
- The schema migration removes the obsolete `general.send_voice_logic` setting from active configuration; the migration logic remains for old saved options.

## Outcome and safety semantics

- A numeric long receipt (more than 15 digits) is treated as provider acceptance and retained only as internal receipt metadata.
- Known common provider error codes are normalized to stable internal rejection codes.
- Network failures, non-200 HTTP responses, SOAP faults, malformed responses, and unknown/short numeric values are indeterminate. No automatic retry is introduced.
- Credentials, OTPs, phone numbers, and raw provider response bodies are never logged or returned in public errors.
- Tests intercept WordPress HTTP requests and never make live Voice calls.

## Contract limitation

The provider-maintained SDK confirms the SOAP method, service, four request fields, and result element. The live WSDL could not be retrieved independently during implementation, so the exact Voice-specific result/error catalogue is not claimed as fully verified. The implementation therefore recognizes only common error codes already documented by the plugin's established MeliPayamak contract and treats unrecognized results conservatively as indeterminate. Do not expand Voice-specific error mapping without authoritative WSDL/documentation evidence.

## Verification

Voice configuration and request behavior are covered by `tests/phpunit/MeliPayamakProviderConfigurationTest.php` and `tests/phpunit/MeliPayamakVoiceOtpTransportTest.php`; shared login/registration/resend integration is covered by `tests/phpunit/AuthenticationServiceTest.php`. Automated tests never invoke the live Voice endpoint.
