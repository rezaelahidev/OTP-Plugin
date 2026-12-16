# M16.5 follow-up — Custom REST SMS and sender configuration

## Sender mode contract

| Public mode | Adapter operation | Configuration |
|---|---|---|
| `default` | REST `SendOTP` | Sender line |
| `specific` | REST `SendSMS` | Sender line and complete custom message |
| `service` | REST `BaseServiceNumber` | Approved `bodyId` and ordered pattern arguments |
| `smart` | SmartSMS REST operation | Three ordered sender lines |
| `voice` | Voice SOAP operation | Legacy WebService credentials |

`unconfigured` remains the disabled state. The previous public `specific` Direct OTP mode is renamed to `default`; schema-v2 installations are migrated without changing the actual provider operation.

## Custom REST SMS mode

The `specific` mode sends the administrator's complete message through REST `SendSMS` using form-encoded request fields, including `isFlash=false`. `otp.custom_message` must contain the `{{otp}}` token. The gateway replaces every token with the generated challenge code immediately before dispatch. It does not call `BaseServiceNumber` and does not use a pattern body ID.

## Admin settings ownership

- Sender Mode card is in General, immediately after Credentials.
- `provider.pattern_body_id` is rendered inside Sender Mode only for `service`.
- The OTP Provider diagnostic/configuration card is experimental and hidden by default.
- Pattern-variable controls are independently experimental and hidden by default.
- The plugin-root `.env` flags are `MELIPAYAMAK_OTP_EXPERIMENTAL_PROVIDER_CARD=1` and `MELIPAYAMAK_OTP_EXPERIMENTAL_PATTERN_VARIABLES=1`.
- The custom message OTP shortcut inserts `{{otp}}` at the current caret or replaces the selected text.

## Security and lifecycle

Provider adapters own endpoint and request details. Authentication challenge creation, expiry, resend limits, and verification remain in the authentication service. Credentials remain private. Provider tests use fake transports or intercepted WordPress HTTP requests; no live SMS or Voice request is allowed in CI.
