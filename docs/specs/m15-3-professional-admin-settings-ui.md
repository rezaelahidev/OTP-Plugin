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

This inventory was checked against `src/admin/tabs.ts`, the `panels` map and reusable controls in `src/admin/components/SectionPanels.tsx`, `src/admin/settings.ts`, the nine-tab real-browser test, and the M14 provider integration introduced by PR #49. It is not inferred from tab names.

| Existing panel | Verified controls and content groups |
|---|---|
| Dashboard | Connection status; active lines; SMS sent/received today; credits and entitlements. Account/usage values are explicitly unavailable and the dashboard does not initiate a connection check. |
| General | Active authentication profile; Legacy WebService username/password; Console REST auth-token profile; OTP delivery method; approved-pattern body ID and ordered pattern argument/part editor; SendVoiceLogic and SmartSMSLogic. |
| Login/Register | Verification method; registration enablement; login line number; login-path enablement/value; default role; maximum failed attempts; lockout duration; Bale Bot and voice OTP fallback toggles. |
| OTP Settings | OTP length, expiry, resend delay, sender mode, sender line, and conditional backup sender lines. |
| Styles | Authentication template; logo visibility and Media Library attachment; copyright visibility/text; background, text, accent and border colors; border radius; form width; field spacing; base font size; form alignment. |
| WooCommerce Compatibility | WooCommerce checkout integration; billing-phone metadata compatibility; force-login-before-checkout behavior. |
| Logs | Error-reporting preference. |
| Test | Recipient phone number; provider-readiness feedback; explicit administrator test-code action with charge warning and success/error status. |
| Advanced | Registration custom fields (label, key, type, required/options); webhook enablement and URL; post-login redirect page. |

### Field-placement decision

No existing setting is moved in M15.3. The verified groups already map to distinct administrator tasks, and moving controls would add risk without evidence of a navigation or discoverability problem. The M14 additions remain in General because authentication profile, credentials, delivery method, pattern body and its ordered variables form one provider-configuration workflow. OTP timing and sender controls remain in OTP Settings; the test-send action remains in Test. The existing field IDs and the E2E field-presence assertions remain stable.

Dashboard values that the plugin cannot currently retrieve remain visibly unavailable; this work does not fabricate metrics or add a new account API call.

## Design references and applied principles

- The MeliPayamak UI Kit `AI-HANDOFF.md` and `styles/tokens.css` are the primary visual source: brand green `#6ac847`, neutral palette, 5px card radius, 48px form controls, 46px primary actions, and the documented 1280/1440, 768, 390, and 360 viewport checks. The admin stylesheet already exposes corresponding scoped color, spacing, radius, and shadow tokens, so this change reuses them instead of creating a parallel token system.
- The UI Kit specifies IRANSans, but the OTP-Plugin README and admin-shell specification explicitly state that the copied font files are internal/local use only until public redistribution rights are confirmed. M15.3 therefore keeps the existing safe Tahoma/Arial admin font stack; changing or publicly bundling IRANSans is out of scope until licensing is cleared.
- [Good Admin Panel Design](https://aspirity.com/blog/good-admin-panel-design) reinforces fixed sidebar/content separation, obvious active-section context, simple restrained color, and low-distraction icons. M15.3 therefore keeps the existing sidebar architecture, adds breadcrumb/panel context, and uses icons as secondary navigation/action cues rather than decoration.
- The admin panel is task-oriented rather than a marketing surface: Save remains in the persistent sidebar footer, panel reset actions stay together in the content header, and Reset All requires explicit confirmation. No animation or visual effect is added where it does not improve task feedback.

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
- Verify the PHP admin mount emits `fa-IR`/RTL and `en-US`/LTR metadata; run the responsive Playwright viewport matrix in the default English/LTR admin locale at 1440, 1280, 768, 390, and 360 CSS pixels. Persian translations are verified by the localization quality pipeline..
- No horizontal overflow; mobile navigation/back behavior remains intact.

## Test plan

- Extend component/unit coverage for icon mapping and accessible names where applicable.
- Extend WordPress Playwright coverage for all tabs, headings/breadcrumb, button icons, reset staging/confirmation, provider-readiness notices, keyboard navigation/focus, and responsive LTR layouts; PHPUnit covers the Persian RTL and English LTR admin mount metadata.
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
