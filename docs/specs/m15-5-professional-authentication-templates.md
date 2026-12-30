# M15.5 — Professional Authentication Templates, Occasion Theme & Motion

**Status:** Implementation in progress — user-approved
**Issue:** [#55](https://github.com/rezaelahidev/OTP-Plugin/issues/55)
**Milestone:** M15 — MeliPayamak Provider & UX Refinements
**Branch:** `feat/m15-5-professional-authentication-templates`

## 1. Goal

Improve the existing shared login/register frontend experience with professional interaction feedback, configurable MeliPayamak branding, and a fifth customizable Occasion-based template whose initial/default occasion is Yalda.

The work is presentation-only. Authentication policy, provider delivery, challenge lifecycle, REST contracts, and user-account behavior must remain unchanged.

## 2. Verified baseline

Repository inspection confirms:

- `AuthenticationFormRenderer` is the shared renderer for shortcode/block frontend instances.
- `AuthenticationFormModel::template_id()` currently allowlists `basic`, `digikala`, `snapp`, and `tapsi`; unsupported values fall back to `basic`.
- `login_register.template_id` is the global template setting and Basic is the persisted default.
- The Styles admin panel exposes the four current template choices.
- The frontend supports custom logo selection through a Media Library attachment ID. When no attachment image is rendered, the renderer now falls back to the bundled SVG.
- Per-instance presentation overrides and global inheritance are implemented in the shared renderer and documented in `authentication-embeds.md`.
- Login/register tabs and OTP/password state are managed by the existing frontend controller; this task must not replace that controller or duplicate authentication logic.

## 3. Functional specification

### 3.1 Template selection and rendering

- Retain the four existing template identifiers and their current appearance/behavior.
- Add the fifth identifier `occasion` (display label: **Occasion-based**) to the admin template selector and all server-side allowlists.
- Keep `basic` as the default and safe fallback. Existing saved settings must not be migrated or silently changed.
- Render the occasion design through the existing shared renderer and scoped template class `.mp-otp-auth--template-occasion`.
- The initial/default occasion theme is **Yalda**. The first release does not add a separate occasion catalogue or other holiday presets.
- Make the Yalda visual treatment customizable through the existing Styles settings and per-instance style overrides. Preserve existing option keys, defaults, and override precedence.
- Keep the implementation structured so future occasion presets can be added without another renderer or authentication-flow fork; do not build speculative future presets in this issue.

### 3.2 Yalda visual direction

- Create a modern, polished Yalda-inspired treatment appropriate for Iranian users.
- Use restrained pomegranate/red, warm cream, and complementary deep-night accents, while preserving readable text and control contrast.
- Add beautiful modern decorative shapes/motifs (for example abstract pomegranate/seeds, geometric ornaments, and soft curved forms) as presentation-only elements.
- Animate decorative shapes subtly and purposefully. They must remain behind/around the form and must not cover inputs, labels, buttons, focus rings, error/success feedback, or touch targets.
- Use CSS and existing assets where practical; do not add a motion library or remote asset dependency.
- Keep all template CSS scoped under the authentication root and avoid style leakage into the other four templates.

### 3.2.1 Shab-e Yalda visual direction refinement

The Occasion template must read immediately as a contemporary Shab-e Yalda experience rather than a generic red/cream theme. Use a restrained, coherent selection of recognizable motifs such as pomegranate/seeds, watermelon, candlelight, poetry/book details, stars, winter-night sky, and Iranian geometric ornament. The selected visual reference emphasizes a deep midnight-blue/teal sky, botanical green leaves, a clearly illustrated open pomegranate with visible seeds, a watermelon wedge, and small warm-gold stars. Translate those broad visual cues into an original, compact vector scene; do not reproduce the source artwork. Avoid a literal festival poster or excessive decoration. Keep motifs CSS/local-asset based where practical, scoped to Occasion, behind the form, non-interactive, aria-hidden, RTL/LTR-safe, responsive, contrast-safe, and reduced-motion compliant.

### 3.2.2 Digikala UX refinement

Improve the existing Digikala template's visual hierarchy, form layout, spacing, responsive behavior, and meaningful interaction feedback using the supplied live reference as inspiration: https://otino.shokrino.ir/user-panel/?template-otino=digikala. This is a UX reference, not a pixel-perfect cloning target. Do not copy its proprietary source, assets, branding, or text. Preserve MeliPayamak identity, accessibility, Persian/RTL behavior, shared renderer, and all existing customization contracts. Keep Digikala-specific changes scoped so they do not leak into other templates.

The reference URL could not be inspected through the available web retrieval environment during this specification update. Treat detailed visual comparison as pending until the reference can be viewed in a browser; do not infer unobserved layout or interaction details.

### 3.2.3 Complete Occasion customization parity

Every documented presentation customization must work with `template=occasion` through both Gutenberg block attributes and shortcode attributes. The supported surface is: template selection; registration visibility subject to the global policy; logo visibility and instance logo; copyright visibility and text; background, text, accent, and border colors; border radius; content width; spacing; font size; and alignment.

Preserve explicit instance override > site-wide setting > template/plugin default precedence, all documented inheritance sentinels and Gutenberg reset behavior, and independent styling across multiple instances. Verify editor/server-side preview and actual frontend rendering. Occasion must not ignore, overwrite, or visually bypass a supported customization. Do not allow embed attributes to change authentication/security policy.

### 3.2.4 Shared phone-entry and OTP-verification UX across all templates

The phone-entry and OTP-verification screenshots supplied by the user on 2026-12-09 are the shared UX/behavior reference. This requirement applies to all five templates: Basic, Digikala, Snapp, Tapsi, and Occasion/Yalda. Template styling may differ, but form hierarchy, state transitions, and interaction behavior must remain consistent through the shared renderer/controller.

**Phone-entry state:** display a clear Persian login/register heading and mobile-number instruction; a prominent full-width phone input with visible focus treatment; a full-width primary send-code action; and readable terms/acceptance text below the action.

**Text-entry presentation:** show the associated label inside an empty phone, password, or text/email/phone registration input. On focus or once a value is present, move the label above the input boundary and retain it there. Keep phone content right-aligned with LTR digit direction in RTL layouts. Keep explicit label associations and visible focus treatment. Do not apply floating labels to OTP verification cells, select menus, or checkboxes.

**OTP-verification state:** display a clear verification instruction and code-sent feedback; accessible individually focusable digit cells; the destination phone number and a change-number action; a visible countdown and correct resend/expiry affordances; and a prominent full-width confirmation action with disabled/loading/success/error feedback. OTP cell count, expiry, and resend timing must be derived from the actual configured challenge/provider runtime—not hard-coded to screenshot values.

**OTP interaction requirements:** support complete-code paste, numeric entry, predictable keyboard navigation/backspace, focus management, and screen-reader labels/status announcements. RTL visual order must not reverse the logical code value sent to verification. Changing the number returns to the phone-entry state using the existing flow and must not accidentally reuse an invalid challenge.

**Cross-template invariants:** all five templates use the same authentication state machine/controller and shared semantic hooks/components. No template may omit or change phone/OTP behavior, terms, resend, expiry, validation, or status feedback. Preserve all existing OTP/password modes, registration policy, provider behavior, server-side validation, and challenge contracts. Add consistent, non-blocking transitions and respect reduced motion, keyboard-only interaction, assistive technology, responsive layouts, Persian localization, and RTL/LTR.

### 3.3 Branding

- Replace the fallback `.mp-otp-auth__brand-mark` text treatment with the bundled `assets/icons/creator/melipayamak-mark-color.svg` image.
- Continue to prefer a valid administrator-selected Media Library logo.
- If the attachment is absent, invalid, or cannot render, fall back to the bundled SVG.
- Preserve logo visibility, attachment-ID persistence, copyright visibility/text, global settings, and per-instance override behavior.
- Do not add arbitrary frontend logo URLs or end-user upload behavior.

### 3.3.1 Approved follow-up — terms link, request errors, and brand layout

- The initially empty `.mp-otp-auth__message` must have natural height and must not reserve vertical space before a message is shown. Visible feedback grows naturally to fit its content.
- REST request failures must be mapped from the actual WordPress REST error code and HTTP status to a specific, safe, Persian-translatable user message. Delivery failure, rate limiting, challenge creation failure, server outage, malformed response, and network connectivity must not collapse into one generic message. Never expose raw provider credentials, internal exception text, or sensitive account-existence information.
- The terms sentence remains readable when no page is selected. When a published local page is selected in Styles, link only the `قوانین و مقررات` text to that page and open it in a new tab with `rel="noopener noreferrer"`.
- Logo-group alignment defaults to center and is configurable site-wide in Styles and per block/shortcode instance.
- Display the WordPress site title beside the logo by default. An empty site-name override resolves dynamically from `get_bloginfo('name')`; a non-empty administrator override is used otherwise.
- Site-name position is configurable as before, after, above, or below the logo. The global Styles value is the default; explicit block/shortcode values take precedence.
- Preserve custom Media Library logo precedence and the bundled SVG fallback. Do not introduce arbitrary image URLs.
- The terms page selector lists published local pages only. A missing selection leaves the terms text unlinked; invalid or unpublished page IDs fail closed.
- The new presentation attributes are presentation-only. They must not alter authentication policy or request payloads.

### 3.4 Motion and interaction feedback

- Add subtle transitions for input focus/validation, login/register tab changes, password-step visibility, OTP-step visibility, loading/submission feedback, and success/error messages.
- Keep the existing authentication controller and its data attributes/contracts. Add presentation hooks only where required.
- Do not delay or block form submission, verification, resend, or error reporting for animation.
- Honor `prefers-reduced-motion: reduce` by removing non-essential movement and reducing transition/animation durations to effectively zero.
- Preserve visible focus, keyboard navigation, live-region announcements, and logical RTL/LTR direction.

### 3.5 Responsive and localized behavior

- Support RTL and LTR without relying on physical left/right positioning for core layout.
- Keep the design usable at narrow mobile widths and standard tablet/desktop widths.
- Ensure Persian source strings and translations remain consistent with existing localization conventions.
- Decorative elements are hidden from assistive technology and do not create focusable content.

## 4. Data and compatibility contract

- Existing persisted setting `login_register.template_id` remains the only template selector; `occasion` is added to its allowed enum.
- Basic remains the default in PHP defaults, admin defaults, and invalid-value fallback.
- No database schema version bump or migration is expected.
- Existing style keys and shortcode/block override attributes remain unchanged.
- The Occasion-based template inherits the same global/per-instance style precedence as the other templates.
- No authentication behavior, provider API behavior, REST request shape, shortcode contract, block contract, or user metadata contract changes.

## 5. Affected boundaries

Expected files (final list may change only with evidence from implementation):

- `includes/Frontend/AuthenticationFormModel.php` — allowlist the new template identifier.
- `includes/Frontend/AuthenticationFormRenderer.php` — bundled SVG fallback, shared brand layout, terms-page link, and occasion template markup/decorative hooks.
- `includes/Admin/Settings.php`, `src/admin/settings.ts`, and `src/admin/components/SectionPanels.tsx` — validated global brand and terms settings.
- `includes/Frontend/AuthenticationEmbedController.php`, `blocks/authentication/block.json`, and `blocks/authentication/index.js` — block/shortcode branding overrides.
- `includes/Admin/Settings.php` — server-side template validation allowlist.
- `src/admin/settings.ts` — TypeScript settings union/default contract.
- `src/admin/components/SectionPanels.tsx` — Styles template option.
- `assets/css/authentication-form.css` — shared motion and scoped Yalda/occasion presentation.
- `assets/js/authentication-form.js` — transition hooks only if CSS cannot safely cover the existing state changes.
- Relevant PHPUnit, Jest, browser, and WordPress Playwright tests, including request-error mapping, empty-message sizing, terms-page safety, and global/per-instance branding precedence.
- `docs/specs/authentication-templates.md` and `docs/specs/authentication-embeds.md` — supported template, Yalda theme, fallback, and inheritance contracts.
- This task specification and the PR learning comment.

No changes are permitted in `rezaelahidev/melipayamak-agents` or `rezaelahidev/melipayamak-ui-kit`.

## 6. Test and review requirements

- PHPUnit: all five template identifiers, Basic default/fallback, invalid template rejection, default bundled SVG, custom Media Library logo, missing/invalid logo fallback, and hidden logo behavior.
- Admin/UI tests: Occasion-based selector option and persisted `occasion` value; Basic remains selected by default.
- Browser tests: Yalda template class/markup, decorative elements do not intercept interaction, tab and step transitions, pending/loading feedback, success/error state, RTL/LTR, responsive viewports, and reduced-motion behavior.
- Regression tests: existing four templates, shortcode/block instances, style inheritance/overrides, OTP/password flows, and registration behavior.
- Run the repository's applicable CI checks and repair failures until all required checks pass. Do not claim checks that were not run.
- Independent Code Reviewer must inspect the complete diff, security/accessibility boundaries, compatibility, and test evidence before PR completion.

## 6.1 Requirement traceability

| ID | Requirement | Validation evidence |
|---|---|---|
| FR-001 | Keep every template on the shared renderer and unchanged authentication contract. | `AuthenticationFormRendererTest`, existing authentication browser/E2E suites |
| FR-002 | Add `occasion` to server/admin/block template selection while retaining Basic as default/fallback. | `SettingsTest`, `AuthenticationFormRendererTest`, `blocks/authentication/block.json` enum regression test, admin TypeScript validation, Styles and block selectors |
| FR-003 | Render Yalda as the initial Occasion-based theme with decorative, non-interactive shapes. | Occasion renderer assertions and Yalda decoration browser test |
| FR-004 | Prefer administrator-selected Media Library logo and use bundled SVG fallback otherwise. | Renderer tests for default/custom logo and existing logo visibility/embed tests |
| FR-005 | Preserve global style defaults and per-instance overrides. | Existing authentication embed controller and customization regression suites |
| NFR-001 | Respect reduced motion, keyboard interaction, focus visibility, and assistive-technology semantics. | Authentication customization browser tests and existing keyboard/status tests |
| NFR-002 | Preserve responsive behavior and RTL/LTR rendering. | Existing authentication browser and WordPress E2E suites |
| NFR-003 | Provide Persian localization for the new template selector. | POT/PO/MO consistency and script translation JSON audit |
| AC-001 | Basic remains the persisted default and invalid template fallback. | Settings default assertion and existing invalid-template fallback test |
| AC-002 | Occasion is accepted, persisted, and rendered with Yalda decoration. | Settings and renderer PHPUnit coverage |
| AC-003 | Bundled SVG fallback is rendered without replacing a valid custom logo. | Renderer and embed PHPUnit coverage |
| AC-004 | Decorative layers cannot intercept interaction and are disabled under reduced motion. | Playwright computed-style and control-visibility assertions |
| AC-005 | Shared panel transitions and pending feedback are non-blocking and reduced-motion safe. | Playwright shared-template animation/loading test plus existing pending-state tests |
| FR-006 | Occasion has recognizable Shab-e Yalda motifs and remains accessible/responsive/reduced-motion safe. | Yalda browser assertions, RTL/LTR and responsive checks |
| FR-007 | Every documented presentation customization works for Occasion through both block and shortcode, including inheritance and explicit overrides. | PHPUnit shortcode/rendering matrix; block metadata/attribute and Playwright editor-preview/frontend matrix; multi-instance regression |
| FR-008 | Digikala receives scoped UX improvements inspired by the supplied live reference without copying its proprietary implementation. | Digikala browser snapshots/interactions, responsive checks, and CSS isolation regression |
| FR-009 | Phone-entry and OTP-verification UX/behavior is consistent across all five templates, using shared state/controller behavior. | Cross-template Playwright matrix for phone entry, OTP entry/paste/navigation, change-number, countdown/resend, submit/loading/error/success, RTL/LTR, and reduced motion |
| FR-010 | Segmented OTP digit count and expiry/resend countdowns are driven by the configured challenge response, never screenshot-specific values. | Renderer PHPUnit asserts configured 4–8 digit count; browser tests assert paste, numeral normalization, and `expires_in`/`resend_after` display |

## 7. Non-goals

- No new authentication renderer or authentication behavior.
- No additional occasion presets beyond the initial Yalda theme.
- No third-party animation framework or remote imagery.
- No arbitrary logo URL/upload feature.
- No provider, OTP delivery, account, WooCommerce, or unrelated admin changes.
- No direct commits to `main`/ `master`; no changes to the external agents repository.

## 8. Implementation progress

- [x] User approved the task-specific specification and Yalda addition.
- [x] Added `occasion` to the PHP renderer model and server-side settings allowlist.
- [x] Added `occasion` to the TypeScript settings contract and admin validation.
- [x] Added Occasion-based to the site-wide Styles selector and Gutenberg block template selector.
- [x] Added scoped Yalda decorative markup and CSS with reduced-motion handling.
- [x] Added shared step/message entrance motion and a non-blocking loading spinner across templates; reduced-motion users do not receive animated movement.
- [x] Replaced the text brand-mark fallback with the bundled SVG while retaining Media Library logo precedence.
- [x] Added PHPUnit and browser coverage for occasion rendering, template validation, bundled logo fallback, decorative isolation, shared loading/step feedback, and reduced motion.
- [x] Updated the Persian PO/POT and script catalogs, including the compiled MO catalog.
- [x] Added browser coverage for decorative pointer isolation, reduced-motion behavior, and shared panel/loading feedback animation.
- [x] Fixed the Gutenberg `template` attribute enum to accept `occasion`; added PHPUnit regression coverage for the block metadata contract after a reported HTTP 400 in the editor preview.
- [ ] Complete broader RTL/LTR, responsive, state-transition, and real WordPress E2E verification through CI.
- [ ] Independent Code Reviewer review and PR learning comment.

Repository policy in `docs/specs/admin-settings-panel.md` says not to run tests locally; validation is being delegated to GitHub Actions CI.

- [x] Expanded issue #55 and PR #77 with user-approved Shab-e Yalda visual direction, complete Occasion customization parity, and Digikala UX-reference requirements.
- [x] Updated `authentication-embeds.md` so the documented shortcode template allowlist includes `occasion`, with a complete shortcode example.
- [x] Replaced hard-coded Occasion input, panel, tab, and primary-action colors with shared customization variables so instance overrides can affect the theme.
- [x] Added PHPUnit parity coverage asserting the complete documented customization surface for both block and shortcode rendering with `occasion`.
- [x] Added real WordPress frontend E2E fixture coverage for Occasion shortcode colors, width, radius, spacing, typography, alignment, registration visibility, logo visibility, and copyright text; added computed-style assertions for field borders and primary action color.
- [x] Added Gutenberg Playwright coverage selecting Occasion and verifying the instance form-width override remains in the server-rendered preview.
- [ ] Complete the full real-WordPress shortcode/editor customization matrix and responsive visual verification in CI.
- [x] Added screenshot-driven shared phone-entry and OTP-verification UX requirements for all five templates.
- [x] Implemented the shared two-step phone/OTP flow in the shared renderer/controller: configurable segmented cells, Persian/Arabic digit normalization, paste, keyboard navigation, destination display, change-number reset, separate server-driven expiry and resend countdowns, full-width actions, and terms notice.
- [x] Added browser coverage for OTP paste/change-number, keyboard navigation/deletion, password-mode registration switching, and a five-template shared-flow matrix; added PHPUnit coverage for configured OTP length and shared markup.
- [x] Preserved registration correction behavior by revealing only server-rejected custom fields during OTP verification without discarding the active challenge or entered code.
- [x] Added five-template browser coverage for phone entry, accepted challenge state, segmented code cells, change-number action, and server-driven expiry display.
- [x] Added browser coverage for full-code Persian numeral paste, challenge reset on phone change, and the next request using the changed phone.
- [ ] Verify the shared phone/OTP interaction matrix across all five templates in CI, including keyboard navigation, resend cooldown, loading/error/success, and reduced-motion behavior.
- [x] Added scoped Digikala form spacing, input sizing, action hierarchy, and status feedback refinements without changing shared authentication logic.
- [ ] Inspect the supplied Digikala live reference in a browser and record observed UX findings before implementing further reference-inspired changes (the provided URL is currently inaccessible to the available browser retrieval tools).

## 9. Delivery and approval gates

- Dedicated branch and one PR linked to issue #55.
- Conventional Commits.
- Update product specifications and tests alongside implementation.
- Record verified decisions, regressions, failed approaches, fixes, and CI evidence in a top-level PR learning comment.
- User approval of the task strategy and added Yalda requirement is recorded in the conversation. Source implementation began only after explicit user approval of this specification.


## 3.2.5 Smart submission and phone input presentation

- Right-align phone number text consistently across all five templates and use a stable LTR digit direction while preserving the surrounding RTL layout.
- In OTP mode, automatically request a code as soon as the normalized phone value contains exactly 11 digits. Normalize Persian and Arabic numerals for length detection without changing the existing request payload or server-side validation.
- Keep the manual primary action available. Prevent duplicate requests while a request is pending and do not auto-trigger OTP when the combined OTP/password login mode is presenting its password choice.
- In the verification state, automatically submit when all configured OTP digit cells are filled, including when a complete code is pasted. Keep manual confirmation available and prevent duplicate verification requests.
- Preserve challenge, expiry/resend, custom-field validation, registration, password-mode, and server-side security behavior.
- Use the associated label as an in-field prompt for empty phone, password, and text/email/phone custom inputs; float it on focus and while non-empty. Keep OTP verification labels and digit cells outside this behavior.


## 8.1.1 Smart submission progress

- [x] Added right-aligned phone-number styling with stable LTR digits across all templates.
- [x] Added automatic OTP request on exactly 11 normalized phone digits, with a combined-mode password-choice guard and shared busy-state protection.
- [x] Added automatic OTP verification when the configured code length is complete, including complete-code paste.
- [x] Added browser regression coverage for automatic phone and complete-code submission, including Persian numeral normalization.
- [x] Added shared floating labels for phone/password/text-like custom fields; kept OTP labels and controls separate.
- [x] Added browser and renderer regression assertions for right-aligned phone values and floating labels across templates and text-field states.
- [ ] Verify current-head CI and complete independent review.


## 3.2.6 Pomegranate illustration refinement

- The pomegranate must read as a recognizable real pomegranate rather than a generic red decorative fruit.
- Use an irregular rounded fruit body with natural shoulders, a distinct crown/calyx, subtle skin highlights and shadow, plus a cut-open section with individually visible ruby arils and pale inner membrane.
- Keep the illustration original, lightweight inline SVG, responsive, decorative/aria-hidden, and compatible with reduced-motion behavior.
