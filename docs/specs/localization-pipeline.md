# M12.1 — Localization Coverage Audit and Translation Pipeline

**Audit date:** 2026-11-30  
**Source language:** English  
**Target locale:** Persian (`fa_IR`)  
**Canonical text domain:** `melipayamak-otp`  
**Status:** Historical initial audit; the current CI localization pipeline is implemented and enforced.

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

The Persian PO catalog is the canonical human-edited source. Its entry count must be re-measured after every extraction/update; catalog size alone is not proof of complete coverage. Completeness is established by comparing extracted runtime strings against non-empty Persian translations across admin, frontend, block, and user-visible backend surfaces.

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
  - The admin bundle (`build/index.js`) and the Gutenberg block editor script (`blocks/authentication/index.js`) are separate script sources and require their own correctly hashed JSON catalogs. The Jed catalog filename uses the MD5 of the registered script path, not the script contents. Keep that path-derived filename stable when editing the script; update the catalog messages under `locale_data.messages` and the localization asset guard only when the registered source path changes.
- English source strings live in code; do not create a second manually maintained English catalog.

The POT, MO and JavaScript JSON files are generated artifacts. The PO file is the authoritative human-edited translation source. Generated files must be reproducible from the source code and PO file using the pinned/available WP-CLI i18n commands.

## 5. Proposed WP-CLI workflow

WP-CLI provides `wp i18n make-pot`, `wp i18n update-po`, `wp i18n make-mo`, and `wp i18n make-json`. The installed WP-CLI 2.12.0 does **not** provide an `i18n audit` subcommand. CI therefore extracts a temporary POT, uses GNU `msgmerge`, `msgattrib`, and `msgcmp` to compare the extracted source set with the Persian PO and fail when any extracted message is missing, untranslated, or fuzzy, and uses `msgfmt --check --check-format` to validate PO syntax and placeholders.

Run from the plugin root with WP-CLI (including its bundled i18n commands), gettext, and npm dependencies installed:

```sh
# 1. Extract the source template from plugin-owned runtime source.
npm run build
wp i18n make-pot . languages/melipayamak-otp.pot \
  --slug=melipayamak-otp \
  --domain=melipayamak-otp \
  --include=otp-plugin.php,includes,build,assets/js,blocks \
  --exclude=vendor,node_modules,tests

# 2. Review the POT diff before updating any translator-owned catalog.
# Only after review, merge newly discovered source messages into the PO:
wp i18n update-po languages/melipayamak-otp.pot languages/melipayamak-otp-fa_IR.po

# 3. Review and complete Persian translations in the PO file.

# 4. Compile the PHP gettext catalog.
wp i18n make-mo languages/melipayamak-otp-fa_IR.po languages/melipayamak-otp-fa_IR.mo

# 5. Generate WordPress Jed JSON catalogs without modifying the source PO catalog.
wp i18n make-json languages/melipayamak-otp-fa_IR.po languages --domain=melipayamak-otp

# 6. Ensure every extracted source string has a corresponding translation.
msgmerge --no-fuzzy-matching --quiet -o /tmp/melipayamak-otp-merged.po languages/melipayamak-otp-fa_IR.po /tmp/melipayamak-otp-audit.pot
msgattrib --no-obsolete -o /tmp/melipayamak-otp-current.po /tmp/melipayamak-otp-merged.po
msgcmp /tmp/melipayamak-otp-current.po /tmp/melipayamak-otp-audit.pot

# 7. Validate the PO catalog's syntax and printf-style placeholders.
msgfmt --check --check-format -o /dev/null languages/melipayamak-otp-fa_IR.po

# 8. Verify the committed MO catalog can be decoded and matches the PO entries.
msgunfmt languages/melipayamak-otp-fa_IR.mo -o /tmp/melipayamak-otp-from-mo.po
msgcmp /tmp/melipayamak-otp-from-mo.po languages/melipayamak-otp-fa_IR.po
```

**Safety:** Step 2 is intentionally manual and review-gated. Do not wire `update-po` into a destructive automatic build. The pipeline must preserve existing Persian translations and make catalog changes reviewable.

The admin source is authored in TS/TSX, while WP-CLI's extractor scans JavaScript; therefore the workflow builds the admin bundle first and extracts from `build/` rather than assuming `.tsx` files are scanned. The precise `make-json` output names depend on source paths and references. Do not hard-code or rename the existing hashed JSON filename; verify generated output against the script handles actually registered by WordPress.

## 6. Validation requirements

The M12.1 implementation should add repeatable commands and CI checks for:

