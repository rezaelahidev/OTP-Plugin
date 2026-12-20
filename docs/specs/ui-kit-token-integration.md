# M20.1 — UI Kit Audit and Integration Architecture

## Status

Audit complete; implementation architecture proposed for M20.2–M20.5. This document records the source-level baseline and the constraints that subsequent token-alignment work must preserve.

- OTP-Plugin baseline: `main` at audit time; dedicated implementation branch: `feat/m20-1-ui-kit-audit`.
- UI Kit source: `rezaelahidev/melipayamak-ui-kit`, `main`.
- Canonical token sources: `tokens/tokens.json` and `styles/tokens.css`.
- Component stylesheet reviewed: `styles/components.css`.
- No UI Kit files are modified by this milestone.

## 1. Audit conclusion

The UI Kit is the canonical source for shared brand colors, neutral colors, typography, spacing, radii, shadows, layout dimensions, breakpoints, and motion values. OTP-Plugin currently duplicates a subset of those values in `assets/css/admin.css`.

The UI Kit's `styles/components.css` is a website-level stylesheet, not a token-only stylesheet. It includes global element selectors (`*`, `html`, `body`, headings, buttons, inputs, links, images, SVG, and focus styles) plus site-specific component classes. It must **not** be enqueued in WordPress admin, Gutenberg, or Elementor. Doing so could override WordPress/editor/theme styles and alter layouts outside the plugin.

The recommended integration is therefore token-only:
1. Treat `tokens/tokens.json` and `styles/tokens.css` in the UI Kit as the source of truth.
2. Provide OTP-Plugin with a small, versioned, generated token snapshot for standalone plugin distribution. The snapshot is a build/distribution artifact, not a separately maintained token source.
3. Scope the consumed `--mp-*` variables to the OTP admin application root and expose existing `--otp-*` names as aliases during the migration. This avoids an unnecessary selector/layout rewrite and prevents token variables leaking into unrelated WordPress admin surfaces.
4. Keep OTP-specific semantic and WordPress-shell values only where the UI Kit has no equivalent. Record those gaps rather than fabricating UI Kit tokens.
5. Never import or copy UI Kit component implementations into OTP-Plugin.

The UI Kit currently has no `package.json`, published package, or build step. Its README documents direct CSS inclusion for standalone HTML pages, which is not an appropriate runtime integration for a distributable WordPress plugin. Do not fetch tokens remotely at runtime, add a runtime network dependency, or rely on a Git submodule being present in a plugin ZIP.

## 2. Canonical token inventory

The following groups exist in `tokens/tokens.json` and are represented in `styles/tokens.css`.

| Group | Available values | Intended use |
|---|---|---|
| Brand colors | brand 50, 100, 500, 600; gradient start/end | Shared brand emphasis and brand surfaces |
| Neutral colors | 0, 50, 75, 100, 200, 300, 400, 500, 700, 900 | Surfaces, borders, secondary text, headings |
| Accent colors | blue, red, orange, aqua, violet | Existing named accent colors; semantic meaning must be assessed before mapping |
| Code colors | background, foreground, comment, string, number, keyword | Code samples only |
| Font families | sans, mono | Shared typography |
| Font weights | 300, 400, 500, 700 | Present in `tokens.json`; `styles/tokens.css` does not export CSS custom properties for these values. Keep existing numeric `font-weight` declarations unchanged unless a generated JSON adapter is explicitly approved. |
| Font sizes | xs, sm, body, md, lg, h3, h2, h1, display, apiTitle | Shared type scale |
| Line heights | tight 1.5, heading 1.7, body 2 | Present in `tokens.json`; `styles/tokens.css` does not export CSS custom properties for these values. Keep existing `line-height` declarations unchanged. |
| Spacing | 0 and 1–12 (4, 8, 12, 15, 20, 25, 30, 40, 50, 60, 80, 120px) | Shared spacing scale |
| Radius | input 3px, card 5px, pill 50px, circle 999px | Shared shape scale |
| Shadows | button, card, cardHover, floating | Shared elevation |
| Layout | container max/padding, columns, gutter, API sidebar/topbar | Website layout; generally not applicable to plugin shell geometry |
| Breakpoints | sm 768, md 992, lg 1200, table 1024, navigation 1151px | Shared responsive references; preserve WordPress-specific breakpoints where behavior differs |
| Motion | fast 150ms, normal 200ms, accordion 500ms, ease, expressive | Shared transition timing/easing |

