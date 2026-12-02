# M12.1 — Localization Coverage Audit and Translation Pipeline

**Audit date:** 2026-11-30  
**Source language:** English  
**Target locale:** Persian (`fa_IR`)  
**Canonical text domain:** `melipayamak-otp`  
**Status:** Initial repository audit; implementation gaps and safe pipeline are documented below.

## 1. Executive findings

The repository already contains a Persian catalog and WordPress translation-loading code. This work must extend the existing localization system, not replace it.

| Asset / integration | Current observation | Assessment |
|---|---|---|
| `languages/melipayamak-otp-fa_IR.po` | Present; 696 lines; metadata declares `fa_IR`, UTF-8 and one plural form. | Keep as canonical editable Persian catalog. |
| `languages/melipayamak-otp-fa_IR.mo` | Present. | Generated runtime artifact; regenerate from PO. |
| `languages/melipayamak-otp-fa_IR-dfbff627e6c248bcb3b61d7d06da9ca9.json` | Present; script translation catalog. | Preserve until reproducible extraction confirms its source mapping. |
| PHP gettext | Calls use WordPress gettext functions and the literal `melipayamak-otp` domain in inspected PHP files. | Continue this convention. |
| Admin JavaScript/TypeScript | Uses `@wordpress/i18n` imports and literal text domain in the inspected admin source. `Assets::enqueue()` calls `wp_set_script_translations()`. | Correct integration pattern; extraction must include TSX/JS source directories. |
| Frontend authentication JavaScript | `assets/js/authentication-form.js` reads strings from `window.melipayamakOtpAuth`; the renderer populates that object with PHP-translated values using `wp_localize_script()`. | Existing bridge is valid; keep keys stable and audit every fallback string. |
| Authentication block | `blocks/authentication/index.js` uses `wp.i18n.__` with the literal domain. | Ensure the registered block script's text domain and generated catalog mapping remain aligned. |
| Build / CI | Existing package scripts have no POT/PO/MO/JSON extraction or validation commands. Existing CI does not run localization checks. | Main M12.1 implementation gap. |

The existing Persian PO catalog currently contains 229 non-header message entries and no empty `msgstr` entries in the inspected catalog. This is a catalog-level observation, not proof that every user-facing source string has been extracted or translated.

## 2. Source-surface inventory

| Surface | Paths / examples | Extraction and review requirements |
|---|---|---|
| Plugin bootstrap and metadata | `otp-plugin.php`, `includes/Plugin.php` | Plugin name, notices, text-domain loading. |
| Admin PHP | `includes/Admin/AdminPage.php`, `includes/Admin/Settings.php`, `includes/Admin/Assets.php` | Labels, descriptions, validation errors, notices, settings and credential actions. |
| Admin React/TypeScript | `src/admin/**/*.ts`, `src/admin/**/*.tsx` | `@wordpress/i18n` calls; preserve context, placeholders and plural APIs. |
| Frontend renderer | `includes/Frontend/AuthenticationFormRenderer.php`, `includes/Frontend/AuthenticationFormModel.php` | Labels, tabs, hints, custom-field prompts and accessible text. |
| Frontend behavior | `assets/js/authentication-form.js` | Audit all `t(key, fallback)` keys and ensure every user-visible fallback has a corresponding PHP-localized value. |
| Gutenberg block | `blocks/authentication/index.js`, `blocks/authentication/block.json` | Block title, description, inspector labels and text-domain metadata. |
| Authentication backend | `includes/Authentication/**/*.php` | User-facing REST errors and success messages only; exclude internal diagnostics and machine-readable codes. |
| Phone identity and migration | `includes/Phone/**/*.php` | User-facing validation and migration notices only; exclude phone formats, metadata keys and internal logs. |
| Logging | `includes/Logging/**/*.php` | Logs and diagnostic context are not translation targets unless explicitly rendered to users. |
| Styles and identifiers | `assets/css/**`, option keys, REST routes, CSS classes | Do not translate technical identifiers or CSS. |
| Tests and documentation | `tests/**`, `docs/**`, `README.md` | Exclude tests and technical documentation from runtime POT extraction unless a specific user-facing document is intentionally localized. |

## 3. Required source-code rules

1. English remains the source language.
2. Use the literal `melipayamak-otp` text domain for all plugin-owned gettext calls.
3. PHP: use the appropriate WordPress APIs (`__`, `_x`, `_n`, `_nx`, `esc_html__`, `esc_attr__`, and their echo variants).
4. JavaScript/TypeScript: use `@wordpress/i18n` APIs with the literal text domain. Do not construct the domain dynamically.
5. Keep placeholders and format specifiers identical between source and translation; use translator comments for non-obvious placeholders.
6. Use plural and context APIs when grammar or meaning requires them. Do not concatenate translated fragments to form sentences.
7. Never translate option names, database keys, REST routes, API values, CSS classes, log identifiers, or provider payloads.
8. Treat administrator-configured custom-field labels, option labels and copyright text as user content, not plugin source strings. Escape them correctly; do not extract them as gettext messages.
9. Keep the frontend JS localization keys stable. If replacing `wp_localize_script()` with another mechanism, do so only with explicit regression coverage and no change to the authentication contract.
10. Never regenerate or replace the Persian PO catalog without reviewing the POT diff and confirming that existing translations remain intact.

## 4. Canonical artifact lifecycle

