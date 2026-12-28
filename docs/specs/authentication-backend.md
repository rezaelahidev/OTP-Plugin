# M11.4 — Authentication backend contract

## Scope

This milestone adds a presentation-independent authentication service and public REST boundary. The service uses the canonical phone identity service and does not depend on a particular template.

## Server-side policy

The Login/Register settings contract contains:

- `login_register.verification_mode`: `otp`, `password`, or `both`. The default is `otp`.
- `login_register.registration_enabled`: whether new accounts may be created. The default is `true`.
- `login_register.default_role`: an installed, non-privileged WordPress role.

The server checks the selected mode on every authentication action. A browser-side toggle is never an authorization decision. Registration phone ownership is verified by an OTP challenge even when password is the selected login method; OTP login remains disabled in password-only mode.

## REST routes

All routes use POST and return WordPress REST responses:

- `/wp-json/melipayamak-otp/v1/auth/otp/request`
  - JSON: `{ "phone": "...", "purpose": "login" | "registration", "channel": "sms" | "voice" }`; `channel` is optional for older clients and resolves to the configured default.
  - Resend requests may include `resend_challenge_id`; the server reads the original channel from that active challenge. A supplied channel must match it and cannot override it.
  - `password_reset` is independent of `verification_mode`; it must omit `channel`, and the service rejects visitor channel overrides. Recovery uses only `delivery.default_channel`.
  - Returns an accepted response with an opaque challenge identifier, expiry duration, resend delay, and resolved visitor channel.
- `/wp-json/melipayamak-otp/v1/auth/otp/verify`
  - JSON: `{ "phone": "...", "challenge_id": "...", "code": "...", "password": "optional registration password" }`
  - Verifies and consumes the challenge, then authenticates an existing verified identity or creates a new account when registration is enabled.
  - A supplied registration password must contain at least 12 characters and is stored only through WordPress user APIs.
- `/wp-json/melipayamak-otp/v1/auth/password/login`
  - JSON: `{ "phone": "...", "password": "..." }`
  - Available only in `password` and `both` modes. It authenticates only through a verified phone identity and `wp_check_password()`.
- `/wp-json/melipayamak-otp/v1/auth/password/reset`
  - JSON: `{ "phone": "...", "challenge_id": "...", "code": "...", "password": "...", "password_confirmation": "..." }`
  - Requires an exact password/confirmation match at the REST boundary and delegates challenge, phone identity, expiry, attempt, replay, and minimum/maximum password validation to `AuthenticationService::reset_password()`.
  - Available in every verification mode. On success it changes the WordPress password and invalidates existing sessions, but does not authenticate the visitor.

The routes intentionally have public permission callbacks because visitors must be able to authenticate. The application service enforces validation, mode policy, challenge expiry, one-time consumption, resend cooldown, phone/IP request limits, challenge attempt limits, and password lockout. Do not expose these routes through an alternate endpoint that bypasses the service.

## OTP lifecycle and storage

- Codes are generated with PHP's cryptographically secure `random_int()`.
- Challenge IDs use `random_bytes()`; code digests are keyed HMACs bound to the challenge ID.
- Phone and remote-address identifiers are stored as keyed digests, not plaintext.
- Challenge records are site-scoped in `{$wpdb->prefix}melipayamak_otp_challenges`; `delivery_channel` stores only the allowlisted `sms` or `voice` value.
- The authentication schema upgrade backfills active legacy challenges from the migrated default channel; if no safe channel can be recovered, it consumes those active challenges.
- Codes expire, can be attempted only up to the configured failure limit, and are consumed atomically on success. The resend cooldown and rolling limits constrain new challenges; each issued challenge remains independently one-time until expiry.
- A failed delivery deletes the corresponding challenge.
- Challenge records older than one day are pruned during request checks.
- Password lockout keys use keyed phone and remote-address digests with WordPress transients. They do not contain raw phone numbers.

## Account and session rules

- Only verified phone identities can authenticate by phone, whether using OTP or password.
- A new account is created only after phone ownership has been verified by the OTP challenge.
- New identity claims are initially unverified, then marked verified only after the challenge is consumed successfully.
- Unique identity indexes prevent two accounts from claiming the same phone. Failed claims delete the just-created user; existing accounts are never merged or reassigned.
- Passwords are passed to `wp_insert_user()` and checked with `wp_check_password()`; the plugin does not implement its own password storage.
- The configured default role is rechecked at runtime. Administrator and roles with sensitive user/site administration capabilities fall back to Subscriber.
- Successful authentication uses `wp_set_current_user()`, `wp_set_auth_cookie()`, and the `wp_login` action.

## Delivery boundary and provider integration

`OtpDeliveryGateway` remains the only delivery boundary. The production composition root selects `MeliPayamakOtpDeliveryGateway` when a valid Legacy WebService profile and delivery configuration are present; otherwise it retains `UnavailableOtpDeliveryGateway`. The configured provider returns provider-independent `OtpDeliveryResult` outcomes (`accepted`, `rejected`, or `indeterminate`) and an optional receipt ID, which is persisted only in the existing challenge row's internal `provider_receipt_id` column. The unconfigured fallback may return `WP_Error`, which `AuthenticationService` normalizes to a rejection.

The visitor channel is resolved server-side from the optional `channel` value or the configured default. SMS then uses the private `otp.sender_mode` setting to select one of four SMS operations; voice uses the existing Voice SOAP operation. The browser never supplies a provider transport mode.

