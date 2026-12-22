# M20.1 — UI Kit Audit and Integration Architecture

## Status

Audit complete. The historical 2026-12-20 approval covered M20.2/#113 and M20.3/#114 only. The user's latest 2026-12-20 explicit approval supersedes the earlier exclusion and now includes M20.5/#116, M20.6/#117, and M20.7/#118. Implementation and verification evidence for #113/#114 are recorded below and must remain preserved as historical data. The #116 and #117 source implementation and focused checks are complete; runtime validation remains pending. #118 acceptance is pending runtime evidence and final acceptance reconciliation.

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
3. Scope the consumed `--mp-*` variables to the OTP admin application root and plugin-owned portal classes, and expose existing `--otp-*` names as aliases during the migration. This avoids an unnecessary selector/layout rewrite and prevents token variables leaking into unrelated WordPress admin surfaces.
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
| Font weights | 300, 400, 500, 700 | Shared typography |
| Font sizes | xs, sm, body, md, lg, h3, h2, h1, display, apiTitle | Shared type scale |
| Line heights | tight 1.5, heading 1.7, body 2 | Shared typography |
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
- Use the app-root selector and only plugin-owned portal selectors (not a global `:root`) for admin-only tokens.
- Record the upstream UI Kit commit SHA and source file in a small header/metadata comment.
- Be refreshable deterministically when the UI Kit changes. A later automation/CI check may compare generated output to the pinned source revision; do not add a new build dependency unless existing project tooling can perform the check simply.
- Never bundle or redistribute additional font files as part of this token snapshot.

### Runtime loading and aliases

- Enqueue the token snapshot only on the plugin admin page, before the built admin stylesheet, using the existing `Assets` class and page/capability guards.
- Keep token variables scoped under `#otp-plugin-admin-app` and plugin-owned portal classes that render outside it.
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

## 10. Approved M20.2/#113 and M20.3/#114 implementation

The user approved these two issues only on 2026-12-20. The token source is pinned in `tools/ui-kit-source.json`. `tools/generate-ui-kit-tokens.mjs` checks the pinned repository, path and SHA format, verifies the source digest, extracts only tokens consumed by the admin stylesheet, and emits the distribution file [ui-kit-tokens.css](../../assets/css/ui-kit-tokens.css). The generated file contains no font faces, component rules, global selectors, or runtime network dependency. It scopes tokens to `#otp-plugin-admin-app`, `.otp-app__modal`, and `.otp-app__logs-filter-modal` at all viewport widths. The latter scopes cover WordPress modal and Jalali calendar portals rendered outside the app root.

`includes/Admin/Assets.php` enqueues the token file only on the guarded OTP admin page and before the built admin stylesheet. Missing required distribution files cause an early return rather than a partially styled admin app. The existing conditional OTP font asset remains separate; `--otp-font-sans` is retained because its custom family name intentionally avoids replacing or duplicating the UI Kit font.

| OTP surface / selector family | UI Kit mapping | Decision and boundary |
|---|---|---|
| Admin brand and neutral color aliases in `assets/css/admin.css` | Matching `--mp-brand-*`, `--mp-neutral-*`, `--mp-orange`, and `--mp-red` | Exact semantic matches; aliases retain existing CSS call sites |
| Settings cards, log table containers, empty states, notices | `--mp-radius-card`, `--mp-shadow-card`, matching neutral and spacing tokens | Cards/notices are semantic matches; preserve current grouping and table scrolling |
| Form fields and date-filter controls | `--mp-radius-input`, body/small type and spacing tokens | Form pattern match; retain native WordPress validation/focus behavior |
| Admin actions and save buttons | Brand, neutral, pill-radius, shadow and motion tokens | Map existing variants; preserve plugin-specific destructive/disabled states and native focus treatment |
| Tabs, status text, badges, breadcrumbs and log details | Matching typography, spacing, circle/pill and mono tokens | Map only where an equivalent exists; semantic status palette remains plugin-specific |
| Reset/log/filter dialogs and Jalali calendar portal | Token scope includes `.otp-app__modal` and `.otp-app__logs-filter-modal` | Host modal behavior remains native; the UI Kit has no dialog, switch, tooltip, or date-picker component |
| Dark WordPress navigation, local font family, unmatched danger/warning/success shades, focus ring | No direct UI Kit equivalent | Retain as WordPress-native or intentional plugin-specific values; do not extend the token catalog |

No page structure, tab/control order, persistence, REST behavior, permissions, or frontend authentication output was changed. Gutenberg/Elementor controls, frontend authentication UI, and final M20 coverage acceptance remain out of scope for this approved work.

Focused validation and any limitations are recorded in [verification.md](../design-system/verification.md).

## 11. Approved M20.5/#116, M20.6/#117, and M20.7/#118 scope reconciliation

The user's latest explicit approval supersedes the earlier recorded exclusion of #116, #117, and #118. This reconciliation is against the issue bodies: #116 approves token alignment for plugin-owned Gutenberg/Elementor controls only, preserving layouts, controls, previews, saved settings and frontend authentication UI; #117 approves accessibility, responsive, RTL/LTR and localization verification limited to regressions caused by token adoption; #118 approves complete milestone acceptance, coverage and documentation for all in-scope interfaces.