- Editable translator source: `languages/melipayamak-otp-fa_IR.po`.
- Source template: `languages/melipayamak-otp.pot`.
- WordPress PHP runtime catalog: `languages/melipayamak-otp-fa_IR.mo`.
- JavaScript runtime catalogs: WordPress Jed JSON files in `languages/`, with filenames generated from the actual JavaScript source references.
- English source strings live in code; do not create a second manually maintained English catalog.

The POT, MO and JavaScript JSON files are generated artifacts. The PO file is the authoritative human-edited translation source. Generated files must be reproducible from the source code and PO file using the pinned/available WP-CLI i18n commands.

## 5. Proposed WP-CLI workflow

WP-CLI provides `wp i18n make-pot`, `wp i18n update-po`, `wp i18n make-mo`, and `wp i18n make-json`. The installed WP-CLI 2.12.0 does **not** provide an `i18n audit` subcommand, so source coverage is checked by extracting a POT file and reviewing it; PO syntax and format are checked with GNU `msgfmt`.

Run from the plugin root with WP-CLI (including its bundled i18n commands), gettext, and npm dependencies installed:

```sh
# 1. Extract the source template from plugin-owned runtime source.
wp i18n make-pot . languages/melipayamak-otp.pot \
  --slug=melipayamak-otp \
  --domain=melipayamak-otp \
  --include=otp-plugin.php,includes,src,assets/js,blocks \
  --exclude=vendor,node_modules,build,tests

# 2. Review the POT diff before updating any translator-owned catalog.
# Only after review, merge newly discovered source messages into the PO:
wp i18n update-po languages/melipayamak-otp.pot languages/melipayamak-otp-fa_IR.po

# 3. Review and complete Persian translations in the PO file.

# 4. Compile the PHP gettext catalog.
wp i18n make-mo languages/melipayamak-otp-fa_IR.po languages/melipayamak-otp-fa_IR.mo

# 5. Generate WordPress Jed JSON catalogs without purging messages from PO.
wp i18n make-json languages/melipayamak-otp-fa_IR.po languages --domain=melipayamak-otp --no-purge

# 6. Run WordPress's source-string audit.
wp i18n audit . --slug=melipayamak-otp --domain=melipayamak-otp \
  --include=otp-plugin.php,includes,src,assets/js,blocks \
  --exclude=vendor,node_modules,build,tests
```

**Safety:** Step 2 is intentionally manual and review-gated. Do not wire `update-po` into a destructive automatic build. The pipeline must preserve existing Persian translations and make catalog changes reviewable.

The admin source is authored in TS/TSX, while WP-CLI's extractor scans JavaScript; therefore the workflow builds the admin bundle first and extracts from `build/` rather than assuming `.tsx` files are scanned. The precise `make-json` output names depend on source paths and references. Do not hard-code or rename the existing hashed JSON filename; verify generated output against the script handles actually registered by WordPress.

## 6. Validation requirements

The M12.1 implementation should add repeatable commands and CI checks for:

- POT extraction from all supported runtime source surfaces with the canonical text domain.
- POT extraction drift detection (generate to a temporary path and fail when committed POT is stale, rather than silently overwriting it).
- PO syntax and format validation, including placeholders and plural metadata.
- MO compilation reproducibility from the canonical PO.
- JavaScript JSON catalog generation and script-handle/source mapping.
- No accidental loss of existing non-empty Persian translations when POT entries change.
- Manual review of extracted POT entries to identify raw user-visible strings and dynamically constructed text domains; extraction alone cannot reliably classify every UI string.

A generated artifact check must compare output deterministically and must not rewrite committed catalogs during CI.

## 7. Known follow-up findings for M12.2–M12.5

- M12.2: review every admin tab, settings field, helper, credential status, validation error and notice in Persian; test RTL layout separately from translation completeness.
- M12.3: review all four frontend templates, tabs, custom-field prompts, form hints, success/failure text, resend countdown and browser fallback strings. Check the `melipayamakOtpAuth` keys against the actual JS `t()` usage.
- M12.4: review all public REST responses and user-visible backend errors. Do not translate internal logs or machine-readable error codes.
- M12.5: test Persian locale loading, RTL/LTR direction, numerals where applicable, interpolation, screen-reader announcements and responsive layouts.

## 8. Acceptance status

- [x] Existing localization assets and loading integrations inventoried.
- [x] Existing PO metadata and current message count inspected.
- [x] Source surfaces and exclusions documented.
- [x] Canonical locale and text domain documented.
- [x] Safe extraction and compilation workflow documented.
- [x] Add npm scripts for POT extraction, PO update, MO compilation, JSON generation, and source audit (WP-CLI and gettext are required locally).\n- [ ] Integrate and run localization checks in CI.
- [ ] Run extraction against the full repository and inspect the generated POT diff.
- [ ] Verify generated MO and JSON catalogs against the current committed artifacts.
- [ ] Confirm no existing Persian translation was lost or overwritten.
- [ ] Close M12.1 only after automated checks pass and evidence is attached.

## References

- WP-CLI i18n commands: https://developer.wordpress.org/cli/commands/i18n/
- `wp i18n make-pot`: https://developer.wordpress.org/cli/commands/i18n/make-pot/
- `wp i18n make-json`: https://developer.wordpress.org/cli/commands/i18n/make-json/
- WordPress plugin localization handbook: https://developer.wordpress.org/plugins/internationalization/localization/
