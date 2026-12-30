# OTP Admin Settings Panel — Requirements Specification

> **M22 dashboard addendum:** The Dashboard account overview contract is defined in [M22 Dashboard Account Data Contract](./m22-dashboard-account-data.md). It governs provider verification, data availability, secure read-only requests, account metrics, caching, provider-returned daily counter semantics, and truthful UI states. Today Received SMS is removed from the planned Dashboard scope.

> **M16.8 current-state addendum:** The current sender configuration is schema v3 with five modes: `default` → REST SendOTP, `specific` → REST SendSMS with configured `{{otp}}` message substitution, `service` → REST BaseServiceNumber, `smart` → SmartSMS REST, and `voice` → Voice SOAP. Sender configuration is owned by General; the canonical selector is `otp.sender_mode`. The plugin-root experimental flags control presentation only. The Test action is explicit, capability/nonce protected, rate-limited, and uses the selected saved mode. See [MeliPayamak provider runtime](./melipayamak-provider-runtime.md) and [M16.2 unified sender settings](./m16-2-unified-sender-settings.md) for the authoritative runtime and migration contracts. The original sections below are historical snapshots, not current UI/runtime requirements.

> **Scope history:** Sections 1–8 record the original settings-only approval and its exclusions at that point in the project. The later MeliPayamak provider runtime extension supersedes the earlier statements that OTP delivery, provider API calls, and the Test tab send action are inactive. The current behavior and security contract are defined in [MeliPayamak provider runtime](./melipayamak-provider-runtime.md) and the runtime extension at the end of this document.


## Document control

- Specification ID: `otp-admin-settings-panel`
- Project: OTP-Plugin
- Status: implemented; historical baseline superseded by M16
- Version: 1.2
- Date: 2026-11-28
- Target branch: `feat/otp-admin-settings`
- Predecessor: [OTP Plugin Admin Shell](./admin-shell.md)
- Discovery: confirmed by the user on 2026-11-28, with the save-status interaction refined in the user's confirmation
- Approval: user approved this specification on 2026-11-28; the user separately approved the numeric validation bounds and the implementation plan.

## 1. Objective

Replace the nine static checklist panels with a complete, accessible settings interface based on `task-details.json` and the Melipayamak UI Kit. Store settings in WordPress, provide explicit save and reset interactions, and add GitHub Actions validation. This stage delivers configuration and its administration only; it does not activate OTP authentication or other configured runtime behaviors.

## 2. Confirmed scope and non-goals

### Included

- Keep the existing WordPress 7.1.5-inspired shell, nine-tab order, user-locale language/direction, and capability boundary.
- Add the inputs, selects, checkboxes/toggles, repeaters, informational states, and disabled test form required by the task checklists.
- Initialize documented safe defaults in one WordPress option without overwriting existing settings on activation or upgrade.
- Load and save the complete settings object using a same-site, authenticated WordPress REST settings endpoint with capability checks, nonce protection, and server-side validation.
- Provide one primary **Save settings** control in a persistent footer below the sidebar tabs, with truthful dirty/saving/saved/error states.
- Reset the current tab to plugin defaults; stage Reset All behind confirmation. Reset actions update the unsaved draft, and only Save persists them.
- Store both approved MeliPayamak credential profiles in the non-autoloaded settings option; keep secrets redacted from browser bootstrap and REST responses. See the approved [credential addendum](./provider-credentials-addendum.md).
- Add GitHub Actions for linting, type-checking, building, Jest, PHPCS, and PHPUnit. Do not execute test suites locally for this task.
- Use UI Kit colors, typography, form dimensions, cards, focus treatment, and responsive patterns without importing global kit styles or modifying the kit.

### Explicitly excluded

- OTP generation/verification/delivery; login or registration changes; login-path changes; role assignment; lockout enforcement; WooCommerce checkout behavior; webhook invocation; redirects; and dynamic custom-field rendering. Related settings are stored only.
- MeliPayamak account connection, live metrics, provider API requests, and SMS/voice sending. Credential entry and persistence are included only as defined by the approved addendum; the Test tab's send action remains disabled.
- CI deployment, release, publishing, remote Git operations, or use of production/customer data.
- Public redistribution approval for the existing UI Kit fonts; the existing licensing restriction remains in force.