The UI Kit's `AI-HANDOFF.md` also says not to invent colors, typography, spacing, radius, or shadows outside its palette, and to document a gap when the required pattern is absent. This rule applies to shared visual tokens; WordPress-specific states and shell geometry still need to respect WordPress conventions.

## 3. Existing OTP-Plugin token mapping

The current admin token declarations are at the top of `assets/css/admin.css`. The table distinguishes direct matches from values that must remain plugin-specific.

| Existing OTP token/value | UI Kit equivalent | Audit decision |
|---|---|---|
| `--otp-brand-50` = `#f3fbf4` | `--mp-brand-50` | Direct alias |
| `--otp-brand-100` = `#ecf7e8` | `--mp-brand-100` | Direct alias |
| `--otp-brand-500` = `#6ac847` | `--mp-brand-500` | Direct alias |
| `--otp-brand-600` = `#5ebe56` | `--mp-brand-600` | Direct alias |
| `--otp-orange` = `#ffb931` fallback | `--mp-orange` | Direct alias |
| `--otp-neutral-0/50/75/200/300/400/500/700/900` | Same-numbered `--mp-neutral-*` | Direct aliases |
| `--otp-danger-500` = `#ff5e5e` | `--mp-red` | Value match; map only the 500 semantic state |
| `--otp-code-bg` = `#3b4354` | `--mp-code-bg` | Direct alias where code UI is in scope |
| `--otp-space-1..7` | `--mp-space-1..7` | Direct aliases |
| `--otp-radius-pill` = 50px | `--mp-radius-pill` | Direct alias |
| `--otp-shadow-button` | `--mp-shadow-button` | Direct value match |
| `--otp-radius-card` = 3px | UI Kit input 3px / card 5px | Do not blindly map: inspect each usage; controls and cards have different intended radii |
| `--otp-shadow-card` = `0 5px 18px rgba(22,34,51,.04)` | UI Kit card shadow differs | Replace only if the existing surface is semantically the same standard card and baseline review approves the visual delta |
| `--otp-orange-hover` | No hover-specific token | Keep as an explicit plugin state only if required; do not add a UI Kit token |
| `--otp-danger-50..400, 600..900` | Only `--mp-red` exists | No full semantic danger scale; preserve only required plugin states and document the gap |
| `--otp-sidebar-*` | No matching dark WordPress navigation tokens | Keep plugin/WordPress-specific |
| `--otp-font-sans` | `--mp-font-sans` | Typography family has a conceptual equivalent; preserve the currently enqueued plugin font-face and verify font-family compatibility/licensing before changing it |
| Hardcoded type sizes/weights/line heights | UI Kit font scale, weights, line heights | Map only direct semantic matches; do not change heading sizes or layout as part of token adoption |
| Hardcoded `150ms`, `200ms`, `ease-in-out` | `--mp-fast`, `--mp-normal`, `--mp-ease` | Direct motion-token candidates |

### Explicit token gaps

- No semantic success, warning, info, or complete danger palette is defined. The red accent is not by itself a complete semantic state system.
- No WordPress admin/sidebar palette is defined.
- No dedicated focus-ring token is defined; the blue focus treatment currently used in parts of the admin UI is WordPress-native and should remain accessible.
- No generic card-border token or plugin-specific shadow is defined.
- The UI Kit's website container, API sidebar/topbar, and 12-column layout tokens do not describe the existing full-screen plugin admin shell.
- Breakpoint values are references, not permission to replace WordPress admin's own responsive thresholds.

## 4. In-scope and out-of-scope UI surfaces

| Surface | M20 scope | Boundary |
|---|---|---|
| WordPress plugin admin React app (`#otp-plugin-admin-app`) | In scope for M20.2/M20.3 | Preserve shell, navigation, panel/card arrangement, control order, and all behavior |
| Other plugin-owned admin UI rendered on the plugin settings screen | In scope only where its CSS is owned by OTP-Plugin | Keep selectors scoped to the plugin root |
| Gutenberg authentication block inspector | In scope for M20.5 token audit/alignment | Preserve native Gutenberg components, control order, saved attributes, and behavior; do not style the rendered authentication form |
| Elementor widget editor controls | In scope for M20.5 token audit/alignment | Preserve native Elementor controls, panel structure, settings, and behavior |
| Gutenberg/Elementor server-rendered preview | Out of scope | Preview represents the frontend authentication form; do not change its styles or markup |
| Frontend authentication form, shortcode, block output, templates, and authentication interactions | Explicitly out of scope | No visual, CSS, markup, behavior, or token changes |
| UI Kit `styles/components.css` | Out of scope as an imported stylesheet | Never enqueue/import globally into WordPress or builder contexts |
| WordPress core admin/editor and third-party theme/plugin UI | Out of scope | No global selectors or style leakage |

