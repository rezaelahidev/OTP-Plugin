# Graph Report - OTP-Plugin  (2026-12-16)

## Corpus Check
- 104 files · ~149,201 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 14 file(s) not represented in the graph (top: (none) 6, .woff2 4, .xml 3)

## Summary
- 1132 nodes · 2705 edges · 54 communities (29 shown, 25 thin omitted)
- Extraction: 85% EXTRACTED · 15% INFERRED · 0% AMBIGUOUS · INFERRED: 415 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `326cdbad`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- MeliPayamakProviderConfiguration
- .defaults
- LoggingRepository
- .__construct
- LogsPanel.tsx
- with
- WordPressTestDoubles.php
- .bind
- SettingsControls.tsx
- settings.ts
- composer.json
- AuthenticationFormRenderer
- .render
- WP_Error
- scripts
- package.json
- AuthenticationService
- check-localization-assets.mjs
- AdminShell
- SectionPanels
- AuthenticationEmbedController
- SectionNavigation.tsx
- AdminPage
- PhoneNumberNormalizer
- local-target.ts
- AdminShell.tsx
- OtpDeliveryResult
- MediaPickerControl.tsx
- AuthenticationServiceTest
- compilerOptions
- @playwright/test
- FakeLegacyMigrationDatabase
- OtpChallengeRepository
- SectionPanels.tsx
- AuthenticationServiceTest.php
- Plugin
- Assets
- .test_public_routes_are_registered_and_share_the_service_boundary
- PhoneIdentityService
- melipayamak_otp_test_reset_state
- PHPUnit\Framework\TestCase
- SectionPanelsProps
- admin-tabs.spec.ts
- run-wp-env-tests.mjs
- .validate_registration_fields
- sanitize_text_field
- assets.d.ts

## God Nodes (most connected - your core abstractions)
1. `Settings` - 73 edges
2. `WP_Error` - 65 edges
3. `WP_REST_Request` - 48 edges
4. `MeliPayamakProviderConfiguration` - 44 edges
5. `AuthenticationFormRenderer` - 38 edges
6. `SettingsTest` - 36 edges
7. `SectionPanels()` - 36 edges
8. `AdminShell()` - 30 edges
9. `MeliPayamakRestOtpTransport` - 29 edges
10. `is_wp_error()` - 27 edges

## Surprising Connections (you probably didn't know these)
- `{closure#1}()` --calls--> `current_user_can()`  [INFERRED]
  otp-plugin.php → tests/unit/WordPressTestDoubles.php
- `{closure#1}()` --calls--> `esc_html_e()`  [INFERRED]
  otp-plugin.php → tests/unit/WordPressTestDoubles.php
- `FakeOtpAuthenticationDelivery` --implements--> `OtpDeliveryGateway`  [EXTRACTED]
  tests/phpunit/AuthenticationServiceTest.php → includes/Authentication/OtpDeliveryGateway.php
- `AuthenticationBlockEdit()` --indirect_call--> `SelectControl()`  [INFERRED]
  blocks/authentication/index.js → src/admin/components/SettingsControls.tsx
- `AuthenticationBlockEdit()` --indirect_call--> `TextControl()`  [INFERRED]
  blocks/authentication/index.js → src/admin/components/SettingsControls.tsx

## Import Cycles
- None detected.

## Communities (54 total, 25 thin omitted)

### Community 0 - "MeliPayamakProviderConfiguration"
Cohesion: 0.06
Nodes (16): MeliPayamakOtpDeliveryGateway, MeliPayamakOtpTransport, MeliPayamakPatternVariableResolver, MeliPayamakProviderConfiguration, MeliPayamakRecipientFormatter, MeliPayamakRestOtpTransport, MeliPayamakTransportResult, MeliPayamakIndeterminateTransportFixture (+8 more)

### Community 1 - ".defaults"
Cohesion: 0.08
Nodes (10): Settings, AuthenticationController, SettingsTest, current_user_can(), is_wp_error(), translate_user_role(), wp_create_nonce(), WP_REST_Request (+2 more)

