# M18.5 — First-use guide integration and verification

## Status
Implementation and final regression coverage are in [PR #104](https://github.com/rezaelahidev/OTP-Plugin/pull/104) for issues #90 and #91. Do not close the issues or mark this specification complete until the required CI jobs pass.

## Verification scope
Verify the whole informational guide as one feature while preserving the M18.1–M18.3 contracts:
- Fresh activation records a pending marker only for the activating administrator, redirects once to the plugin settings screen, and opens the native Guide.
- Existing installations and reactivation with existing business settings do not schedule the guide.
- The guide contains the welcome/Basic preview, Gutenberg block instructions, and shortcode instructions in that order.
- Native Guide controls handle navigation, Escape dismissal, finish, and focus return.
- Dismissal suppresses future automatic opening; the persistent settings action reopens at the welcome page.
- The Styles action closes the guide and navigates to the existing Styles tab without saving or changing settings.
- Opening, navigating, dismissing, finishing, and reopening do not issue authentication/provider requests or a settings-save request and do not mutate the normalized settings snapshot.
- The Basic preview remains decorative, uses synthetic masked values, respects verification mode/OTP length, and has a stable reduced-motion state.
- The block and shortcode identifiers are verified against their registered implementation.
- Guide content and surrounding admin layout support Persian/RTL and English/LTR; the guide remains usable at narrow viewport widths.

## Test coverage
| Layer | Coverage |
|---|---|
| PHPUnit | Fresh activation, existing-installation guard, user-scoped marker, one-time consumption, capability guard, no business-option mutation, registered block/shortcode identifiers |
| Jest | Basic preview policy states, synthetic/inert content, RTL direction, shortcode copy/fallback/status, Styles action |
| Playwright | Activation destination rendering, no auth requests, native Guide navigation, Escape dismissal, focus return, manual reopen at welcome, Finish, no business requests/settings mutation, block/shortcode guidance, Styles navigation, narrow viewport, reduced motion |
| Localization | POT, Persian PO/MO, generated Jed catalog; no missing or obsolete source strings |
| CI | JavaScript quality, WordPress integration/E2E on PHP 8.3 and 8.4, localization quality |

## Non-goals
- No setup wizard, progress/completion state, configuration persistence, provider setup, credentials, sender settings, authentication-policy changes, or appearance changes.
- No live SMS, Voice call, provider transport, or authentication challenge in tests.
- No modification to `melipayamak-agents` or `melipayamak-ui-kit`.

## Release gate
Run all jobs in `.github/workflows/ci.yml`. If GitHub Actions is disabled, record that as a blocker; never report tests as passing when no run exists.
