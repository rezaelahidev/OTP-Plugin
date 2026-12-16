---
milestone: 16
issue: 66
title: M16.8 — Final Sender Review Lessons
status: accepted
---

# M16.8 — Final Sender Review Lessons

## Documentation source of truth

- Keep one authoritative five-mode table in the provider runtime specification and link to it from the README and issue-specific specs.
- Historical specifications should be labeled as snapshots when later milestones supersede them. Do not silently rewrite old discoveries so their original chronology becomes false.
- The word `specific` changed meaning across schema generations: schema-v2 used it for Direct OTP; schema-v3 uses it for REST SendSMS. Always document the v2 → v3 migration to `default`.
- Distinguish provider facts from implementation assumptions. SmartSMS response decoding, blank fallback acceptance, and the Voice result catalogue are not fully established by the reviewed official SDK sources.

## Safe legacy cleanup

- Search identifiers across source, tests, docs, and generated localization artifacts before deleting anything.
- Old option keys in a migration and its regression fixtures are compatibility code, not dead runtime selectors. Keep `login_register.line_number`, `provider.delivery_method`, and the old General flags in the v1 migration path.
- Keep `provider.pattern_variant` as a compatibility field while the schema/validation still expects it; runtime must continue to ignore it and must not expose a method selector.
- Remove stale user-facing translation entries only through the normal POT/PO/MO/Jed generation pipeline. Do not hand-edit binary MO files.
- Do not remove Composer packages unless a repository-wide usage check proves that no production, test, tooling, or build path depends on them.

## Architecture and security

- Keep `AuthenticationService` responsible for challenge policy and lifecycle; provider transports only dispatch a generated code.
- Keep all sender selection and credentials on the server. Public forms submit purpose and identity data, not provider configuration.
- Compose REST and Voice SOAP transports at the WordPress plugin root. Voice must remain a distinct transport.
- Treat provider acceptance as provider acceptance, never as handset delivery confirmation.
- Do not automatically retry an indeterminate provider operation.

## Verification

- Trace each public mode through settings validation, provider configuration, gateway dispatch, transport payload, authentication workflows, and tests.
- Verify version-1 and version-2 migrations separately; the old meaning of `specific` makes the second migration especially important.
- Verify feature flags independently and require the exact string `1`.
- Keep automated provider tests offline and use PHP 8.3/8.4 CI plus the localization, frontend, and WordPress E2E suites.
- Record missing WordPress-version coverage and provider documentation gaps as limitations rather than claiming them as verified.
