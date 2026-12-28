# M24.6 — Landing-page integration with existing Styles settings

## Status

Implementation for [issue #178](https://github.com/rezaelahidev/OTP-Plugin/issues/178), reimplemented from the current `main` baseline. This specification supersedes the abandoned implementation notes from the unmerged PR #184.

## Ownership

- `AuthenticationFormRenderer::resolve_presentation()` remains the only resolver for saved site-wide Styles values and per-block/shortcode overrides.
- `assets/css/authentication-form.css` owns the authentication form's presentation width and alignment:
  - Unified form default: `34rem`.
  - Separate login/registration default: `64rem`.
  - A configured `content_width` is exposed through `--mp-otp-width` and remains capped by the available width.
  - The `mp-otp-auth--align-*` classes own form alignment.
- `assets/css/authentication-landing-page.css` owns only the outer page shell, its responsive spacing, and the plugin-owned content boundary. It must not set the form's width or margins.
- No new admin settings or duplicate style controls are introduced.

## Layout contract

- The plugin-owned main region fills at least the viewport height and centers the content horizontally and vertically.
- The content region is capped at 1120px and shrinks to the available viewport width.
- The block theme's `.wp-block-post-content` wrapper cannot impose a narrower theme `contentSize` on this plugin-owned landing page.
- The shell must not force `.mp-otp-auth` to `width: 100%` or overwrite its margins. Saved form width and alignment must continue to work.
- RTL and LTR use the document direction and CSS logical properties. Mobile layouts must not create horizontal body overflow.
- Theme compatibility rules are scoped to `body.mp-otp-authentication-page` and its plugin-owned descendants. Ordinary pages and global theme styles are not reset.
- Focus visibility and reduced-motion behavior remain owned by the shared authentication form stylesheet.

## Acceptance traceability

| Requirement | Evidence |
|---|---|
| Existing Styles remain the source of truth | Existing renderer resolves saved `styles.content_width` and `styles.alignment`; browser fixture uses saved width 720px. |
| No duplicate style settings | No settings schema or admin controls are added. |
| Unified and separate widths remain intact | Existing form stylesheet defaults remain 34rem and 64rem; PHPUnit source-contract assertions cover both. |
| Shell centers the content without overriding form width/alignment | Shell stylesheet no longer assigns width or margins to `.mp-otp-auth`; browser test checks computed width and centering. |
| Block-theme content width does not constrain the landing page | Scoped rule normalizes only the plugin page's `.wp-block-post-content`; browser test injects representative constrained theme CSS. |
| RTL/LTR and responsive layouts | Browser coverage at 1440, 768, 390, 360, and 320px in both directions. |
| No horizontal body overflow | Browser assertions compare document scroll width and viewport width. |
| Focus and reduced motion | Existing shared form focus and reduced-motion rules are preserved; no shell animation is introduced. |
| No theme leakage | Shell stylesheet selectors remain rooted at `body.mp-otp-authentication-page`. |

## Validation status

- Automated tests are added but have not been executed as part of this implementation.
- PHP lint, Playwright, PHPUnit, and CI results are not claimed.
- CI is intentionally not run under the repository workflow.
- Live visual confirmation in both classic and block themes remains a manual verification item; the current wp-env browser fixture covers the active block theme.
