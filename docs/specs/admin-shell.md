# OTP Plugin Admin Shell — Requirements Specification

## Document control

- Specification ID: `otp-admin-shell`
- Product/project: OTP-Plugin
- Target repository: `C:\wamp64\www\otpplugins.local\wp-content\plugins\OTP-Plugin`
- Status: implementation complete; localized WordPress checks remain unverified
- Version: 1.6
- Owner: Master Orchestrator
- Created: 2026-11-25
- User approval evidence: User confirmed the admin-shell-only scope, confirmed the tab source as the `Basic Checklist` item `6b055dfed1436865758d1ca2`, approved the discovery summary, requested use of the UI kit without modifying it, selected copying styles and fonts into the plugin, approved this specification-file write, requested LTR/RTL plus English-source/Persian-translated text, selected display according to the current WordPress user locale, approved specification version 1.1, and approved the design/source scope, Node LTS/npm dependencies, `.gitignore` update, and local plugin activation for testing on 2026-11-25. On 2026-11-25, the user requested review of the built admin page, correction of CSS/loading issues, and alignment of this specification with the latest `melipayamak-agents` engineering standards. The user selected minimal Composer PSR-4 PHP modules, requested TypeScript for frontend source, specified that PHP sources must not use `src/`, and approved specification version 1.5 plus its TypeScript development dependencies before implementation.

## 1. Problem and desired outcome

At the start of this task, the target plugin repository had no implementation. It now contains a built first-stage WordPress admin interface foundation for future OTP settings. The first deliverable is a navigable admin shell, not working OTP or settings features. A browser review found the shell stylesheet was not enqueued because the PHP bootstrap expected a different CSS filename than the one emitted by `@wordpress/scripts`; the asset path and missing-style handling have been corrected.

The shell should follow the full-screen layout of the local WordPress 7.1.5 Site Editor reference at `C:\Users\melipayamak\Documents\wordpress-7.1.5\wordpress\wp-admin\site-editor.php`, including its native dark toolbar and dark navigation rail, with the Melipayamak UI Kit applied for brand tokens and English LTR/Persian RTL presentation based on the WordPress user locale.

## 2. Goals and non-goals

### Goals

- Add a WordPress admin page that hosts a React-based, full-screen application shell.
- Provide the nine tabs specified by the `Basic Checklist` item in `task-details.json`.
- Render a navigable, accessible placeholder panel for each tab, with headings based on the corresponding checklists in `task-details.json`.
- Use WordPress-compatible React packages and the UI Kit's documented styles/assets without modifying the UI Kit source directory.
- Support English LTR and Persian RTL according to the current WordPress user locale, responsive layouts, keyboard navigation, and visible focus.
- Keep English as the source language for user-visible strings and provide Persian translations through WordPress localization.

### Non-goals

- OTP generation, delivery, verification, login, registration, or recovery flows.
- MeliPayamak API/webservice calls, credential handling, or live messaging.
- Saving, resetting, or persisting plugin settings.
- Functional Dashboard metrics, test-SMS submission, logs, WooCommerce changes, webhooks, or custom fields.
- Front-end shortcodes, blocks, modal login forms, or style variations for the login form.
- Changes to `melipayamak-agents` or `melipayamak-ui-kit`.
- Public release or redistribution of UI Kit font files until their licensing is confirmed.

## 3. User journeys

| Journey ID | Actor | Preconditions | Main flow | Alternative/failure flows | Outcome |
|---|---|---|---|---|---|
| UJ-001 | WordPress administrator | User can access the plugin admin page | Open the page, select any of the nine tabs, and inspect its panel | Unknown tab state falls back to the default tab; keyboard users can reach and activate every tab | The relevant placeholder panel is visible without leaving the admin shell |

## 4. Functional requirements

