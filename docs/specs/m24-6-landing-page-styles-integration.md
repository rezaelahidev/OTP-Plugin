# M24.6 — Existing Styles integration for the authentication landing page

## Ownership and precedence

The existing **Styles** settings remain the only source of truth for authentication form appearance. The landing-page template owns only the outer page-content layout. It does not add settings, rewrite saved values, or change the shared renderer's existing precedence.

| Existing setting | Applied to | Landing-shell behavior |
|---|---|---|
| Background, text, accent, and border colors | Form surface, text, actions, and fields | Does not recolor the shell background |
| Border radius | Form and its controls through renderer CSS variables | No shell radius setting |
| Form width (`content_width`) | Form width, capped by available content width | Template content area is independently centered and capped at 1120px |
| Field spacing and base font size | Form fields and typography | No shell spacing or typography setting |
| Form alignment | Existing renderer classes remain available | The template centers the content emitted by WordPress without overriding renderer-specific settings |
| Logo, site name, copyright, terms page | Existing shared renderer output | No duplicate shell branding |

The shared `AuthenticationFormRenderer` continues to read the saved `styles` values and emit its validated CSS custom properties. Existing embed attributes retain their established per-instance-over-site-wide precedence. The landing page uses the same renderer; it does not introduce a second style resolver.

## Actual template structure

- The classic PHP template renders page content once inside `.mp-otp-authentication-page__content > .mp-otp-authentication-page__article`.
- The block template renders one `core/post-content` block inside `.mp-otp-authentication-page__content`. WordPress outputs the content boundary as `.wp-block-post-content`, which may also receive `.is-layout-constrained` and theme-defined content-size rules.
- The block template's outer Group is registered with the native `align: full` attribute. The shell CSS also provides a scoped viewport breakout so the layout does not depend on a theme's optional wide-alignment styling.
- The CSS centers the actual content boundary used by each adapter: the classic article or the block theme's post-content wrapper. Direct content items are centered as a group, regardless of whether they are Gutenberg blocks, Elementor output, shortcode output, or a mixture.
- Block-theme constrained-layout rules are explicitly overridden only inside the plugin-owned post-content wrapper. Theme `contentSize` must not silently constrain the authentication content to a narrower width than the template's own 1120px region.
- The shell stylesheet must not select `.mp-otp-auth` or depend on any authentication renderer class or markup.

## Layout contract

- The template-owned main wrapper spans the viewport and uses a responsive minimum viewport height with grid centering.
- The inner content region is centered with a maximum width of 1120px and a fluid width on smaller viewports.
- The content wrapper is centered horizontally and vertically within the main wrapper. The template supplies visible breathing room: at least 40px on desktop/tablet and 32px on narrow mobile screens.
- No fixed height or absolute positioning is used for the content region. If content is taller than the viewport, the main wrapper grows naturally and the document remains scrollable.
- RTL and LTR content use the same centered outer layout; text direction remains controlled by WordPress and the embedded content.
- Body and block-theme root spacing is reset only when the unique landing-page main wrapper is present. Ordinary theme pages are unaffected.
- Shell background and viewport spacing belong to the theme-independent template, not the Styles tab. No new user-facing style controls are introduced.

## Stylesheet delivery

- The shell stylesheet is enqueued on frontend requests because WordPress block-template identifiers and page-template metadata are not a reliable presentation-time gate across all block-theme contexts.
- All rules are scoped to the unique plugin-owned main wrapper or to its containing body/site wrapper through `:has()`. Loading the small stylesheet elsewhere does not alter ordinary pages.
- The classic template and block template share the same shell CSS while retaining their actual, different WordPress content wrappers.

## Regression coverage

- PHPUnit source-contract assertions verify the registered block template uses full alignment and that CSS addresses the actual classic article and block post-content wrappers, including WordPress constrained-layout output.
- Playwright browser tests model the real block-template DOM (`.wp-site-blocks`, `.alignfull`, `.wp-block-post-content.is-layout-constrained`) with representative theme content-size and root-padding rules. They verify viewport breakout and centering for Gutenberg-, Elementor-, and shortcode-shaped content at desktop, tablet, and mobile widths.
- A classic-template browser test verifies article content centering and natural document growth for tall content.
- Keyboard focus visibility remains covered with reduced motion enabled.
- Existing renderer tests continue to verify that saved Styles values become the expected form CSS custom properties.

## Validation status

The focused PHPUnit and Playwright tests must be run in the repository environment before release. Do not infer runtime results from source inspection. CI is intentionally not run as part of this workflow.
