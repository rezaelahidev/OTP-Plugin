---
milestone: 16
issue: 66
title: M16.8 — Final Sender Documentation, Legacy Audit & Independent Review
status: documentation-complete-independent-review-pending-ci
reviewed_base: caadf0381efd9081411c7e642a6341bc1ad55ee2
---

# M16.8 — Final Sender Documentation, Legacy Audit & Independent Review

## 1. Executive result

The repository implementation is consistent with the final five-mode sender architecture established by M16.5–M16.7. The main defect found in this review was documentation drift: README and older M16/admin specifications still described the original Direct OTP / Approved pattern / SmartSMS configuration or schema-v2 semantics. Those documents are now reconciled or explicitly labeled as historical snapshots.

No obsolete provider runtime class or provider-specific Composer dependency was found that could be safely deleted. Legacy option names still present in executable code are used by the schema migration and regression tests; deleting them would break upgrades for existing installations. They are intentionally retained. The final five-mode contract and migration are documented in the provider runtime and M16.2 compatibility specification.

**No critical architecture or security blocker was identified in the reviewed sender integration.** The residual provider-contract assumptions and one admin copy issue are recorded below rather than being presented as verified behavior.

## 2. Current implementation contract

| Public setting | Runtime operation | Required values |
|---|---|---|
| `unconfigured` | No delivery | None |
| `default` | REST `SendOTP` | Legacy WebService credentials and `otp.sender_line` |
| `specific` | REST `SendSMS` | Legacy WebService credentials, sender line, and full `otp.custom_message` containing `{{otp}}` |
| `service` | REST `BaseServiceNumber` | Legacy WebService credentials, positive pattern body ID, ordered arguments with OTP |
| `smart` | SmartSMS REST | Legacy WebService credentials and three ordered sender values; primary required |
| `voice` | Voice SOAP `SendVoiceOtp` | Legacy WebService credentials; no sender line |

The single persisted selector is `otp.sender_mode`. The Console REST/Auth Token profile is not interchangeable with Legacy WebService credentials. No shared sender-line enumeration or selector exists; M16.3 / #61 remains not planned.

## 3. Architecture review

### Boundaries

- **Settings / persistence:** `includes/Admin/Settings.php` owns the option, validation, schema migration, and public DTO redaction.
- **Configuration:** `MeliPayamakProviderConfiguration` reads only the private server-side settings and validates the selected mode before a gateway is composed.
- **Composition:** `includes/Plugin.php` is the composition root. It injects the REST transport and the isolated Voice SOAP transport.
- **Provider adapter:** `MeliPayamakOtpDeliveryGateway` dispatches the selected mode and normalizes provider-specific outcomes into `OtpDeliveryResult`.
- **Authentication application service:** `AuthenticationService` owns phone identity, policy, challenge generation/persistence, expiry, attempt limits, throttling, verification, resend, and failed-delivery cleanup.
- **REST presentation:** `AuthenticationController` accepts phone, purpose, challenge, code, password, and registration fields as appropriate. It does not accept a provider mode or provider configuration.
- **Frontend:** the shared renderer and five templates remain presentation-only. Provider selection is not embedded in form markup or request payloads.

This preserves the intended MVC/Clean Architecture separation. No duplicate provider selection logic or second provider registry was found in the controller, renderer, or authentication service.

### Delivery outcomes

- Provider acceptance, rejection, and indeterminate outcomes are normalized at the gateway boundary.
- A rejected or indeterminate send deletes the newly created challenge and returns a generic public error.
- The system does not automatically retry ambiguous sends.
- Receipt IDs are internal challenge metadata and are not handset-delivery confirmations.

## 4. Security review

