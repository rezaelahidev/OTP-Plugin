# M15.3 — Professional Admin Settings UI/UX

## Status

- Issue: [#53 — M15.3 Professional Admin Settings UI/UX](https://github.com/rezaelahidev/OTP-Plugin/issues/53)
- Branch: `feat/m15-3-professional-admin-settings-ui`
- Status: approved for implementation
- Baseline: `main` after M15.2 / PR #57
- Design source: [MeliPayamak UI Kit](https://github.com/rezaelahidev/melipayamak-ui-kit)
- Icon source: [Tabler Icons — Tabler Icons Outlined](https://www.Tabler Icons.com/collection/eva-ui-icons-outlined/), MIT license; original author assets are bundled locally and documented in `docs/licenses/Tabler Icons-eva-icons.md`

## Goal

Redesign every WordPress admin settings content panel with a modern, responsive card layout; correct the settings information architecture by relocating fields to the tabs that match their administrator task; and use Tabler Icons-sourced icons consistently in the admin and Gutenberg inspector. Preserve the sidebar tablist/content-panel architecture, all persisted setting contracts, and WordPress-native interaction semantics.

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
| General | Active authentication profile; Legacy WebService username/password; Console REST auth-token profile; OTP delivery method; approved-pattern body ID and ordered pattern argument/part editor. |
| Login/Register | Verification method; registration enablement; login-path enablement/value; default role; maximum failed attempts; lockout duration; registration custom-field builder; post-login destination. Custom fields and destination retain their existing `advanced.*` storage keys. |
| OTP Settings | OTP length, expiry, resend delay, sender mode, sender line, conditional backup sender lines, and the existing login line number; SendVoiceLogic and SmartSMSLogic routing preferences; Bale Bot and Voice OTP fallback toggles. |
| Styles | Authentication template; logo visibility and Media Library attachment; copyright visibility/text; background, text, accent and border colors; border radius; form width; field spacing; base font size; form alignment. |
| WooCommerce Compatibility | WooCommerce checkout integration; billing-phone metadata compatibility; force-login-before-checkout behavior. |
| Logs | Error-reporting preference. |
| Test | Recipient phone number; provider-readiness feedback; explicit administrator test-code action with charge warning and success/error status. |
| Advanced | Webhook enablement and URL. Registration custom fields and post-login destination are displayed in Login/Register but keep their existing `advanced.custom_fields` and `advanced.redirect_page_id` persistence paths. |

### Field-placement decision

M15.3 explicitly relocates fields where the current tab did not match the administrator's task:

- Move registration custom fields and post-login destination from Advanced to Login/Register. Both directly configure account creation and the post-authentication journey.
- Move SendVoiceLogic and SmartSMSLogic from General to OTP Settings, alongside OTP sender and delivery configuration.
- Move Bale Bot and Voice OTP fallback toggles from Login/Register to OTP Settings because they represent alternate delivery channels, not authentication policy.
- Keep provider authentication profiles, credentials, delivery method, approved pattern body and ordered arguments together in General.
- Move the legacy login line number into OTP Settings beside sender configuration; do not rename or reinterpret its persisted meaning.

These are presentation/ownership changes only. Do not rename, migrate, delete, or reshape any setting key. Reset This Tab must follow visible field ownership: Login/Register resets the relocated custom fields and destination while preserving the template selection, line number, and fallback toggles now owned by other tabs; OTP Settings resets its delivery toggles, line number, and the existing `general.*` routing booleans; Styles resets `styles.*` and `login_register.template_id`; Advanced resets webhook fields only. General resets provider/credential configuration without clearing routing preferences. Every reset remains staged until Save.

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
4. Redesign each settings tab as a responsive content grid of modern cards with consistent header/body hierarchy, whitespace, descriptions, field groupings, and action placement. Complex editors span the full content width; simpler groups use a two-column desktop layout and collapse to one column at tablet/mobile widths.
5. Use the official Tabler Icons outline SVGs for all nine admin navigation tabs, all six Gutenberg `PanelBody` section headers, and the WordPress admin menu icon. Bundle the SVGs locally; do not use SVGRepo, Eva, Lucide, remote SVG/CDN requests, or new runtime dependencies.
6. Keep a provenance/licence record in `docs/licenses/tabler-icons.md`, including the official Tabler source, exact bundled asset inventory, and MIT licence text. Do not use any asset whose source/licence cannot be verified.
7. Avoid icon overuse: do not render decorative icons in dashboard metrics, settings-card headings, panel titles, notices, save/reset controls, media controls, credential actions, or other action buttons. Keep these surfaces text-led.
8. Make Reset This Tab and Reset All visually distinct. Reset All must retain explicit confirmation. Both remain staged until Save; do not alter credential-clear staging or persistence semantics.
9. Present success, pending, warning, and error feedback with appropriate accessible status/alert semantics. Do not change the save lifecycle or provider test action.
10. Preserve WordPress-native keyboard operation, tab/panel ARIA relationships, visible focus, screen-reader announcements, translations, RTL/LTR, and reduced-motion behavior.
11. Support desktop, tablet, and narrow mobile widths without horizontal page overflow.

## Icon map

| Surface | Official Tabler outline asset |
|---|---|
| WordPress admin menu | `device-mobile-message.svg` |
| Dashboard | `home-2.svg` |
| General | `settings.svg` |
| Login/Register | `users.svg` |
| OTP Settings | `shield-check.svg` |
| Styles | `palette.svg` |
| WooCommerce Compatibility | `shopping-bag.svg` |
| Logs | `file-text.svg` |
| Test | `send.svg` |
| Advanced | `adjustments-horizontal.svg` |
| Gutenberg: Form and registration | `user.svg` |
| Gutenberg: Logo and branding | `photo.svg` |
| Gutenberg: Copyright and attribution | `rosette-discount-check.svg` |
| Gutenberg: Colors | `palette.svg` |
| Gutenberg: Layout and shape | `layout-dashboard.svg` |
| Gutenberg: Typography and spacing | `typography.svg` |

The palette asset is shared between the Styles navigation tab and Gutenberg Colors section. All SVGs are local under `assets/icons/tabler/`; the WordPress menu icon is encoded from the local SVG. No icon is used for card headings or action controls.
## Icon map

| Surface | Tabler Icons Eva outline asset |
|---|---|
| Dashboard | `home-outline.svg` |
| General | `settings-outline.svg` |
| Login/Register | `people-outline.svg` |
| OTP Settings | `shield-outline.svg` |
| Styles | `color-palette-outline.svg` |
| WooCommerce Compatibility | `shopping-bag-outline.svg` |
| Logs | `file-text-outline.svg` |
| Test | `paper-plane-outline.svg` |
| Advanced | `settings-2-outline.svg` |
| Gutenberg: Form and registration | `people-outline.svg` |
| Gutenberg: Logo and branding | `image-outline.svg` |
| Gutenberg: Copyright and attribution | `award-outline.svg` |
| Gutenberg: Colors | `color-palette-outline.svg` |
| Gutenberg: Layout and shape | `grid-outline.svg` |
| Gutenberg: Typography and spacing | `text-outline.svg` |
| Save settings | `save-outline.svg` |
| Line number card | `phone-outline.svg` |
| Credential profile actions | `lock-outline.svg` |
| Reset this tab / Reset all | `refresh-outline.svg` (Reset All retains explicit confirmation and destructive-action text) |
| Mobile back / forward | `arrow-back-outline.svg` / `arrow-forward-outline.svg` |
| Add/remove/reorder actions | `plus-outline.svg`, `trash-2-outline.svg`, `arrow-up-outline.svg`, `arrow-down-outline.svg` |

Use the same visual weight, viewBox, dimensions, and color inheritance across surfaces. RTL changes layout direction, not the semantic meaning of icons except directional navigation.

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