### Surface-specific source baseline

- Admin asset lifecycle: `includes/Admin/Assets.php` enqueues the built admin stylesheet only on `toplevel_page_melipayamak-otp` and only for users with `manage_options`. The source entry `src/admin/index.tsx` imports `assets/css/admin.css`; the WordPress scripts build emits `build/index.css` and the RTL replacement.
- Admin styles: `assets/css/admin.css` owns the full-screen root, sidebar, tab navigation, main content, cards, fields, switches, notices, modals, and responsive behavior. Its root token block is currently global `:root`; the later alignment must scope consumed tokens and keep plugin selectors inside `#otp-plugin-admin-app`. The `.otp-tab-panel` selectors are an existing exception that must be scoped as part of token work without changing their appearance.
- Gutenberg: `blocks/authentication/index.js` uses native `InspectorControls`, `PanelBody`, `SelectControl`, `TextControl`, `RangeControl`, `ColorPalette`, and `Button`. The editor stylesheet `blocks/authentication/editor.css` only makes the preview inert/presentational. `block.json` also loads `assets/css/authentication-form.css` for the preview; that file is excluded.
- Elementor: `includes/Frontend/ElementorAuthenticationWidget.php` registers native Elementor content/style controls. It does not currently register a plugin-owned editor stylesheet for those controls. Its style/script dependencies are the frontend authentication form assets and are excluded from this milestone.
- Shared embed contract: `docs/specs/authentication-embeds.md` defines the common renderer and explicitly treats editor previews as inert. It is the behavior boundary for Gutenberg/Elementor.

## 5. Minimal integration architecture

### Distribution artifact

The WordPress plugin must remain installable without a sibling checkout, network request, or developer-only Git submodule. The UI Kit repository currently has no package manifest or published token package. Therefore M20.2 should use a **generated, token-only snapshot** from the canonical UI Kit CSS/JSON source, checked into OTP-Plugin as a distribution artifact with its source repository and source revision recorded.

The snapshot must:
- Contain only the UI Kit custom-property declarations needed by the plugin; exclude `@font-face` and all component/element selectors.
- Be generated from the UI Kit source, not manually edited in OTP-Plugin.
- Use plugin-owned root selectors (not a global `:root`) for admin-only tokens. Include explicitly named plugin modal portal roots when those portals render outside the admin app DOM.
- Record the upstream UI Kit commit SHA and source file in a small header/metadata comment.
- Be refreshable deterministically when the UI Kit changes. A later automation/CI check may compare generated output to the pinned source revision; do not add a new build dependency unless existing project tooling can perform the check simply.
- Never bundle or redistribute additional font files as part of this token snapshot.

### Runtime loading and aliases

- Enqueue the token snapshot only on the plugin admin page, before the built admin stylesheet, using the existing `Assets` class and page/capability guards.
- Keep token variables scoped under `#otp-plugin-admin-app` and explicitly named plugin-owned portal roots; never expose them on generic WordPress modal or document selectors.
- Initially preserve `--otp-*` names as aliases to matching `--mp-*` values. This minimizes churn and allows the CSS selectors/layout to remain unchanged.
- For unmatched OTP-specific variables, retain their explicit definitions and add a comment explaining why the UI Kit has no equivalent.
- Do not load `styles/components.css`, do not add remote CSS/font requests, and do not enqueue the token file on unrelated admin screens or frontend pages.

### Font boundary

The UI Kit declares IRANSans and includes its own `@font-face` definitions. OTP-Plugin already has a separately named IRANSans font-face in `assets/css/fonts.css`, conditionally loaded for Persian locales. Do not load a second global font-face or change the current font assets/family during token alignment. The UI Kit README warns that font redistribution rights need confirmation; this milestone does not resolve or expand that licensing question.

## 6. Layout and behavior invariants