## 3. User-confirmed decisions

| Topic | Decision |
|---|---|
| Persistence | Save settings in the WordPress database. |
| Defaults | Store defaults in the database on activation if no settings option exists. Preserve user settings on later activations/upgrades. |
| Save location and feedback | One WordPress-primary button below the sidebar tabs. Show **Save settings**, **Saving…**, **Saved**, or an actionable failure state. Disable it when there are no actual unsaved changes and while a save is in flight. |
| Reset | Reset edits the active tab's draft to plugin defaults. Reset All asks for confirmation and stages all defaults. Save is still required to persist either reset. |
| Runtime effects | Settings-only. No authentication, checkout, webhook, redirect, or message behavior is enabled by stored values in this milestone. |
| Provider | Store the two approved MeliPayamak credential profiles only; make no connection or API request. Keep legacy WebService and Console REST/Auth Token credentials distinct as defined in the approved addendum. |
| Test tab | Show a test-message form but do not allow sending or make network/API calls. |
| Defaults | OTP length 6; expiry 300 seconds; resend delay 60 seconds; failed attempts 5; temporary lockout 15 minutes. |
| Authentication templates | Basic, Digikala-inspired, Snapp-inspired, Tapsi-inspired, and Occasion-based (initial Yalda theme); selected in the Styles tab and used as the site-wide frontend template. Basic remains the default. |
| Custom fields | Label, machine key, type (text, email, phone, select, checkbox), required toggle, and option entries for select fields. Stored only. |
| Local tests | Do not run tests locally. CI runs Jest and PHPUnit along with lint, type-check, build, and PHPCS. |

## 4. Settings inventory

Use the task's checklist names as the source for coverage. A blank optional value must be presented as unconfigured, not as a successful provider connection.

| Tab | Controls and behavior in this milestone |
|---|---|
| Dashboard | Non-editable connection state explains that saved credentials remain unverified and integration is inactive. Account lines, SMS counters, and credit/entitlement values show an unavailable/not connected state; no fabricated live metrics. |
| General | Store sender-mode selection, OTP sender line values, and the MeliPayamak credential profiles specified in the approved addendum. Never claim service availability. |
| Login/Register | Authentication behavior, verification method, custom login-path toggle and path field, stored-only fallback toggles for Bale Bot and Voice OTP, post-login destination, and registration custom fields. The site-wide authentication template is configured in Styles. |\n| Security | Default registration role selected from installed non-administrator roles; maximum failed-attempt limit and temporary-lockout duration. |
| OTP Settings | OTP length, expiry seconds, resend-delay seconds, sender mode and conditional sender/line inputs, plus the Visitor delivery channels card as the third and final card. All values are configuration only. |
| Styles | Site-wide authentication template; logo visibility and Media Library attachment; copyright visibility and text; background, text, accent, and border colors; border radius, form width, field spacing, base font size, and alignment. These values are applied by the shared frontend renderer as defaults; explicit block/shortcode values take precedence. |
| WooCommerce Compatibility | Stored toggles for checkout-system change, billing-phone metadata compatibility, and login-before-checkout. No WooCommerce hooks or behavior are activated. |
| Logs | Stored opt-in setting for future error reporting. No new logging, retention, or remote reporting is enabled. |
| Test | Recipient and message inputs with a disabled send control and an explanation that provider credentials/integration and separate live-message approval are required. No API call is made. |
| Advanced | Repeater for the agreed custom-field types; webhook URL and enable toggle; post-login destination selector backed by local WordPress pages. Values are stored only; no field injection, webhook request, or redirect occurs. |

### Initial values

