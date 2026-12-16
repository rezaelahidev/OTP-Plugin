# M16.7 — Five-Mode Sender Test Coverage Lessons

## Verified implementation constraints

- Test the final five-mode contract established by #97 and integrated into authentication by #101. Do not revive the superseded four-mode contract.
- Keep provider selection server-side. Browser requests carry authentication purpose and identity data, never provider mode, sender lines, body IDs, credentials, or raw provider payloads.
- Keep `specific` REST SendSMS separate from `service` BaseServiceNumber. The former sends the configured complete message after replacing every `{{otp}}`; the latter sends the approved body ID and ordered pattern arguments.
- Voice uses the isolated SOAP transport and does not require or receive a sender line.
- Exercise feature flags independently. Missing values and values other than the exact string `1` are disabled.
- Use isolated wp-env and deterministic fakes/intercepts. Never contact live SMS or Voice endpoints from tests.
- UI coverage must verify behavior, not only visibility: conditional fields, caret/selection insertion, persistence after reload, and directionality.

## Regression risks to watch

- A sender-mode change can accidentally leave stale fields visible or submit stale mode-specific values. Assert the visible control set for every mode.
- A placeholder insertion test that only appends at the end misses selection replacement and caret-position regressions.
- Testing a flag only when both flags are enabled can hide accidental coupling. Cover all four on/off combinations and non-canonical truthy values.
- A mocked settings save proves reducer behavior but not persistence. The admin E2E should use the real isolated WordPress settings endpoint and verify the saved value after reload, then restore defaults.
- RTL tests must change the server-rendered mount direction before the admin app initializes; changing only the locale bootstrap value does not update the mount element's `dir` attribute.
- A provider receipt means provider acceptance, not delivery to the handset. Do not assert delivery semantics from a successful transport response.

## Scope exclusions

- Do not add shared sender-line enumeration, parsing, caching, or a selector; no supported official enumeration contract was established.
- Do not add real credentials, real phone numbers, OTP values, provider secrets, or live API calls to fixtures.
- Do not change challenge expiry, attempt limits, throttling, phone normalization, account policy, or public authentication payloads merely to make tests easier.
- Do not modify `rezaelahidev/melipayamak-agents`; it remains the external engineering team.
