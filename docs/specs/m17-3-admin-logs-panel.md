# M17.3 — Professional WordPress Admin Logs Panel

**Status:** Implemented and merged in [PR #84](https://github.com/rezaelahidev/OTP-Plugin/pull/84) on 2026-12-12. Required JavaScript, localization, and WordPress integration/E2E checks (PHP 8.3 and PHP 8.4) passed. M17.5 review refinements are tracked and implemented in [PR #92](https://github.com/rezaelahidev/OTP-Plugin/pull/92).
**Issue:** [#80](https://github.com/rezaelahidev/OTP-Plugin/issues/80)
**Milestone:** M17 — Operational Logging & Admin Log Viewer
**Depends on:** [M17.1 architecture](./m17-1-operational-logging-architecture.md), [M17.2 backend](./m17-2-structured-logging-backend.md), [admin settings panel](./admin-settings-panel.md), [M15.3 admin UI/UX](./m15-3-professional-admin-settings-ui.md), and [security quality gates](./security-quality-gates.md).

## 1. Objective

Replace the Logs tab's preference-only presentation with a complete administrator-facing viewer for the local structured operational records already persisted by M17.2. The UI consumes the existing protected REST API and preserves the existing settings ownership, option key, default, validation, and save lifecycle.

This issue is frontend integration only. It does not expand the logging schema, event taxonomy, REST API, retention policy, or privacy boundary.

## 2. Reviewed API contract and explicit scope reconciliation

The M17.2 implementation exposes:

- `GET /wp-json/melipayamak-otp/v1/logs`
- `DELETE /wp-json/melipayamak-otp/v1/logs`

Both routes require `manage_options` and a valid `X-WP-Nonce` REST nonce. Requests use same-origin credentials and no-store caching.

### Supported list parameters

| Parameter | Contract |
|---|---|
| `severity` | Exact code-owned value: `info`, `warning`, or `error`. |
| `category` | Exact code-owned category returned by the event taxonomy. |
| `event` | Exact event identifier from the fixed event taxonomy. |
| `date_from` / `date_to` | Both required together when either is supplied; strict `YYYY-MM-DD` UTC dates; maximum 31-day difference. |
| `before_id` | Exclusive positive integer cursor. |
| `page_size` | Integer 1–100; default 25. |

The response contains `items`, `has_more`, and `next_cursor`. Each item contains only the fixed DTO: `id`, `created_at`, `severity`, `category`, `event`, `component`, `reason`, `status_code`, `status_label`, `count`, and `batch`.

### Explicitly unsupported operations

1. **Keyword search is not implemented.** The API has no search parameter and the fixed record schema has no message/body/free-text field. Do not add client-side search that implies full-history search, and do not add a free-text field or query to the backend in this issue.
2. **Per-entry deletion is not implemented.** The only destructive endpoint clears records that existed at the start of the operation, using the backend's high-water-ID and bounded-delete behavior. Do not simulate per-entry deletion or call undocumented routes. The UI provides clear-all only.
3. **No dedicated detail endpoint exists.** A selected row may be inspected using only the safe fields already returned in its list DTO. Do not fetch or expose additional data.

These are intentional constraints from the approved M17.1 data/privacy architecture, not missing frontend features.

## 3. Existing settings compatibility

- Preserve `logs.error_reports_enabled` exactly.
- Preserve the existing default (`false`), server validation, settings REST payload, draft state, save lifecycle, and reset ownership.
- Keep the existing opt-in control in the Logs panel and explain that enabling it records privacy-filtered operational events locally; it does not enable remote telemetry.
- The viewer remains available when logging is disabled so administrators can inspect retained history. Clearly explain that no new events are recorded while the preference is off.
- Do not add settings keys or a settings schema migration.

## 4. Panel information architecture

1. **Header and opt-in card**
   - Explain local-only operational logging and the opt-in behavior.
   - Keep the existing setting toggle and description.
   - Show a neutral state when logging is disabled; do not imply that disabling logging deletes retained records.

2. **Filter toolbar**
   - Severity select: All, Info, Warning, Error.
   - Category select: All plus categories from the fixed taxonomy.
   - Event select: All plus the fixed event identifiers, grouped or labelled by category where useful.
   - Date range: use an actual calendar picker for each field. Read the WordPress **site locale** (`get_locale()`) separately from the current administrator's user locale: `fa_*` site locales display a Jalali/Solar Hijri calendar with Persian month/day navigation, direct month and year selectors, and previous/next month controls; other locales display a Gregorian calendar picker. The Jalali year selector exposes the latest 21-year window ending at the current Jalali year; it never offers future years. The month selector exposes all twelve Persian month names. The weekday grid starts with Saturday at the right-most column, and clicking or tapping outside an open picker closes it immediately. Forward month navigation may reach Esfand (month 12) of the current Jalali year but cannot advance into a future year. Both selections are normalized to Gregorian ISO `YYYY-MM-DD` before sending them to the backend; the REST contract, UTC filtering, and 31-day range validation remain unchanged. The current administrator's user locale continues to control timestamp presentation.
   - Apply and Reset filters actions.
   - On desktop, use two columns: the first contains filter controls and the second contains actions. Place selects and actions on the first row, then date controls in the first column on the next row. Stack responsively on narrow screens.
   - No keyword input.

3. **Log records**
   - Responsive semantic table on wide screens and readable stacked rows/cards on narrow screens.
   - Primary columns: timestamp, severity, category/event, and a concise safe summary.
   - Summary is composed only from translated labels for fixed event, component, reason, status, and bounded aggregate values. Never interpolate arbitrary values.
   - Format UTC timestamps using the WordPress site's configured timezone and current admin-user locale. Label the input controls as Jalali and explain that the submitted dates are converted to the backend's UTC/Gregorian date contract.
   - Severity is conveyed with text and accessible styling, not color alone.

4. **Record inspection**
   - Open a keyboard-accessible detail dialog/drawer from a row action.
   - Display only the selected DTO fields; omit null values and never show database internals.
   - Provide a clear close action, focus management, Escape handling, and an accessible dialog name/description.

5. **Pagination**
   - Default to 20 records and offer 20, 50, or 100 rows per page.
   - Use `next_cursor` as `before_id`; never use offset pagination or load all records.
   - A Load more action appends the next page without discarding already displayed records.
   - Changing filters or rows per page resets the cursor and replaces the result set.
   - Prevent duplicate/in-flight requests and ignore stale responses from superseded filter requests.

6. **Clear all**
   - Provide a clearly destructive, explicitly labelled action.
   - Confirmation must explain that all existing structured log records will be cleared, but logging preference and future logging remain unchanged.
   - Do not optimistically clear the list. Only show success and clear the displayed rows after the server confirms success.
   - On failure, retain the current rows and show a safe actionable error.
   - Disable duplicate submissions while the request is in flight.

7. **Request states**
   - Initial loading and filter-refresh loading.
   - Empty state for no records and a distinct empty-filter-result explanation.
   - Error state with retry.
   - Load-more loading/error state that preserves previously loaded rows.
   - Stale data must not be presented as a fresh successful response after a failed refresh.

## 5. Design, accessibility, localization

- Follow the MeliPayamak UI Kit and M15.3 panel layout: scoped styles under `#otp-plugin-admin-app`, 12-column responsive grid, balanced cards, consistent controls, and a one-column mobile layout.
- Reuse the existing admin shell, SettingsCard/control conventions, local Tabler icon policy, and shared notice patterns. Do not add remote icon/font/dependency requests.
- Maintain WordPress keyboard navigation, visible focus, semantic table/list structure, accessible names, live announcements for loading/results/errors, and modal focus handling.
- Support RTL and LTR using logical CSS properties; do not hardcode left/right layout assumptions.
- Support reduced motion; no essential information may depend on animation.
- All new UI strings must use the `melipayamak-otp` text domain and be included in the POT/Persian translation workflow.
- Preserve the existing admin shell and tab IDs.

## 6. Security and privacy

- Use only the server-provided `logsUrl`/existing route derived from the WordPress REST base and the bootstrap REST nonce; never hardcode a production host.
- Use `credentials: 'same-origin'`, `cache: 'no-store'`, and the `X-WP-Nonce` header for both GET and DELETE.
- Treat all returned strings as untrusted. Render through React text nodes; never use HTML injection.
- Do not log request/response bodies, filter values, or records to the browser console.
- Do not add export, remote reporting, arbitrary search, per-entry mutation, or client persistence.
- A 401/403/nonce failure must not be reported as a successful clear or list operation; give the administrator a refresh/retry path without exposing server internals.

## 7. Implementation boundaries

- Frontend and documentation/tests only, except minimal admin bootstrap metadata for the existing REST route URL, WordPress timezone, and current admin-user locale. Do not change backend route semantics.
- Do not modify the logging schema, repository, event allowlist, retention, capacity, or REST DTO.
- Do not change authentication, provider, migration, or other settings behavior.
- Do not remove the existing PHP `error_log()` compatibility sink.
- Keep implementation on a dedicated task branch and submit a PR linked to issue #80. Never commit directly to `main`/ `master`.

## 8. Required automated coverage

### React/unit tests
- Opt-in toggle retains the existing settings key and normal save/reset behavior.
- Initial load, loading, empty, filtered-empty, error, and retry states.
- Severity/category/event/date filters and filter reset.
- Date-range validation and query serialization.
- Cursor pagination, append behavior, filter reset, duplicate-request prevention, and stale-response protection.
- Detail inspection shows only safe DTO fields and is keyboard accessible.
- Clear confirmation, nonce-protected DELETE, confirmed success, failure preservation, and duplicate-submit prevention.
- No keyword search or per-entry delete controls/routes are exposed.

### WordPress/Playwright E2E
- Logs tab loads persisted records from the real WordPress REST endpoint; mocked responses are limited to isolated UI-state and pagination tests.
- Capability/nonce protection remains enforced by the existing backend.
- Filtering and cursor pagination work with seeded records.
- Detail inspection and clear-all confirmation work with safe feedback.
- Logging disabled/enabled state is explained accurately and the existing preference saves normally.
- RTL/LTR, narrow viewport, keyboard/Escape navigation, and reduced-motion behavior are checked.
- Tests use synthetic records only and never send SMS or call a provider.

### Quality gates
Run the repository's full JavaScript lint/typecheck/build/unit suite, localization quality, PHP lint/PHPCS, PHPUnit, WordPress integration, and Playwright E2E. Resolve all failures on the final PR head and record actionable lessons in this document before completion.

## 9. Acceptance criteria

- The production Logs tab is backed by M17.2 persisted records; no mock data, PHP error-log scraping, or fabricated metrics are used in the UI.
- Supported server-side filters and cursor pagination work correctly.
- Safe row summaries and detail inspection never expose data outside the fixed DTO.
- Clear-all requires confirmation and reports only server-confirmed outcomes.
- The existing opt-in preference is unchanged and remains disabled by default.
- All request states, accessibility, RTL/LTR, responsiveness, and Persian localization are complete.
- No M17.1/M17.2 privacy, storage, API, or lifecycle contract is expanded.
- All required automated checks pass on the final PR head.


## 10. Implementation lessons and regression prevention

- Keep pure log DTO, formatting, filtering, and request helpers in `logsUtils.ts`. Importing the full WordPress Components package into Jest tests can trigger WordPress private-API lock errors; unit tests should target the pure helper module instead of importing the rendered panel.
- Avoid introducing `@wordpress/date` into isolated helper tests in this project. Supply the WordPress timezone and current admin-user locale through the existing bootstrap metadata, then format UTC values with `Intl.DateTimeFormat`. For fixed-offset WordPress timezones, shift the UTC instant by the explicit offset before formatting; IANA timezone identifiers can be passed directly.
- WordPress JavaScript translations have a separate compiled JSON script catalog in addition to the PO/MO catalogs. A msgid already present in the PO because PHP uses it is not automatically present in the compiled JavaScript catalog. Ensure every compiled-script string has its Persian translation in the JSON catalog and verify it with the localization asset checker.
- Seed a real, privacy-safe record through the repository for the WordPress REST E2E test, then clear it in the runner's `finally` cleanup. Keep synthetic test data free of personal identifiers and provider calls.
- Scope Playwright text assertions to the visible table or dialog. Filter `<option>` elements can contain the same event/reason labels as visible rows and cause strict-mode locator ambiguity.
- Keep API failures generic: do not display raw REST error messages, exception text, or database details. Retain already-loaded rows after a pagination failure and explicitly tell the administrator that the displayed set may be incomplete.
- Select the date-picker calendar from the configured WordPress site locale, not `get_user_locale()`: use a Jalali calendar for `fa_*` and a Gregorian picker otherwise. Keep the site locale as separate bootstrap metadata so timestamp formatting can continue to use the administrator's user locale. Normalize either calendar's selected date to Gregorian ISO before API submission; preserve the existing UTC/Gregorian REST contract and 31-day range validation.
- Respect the existing API boundary: do not add keyword search or per-entry deletion unless a separately approved backend contract supports them. The viewer's destructive action remains the existing high-water-safe clear-all operation.
- Keep the Logs panel lazy-mounted only while its tab is active so hidden tabs do not issue background requests. Maintain explicit `htmlFor`/control IDs and avoid nested ternaries for the panel's loading/empty/data states.
- Run the repository's WordPress-specific JS formatter/linter and CSS stylelint before final review. When selector-order rules conflict with existing admin styles, use a zero-specificity `:where(...)` wrapper for new scoped selectors rather than increasing selector specificity.


### M17.3 follow-up — Jalali date entry and detail dialog
- The browser's native `input[type=date]` is not a reliable Jalali-calendar control across browsers/locales. Use an explicitly labelled text input for Jalali `YYYY/MM/DD` entry, accept Persian, Arabic-Indic and Latin numerals, validate the date against the Persian calendar, then convert it to Gregorian ISO before building the REST query. Use a text input mode so mobile keyboards retain the `/` separator. Do not change backend date parsing or UTC storage.
- Use `Intl.DateTimeFormat` with the Persian calendar for conversion rather than adding an unmaintained date-picker dependency. Validate by round-tripping the calculated Gregorian date back to the requested Jalali year/month/day; this rejects invalid month lengths and leap-day values.
- Keep the detail dialog's definition list semantic, but group each `dt`/`dd` pair in a card-like wrapper. Use a responsive two-column grid, full-width rows for long event/reason values, logical text alignment, and a single-column mobile layout. Keep numeric identifiers LTR and tabular for readability in RTL.


### M17.3 follow-up — direct Jalali month/year navigation
- A calendar that only exposes previous/next arrows is inefficient for selecting dates outside the immediately adjacent months. Provide independent, accessible month and year selectors in the Jalali calendar header while retaining arrow navigation for one-month movement.
- Derive selector values and month labels from the same ICU-backed Persian calendar helpers used to build the day grid. Changing either selector must preserve the other selected dimension and rebuild the grid from the first Gregorian day of the selected Jalali month.
- Keep the year selector to a bounded 21-year window centered on the currently displayed Jalali year; this avoids an unwieldy native select while allowing practical historical/future navigation. Keep the Gregorian ISO value boundary unchanged.
- Cover the month/year option data, year-boundary conversion, and both selector interactions in unit and Playwright tests. Assert the resulting ISO date sent to the REST API, not only the visible Jalali label.

### M17.3 follow-up — Jalali selector typography and controls
- Format the Jalali year with `Intl.NumberFormat('fa-IR', { useGrouping: false })`. The default number formatter may insert a locale-specific thousands separator into a four-digit calendar year, which is not wanted in a year selector.
- Style the month/year controls as date-picker-specific custom selects rather than relying on WordPress/browser native select appearance. Keep the chevron, focus ring, spacing, and sizing scoped to the calendar header; use logical inline padding/positioning so the controls remain correct in RTL and LTR.
- Add browser assertions for the exact Persian year text (without comma/group separator), custom select appearance, border radius, and both selected values. Keep the Gregorian ISO conversion and month/year navigation behavior covered.

### Jalali date-picker popover positioning
- The admin main panel is a scroll container. An absolutely positioned calendar can be visually present but remain underneath the main panel's hit-testing layer, making its day buttons impossible to click in browser tests.
- Position the open calendar with viewport coordinates from the trigger's `getBoundingClientRect()`, use `position: fixed`, and recompute on captured document scroll and window resize. Remove the position when the popover closes. Keep the date value as a Gregorian ISO string.
- Browser coverage opens the native year select and asserts its value is unchanged before selecting a different year; this protects against click-to-open accidentally committing the highlighted option.


## M17.5 follow-up — shared admin control consistency

The initial Logs panel implementation is complete. A focused consistency follow-up is tracked by [issue #86](https://github.com/rezaelahidev/OTP-Plugin/issues/86) under M17.5. It reuses the shared settings select control for Severity, Category, and Event, and aligns Logs actions with the established admin button patterns. This follow-up must preserve the date-picker behavior and all logging/API contracts documented above.


### M17.5 review follow-up — calendar ordering and filter interaction
- Render the Jalali weekday and date grids with explicit RTL direction. Within each calendar week, dates increase right-to-left to match the Saturday-first Persian week; verify the visual positions in a browser test rather than relying only on the container's inherited direction.
- Shared select controls dismiss their focused native popup/focus state when a pointer interaction occurs outside the field. Register the document-level capture listener only while the control is focused and always remove it on blur/unmount.
- Keep the previous/next month buttons and month/year selectors on the same 38px control height.
- Present the Logs filter controls in a modern bordered surface with grouped select/date rows and a visually distinct action area. Preserve the desktop two-column relationship (fields in the first column, actions in the second) and stack the action area responsively on narrow screens.
- Cover RTL date order, select outside dismissal, equal calendar control heights, and responsive filter layout in Playwright.


### M17.5 review follow-up — modal-based filter experience and UI Kit alignment
- The Logs page toolbar exposes a dedicated filter opener with a semantic Tabler filter icon and an accessible expanded/dialog state.
- All filter controls are rendered inside a WordPress modal; the page no longer reserves persistent space for the filter form.
- The modal follows the supplied Persian RTL reference: three selects in the first row, two date pickers below a divider, and a distinct bottom action area with full-width Apply and Reset actions.
- Use the Melipayamak UI Kit as the visual source of truth and the existing OTP admin controls as the component source of truth. Do not invent a separate Logs-only visual language or introduce unrelated accent colors, radii, shadows, typography, or spacing.
- Compose the filter modal from the existing admin form and button patterns: neutral-200 field borders, 48px controls with the established 3px input radius and 13px/15px padding, neutral-900 labels, brand-green focus treatment, brand-green pill CTA, and compact neutral secondary action. Use the existing spacing, card-shadow, brand, and neutral tokens.
- The modal itself is the white surface; do not nest another bordered/shadowed card inside it. Keep the date separator subtle and use the shared field spacing. The modal title and body typography follow the admin shell's IRANSans stack and heading/text colors.
- The opener displays a compact brand-green count of selected filters. Apply and Reset retain semantic Tabler icons.
- A valid Apply closes the modal and applies the selected filters. Invalid date ranges leave the modal open and preserve the existing validation feedback. Reset restores empty filters and closes the modal.
- Existing labels are reused to avoid introducing translation debt. Playwright coverage exercises the modal opener, icon, modal fields, filtering/reset behavior, Jalali/Gregorian modes, and the shared design-token values.
