# M15.4 — WordPress-Native Save Interaction & Notifications

**Issue:** [#54](https://github.com/rezaelahidev/OTP-Plugin/issues/54)  
**Milestone:** M15 — MeliPayamak Provider & UX Refinements  
**Status:** Approved for implementation  
**Branch:** `feat/m15-4-wordpress-native-save-interaction`

## Goal

Make settings persistence and reset interactions reliable, accessible, and visually consistent with WordPress admin conventions. Keep the existing settings schema, defaults, provider behavior, and explicit Save workflow compatible.

## Verified baseline

- `AdminShell.tsx` owns the settings draft, credential updates, reset handlers, and REST save request.
- `settingsState.ts` tracks persisted settings, draft settings, save lifecycle, field errors, and reset reducer actions.
- `SectionNavigation.tsx` renders the current Save settings action and lifecycle status.
- Save currently uses `window.fetch` with the localized REST URL and `X-WP-Nonce`; it accepts a successful response only when the response body passes `isOtpSettings`.
- Reset All currently uses a WordPress-native modal; Reset This Tab is an immediate draft-only action.
- Reset operations currently stage changes in the reducer; they do not themselves issue the settings REST request.
- Credential updates and profile-clearing state are separate from the settings draft and must be treated as part of dirty tracking and reset behavior.
- The current local Tabler asset inventory does not include `refresh.svg` or `refresh-alert.svg`; if those icons are used, add the official outline SVGs locally and record provenance/license in the existing Tabler inventory.
- `@wordpress/components` is already a project dependency; no modal/notification dependency is approved or needed by default.

## Approved behavior

### Save lifecycle

1. Inspect the PHP REST controller, route registration, capability/nonce validation, sanitization, and actual response/error shape before modifying save semantics.
2. Keep the existing persisted-vs-draft model and credential updates in sync.
3. Disable Save when the app is unavailable, the request is pending, or all settings and credential state are clean.
4. Prevent concurrent submissions at the handler/request boundary, not only by disabling the visible button.
5. Present a WordPress-native primary action with a clear busy state.
6. Only report success after a valid server response confirms the normalized persisted settings.
7. On HTTP, validation, malformed-response, or network failure, retain all unsaved settings and credential edits and keep the dirty state accurate.
8. Use WordPress-native accessible notices/snackbar APIs if they meet the verified requirements. Do not introduce React-Toastify or another dependency without evidence that native APIs are insufficient and explicit user approval.
9. Preserve keyboard operation, focus behavior, screen-reader announcements, translations, and RTL/LTR presentation.

### Reset interactions

Reset This Tab is intentionally immediate and does not require confirmation. It restores only the active tab's values to defaults, stages the changes in the draft, and never saves automatically.

#### Reset All Settings

- Title and copy clearly describe the broader effect of restoring plugin defaults.
- Explain that reset is staged and is not persisted until Save settings is explicitly pressed.
- Use the locally bundled Tabler outline `refresh-alert` icon.

#### Shared modal behavior

- Reset All modal opening is read-only: it must not alter settings or credentials.
- Cancel, close, Escape, and supported backdrop dismissal leave the draft and credential state unchanged.
- Confirm closes the modal and dispatches the existing reset action; it does not call the REST save endpoint.
- Modal Cancel uses the neutral design tokens; the destructive Reset All action reuses the established danger-button treatment from the latest OTP-Plugin admin CSS.
- Reset All must preserve the existing saved-credential metadata/safety semantics while clearing pending credential updates only as currently intended by the reducer behavior. Verify this explicitly with tests.
- Use clear Cancel and destructive Confirm actions, accessible names, and WordPress-managed focus trapping/restoration.
- Keep visible text labels; icons are supportive and must not replace action text.
- Preserve Persian translations, RTL/LTR layout, and keyboard accessibility.

### Approved settings action bar refinement

- Move Save settings out of the navigation sidebar and place it beside a single secondary **Reset** dropdown inside the active page header, aligned with the tab H1. The action bar is not sticky or fixed to the bottom of the settings panel.
- Keep the action bar visually unboxed: transparent background, no backdrop filter, border, or shadow. Render save feedback beneath the Save and Reset controls.
- The Reset trigger uses a trailing local Tabler `chevron-down` icon. Its keyboard-, pointer-, and touch-operable menu opens below the trigger, has a minimum width of 250px, and contains **Reset all** and, except on Dashboard and Test, **Reset {active tab label}**. Use a soft entrance animation and respect reduced-motion preferences.
- Reset This Tab remains immediate and draft-only; Reset All retains its confirmation modal and draft-only behavior. Hovering the trigger opens the menu without breaking pointer movement into menu items; click toggling, keyboard navigation, Escape, and outside-interaction dismissal remain supported.
- Redesign the disabled Save state to be intentionally neutral and legible rather than a faded primary button. The primary brand treatment is reserved for dirty/enabled state. Saving shows a busy state; failures retain dirty state and keep Save available for retry.
- Replace the legacy WordPress Notice banner above the panels with compact feedback beneath the action controls. Confirmed success is announced politely and auto-dismisses; saving uses concise progress feedback; errors use accessible alert semantics and remain visible until edited or superseded.
- Preserve the existing REST request, validation, credential handling, reset ownership, settings schema, and persistence semantics. No new runtime dependency is introduced.

## Affected boundaries

| Boundary | Expected work |
|---|---|
| Save UI | WordPress-native primary Button/busy state; no concurrent submission |
| Save state | Accurate dirty tracking across settings and credential changes; preserve edits on failure |
| REST contract | Verify route, capability, nonce, response, and error semantics; change only when evidence requires |
| Notifications | Accessible WordPress-native success/error notice with appropriate dismissal |
| Reset UI | Shared accessible Reset dropdown; Reset This Tab is immediate/draft-only, while Reset All uses the confirmation modal |
| Icons | Local official Tabler outline SVG assets and inventory/license record |
| Localization | Add English source strings and update Persian translation/catalog artifacts using project conventions |
| Tests | Reducer/component tests, save request tests, reset modal behavior, and WordPress Playwright E2E |
| Documentation | This task specification and final PR learning comment |

## Acceptance criteria

- Save follows WordPress primary-action conventions and visibly communicates pending state.
- Repeated clicks cannot create overlapping save requests.
- Save is disabled while clean when the combined settings/credential dirty state is reliable.
- Success is never announced before server-confirmed persistence.
- Failure retains the full draft and pending credential edits.
- Success/error notices are accessible and dismissible where appropriate.
- Reset This Tab applies immediately without a confirmation modal; Reset All uses a WordPress-native modal with the local Tabler `refresh-alert` icon.
- Opening/cancelling/dismissing either modal does not mutate settings or credentials.
- Confirming a reset only stages changes; no REST request occurs until explicit Save settings.
- Reset All preserves saved credential safety semantics.
- Tests cover clean/dirty, success, failure, malformed response, network error, duplicate clicks, pending state, notices, immediate Reset This Tab, Reset All modal cancel/confirm/Escape, focus restoration, and staged-not-persisted behavior.
- JavaScript/CSS lint, type-check, build, Jest, localization, PHP/PHPCS, PHPUnit, and WordPress E2E checks pass; PHP 8.3 and 8.4 CI jobs are green.
- No checks are skipped or weakened.

## Constraints and delivery rules

- Dedicated branch and PR; never commit directly to `main` or `master`.
- Conventional Commit messages.
- Keep the PR draft until implementation, validation, and independent code review are complete.
- Do not modify `melipayamak-agents` or `melipayamak-ui-kit`.
- Preserve settings keys, defaults, provider behavior, and backward compatibility.
- Do not add runtime dependencies without explicit approval.
- Add a consolidated PR comment with evidence-based decisions, failed approaches, regressions, and fixes.

## Validation record

Implementation and test results will be appended here as work is completed. No passing CI or local test result is claimed by this initial specification.

## Implementation progress — 2026-12-07

### Completed in the current draft

- Replaced the sidebar save control with the WordPress `@wordpress/components` `Button`, retaining the plugin's primary-button class styling and adding its busy state.
- Added a synchronous in-flight ref guard in addition to the disabled/busy UI state to prevent same-tick duplicate submissions.
- Added dismissible WordPress `Notice` feedback for confirmed success, REST failure, malformed success responses, validation failure, and network failure.
- Kept the PHP save endpoint unchanged after verifying its `manage_options` capability check, `wp_rest` nonce verification, server-side validation, option write, read-back persistence check, and redacted public response.
- Snapshot credential update/clear payloads before submission and clear them after success only when the corresponding client state has not changed during the request.
- Replaced the Reset All browser confirmation with a WordPress `Modal`; Reset This Tab now applies immediately without confirmation. Reset All modal open/cancel/Escape do not mutate draft state; confirmation dispatches the existing draft-only reset action.
- Added official Tabler outline `refresh.svg` and `refresh-alert.svg` assets, CSS masks, and entries in the existing Tabler license inventory.
- Updated localization catalogs for the Reset All modal copy; the removed Reset This Tab confirmation copy is no longer extracted.
- Added Playwright coverage for duplicate save clicks, server failure draft retention, both reset modals, cancel/Escape/focus behavior, icon identity, and proving reset confirmation does not send the save request.

### Validation status

- No local test command has been run in this environment.
- GitHub Actions CI is running against the PR branch; the latest head must finish all checks before any green status is claimed.
- The final independent code review and consolidated PR learning comment remain pending.

## Final verification — GitHub Actions run #912

**All checks passed.**

- JavaScript quality: lint, CSS lint, TypeScript, production build, unit tests, and authentication browser tests — passed.
- Localization quality: POT extraction, Persian PO/MO consistency, runtime JSON validation, and catalog checks — passed.
- WordPress integration and E2E on PHP 8.3 — passed.
- WordPress integration and E2E on PHP 8.4 — passed.
- Playwright WordPress E2E ran with one worker because the tests share a single wp-env database and administrator account; serial execution avoids cross-test session and state races.
- No local test command was run in the current authoring environment; the successful GitHub Actions run is the recorded verification evidence.


### Follow-up refinement — 2026-12-08

- Reset This Tab is an immediate action with no confirmation modal; it remains draft-only and does not call the REST endpoint.
- Reset All retains its confirmation modal and Tabler `refresh-alert` icon.
- Reset All modal actions now use the established OTP-Plugin danger-button treatment and neutral tokens for Cancel, including token-based hover/focus colors.
- E2E coverage asserts immediate tab reset, modal-only Reset All, draft-only behavior, and the semantic danger/neutral action styling.

### Follow-up refinement — 2026-12-08 (pattern field actions)

- Pattern editor action groups now use consistent flex wrapping, token-based spacing, and a subtle separator from the associated field content.
- Add-part actions use the brand primary treatment; reorder actions use neutral styling; remove-part actions use the danger treatment.
- Disabled controls have a muted, non-interactive appearance, and keyboard focus remains clearly visible.
- The action styling is scoped to the admin app and does not change pattern data, ordering rules, or provider behavior.

### Follow-up refinement — 2026-12-08 (shared destructive actions)

- Reset, remove, delete, and credential-clear actions use the shared `otp-app__button--danger` class rather than component-specific danger modifiers or positional selectors.
- The shared class defines the same danger surface, border, text, hover, keyboard-focus, and disabled states across admin panels, field action groups, and WordPress modals. Component layout may still control spacing and placement.
- The danger palette now exposes the complete 50–900 shade scale as CSS custom properties; destructive controls consume those tokens instead of hard-coded red values.
- Removed the positional last-button destructive selector so unrelated trailing actions cannot accidentally inherit destructive styling.
- E2E coverage verifies Reset This Tab and Reset All use the same semantic class and confirms the shared danger text color.


### Follow-up refinement — shared repeatable editor template

- Pattern arguments and registration custom fields now use the same reusable `RepeatableFieldset` component, which renders the shared semantic `fieldset.otp-app__repeatable` structure and legend treatment.
- Pattern argument contents retain their existing ordered part controls, add/reorder/remove actions, validation, and provider serialization. Custom-field values, keys, types, and registration behavior are unchanged.
- The shared component centralizes presentation and semantics only; it does not change settings keys, defaults, validation contracts, API payloads, or server behavior.
- Added WordPress E2E coverage to assert that both editors render the same repeatable fieldset structure and corresponding numbered legends.


### Follow-up refinement — differentiated reset danger intensity

- **Reset this tab** now uses the soft danger treatment: `--otp-danger-50` surface, `--otp-danger-200` border, and `--otp-danger-800` text. Its hover state advances to the 100/300/900 shades.
- **Reset all** retains the stronger solid `--otp-danger-500` treatment with white text, reflecting its broader configuration impact and confirmation step.
- Both actions retain the shared semantic danger class, button geometry, focus treatment, and existing reset behavior. The change is presentation-only.
- Updated WordPress E2E assertions to verify the two distinct intensity levels and made the UI Kit button check target Reset All explicitly.


### Superseded intermediate layout — unified save/reset action bar

- An intermediate implementation placed the shared Save/Reset controls in a sticky footer at the bottom of the main settings scroll area.
- That placement was superseded by the final header-aligned refinement below. Do not reintroduce a sticky/fixed bottom action bar.
- The shared dropdown, save feedback states, neutral clean Save state, brand dirty Save state, Reset All confirmation, and draft-only reset semantics remain part of the final behavior.


### Follow-up refinement — header-aligned actions

- The final action bar lives in the page header beside the active tab H1, not at the bottom of the panel.
- The action bar is transparent and unboxed; save feedback is rendered below its controls.
- The Reset menu opens below its trigger, is at least 250px wide, and uses a soft motion-reduced entrance. An invisible pointer bridge preserves the visible gap without interrupting hover interaction.
- The trigger supports hover and click; the first click after hover leaves the already-open menu open, while subsequent clicks toggle it. Keyboard focus, Escape, and outside dismissal remain supported.
- Responsive layout stacks the title and actions on narrow screens.
- Place the shared Save/Reset action bar inside the active page header, aligned with the tab H1 rather than fixed to the bottom of the settings panel.
- The action bar itself must remain visually unboxed: transparent background, no backdrop filter, border, or shadow.
- Render save feedback beneath the Save and Reset controls.
- Open the Reset menu below its trigger with a soft entrance animation and a minimum width of 250px; disable the animation when reduced motion is requested.
- Keep the header responsive so the title and actions stack cleanly on narrow screens.


### Final branch reconciliation — 2026-12-30

- The current implementation is the header-aligned action bar described above. The earlier sticky-footer iteration is historical only.
- E2E source coverage includes hover-to-menu pointer movement, click toggling, keyboard dismissal/focus restoration, active-tab reset ownership, and draft-only reset behavior.
- CI execution is intentionally deferred for this PR; this specification does not claim that CI or the E2E suite passed. The agreed validation target is the base branch and PR #225 after this PR is merged.
