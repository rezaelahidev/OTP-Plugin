# M27.5 — Styles Panel Regression and Verification Report

**Issue:** [#207](https://github.com/rezaelahidev/OTP-Plugin/issues/207)  
**Milestone:** M27 — Modern Styles Panel Controls  
**Recovery baseline:** M27.4 recovered from commit `e8812a8f03c080cff5914e44e4f9fc4b23c69f4e`.

## 1. Compatibility contract

M27 modernizes admin controls only. It must not change the frontend authentication experience, settings schema, REST contract, renderer behavior, template markup, or per-instance precedence.

- Template remains `login_register.template_id`; allowed values: `basic`, `digikala`, `snapp`, `tapsi`, `occasion`; default: `basic`.
- Presentation settings remain under the existing `styles` group. No key rename, migration, or new saved setting.
- Empty colors inherit template colors. Colors accept empty or 3-/6-digit hex and are normalized to lowercase.
- Border radius `-1` inherits template radius; content width `0` inherits template width. Explicit ranges: radius 0–40 px, width 280–1000 px, spacing 8–48 px, font size 12–24 px.
- Form/logo alignment values remain `left`, `center`, `right`; site-name position remains `before`, `after`, `above`, `below`.
- Site name and copyright limits remain 100 and 250 characters. Logo and terms-page IDs remain local WordPress references.
- Explicit block, shortcode, and Elementor presentation attributes override site-wide defaults. Empty/reset embed values inherit site-wide settings; instance rendering must not mutate saved settings.
- Styles reset restores Styles-owned settings and the template to defaults as an unsaved draft.

## 2. Coverage added by M27

| Area | Evidence in repository | Current verification status |
|---|---|---|
| Color selection | `tests/admin-color-picker.test.tsx`, `tests/e2e/admin-tabs.spec.ts` | Tests authored; not executed. |
| Numeric controls and sentinels | `tests/admin-styles-layout-controls.test.tsx`, `tests/phpunit/SettingsTest.php` | Tests authored; not executed. |
| Template and branding controls | `tests/admin-media-picker.test.tsx`, `tests/e2e/admin-tabs.spec.ts` | Tests authored; not executed. |
| Settings persistence and numeric validation | `tests/phpunit/SettingsTest.php` | New round-trip, inheritance sentinel, numeric boundary, and below-minimum tests authored; not executed. |
| Choice and branding validation | `tests/phpunit/SettingsTest.php` | Added round-trip coverage for all five template IDs, all form/logo alignment values, all site-name positions, both visibility toggles, and the 100-/250-character text limits; invalid enums, boolean types, over-limit text, and negative logo IDs are rejected in tests. Authored; not executed. |
| Terms-page selection validation | `tests/phpunit/SettingsTest.php` | Added positive published-page selection and rejection coverage for draft pages and non-page post types. Authored; not executed. |
| Styles save/reload persistence | `tests/e2e/admin-tabs.spec.ts` | Added a browser test that saves changed template, branding, alignment, and numeric values, reloads the admin page, verifies persisted values, and restores the original settings. Authored; not executed. |
| Instance override isolation | `tests/phpunit/AuthenticationFormRendererTest.php` | New test covers selected presentation overrides and saved-settings immutability; not executed. |
| Responsive template grid | `tests/e2e/admin-tabs.spec.ts` | New assertions cover 700px and 390px viewports; not executed. |

The following pre-existing tests were also checked against the M27.1 inventory during this recovery audit:

| Contract | Existing evidence |
|---|---|
| Defaults and reset ownership | `tests/admin-settings.test.ts` covers resetting the Styles tab (including the template) to defaults without mutating persisted state; `tests/phpunit/SettingsTest.php` covers activation defaults and legacy safe defaults. |
| Persisted style values and validation | `tests/phpunit/SettingsTest.php` covers site-wide style persistence, invalid style values, template/branding allowlists, and non-image logo rejection. |
| Frontend templates and presentation | `tests/phpunit/AuthenticationFormRendererTest.php` covers shared markup across supported templates, template fallback, branding toggles, selected logo/copyright rendering, Persian visible copy, RTL/LTR markup, and mobile style rules. |
| Per-instance block/shortcode overrides | `tests/phpunit/AuthenticationEmbedControllerTest.php` covers presentation overrides through block and shortcode; `AuthenticationFormRendererTest.php` covers override precedence and inherited values. |
| Frontend embedding | `tests/e2e/authentication-frontend.spec.ts` covers real shortcode instances and the landing-page shell's width behavior. |

This is a source-level coverage audit, not proof that the suites pass. It also does not establish that every control has been exercised in a live browser or that every visual template preview exactly matches its frontend template.

## 3. Additional tests restored in this recovery

- Settings round-trip test covers empty and explicit colors, both inheritance sentinels, and lower/upper numeric boundaries; it re-reads saved settings after each case.
- Additional settings tests cover every allowed template ID, every form/logo alignment value, every site-name position, logo/copyright visibility booleans, maximum site-name/copyright lengths, and invalid values for these contracts.
- Numeric validation test rejects values below each supported minimum and checks the field-specific error path.
- Renderer test verifies instance-level template, color, radius, width, spacing, font size, and alignment overrides while checking that saved site-wide settings remain unchanged.
- E2E assertions verify the template grid at tablet and narrow mobile widths.
- A dedicated Styles E2E scenario now changes template, branding text/toggles, alignment, and numeric values; saves through the real settings endpoint; reloads the admin page; verifies the persisted values; and restores the original settings.
- Terms-page validation tests now accept a published local page and reject draft pages and non-page post types.
- E2E keyboard assertions exercise arrow-key navigation in logo alignment, site-name position, and form alignment radio groups; template selection also has a keyboard interaction assertion.

## 4. Documentation authority

- `docs/specs/m27-1-styles-controls-modernization.md`: approved control inventory and implementation specification.
- `docs/specs/authentication-embeds.md`: site-wide defaults, template inheritance, and per-instance override precedence.
- `docs/specs/admin-settings-panel.md`: persisted settings shape, REST save, validation, and reset ownership.
- `docs/specs/authentication-templates.md` and `docs/specs/authentication-landing-page.md`: frontend template/rendering contract.
- UI Kit tokens are generated by `tools/generate-ui-kit-tokens.mjs`; portal scopes belong in the generator, not only component CSS.

## 5. Verification status

Tests are added/extended in this PR but have **not been executed**. No CI workflow was initiated.

Manual visual acceptance remains necessary in a supported WordPress admin runtime at desktop, tablet, and narrow mobile widths, in both Persian/RTL and English/LTR. Check portal placement, custom color editor, keyboard focus, translated labels, and screen-reader announcements.

## 6. Known limitations

- The M27 test additions do not yet constitute exhaustive regression coverage for every Styles setting and every supported frontend template. The MediaPickerControl tests use a mocked WordPress media frame; a real Media Library interaction still requires dedicated runtime verification.
- The dedicated Styles save → reload → verify E2E scenario is now authored but has not been executed. It does not yet verify persisted color-picker values or exercise a real Media Library modal session.
- Template cards are schematic visual previews; a manual comparison against each real frontend template is still required.
- Component/E2E tests do not replace a manual screen-reader audit.
- This report does not claim runtime compatibility is proven on every supported WordPress version.
- The local `test:wp-env` workflow has previously encountered an environment/bootstrap response parsing failure; if it recurs, report the exact failure rather than treating the suite as passed.
- The added M27.3 palette labels require the PO/POT and generated JavaScript catalog updates already present in the M27.3 implementation.

## 7. Out of scope

No frontend redesign, settings migration, new UI dependency, CI configuration, global WordPress CSS, or unrelated refactoring.
