# M26 — Admin Settings Availability Verification Lessons

Apply these lessons when making admin settings temporarily unavailable or removing a visible control while retaining compatibility.

## Availability overlays

- Treat a Coming soon card as a disabled surface, not a decorative badge. Cover the complete card, including its heading, and keep the status label visible to assistive technology.
- Mark the underlying card content inert and aria-hidden; expose the overlay as a polite status and mark the card disabled.
- Test pointer blocking at the underlying control's real screen coordinates. A locator-level click can bypass the overlay and does not prove that the visual layer intercepts user input.
- Compare card and overlay bounding boxes, then compare the label center to the overlay center. Repeat in RTL and LTR at desktop and narrow viewport widths.
- Keep ordinary cards as a regression baseline: they must not acquire overlay classes, disabled semantics, or inert content.

## Hidden settings and reset ownership

- Removing a control is not permission to remove its persisted key, default, validation, REST contract, or runtime behavior.
- When a setting becomes hidden, review panel-reset ownership. Resetting a visible panel must not silently overwrite hidden settings that no longer belong to that panel's editable surface.
- Preserve explicit whole-settings reset semantics separately; Reset All may reset the complete settings object by design.
- Verify compatibility across the PHP defaults/allow-list/normalization, TypeScript shape/defaults/validation, runtime consumers, and reducer reset tests.

## Regression and evidence

- Protect neighboring features explicitly. For M26, Custom Fields remains a normal interactive card and its registration-field workflow must remain covered.
- Check translation source catalogs and compiled artifacts together. If no new user-facing strings are introduced, record that the existing POT/PO/MO entries are reused rather than making needless catalog churn.
- Keep save/reset regression tests in the relevant suites; an overlay-only E2E test does not prove settings persistence is unchanged.
- Distinguish source inspection from execution. Report browser, WordPress, localization, and unit checks as unrun unless the corresponding commands actually completed.
- Record independent review findings and resolve concrete issues before opening the PR. CI is not a prerequisite when the project workflow explicitly excludes it.
