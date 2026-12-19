# M18.1 — First-use Usage Guide Foundation

## Status
Implemented and merged in [PR #94](https://github.com/rezaelahidev/OTP-Plugin/pull/94). Issue #87 is complete. The activation lifecycle and native Guide shell are verified by the M18.5 coverage work in issue #91.

## Goal
Introduce a short, informational first-use guide that explains how OTP-Plugin's login/registration experience works and how to place it on the frontend. This is not a setup wizard and must never configure the plugin.

## User journey
1. An administrator activates OTP-Plugin on a genuinely fresh installation.
2. The activation callback records a one-time redirect marker for the activating administrator only. It does not initialize or change business settings.
3. On the next admin request, the guide lifecycle redirects that administrator to `admin.php?page=melipayamak-otp&guide=1`.
4. The plugin settings page consumes the one-time query flag and opens the native WordPress `Guide` component automatically.
5. The guide uses the `Guide` component's `pages` API so its pages follow the same native welcome-guide interaction used by the WordPress Site Editor.
6. The administrator can finish/dismiss the guide and reopen it later through the persistent **Usage guide** action in plugin settings.

## Scope boundaries
- M18.1 owns activation detection, the one-time redirect, guide mounting, and a minimal welcome page.
- M18.2 adds the concise welcome copy and animated Basic-template demonstration; see `m18-2-basic-template-guide-demo.md`.
- M18.3 adds the frontend placement instructions for the Gutenberg block and shortcode.
- M18.4 completes navigation, dismissal, and revisit behavior.
- M18.5 verifies the complete guide lifecycle, accessibility, localization, and documentation.
- The guide does not collect credentials, configure providers/sender modes, change authentication policy, modify appearance, validate setup, or persist setup progress/completion.

## Activation and compatibility
- Register the guide activation callback before `Settings::activate()` so it can distinguish a fresh install by checking whether `melipayamak_otp_settings` already exists.
- Store the pending redirect marker in user meta for the activating administrator; do not use a site-wide transient that could redirect a different administrator.
- On `admin_init`, redirect only when the current user owns the pending marker, can manage plugin settings, and is in a normal admin request (not AJAX or cron).
- Use a fixed local admin destination and `wp_safe_redirect()`; never accept a redirect URL from request input.
- Consume the marker before redirecting so it cannot loop.
- Existing installations, upgrades while active, and reactivation with existing settings must not be forced into the guide.
- The `guide=1` query flag is consumed by the React settings page and removed from browser history after opening.

## Native WordPress component
- Use `Guide` from `@wordpress/components`, with its `pages`, `contentLabel`, `onFinish`, and native navigation controls.
- Do not implement a custom Modal, wizard stepper, progress bar, bespoke focus manager, or parallel keyboard navigation.
- Keep the guide content localized and apply the user's RTL/LTR direction to page content.
- Preserve the native component's accessibility, focus handling, keyboard behavior, and dismissal model.

## Design system
- Follow `rezaelahidev/melipayamak-ui-kit` as the shared visual source of truth; do not edit the UI Kit repository.
- Read `AI-HANDOFF.md`, `styles/tokens.css`, `styles/components.css`, and `tokens/tokens.json` before adding custom styles.
- Prefer native WordPress Guide styling. Keep any plugin-specific content styles minimal, token-based, and namespaced to `.otp-usage-guide`.
- Preserve the existing OTP-Plugin admin shell, Persian localization, RTL/LTR support, and responsive behavior.

## Security and non-destructive behavior
- Activation markers are user-scoped and consumed once.
- Require the administrator capability for the redirect and the plugin settings page.
- The guide does not use a REST endpoint or browser storage for setup state.
- Opening, navigating, finishing, or reopening the guide must not write `melipayamak_otp_settings`, credentials, provider configuration, or authentication settings.

## Verification matrix
| Area | Required coverage |
|---|---|
| Activation | Fresh activation records a marker for the activating administrator |
| Existing installs | Existing settings prevent the activation marker |
| Redirect | Only the matching administrator is redirected; marker is consumed once |
| UI | `Guide` renders only for the explicit activation flag or manual open |
| Native behavior | Finish/dismiss uses the WordPress Guide callback and built-in controls |
| Safety | No business settings or credentials are changed |
| Localization | New strings use the plugin text domain and Persian catalogs |
| Regression | Existing admin settings and frontend authentication behavior remain unchanged |

Automated tests must not send live SMS. Run every repository CI gate in `.github/workflows/ci.yml`; report exact results and do not claim unrun checks passed.