- OTP length: `6`.
- OTP expiry: `300` seconds.
- Resend delay: `60` seconds.
- Maximum failed attempts: `5`.
- Temporary lockout: `15` minutes.
- Validation bounds: OTP length 4–8 digits; expiry 30–3600 seconds; resend delay 1–600 seconds; failed attempts 1–20; lockout 1–1440 minutes.
- Registration role: `subscriber` when available; the administrator role is never offered as an automatic registration role.
- Sender mode: unconfigured; line numbers, URLs, and custom-field list: empty; site-wide authentication template: Basic.
- Runtime-affecting toggles, WooCommerce toggles, fallback methods, webhook, and error reporting: off.
- Logo and provider copyright display preferences: on; site-wide template: Basic; colors: inherit template colors; border radius: `-1` (template default); content width: `0` (template width); spacing: `16` px; font size: `16` px; alignment: center.

### Persisted option shape

The option is versioned and has one owner. Test-tab recipient/message fields are transient browser state and are never saved.

```json
{
  "schema_version": 1,
  "general": {
    "send_voice_logic": false,
    "smart_sms_logic": false
  },
  "credentials": {
    "auth_model": "unconfigured",
    "legacy_webservice": {
      "username": "",
      "password": ""
    },
    "console_rest": {
      "auth_token": ""
    }
  },
  "login_register": {
    "template_id": "",
    "line_number": "",
    "login_path_enabled": false,
    "login_path": "",
    "default_role": "subscriber",
    "max_failed_attempts": 5,
    "lockout_minutes": 15,
    "fallback_bale_enabled": false,
    "fallback_voice_enabled": false
  },
  "otp": {
    "length": 6,
    "expiry_seconds": 300,
    "resend_delay_seconds": 60,
    "sender_mode": "unconfigured",
    "sender_line": "",
    "smart_backup_lines": ["", "", ""]
  },
  "styles": {
    "logo_enabled": true,
    "logo_attachment_id": 0,
    "copyright_enabled": true,
    "copyright_text": "قدرت‌گرفته از ملی پیامک",
    "background_color": "",
    "text_color": "",
    "accent_color": "",
    "border_color": "",
    "border_radius": -1,
    "content_width": 0,
    "spacing": 16,
    "font_size": 16,
    "alignment": "center",
    "variation": "standard"
  },
  "woocommerce": {
    "checkout_enabled": false,
    "billing_phone_compatibility": false,
    "force_login_before_checkout": false
  },
  "logs": {
    "error_reports_enabled": false
  },
  "advanced": {
    "custom_fields": [],
    "webhook_enabled": false,
    "webhook_url": "",
    "redirect_page_id": 0
  }
}
```

This is the internal persisted shape. The localized and REST response DTO exposes configured booleans and server-generated masked display previews; it never returns credential contents. Server-side validation must enforce the contract for every nested group and reject unknown keys. The administrator role is not permitted as the automatic registration role. Line values remain strings to preserve leading zeroes. Bound custom-field collections to 20 entries and select choices to 50 entries; require unique sanitized machine keys and non-empty labels. Numeric values must stay within the user-approved bounds listed above.

## 5. Contracts and quality requirements

### Persistence and REST

- Store settings in one namespaced WordPress option, `melipayamak_otp_settings`, as a versionable associative object.
- Register the option only if absent during plugin activation. Never reset an existing value during activation or upgrade.
- Localize redacted `settings`, `saveUrl`, the WordPress REST `nonce`, the credential transport allowance, and safe role/page options inside a nested `bootstrap` object on `window.melipayamakOtpAdmin`. Nesting preserves JSON booleans through WordPress script localization. The React app uses that initial snapshot and sends the complete normalized settings object plus explicit credential updates as the JSON body to the local authenticated save endpoint. The current UI does not send credential-clear flags; the server retains optional clear-profile handling for compatibility, but no user-facing control exposes it.
- Register `POST /wp-json/melipayamak-otp/v1/settings` with a `permission_callback` that checks `manage_options`; require WordPress cookie authentication and the `X-WP-Nonce` REST nonce header.
- Return the normalized persisted settings object directly on success. Return field-specific REST errors on invalid input; do not partially update the stored option.
- Validate the complete submitted settings object against allowlisted keys, types, enums, ranges, and collection limits before updating the option. Reject invalid input with field-specific errors; do not silently coerce invalid requests into success. Presentation colors accept empty or 3/6-digit hex values; border radius accepts `-1` or 0–40; width accepts `0` or 280–1000; spacing accepts 8–48; font size accepts 12–24; alignment is left/center/right. The legacy `styles.variation` key remains accepted for existing saved settings but is not exposed or used by the frontend.
- Sanitize text and URLs for their intended use. Restrict page destinations to local WordPress pages. Validate custom field keys, reject duplicates/reserved keys, validate select choices, and bound repeatable collections.
- A failed load/save is visible, does not clear dirty edits, and does not display a success-shaped fallback.
- Compare normalized draft and persisted settings so the save button is disabled only when values are genuinely unchanged (or a save is in progress).

