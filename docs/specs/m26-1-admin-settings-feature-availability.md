# M26.1 — Admin Settings Feature Availability

## Document control

- Milestone: M26 — Admin Settings Feature Availability
- Issue: [#198 — Add Coming Soon Indicators to Webhook and Bale Settings](https://github.com/rezaelahidev/OTP-Plugin/issues/198)
- Verification issue: [#199 — Verify Webhook and Bale Availability Indicators](https://github.com/rezaelahidev/OTP-Plugin/issues/199)
- Status: M26.1 merged; M26.2 regression coverage committed; local execution pending
- Scope baseline: `main` at `7265040c9b4d94e58c90caadb2893788ff114c02` (M26.1 / PR #201 merge)

## 1. Purpose

Communicate that Webhook and Bale Bot fallback settings are visible for planning/configuration but are not operational integrations yet. Remove the obsolete Voice OTP Fallback control from the admin interface because voice delivery is already implemented through the delivery-channel configuration.

## 2. Approved scope

- Add an optional `comingSoon` presentation prop to the shared `SettingsCard` that renders a full-card availability overlay.
- Display the localized **Coming soon** overlay on the Webhook card and the Fallback methods card containing Bale Bot fallback.
- Blur and visually subdue the complete card beneath a translucent overlay, with the label centered in both axes.
- Make the covered card content inert and hidden from assistive technology while the overlay is active; the overlay must intercept pointer interaction and prevent keyboard access to underlying controls.
- Remove only the Voice OTP Fallback toggle from the admin settings panel while retaining its persisted option and runtime contract.
- Preserve the hidden `fallback_voice_enabled` value when resetting the visible OTP Settings tab; Reset All retains its normal all-settings reset semantics.
- Add focused E2E regression assertions for both availability overlays, blocked card content, and the removed voice fallback control.
- Preserve the existing Custom Fields card and its configuration, registration behavior, labels, and presentation unchanged.

## 3. Explicit exclusions and compatibility

- Custom Fields is entirely excluded from this milestone. Do not badge, rename, split, or otherwise modify its UI or behavior.
- Do not change Webhook or Bale option keys, defaults, persistence, validation, REST contracts, or runtime behavior. The settings remain stored-only; this work does not activate requests or provider integration.
- Do not remove, rename, migrate, or rewrite the existing `fallback_voice_enabled` option. Its stored value, default, schema, and runtime behavior remain unchanged; only the admin toggle is removed.
- Do not change voice-call delivery channels, provider transport configuration, or authentication behavior.
- Do not add dependencies, remote assets, dates, countdowns, or interactive behavior in the overlay.

## 4. UX and accessibility contract

- The overlay is informational and non-interactive; it covers the entire card, including its heading and controls.
- Use a restrained translucent neutral surface with backdrop blur and a centered status label; do not rely on color alone to convey the status.
- Keep the centered label readable in both RTL and LTR layouts and at narrow widths.
- Underlying content must be inert for pointer and keyboard interaction and marked `aria-hidden`; the overlay remains exposed as a status message.
- Use logical layout properties and preserve the existing card structure and spacing.
- The overlay label is translated in the PHP-localized admin bootstrap using the plugin text domain; keep the Persian PO and compiled MO artifacts synchronized.

## 5. Verification

- E2E: Webhook and Bale cards render the full-card Coming soon overlay.
- E2E: Each overlay covers the card body and the underlying controls are inert and `aria-hidden`.
- E2E assertions: both Coming soon overlays expose a polite status, cover their full cards, mark the cards disabled, and leave the underlying bodies inert and `aria-hidden`.
- E2E assertions: pointer clicks at the underlying Webhook and Bale toggle coordinates do not change either setting.
- E2E assertions: Webhook overlay and label geometry is centered and contained at desktop/mobile widths in both RTL and LTR directions.
- E2E assertions: Custom Fields remains an ordinary interactive card and registration fields can still be added; Voice OTP Fallback is absent while its bootstrap option remains a boolean.
- Unit regression: resetting OTP Settings resets the visible Bale setting but preserves a pre-existing hidden `fallback_voice_enabled` value.
- Source review: PHP defaults, allow-list validation, normalized settings response, TypeScript schema/defaults/validation, and existing voice runtime references retain the legacy option. The OTP Settings tab reset no longer overwrites that hidden value.
- Localization review: the existing `Coming soon` msgid and Persian translation `به‌زودی` are already present in POT/PO; no new translation strings are introduced by M26.2.
- Existing save/reset and custom-field test suites remain in place. Local lint, typecheck, unit, browser E2E, and compiled-MO checks must be reported only if actually executed. CI is not a prerequisite.

## 6. Change record

M26.1 was merged through PR #201. M26.2 verification work is delivered on `test/M26.2-admin-availability-regressions`; the user-facing issue and this specification remain the source of scope and acceptance criteria.

The repository connector was used for source inspection and GitHub commits. No local project checkout or WordPress runtime was available during this task, so the newly added browser and unit assertions have not been executed. The PR records the exact verification boundary.
