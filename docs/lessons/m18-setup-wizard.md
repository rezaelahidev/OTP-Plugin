# M18 Setup Wizard Lessons

## Lifecycle and upgrade safety
- Do not infer a fresh installation from the absence of the new onboarding option alone. Existing plugin installations upgraded while active will not run the activation hook; default missing onboarding state to a non-launching status.
- On activation, register the onboarding callback before the existing settings callback so the settings option can distinguish fresh installation from reactivation.
- Never reset business settings to make a first-run flow appear. Keep onboarding state in a separate non-autoloaded option.
- Do not redirect administrators away from the screen they activated the plugin from. Use a non-blocking entry notice and open the wizard when they visit the plugin page.
- Keep Save and exit distinct from Skip: exiting must preserve in_progress and the current step for resumption; Skip must explicitly suppress automatic re-entry.

## State and security
- Persist only the small, allowlisted lifecycle contract: status, current step, completed steps, and update timestamp.
- Never place provider credentials or business settings in onboarding state, URLs, browser storage, or logs.
- Protect read and write REST routes with both manage_options and the WordPress REST nonce. A nonce alone is not authorization.
- Normalize corrupted stored state defensively; filter arrays by validating each value rather than passing untrusted nested values to string-comparison helpers.
- Validate all client-submitted enum values server-side even when the UI only exposes known steps.

## Shared UI and accessibility
- Use the cross-plugin MeliPayamak UI Kit as the visual source of truth, while preserving the plugin's existing admin shell and scoped CSS boundaries.
- Keep card, field, spacing, typography, color, radius, shadow, and motion decisions token-based. Avoid a one-off wizard visual language.
- Preserve RTL/LTR through logical properties and inherited direction. Test long Persian labels and narrow widths.
- A dialog needs managed focus and keyboard semantics; prefer the WordPress Modal primitive over a hand-built dialog wrapper.
- WordPress Modal renders through a portal outside the admin app root. Keep wizard selectors globally namespaced to the wizard classes rather than relying on an admin-root ancestor selector; the stylesheet itself must still be enqueued only on the plugin admin page.
- Respect reduced-motion preferences and keep progress feedback available to assistive technology.

## Validation
- Update plugin hook-registration tests whenever adding a new WordPress lifecycle or admin hook.
- Add both client step-contract tests and PHP lifecycle tests. Verify fresh install, existing install, and non-destructive reactivation separately.
- Localization is a CI gate: every new extracted string must have an exact source reference and Persian translation in the canonical PO catalog; keep the compiled MO and generated Jed assets synchronized.
- The CI workflow has independent JavaScript, WordPress/PHP, and localization jobs. A passing build or Jest suite does not imply the remaining jobs passed.
