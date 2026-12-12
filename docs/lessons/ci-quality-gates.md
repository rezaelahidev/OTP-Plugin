# CI Quality-Gate Lessons

This document records recurring failure patterns and the checks required before changing code or declaring a task ready. Apply these rules to every future OTP-Plugin task, not only M15.5.

## Required workflow

1. Read the current workflow YAML and `package.json` scripts before diagnosing a failed check. Treat the exact CI command as the source of truth.
2. Fetch the latest PR head SHA and its workflow run. Diagnose each failed job from its failing step and complete job log; do not infer a failure from the job name alone.
3. Fix the underlying source or catalog issue. Do not suppress a lint rule, weaken a test, skip a job, or make unrelated changes merely to obtain a green status.
4. After each commit, inspect the run attached to that exact head SHA. A previous green run does not validate a newer commit.
5. Keep iterating until every required job on the current PR head is green. If a job has no runner/steps or its logs are unavailable, record an infrastructure blocker and do not invent a code fix.
6. Do not run local test suites when the task specification says CI-only. In that case, use CI as the validation authority and state clearly when results are pending.

## JavaScript and formatting

- Run the same Prettier/WordPress scripts used by CI for every changed JavaScript file, including legacy frontend assets and Gutenberg block scripts that may be linted in a separate job.
- Do not assume `npm run lint:js` covers the entire repository. Check `lint:js:legacy`, `lint:js`, CSS, type-check, build, and browser-test steps individually.
- A file can pass repository-wide lint while failing a dedicated legacy-asset lint step. Validate each configured target explicitly through CI.

## CSS / Stylelint

- The CI `lint:css` script checks `assets/css/admin.css`, `assets/css/authentication-form.css`, and `assets/fonts.css`.
- Watch for `no-descending-specificity`: when a base selector appears after a more specific state/template selector, move the base rule earlier or refactor the selector without changing intended cascade behavior.
- Watch for `no-duplicate-selectors`: when later overrides are required, consolidate declarations into one selector block or use a deliberately distinct, justified selector. Do not solve selector-order warnings by creating a second copy of an existing base selector later in the file; move the new declaration into the original base rule. For example, put the field transition in the first `.mp-otp-auth__field` rule and merge the important input-border declaration into the existing input rule.
- Review all selectors reported in one lint run together. Fixing only the first reported line may expose further ordering/duplication failures on the next run.
- Preserve intentional theme-resistant `!important` rules and RTL/LTR behavior while restructuring selectors. Do not weaken visual overrides simply to satisfy lint.

## WordPress localization

- `languages/melipayamak-otp-fa_IR.po` is the canonical Persian translation catalog. Script JSON catalogs are generated from its entries and source references by `wp i18n make-json`.
- Every string extracted from a JavaScript source must have that exact JavaScript file in the PO entry's `#:` references. A translation may exist in the PO and a previously generated JSON file yet still disappear when CI regenerates JSON if the JavaScript source reference is missing.
- When a msgid is shared by PHP and JavaScript, preserve all source references. For example, the `ورود` msgid is used in both `includes/Frontend/AuthenticationFormRenderer.php` and `assets/js/authentication-form.js`; its PO entry must reference both.
- The script-catalog filename is derived from the MD5 hash of the source path, not the file contents. For `assets/js/authentication-form.js`, the catalog is `languages/melipayamak-otp-fa_IR-c0bdf8b4ddbe26f7114a4ba84ce470eb.json`.
- Do not hand-edit generated Jed JSON as the primary fix. Correct the canonical PO entry and source references, then run the repository's `i18n:make-json`/ `i18n:check` pipeline so generated catalogs match.
- Keep the MO catalog synchronized whenever translated msgids/msgstr values change. A reference-only change does not change the translation payload, but the full localization CI still validates PO/MO consistency.
- A new string extracted from `build/index.js` must also be present in the canonical PO catalog with the build source reference so the generated build Jed catalog remains complete.

## Recent M15.5 examples

- Prettier failures occurred in `assets/js/authentication-form.js` and `blocks/authentication/index.js`. Format both files using the repository's configured Prettier rules before rerunning CI.
- Stylelint first found selector-order and duplicate-selector failures in `assets/css/authentication-form.css`, including the site-name base rule, empty-message state, repeated phone-input override, and select-field override. The follow-up lint then exposed two additional duplicate selectors created during refactoring (`.mp-otp-auth__field` and the input border rule). Recheck the entire stylesheet after selector refactoring, and merge declarations into the original base rule rather than appending another copy.
- Localization validation found `ورود` in the frontend JavaScript POT references but absent from the source-associated catalog after `make-json` regenerated it. The canonical PO entry had only the PHP reference; adding the JavaScript reference is the durable fix.
- CI jobs may pass independently: do not report the PR as green while even one required job (for example localization or CSS lint) remains failed or pending.


- Stylelint also enforces `@stylistic/max-empty-lines`. When editing a long stylesheet, keep no more than two completely blank lines between rules/comments; remove accidental runs of three or more blank lines rather than relying on selector lint alone.
- If a Persian msgid is shared by PHP and a frontend JavaScript file, retain both source references in the same PO entry. In particular, `ارسال کد` is used by `includes/Frontend/AuthenticationFormRenderer.php` and `assets/js/authentication-form.js`; omitting the JavaScript reference causes the frontend Jed catalog to lose the translation during CI regeneration.