| ID | Requirement | Priority | Source / interview evidence |
|---|---|---|---|
| FR-001 | Register a plugin admin page and mount the React shell only on that page. Protect the page with an appropriate WordPress capability check. | Must | User request; target is a WordPress plugin |
| FR-002 | Render these tabs in this order: Dashboard, General, Login/Register, OTP Settings, Styles, WooCommerce Compatibility, Logs, Test, Advanced. | Must | `task-details.json`, `Basic Checklist`, item `6b055dfed1436865758d1ca2` |
| FR-003 | Selecting a tab updates the active tab and displays its associated panel without a full-page navigation. | Must | Confirmed discovery |
| FR-004 | Scaffold panels from the related `task-details.json` checklists. Dashboard: connection status, active lines, sent/received counters, credits/entitlements. General: SMS requirements, voice logic, SmartSMS logic. Login/Register: base template/line, login behavior, default role, security, fallback methods. OTP Settings: length, expiration, resend delay, send-from options. Styles: logo, copyright, variations. WooCommerce Compatibility: checkout behavior, billing-phone compatibility, force-login option. Logs: error reporting. Test: delivery test form placeholder. Advanced: custom fields, webhook, redirect. These are informational placeholders only. | Must | `task-details.json` matching checklist names and entries |
| FR-005 | Use semantic tab/panel relationships and support keyboard activation and visible focus. | Must | WordPress admin accessibility expectations; confirmed interactive tabs |
| FR-006 | Write user-visible strings in English as the source language and provide Persian translations using WordPress localization conventions. Render one language according to the current WordPress user locale; do not show both languages together by default. | Must | User clarification |
| FR-007 | The shell must not present placeholder content as saved settings or imply that unavailable operations succeeded. | Must | Confirmed non-functional placeholder scope |
| FR-008 | Set the interface direction to match the current WordPress user locale: LTR for English and RTL for Persian. Use direction-aware layout rules and keep all styles scoped to the plugin root so unrelated admin screens are unaffected. | Must | User clarification; WordPress admin compatibility |

## 5. Business rules and edge cases

| ID | Rule | Expected behavior | Source / decision |
|---|---|---|---|
| BR-001 | This task delivers UI structure only. | Controls that imply persistence, delivery, reset, or external effects are not functional; do not make success-shaped claims. | User-approved scope |
| BR-002 | There are nine tabs, and their order is fixed by the Basic Checklist. | Keep the tab order consistent with `task-details.json`. | Checklist item `6b055dfed1436865758d1ca2` |
| BR-003 | UI Kit font redistribution rights are not documented as confirmed. | Do not publish or otherwise redistribute the font files until the rights are confirmed; record the issue before any public release. | UI Kit `README.md` and `AI-HANDOFF.md` |

## 6. Non-functional requirements

| ID | Concern | Requirement / target | Applicability | Verification |
|---|---|---|---|---|
| NFR-001 | Security | Restrict the admin page to an appropriate capability; enqueue assets only on the plugin page; do not add API credentials or unauthenticated write endpoints. | Admin interface | Static review and WordPress integration check |
| NFR-002 | Performance | Load only the shell's required assets on its admin page. | Admin interface | Inspect enqueues/build output |
| NFR-003 | Reliability | Missing or invalid tab state must not break rendering; default to Dashboard. | React shell | Focused component test |
| NFR-004 | Accessibility / localization | English source strings with Persian translations; render according to the current WordPress user locale with matching LTR/RTL layout; semantic tabs, keyboard operation, visible focus, and responsive layout. | All shell panels | Automated checks plus keyboard/manual viewport review in both locales |
| NFR-005 | Compatibility / operations | Use standard WordPress React packages and the target plugin's actual supported baseline; do not claim WooCommerce compatibility from this shell. | Plugin bootstrap | Build and target WordPress admin smoke test |
| NFR-006 | Maintainability / architecture | Use Composer PSR-4 autoloading for cohesive namespaced PHP modules under `includes/`; keep the WordPress entry point as the composition root. Keep frontend source under `src/` as TypeScript, split the React entry, shell state/navigation, tab definitions, and panel rendering into focused modules, and keep styles outside `src/`. Do not add empty domain/application layers before domain behavior exists. | PHP bootstrap and admin React app | Composer autoload check, TypeScript type-check, focused component tests, build, and WordPress browser smoke test |