The following are invariants for M20.2–M20.7:
- Preserve the current admin shell geometry and visual structure, including the native WordPress admin bar, dark navigation rail, main canvas, panel/card arrangement, and responsive navigation behavior.
- Do not redesign, reorder, rename, or remove settings tabs, cards, fields, actions, or controls.
- Do not change control values, labels, validation, settings persistence, REST requests, permissions, capability checks, or authentication behavior.
- Do not change the frontend authentication form, its templates, CSS, markup, renderer, or editor preview.
- Do not change Gutenberg/Elementor saved settings, editor control order, native component types, or editor interaction patterns.
- Keep all plugin-owned admin/editor selectors scoped; do not style generic `body`, `html`, headings, buttons, inputs, links, or generic WordPress component classes globally.
- Preserve LTR/RTL behavior, keyboard focus visibility, reduced-motion behavior where present, and existing mobile breakpoints unless a later approved issue explicitly requires a correction.

## 7. Baseline and verification references

The baseline is source-level and tied to the current repository implementation. The prior admin-shell specification records the approved shell geometry and historical browser checks at desktop, tablet, and mobile widths.

- Admin shell specification and prior acceptance evidence: `docs/specs/admin-shell.md`, especially AC-001, AC-004, AC-005, and AC-007.
- Admin implementation: `assets/css/admin.css`, `src/admin/index.tsx`, `src/admin/components/AdminShell.tsx`, and `includes/Admin/Assets.php`.
- Builder behavior and preview contract: `docs/specs/authentication-embeds.md`, `blocks/authentication/index.js`, `blocks/authentication/editor.css`, `blocks/authentication/block.json`, and `includes/Frontend/ElementorAuthenticationWidget.php`.
- Canonical token references: UI Kit `tokens/tokens.json`, `styles/tokens.css`, `styles/components.css`, `README.md`, and `AI-HANDOFF.md`.

No current screenshot artifact was found in the repository during this audit. M20.3/M20.6 should capture before/after screenshots in the same WordPress environment and viewport sizes when browser verification is available; screenshots must not be presented as historical evidence until actually captured.

## 8. Codex / Melipayamak Agents handoff

Use the repository's existing `AGENTS.md` and the external Melipayamak Agents workflow as the authoritative agent process. Do not add a second generic Codex instruction file or copy the agent system into OTP-Plugin.

For M20 work, Codex should read this specification plus the applicable issue and existing agent instructions before editing. The issue acceptance criteria and this document's scope boundaries take precedence over speculative redesign suggestions. Codex must:
- Work only on the approved issue branch and keep changes isolated to its scope.
- Treat UI Kit source files as read-only.
- Report any missing token as a documented gap; do not invent a replacement.
- Preserve the admin shell and authentication embed contracts.
- Show a concise token mapping and changed-file plan before implementation where the workflow requires approval.
- Verify that token styles load only on the intended screen/editor context and do not leak to frontend or unrelated WordPress/editor surfaces.
- Report tests/browser checks actually run; do not claim unrun checks passed.

This section supplements the existing agent workflow for this milestone; it does not replace role selection, approval gates, review, or quality-gate requirements.

## 9. M20.1 acceptance summary

- [x] Actual UI Kit token JSON and CSS inspected.
- [x] Global component stylesheet inspected and excluded from plugin integration.
- [x] Existing admin, Gutenberg, and Elementor surfaces inventoried.
- [x] Direct token matches and non-equivalent plugin-specific values documented.
- [x] Minimal standalone-plugin integration architecture proposed.
- [x] Layout, behavior, authentication UI, and editor-preview boundaries recorded.
- [x] Existing Codex/agent guidance reviewed; no duplicate generic instruction file required.
- [ ] Runtime screenshot baseline captured in the current environment (not available in this audit; defer to browser verification).


## 10. M20.2 implementation record

Implemented on `feat/m20-2-shared-design-tokens`.

- Added `assets/css/ui-kit-tokens.css`, a generated snapshot of the canonical UI Kit `styles/tokens.css` declarations, pinned to upstream commit `d48008a69cdb6a8ff341f9e2ac0a88665e0b17f4`. Its variables are scoped to the admin app and the plugin's explicitly classed plugin modal portals, never to generic WordPress modal selectors.
- Added `scripts/generate-ui-kit-tokens.mjs` so the snapshot can be regenerated from a local UI Kit checkout without adding a runtime dependency or copying component styles. The generator extracts only `--mp-*` declarations from the source `:root` block and scopes them to `#otp-plugin-admin-app` plus explicitly classed logs and reset modal portal roots.
- Enqueued the snapshot only on the plugin admin page, behind the existing page-hook and `manage_options` checks, and made it a stylesheet dependency of the admin bundle.
- Replaced duplicated shared color, spacing, radius, and button-shadow values in the admin token block with aliases to the generated `--mp-*` values. Existing `--otp-*` consumers remain intact.
- Scoped the admin font-family custom property in `assets/css/fonts.css` to the plugin root and explicitly classed logs and reset modal portal roots. The existing locally bundled font-face definitions and locale-specific loading remain unchanged.
- Kept the current 3px control radius, card shadow, dark WordPress navigation colors, orange hover state, and non-500 danger shades as plugin-specific values because replacing them would either change the current appearance or invent unsupported semantic tokens.
- Added the generated stylesheet to the CSS lint target.

