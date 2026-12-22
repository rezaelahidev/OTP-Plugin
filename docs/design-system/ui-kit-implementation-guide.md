# UI Kit Design-System Implementation Guide

## Purpose and authority

This guide records the OTP-Plugin implementation contract after [PR #141](https://github.com/rezaelahidev/OTP-Plugin/pull/141) (merged 2026-12-22). It is a product-specific handoff for Codex, Claude Code, GitHub Copilot, and other AI engineering tools.

- **Canonical design authority:** [rezaelahidev/melipayamak-ui-kit](https://github.com/rezaelahidev/melipayamak-ui-kit).
- Read the UI Kit's `AI-HANDOFF.md` before visual or interaction work.
- Use `tokens/tokens.json` and `styles/tokens.css` for canonical tokens; use `index.html`, `styles/components.css`, and `SOURCE-MAP.md` for reference and provenance.
- The UI Kit repository is read-only during OTP-Plugin tasks unless the user explicitly authorizes it as a target.
- This guide describes the consumer integration. It does not replace the UI Kit handoff, the shared `melipayamak-agents` workflow, or task-specific approval.

## Surface boundaries

| Surface | Ownership and allowed alignment |
|---|---|
| WordPress OTP admin app | OTP-Plugin owns structure, navigation, layout, responsive behavior and interactions. Align component appearance and shared values with the UI Kit inside the app scope. |
| Admin dialogs and log-filter/Jalali portals | OTP-Plugin owns markup and behavior. Apply only scoped tokens and component rules to plugin-owned portal roots rendered outside the app root. |
| Gutenberg authentication block inspector | Gutenberg owns native controls and interaction. OTP-Plugin may style its own inspector headings, labels and help text through the dedicated builder scope. |
| Elementor widget editor | Elementor owns native controls and interaction. OTP-Plugin may style plugin-owned control labels/descriptions through its dedicated editor marker. |
| Frontend authentication form, shortcode, block output and templates | Separate frontend design contract. Do not treat PR #141 as authorization to redesign or restyle these surfaces. Preserve `assets/css/authentication-form.css`, renderer behavior and per-instance customization unless a separate approved task explicitly includes them. |
| WordPress core, other plugins and themes | Out of scope. Never introduce global styles or token leakage. |

Preserve WordPress/Gutenberg/Elementor native control types, keyboard behavior, focus handling, saved attributes/settings, accessibility semantics, localization, and RTL/LTR behavior. A visual alignment task is not permission to change product behavior.

## Canonical implementation map

| Concern | File or entry point | Contract |
|---|---|---|
| Admin component styles | `assets/css/admin.css` | Admin shell and plugin-owned components; selectors remain scoped to `#otp-plugin-admin-app` or explicit plugin portal scopes. |
| UI Kit token distribution | `assets/css/ui-kit-tokens.css` | Generated artifact; never edit manually. |
| Builder-only component styles | `assets/css/ui-kit-builder.css` | Editor-only styles for plugin-owned Gutenberg/Elementor labels, descriptions and panel titles. |
| Token source pin | `tools/ui-kit-source.json` | Canonical repository, immutable revision, source path and SHA-256 digest. |
| Token generator | `tools/generate-ui-kit-tokens.mjs` | Deterministically extracts only consumed, validated custom properties and emits scoped CSS. |
| Admin asset lifecycle | `includes/Admin/Assets.php` | Enqueues token CSS before the built admin stylesheet, only on the guarded OTP admin screen. |
| Gutenberg asset registration | `blocks/authentication/block.json` | Loads token and builder CSS through block editor styles; frontend preview assets remain separate. |
| Elementor editor asset lifecycle | `includes/Frontend/ElementorIntegration.php` | Enqueues token CSS followed by builder CSS on `elementor/editor/after_enqueue_styles`. |
| Elementor control markers | `includes/Frontend/ElementorAuthenticationWidget.php` | Plugin-owned marker class identifies controls eligible for builder-only styles. |
| Admin UI components | `src/admin/components/` | React components; keep native WordPress components where already used and preserve behavior. |
| Design-system tests | `tests/scripts/ui-kit-tokens.test.mjs`, `tests/e2e/ui-kit-tokens.spec.ts`, `tests/phpunit/AssetsTest.php`, `tests/phpunit/ElementorActiveIntegrationTest.php`, `tests/phpunit/AuthenticationEmbedControllerTest.php` | Generator integrity, token scoping, asset order/loading and editor integration contracts. |

## Token distribution and update workflow

OTP-Plugin is a standalone distributable WordPress plugin. It must not depend on a sibling UI Kit checkout, Git submodule, runtime network request, or remote stylesheet.

1. Inspect the canonical UI Kit revision and the relevant token definitions. Confirm the intended semantic mapping; matching numeric values alone do not prove matching meaning.
2. Update `tools/ui-kit-source.json` only when intentionally adopting a new upstream revision. Record the immutable 40-character commit SHA, exact source path and SHA-256 digest of the source file.
3. Generate the distribution from the canonical `styles/tokens.css` source using the repository script:
   ```sh
   node tools/generate-ui-kit-tokens.mjs --source /path/to/melipayamak-ui-kit/styles/tokens.css
   ```
4. Validate the checked-in artifact without rewriting it:
   ```sh
   node tools/generate-ui-kit-tokens.mjs --source /path/to/melipayamak-ui-kit/styles/tokens.css --check
   node --test tests/scripts/ui-kit-tokens.test.mjs
   ```
5. Review the generated diff. It must contain only consumed `--mp-*` declarations under the approved scopes. Do not hand-edit `assets/css/ui-kit-tokens.css`.
6. Update this guide and the design-system verification record when the integration contract or source pin changes.

The generator validates the upstream repository/path and immutable revision format, verifies the source SHA-256, rejects malformed/duplicate or unsafe declarations, checks that consumed tokens exist, and emits deterministic scoped output. Unknown token consumption must fail closed; do not work around it by adding a guessed token or weakening validation.

### Token scopes

- Admin and plugin-owned portals: `#otp-plugin-admin-app`, `.otp-app__modal`, and `.otp-app__logs-filter-modal`.
- Editor/builder controls: `.otp-auth-block__inspector` and `.otp-elementor-editor-control`.
- Never change these to global `:root`, `html`, `body`, or generic WordPress selectors.
- The admin token block and builder token block are intentionally separate. Do not expose admin-only values to the editor or editor values to unrelated admin pages.
- Preserve existing `--otp-*` semantic aliases and plugin-specific values where they are still consumed. Do not rename all legacy variables merely to make names look uniform.

## Component and styling rules

- Prefer canonical UI Kit tokens for shared color, neutral, typography, spacing, radius, shadow and motion values when the semantic purpose matches.
- Use the UI Kit's documented component patterns as references; do not copy/import `styles/components.css`. It includes global and website-specific rules and is not a WordPress plugin stylesheet.
- Keep layout, grid, shell geometry, breakpoints and responsive behavior owned by OTP-Plugin unless the approved task explicitly changes them.
- Keep plugin-specific semantic states (for example complete danger/success/warning shades), WordPress navigation shell values, Jalali date picker, switches, tooltips, media picker and other missing kit components local. Document the gap and use the closest compatible pattern; do not invent new `--mp-*` tokens.
- Avoid broad selectors and unnecessary `!important`. When a host theme or WordPress rule wins, inspect the actual computed cascade and add the narrowest plugin-owned selector that preserves intended behavior.
- Consolidate declarations into existing selector blocks. Respect Stylelint's duplicate-selector and descending-specificity rules; do not append duplicate overrides to the end of long stylesheets.
- Preserve CSS logical properties and verify physical alignment in both RTL and LTR. Do not assume `inline-start` maps to the same physical side in both directions.
- Use existing Tabler icon assets/conventions for plugin-owned icons. Do not introduce a second icon library or substitute emoji for interface icons.
- Preserve responsive layouts, overflow behavior, focus visibility, reduced-motion behavior, dialog focus return and Escape handling.

## Fonts, logos and other brand assets

- The generated token file is token-only. It must not contain `@font-face`, font URLs, component rules or global selectors.
- OTP-Plugin's existing Persian font stylesheet remains a separate, conditional asset. Do not silently replace its family, enqueue a second global font-face, or copy UI Kit font files. Confirm redistribution/licensing before changing bundled fonts.
- Use the checked-in MeliPayamak mark variants under `assets/img/` where the UI surface requires a logo. Choose the light/dark/green/color variant based on actual background and contrast; do not recreate or recolor brand artwork in CSS.
- Keep asset loading local and scoped. Do not introduce remote image, font, CSS or JavaScript dependencies.

## Asset-loading contracts

- Admin: token stylesheet must load before `build/index.css`, and only on `toplevel_page_melipayamak-otp` for users with the required capability. The conditional Persian font, when present and applicable, is a dependency of the admin stylesheet.
- Gutenberg: `block.json` editor styles load fonts, authentication preview styles, UI Kit tokens, builder styles and the block editor stylesheet in the declared order. Do not confuse editor preview styles with inspector styling.
- Elementor: editor tokens load before builder styles through the editor-specific enqueue hook. Do not enqueue builder styles on the frontend.
- Keep frontend authentication styles and editor/admin styles separate. Do not add a UI Kit stylesheet to every WordPress page.

## Change workflow for AI agents

Before changing design or styles:

1. Read repository `AGENTS.md`, this guide, the relevant product specification, and the shared `melipayamak-agents` Master Orchestrator instructions.
2. Read the UI Kit's current `AI-HANDOFF.md` and inspect the exact canonical token/component examples relevant to the task.
3. Identify the affected surface and confirm it is in scope. Inspect source, asset registration, tests and current git diff.
4. Prepare a concise token/component mapping and file plan. Record missing equivalents and any behavior/layout boundaries.
5. Implement only the approved scope on a dedicated task branch. Do not edit the UI Kit repository as part of an OTP-Plugin task.
6. Add/update tests for token generation, selector scoping, asset loading, responsive/directional behavior or host integration as applicable.
7. Review the complete changed stylesheet, not only the edited hunk. Check cascade, duplicate selectors, specificity, breakpoints, portal roots, LTR/RTL and theme interference.
8. Update specifications, verification evidence and lessons in the same PR when the implementation contract changes.
9. Report exact commands and results. Distinguish source-level checks, automated tests actually run, runtime visual evidence, and skipped/unavailable checks.

Do not claim visual acceptance based solely on a successful build, token-generation test, source inspection or merged PR. Capture runtime evidence at relevant desktop/mobile widths and RTL/LTR contexts when the task's acceptance criteria require it.

## Current baseline after PR #141

- PR #141 merged into `main` on 2026-12-22; merge commit: `5ed5219e5033baa8d680b581fbb933fcd91b5db2`.
- The token source pin currently references UI Kit revision `d48008a69cdb6a8ff341f9e2ac0a88665e0b17f4`, `styles/tokens.css`.
- The admin UI uses scoped token values and UI Kit-aligned component patterns; the builder stylesheet styles only plugin-owned editor labels/descriptions/panel titles.
- Native Gutenberg/Elementor control surfaces remain host-owned.
- Frontend authentication form styling is not redesigned by this PR.
- Consult `docs/design-system/verification.md` for recorded implementation checks and explicit verification limitations. Merge status is not a substitute for missing runtime evidence.
