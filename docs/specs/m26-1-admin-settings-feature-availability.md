# M26.1 — Admin Settings Feature Availability

## Document control

- Milestone: M26 — Admin Settings Feature Availability
- Issue: [#198 — Add Coming Soon Indicators to Webhook and Bale Settings](https://github.com/rezaelahidev/OTP-Plugin/issues/198)
- Verification issue: [#199 — Verify Webhook and Bale Availability Indicators](https://github.com/rezaelahidev/OTP-Plugin/issues/199)
- Status: implementation committed; local verification pending
- Scope baseline: `main` at `03163dde2e33f1d4d46adab9dd8a76ba2edd2cb8`

## 1. Purpose

Communicate that Webhook and Bale Bot fallback settings are visible for planning/configuration but are not operational integrations yet. Remove the obsolete Voice OTP Fallback control from the admin interface because voice delivery is already implemented through the delivery-channel configuration.

## 2. Approved scope

- Add an optional `comingSoon` presentation prop to the shared `SettingsCard` that renders a full-card availability overlay.
- Display the localized **Coming soon** overlay on the Webhook card and the Fallback methods card containing Bale Bot fallback.
- Blur and visually subdue the complete card beneath a translucent overlay, with the label centered in both axes.
- Make the covered card content inert and hidden from assistive technology while the overlay is active; the overlay must intercept pointer interaction and prevent keyboard access to underlying controls.
- Remove only the Voice OTP Fallback toggle from the admin settings panel.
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
- E2E: Voice OTP Fallback control is absent.
- Existing custom-field registration coverage remains unchanged and continues to assert the existing UI.
- Source review confirms no changes to the persisted voice option or webhook/Bale runtime paths.
- Run focused JS lint, typecheck, and relevant tests when a local project checkout/runtime is available. CI is not a prerequisite for this task.
- Record checks actually run; do not report unexecuted browser or WordPress runtime checks as passed.

## 6. Change record

Implementation is delivered on the task-scoped branch `feat/M26.1-coming-soon-webhook-bale`. The user-facing issue and this specification remain the source of scope and acceptance criteria.