### Authorization, privacy, and scope

- Require `manage_options` for the settings screen and every settings read/write operation. A nonce supplements, but never replaces, the capability check.
- Accept only the credential fields in the approved addendum. Never return credential values to the browser, include them in logs/errors, or claim encryption at rest. Enforce the approved HTTPS/local-development transport rule on credential writes.
- Do not perform outbound HTTP, invoke callbacks, send messages, change WordPress login, assign roles at runtime, or alter WooCommerce.
- Ensure database defaults and schema changes are additive and preserve existing settings. No uninstall deletion is added.

### UI, accessibility, and localization

- Keep styling under `#otp-plugin-admin-app`; use kit tokens and the nearest supported kit patterns for switches where the kit has no dedicated switch component.
- Use associated labels, descriptions, field-level errors, keyboard-operable controls, visible focus, and polite live status announcements for save states. Honor reduced-motion preferences.
- Keep English source strings and Persian translations; set direction from the current WordPress user locale, preserve RTL behavior, and avoid global page direction/style changes.
- Keep the Save button visible at the bottom of the navigation rail at desktop and mobile layouts.
- Never show a saved indicator before the server confirms the save. After editing a saved draft, return to the enabled Save state.

## 6. Architecture and implementation plan

- WordPress owns persistence and validation. React owns the edit draft, normalized dirty state, reset staging, and request lifecycle. The REST boundary is the only settings write path.
- Keep the established `otp-plugin.php` composition root and focused PSR-4 PHP classes under `includes/`. Add only the settings/repository/REST responsibilities needed for this contract; do not introduce a broader application framework.
- Keep React/TypeScript source under `src/`, separate settings definitions/state from panel rendering, and preserve the existing tab navigation.
- The single option is the authoritative persisted state. React drafts are temporary and become persisted only on successful Save.
- GitHub Actions triggers on pushes and pull requests to `main`, uses read-only repository permissions, installs locked dependencies, and runs existing package/composer quality commands. It does not need WordPress credentials or run the local authenticated Playwright suite.
- CI matrix baseline: Node.js 22 and PHP 8.0, matching repository declarations. No deployment job or write token.

### Selected engineering profiles and evidence

| Profile | Evidence | Application |
|---|---|---|
| PHP | `composer.json` platform PHP 8.0.30; existing PSR-4 classes under `includes/` | Typed cohesive settings boundary, strict validation, safe option updates, project PHPCS rules. |
| WordPress | Local admin reports WordPress 7.1.5; capability-guarded admin page and core REST APIs | `manage_options` authorization, nonce-aware cookie-authenticated REST, option lifecycle preservation, i18n and safe page/role lookup. |
| TypeScript | `package.json` pins TypeScript `~5.3.3`; strict `tsconfig.json` | Typed settings contract and explicit nullable/error states without unsafe casts. |
| React | `@wordpress/element` and existing React shell | State-derived controls, one draft owner, stable list keys, accessible native interaction. |
| CSS | Existing scoped `assets/css/admin.css`; UI Kit CSS/tokens source | UI Kit tokens, scoped form styles, responsive and RTL-aware layout, focus and reduced-motion states. |
| YAML/GitHub Actions | New `.github/workflows/ci.yml` target | Read-only workflow permissions, no secrets, PR/main-push triggers, deterministic locked dependency installs. |

Use the existing project commands and tests in CI. No dependency or CI action runs have been executed for this feature; no local test suite will be run by the implementer.

### M11 execution graph (plan; implementation is gated on specification and design approval)