Regeneration command (from the OTP-Plugin repository root, with the UI Kit checked out locally):

```sh
node scripts/generate-ui-kit-tokens.mjs ../melipayamak-ui-kit/styles/tokens.css d48008a69cdb6a8ff341f9e2ac0a88665e0b17f4
```

The token snapshot is intentionally independent of font assets and `styles/components.css`. It must be refreshed when the pinned upstream token source changes. The plugin does not fetch the UI Kit at runtime.

### M20.2 verification status

- [x] Generated snapshot contains only UI Kit custom properties and uses plugin-owned admin/modal root selectors.
- [x] Snapshot records the exact upstream source revision.
- [x] Existing shared token aliases point to canonical `--mp-*` values.
- [x] WordPress-specific values without equivalents remain explicitly local.
- [x] Token stylesheet is only enqueued on the guarded OTP admin screen.
- [x] CSS lint target includes the generated token stylesheet.
- [ ] PHP/JS/CSS lint and WordPress runtime/browser checks have not yet been run in this session.


## 11. M20.3 implementation record

Implemented on `feat/m20-3-admin-token-alignment`, stacked on M20.2.

- Replaced exact UI Kit palette matches in existing admin declarations with canonical variables: neutral 0, neutral 50, neutral 200, neutral 900, and brand 500.
- Mapped exact UI Kit font-size matches to the existing `--mp-fs-*` scale. Values without a direct equivalent (for example 11px, 15px, 19px, 23px, 25px, and 30px) remain unchanged.
- Mapped exact spacing values in existing margin, padding, and gap declarations to `--mp-space-*` values without changing their computed dimensions.
- Mapped exact 3px, 50px, and 999px radii to UI Kit input, pill, and circle tokens. Existing generic 3px control radius remains unchanged; card surfaces are not increased to 5px.
- Mapped existing 150ms/200ms transition durations and `ease-in-out` values to the UI Kit motion variables where the complete source value matched.
- Left 600 font weights, line heights, non-palette status colors, WordPress focus colors, custom shadows, and non-matching dimensions unchanged. The UI Kit JSON includes font-weight and line-height values, but its CSS token file does not currently export them as custom properties.
- Added explicit `otp-app__logs-modal` classes to the log-details and clear-log modal roots. The generated tokens, legacy aliases, and local font-family variable are now also available to the plugin's explicitly classed modal portals. This fixes the inheritance boundary without exposing tokens through generic WordPress modal selectors.

No settings structure, card ordering, control order, interaction, persistence, permission, or authentication-form UI was changed.

### M20.3 verification status

- [x] Only exact values with an existing CSS token equivalent were replaced.
- [x] All mapped CSS values resolve to tokens generated from the pinned UI Kit source.
- [x] Plugin-owned modal portals have explicit token scopes.
- [ ] CSS/PHP lint and visual RTL/LTR browser comparisons have not yet been run in this session.


### M20.2 modal-scope correction

A source audit found the admin `Reset all` confirmation modal is also rendered through a WordPress portal. It now has an explicit `otp-app__reset-modal` root so the generated UI Kit tokens, legacy aliases, and bundled font variable resolve without relying on global `:root` declarations. Modal font styling is applied to the plugin-owned modal roots and headings rather than the generic WordPress modal overlay. All plugin-owned admin `Modal` instances are now covered: logs filters, log details, clear logs, and reset confirmation.


### M20.3 exhaustive CSS token coverage audit

A complete declaration scan of `assets/css/admin.css` found three exact spacing-token matches that the first alignment pass had missed: the mobile sidebar brand bottom margin (20px), breadcrumb separator inline margin (8px), and modal-action top margin (8px). All three now use `--mp-space-5` or `--mp-space-2` without changing their computed values. A follow-up scan found no remaining hardcoded declarations in this stylesheet for values with exact UI Kit equivalents across the available spacing scale, font-size scale, radius scale, motion tokens, or palette values. Values without exact equivalents remain intentionally unchanged and documented above.