| Area | Finding |
|---|---|
| Credentials | Legacy WebService credentials are read from the private option. Public settings DTOs expose configured booleans, not secret values. |
| Provider selection | Server-side only. Browser requests do not choose sender mode, sender line, body ID, or provider transport. |
| REST transport | Fixed HTTPS endpoints, TLS verification, redirects disabled, bounded timeout, and bounded response size. |
| Voice transport | Separate fixed HTTPS SOAP endpoint; XML values are escaped; DTD/entity declarations and SOAP faults are rejected; TLS verification and response limits are enabled. |
| Authentication challenge | OTP digest is HMAC-bound to an unpredictable challenge ID; raw OTP is not persisted. |
| Failure behavior | Rejection and indeterminate delivery invalidate the challenge; public errors do not expose provider details. |
| Admin test action | Requires `manage_options` and a WordPress REST nonce, normalizes an Iranian mobile recipient, generates the test code server-side, uses a per-admin 60-second cooldown, and accepts only the recipient. |
| Logging | Authentication delivery logs record stable component/reason values rather than credentials, OTPs, full phone numbers, or provider response bodies. |

The administrator test endpoint is intentionally a live operation initiated by an administrator. Automated tests must continue to use fake transports or intercepted WordPress HTTP requests.

## 5. Migration and compatibility review

The current settings schema is version 3.

- **Version 1 → 3:** the previously active `provider.delivery_method=direct_otp` maps to `default`; `pattern` maps to `service`; missing/unconfigured/unsupported values fail closed to `unconfigured`. The canonical sender line wins, with `login_register.line_number` used only as a fallback. The obsolete line field, provider method selector, and old General group are removed from the migrated option.
- **Version 2 → 3:** old `otp.sender_mode=specific` meant Direct OTP. It is rewritten to `default`, and `otp.custom_message` is initialized when absent. This prevents an existing installation from unexpectedly switching to the new custom REST SendSMS operation.
- Unknown/newer schema versions are left untouched. Migration is idempotent and does not issue provider requests.

## 6. Repository-wide legacy identifier audit

The default-branch code search and source inspection covered `login-line-number`, `login_register.line_number`, `provider.delivery_method`, `general.send_voice_logic`, `general.smart_sms_logic`, `SmartSMSLogic`, `SendVoiceLogic`, and `pattern_variant`.

| Identifier | Current remaining use | Decision |
|---|---|---|
| `login-line-number` | Historical M16.1 audit snapshot only; no active admin component/test selector found | No runtime cleanup required; historical audit now marked superseded |
| `login_register.line_number` | Version-1 migration and migration fixtures/tests; historical specifications | Retain for safe upgrade of existing settings; do not restore to active schema/UI |
| `provider.delivery_method` | Version-1 migration and migration fixtures/tests; historical specifications | Retain migration read path; no active selector |
| `general.send_voice_logic`, `general.smart_sms_logic` | Version-1 migration/test fixtures and historical documents | Retain only as old-option migration inputs; no active setting/runtime consumer |
| `SmartSMSLogic`, `SendVoiceLogic` | Historical documentation, migration comments, and obsolete PO/POT/MO message IDs | No active PHP/TS UI consumer found. The orphaned hash-specific Jed JSON for the old admin bundle was deleted; remaining gettext IDs are harmless historical catalog entries and are reconciled by the standard extraction pipeline |
| `provider.pattern_variant` | Retained settings type/default/validation and compatibility tests; runtime does not read it | Retain for existing saved settings; no method-variant UI or runtime selection |
| Provider-specific Composer dependencies | None found; runtime dependency is libphonenumber, with standard development/test tooling | No dependency removal justified |

The old sender names in `Settings::maybe_upgrade()` and `SettingsTest` are not dead code: they are the compatibility boundary for installed sites. Removing them would cause a migration regression. The remaining `pattern_variant` field is also deliberately retained as a compatibility field; runtime always dispatches REST `BaseServiceNumber`.

No source class, test, or Composer dependency was deleted because the repository audit did not establish a safe removal. The stale M16.1/M15/M16.2 documentation is now marked historical or superseded rather than silently rewritten to falsify the historical record.

## 7. WordPress compatibility, localization, RTL, and accessibility

