# UI design-system entry point for Codex

Read this after the repository `AGENTS.md` and the canonical Melipayamak Master Orchestrator. This is product guidance, not a second agent system.

## Read in this order

1. The assigned [milestone 10 issue](https://github.com/rezaelahidev/OTP-Plugin/milestone/10) and [readiness requirements](../specs/m20-design-system-readiness.md).
2. [Existing audit and integration proposal](../specs/ui-kit-token-integration.md), then the relevant admin-shell or authentication-embed contract only when its boundary is affected.
3. The canonical [UI Kit](https://github.com/rezaelahidev/melipayamak-ui-kit): `README.md`, `AI-HANDOFF.md`, `tokens/tokens.json`, `styles/tokens.css`; inspect the matching `index.html` example and `styles/components.css` rule, plus `SOURCE-MAP.md` for provenance.
4. [Reference gallery](references/README.md) and its [machine-readable manifest](references/manifest.json).
5. Relevant OTP source and current diff. Verify each proposed mapping against source; images cannot establish token names or values.

The requested local UI Kit is `/home/rezaelahidev/Desktop/Sites/otp/wp-content/themes/themes-melipayamak/melipayamak-ui-kit`. This is a development reference, never a runtime dependency. If canonical sources cannot be accessed, report the blocker instead of guessing.

## Mapping protocol

For each plugin-owned selector and portal surface record: issue, source path/selector, property/state, current value, canonical token, kit source rule, screenshot reference, decision, and verification evidence. Use these decisions: exact match, semantic match requiring visual review, host-native, intentional plugin state, or kit gap. Do not mark an element aligned until all relevant properties and states are checked.

Use the source tokens for colors, typography, spacing, sizes, borders, radii, shadows and motion when semantically appropriate. A literal in `components.css` or an image is not permission to create a token. Document missing equivalents. Preserve existing layout, dimensions, controls, responsive thresholds and interactions. Website container/grid/mobile navigation rules do not replace the WordPress shell. Preserve Persian RTL and English LTR.

The existing audit proposes a generated, revision-pinned token-only distribution artifact, scoped to the OTP root, with temporary `--otp-*` aliases. Its implementation still needs approval and verification. Never enqueue the kit's global component stylesheet, fetch remote runtime CSS, duplicate fonts, or create a parallel component/token framework. Include plugin-owned portal classes in the scoping design; portals may live outside `#otp-plugin-admin-app`.

## Coverage obligations

| OTP surface | Kit reference | Required decision |
|---|---|---|
| Settings cards, sections, labels, descriptions, headings | foundations, cards | Type, spacing, radius, border, surface, standard/hover shadow; preserve grouping |
| Save/test/filter/load-more/destructive actions | buttons | Every existing variant and hover/focus/disabled/loading state; missing states are gaps |
| Text, number, secret, select, textarea, checkbox fields | forms | Applicable shared tokens; preserve native control behavior and validation |
| Toggles, tooltips, media pickers, date filters | No exact example | Host-native or gap; do not fabricate components |
| Credentials tabs and disclosure sections | navigation | Active/inactive/focus; map only actual existing structures |
| Notices and status badges | navigation, cards | Semantic equivalence; accent colors do not form a complete status palette |
| Logs table, filters and detail text | tables, foundations | Row/cell/border/status/overflow; keep load-more behavior |
| Logs filter/detail/confirmation dialogs | No dialog example | Audit `.otp-app__logs-filter-modal`, plugin dialog classes and `.components-modal__content` usages; isolate host styles |
| Gutenberg inspector and Elementor panel | forms/navigation only as reference | Inventory native controls first; retain host design system and saved settings |
| Authentication form and builder preview | Excluded | No restyling under M20 |

## Evidence rules

The PNGs show the UI Kit, not the plugin. They are not OTP before/after baselines or proof that token integration works. For implementation obtain separate approved environment evidence: styles loaded on intended pages only; all plugin-owned selectors and portals accounted for; keyboard focus and interactions; long Persian/English labels; RTL/LTR; widths 1440, 1280, 768, 390, 360; no newly introduced body overflow. Record exact checks and skipped cases. Never publish credentials, phone numbers, or live message content in screenshots.

Preparation evidence: [verification record](verification.md).