- POT extraction from all supported runtime source surfaces with the canonical text domain.
- Source-to-PO coverage comparison using `msgmerge`, `msgattrib`, and `msgcmp`, so missing, untranslated, or fuzzy extracted messages fail CI.
- PO syntax, format, and placeholder validation with `msgfmt`.
- PO syntax and format validation, including placeholders and plural metadata.
- MO compilation reproducibility from the canonical PO.
- JavaScript JSON catalog generation and script-handle/source mapping.
- No accidental loss of existing non-empty Persian translations when POT entries change.
- Manual review of extracted POT entries to identify raw user-visible strings and dynamically constructed text domains; extraction alone cannot reliably classify every UI string.

A generated artifact check must compare output deterministically and must not rewrite committed catalogs during CI.

## 7. M12 execution scope and follow-up verification

The implementation scope is consolidated so the first translation PR provides one complete Persian catalog across the administration and public authentication experience.

- M12.2 / issue #17 (implementation in PR #29): translate all user-facing administration strings, Gutenberg block labels, frontend login/registration forms and template UI, frontend JavaScript fallback messages, and user-visible validation/REST feedback. Update the PO, compiled MO, script translation JSON, and localization documentation together.
- M12.3 / issue #18: verify the translated frontend across Basic, Digikala-inspired, Snapp-inspired, and Tapsi-inspired templates, including shortcode and Gutenberg block output, keyboard/focus behavior, accessible labels, responsive layouts, and mixed-direction values. Do not duplicate translation work already covered by #17.
- M12.4 / issue #19: verify backend validation and REST feedback coverage, generic anti-enumeration responses, escaping, and response-contract stability. Internal logs, diagnostic identifiers, provider payloads, and machine-readable error codes remain untranslated.
- M12.5 / issue #20: run the full catalog extraction and generated-artifact checks, locale-loading tests, RTL/LTR regressions, placeholder checks, and translation-completeness review.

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


## 8. M12.5 regression gate

The localization check now validates more than PO/MO syntax:

- The admin bundle and Gutenberg block editor each have a separate Persian Jed JSON catalog.
- Each catalog declares the expected source script, text domain, and Persian locale.
- Each catalog filename uses the WordPress script-path MD5 convention for its source path.
- Every non-header Jed message has a non-empty translation that exactly matches the canonical PO entry, including contextual Gutenberg metadata.
- Every static key passed to the frontend authentication JavaScript translation helper exists in the PHP localization map, and each mapped English message has a non-empty Persian PO translation.

Run the complete gate with:

```sh
npm run i18n:check
```

The command builds the admin bundle, extracts the source POT, verifies source-to-PO coverage and gettext formatting, verifies the compiled MO matches the PO, and runs `tests/scripts/check-localization-assets.mjs` to validate generated script catalogs and frontend localization-key parity. It fails when a generated catalog is stale, malformed, missing a translation, detached from its canonical PO entry, or named for the wrong registered script path.

The frontend resend countdown formats its display-only number with the active document locale; submitted phone numbers and all authentication payload values remain unchanged. The automated suite uses synthetic phone numbers, emails, passwords, and mocked REST responses. It must not send SMS, call provider APIs, or include real credentials or personal data.

## 9. Persian RTL and content review checklist

- [ ] Verify the active WordPress locale selects the expected translated admin and frontend experience.
- [ ] Verify the form root follows WordPress RTL/LTR direction.
- [ ] Verify phone numbers, OTP values, passwords, and email addresses remain readable in mixed-direction text.
- [ ] Verify free-form Persian and Latin registration values use automatic direction.
- [ ] Verify labels, hints, validation messages, and screen-reader status announcements remain in the selected locale.
- [ ] Verify all five templates at narrow and wide viewport sizes.
- [ ] Verify keyboard navigation and visible focus in both directions.
- [ ] Use locale-aware Persian numerals for user-facing numeric presentation such as the resend countdown, while keeping phone numbers, OTP values, passwords, email addresses, REST payloads, and identifiers unchanged.
- [ ] Preserve canonical phone normalization, REST contracts, and administrator-entered content.

## 10. M22 dashboard account API tests

The Dashboard account overview tests must intercept WordPress HTTP through `pre_http_request` and use synthetic Legacy WebService credentials. They may assert the GetCredit2 and GetUserNumbers REST endpoints, the HTTPS Actions SOAP endpoint for GetTodaySent, JSON/form request bodies and headers, localized Persian dashboard descriptions,  TLS verification, redirect/timeout/response-size limits, strict response validation, cache behavior, stale fallback, and credential redaction. Dedicated-line fixtures must cover valid Number entries, an empty Data array, and malformed records. SOAP fixtures must cover non-negative integer GetTodaySentResult values, zero, negative results, SOAP faults, and malformed/entity-bearing XML. Tests must never call MeliPayamak live, use real site credentials, or send SMS/voice messages.