| Issue | Current status | Traceability |
|---|---|---|
| #116 — Align Gutenberg and Elementor UI Tokens | **Implementation and focused checks complete; runtime validation pending** | Existing plugin-owned editor labels and help text use scoped tokens; native controls, editor layouts, saved settings and frontend authentication UI remain unchanged |
| #117 — Accessibility, Responsive, RTL/LTR and Localization | **Implementation and focused checks complete; runtime validation pending** | Source changes leave host focus and interaction styles intact and add no responsive/direction overrides; runtime contrast, keyboard, localization and overflow validation is pending |
| #118 — Visual/Functional Regression and Design-System Documentation | **Acceptance pending runtime evidence and final review** | Acceptance requires complete element/style coverage, preserved admin/editor layouts and functionality, unchanged frontend authentication UI, documented UI Kit gaps/loading/mappings and accurate pass/skipped reporting |

Lint, unit, and e2e execution was deferred until implementation finalization and then explicitly approved by the user. Focused check outcomes and the skipped e2e case are recorded in [verification.md](../design-system/verification.md). Runtime acceptance evidence for #116, #117, and #118 remains pending.

## 12. M20.5/#116 and M20.6/#117 editor token implementation

The Gutenberg block metadata loads the token distribution and `assets/css/ui-kit-builder.css` through `editorStyle`. The editor-only stylesheet uses `.otp-auth-block__inspector` on the existing native `PanelBody` sections. Elementor enqueues the same two styles from `elementor/editor/after_enqueue_styles`; its existing controls receive the plugin-owned `.otp-elementor-editor-control` marker through Elementor's stack update API after control registration. This avoids Elementor's optimized `add_control()` path, which removes the `classes` argument. No frontend style dependency, renderer, saved setting or builder control type is changed.

| Builder surface | Property/state | UI Kit mapping | Decision and boundary |
|---|---|---|---|
| Gutenberg plugin panel titles | Text color, type size and icon/text gap | `--mp-neutral-900`, `--mp-fs-body`, `--mp-space-2` | Semantic match; panel structure, native disclosure behavior and keyboard handling remain Gutenberg-owned |
| Gutenberg control labels | Text color and type size | `--mp-neutral-900`, `--mp-fs-sm` | Semantic match; SelectControl, TextControl, RangeControl, ColorPalette, Button and MediaUpload remain native |
| Gutenberg control help text | Text color and type size | `--mp-neutral-700`, `--mp-fs-xs` | Semantic match; content and translations are unchanged |
| Elementor control labels and descriptions | Text color and type size | `--mp-neutral-900`, `--mp-neutral-700`, `--mp-fs-sm`, `--mp-fs-xs` | Semantic match on widget-owned control wrappers only; field surfaces, controls and interaction states remain Elementor-native |
| Native input surfaces, buttons, sliders, selectors, color pickers, media controls, focus/hover/disabled states | No plugin override | Host Gutenberg/Elementor design systems | Host-native; no equivalent override is required to meet token-only scope and behavior must remain intact |
| Frontend authentication output and its editor previews | Excluded | Not applicable | No styles or render behavior changed |

The builder token generator now extracts only the values consumed by the editor stylesheet and emits them under the two plugin-owned editor scopes, separately from the admin and portal scopes. The local pinned UI Kit source was used to regenerate `assets/css/ui-kit-tokens.css`. The generated artifact contains no font faces, component rules, global selectors or runtime network dependency. The existing conditional OTP font asset remains unchanged; editor host font families are not replaced.

Source inspection and focused checks support the editor-only asset hooks, selector boundaries and token artifact. The Gutenberg e2e attempt was skipped because `WP_E2E_BLOCK_PAGE_ID` is unset; no builder runtime, contrast, keyboard, responsive, RTL/LTR, long-translation or visual-regression check has been executed. Those acceptance checks remain outstanding. Independent static review found no code blockers; final milestone acceptance remains pending.

## 13. Admin UI component alignment

The admin stylesheet now applies the UI Kit's component patterns directly under plugin-owned app and portal scopes. Legacy button, notice, modal, table, and date-picker override blocks were consolidated in place so layout, breakpoint, grid, and shell rules remain authoritative. The UI Kit `styles/components.css` is still never enqueued or imported, no UI Kit files were modified, and no new token names or parallel component framework were introduced.