| Node | Objective | Depends on | Output / gate |
|---|---|---|---|
| `settings-spec` | Approve exact field, persistence, security, reset, and CI contracts | None | User-approved specification |
| `settings-contract` | Define option schema, defaults, validation, REST contract, and UI data shape | `settings-spec` | Reviewed interface/default contract |
| `settings-backend` | Add activation defaults, capability-checked REST read/write, and server validation | `settings-contract` | PHP settings boundary |
| `settings-frontend` | Build localized controls, tabs, staged resets, dirty tracking, and save lifecycle | `settings-contract` | Responsive, accessible UI |
| `settings-ci` | Add least-privilege GitHub Actions quality workflow | `settings-spec` | Workflow for pull requests and main pushes |
| `settings-integrate-gate` | Integrate, inspect diff, and run only locally authorized non-test checks; use CI for test execution | `settings-backend`, `settings-frontend`, `settings-ci` | Terminal quality gate and evidence |

Only dependency-ready work with disjoint ownership may proceed in parallel. No CI success is claimed before a remote run. Learning is a proposed user-reviewed note, not automatic policy or code mutation.

## 7. Acceptance criteria

| ID | Criterion | Evidence expected |
|---|---|---|
| AC-01 | All nine tabs render controls or truthful status displays for their `task-details.json` checklist entries. | Specification-to-field traceability; CI build |
| AC-02 | Defaults are stored once and existing settings survive activation/upgrade. | Focused PHPUnit coverage in CI |
| AC-03 | Unauthorized users cannot read or save settings; invalid nonce/request or invalid values are rejected. | Permission, nonce, schema, and sanitization tests in CI |
| AC-04 | Valid settings save atomically and reload from the WordPress option. | REST/PHP integration or focused boundary tests in CI |
| AC-05 | Save state is truthful, announces progress/results, preserves edits on failure, and stays disabled for a clean draft. | React tests in CI; static inspection |
| AC-06 | Current-tab Reset and confirmed Reset All stage defaults; neither persists until Save. | React tests in CI |
| AC-07 | Credential profiles may be stored securely as specified, but test sending, provider API calls, login/OTP behavior, WooCommerce, hooks, and redirects remain inactive. | Diff/security review; no live calls |
| AC-08 | Controls are keyboard/accessibility/localization/RTL-compatible and use UI Kit patterns within the plugin root. | Review and CI build; runtime manual checks remain separately documented |
| AC-09 | GitHub Actions runs lint, type-check, build, Jest, PHPCS, and PHPUnit with least privilege and no secrets. | Workflow review; later GitHub Actions run |

## 8. Risks and open verification limits

- The current environment reports WordPress 7.1.5 and PHP 8.0.30; no other WordPress/PHP matrix is confirmed.
- The independent security design review found no specification/bootstrap blockers. It occurred before the new settings endpoint existed; endpoint implementation and runtime controls still require review.
- The local authenticated Playwright test remains unsuitable for hosted CI because it depends on an explicitly configured local WordPress site/account; it is not run in this milestone's workflow.
- Settings may be mistaken for active product behavior; label the settings-only status clearly until later runtime milestones implement them.
- Provider behavior must be researched from the exact selected official API family in a separate integration task. This milestone stores two distinct credential profiles only; neither provider interface is called.
- IRANSans public redistribution rights remain unconfirmed.

### Official MeliPayamak source evidence (2026-11-28)