- Composer declares PHP `^8.3`; CI exercises PHP 8.3 and 8.4.
- The WordPress integration workflow runs wp-env PHPUnit, PHPCS, and Playwright E2E. No separate WordPress-version matrix was found in the workflow; compatibility across multiple WordPress release lines remains unverified by CI.
- Localization CI regenerates an audit POT, checks Persian PO/MO consistency, regenerates Jed JSON, and runs `tests/scripts/check-localization-assets.mjs`.
- The new M16.8 documentation and `.env.example` comments add no runtime gettext strings.
- M16.7 adds RTL mount/direction E2E coverage and mode-control/persistence tests. This is useful regression evidence, but it is not a full manual accessibility audit of every form control.
- The admin app remains scoped to its plugin root; keyboard/focus/labels and directionality continue to be governed by the existing admin UI specifications and tests.

## 8. Test traceability and CI evidence

| Requirement | Evidence |
|---|---|
| All five modes validate and fail closed | `tests/phpunit/MeliPayamakProviderConfigurationTest.php` |
| REST SendOTP, SendSMS, BaseServiceNumber request/response behavior | `tests/phpunit/MeliPayamakRestOtpTransportTest.php` |
| Voice SOAP request/result behavior | `tests/phpunit/MeliPayamakVoiceOtpTransportTest.php` |
| Authentication login/registration/resend integration and challenge cleanup | `tests/phpunit/AuthenticationServiceTest.php` |
| Schema-v1/v2 migration and idempotence | `tests/phpunit/SettingsTest.php` |
| Independent feature-flag combinations and exact `1` semantics | `tests/phpunit/AssetsTest.php` |
| Mode controls, custom-message caret/selection insertion, persistence after reload, and RTL | `tests/e2e/sender-modes-admin.spec.ts` |
| Provider-independent public forms | `tests/browser/authentication-form.spec.ts` |
| No live provider calls | Fake transports and intercepted WordPress HTTP requests |

PR #102 was merged into `main` on 2026-12-16 after the user confirmed all CI checks passed. The M16.8 documentation branch itself still requires its own CI run before merge.

## 9. Residual limitations and follow-up findings

1. **SmartSMS response contract:** the reviewed SDK does not define a Smart-specific response decoder. The plugin applies the shared REST `RetStatus`/`Value` envelope as a compatibility assumption. Revisit only when authoritative operation-specific provider documentation is available.
2. **Smart fallback values:** the SDK requires both fallback parameters, but acceptance of blank values is not confirmed. The plugin passes configured blank values rather than inventing sender lines.
3. **Voice result catalogue:** the SDK confirms the SOAP method and request fields, but the live WSDL/result catalogue was not independently retrieved. Unknown results remain indeterminate.
4. **WordPress release matrix:** PHP 8.3/8.4 is covered; a matrix across supported WordPress releases is not currently present.
5. **Admin test wording:** the provider test controller's user-facing copy still says “SMS” even when the selected mode is Voice. Delivery behavior is correct through the shared gateway, but the copy is not mode-neutral; track a small localization-aware UX follow-up rather than changing the provider contract here.

## 10. Independent reviewer execution status

The canonical `master-orchestrator` and `code-reviewer` definitions in `rezaelahidev/melipayamak-agents` were read and followed as process guidance. The implementation and this preliminary review were performed in the current assistant session. This environment does not expose a separate Codex/Claude Code/GitHub Copilot agent-spawn or independent reviewer session, so this assessment must **not** be represented as an independent Code Reviewer sign-off.

A distinct Code Reviewer must inspect the integrated PR diff read-only, with findings and recommendation recorded before this issue can meet its independent-review acceptance criterion. The PR is therefore created as a draft. Do not mark the independent-review gate complete based solely on this preliminary review.

## 11. Final review decision

The preliminary source review found the final five-mode architecture, schema-v3 migration, provider isolation, and security boundaries consistent with the implementation. No safe obsolete runtime dependency or migration path can be removed in this issue. Documentation reconciliation and the repository legacy audit are complete. Independent Code Reviewer assessment and CI for this PR remain outstanding; user review/approval is required before merge.
