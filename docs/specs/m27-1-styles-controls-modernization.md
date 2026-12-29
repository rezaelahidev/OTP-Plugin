# M27.1 — Styles Controls Audit and Modernization Specification

**Status:** Research complete; implementation decisions proposed for review.  
**Issue:** [#203](https://github.com/rezaelahidev/OTP-Plugin/issues/203)  
**Milestone:** M27 — Modern Styles Panel Controls  
**Audited baseline:** `main` at `e5f4c33908f1a5ca2175603085a50016d816b11c` (2026-12-28)

## 1. Objective and scope

Modernize the existing WordPress admin **OTP-Plugin → Styles** panel controls without changing the authentication form's frontend design, saved settings contract, template behavior, or per-instance override precedence.

This document is an implementation specification for M27.2–M27.4. It does not authorize or implement those issues. The UI changes must remain inside the plugin-owned admin application.

### Explicit exclusions

- No frontend authentication form or template redesign.
- No new presentation settings or new template types.
- No changes to shortcode, Gutenberg, Elementor, renderer, or persisted attribute contracts.
- No replacement of working plugin controls solely to make them look more like WordPress components.
- No new UI dependency.
- No direct edits to generated UI Kit token CSS.
- No import or enqueue of the UI Kit global `styles/components.css`.

## 2. Source-of-truth findings

### Current Styles panel structure

The panel is rendered in `src/admin/components/SectionPanels.tsx` and currently has three `SettingsCard` groups:

1. **Template and branding**
2. **Default colors**
3. **Default layout and typography**

The authentication template selector is visually located in Styles, but its persisted value is **`login_register.template_id`**, not `styles.template_id`. The Styles tab reset also resets this template value to `basic`.

### Complete visible settings inventory

| Group | UI label | Persisted key | Type / allowed values | Default | Existing UI / behavior |
|---|---|---|---|---|---|
| Template and branding | Authentication template | `login_register.template_id` | `basic`, `digikala`, `snapp`, `tapsi`, `occasion` | `basic` | Plugin `SelectControl`; template is stored in `login_register`. |
| Template and branding | Show logo by default | `styles.logo_enabled` | Boolean | `true` | Plugin `ToggleControl`; per-instance visibility can override it. |
| Template and branding | Default logo image | `styles.logo_attachment_id` | Non-negative integer; positive values must identify a local image attachment | `0` | Existing `MediaPickerControl`; `0` uses the bundled MeliPayamak wordmark fallback. |
| Template and branding | Logo alignment | `styles.logo_alignment` | `left`, `center`, `right` | `center` | Plugin `SelectControl`. |
| Template and branding | Site name beside the logo | `styles.site_name` | String, maximum 100 characters | Empty | Plugin `TextControl`; empty uses the WordPress site title. |
| Template and branding | Site-name position | `styles.site_name_position` | `before`, `after`, `above`, `below` | `after` | Plugin `SelectControl`. |
| Template and branding | Terms and conditions page | `styles.terms_page_id` | Local page ID; `0` means no page link | `0` | Plugin `SelectControl` populated from `pageOptions`; renderer links only to an eligible published local page. |
| Template and branding | Show copyright by default | `styles.copyright_enabled` | Boolean | `true` | Plugin `ToggleControl`; per-instance visibility can override it. |
| Template and branding | Default copyright text | `styles.copyright_text` | Plain text, maximum 250 characters | `قدرت‌گرفته از ملی پیامک` | Plugin `TextControl`; current JSX does not pass its available `maxLength` prop even though server validation enforces 250 characters. |
| Default colors | Background color | `styles.background_color` | Empty or `#RGB` / `#RRGGBB` | Empty | Plugin `TextControl`; empty inherits selected template color. |
| Default colors | Text color | `styles.text_color` | Empty or `#RGB` / `#RRGGBB` | Empty | Plugin `TextControl`; empty inherits selected template color. |
| Default colors | Accent and button color | `styles.accent_color` | Empty or `#RGB` / `#RRGGBB` | Empty | Plugin `TextControl`; empty inherits selected template color. |
| Default colors | Field and border color | `styles.border_color` | Empty or `#RGB` / `#RRGGBB` | Empty | Plugin `TextControl`; empty inherits selected template color. |
| Default layout and typography | Border radius | `styles.border_radius` | `-1` or integer 0–40 px; `-1` inherits template radius | `-1` | Plugin `NumberControl`; current UI explains the sentinel. |
| Default layout and typography | Form width | `styles.content_width` | `0` or integer 280–1000 px; `0` uses template width | `0` | Plugin `NumberControl`; frontend remains capped by its container. |
| Default layout and typography | Field spacing | `styles.spacing` | Integer 8–48 px | `16` | Plugin `NumberControl`. |
| Default layout and typography | Base font size | `styles.font_size` | Integer 12–24 px | `16` | Plugin `NumberControl`. |
| Default layout and typography | Form alignment | `styles.alignment` | `left`, `center`, `right` | `center` | Plugin `SelectControl`. |

### Compatibility-only field — not a visible control

`styles.variation` remains in the TypeScript DTO, PHP defaults, validation, and stored settings for backward compatibility. Its accepted values are `standard`, `compact`, and `minimal`, but it is deprecated and has no frontend rendering effect. Do not expose it, delete it, migrate it, or use it to create a new control in M27.

### Template inventory discrepancy

The current Styles panel exposes five values, including `occasion`. The M15.5 specification contains an older statement that only four template choices are exposed. For M27, use the live source and current `authentication-embeds.md` / `authentication-templates.md` contracts as authoritative; do not remove the fifth choice.

## 3. Settings lifecycle and compatibility contracts

| Concern | Source | Verified behavior / requirement |
|---|---|---|
| TypeScript schema and defaults | `src/admin/settings.ts` | `OtpSettings` declares the fields and `DEFAULT_SETTINGS` supplies the defaults in the inventory above. |
| Client draft and reset | `src/admin/settings.ts`, `src/admin/settingsState.ts` | Edits update a draft. Resetting the Styles tab restores `styles` and `login_register.template_id` to defaults; it does not immediately persist. |
| Admin composition and save | `src/admin/components/AdminShell.tsx`, `src/admin/components/SectionPanels.tsx` | The panel receives the settings draft and callbacks. Saving is explicit; validation errors are presented by field. |
| Server validation and persistence | `includes/Admin/Settings.php` | Server validates allowlisted nested settings, types, enums, attachment/page IDs, text limits, colors, and numeric bounds before persistence. |
| Renderer and frontend defaults | `includes/Frontend/AuthenticationFormRenderer.php` | Resolves site-wide settings with explicit per-instance presentation overrides. Do not alter this precedence in M27. |
| Embed contract | `docs/specs/authentication-embeds.md` | Documents the admin-setting to renderer/embed mapping, template inheritance, and per-instance overrides. |
| Existing admin contract | `docs/specs/admin-settings-panel.md` | Documents the persisted settings shape and save/security contract. |

### Validation details that controls must preserve

- Color values are empty or three-/six-digit hexadecimal strings. The server normalizes valid values to lowercase. Alpha/opacity values are not accepted.
- `border_radius`: `-1` or 0–40.
- `content_width`: `0` or 280–1000; non-zero values below 280 are rejected.
- `spacing`: 8–48.
- `font_size`: 12–24.
- Both alignment fields accept exactly `left`, `center`, or `right`.
- `site_name_position` accepts exactly `before`, `after`, `above`, or `below`.
- `site_name` is bounded to 100 characters; `copyright_text` is bounded to 250.
- `logo_attachment_id` must be a non-negative integer and, when non-zero, a valid image attachment from this site.
- `terms_page_id` is validated as a local page reference; `0` disables the link.
- The empty color and numeric sentinel values are meaningful inheritance states, not missing/invalid data.

## 4. Existing reusable controls — reuse before replacement

Source: `src/admin/components/SettingsControls.tsx` and `src/admin/components/MediaPickerControl.tsx`.

| Existing component | Current responsibility | M27 decision |
|---|---|---|
| `SettingsField` | Shared label, description, error wrapper | Reuse for all plugin-owned controls; preserve real label association and error description semantics. |
| `TextControl` | Native text input, description/error, optional `maxLength` | Reuse for site name and copyright. Pass `maxLength={100}` / `maxLength={250}` respectively. |
| `NumberControl` | Numeric input, min/max, unit, description/error | Reuse or extend for numeric settings. Do not introduce a second plugin numeric-control system. |
| `SelectControl` | Native select with options, description/error, focus handling | Retain for the terms-page selector and any choice that does not benefit materially from a visual selector. |
| `ToggleControl` | Plugin-owned switch and label/description | Retain for logo and copyright visibility. The UI Kit has no canonical switch component; plugin-owned switch styling is already an intentional local pattern. |
| `SettingsCard` | Existing settings card and card-level overlay behavior | Reuse the current grouping/card pattern. |
| `MediaPickerControl` | WordPress Media Library image selection/removal and attachment-ID handling | Reuse. Do not create a second media picker or replace the existing `wp.media` integration. |
| `RepeatableFieldset` | Semantic repeatable field group | Not needed by the current Styles settings. |

The plugin's controls are plugin-owned wrappers over native HTML inputs; they are not aliases for the similarly named `@wordpress/components` exports. Preserve their shared field/error behavior when introducing a WordPress control.

## 5. WordPress component availability audit

### Version evidence

- `package.json` declares `@wordpress/components: ^45.0.0`.
- `package-lock.json` resolves `@wordpress/components` to **45.0.0**.
- `@wordpress/scripts` resolves to **30.27.0**.
- The plugin header declares **WordPress 7.1.5 or later**.
- Existing direct imports from `@wordpress/components` in the admin source include `Button`, `Modal`, `Notice`, and `TabPanel`. The Styles panel currently imports only `TabPanel`; its actual fields are the plugin-owned components above.
- The Gutenberg `@wordpress/components@45.0.0` public export surface confirms the stable exports `ColorPicker`, `ColorPalette`, `RangeControl`, `RadioControl`, `ButtonGroup`, `TextControl`, `SelectControl`, `ToggleControl`, and `Button`.

The lockfile confirms the package used for development/type-checking. It does not, by itself, prove that every API is present in every supported WordPress runtime. Any new component must be checked against the minimum supported WordPress runtime and covered by an admin runtime smoke test; do not silently raise the plugin's WordPress requirement.

### Candidate component decisions

| Need | Verified WordPress component | Decision |
|---|---|---|
| Visual color selection | Stable `ColorPicker`; stable `ColorPalette` | Prefer `ColorPicker` for arbitrary color selection and exact hex entry. A curated `ColorPalette` may be added only as a convenience, not as a replacement for arbitrary values. Disable alpha and normalize/validate output through the existing contract. |
| Numeric slider with exact value | Stable `RangeControl` | Preferred candidate. It supports min/max/step, a controlled value, and an adjacent number input by default. Integrate it through the existing plugin field/error wrapper or a narrowly extended `NumberControl`. |
| Three-/four-way choice | Stable `RadioControl` | Preferred stable choice control for alignment and site-name position. Preserve selected value and accessible group labeling. |
| Grouping buttons | Stable `ButtonGroup` | Layout/grouping primitive only; it does not itself provide selected-value or radio semantics. Do not treat it as a complete segmented selector. |
| Toggle group | Exported only as `__experimentalToggleGroupControl` and related experimental exports | Do not adopt as a stable production dependency for M27. Prefer `RadioControl` unless a future version is confirmed stable and supported by the minimum runtime. |
| Text/select/switch | Stable `TextControl`, `SelectControl`, `ToggleControl` | Available, but the existing plugin wrappers already provide the required descriptions, field errors, and UI Kit styling. Keep existing wrappers unless a specific gap is demonstrated. |
| Template preview cards | No dedicated stable component that represents a set of plugin templates with visual previews | Use semantic, plugin-owned radio-card markup inside the existing card. Keep it local to this screen unless a second real consumer justifies extracting a reusable component. |

### Component-specific API constraints

- WordPress `ColorPicker` accepts a hex/hex8 `color` and returns a hex/hex8 string from `onChange`; `enableAlpha` defaults to false. Keep alpha disabled and reject/avoid eight-digit values because the plugin contract accepts only three-/six-digit hex or empty.
- WordPress `RangeControl` supports `min`, `max`, `step`, `value`, and `onChange`; `withInputField` defaults to true. Preserve exact numeric entry. Its callback may be `undefined` after reset, so the wrapper must map that state deliberately rather than persisting an unintended value.
- WordPress `RadioControl` exposes a selected value, option list, and `onChange`; it is stable and appropriate for mutually exclusive values.
- The `ToggleGroupControl` export is experimental in this package version. Do not rely on it for this milestone.

## 6. Control-by-control implementation specification

### 6.1 Authentication template

**Recommendation:** Replace the current text-only dropdown with a visual selection grid of the five existing templates.

- Use one selected radio value, preserving the exact existing `login_register.template_id` values.
- Each card should show a representative preview of the actual existing template and a clear selected state.
- Keep the group keyboard-operable and screen-reader discoverable as a single choice group.
- Use the existing `SettingsCard` container and plugin-scoped CSS.
- Do not add a generic template-builder framework or a new dependency. A local semantic radio-card implementation is sufficient because the requirement is visual preview, not a generic data-driven card system.
- Do not duplicate or fork frontend template markup in a way that can drift. Use representative static previews or existing verified preview assets; document if an exact live preview cannot be reused safely.
- Preserve the existing default `basic` and the current fifth `occasion` choice.

### 6.2 Color controls

**Recommendation:** Use WordPress `ColorPicker` for each of the four existing color fields, retaining the existing field wrapper and field-specific server error.

- Keep alpha disabled.
- Preserve an explicit **Use template color** / inherited state for an empty value. A color picker cannot represent the plugin's empty sentinel by itself.
- When a user chooses a color, persist the existing hex string format; do not store color objects, RGB tuples, alpha values, or CSS strings.
- Permit only the existing three-/six-digit hexadecimal values.
- Keep the field-level help text explaining that empty means inherit from the selected template.
- A curated swatch palette is optional and should only be included if it improves selection without restricting custom colors.

### 6.3 Numeric layout and typography controls

**Recommendation:** Use WordPress `RangeControl` with its exact-value input for ordinary bounded values, integrated with the existing `SettingsField` / `NumberControl` behavior.

| Setting | Slider range | Step | Special state |
|---|---:|---:|---|
| Border radius | 0–40 px | 1 | `-1` = inherit template radius. Represent inheritance explicitly outside the slider. |
| Form width | 280–1000 px | 1 | `0` = template width. Represent template width explicitly outside the slider. |
| Field spacing | 8–48 px | 1 | None. |
| Base font size | 12–24 px | 1 | None. |

- Keep exact numeric entry and existing units.
- Do not make `-1` or `0` look like ordinary slider values. The inheritance state must be explicit, reversible, and persisted as the same sentinel.
- When the user selects an explicit value after inheritance, use the current setting bounds; do not silently clamp an invalid saved value and report success.
- Keep the existing backend validation authoritative.

### 6.4 Alignment and position controls

**Recommendation:** Use stable `RadioControl` for mutually exclusive values where a visual choice is clearer than a dropdown.

- Form alignment: `left`, `center`, `right`.
- Logo alignment: `left`, `center`, `right`.
- Site-name position: `before`, `after`, `above`, `below`.
- Retain the exact persisted string values. Do not infer RTL direction by rewriting the stored `left` / `right` values; the renderer and existing contracts own their meaning.
- Ensure the option labels remain understandable in Persian/RTL and English/LTR.
- Do not use the experimental ToggleGroupControl API.

### 6.5 Branding and text controls

**Recommendation:** Keep existing plugin controls and improve only demonstrated usability gaps.

- Reuse `ToggleControl` for logo and copyright visibility.
- Reuse `MediaPickerControl` for logo attachment selection/removal. Do not create another media picker.
- Reuse `TextControl` for site name and copyright text.
- Set `maxLength={100}` for site name and `maxLength={250}` for copyright text so the client control reflects the existing server limits. The site-name limit is already passed; the copyright limit currently is not.
- Reuse `SelectControl` for the Terms and Conditions page because it is a dynamic list of WordPress pages, not a small fixed visual choice.
- Keep `0` for no terms-page link and preserve the existing published-local-page validation.
- Do not add a new branding field or alter fallback text.

### 6.6 Typography preview

A separate typography-preview component is **not required** for M27.1. The existing base font-size control can communicate its value and unit. If a small preview is later shown, it must be a presentation-only sample driven by the current draft value, use existing UI Kit typography tokens, and must not introduce a new saved setting or duplicate the frontend renderer.

## 7. UI Kit design-system integration

Canonical authority: [MeliPayamak UI Kit](https://github.com/rezaelahidev/melipayamak-ui-kit).

Audited references:

- `AI-HANDOFF.md`
- `tokens/tokens.json`
- `styles/tokens.css`
- `index.html`
- `styles/components.css` (reference only; do not import)
- OTP-Plugin `docs/design-system/ui-kit-implementation-guide.md`
- OTP-Plugin `docs/lessons/ui-kit-design-system.md`
- OTP-Plugin `assets/css/ui-kit-tokens.css`
- OTP-Plugin `tools/ui-kit-source.json`

The checked-in UI Kit token source pin is revision `d48008a69cdb6a8ff341f9e2ac0a88665e0b17f4`, file `styles/tokens.css`, SHA-256 `3802aed3193a458542d81e1f833db3e81d7bdeadeffffac2b9574c8fe9380f23`.

### Required styling rules

- Use the existing generated token distribution; do not edit `assets/css/ui-kit-tokens.css` manually.
- Relevant existing tokens include `--mp-brand-50`, `--mp-brand-100`, `--mp-brand-500`, `--mp-brand-600`, `--mp-neutral-0`, `--mp-neutral-50`, `--mp-neutral-200`, `--mp-neutral-300`, `--mp-neutral-500`, `--mp-neutral-700`, `--mp-neutral-900`, `--mp-fs-*`, `--mp-space-*`, `--mp-radius-input`, `--mp-radius-card`, `--mp-radius-pill`, `--mp-shadow-button`, `--mp-shadow-card`, and motion tokens.
- Keep all admin component styles scoped beneath `#otp-plugin-admin-app`; do not style global WordPress controls or other plugins.
- Follow the UI Kit's Persian/RTL and IRANSans guidance while preserving WordPress direction behavior.
- Use CSS logical properties for inline/block spacing and borders.
- Preserve visible focus, keyboard interaction, reduced-motion behavior, contrast, and responsive layout.
- Use the plugin's existing Tabler icon convention if a plugin-owned icon is needed. Do not add another icon library or use emoji as interface icons.
- The UI Kit has no canonical switch, media-picker, or template-preview-card component. Keep those plugin-owned and use the closest existing tokens/patterns; do not invent new `--mp-*` tokens.
- Do not load the UI Kit global component stylesheet; it contains global/site-specific selectors and is not an admin plugin stylesheet.

## 8. Proposed reuse matrix and decisions

| Control family | Preferred implementation | New component? | Rationale |
|---|---|---:|---|
| Color picker | WordPress `ColorPicker` inside existing plugin field/error wrapper | No general new component; a narrow adapter only if repeated behavior requires it | Stable WP component covers visual color selection; wrapper preserves plugin errors and empty inheritance. |
| Numeric range | WordPress `RangeControl` integrated into existing `NumberControl` contract | Extend existing component only if needed | RangeControl already includes precise number entry; avoid two independent numeric systems. |
| Fixed single choice | WordPress `RadioControl` | No | Stable and semantically correct for exclusive choices. |
| Template previews | Local semantic radio-card markup | No reusable abstraction initially | Preview cards are specific to this one template set; no stable WP component provides this presentation. |
| Text/select/toggle | Existing plugin controls | No | Existing controls already cover behavior, descriptions, validation, and visual integration. |
| Media selection | Existing `MediaPickerControl` | No | Existing WordPress Media Library workflow is already implemented. |
| Typography preview | Not required | No | Not necessary to modernize the current control or meet the saved-settings contract. |

No new UI dependency is justified by this audit.

## 9. Regression and verification plan

The following existing tests and contracts must remain valid:

| Existing coverage / source | Relevant contract |
|---|---|
| `tests/admin-settings.test.ts` | Client settings shape and Styles-tab reset, including resetting `login_register.template_id` to `basic`. |
| `tests/e2e/admin-tabs.spec.ts` | Styles panel control presence and current numeric sentinel defaults. |
| `tests/phpunit/SettingsTest.php` | PHP defaults, validation, normalization, and persisted settings contract. |
| `tests/phpunit/AuthenticationFormRendererTest.php` | Safe rendering of logo/copyright and renderer behavior. |
| `docs/specs/authentication-embeds.md` | Site-wide defaults, template inheritance, and per-instance override precedence. |
| `docs/specs/admin-settings-panel.md` | Full settings object, REST save, validation, and capability/nonce contract. |

### Required tests for M27.2–M27.5

- Color: empty/inherited state, 3-digit hex, 6-digit hex, invalid values, no alpha, case normalization, server field errors, and saved/reloaded values.
- Numeric: min/max boundaries, step behavior, exact number entry, invalid values, and the `-1` / `0` inheritance sentinels.
- Choices: every allowed alignment/site-name-position/template value, selected-state rendering, keyboard operation, and RTL/LTR labels.
- Branding: Media Library select/change/remove, invalid/non-image attachment rejection, site-name 100-character limit, copyright 250-character limit, and terms page `0` / valid published page behavior.
- Lifecycle: edit draft, save, reload, reset Styles tab, cancel/confirm Reset All, and confirm reset remains unsaved until Save.
- Frontend contract: verify template rendering, empty/inherited color behavior, radius/width sentinel behavior, and block/shortcode overrides remain unchanged.
- Runtime: verify the chosen WordPress component APIs in the declared minimum supported WordPress version (7.1.5) and current supported runtime. Package-lock availability alone is not runtime compatibility evidence.
- Accessibility and localization: keyboard-only use, focus visibility, labels/group names, screen-reader announcements, long Persian strings, Persian numerals where relevant, RTL and LTR, and responsive layouts.

### Repository checks

Use the repository's existing commands; do not install tools or change CI for this task.

- `npm run lint:js`
- `npm run lint:css` (only if CSS is changed in implementation issues)
- `npm run typecheck`
- `npm test`
- `npm run build`
- Relevant WordPress admin E2E tests in the configured wp-env environment.

For this specification-only issue, no application tests need to be changed or executed. A Markdown diff review and link/path verification are the relevant checks.

## 10. Implementation issue handoff

| Issue | Approved focus from this audit |
|---|---|
| [M27.2 — Color controls](https://github.com/rezaelahidev/OTP-Plugin/issues/204) | Four color fields, WordPress ColorPicker, empty/inherited state, strict hex contract. |
| [M27.3 — Layout and typography](https://github.com/rezaelahidev/OTP-Plugin/issues/205) | RangeControl for bounded numbers with explicit sentinel handling; stable RadioControl for form alignment. |
| [M27.4 — Template and branding](https://github.com/rezaelahidev/OTP-Plugin/issues/206) | Five visual template choices; reuse current media, text, toggle, and select controls; include logo alignment and site-name position in the choice-control assessment. |
| [M27.5 — Regression and documentation](https://github.com/rezaelahidev/OTP-Plugin/issues/207) | Test matrix and compatibility checks defined above; update docs and localization only when implementation changes translatable strings. |

Before implementation starts, review this specification and resolve any disagreement about the recommended controls. Each implementation issue remains a separate branch and PR; the user reviews and merges each PR before the next issue begins.

## 11. Audit limitations and open verification

- The source audit confirms the exact package-lock version and the Gutenberg package export surface for `@wordpress/components@45.0.0`. It does not replace a runtime smoke test against the minimum supported WordPress release; that test belongs in implementation/regression work.
- This task did not change application code, CSS, settings, or frontend output.
- Visual acceptance at real WordPress admin viewport sizes and RTL/LTR remains an implementation-stage verification item.

## 12. Sources inspected

### OTP-Plugin

- `AGENTS.md`
- `package.json`, `package-lock.json`, `otp-plugin.php`
- `src/admin/components/SectionPanels.tsx`
- `src/admin/components/SettingsControls.tsx`
- `src/admin/components/MediaPickerControl.tsx`
- `src/admin/components/AdminShell.tsx`
- `src/admin/settings.ts`, `src/admin/settingsState.ts`
- `includes/Admin/Settings.php`
- `includes/Frontend/AuthenticationFormRenderer.php`
- `docs/specs/authentication-embeds.md`
- `docs/specs/admin-settings-panel.md`
- `docs/design-system/ui-kit-implementation-guide.md`
- `docs/lessons/ui-kit-design-system.md`
- `assets/css/admin.css`, `assets/css/ui-kit-tokens.css`
- `tools/ui-kit-source.json`
- `tests/admin-settings.test.ts`
- `tests/e2e/admin-tabs.spec.ts`
- `tests/phpunit/SettingsTest.php`
- `tests/phpunit/AuthenticationFormRendererTest.php`

### External canonical references

- [MeliPayamak UI Kit AI-HANDOFF.md](https://github.com/rezaelahidev/melipayamak-ui-kit/blob/main/AI-HANDOFF.md)
- [MeliPayamak UI Kit tokens.css](https://github.com/rezaelahidev/melipayamak-ui-kit/blob/main/styles/tokens.css)
- [WordPress Gutenberg `@wordpress/components@45.0.0` exports](https://github.com/WordPress/gutenberg/blob/%40wordpress/components%4045.0.0/packages/components/src/index.ts)
- [WordPress ColorPicker props](https://github.com/WordPress/gutenberg/blob/%40wordpress/components%4045.0.0/packages/components/src/color-picker/types.ts)
- [WordPress RangeControl props](https://github.com/WordPress/gutenberg/blob/%40wordpress/components%4045.0.0/packages/components/src/range-control/types.ts)
- [WordPress RadioControl props](https://github.com/WordPress/gutenberg/blob/%40wordpress/components%4045.0.0/packages/components/src/radio-control/types.ts)
- [WordPress ToggleGroupControl props](https://github.com/WordPress/gutenberg/blob/%40wordpress/components%4045.0.0/packages/components/src/toggle-group-control/types.ts)
