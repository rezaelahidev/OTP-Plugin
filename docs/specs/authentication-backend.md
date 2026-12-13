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
  - JSON: `{ "phone": "...", "purpose": "login" | "registration" }`
  - Returns an accepted response with an opaque challenge identifier, expiry duration, and resend delay.
- `/wp-json/melipayamak-otp/v1/auth/otp/verify`
  - JSON: `{ "phone": "...", "challenge_id": "...", "code": "...", "password": "optional registration password" }`
  - Verifies and consumes the challenge, then authenticates an existing verified identity or creates a new account when registration is enabled.
  - A supplied registration password must contain at least 12 characters and is stored only through WordPress user APIs.
- `/wp-json/melipayamak-otp/v1/auth/password/login`
  - JSON: `{ "phone": "...", "password": "..." }`
  - Available only in `password` and `both` modes. It authenticates only through a verified phone identity and `wp_check_password()`.

The routes intentionally have public permission callbacks because visitors must be able to authenticate. The application service enforces validation, mode policy, challenge expiry, one-time consumption, resend cooldown, phone/IP request limits, challenge attempt limits, and password lockout. Do not expose these routes through an alternate endpoint that bypasses the service.

## OTP lifecycle and storage

- Codes are generated with PHP's cryptographically secure `random_int()`.
- Challenge IDs use `random_bytes()`; code digests are keyed HMACs bound to the challenge ID.
- Phone and remote-address identifiers are stored as keyed digests, not plaintext.
- Challenge records are site-scoped in `{$wpdb->prefix}melipayamak_otp_challenges`.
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

`OtpDeliveryGateway` remains the only delivery boundary. The production composition root selects `MeliPayamakOtpDeliveryGateway` when a valid Legacy WebService profile and delivery configuration are present; otherwise it retains `UnavailableOtpDeliveryGateway`. The configured provider returns the provider-independent `OtpDeliveryResult` with `accepted`, `rejected`, or `indeterminate` status and an optional receipt ID, which is persisted only in the existing challenge row's internal `provider_receipt_id` column. The unconfigured fallback may return `WP_Error`, which `AuthenticationService` normalizes to a rejection.

The canonical `otp.sender_mode` setting is the only sender-strategy selector. The production composition root reads the private settings option, validates it with `MeliPayamakProviderConfiguration`, and supplies one `MeliPayamakOtpDeliveryGateway` to both public authentication and the administrator-only test controller. Invalid, missing, or unsupported configuration selects `UnavailableOtpDeliveryGateway` and fails closed.

The shared provider gateway maps the four supported modes as follows:

| Canonical mode | Provider operation | Sender configuration |
|---|---|---|
| `specific` | Direct OTP (`SendOTP`) | Requires `otp.sender_line` |
| `service` | Approved pattern (`BaseServiceNumber`) | Uses `provider.pattern_body_id` and ordered variables; no sender-line parameter |
| `smart` | SmartSMS REST (`Smartsms/Send`) | Uses the ordered `otp.smart_backup_lines` values as primary, fallback one, and fallback two |
| `voice` | Voice SOAP (`SendVoiceOtp`) | Uses the Legacy WebService credentials; no sender-line parameter |

All four modes require the explicitly selected Legacy WebService credential profile. The Console REST/Auth Token profile is not interchangeable. Provider configuration and dispatch remain server-side; the browser submits only the phone and purpose and cannot choose a sender mode, sender line, credentials, or provider operation.

Login, registration, and resend use the same `/auth/otp/request` route, `AuthenticationService`, and `OtpDeliveryGateway`. The renderer's Basic, DigiKala, Snapp, Tapsi, and Occasion templates are presentation variants only; none selects or calls a provider. The frontend resend action repeats the same request contract with the current form purpose, so it cannot drift to a different delivery mode.

The Direct OTP and Pattern request/response contracts, SmartSMS REST request fields and response compatibility assumption, and Voice SOAP contract/error limitations are maintained in [MeliPayamak Provider Runtime](./melipayamak-provider-runtime.md), [M16.4 Smart OTP Provider](./m16-4-smart-otp-provider.md), and [M16.5 Voice OTP Provider](./m16-5-voice-otp-provider.md).
For authenticated existing identities, `AuthenticationService` passes the verified identity's WordPress `user_id` to the delivery gateway as server-side context. New registration requests without an existing verified identity pass no user ID. This context is not accepted from REST/browser input and is used only by the provider's allowlisted pattern-variable resolver. User/site values are resolved at send time; absent user-profile values resolve to the non-empty `-` fallback so the REST request never depends on undocumented empty pattern arguments. The resolver may read core WordPress user properties, configured OTP-Plugin registration custom fields, explicitly supported WooCommerce billing metadata, and approved site options only; arbitrary user meta, password/session/token data, and credentials are excluded. Dynamic values are sanitized and semicolons are replaced before serialization so user-controlled content cannot inject extra pattern arguments.

The authentication service remains responsible for challenge creation, code hashing, expiry, attempt limits, resend cooldown, account policy, and failed-delivery cleanup. Only `RetStatus = 1` is accepted as provider success. Definitive rejection and indeterminate outcomes both invalidate the new challenge and return a generic error; ambiguous sends are never retried automatically. Provider failures never expose response bodies or credentials. OTP values are numeric strings without leading zeroes because the direct provider operation expects a numeric code.

The administrator test endpoint is separate from public authentication routes. It requires `manage_options` and a WordPress REST nonce, normalizes the recipient, applies a per-administrator cooldown, generates the test code server-side, and sends through the same provider gateway. It does not accept arbitrary message text and is never called automatically.

Automated tests must inject a fake transport or intercept the WordPress HTTP API; they must never contact MeliPayamak or send a real SMS.

## Security notes

- Account failures use a uniform message and do not disclose whether a phone identity exists.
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