| Component | UI Kit pattern and consumed tokens | Plugin scope and preserved behavior |
|---|---|---|
| Buttons | 46px pill primary/secondary actions; 38px compact actions; `--mp-radius-pill`, spacing, type, shadow, and motion tokens | `.button` variants under `#otp-plugin-admin-app`, `.otp-app__modal`, and `.otp-app__logs-filter-modal`. Destructive and neutral actions retain the existing `--otp-danger-*` and neutral semantic values because the UI Kit has no semantic action palette. Compact utility actions use the existing JSX modifiers; control order, labels, and behavior are unchanged. |
| Form fields and date filters | 48px minimum height, 1px `--mp-neutral-200` border, 3px input radius, 13px/1.5 typography, brand focus border and soft ring | Inputs, selects, textareas, Jalali trigger, and log-filter date/select controls use the shared field rules. Native WordPress validation and accessibility attributes remain. |
| Cards and notices | 5px `--mp-radius-card`, `--mp-shadow-card`, white card surface; notice radius and neutral/success/danger surface tokens | Settings cards retain their existing grid placement and have no hover lift because they are static surfaces. Notices keep logical inline borders for RTL/LTR correctness. |
| Tabs, tables, and status badges | Existing tab underline pattern scoped to the app with UI Kit colors/tokens; log table wrapper uses 5px radius, shadow, neutral padding, and header/body type scale | Log table scrolling and mobile block-row behavior are preserved. Severity badges use the pill radius and kit accent colors, while their full semantic palette remains plugin-specific. |
| Dialogs and media picker | Native WordPress modal structure retained; dialog content uses 5px radius and scoped token colors/type; compact media and utility actions use the 38px outline pill pattern | Reset, log-detail, clear-all, and log-filter dialogs plus the Jalali calendar portal receive scoped tokens. Native focus return, Escape handling, and keyboard behavior are unchanged. |

Documented gaps and plugin-specific choices:

- The UI Kit has no switch, tooltip, media-picker, Jalali date-picker, dialog, or severity-badge component. These controls retain their plugin-owned structure and use the closest UI Kit tokens/patterns; their interaction and accessibility behavior is not redesigned.
- Native focus return, dialog Escape handling, and keyboard behavior are preserved; closing the Jalali picker does not swallow the next Escape.
- The dark WordPress navigation rail, local plugin font family, WordPress-native blue focus ring, main-canvas background, and complete danger/success/warning semantic shades have no direct UI Kit component/token equivalent. They remain plugin-specific and are not added to the generated token catalog.
- Kit component shadows/accent values that are not tokens (such as the secondary-button orange shadow) are applied directly on the plugin-owned component rule only. No new custom properties were created.


## 14. PR #141 merged implementation baseline (2026-12-22)

PR [#141 — refactor: aligned with melipayamak-ui-kit UI design system](https://github.com/rezaelahidev/OTP-Plugin/pull/141) was merged into `main` on 2026-12-22. Merge commit: `5ed5219e5033baa8d680b581fbb933fcd91b5db2`. This section records the implemented state and supersedes earlier statements in this document that describe the builder/admin component alignment as not yet implemented. It does not retroactively convert skipped or unexecuted runtime checks into passing evidence.

### Implemented architecture

- `assets/css/ui-kit-tokens.css` is a generated, token-only distribution sourced from the immutable UI Kit revision recorded in `tools/ui-kit-source.json`.
- `tools/generate-ui-kit-tokens.mjs` verifies the canonical repository/path and SHA-256 pin, extracts consumed declarations from admin and builder CSS, rejects unknown token references, and emits deterministic scoped CSS.
- Admin tokens are scoped to `#otp-plugin-admin-app`, `.otp-app__modal`, and `.otp-app__logs-filter-modal`.
- Builder tokens are scoped to `.otp-auth-block__inspector` and `.otp-elementor-editor-control`; builder presentation rules live in `assets/css/ui-kit-builder.css`.
- `includes/Admin/Assets.php` loads tokens before the built admin stylesheet on the guarded plugin admin screen. Persian font loading remains conditional and separate.
- Gutenberg declares token and builder styles through `blocks/authentication/block.json`. Elementor loads them through `elementor/editor/after_enqueue_styles` and marks plugin-owned controls for scoped styling.
- Admin component styles in `assets/css/admin.css` align the existing buttons, fields, cards, notices, tabs, tables, dialogs, media-picker actions and related plugin-owned surfaces with UI Kit patterns while retaining WordPress shell and plugin-specific semantic values.
- The UI Kit global component stylesheet is not imported/enqueued. No runtime network dependency or UI Kit submodule is introduced.

### Updated boundaries

- Gutenberg and Elementor native controls retain their host-owned surfaces, interaction states and accessibility behavior; plugin styling is limited to plugin-owned inspector/editor wrappers and text elements.
- The frontend authentication form, templates, renderer, shortcode output and per-instance presentation contract remain outside this admin/editor alignment.
- Plugin-specific states and components without a UI Kit equivalent remain local and documented; do not invent canonical `--mp-*` tokens.
- The exact implementation workflow, source pin, generation commands, file map and agent handoff are maintained in [the UI Kit implementation guide](../design-system/ui-kit-implementation-guide.md). Reusable pitfalls are maintained in [the UI Kit integration lessons](../lessons/ui-kit-design-system.md).

### Status and evidence boundary

PR #141's merge establishes the current source baseline. The PR adds/updates token generator tests, admin asset tests, builder integration tests and UI Kit token browser coverage. The existence of those tests does not establish that they were executed in a given environment. Consult [design-system verification](../design-system/verification.md) for the recorded evidence and limitations. Any future acceptance statement must distinguish generator/unit checks, PHP asset tests, editor integration tests, actual Gutenberg/Elementor runtime checks, responsive/RTL/LTR checks and visual regression evidence.
