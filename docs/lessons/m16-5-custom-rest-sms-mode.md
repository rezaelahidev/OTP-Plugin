---
milestone: 16
issue: 63
title: M16.5 follow-up — Custom REST SMS mode lessons
status: accepted
---

# M16.5 follow-up implementation lessons

- Do not overload the legacy `specific` label: the previous Direct OTP operation is now `default`, while `specific` is a distinct REST Send SMS operation.
- `specific` must send the complete configured message as `text`; OTP substitution belongs immediately before provider dispatch and must replace every `{{otp}}` occurrence.
- `service` remains the only mode that consumes `bodyId` and ordered BaseServiceNumber pattern arguments.
- Keep provider details behind the transport interface and leave OTP challenge lifecycle logic in AuthenticationService.
- Schema migrations must preserve the operation an existing installation was using. In schema v2, `specific` means Direct OTP and must migrate to `default`.
- Experimental admin controls must be opt-in, independent flags, and hidden when no plugin-root `.env` flag is enabled.
- Moving settings between tabs requires moving Reset-tab ownership too; General now owns sender configuration, while OTP Settings owns timing and security controls.
- Use fake transports and intercepted WordPress HTTP requests. Never exercise live SMS or Voice delivery in automated tests.