### Community 2 - "LoggingRepository"
Cohesion: 0.05
Nodes (13): LoggingRepository, LoggingSchema, LogsController, PrivacySafeLogger, LoggingBackendTest, {closure#3}(), get_results(), get_var() (+5 more)

### Community 3 - ".__construct"
Cohesion: 0.06
Nodes (9): AuthenticationSchema, LegacyPhoneMetadataMigrator, PhoneIdentityRepository, PhoneIdentitySchema, PluginBootstrapTest, FakePhoneIdentityDatabase, PhoneIdentityRepositoryTest, get_option() (+1 more)

### Community 4 - "LogsPanel.tsx"
Cohesion: 0.10
Nodes (45): formatJalaliDate(), formatJalaliDay(), getCurrentJalaliYear(), getJalaliCalendarMonth(), getJalaliCalendarMonthStart(), getJalaliCalendarNavigation(), getJalaliWeekdayLabels(), getLocalTodayIso() (+37 more)

### Community 5 - "with"
Cohesion: 0.06
Nodes (39): concurrency, cancel-in-progress, group, WP_ENV_PHP_VERSION, name, runs-on, steps, jobs (+31 more)

### Community 6 - "WordPressTestDoubles.php"
Cohesion: 0.08
Nodes (24): delete_transient(), do_action(), esc_url_raw(), get_pages(), get_permalink(), get_the_title(), is_ssl(), register_activation_hook() (+16 more)

### Community 7 - ".bind"
Cohesion: 0.13
Nodes (3): AuthenticationFormController, AuthenticationFormModel, AuthenticationFormView

### Community 8 - "SettingsControls.tsx"
Cohesion: 0.10
Nodes (20): AuthenticationBlockEdit(), colorControl(), panelIcon(), panelTitle(), SenderControls(), descriptionId(), FieldProps, NumberControl() (+12 more)

### Community 9 - "settings.ts"
Cohesion: 0.12
Nodes (26): AdminBootstrap, AdminOption, AuthModel, cloneSettings(), CustomFieldSetting, CustomFieldType, DEFAULT_SETTINGS, isValidPatternText() (+18 more)

### Community 10 - "composer.json"
Cohesion: 0.07
Nodes (27): dealerdirect/phpcodesniffer-composer-installer, autoload, psr-4, config, allow-plugins, platform, sort-packages, description (+19 more)

### Community 11 - "AuthenticationFormRenderer"
Cohesion: 0.12
Nodes (3): AuthenticationFormRenderer, AuthenticationFormRendererTest, trailingslashit()

### Community 12 - ".render"
Cohesion: 0.13
Nodes (13): AuthenticationFormModel, esc_attr(), esc_attr_e(), esc_html__(), esc_html(), esc_html_e(), esc_url(), get_post_status() (+5 more)

### Community 13 - "WP_Error"
Cohesion: 0.10
Nodes (5): OtpDeliveryGateway, MeliPayamakProviderTestController, get_transient(), set_transient(), WP_Error

### Community 14 - "scripts"
Cohesion: 0.08
Nodes (25): scripts, build, check:local, env:reset, env:start, env:stop, i18n:audit, i18n:check (+17 more)

### Community 15 - "package.json"
Cohesion: 0.11
Nodes (20): dependencies, @wordpress/components@^45.0.0, description, devDependencies, @playwright/test@^1.65.1, @types/react@^19.0.0, @types/react-dom@^19.0.0, typescript@~5.3.3 (+12 more)

### Community 16 - "AuthenticationService"
Cohesion: 0.26
Nodes (5): AuthenticationService, get_user_by(), wp_check_password(), wp_salt(), wp_set_current_user()

### Community 17 - "check-localization-assets.mjs"
Cohesion: 0.11
Nodes (16): decodePoString(), fail(), frontendScript, localizedEntries, localizedKeys, localizedMap, parsePo(), po (+8 more)

### Community 18 - "AdminShell"
Cohesion: 0.17
Nodes (15): AdminShell(), cancelClearProfile(), clearProfile(), confirmReset(), markDraftEdited(), openResetActiveTab(), resetActiveTab(), resetAll() (+7 more)

### Community 19 - "SectionPanels"
Cohesion: 0.15
Nodes (14): SectionPanels(), addPatternPart(), addPatternVariable(), movePatternPart(), movePatternVariable(), removePatternPart(), removePatternVariable(), setSenderMode() (+6 more)

### Community 20 - "AuthenticationEmbedController"
Cohesion: 0.22
Nodes (4): AuthenticationEmbedController, AuthenticationEmbedControllerTest, add_shortcode(), register_block_type()

### Community 21 - "SectionNavigation.tsx"
Cohesion: 0.18
Nodes (12): @wordpress/components, activateTab(), SectionNavigation(), handleTabKeyDown(), SectionNavigationProps, SaveLifecycle, ChecklistSection, getNextTabId() (+4 more)

### Community 22 - "AdminPage"
Cohesion: 0.18
Nodes (4): AdminPage, AdminPageTest, get_user_locale(), wp_die()

### Community 24 - "local-target.ts"
Cohesion: 0.19
Nodes (8): baseUrl, missingEnvironment, requiredEnvironment, baseUrl, baseUrl, assertLocalTargetResolvesLocally(), getLocalBaseUrl(), isLocalNetworkAddress()

### Community 25 - "AdminShell.tsx"
Cohesion: 0.19
Nodes (10): AdminShellProps, ResetIntent, SaveNotice, TextDirection, getErrorDetails(), getLocalizedOptions(), getLocalizedPageOptions(), mountNode (+2 more)

### Community 27 - "MediaPickerControl.tsx"
Cohesion: 0.13
Nodes (7): MediaFactory, MediaFrame, MediaPickerControl(), MediaPickerControlProps, MediaSelection, MediaSelectionItem, WordPressMediaWindow

### Community 29 - "compilerOptions"
Cohesion: 0.14
Nodes (13): compilerOptions, forceConsistentCasingInFileNames, jsx, module, moduleResolution, noEmit, noUnusedLocals, noUnusedParameters (+5 more)

### Community 30 - "@playwright/test"
Cohesion: 0.19
Nodes (7): @playwright/test, authenticationStylesheet, authenticationScript, authenticationStyles, createMarkup(), renderForm(), authenticationScript

### Community 33 - "SectionPanels.tsx"
Cohesion: 0.21
Nodes (10): CredentialProfileActions(), CredentialStatusLine(), getFieldError(), backupLineLabels, patternVariableTypeOptions, ProviderDescriptionList(), ProviderDescriptionListProps, senderModeOptions (+2 more)

## Knowledge Gaps
- **25 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `WP_Error` connect `WP_Error` to `MeliPayamakProviderConfiguration`, `.defaults`, `LoggingRepository`, `.__construct`, `AuthenticationServiceTest.php`, `LegacyPhoneMetadataMigratorTest.php`, `.test_public_routes_are_registered_and_share_the_service_boundary`, `PhoneIdentityService`, `WordPressTestDoubles.php`, `.validate_registration_fields`, `AuthenticationService`, `PhoneNumberNormalizer`?**
  _High betweenness centrality (0.064) - this node is a cross-community bridge._
- **Should `MeliPayamakProviderConfiguration` be split into smaller, more focused modules?**
  _Cohesion score 0.06495049504950495 - nodes in this community are weakly interconnected._
- **Why does `Settings` connect `.defaults` to `MeliPayamakProviderConfiguration`, `LoggingRepository`, `.__construct`, `Plugin`, `Assets`, `.test_public_routes_are_registered_and_share_the_service_boundary`, `WordPressTestDoubles.php`, `PhoneIdentityService`, `AuthenticationServiceTest.php`, `LegacyPhoneMetadataMigratorTest.php`, `AuthenticationFormRenderer`, `.render`, `AuthenticationEmbedController`?**
  _High betweenness centrality (0.039) - this node is a cross-community bridge._
- **Should `.defaults` be split into smaller, more focused modules?**
  _Cohesion score 0.07858861267040898 - nodes in this community are weakly interconnected._
- **Why does `AuthenticationFormRenderer` connect `AuthenticationFormRenderer` to `MeliPayamakProviderConfiguration`, `.__construct`, `Plugin`, `WordPressTestDoubles.php`, `.render`, `sanitize_text_field`, `AuthenticationEmbedController`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._
- **Should `LoggingRepository` be split into smaller, more focused modules?**
  _Cohesion score 0.050286058416139714 - nodes in this community are weakly interconnected._
- **Should `.__construct` be split into smaller, more focused modules?**
  _Cohesion score 0.057511737089201875 - nodes in this community are weakly interconnected._