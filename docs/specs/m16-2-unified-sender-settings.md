# M16.2 — Unified OTP sender settings (schema v2)

This specification is the current settings contract for M16.2. It supersedes the version 1 sender-selection fields documented in the original admin settings specification.

## Canonical configuration

- `otp.sender_mode` is the only sender-strategy selector.
- `otp.sender_line` is the only configured sender-line value.
- `provider` contains pattern-specific data only: `pattern_body_id`, the retained legacy `pattern_variant`, and ordered `pattern_variables`.
- `login_register` no longer contains `line_number`.
- There is no `provider.delivery_method` selector and no `general.send_voice_logic` or `general.smart_sms_logic` setting group.

| Sender mode | Existing provider operation | Sender-line requirement |
|---|---|---|
| `unconfigured` | None | None |
| `specific` | Direct OTP (`SendOTP`) | Required |
| `service` | Approved pattern (`BaseServiceNumber`) | Not required |
| `smart` | Deferred to M16.4 | Not consumed by the current gateway |
| `voice` | Deferred to M16.5 | Not consumed by the current gateway |

Smart and Voice are accepted as sender-mode values so their configuration can be added in their own approved issues. The current provider adapter fails closed for those modes; selecting either does not send an SMS or voice call in M16.2.

## Schema version 2

The canonical settings object has these top-level groups:

- `schema_version`
- `login_register`
- `otp`
- `provider`
- `styles`
- `woocommerce`
- `logs`
- `advanced`
- `credentials`

The existing credential profiles, secret persistence, credential redaction, unrelated settings, OTP challenge lifecycle, and authentication security boundaries remain unchanged.

## Version 1 migration

The migration runs before runtime provider bootstrap and before admin settings are read. It updates only a recognized version 1 option, writes version 2 once, and is idempotent.

1. If the previous `provider.delivery_method` was `direct_otp`, set `otp.sender_mode=specific`.
2. If it was `pattern`, set `otp.sender_mode=service`.
3. If the previous provider method was `unconfigured`, absent, or unsupported, use `unconfigured`. The version 1 `otp.sender_mode` was not consumed by the production runtime and is never promoted into an active delivery mode.
4. Preserve a non-empty `otp.sender_line`. If it is empty, copy the string value from `login_register.line_number`. This preserves leading zeroes.
5. Remove `login_register.line_number`, `provider.delivery_method`, and the obsolete `general` flags/group.
6. Set `schema_version=2`.

This precedence preserves the operation the runtime actually used before migration, not an unused UI preference. The canonical sender line wins when both old and current line fields contain values.

Unknown or newer schema versions are left untouched. Migration does not change credentials, issue network requests, or send messages.

## Validation and runtime boundary

- Server validation rejects missing/unsupported sender modes.
- `specific` requires a non-empty bounded `otp.sender_line`.
- `service` requires a valid positive pattern body ID and at least one OTP placeholder; it does not require a sender line.
- Other sender modes do not activate the existing Direct OTP or Pattern transport.
- The provider configuration maps `specific` to Direct OTP and `service` to Pattern internally. No second persisted delivery selector is retained.
- Browser bootstrap and REST responses continue to expose only credential-configured booleans, never credential values.

## Verification coverage

Automated tests cover version 1 direct/pattern migration, precedence when both line values exist, fallback to the legacy line, idempotence, obsolete flags not activating a sender mode, server-side sender-mode validation, Direct OTP sender-line requirements, Pattern without a sender line, and provider fail-closed behavior for modes not implemented yet.

All provider tests use fixtures/mocked HTTP. No live SMS or voice requests are part of CI.
