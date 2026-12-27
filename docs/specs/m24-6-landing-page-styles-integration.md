# M24.6 — Existing Styles integration for the authentication landing page

## Ownership and precedence

The existing **Styles** settings remain the only source of truth for authentication form appearance. The landing-page shell does not add settings, rewrite saved values, or change the shared renderer's existing precedence.

| Existing setting | Applied to | Landing-shell behavior |
|---|---|---|
| Background, text, accent, and border colors | Form surface, text, actions, and fields | Does not recolor the shell background |
| Border radius | Form and its controls through renderer CSS variables | No shell radius setting |
| Form width (`content_width`) | Form width, capped by available content width | Shell content region remains independently centered and capped at 1120px |
| Field spacing and base font size | Form fields and typography | No shell spacing or typography setting |
| Form alignment | Existing renderer classes remain available | The landing-page shell intentionally centers the authentication form, overriding left/right form alignment margins only on this page |
| Logo, site name, copyright, terms page | Existing shared renderer output | No duplicate shell branding |

The shared `AuthenticationFormRenderer` continues to read the saved `styles` values and emit its validated CSS custom properties. Existing embed attributes retain their established per-instance-over-site-wide precedence. The landing page uses the same renderer; it does not introduce a second style resolver.

## Layout contract

- The outer plugin-owned shell remains centered in the viewport, with a responsive content region capped at 1120px.
- The shell maintains visible breathing room above the form: at least 40px on desktop/tablet and 32px on narrow mobile screens. Vertical centering remains in effect, and the shell retains bottom spacing.
- The authentication form is horizontally centered and anchored to the bottom edge of the main wrapper using `position: absolute`, `top: 100%`, and `transform: translateY(-100%)`. This leaves the available vertical space above the form rather than vertically centering it.
- The form keeps the existing unified default width (34rem), separate-form default width (64rem), or the configured `--mp-otp-width` value. All variants are capped by the available content width.
- The shell must not force every form to `width: 100%`; it preserves the renderer's configured/default width while centering the form with automatic inline margins.
- Desktop, tablet, and narrow mobile viewports must not create horizontal page overflow. The form may shrink to the available inline size without clipping controls.
- RTL and LTR documents use the same centered shell. Text direction and internal form content remain renderer-controlled; the form container itself is centered regardless of its saved left/right alignment setting.
- Shell background and viewport spacing are part of the theme-independent shell, not the Styles tab. No new user-facing style controls are introduced.

## Theme isolation and accessibility

- All shell selectors remain scoped to `.mp-otp-authentication-page`.
- The shell's critical layout declarations outrank common theme rules, while form width is explicitly constrained using the renderer's existing CSS custom property and mode-specific defaults.
- The main wrapper remains at least viewport-height. The absolutely positioned form is aligned to its bottom edge; content taller than the viewport must remain scrollable and must not be clipped.
- Existing visible focus indicators remain available for keyboard users. No shell animation is introduced; existing form animations continue to honor `prefers-reduced-motion`.
- Layout uses centered alignment and responsive inline sizing; no fixed-height card or fixed-width form is introduced. If the form/content is taller than the viewport, the page grows and scrolls rather than clipping or forcing vertical centering into a constrained height.

## Regression coverage

- PHPUnit source-contract assertions verify that the shell preserves both unified and separate form-width contracts and does not apply the former full-width override.
- Playwright browser tests load the actual shell and form stylesheets, simulate competing theme rules, and verify configured widths, horizontal centering, bottom-edge anchoring, and the available space above the form, minimum viewport height, and horizontal overflow at desktop, tablet, and mobile widths (including 320px).
- Browser coverage includes RTL and LTR form roots and keyboard focus visibility with reduced motion enabled.
- Existing renderer tests continue to verify that saved Styles values become the expected form CSS custom properties.

## Validation status

The focused PHPUnit and Playwright tests must be run in the repository environment before release. Do not infer runtime results from source inspection. CI is intentionally not run as part of this workflow.
