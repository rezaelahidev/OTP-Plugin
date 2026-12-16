> **Historical snapshot:** This document records the M15.3 admin presentation decisions. Its sender-related field ownership and references to legacy sender lines/toggles predate M16 and are superseded by the schema-v3 five-mode contract. Current sender fields live in General and are defined by [M16.8 provider runtime](./melipayamak-provider-runtime.md); do not reintroduce legacy line fields or sender toggles from this document.

# M15.3 — Professional Admin Settings UI/UX

## Objective

Improve the WordPress admin settings experience while retaining the existing sidebar navigation, nine tab IDs, panel semantics, React draft lifecycle, and server persistence boundary.

## Design contract

- Use the existing MeliPayamak UI Kit visual language: 46px primary actions, 28px primary horizontal padding, pill-shaped primary actions, 48px form controls, 1px #eaeff5 control borders, 3px control radius, and 13px 15px input padding.
- Keep the interface scoped to #otp-plugin-admin-app.
- Use a 12-column CSS Grid for panel cards. Cards use balanced six-column spans on wide desktop layouts; complex editors may span the full width. Collapse to one column at tablet/mobile widths.
- Remove the redundant white panel surface and excessive padding. Cards remain visually distinct with consistent borders, spacing, and hierarchy.
- Use local Tabler outline SVG assets for the WordPress menu icon, all nine navigation tabs, and the six Gutenberg inspector sections. Do not load icons remotely.
- Keep icons limited to navigation and the six inspector headings. Do not add decorative icons to dashboard cards, settings-card titles, save/reset/media/action buttons, or notices.
- Provide a breadcrumb showing the plugin settings root and current tab. Keep the current tab as the page heading.
- Notices remain contextual/actionable; normal state must not display success/error notices.
- Maintain keyboard operation, visible focus, screen-reader semantics, Persian translations, RTL/LTR behavior, and reduced-motion support.

## Visible field ownership

| Panel | Controls |
|---|---|
| General | MeliPayamak authentication profiles and credentials, delivery method, approved pattern body and ordered pattern variables |
| Login/Register | Verification mode, registration enablement, login path, default role, security limits, registration custom fields, post-login destination |
| OTP Settings | OTP length/expiry/resend, sender mode/line/smart backup lines, legacy sender line, SendVoiceLogic, SmartSMSLogic, Bale Bot and Voice OTP fallback |
| Styles | Authentication template, logo and copyright, colors, layout, spacing and typography |
| Advanced | Webhook enablement and URL only |
| WooCommerce Compatibility | Existing WooCommerce preferences |
| Logs | Existing privacy-safe logging preference |
| Test | Existing test OTP delivery workflow |
| Dashboard | Existing status and metric placeholders |

Presentation ownership is independent from storage ownership. Preserve every existing key, value, default, type, validation rule, API payload shape, and server-side contract. No database migration or settings schema version change is allowed.

## OTP delivery provider card presentation

- Keep the delivery method selector and approved pattern body ID in the same responsive two-column field grid when Pattern is selected; the body ID is hidden for other delivery methods.
- Collapse the paired controls to one column at the existing mobile breakpoint.
- Render provider guidance as semantic unordered lists, splitting translated description copy into individual items at sentence-ending periods.
- Preserve the existing delivery-method choices, pattern body ID storage path, defaults, validation, and provider runtime contract.

## Reset ownership

- General: authentication profile and provider configuration; preserve saved credential-configured flags.
- Login/Register: login/registration settings, advanced.custom_fields, and advanced.redirect_page_id; preserve OTP fallback and sender-line settings.
- OTP Settings: OTP settings, SendVoiceLogic/SmartSMSLogic, legacy sender line, and OTP fallback settings.
- Styles: visual settings and login_register.template_id.
- Advanced: webhook enablement and URL only.
- WooCommerce Compatibility and Logs: their existing respective settings.
- Dashboard and Test: no reset action.

Reset This Tab applies immediately without a confirmation modal, restores only the active tab's owned settings in the in-memory draft, and remains unsaved until the normal Save action succeeds. Reset All uses the WordPress-native confirmation modal documented in M15.4; confirming it stages the reset and never saves automatically.

## Tabler assets

- Source: https://github.com/tabler/tabler-icons
- License: MIT; see Tabler Icons license inventory at ../licenses/tabler-icons.md.
- All assets are bundled in assets/icons/tabler/; no remote requests or icon packages are introduced.

## Acceptance and regression coverage

1. All nine tabs render and expose one corresponding Tabler navigation icon.
2. All six Gutenberg inspector section headers use their corresponding local Tabler icon.
3. The WordPress admin menu uses the bundled local SVG as a base64 data URI, with a Dashicon fallback only if the asset is missing.
4. Every tab's controls appear under the approved visible ownership map, without changing their storage keys.
5. Reset This Tab applies immediately to the active panel's complete settings ownership, preserves unrelated values and saved credential status, and remains staged until Save.
6. Reset All requires the M15.4 WordPress-native confirmation modal and remains staged until Save.
7. Content panels use the shared responsive grid, with full-width complex editors and a single-column mobile layout.
8. Breadcrumb and page title follow the active tab.
9. RTL/LTR, keyboard navigation, focus visibility, translation, and reduced-motion behavior remain intact.
10. JavaScript quality, unit tests, admin Playwright, Gutenberg Playwright, PHP lint/PHPCS, PHPUnit, build, and localization CI must pass on the final PR head.

## Explicit non-goals

No provider/runtime behavior, authentication flow, WooCommerce integration, webhook execution, credential transport, save endpoint, REST schema, external dependency, or public-facing template behavior is changed by M15.3.
