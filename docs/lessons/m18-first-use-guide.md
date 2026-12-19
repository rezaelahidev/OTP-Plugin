# M18 First-use Usage Guide Lessons

## Product intent
- Confirm whether the requested experience is a setup/configuration wizard or an informational usage guide before choosing architecture. Do not infer configuration work from the phrase "onboarding".
- A usage guide must explain existing product behavior and must not mutate business settings, credentials, provider state, or authentication policy.
- Keep the guide concise. Use separate pages only for distinct user learning goals: the form behavior demonstration and frontend placement instructions.

## Activation lifecycle
- Activation hooks run in the context of the user who activates the plugin. Store one-time redirect intent per user rather than globally so a different administrator is never redirected.
- The activation callback is registered before the settings activation callback so a missing settings option can identify a genuinely fresh installation.
- Consume a pending redirect marker before redirecting; use a fixed local destination and `wp_safe_redirect()`.
- Do not launch the guide on ordinary settings visits, upgrades while active, or reactivation of an existing installation.
- Do not use a persistent setup-progress state machine for a short informational guide.

## WordPress-native UI
- Prefer the native `@wordpress/components` `Guide` component used by the editor welcome experience.
- Use the documented `pages` prop with page objects rather than a custom Modal/stepper or deprecated child composition.
- Let WordPress own guide navigation, dialog focus management, keyboard behavior, and finish/dismiss behavior.
- Keep custom CSS limited to guide page content; do not replace the native Guide layout or interaction model.

## Design and accessibility
- Follow the MeliPayamak UI Kit for plugin-owned content, but preserve native WordPress Guide presentation and semantics.
- Use existing tokens, logical CSS properties, Persian localization, RTL/LTR support, and reduced-motion behavior for any custom demonstration.
- An animated preview must be illustrative only, use synthetic data, and never call authentication REST endpoints or send SMS.
- Test the actual Guide dialog and its inner content; checking only that a dialog node exists is insufficient.

## Validation
- Cover fresh activation, existing installation, one-time redirect consumption, manual reopen, and non-destructive guide interactions.
- Update plugin hook-registration tests whenever adding/removing WordPress hooks.
- Keep PHP, Jest, browser, and localization gates independent; a passing build does not imply the remaining jobs passed.
- Synchronize POT, Persian PO/MO, and Jed catalogs whenever translatable source strings change.

## Basic-template guide preview (M18.2)
- Derive the preview from the normalized settings already available to the admin app; do not create a second source of authentication policy.
- Mirror the renderer's unified-versus-separate form rule: custom registration fields are what cause separate Login/Create account tabs.
- Mirror the active verification mode and configured OTP length. A password-only site must not be shown an OTP verification screen.
- Keep the preview decorative and inert. A visually realistic preview must not contain a real form or controls that can submit, and must never call authentication routes.
- Use masked synthetic examples only. Do not read or expose actual users, saved credentials, phone numbers, or OTP values.
- Use CSS keyframes for a short looping explanation; honor reduced motion with a stable phone-entry frame and a text alternative for assistive technology.
- Keep the welcome preview visually Basic even if a different site-wide template is selected: the guide demonstrates the safe default, not the site's current styling overrides.
- Synchronize POT, PO/MO, and the build Jed catalog; the admin bundle is the source for guide strings in the build/index.js Jed file.

## M18.3 — Frontend placement guidance

- The guide must document the real interfaces from source: block name `melipayamak-otp/authentication` in `blocks/authentication/block.json` and shortcode `[melipayamak_otp_auth]` in the frontend controller.
- A shortcode copy control must remain keyboard-operable and provide an `aria-live` result; keep the shortcode itself visible/selectable if copying is unavailable.
- Use a small, decorative block-inserter illustration with equivalent screen-reader text rather than pretending the guide contains a live Gutenberg editor.
- Keep site-wide Styles settings separate from per-block overrides: block attributes can override the template or visual options for one block, while empty values inherit site-wide settings. Do not imply that embedding changes authentication or security policy.
- Link to the real Styles tab through the admin shell's existing tab navigation; close the guide before changing tabs.
- Verify guide identifiers against registered metadata and shortcode registration in tests so documentation cannot silently drift from the implementation.


## M18.4 — Navigation, dismissal, and revisit
- The activation marker is already the minimum persistent state: it is scoped to the activating user and deleted before redirect. Do not add a second dismissed/completed flag when the guide never auto-opens again after that one-time redirect.
- Keep the native WordPress Guide mounted only while visible. Unmounting on dismissal naturally resets its page index; manual reopening therefore starts at the welcome page without custom page-index state.
- Test the complete close/reopen journey in a browser, including native Escape handling and focus restoration to the persistent Usage guide trigger.
- Assert guide interactions do not issue settings-save requests and leave the normalized settings bootstrap unchanged.
- Treat the Styles navigation action separately from guide completion: close first, then activate the existing Styles tab without mutating its values.

## M18.5 — Integration verification
- Verify the lifecycle at the layer that owns it: activation/one-time user marker in PHPUnit, native dialog and focus behavior in Playwright, preview policy and copy behavior in Jest.
- A manually constructed `guide=1` URL is useful for UI tests but does not replace activation lifecycle tests. Keep fresh-install and existing-installation assertions in the WordPress integration suite.
- Compare the settings bootstrap before and after the guide journey and watch for settings-save, authentication, and provider requests. The guide is read-only and informational.
- Keep README and milestone specifications aligned with the actual merged block, shortcode, native Guide behavior, and activation lifecycle.
- A disabled GitHub Actions workflow is a release blocker, not a passing CI result.
