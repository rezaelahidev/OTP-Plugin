# M18.4 — Guide navigation, dismissal, and revisit lifecycle

## Status
Implementation and lifecycle regression coverage are in [PR #104](https://github.com/rezaelahidev/OTP-Plugin/pull/104) for issue #90. Keep the issue open until merge and required CI checks pass.

## Goal
Complete the informational first-use guide experience using the native WordPress `@wordpress/components` `Guide` component. Administrators can move through the welcome/demo and frontend-placement pages, dismiss the guide, and reopen it later from the settings screen.

## Existing lifecycle contract
- A genuinely fresh activation stores a one-time pending marker in user meta for the activating administrator.
- The marker is consumed before redirecting to the fixed plugin settings destination with `guide=1`.
- Existing installations and reactivations with an existing settings option do not create a pending marker.
- The React shell consumes `guide=1` from the URL and removes it from browser history.
- The settings header exposes a persistent, unobtrusive **Usage guide** action.
- The Guide component is mounted only while visible. Closing it unmounts the Guide; reopening creates a new Guide instance at its first page.

## Persistence decision
The pending activation marker is the only persisted guide lifecycle state required. It is user-scoped and consumed before the first redirect, so routine visits cannot automatically reopen the guide. Do not add a separate dismissed/completed flag, local storage value, cookie, REST endpoint, or setup-progress state machine: dismissal is transient UI state, and manual reopening is always available from the settings header.

## Native navigation and dismissal
- Keep the welcome/demo page first, followed by Gutenberg placement instructions and shortcode instructions.
- Use the WordPress Guide `pages` API and native Continue, Back, Finish, close, Escape, and focus behavior.
- Do not add a custom stepper, progress indicator, wizard completion state, or parallel keyboard navigation.
- Closing from any page must not change plugin settings.
- Manual reopening must start at the welcome page, not resume the previously dismissed page.
- The Styles action closes the guide and navigates to the existing Styles tab without changing any Styles values.

## Safety and authorization
- The activation redirect remains scoped to the activating user and requires `manage_options`.
- The marker is consumed once and the destination is fixed and local.
- Opening, navigating, dismissing, finishing, or reopening the guide must not call settings-save endpoints or mutate provider, sender, authentication, template, appearance, or credential settings.
- No provider requests, OTP challenges, authentication requests, or SMS sending are part of guide interactions.

## Verification
- PHPUnit covers fresh activation, existing installations, user-scoped one-time marker consumption, and the absence of business-settings writes.
- Playwright covers routine visits, native Escape dismissal, focus restoration, manual reopening from the first page, full page navigation, Finish, and no settings-save request or settings mutation.
- Existing Jest, reduced-motion, narrow-viewport, localization, and frontend authentication tests remain required.
- Automated tests use synthetic data and never send live SMS.
