---
milestone: 16
issue: 60
title: M16.2 — Unified OTP sender settings (historical schema-v2 contract)
status: superseded-by-m16-8
---

# M16.2 — Unified OTP sender settings (historical schema-v2 contract)

> **Status:** This document records the M16.2 implementation decision and its schema-v2 state. It is not the current runtime contract. M16.8 reconciles the final five-mode behavior and the schema-v3 migration below. The current source of truth is [MeliPayamak provider runtime](./melipayamak-provider-runtime.md), [M16.5 custom REST SMS](./m16-5-custom-rest-sms-mode.md), and [M16.6 authentication integration](./m16-6-unified-sender-auth-integration.md).

## Historical M16.2 decision

M16.2 established one persisted sender selector and removed the separate legacy selectors:

- `otp.sender_mode` is the only sender-strategy selector.
- `otp.sender_line` is the canonical single sender-line value used by the direct/default and custom-message modes.
- `provider` owns approved-pattern data.
- `login_register.line_number`, `provider.delivery_method`, and the old `general.send_voice_logic` / `general.smart_sms_logic` settings were removed from the active settings model.
- SmartSMS and Voice were deferred at this milestone and were subsequently implemented by M16.4 and M16.5.

The M16.2 implementation initially mapped the former direct OTP selection to `specific` and the pattern selection to `service`. That public mapping was later refined by M16.5: the direct OTP operation is now `default`, while `specific` is a distinct REST SendSMS custom-message mode.

## Historical schema-v1 migration

The migration runs before runtime provider bootstrap and before admin settings are read. It updates only recognized version-1 settings and is idempotent.

1. Previous `provider.delivery_method=direct_otp` maps to the then-current direct mode; `pattern` maps to `service`.
2. Missing, unconfigured, or unsupported provider methods fail closed to `unconfigured`; the version-1 `otp.sender_mode` was UI-only and is never promoted into an active delivery mode.
3. A non-empty `otp.sender_line` takes precedence. If empty, the string value from `login_register.line_number` is copied, preserving leading zeroes.
4. The legacy line field, provider method selector, and obsolete General flags are removed from the migrated option.
5. The final migration writes schema version 3 (the intermediate schema-v2 contract was subsequently extended by M16.5).

Unknown or newer schema versions are left untouched. Migration does not change credentials or issue network requests.

## Current schema-v3 compatibility addendum (M16.8)

The production settings schema is **version 3**. The two in-place migrations are:

- **Version 1 → 3:** derive the active mode from the provider operation that was actually used: `direct_otp` → `default`; `pattern` → `service`; missing/unconfigured/unsupported → `unconfigured`. Preserve a non-empty `otp.sender_line`, otherwise copy the old `login_register.line_number`. Remove the obsolete line field, `provider.delivery_method`, and old `general` group.
- **Version 2 → 3:** the old `otp.sender_mode=specific` meant Direct OTP. It is rewritten to `default`, `otp.custom_message` is initialized to an empty string when absent, and the schema version becomes 3.

The version-2 migration is essential because the final meaning of `specific` is REST `SendSMS`, not Direct OTP. The migration preserves the previously configured operation. Unknown/newer versions remain untouched, and the migration is idempotent.

## Final five-mode contract

| Canonical `otp.sender_mode` | Provider operation | Required configuration |
|---|---|---|
| `unconfigured` | No delivery | None |
| `default` | REST `SendOTP` | Legacy WebService credentials and `otp.sender_line` |
| `specific` | REST `SendSMS` | Legacy WebService credentials, `otp.sender_line`, and `otp.custom_message` containing `{{otp}}` |
| `service` | REST `BaseServiceNumber` | Legacy WebService credentials, positive `provider.pattern_body_id`, ordered `provider.pattern_variables` containing at least one OTP part |
| `smart` | SmartSMS REST | Legacy WebService credentials and three ordered sender values; the primary is required, fallbacks may be blank |
| `voice` | Voice SOAP `SendVoiceOtp` | Legacy WebService credentials; no sender line |

No shared sender-line enumeration or selector is supported. M16.3 / #61 remains not planned. The `provider.pattern_variant` setting is a retained compatibility field; runtime dispatch always uses REST `BaseServiceNumber` and does not expose a method-variant choice.

## Experimental admin flags

The plugin-root `.env` flags control presentation only:

- `MELIPAYAMAK_OTP_EXPERIMENTAL_PROVIDER_CARD`
- `MELIPAYAMAK_OTP_EXPERIMENTAL_PATTERN_VARIABLES`

They are independent, default off, and enabled only by the exact value `1`. They do not select or activate a sender mode. The service `bodyId` control remains available independently of the experimental pattern-variable editor.

## Security and verification

Provider selection and all credentials remain server-side. Browser requests do not submit sender mode, sender lines, body IDs, credentials, or provider payloads. The authentication service owns challenge policy and lifecycle; the provider adapter owns transport details. All automated provider tests use fake transports or intercepted WordPress HTTP requests. No live SMS or Voice call is permitted in CI.
