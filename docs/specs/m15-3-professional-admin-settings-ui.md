# M15.3 — Professional Admin Settings UI/UX

## Status

- Issue: [#53 — M15.3 Professional Admin Settings UI/UX](https://github.com/rezaelahidev/OTP-Plugin/issues/53)
- Branch: `feat/m15-3-professional-admin-settings-ui`
- Status: approved for implementation
- Baseline: `main` after M15.2 / PR #57
- Design source: [MeliPayamak UI Kit](https://github.com/rezaelahidev/melipayamak-ui-kit)
- Icon source: [Lucide](https://lucide.dev), ISC license

## Goal

Polish the existing WordPress admin settings interface while retaining the sidebar tablist/content-panel architecture, the current settings contract, and WordPress-native interaction semantics.

## Verified baseline

- The admin shell is rendered by `AdminShell`, `SectionNavigation`, and `SectionPanels`.
- Nine settings tabs are registered in `src/admin/tabs.ts`: Dashboard, General, Login/Register, OTP Settings, Styles, WooCommerce Compatibility, Logs, Test, and Advanced.
- `SectionPanels` owns the current tab content and the reset actions. `AdminShell` owns the settings draft, credential changes, save lifecycle, and reset confirmation.
- Both reset actions are staged in the draft and persisted only through the existing Save settings action. Reset All already uses a confirmation prompt. Reset This Tab does not require confirmation.
- The six Gutenberg inspector `PanelBody` sections are Form and registration, Logo and branding, Copyright and attribution, Colors, Layout and shape, and Typography and spacing.
- The existing admin E2E suite checks all nine tab/panel relationships and core Styles/Test controls.
- PR #49 introduced the MeliPayamak provider settings/runtime and administrator test-send behavior. Do not regress its protected test action, credentials redaction, or delivery-mode-specific configuration.
- PR #56 established server-authoritative validation mirrored by the admin UI and required repository-wide lint after helper/JSX changes.
- PR #57 established that native controls remain the sole state-owning and accessible controls; decorative layers must not intercept pointer input. Its real-browser pointer and RTL/LTR checks remain required.

## Existing settings information architecture

Keep all persisted setting keys and their current owning sections:

| Existing panel | Existing content groups |
|---|---|
| Dashboard | Provider connection status and unavailable account/usage/credit summaries |
| General | MeliPayamak authentication profile, credentials, sender logic, provider configuration |
| Login/Register | Login path, registration role, failed-attempt and lockout controls, fallback methods |
| OTP Settings | OTP length, expiry, resend delay, sender mode and conditional sender lines |
| Styles | Authentication template, logo/copyright, colors, radius, width, spacing, font size, alignment |
| WooCommerce Compatibility | Checkout behavior, billing phone metadata compatibility, login-before-checkout |
| Logs | Error-reporting preference |
| Test | Recipient and protected administrator test-code action with provider readiness feedback |
| Advanced | Registration custom fields, webhook configuration, post-login destination |

Field placement may be refined only where the existing control inventory demonstrates a clear information-architecture improvement. Do not duplicate controls or change setting keys, values, defaults, validation, option shape, capability checks, REST contracts, or runtime behavior.

## Design requirements

1. Preserve the sidebar navigation and corresponding content panels.
2. Add a consistent page breadcrumb/context line and stronger page/panel heading hierarchy; retain localized text and correct document direction.
3. Improve panel descriptions, card grouping, whitespace, field layout, and action hierarchy using existing UI Kit tokens and WordPress conventions.
4. Align controls and cards with the UI Kit: restrained neutral surfaces, brand-green primary action, consistent spacing, readable labels/help/error text, and visible focus.
5. Provide one consistent Lucide SVG icon set for all nine admin tabs, all six Gutenberg PanelBody sections, and admin actions where the icon improves recognition. Use inline/local SVG paths, not a runtime CDN or a new runtime dependency. Keep icons decorative when adjacent text already names the action; hide them from assistive technology.
6. Verify Lucide ISC license and add a local attribution/license note. Do not introduce paid, proprietary, or unverified SVG assets.
7. Make Reset This Tab and Reset All visually distinct. Reset All must retain explicit confirmation. Both remain staged until Save; do not alter credential-clear staging or persistence semantics.
8. Present success, pending, warning, and error feedback with appropriate accessible status/alert semantics. Do not change the save lifecycle or provider test action.
9. Preserve WordPress-native keyboard operation, tab/panel ARIA relationships, visible focus, screen-reader announcements, translations, RTL/LTR, and reduced-motion behavior.
10. Support desktop, tablet, and narrow mobile widths without horizontal page overflow.

## Icon map

| Surface | Icon concept |
|---|---|
| Dashboard | layout-dashboard |
| General | settings |
| Login/Register | users |
| OTP Settings | shield-check |
| Styles | palette |
| WooCommerce Compatibility | shopping-bag |
| Logs | scroll-text |
| Test | send |
| Advanced | sliders-horizontal |
| Gutenberg: Form and registration | user-round |
| Gutenberg: Logo and branding | image |
| Gutenberg: Copyright and attribution | badge-check |
| Gutenberg: Colors | palette |
| Gutenberg: Layout and shape | layout-dashboard |
| Gutenberg: Typography and spacing | type |
| Save settings | save |
| Reset this tab | rotate-ccw |
| Reset all | rotate-ccw (with stronger destructive-action treatment and text) |
| Mobile back | arrow-left / arrow-right according to direction |
| Test send | send |
| Credential clear/cancel actions | key-round / undo-2 where helpful |

Use the same stroke weight, viewBox, dimensions, and color inheritance across surfaces. RTL changes layout direction, not the semantic meaning of icons except directional navigation.

## Accessibility and responsive acceptance

- Tablist and panels keep their current IDs, roles, selected state, controls/labelledby relationships, and keyboard navigation.
- Every icon-only element has an accessible name; icons paired with visible text are decorative.
- Focus indicators remain visible on dark sidebar and light content surfaces.
- Notices use `role="status"` for non-urgent updates and `role="alert"` for actionable errors.
- Test pointer target, keyboard, and native control behavior in a real browser; JSDOM alone is insufficient for hit testing.
- Verify Persian locale/RTL and English/LTR at desktop and mobile widths, including 1440, 1280, 768, 390, and 360 CSS pixels.
- No horizontal overflow; mobile navigation/back behavior remains intact.

## Test plan

- Extend component/unit coverage for icon mapping and accessible names where applicable.
- Extend WordPress Playwright coverage for all tabs, headings/breadcrumb, button icons, reset staging/confirmation, notices, keyboard/focus, and RTL/LTR.
- Keep existing settings-field presence assertions and add inventory assertions for any field whose placement changes.
- Test the six Gutenberg PanelBody sections in the editor and confirm each has its expected icon without changing block attributes.
- Run the exact repository-wide checks: `npm run lint:js`, `npm run lint:css`, `npm run typecheck`, `npm test`, authentication browser suite, real WordPress wp-env/PHPUnit/PHPCS/E2E, and localization quality through CI.
- Do not claim a command passed unless its result is available.

## Persistence and compatibility invariants

- No changes to option names, persisted keys, schema version, defaults, or normalization.
- No changes to server-side validation or provider delivery semantics.
- No changes to credential redaction, capability/nonce boundaries, or test-send readiness/security.
- Reset current tab and Reset All remain draft-only until the existing Save settings action succeeds.
- Do not modify `melipayamak-agents`.

## Delivery

- Dedicated branch: `feat/m15-3-professional-admin-settings-ui`.
- One issue-scoped PR linked to #53; never commit to `main` or `master`.
- Use Conventional Commits for every commit: `<type>(<scope>): <imperative summary>`.
- Run independent read-only review against issue #53 and this specification.
- Add one consolidated PR conversation comment with decisions, changed files, exact validation evidence, CI findings/fixes, limitations, and durable lessons.