- Browser authentication fixtures must mirror the production renderer's structural hooks, not only its visible text. Keep `mp-otp-auth__form` on the form and `type="tel"` on the phone input; otherwise scoped phone-input styles are not exercised and browser checks report misleading alignment failures.
- When a browser test asserts physical alignment in an RTL document, assert the physical margin side (for example, a physically right-aligned root has an automatic left margin, which is `margin-inline-end` in RTL). Do not assume logical start/end maps to the same physical side in LTR and RTL.
- Floating-label focus styles should include an explicit `:focus-within` state in the final high-specificity override, alongside `:has()` value states, so focus behavior remains stable across supported markup and browser engines.
- The localization source-reference audit validates generated Jed catalogs against extracted POT references. Every UI string emitted from `build/index.js`, including `Reset this tab`, must carry a `#: build/index.js:1` reference in the canonical PO entry before `wp i18n make-json` runs.
- For frontend error handling, never let a missing localized map entry produce an empty message. Provide a safe translated fallback at the point of use; map known HTTP statuses such as 410 (expired challenge) to an actionable message, and test the user-visible message rather than exposing raw server text.

## Completion record

For each task, add a short PR comment with:
- current validated head SHA and workflow run URL;
- each failed check and its root cause;
- commits that fix those causes;
- final status of every required job;
- any infrastructure-only failure that prevented validation.

- The dedicated `lint:js:legacy` step runs before repository-wide JavaScript lint and independently checks `assets/js/authentication-form.js`, `blocks/authentication/index.js`, and `src/admin/components/MediaPickerControl.tsx`. Apply the repository's Prettier formatting exactly to these legacy targets; a passing general lint step cannot compensate for a failure in this earlier gate. After fixing reported lines, rerun the full CI workflow because the remaining JS quality, CSS, type-check, build, Jest, and browser steps are otherwise skipped.

- Browser assertions that measure animated geometry must wait for the target computed CSS value before reading bounding boxes. A focus-triggered floating label transitions its `top` property; an immediate geometry read can capture the starting position and produce a false failure. Keep the behavioral assertion, but synchronize on the final computed `top` value.
- When theme-level input styles compete with the authentication form, use a scoped selector with enough specificity to preserve the instance's `--mp-otp-border` value; do not hard-code a single color or weaken per-instance customization.


### Authentication browser regressions — follow-up

- Assert all four input border components explicitly when global/theme input styles can override shorthand declarations; retain the per-instance `--mp-otp-border` variable.
- When a floating label changes state after typing and blur, wait for its computed target position before measuring geometry; transitions make immediate bounding-box assertions nondeterministic.
- Registration custom fields must be completed before the 11-digit phone entry auto-submits the OTP request, because verification mode intentionally hides/disables registration-only fields.


- When browser fixtures contain both login and registration panels, scope repeated labels/controls to the intended panel to avoid Playwright strict-mode failures.
- If a presentation rule must override theme input styles, use a sufficiently specific descendant selector that matches both direct and wrapped field markup, while keeping the per-instance CSS variable as the source of truth.

### Authentication input borders: test the exact winning cascade

- When a browser regression reports the user-agent gray input border (`rgb(163, 166, 169)`) instead of a per-instance CSS custom property, do not assume the variable is missing: inspect the computed border and ensure the plugin rule wins against theme/global input styles.
- Keep the override scoped to `.mp-otp-auth` and derive its value from `--mp-otp-border`; a high-specificity, scoped rule with an explicit border declaration protects all templates and shortcode/block instances without hard-coding one customer's color.
- Re-run the complete frontend browser suite after changing the cascade. A green PHPUnit/E2E integration job does not replace the standalone authentication browser regression suite.


### Localization merge: validate compiled MO structure

- Never hand-build GNU MO descriptor offsets without checking the format: the original and translation descriptor tables are each `8 * entry_count` bytes, so the first string-data offset is `28 + 16 * entry_count` for the standard 7-word header. An offset based on `32 * entry_count` points beyond the actual data layout and makes `msgunfmt` report non-NUL-terminated strings.
- After any catalog merge, run the complete CI localization chain: `msgfmt --check --check-format`, `msgunfmt`, `msgcmp` between MO/PO, script JSON generation, and asset consistency checks. Do not treat a binary blob upload as proof that the MO is valid.

### Descending specificity in authentication CSS

- A later broad selector such as `.mp-otp-auth .mp-otp-auth__field input:not([type="checkbox"])` must not follow a more-specific version of the same selector. Stylelint's `no-descending-specificity` flags this even when the later declaration only sets `border-color`.
- Before adding a theme override, check whether an existing scoped high-specificity declaration already sets the same property/value from the instance variable. Remove a redundant lower-specificity override rather than duplicating the cascade.
- Keep one intentional, scoped border rule using `--mp-otp-border` and verify the actual computed browser border in CI.

### CSS transitions in browser fixtures

- When a browser fixture is inserted before its stylesheet, CSS transitions can animate from the browser's initial control style to the plugin's declared style. An immediate `getComputedStyle()` read may therefore capture an intermediate value even when the correct custom property and winning selector are present.
- For assertions about the final presentation value, use Playwright `expect.poll()` against the computed property and wait for the exact target value. Do not add more specificity, hard-code a color, remove the production transition, or weaken the assertion to work around a timing issue.
- Keep diagnostic CSSOM logging temporary: use it to establish whether the scoped rule matches and the custom property resolves, then remove it once the root cause is known.