- `default`: REST `SendOTP` with the configured sender line and generated code.
- `specific`: REST `SendSMS` with the configured sender line and full `otp.custom_message` after replacing every `{{otp}}` occurrence.
- `service`: REST `BaseServiceNumber` with the approved body ID and ordered, semicolon-delimited pattern arguments.
- `smart`: SmartSMS REST with the configured primary and fallback sender values.
- Voice channel: the isolated `SendVoiceOtp` SOAP operation; no sender line is passed.

All configured modes require the Legacy WebService credential profile. The Console REST/Auth Token profile is not interchangeable. The browser never submits a provider mode, sender line, body ID, credentials, or raw provider payload. See [M16.6 sender integration](m16-6-unified-sender-auth-integration.md), [M16.8 final sender settings/migration](m16-2-unified-sender-settings.md), and the [provider runtime specification](melipayamak-provider-runtime.md) for operation and migration details.

For authenticated existing identities, `AuthenticationService` passes the verified identity's WordPress `user_id` to the delivery gateway as server-side context. New registration requests without an existing verified identity pass no user ID. This context is not accepted from REST/browser input and is used only by the provider's allowlisted pattern-variable resolver. User/site values are resolved at send time; absent user-profile values resolve to the non-empty `-` fallback so the REST request never depends on undocumented empty pattern arguments. The resolver may read core WordPress user properties, configured OTP-Plugin registration custom fields, explicitly supported WooCommerce billing metadata, and approved site options only; arbitrary user meta, password/session/token data, and credentials are excluded. Dynamic values are sanitized and semicolons are replaced before serialization so user-controlled content cannot inject extra pattern arguments.

The authentication service remains responsible for challenge creation, code hashing, expiry, attempt limits, resend cooldown, account policy, and failed-delivery cleanup. Each provider adapter validates its own response before returning an accepted delivery. For login and registration, definitive rejection and indeterminate outcomes invalidate the new challenge and return a generic delivery error. Password recovery uses a privacy-preserving exception: a definitive provider rejection is replaced with a silent, non-deliverable challenge; an indeterminate outcome keeps the newly issued challenge active because the code may already have reached the phone. Both recovery outcomes return the same accepted response shape used for unknown or unverified identities. Ambiguous sends are never retried automatically. Provider failures never expose response bodies or credentials. OTP values are numeric strings without leading zeroes because the direct provider operation expects a numeric code.

The administrator test endpoint is separate from public authentication routes. It requires `manage_options` and a WordPress REST nonce, normalizes the recipient, applies a per-administrator cooldown, generates the test code server-side, and sends through the same provider gateway using the saved sender mode. It does not accept arbitrary message text and is never called automatically. This is an explicit live provider action and may incur charges.

Automated tests must inject fake transports or intercept the WordPress HTTP API; they must never contact MeliPayamak or send a real SMS/Voice request.

## Security notes

- Account failures use a uniform message and do not disclose whether a phone identity exists.
- Password-recovery requests for unknown or unverified identities create a non-deliverable challenge. If delivery for a verified identity is definitively rejected, the service substitutes the same silent challenge; if delivery is indeterminate, it keeps the possibly delivered challenge active. Both cases return the same accepted response shape, preventing provider outcomes from revealing whether the phone identity exists.
- Recovery requests always use the configured default channel and reject any visitor-supplied channel. Password-reset confirmation mismatch returns the generic authentication failure before challenge consumption.
- For disabled registration and existing registration identities, the request endpoint creates a non-deliverable dummy challenge so response shape and request throttling remain consistent.
- The REST controller trusts only the server-provided `REMOTE_ADDR`; it does not trust forwarded IP headers.
- Public REST routes must remain rate-limited at the service layer. Reverse-proxy deployments should configure the web server's trusted client-address handling rather than trusting arbitrary request headers.
- The form renderer must escape all output and submit only to these service routes.


## Localized REST feedback contract (M12.4)

WordPress REST responses may localize only their human-readable `message` value. The following values are API contracts and must remain stable across locales:

- `WP_Error` error codes, including `authentication_failed`, `otp_rate_limited`, and the registration validation codes.
- HTTP status values in error data.
- Field identifiers such as `custom_fields.display_name`.
- Success response keys, challenge identifiers, expiry/cooldown values, and all machine-readable payload values.

Generic authentication failures must use the same error code, status, and generic message for invalid phone input, unavailable challenges, invalid OTPs, and other equivalent authentication failures. Never include a phone number, OTP, password, challenge identifier, or account-existence detail in a user-facing error.

Field-specific registration feedback may identify the configured field key, but must not echo the submitted value. Internal exception text, transport details, diagnostic reason codes, and logs remain private and are not localized as customer-facing feedback.

The M12.4 regression suite checks the generic error contract, HTTP status preservation, field-key behavior, and absence of submitted secrets from messages. The M12.2 localization extraction/PO validation pipeline remains the source-of-truth check that every user-visible backend message has a Persian catalog entry.


## M23 delivery-channel behavior

The optional request channel is a visitor-facing value only and accepts exactly sms or voice. When omitted on a new challenge, the service resolves the saved delivery.default_channel. Unknown values—including SMS transport identifiers such as smart or service—and disabled/unavailable channels fail before challenge creation or provider invocation.

A challenge stores its resolved channel in delivery_channel. For resend, the service loads the active challenge by its opaque ID and phone digest and uses the stored channel. If the caller supplies a channel, it must match the stored value; if omitted, the stored value remains authoritative even if the site's default channel has changed. The previous challenge is consumed only after a replacement delivery is accepted. Rejected or indeterminate delivery outcomes remove the new challenge and do not trigger automatic retries.

The M23 regression suite uses fake gateways and provider transports. It does not send real SMS messages or voice calls.