## 7. Platform and domain constraints

- Stack and versions (evidence): The target site reports WordPress 7.1.5 in the admin footer; local PHP CLI reports 8.0.30. The plugin uses PHP plus React through `@wordpress/element` and `@wordpress/i18n`, CSS, TypeScript, and `@wordpress/scripts`. The package declares Node.js `>=22`; validation used Node.js 26.13.1 and npm 11.20.0 on Windows. The generated build uses webpack 5.113.0. Composer 2.11.2 is available. TypeScript 7.0.2 and the WordPress Babel TypeScript preset are installed transitively; React type packages are not currently present and must be declared as development dependencies for explicit type-checking. Composer PSR-4 files and generated runtime autoloader are planned in this version.
- WordPress/WooCommerce constraints: WordPress admin page only. No WooCommerce behavior in this task.
- Melipayamak product/API family and official sources: No API behavior is implemented or asserted in this task.
- External services and contracts: None.
- Persian/RTL/Iran-market requirements: UI Kit defines Persian RTL as its default. The plugin must also support English LTR and choose text and direction according to the current WordPress user locale. Use direction-aware styles and scope copied/reset styles to the plugin root; do not alter global WordPress admin direction or styles.
- Data, privacy, and retention: No user data, credentials, or OTPs are collected or stored.
- Design-system source: `C:\wamp64\www\otpplugins.local\wp-content\plugins\melipayamak-ui-kit (2)\melipayamak-ui-kit`. Read-only source; no edits to this directory are authorized. The user selected copying styles and fonts into OTP-Plugin. The kit states that IRANSans redistribution rights must be checked before public use; public font redistribution remains blocked pending confirmation.

### 7.1 Engineering standards and toolchain (Melipayamak Agents M10)

The current engineering baseline is aligned with `melipayamak-agents` commit `9d159b9` (M10: Clean Code and Language-Aware Engineering) and its `governance/quality-standards.md`, `workflows/software-project-delivery.md`, and `knowledge/engineering/language-profiles.yaml`. For this plugin change, the selected profile IDs are:

| Profile | Repository evidence | Application |
|---|---|---|
| `php` | `otp-plugin.php`, `includes/` | Preserve capability checks, page-scoped enqueues, context-escaped output, and explicit missing-build/autoloader behavior. |
| `typescript` | `package.json`, `src/admin/*.ts`, `src/admin/*.tsx` | Use precise types for tab definitions, props, keyboard events, refs, and DOM mount inputs; validate with the configured compiler. |
| `css` | `assets/css/admin.css` | Keep selectors scoped, responsive, direction-aware, and consistent with existing tokens and visual references. |
| `wordpress` | WordPress plugin hooks, capability APIs, translations, and admin screen | Follow WordPress supported-version, authorization, enqueueing, i18n, accessibility, and RTL conventions. |
| `react` | React UI mounted with `@wordpress/element` | Keep state-driven rendering, stable list keys, and semantic keyboard-accessible native controls. |

Use the repository's existing checks (`npm run typecheck`, `npm test`, `npm run build`, PHP syntax checks, `php tests/php-bootstrap-smoke.php`, and browser verification tied to the acceptance criteria). TypeScript and React declaration packages are development-only tools; no runtime package dependencies are added. The Composer autoloader is generated for development and shipped for site runtime. Clean Code Engineering is applied proportionately: keep responsibilities cohesive, make WordPress wiring explicit, avoid speculative layers, and test the resulting boundaries. Architecture Quality is applied to the user's selected PHP/React module boundaries; the design deliberately excludes empty OTP domain/application layers until actual OTP behavior is approved.

### 7.2 Execution and quality gates (Melipayamak Agents M11)