- [MeliPayamak API overview](https://www.melipayamak.com/api/) describes a username/password webservice client and separately identifies the newer REST-based console using Auth Token.
- [MeliPayamak REST API documentation](https://docs.melipayamak.com/) documents the REST base `https://rest.payamak-panel.com`, HTTPS POST requests, and username/password fields for its documented methods. It warns that the password is the webservice API key and must not be exposed in source or logs.
- These sources justify the distinct credential profiles only. Exact request behavior, endpoint use, and connection testing remain deferred to a separately approved integration task; do not combine the distinct credential/authentication models.

## 9. Approval gates and traceability

- Discovery and specification approved on 2026-11-28. User approved the implementation plan and the required source/test/CI work; no local test runs, commits, pushes, PRs, external actions, or live messages are authorized.
- Version 1.1 records the user's approved numeric validation bounds and clarifies the localized bootstrap/POST response contract without changing the approved defaults or scope.
- Version 1.2 incorporates the separately approved credential-profile addendum; persistence remains settings-only and all provider requests remain out of scope.
- After specification approval, present the technical plan and obtain approval for source/config writes, dependencies, and any commands. The user has authorized creating local branch `feat/otp-admin-settings` from the updated local `main`; no commit, push, PR, or remote write is authorized.
- User explicitly requested not to run tests locally. The implementation may add focused tests to be run by the approved GitHub Actions workflow; do not execute test commands in the local environment.
- No build, linters, or CI run has yet been performed for this feature.


## Runtime extension: MeliPayamak provider

This document records the original settings-only scope. The later provider integration extends that scope without changing the existing settings persistence or credential-redaction contract. The provider runtime behavior is specified in [MeliPayamak provider runtime](./melipayamak-provider-runtime.md).

- The Test tab now sends a generated verification code only after an administrator enters a recipient and explicitly clicks the send action. The action is capability- and nonce-protected, rate-limited, and may incur provider charges.
- The Test tab does not accept arbitrary message text. Direct OTP uses the provider's fixed message; pattern mode uses the approved pattern body and ordered variables.
- The provider selector offers Direct OTP and Approved pattern. Pattern delivery uses the HTTPS REST `BaseServiceNumber` operation with the single M14 semicolon-delimited ordered `text` serialization contract; the method-variant selector is not exposed. Each ordered pattern row has a variable-type selector for OTP, fixed text, allowlisted WordPress user fields, OTP-Plugin registration custom fields, WooCommerce billing fields, and WordPress site fields. Repeated variable types, including generated OTP, are allowed; at least one generated OTP placeholder is required. Dynamic values are resolved server-side from the verified WordPress user and current site context, never from browser-submitted data.
- When a valid Legacy WebService configuration is saved, the existing authentication service sends login/registration OTP challenges through the configured provider gateway. The authentication service remains the owner of challenge policy and lifecycle.


## M14 pattern argument editor extension

The approved-pattern editor models each provider argument as an ordered group containing one or more parts. Administrators can add, remove, and reorder arguments and their parts independently. Parts within each group are joined with a single space to form one provider argument; the outer argument groups remain the semicolon-delimited values sent to the provider. The editor keeps the OTP type available for every part, and every OTP part receives the same generated challenge code.

The selectable variable types are limited to: `otp`, `text`, `user_login`, `user_display_name`, `user_first_name`, `user_last_name`, `user_nickname`, `user_role`, `user_custom_field`, `user_billing_first_name`, `user_billing_last_name`, `user_billing_company`, `site_name`, and `site_description`. Types outside this list are rejected by the server.

Only fixed-text parts expose the **Treat this text as a relative link** toggle. When enabled, the value must be a root-relative path beginning with one slash; absolute URLs, protocol-relative URLs, hostnames/domain paths, whitespace, control characters, and semicolons are rejected. The restriction does not apply to ordinary text parts. Every completed argument is capped at 100 bytes after concatenation.

Legacy flat `{ type, value }` settings are normalized as one-part arguments when loaded, preserving existing saved configurations without introducing a database table or schema-version migration.


## M15.2 — Shared toggle interaction addendum (2026-12-06)

The shared `ToggleControl` must use its native checkbox as the single source of truth for pointer, label, and keyboard interaction.

- The visible text label is the checkbox's only associated label and accessible name. Do not add a second hidden label that duplicates or changes that name.
- The complete visible switch surface (track and thumb) must be a pointer hit target for the native checkbox. The decorative track must not intercept pointer events.
- The native checkbox remains focusable and keyboard-operable. Its checked state is exposed through native checkbox semantics, and the adjacent track displays a visible focus indicator for keyboard focus.
- When a description is provided, connect it to the checkbox with `aria-describedby`.
- Support a native disabled state; disabled controls must not change through pointer, label, or keyboard activation and must have a non-interactive cursor affordance.
- Preserve the existing logical-direction CSS so the switch remains correctly positioned in both LTR and RTL layouts. Do not introduce a second state owner or a separate click handler on the decorative track.

Regression coverage must verify label activation and switch-surface activation independently, assert exactly one state-change callback per activation, cover disabled behavior and accessible name/description, and exercise keyboard plus RTL/LTR browser interactions. Unit tests cover component semantics and callback behavior; WordPress admin Playwright coverage verifies real pointer hit targets and browser keyboard/direction behavior.


## M15.3 — Admin settings presentation and visible ownership

The M15.3 presentation layer keeps the existing nine-tab navigation and the same persisted settings schema. Fields may be presented under a more useful tab, but their existing option keys, defaults, validation, and server-side behavior remain unchanged.

| Visible panel | Settings ownership |
|---|---|
| General | Authentication profiles and credential entry, SMS sender transport mode, approved pattern body and variables |
| Login/Register | Verification and registration behavior, login path, registration custom fields, post-login destination |\n| Security | Safe registration role and login-attempt/temporary-lockout protection settings |
| OTP Settings | OTP timing and sender controls, visitor delivery channels (third/final card), SendVoiceLogic/SmartSMSLogic, legacy sender line, Bale Bot fallback. The legacy Voice OTP fallback option remains in storage/schema for compatibility but is not exposed as a control. |
| Styles | Template selection and all visual customization controls |
| Advanced | Webhook enablement and URL only |
| WooCommerce Compatibility / Logs / Test | Existing behavior and controls remain in their current panels |

Presentation ownership is independent from storage ownership. Existing keys such as general.send_voice_logic, general.smart_sms_logic, login_register.line_number, login_register.fallback_bale_enabled, login_register.fallback_voice_enabled, advanced.custom_fields, advanced.redirect_page_id, and login_register.template_id are not renamed or migrated. In particular, hiding the Voice OTP Fallback control does not remove its option from the PHP/TypeScript schema or runtime. Resetting the visible OTP Settings tab must preserve that hidden option; Reset All may still reset the complete settings object.

Current-panel reset follows visible ownership, not the underlying storage namespace. Reset is staged in the draft and is persisted only after Save. General reset preserves saved credential-configured flags while resetting the active authentication profile and provider configuration. OTP Settings reset also resets visitor delivery channels and their default selection. Advanced reset affects only webhook settings.


## M16.2 — Unified OTP sender settings (schema v2)

The M16.2 addendum supersedes the version 1 sender-selection fields and migration assumptions in this historical settings specification. The only sender strategy selector is now `otp.sender_mode`; the canonical sender line is `otp.sender_line`. The current persisted contract, migration precedence, runtime mapping, and test coverage are documented in [M16.2 unified sender settings](./m16-2-unified-sender-settings.md).

## M15.5 — Authentication branding and terms settings

The Styles panel owns the site-wide defaults for authentication logo alignment, site-name override and position, and the terms-and-conditions destination.

- Logo alignment defaults to center and supports left, center, and right.
- An empty site-name override uses the current WordPress site title. A non-empty value replaces it.
- Site-name position supports before, after, above, and below the logo.
- The terms destination selector uses local WordPress pages. No selection leaves the terms text unlinked.
- Gutenberg block and shortcode instances may override logo alignment, site name, site-name position, and terms page without changing site-wide defaults.
- All new values are persisted under the existing `styles` settings group; no separate settings store or schema migration is introduced.


## M22 — Dashboard connection status

The Dashboard connection card reads the administrator-only account overview endpoint from the localized `accountOverviewUrl` bootstrap value. It sends the WordPress REST nonce and same-origin cookies, validates the normalized response before rendering, and maps only the documented connection states. Saved credential presence in the editable settings draft is not used to infer a connected/disconnected state.

A failed or malformed dashboard request is rendered as a generic load error. The card links to the General tab for credential management and uses accessible live announcements. Provider verification remains unavailable until the provider confirms a safe read-only operation; the card must not send an SMS or voice call to test connectivity. See [M22 dashboard account data](./m22-dashboard-account-data.md).


## M23 — Visitor-facing delivery channel settings (schema v4)

The current OTP Settings tab separates visitor-facing delivery availability from provider transport configuration. The **Visitor delivery channels** section is the third and final card in that tab:

- SMS and voice-call availability are independently controlled under **Visitor delivery channels**.
- The SMS provider transport remains configured separately through `otp.sender_mode` (`default`, `specific`, `service`, or `smart`). The visitor-facing control never exposes these transport operations.
- Voice availability requires the Legacy WebService profile, which owns the existing Voice SOAP integration.
- The default visitor channel must be one of the enabled channels. When the last channel is disabled, the default is cleared.
- The settings schema is version 4. Schema-v3 SMS modes are preserved and migrate to SMS enabled/default; schema-v3 voice mode migrates to voice enabled/default while resetting the SMS transport to unconfigured. Unconfigured legacy modes remain disabled.
- During M23.2, the provider configuration adapter continues to resolve the configured default channel so existing authentication continues to use the same delivery path. M23.3 adds the request-level channel choice and binds the selected channel to each OTP challenge.

The source of truth for the new settings shape, validation and migration behavior is [M23 delivery-channel architecture](./m23-delivery-channel-architecture.md).


M23.2 also requires the Legacy WebService profile and both saved server-side credentials before either visitor channel can be enabled. SMS additionally requires a configured SMS transport mode. Redacted credential-state flags guide the admin UI only; server-side validation checks actual persisted credential values after applying credential updates, so submitted status booleans cannot authorize delivery.


## M27 — Admin settings presentation reconciliation (2026-12-30)

The current admin settings presentation uses a consistent card-and-divider structure without changing the underlying settings schema or save contract:

- Related controls are grouped within their existing `SettingsCard`; the local `otp-divider` wrapper provides a dashed section boundary and a localized label. Use semantic headings/labels and logical CSS properties so the same structure follows RTL and LTR direction.
- The Dashboard retains four independent provider-backed account cards. Their labels and provider data contract are specified in [M22 Dashboard Account Data](./m22-dashboard-account-data.md).
- The current branch renders Legacy WebService credential fields by default; the Config Type selector is temporarily not rendered. Keep credential profiles separate in storage and do not expose credential-clear actions; see [Credential Profiles](./provider-credentials-addendum.md).
- Save and Reset are presented in the active page header beside the tab title. The shared action bar is transparent and unboxed; save feedback sits below its controls. The Reset dropdown contains Reset All and, where applicable, Reset {active tab}; reset actions remain draft-only and do not persist automatically. See [M15.4 Save Interaction](./m15-4-wordpress-native-save-interaction.md) for the full interaction contract.
- Keep provider requests, REST authorization, validation, settings ownership, persistence, and default values independent of these presentation wrappers. A visual regrouping must not silently change a field's settings key, default, conditional behavior, or save lifecycle.


### Saved credential field presentation

The admin bootstrap and REST DTO expose only configured booleans plus a server-generated display preview, never the stored credential. The preview retains at most the first and last two characters and replaces the center with eight asterisks; values of four characters or fewer display eight asterisks. It is not the credential and does not expose its length. Focusing the field clears the preview for replacement entry; if the field is left untouched, the saved value is preserved. Password/API key and Auth Token fields use password input while editing.


### Delivery toggle interaction

The SMS and voice delivery toggles remain editable even when their prerequisites are not yet configured. Their adjacent descriptions explain the missing sender mode, authentication profile, or saved credentials. Do not disable the controls solely because prerequisites are missing; server-side settings validation remains authoritative and rejects enabling an unsupported delivery configuration. This keeps the draft editable without weakening the persistence/runtime checks.


The **Visitor delivery channels** card also contains the sender-mode setup guidance: “Choose a sender mode when you are ready to configure a line. No provider connection is attempted.” Keep this guidance with the visitor delivery card rather than displaying it conditionally in the sender-mode controls in General.


### M27 — Security tab ownership

The **Registration and security** card is presented in the dedicated **Security** tab. It owns the default registration role, maximum failed attempts, and temporary lockout duration. The Login/Register tab retains authentication behavior, login-path, post-login destination, and custom registration-field controls. Reset This Tab follows this visible ownership: resetting Login/Register must preserve the Security values, while resetting Security restores only its three controls. The Security navigation item uses the Tabler `shield-lock` outline icon.
