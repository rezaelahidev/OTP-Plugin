---
milestone: 27
title: M27 Admin Settings Actions and Divider Layout — Implementation Lessons
status: active
---

# M27 Admin Settings Actions and Divider Layout — Implementation Lessons

## Shared Save and Reset action bar

- Keep Save and Reset together inside the active page header, aligned with the H1. The bottom-sticky action bar was an intermediate design and is not the final contract.
- Keep the action bar visually unboxed. Put success, progress, and error feedback below the action controls so the header remains readable and the message does not cover settings.
- A hover-open menu that also supports click needs to account for event order: pointer entry can open the menu before the click handler runs. The first click after hover must not immediately toggle the menu closed; later clicks can toggle normally.
- When the menu is visually separated from its trigger, provide a continuous pointer hit area across the gap. An invisible bridge can preserve the visual gap while preventing `mouseleave` from firing during pointer travel.
- Test the actual interaction sequence: hover trigger, move into a menu item, click trigger after hover, click again to close, keyboard open, Escape/focus restoration, outside dismissal, and reduced-motion behavior.
- Keep Reset This Tab immediate and draft-only. Reset All remains confirmed and draft-only. Neither action persists settings; the existing Save action owns persistence. Dashboard and Test expose Reset All only.

## Credential profile presentation

- A single profile selector may control conditional credential fields while the persisted profiles remain separate. Switching the selector must not silently erase the other profile's saved values or pending edits.
- Keep actual credential input values blank and preserve saved values when an input is left blank. Use a fixed generic bullet placeholder when the configured boolean is true; never return or prefill the secret, and never derive the placeholder from its value or length. Apply the same configured-state cue to the username because it is also redacted.
- If the user-facing Clear action is removed, update the specification explicitly: Resetting the selected model is not credential deletion, and there is no user-facing deletion path until a separately approved flow is added.
- Keep tests on synthetic values and verify conditional visibility, password input types, pending-edit preservation, and absence of obsolete Clear controls.

## Card sections and UI Kit boundaries

- Use `SettingsCard` for the card boundary and the local `otp-divider` wrapper for named groups within it. Keep each Dashboard metric in its own card and preserve the provider DTO/request lifecycle.
- Use logical CSS properties for divider label positioning and spacing. Verify Persian RTL and English LTR independently; source inspection alone is not visual acceptance.
- The pinned UI Kit does not provide a dashed radius token. Keep it as a plugin-local `--otp-radius-dashed`; do not add a guessed `--mp-*` token to the generated token artifact.
- Keep generated token CSS reproducible from the pinned upstream source and let the generator reject unknown upstream token references.

## Verification and reporting

- Map each changed interaction or presentation contract to focused E2E assertions, but distinguish tests added/updated from tests actually executed.
- CI is not a completion criterion for this PR when the user has explicitly deferred it to the base branch and PR #225. Do not claim CI or browser acceptance passed unless it was run.
- Keep the Save/Reset specification, credential addendum, Dashboard specification, and UI Kit lessons synchronized when these contracts change.


## Saved credential placeholders

- A configured boolean is sufficient to show a fixed masked placeholder without exposing any secret. Keep the controlled input value empty so the save API continues to interpret blank as “preserve the stored value.”
- Do not send a reversible mask, hash, suffix, secret length, or any part of a saved credential to the browser. A constant placeholder is a visual configured-state cue only, not a credential representation.
- Test the configured state by stubbing only the redacted configured booleans in the localized bootstrap response; assert the placeholder is present and the input value is empty. Keep the test fixture independent of real provider credentials.


## Delivery toggle prerequisites

- Delivery toggles can remain interactive before sender/credential prerequisites are satisfied. Use contextual helper text to explain the missing prerequisite and rely on server-side validation to reject invalid persisted combinations.
- Removing a disabled prop is not permission to relax backend validation. Keep tests aligned with the intended draft interaction and keep the server-side validation tests as the enforcement boundary.

## Bundled authentication logo

- When moving the fallback brand mark, update the renderer path, both relevant authentication-template specifications, and test fixtures together.
- PHPUnit fixtures must create the exact nested directory used by the renderer and remove that same directory tree during teardown. A stale assets/img fixture directory can hide a broken setup and leave the new nested path missing.
