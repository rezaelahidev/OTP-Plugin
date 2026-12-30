# UI Kit Design-System Integration Lessons

Apply these lessons to every future OTP-Plugin design-system task.

## Source of truth and distribution

- Treat `rezaelahidev/melipayamak-ui-kit` as the only canonical design source. Read its current `AI-HANDOFF.md` and inspect the exact token/component examples before changing UI.
- OTP-Plugin is independently distributable. Never rely on a sibling checkout, submodule, runtime fetch, or remote stylesheet.
- `assets/css/ui-kit-tokens.css` is generated. Change the source pin and generator inputs intentionally, regenerate it, and run the generator in `--check` mode; never hand-edit the artifact.
- Pin an immutable upstream commit and SHA-256. A changed source digest must fail closed until the source is reviewed and the pin deliberately updated.
- Importing `styles/components.css` is unsafe for WordPress integration: it contains global/site-level rules. Reuse its documented patterns, not its stylesheet.

## Scoping and cascade

- Keep admin tokens under `#otp-plugin-admin-app` and the explicitly owned modal/log-filter portal roots. Keep editor tokens under `.otp-auth-block__inspector` and `.otp-elementor-editor-control`.
- Never use global `:root`, `html`, `body`, or generic WordPress selectors for plugin token distribution.
- Preserve plugin-specific `--otp-*` semantic values when the kit has no equivalent. Do not create guessed `--mp-*` tokens or equate values solely because their hex/number matches.
- When host/theme CSS wins, inspect computed styles and the full selector cascade before changing specificity. Keep overrides narrow and preserve per-instance customization.
- Consolidate rules in their original selector blocks. Re-run the complete CSS lint after refactoring; fixing the first reported selector may reveal additional duplicate/descending-specificity failures.
- Use logical CSS properties and verify RTL and LTR separately. Physical alignment assertions must account for writing direction.

## Host-owned editor controls

- Gutenberg and Elementor own their native input, button, slider, selector, color-picker, media and interaction surfaces. Style only plugin-owned labels, descriptions, headings and wrappers when that is the approved scope.
- Elementor's optimized `add_control()` path may discard the supplied `classes` argument. Verify the actual registered control stack and use the supported post-registration marker strategy rather than assuming the class was retained.
- Load builder tokens/styles only in the corresponding editor context. Do not leak editor styles into frontend rendering.
- Keep frontend authentication form and its editor preview contract separate from admin/editor-inspector styling.

## Assets, fonts and behavior

- Admin asset order matters: token CSS first, conditional Persian font when applicable, then built admin CSS. Test both the expected order and missing-file fail-closed behavior.
- Keep the OTP Persian font asset separate from token generation. Do not duplicate UI Kit font faces or expand font redistribution without license confirmation.
- Preserve WordPress native focus/validation and Gutenberg/Elementor keyboard behavior. Preserve dialog focus return, Escape handling, reduced motion, responsive overflow and accessible states.
- Use the existing Tabler icon convention and checked-in brand marks; avoid introducing competing icon/font dependencies.

## Verification and documentation

- Token generator unit tests prove deterministic extraction and scope rules; they do not prove visual correctness.
- PHP asset tests prove enqueue conditions/order; they do not prove browser rendering.
- Builder integration tests prove hooks/markers and asset registration; they do not prove real editor runtime behavior.
- Browser checks should cover relevant admin/editor surfaces, modal portals, responsive widths, RTL/LTR, theme interference and frontend isolation. Do not report skipped tests as passed.
- A merged PR or clean build is not visual acceptance. Record exactly what was executed, what was inspected, what was skipped, and what remains unverified.
- Update the design-system guide, relevant specs, README pointers and this lesson when the implementation contract changes. Keep historical audit evidence intact and append dated reconciliation rather than silently rewriting past results.


## Local section dividers and nested settings groups

- Use the existing `SettingsCard` as the card boundary and the plugin-local `otp-divider` wrapper only for related sections inside that card. Do not turn a visual divider into a new settings owner or change field keys/defaults while regrouping controls.
- Position divider labels with logical properties (`inset-block-start`, `inset-inline-start/end`) and use logical spacing so Persian RTL and English LTR share one rule set.
- The pinned UI Kit does not define a dashed-border radius token. Keep that value as a plugin-local `--otp-radius-dashed`; do not add `--mp-radius-dashed` to the generated token artifact or alter the upstream pin to legitimize a local presentation value.
- Keep generated `--mp-*` tokens limited to canonical upstream tokens actually consumed by the stylesheets. The token generator's unknown-token check is an architectural guard, not a cosmetic check.