The local Melipayamak Agents checkout includes commit `17049f3` (M11: Graph-Based Execution Architecture). Its contract is used proportionately: keep work bounded, state dependencies and ownership, integrate before verification, and pass a quality gate before delivery. This task's implementation and tooling work is complete on the dedicated `chore/local-testing-tooling` branch; the authenticated Playwright run remains a documented limitation rather than a passed gate. M11 does not authorize automatic learning, Git operations, or future OTP behavior.

## 8. Architecture decisions

| ID | Decision | Options | Rationale | Status / approver |
|---|---|---|---|---|
| DEC-001 | Use a plugin-owned React app hosted by a WordPress admin page, not the Site Editor runtime itself. Preserve the native dark admin toolbar; use a 300px dark sidebar below it, a neutral canvas, and an inset white rounded panel. | Reuse Site Editor internals; build a plugin-owned shell | The live 7.1.5 reference confirms the frame, dark navigation treatment, and geometry; the plugin must not depend on private Site Editor internals. | Approved by user on 2026-11-25 |
| DEC-002 | Use the UI Kit's tokens/components styles and selected assets without changing the source kit. Scope/adapt plugin-owned copies for LTR/RTL and WordPress admin isolation; do not show a fake “Saved” state. | External runtime reference; vendor selected assets; recreate tokens | Vendoring is needed for portability; the source kit has global direction/body rules that must not leak into unrelated admin pages; font rights must be confirmed before public redistribution. | Approved by user on 2026-11-25 |
| DEC-003 | Use `@wordpress/element`, `@wordpress/i18n`, and `@wordpress/scripts` with Node LTS for a plugin-scoped build. | WordPress packages/build tooling; independent React runtime | This uses the WordPress React runtime and standard WordPress npm tooling requested by the user. | Approved by user on 2026-11-25 |
| DEC-004 | Keep `otp-plugin.php` as the WordPress composition root and load namespaced PHP classes using Composer PSR-4 (`Melipayamak\Otp\` mapped to `includes/`). Use `Plugin` to register focused `AdminPage` and `Assets` collaborators. Generate and ship the Composer autoloader so site administrators do not need Composer at runtime. | Keep procedural callbacks; use a minimal PSR-4 structure under `includes/`; introduce full Domain/Application/Infrastructure/Presentation layers | User explicitly selected minimal PSR-4 and clarified that `src/` is reserved for TypeScript, not PHP. This establishes testable PHP responsibilities without creating empty OTP layers or adding runtime packages. | Approved by user on 2026-11-25 |
| DEC-005 | Convert frontend source to TypeScript. Keep `src/admin/index.tsx` as the mount entry; let `AdminShell` own selection/hash/mobile state, a navigation component own tab semantics and keyboard behavior, and a panel component render checklist content. Keep typed tab definitions in `tabs.ts`; move CSS to `assets/css/`. | Keep untyped JavaScript; convert to typed modules by responsibility; introduce a generalized component framework | User explicitly requested TypeScript in `src/` and separation from PHP sources. This yields typed interfaces and focused tests while preserving the existing UI and WordPress React runtime. | Approved by user on 2026-11-25 |

## 9. Scope

### Included

- Plugin admin-page bootstrap and scoped asset enqueue.
- Composer PSR-4 autoload configuration mapping `Melipayamak\Otp\` to `includes/`, with generated `vendor/autoload.php`; no additional runtime libraries.
- Focused PHP registration/asset classes under `includes/`.
- TypeScript React entry, shell, navigation, panel, and tab-definition modules under `src/`; CSS source under `assets/css/`.
- Full-screen Site Editor-inspired shell with the native WordPress toolbar, dark navigation rail, and content/panel region.
- Nine tabs and their static checklist-based panels.
- UI Kit brand tokens/styles, English LTR and Persian RTL presentation based on current user locale, responsive behavior, and accessible interactions.
- Focused test/build setup as approved in the implementation plan.

### Excluded

- Functional settings, save/reset operations, data persistence, API calls, authentication flows, WooCommerce integration, and front-end form rendering.
- Editing or generating files in `melipayamak-agents` or `melipayamak-ui-kit`.
- Dependency installation, public distribution, Git writes, deployment, or live messaging without separate approval.

## 10. Dependencies, assumptions, and open questions

- Dependencies: WordPress admin and React-compatible WordPress packages; selected UI Kit tokens and font assets copied into the plugin. Node.js `>=22` and npm are required for the lockfile-based dependency setup, TypeScript type-check, and build. Composer 2.x is a development-time autoloader generator; the generated `vendor/autoload.php` is included so production WordPress does not need Composer installed. TypeScript, `@types/react`, and `@types/react-dom` are development dependencies only.
- Assumptions: The Site Editor is a visual/layout reference only; the plugin must own its interface and not modify the WordPress editor.
- Open questions:
  - Select and document the minimum supported WordPress version; the local target currently reports WordPress 7.1.5.
  - Confirm the font redistribution license before any public release containing UI Kit fonts. User-facing text direction and locale behavior are confirmed.

## 11. Risks

| Risk ID | Risk | Likelihood / impact | Mitigation | Owner |
|---|---|---|---|---|
| R-001 | UI Kit fonts may not be licensed for redistribution. | Medium / High | Keep distribution blocked until license is confirmed; do not claim public-release readiness. | Product owner |
| R-002 | Site Editor layout changes between WordPress versions. | Medium / Medium | Implement a plugin-owned shell and compare it against the named 7.1.5 reference. | WordPress Engineer |
| R-003 | The focused suite does not yet include WordPress integration tests for capability denial, unrelated-screen enqueue behavior, or Persian-locale RTL/font selection. | Medium / Medium | Keep the current static guards and browser evidence; add integration coverage when a WordPress test harness is approved and available. | WordPress Engineer |

## 12. Acceptance criteria

| ID | Criterion | Requirement IDs | Test / verification | Status | Evidence |
|---|---|---|---|---|---|
| AC-001 | The plugin admin page preserves the live Site Editor frame: native WordPress admin toolbar; 300px dark left navigation/sidebar below it; neutral canvas and inset white rounded content panel; no duplicate app toolbar or fake saved indicator. | FR-001 | Manual comparison at desktop viewport; inspect page-specific asset loading | passed | Browser review confirmed the native toolbar, dark 300px sidebar, neutral canvas, inset rounded white panel, and plugin stylesheet loaded from `build/index.css`; the refactored page still reports nine tabs and the expected fixed root/sidebar styles. Earlier geometry checks covered 1055, 1280, and 1440px widths. |
| AC-002 | All nine tabs appear in the specified order; pointer and keyboard activation display the matching panel. | FR-002, FR-003, FR-005 | Focused React/UI test and keyboard smoke test | passed | Browser showed nine tabs. Pointer selection opened the OTP Settings panel; ArrowDown selected Styles. Mobile Back-to-sections restored focus to the selected tab, and selecting General opened the matching panel. `npm test` passed all six tab-state/navigation/localization tests. |
| AC-003 | Each tab panel displays the headings/placeholders associated with its corresponding checklist, without implying functionality. | FR-004, FR-007, BR-001 | Content assertions and manual review | passed | Browser pointer checks visited all nine panels; each showed its matching heading, checklist entries, and preview-only notice. |
| AC-004 | The interface provides English source strings and Persian translations, renders one language according to the current WordPress user locale, uses matching LTR/RTL direction, is responsive, and uses the UI Kit tokens/styles without editing the source kit or leaking styles to unrelated admin pages. | FR-006, FR-008, NFR-004 | Review both locales/directions at 1280, 1440, 768, 390, and 360 px; inspect scoped asset/style behavior | partial | English/LTR was browser-checked. Tab labels, descriptions, checklist headings, and entries now pass literal source strings and the literal `melipayamak-otp` domain to `__()`; a Jest regression test verifies the text domain, and a catalog check found all 55 source strings in the Persian JSON. The script translation filename hash matches WordPress's expected hash for `build/index.js`. Persian runtime/font loading was not exercised because the WordPress user locale was not changed. Font redistribution rights remain unconfirmed for public release. |
| AC-005 | Unauthorized users cannot access the admin page, and plugin assets are not enqueued on unrelated admin screens. | FR-001, NFR-001, NFR-002 | WordPress capability smoke test and enqueue inspection | partial | Static review confirms `manage_options` checks and the plugin-page hook guard. The plugin stylesheet was observed on its page; unauthorized-user and unrelated-screen enqueue behavior were not runtime-tested. |
| AC-006 | PHP behavior is registered through Composer-autoloaded PSR-4 classes under `includes/` with explicit responsibilities; the plugin entry file remains a small WordPress composition root. The generated plugin works without Composer installed on the site. | FR-001, NFR-006 | `composer dump-autoload --optimize --no-interaction`, PHP lint, autoload/hook tests, and WordPress admin smoke test | passed | Composer generated the optimized autoloader for four classes. PHP lint passed for the entry point, all three classes, and the smoke test; `php tests/php-bootstrap-smoke.php` verified PSR-4 class loading and registration of `plugins_loaded`, `admin_menu`, and `admin_enqueue_scripts`. The local WordPress admin page rendered with the generated build. |
| AC-007 | Frontend source under `src/` is TypeScript (`.ts`/`.tsx`/`.d.ts`), not JavaScript; CSS is outside `src/`. The React entry only mounts the app; `AdminShell` owns shell state, navigation owns tab and keyboard semantics, panel rendering owns checklist display, and `tabs.ts` remains the typed data source. Existing user-visible behavior is preserved. | FR-002–FR-008, NFR-006 | `npm run typecheck`, `npm test`, `npm run build`, component interaction/accessibility tests, and browser regression checks | passed | `npm run typecheck` passed; `npm test` passed one suite/six tests, including literal text-domain coverage; `npm run build` passed and emitted `index.js`, `index.asset.php`, `index.css`, and `index-rtl.css`. The browser confirmed the enqueued CSS, tab selection, keyboard navigation, mobile panel/back navigation, and no document-width overflow at 390px. `src/` contains only TypeScript source/declarations. |

## 13. Delivery traceability

| Requirement / AC | Design / ADR | Implementation owner and paths | Test result | Review disposition | Final status |
|---|---|---|---|---|---|
| FR-001–FR-008, AC-001–AC-007 | DEC-001–DEC-005; Melipayamak Agents M10 quality profiles | `composer.json`, generated `vendor/`, `includes/Plugin.php`, `includes/Admin/*`, `src/admin/*.ts(x)`, `assets/css/admin.css`, `tsconfig.json`, and focused tests | Typecheck, six focused tests, PHP lint/autoload/hook smoke tests, production build, and local WordPress browser checks passed. | User selected minimal PSR-4 PHP structure under `includes/`, TypeScript frontend source under `src/`, and focused React modules. | AC-001–AC-003, AC-006, and AC-007 passed; AC-004 and AC-005 remain partial as previously recorded. |

## 14. Permissions and approvals

| Action | Exact target / scope | Approval state | Evidence |
|---|---|---|---|
| Specification write | `OTP-Plugin\docs\specs\admin-shell.md` only | Approved | User approved this specification-file write |
| Specification approval | Version 1.1 of `OTP-Plugin\docs\specs\admin-shell.md` | Approved | User approved the revised specification on 2026-11-25 |
| Specification approval | Version 1.5 of `OTP-Plugin\docs\specs\admin-shell.md` | Approved | User approved the minimal PSR-4 `includes/` mapping, TypeScript-only `src/`, external CSS location, and architecture acceptance criteria on 2026-11-25 |
| Design/plan approval | Approved Site Editor-inspired shell and implementation plan for OTP-Plugin | Approved | User approved updated plan on 2026-11-25 |
| Source workspace writes | `otp-plugin.php`, `package.json`, `package-lock.json`, `src\admin\*`, `build\*`, `languages\*`, `assets\fonts\*`, focused tests, `README.md`, and specification traceability in OTP-Plugin only | Approved | User approved updated plan and scoped OTP-Plugin source edits |
| Dependency installation / mutating commands | Install Node LTS via `winget`; install project npm dependencies; run the approved build/tests | Approved; dependencies installed by user, build/tests verified | User selected “Authorize Node LTS and npm dependencies”. User later ran `npm i` and `npm run build`; the current task reran `npm run build` and `npm test` successfully using Node.js 26.13.1/npm 11.20.0. |
| TypeScript development dependencies | Add `typescript@^7.0.2`, `@types/react@^19`, and `@types/react-dom@^19` to `devDependencies` and update `package-lock.json` | Approved | User approved specification v1.5 and its TypeScript development dependencies on 2026-11-25. |
| `.gitignore` update | Append only `node_modules/` while preserving existing content | Approved | User set `gitignore_update=true` |
| Local site activation | Activate only OTP-Plugin on `http://otpplugins.local` for admin/browser smoke testing | Approved; active page reviewed | User set `local_site_activation=true`; the live admin page was available for inspection after the user installed dependencies and built assets. No activation/deactivation change was made during this task. |
| Current defect remediation and specification reconciliation | `OTP-Plugin\otp-plugin.php`, `OTP-Plugin\src\admin\style.css`, `OTP-Plugin\build\*`, `OTP-Plugin\docs\specs\admin-shell.md`; local admin browser review | Approved | User requested review against the spec, fixes for the CSS loading issue and other discovered defects, and alignment with the latest `melipayamak-agents` update. |
| Minimal PHP/TypeScript architecture refactor | `OTP-Plugin\composer.json`, generated `OTP-Plugin\vendor\*`, `OTP-Plugin\includes\*`, `OTP-Plugin\otp-plugin.php`, `OTP-Plugin\src\*.ts(x)`, `OTP-Plugin\assets\css\*`, `OTP-Plugin\tsconfig.json`, `OTP-Plugin\tests\*`, and specification | Approved | User approved specification v1.5, Composer autoloader generation, and the TypeScript development dependencies. |
| Local Git operations | `chore/local-testing-tooling` in OTP-Plugin; commits limited to the approved admin-shell and local-testing specifications | Approved | User explicitly requested small, conventional commits based on the specifications on 2026-11-25 |
| Remote GitHub operations | None | Not approved | No remote action requested |
| External / paid / production operations | None | Not approved | No external action requested |

## 15. Change log

| Version | Date | Change | Reason / source | Impact | User approval |
|---|---|---|---|---|---|
| 1.0 | 2026-11-25 | Drafted first-stage admin-shell requirements | User-confirmed discovery; `task-details.json`; local WordPress 7.1.5 Site Editor; UI Kit docs | Establishes nine-tab, placeholder-only shell scope | Awaiting specification approval |
| 1.1 | 2026-11-25 | Added English/Persian localization and locale-aware LTR/RTL behavior | User-requested specification changes | Adds bilingual localization and direction requirements | Approved by user on 2026-11-25 |
| 1.2 | 2026-11-25 | Recorded live Site Editor geometry and approved implementation/build permissions | Browser inspection of WordPress 7.1.5; user-approved updated plan | Clarifies toolbar/sidebar/canvas structure and source/build/local-test scope | Approved by user on 2026-11-25 |
| 1.3 | 2026-11-25 | Reconciled the built runtime, corrected the CSS asset contract, aligned the sidebar to the live Site Editor, and recorded M10 engineering standards and validation evidence | User request; `melipayamak-agents` commit `9d159b9`; browser inspection; npm build/test results | Documents selected PHP/JavaScript/CSS/WordPress/React profiles, fixes loading of `style-index.css`, and replaces stale pre-build acceptance statuses with observed evidence | Approved task-scoped change requested by user |
| 1.4 | 2026-11-25 | Added the user-selected minimal Composer PSR-4 PHP architecture and focused React module boundaries | User feedback that the current PHP/React modules did not meet the requested maintainability standard; selected implementation plan | Defines the composition root, PHP collaborators, React module responsibilities, Composer runtime-autoload packaging, and architecture-specific acceptance criteria | Superseded before approval by version 1.5 |
| 1.5 | 2026-11-25 | Reserved `src/` for TypeScript frontend code and moved PHP PSR-4 mapping to `includes/` | User clarified TypeScript conversion and PHP source separation | Adds TypeScript/type-check acceptance, development type dependencies, and CSS location outside `src/` | Approved by user on 2026-11-25 |
| 1.6 | 2026-11-25 | Reconciled implementation status and recorded M11 execution/quality-gate alignment and local commit approval | User requested commits organized by approved specifications and adoption of the latest local Melipayamak Agents update | Makes current status, M11 evidence, remaining browser limitation, and task-scoped commit permission explicit | Approved task-scoped update requested by user |

## 16. Final reconciliation

- Delivered: PHP admin-page bootstrap, Composer PSR-4 classes/autoloader, typed React shell modules, nine static panels, locale-aware text/direction, scoped Persian font loading, focused tab/localization and PHP bootstrap smoke tests, setup documentation, and built assets. Tab copy passes literal strings and the literal `melipayamak-otp` domain to `__()` in `tabs.ts`, while navigation and panels render the resulting values without passing dynamic properties to `__()`. The Persian catalog contains all 55 tab strings. The TypeScript entry imports `assets/css/admin.css`; `@wordpress/scripts` emits `index.css`/`index-rtl.css`, and the PHP asset class enqueues the matching CSS and RTL replacement.
- Partially verified: Persian locale/font behavior and capability denial/page-only enqueues have not been runtime-tested. The admin-shell suite covers tab state/order; the local-tooling suite separately verifies static PHP behavior. Broader locale and WordPress integration tests remain a future improvement. No changes were made to the Melipayamak Agents repository.
- Deferred / rejected / blocked: OTP, SMS/API, login, persistence, and WooCommerce behavior are deferred; public redistribution of font files is blocked pending license confirmation.
- Tests and evidence: `npm run typecheck` passed; the admin-shell Jest coverage passed 1 suite / 6 tests during the shell implementation, and `npm run build` passed with webpack 5.113.0 and emitted `index.js`, `index.asset.php`, `index.css`, and `index-rtl.css`. A source-AST check found 64 translation calls with literal message IDs and literal `melipayamak-otp` domains, all corresponding catalog keys were present, and the filename hash matched WordPress's `build/index.js` path. Composer autoloader generation and `php tests/php-bootstrap-smoke.php` passed; PHP lint passed for the plugin entry, all classes, and the smoke test. The local WordPress 7.1.5 browser confirmed `build/index.css` loading, dark sidebar styling, nine tabs, pointer/keyboard navigation, mobile focus restoration/back navigation, and no overflow at 390px. Earlier browser checks covered 1280, 1440, 768, 390, and 360px; Persian runtime was not tested. Subsequent local-tooling verification passed 2 Jest suites / 20 tests, PHPCS on 4 production files, and PHPUnit with 7 tests / 21 assertions.
- Dependency notices: `npm install` reported 48 dependency audit advisories (1 low, 23 moderate, 24 high). They were not individually audited or fixed; no `npm audit fix` was run.
- Independent review: The admin-shell code received prior independent review; later tooling review identified local-target validation, trace-retention, locale-selector, and Composer autoloader issues, which were corrected and covered by focused checks. No independent review of the final small corrections was requested after resolution. The previous review's RTL back-arrow observation was corrected. The emitted CSS filename changed to `index.css`/`index-rtl.css` for the TypeScript entry, and the PHP enqueue now matches those generated files.
- Residual risks: Persian locale/font behavior and user-capability denial are not browser-tested; IRANSans redistribution rights remain unconfirmed for public release. The target WordPress runtime observed is 7.1.5; no broader version matrix was tested.
- Next stage: OTP authentication behavior is not started and requires its own approved specification and design.
- Final user direction: User authorized local conventional commits and requested use of M11 plus the applicable engineering standards in subsequent tasks (2026-11-25).
