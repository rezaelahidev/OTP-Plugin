# M24.6 — Existing Styles integration for the authentication landing page

## Ownership and precedence

The existing **Styles** settings remain the only source of truth for authentication form appearance. The landing-page template owns only the outer page-content layout. It does not add settings, rewrite saved values, or change the shared renderer's existing precedence.

| Existing setting | Applied to | Landing-shell behavior |
|---|---|---|
| Background, text, accent, and border colors | Form surface, text, actions, and fields | Does not recolor the shell background |
| Border radius | Form and its controls through renderer CSS variables | No shell radius setting |
| Form width (`content_width`) | Form width, capped by available content width | Shell content region is independently centered and capped at 1120px |
| Field spacing and base font size | Form fields and typography | No shell spacing or typography setting |
| Form alignment | Existing renderer classes remain available | The shell centers the page-content region; it does not target or override form alignment |
| Logo, site name, copyright, terms page | Existing shared renderer output | No duplicate shell branding |

The shared `AuthenticationFormRenderer` continues to read the saved `styles` values and emit its validated CSS custom properties. Existing embed attributes retain their established per-instance-over-site-wide precedence. The landing page uses the same renderer; it does not introduce a second style resolver.

## Layout contract

- The template-owned `.mp-otp-authentication-page__main` wrapper is the layout boundary for the entire page content and breaks out of a block theme's constrained site-content width to span the viewport.
- The main wrapper uses a responsive minimum viewport height and flex alignment to center its content horizontally and vertically.
- The inner `.mp-otp-authentication-page__content` region is centered with a maximum width of 1120px and a fluid width on smaller viewports.
- Layout applies to the whole page content, regardless of whether it contains a Gutenberg block, Elementor widget, shortcode output, or a combination of content blocks.
- The shell stylesheet must not select `.mp-otp-auth` or depend on any renderer-specific class or markup. Embedded forms and third-party wrappers retain their own width, alignment, and appearance rules.
- The shell maintains visible breathing room: at least 40px on desktop/tablet and 32px on narrow mobile screens.
- No fixed height or absolute positioning is used for the content region. If content is taller than the viewport, the main wrapper grows naturally and the document remains scrollable.
- Desktop, tablet, and narrow mobile viewports must not create horizontal page overflow. RTL and LTR content use the same centered outer layout; text direction remains content-controlled.
- Shell background and viewport spacing belong to the theme-independent template, not the Styles tab. No new user-facing style controls are introduced.

## Theme isolation and stylesheet delivery

- All layout selectors are scoped to the unique template-owned main wrapper, so loading the small stylesheet on frontend requests does not change ordinary theme pages. A `:has()`-scoped body reset removes browser-default body margins only when that wrapper exists.
- Stylesheet delivery does not depend on resolving the selected block-template identifier from page-template post meta. This avoids missing shell styles when WordPress block-theme/editor contexts expose the assignment differently.
- The shell does not change the document's normal content flow, impose a fixed-height card, or clip overflowing content.
- Existing visible focus indicators remain available for keyboard users. No shell animation is introduced; existing form animations continue to honor `prefers-reduced-motion`.

## Regression coverage

- PHPUnit source-contract assertions verify that the shell centers the template-owned content wrapper, uses responsive minimum viewport height and spacing, and contains no renderer-specific selectors, absolute positioning, or fixed viewport height.
- Playwright browser tests load the actual shell stylesheet, simulate competing theme rules, and verify generic Gutenberg-, Elementor-, and shortcode-like content is centered across desktop, tablet, and mobile widths (including 320px).
- Browser coverage verifies tall third-party content grows the page and remains scrollable instead of being clipped or overlaid.
- Keyboard focus visibility remains covered with reduced motion enabled.
- Existing renderer tests continue to verify that saved Styles values become the expected form CSS custom properties.

## Validation status

The focused PHPUnit and Playwright tests must be run in the repository environment before release. Do not infer runtime results from source inspection. CI is intentionally not run as part of this workflow.
