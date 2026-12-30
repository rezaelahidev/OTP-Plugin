jest.mock( '@wordpress/i18n', () => ( {
	__: ( message: string ) => message,
} ) );

import {
	cloneSettings,
	DEFAULT_SETTINGS,
	isOtpSettings,
	validateSettings,
	resetSettingsTab,
} from '../src/admin/settings';
import {
	createSettingsState,
	hasCredentialChanges,
	isSaveDisabled,
	isSettingsDirty,
	settingsReducer,
} from '../src/admin/settingsState';

describe( 'OTP admin settings draft state', () => {
	it( 'compares the draft with the last persisted settings', () => {
		const clean = createSettingsState();
		expect( isSettingsDirty( clean ) ).toBe( false );
		expect( isSaveDisabled( clean ) ).toBe( true );

		const changed = cloneSettings( clean.draft );
		changed.otp.length = 8;
		const dirty = settingsReducer( clean, {
			type: 'update',
			draft: changed,
		} );

		expect( isSettingsDirty( dirty ) ).toBe( true );
		expect( isSaveDisabled( dirty ) ).toBe( false );

		const restored = settingsReducer( dirty, {
			type: 'update',
			draft: cloneSettings( DEFAULT_SETTINGS ),
		} );
		expect( isSettingsDirty( restored ) ).toBe( false );
		expect( isSaveDisabled( restored ) ).toBe( true );
	} );

	it( 'deep-clones and validates provider delivery settings', () => {
		const settings = cloneSettings( DEFAULT_SETTINGS );
		settings.otp.sender_mode = 'service';
		settings.provider.pattern_body_id = 12345;
		settings.provider.pattern_variables = [
			{ parts: [ { type: 'text', value: 'Store' } ] },
			{ parts: [ { type: 'otp', value: '' } ] },
		];

		const clone = cloneSettings( settings );
		clone.provider.pattern_variables[ 0 ].parts[ 0 ].value = 'Changed';
		expect( settings.provider.pattern_variables[ 0 ].parts[ 0 ].value ).toBe(
			'Store'
		);
		expect( isOtpSettings( settings ) ).toBe( true );
		expect( validateSettings( settings ) ).toEqual( {} );

		settings.provider.pattern_variables = [
			{ parts: [ { type: 'text', value: 'Missing OTP placeholder' } ] },
		];
		expect( validateSettings( settings ) ).toHaveProperty( [
			'provider.pattern_variables',
		] );

		settings.provider.pattern_variables = [
			{ parts: [ { type: 'text', value: 'Store;reference' } ] },
			{ parts: [ { type: 'otp', value: '' } ] },
		];
		expect( validateSettings( settings ) ).toHaveProperty( [
			'provider.pattern_variables.0.parts.0.value',
		] );
	} );

	it( 'requires a sender line and OTP placeholder for custom REST SMS mode', () => {
		const settings = cloneSettings( DEFAULT_SETTINGS );
		settings.otp.sender_mode = 'specific';
		settings.otp.sender_line = '50004001';
		settings.otp.custom_message = 'Your code is {{otp}}';
		expect( validateSettings( settings ) ).toEqual( {} );
		settings.otp.custom_message = 'No placeholder';
		expect( validateSettings( settings ) ).toHaveProperty( [ 'otp.custom_message' ] );
		settings.otp.custom_message = 'Your code is {{otp}}';
		settings.otp.sender_line = '';
		expect( validateSettings( settings ) ).toHaveProperty( [ 'otp.sender_line' ] );
	} );

	it( 'validates enabled delivery channels and their default independently of SMS transport', () => {
		const settings = cloneSettings( DEFAULT_SETTINGS );
		settings.otp.sender_mode = 'service';
		settings.provider.pattern_body_id = 123;
		settings.delivery.channels.sms.enabled = true;
		settings.delivery.default_channel = 'voice';
		expect( validateSettings( settings ) ).toHaveProperty( [ 'delivery.default_channel' ] );

		settings.delivery.default_channel = 'sms';
		settings.credentials.auth_model = 'legacy_webservice';
		expect( validateSettings( settings ) ).toHaveProperty( [ 'delivery.channels.sms.enabled' ] );

		settings.credentials.legacy_webservice.username_configured = true;
		settings.credentials.legacy_webservice.password_configured = true;
		expect( validateSettings( settings ) ).toEqual( {} );

		settings.delivery.channels.voice.enabled = true;
		settings.delivery.default_channel = 'voice';
		expect( validateSettings( settings ) ).toEqual( {} );

		settings.delivery.channels.voice.enabled = false;
		settings.delivery.default_channel = 'voice';
		expect( validateSettings( settings ) ).toHaveProperty( [ 'delivery.default_channel' ] );
	} );

	it( 'requires the primary sender line when Smart delivery is selected', () => {
		const settings = cloneSettings( DEFAULT_SETTINGS );
		settings.otp.sender_mode = 'smart';
		expect( validateSettings( settings ) ).toHaveProperty( [
			'otp.smart_backup_lines.0',
		] );

		settings.otp.smart_backup_lines[ 0 ] = '50004001';
		expect( validateSettings( settings ) ).not.toHaveProperty( [
			'otp.smart_backup_lines.0',
		] );
	} );

	it( 'accepts repeated dynamic WordPress variables and configured custom fields', () => {
		const settings = cloneSettings( DEFAULT_SETTINGS );
		settings.advanced.custom_fields = [
			{
				label: 'Customer code',
				key: 'customer_code',
				type: 'text',
				required: false,
				options: [],
			},
		];
		settings.provider.pattern_variables = [
			{ parts: [ { type: 'user_login', value: '' } ] },
			{ parts: [ { type: 'user_login', value: '' } ] },
			{ parts: [ { type: 'user_custom_field', value: 'customer_code' } ] },
			{ parts: [ { type: 'site_name', value: '' } ] },
			{ parts: [ { type: 'otp', value: '' } ] },
			{ parts: [ { type: 'otp', value: '' } ] },
		];

		expect( isOtpSettings( settings ) ).toBe( true );
		expect( validateSettings( settings ) ).toEqual( {} );

		settings.provider.pattern_variables[ 2 ].parts[ 0 ].value = 'unregistered_meta_key';
		expect( validateSettings( settings ) ).toHaveProperty( [
			'provider.pattern_variables.2.parts.0.value',
		] );
	} );

	it( 'validates relative links only when the text-part link toggle is enabled', () => {
		const settings = cloneSettings( DEFAULT_SETTINGS );
		settings.provider.pattern_variables = [
			{
				parts: [
					{
						type: 'text',
						value: '/account/?tab=profile',
					},
				],
			},
			{ parts: [ { type: 'otp', value: '' } ] },
		];
		expect( validateSettings( settings ) ).toEqual( {} );

		settings.provider.pattern_variables[ 0 ].parts[ 0 ].value =
			'https://example.com/account';
		expect( validateSettings( settings ) ).toHaveProperty( [
			'provider.pattern_variables.0.parts.0.value',
		] );

		settings.provider.pattern_variables[ 0 ].parts[ 0 ].value = 'account/profile?ref=123';
		expect( validateSettings( settings ) ).toEqual( {} );
	} );

	it( 'resets the current tab to defaults without changing persisted settings', () => {
		const initial = cloneSettings( DEFAULT_SETTINGS );
		initial.otp.length = 8;
		initial.styles.variation = 'minimal';
		const state = createSettingsState( initial );
		const reset = settingsReducer( state, {
			type: 'reset-tab',
			tabId: 'otp-settings',
		} );

		expect( reset.draft.otp ).toEqual( DEFAULT_SETTINGS.otp );
		expect( reset.draft.styles ).toEqual( initial.styles );
		expect( reset.persisted ).toEqual( initial );
		expect( isSettingsDirty( reset ) ).toBe( true );
	} );

	it( 'resets relocated settings according to their visible panel ownership', () => {
		const initial = cloneSettings( DEFAULT_SETTINGS );
		initial.otp.sender_line = '30001234';
		initial.delivery.channels.sms.enabled = true;
		initial.delivery.default_channel = 'sms';
		initial.login_register.fallback_bale_enabled = true;
		initial.login_register.fallback_voice_enabled = true;
		initial.login_register.template_id = 'snapp';
		initial.advanced.custom_fields = [
			{
				label: 'Company',
				key: 'company',
				type: 'text',
				required: false,
				options: [],
			},
		];
		initial.advanced.redirect_page_id = 42;
		initial.advanced.webhook_enabled = true;
		initial.advanced.webhook_url = 'https://example.test/hook';

		const general = resetSettingsTab( initial, 'general' );
		expect( general.provider ).toEqual( DEFAULT_SETTINGS.provider );
		expect( general.otp.sender_line ).toBe( '' );
		expect( general.delivery.channels.sms.enabled ).toBe( true );
		expect( general.delivery.default_channel ).toBe( 'sms' );

		const login = resetSettingsTab( initial, 'login-register' );
		expect( login.advanced.custom_fields ).toEqual( [] );
		expect( login.advanced.redirect_page_id ).toBe( 0 );
		expect( login.advanced.webhook_enabled ).toBe( true );
		expect( login.otp.sender_line ).toBe( '30001234' );
		expect( login.login_register.fallback_bale_enabled ).toBe( true );

		const otp = resetSettingsTab( initial, 'otp-settings' );
		expect( otp.delivery ).toEqual( DEFAULT_SETTINGS.delivery );
		expect( otp.otp.sender_line ).toBe( '30001234' );
		expect( otp.login_register.fallback_bale_enabled ).toBe( false );
		expect( otp.login_register.fallback_voice_enabled ).toBe( true );
		expect( otp.advanced.custom_fields ).toEqual( initial.advanced.custom_fields );
		expect( otp.advanced.webhook_enabled ).toBe( true );

		const styles = resetSettingsTab( initial, 'styles' );
		expect( styles.styles ).toEqual( DEFAULT_SETTINGS.styles );
		expect( styles.login_register.template_id ).toBe( 'basic' );

		const advanced = resetSettingsTab( initial, 'advanced' );
		expect( advanced.advanced.webhook_enabled ).toBe( false );
		expect( advanced.advanced.webhook_url ).toBe( '' );
		expect( advanced.advanced.custom_fields ).toEqual( initial.advanced.custom_fields );
		expect( advanced.advanced.redirect_page_id ).toBe( 42 );
	} );

	it( 'resets security controls only from the Security tab', () => {
		const initial = cloneSettings( DEFAULT_SETTINGS );
		initial.login_register.default_role = 'editor';
		initial.login_register.max_failed_attempts = 12;
		initial.login_register.lockout_minutes = 45;

		const login = resetSettingsTab( initial, 'login-register' );
		expect( login.login_register.default_role ).toBe( 'editor' );
		expect( login.login_register.max_failed_attempts ).toBe( 12 );
		expect( login.login_register.lockout_minutes ).toBe( 45 );

		const security = resetSettingsTab( initial, 'security' );
		expect( security.login_register.default_role ).toBe( DEFAULT_SETTINGS.login_register.default_role );
		expect( security.login_register.max_failed_attempts ).toBe( DEFAULT_SETTINGS.login_register.max_failed_attempts );
		expect( security.login_register.lockout_minutes ).toBe( DEFAULT_SETTINGS.login_register.lockout_minutes );
		expect( security.login_register.registration_enabled ).toBe( initial.login_register.registration_enabled );
		expect( security.login_register.login_path_enabled ).toBe( initial.login_register.login_path_enabled );
	} );

	it( 'stages Reset All as a draft change only', () => {
		const initial = cloneSettings( DEFAULT_SETTINGS );
		initial.otp.sender_mode = 'smart';
		const state = createSettingsState( initial );
		const reset = settingsReducer( state, { type: 'reset-all' } );

		expect( reset.draft ).toEqual( DEFAULT_SETTINGS );
		expect( reset.persisted ).toEqual( initial );
		expect( isSettingsDirty( reset ) ).toBe( true );
	} );

	it( 'preserves saved credential status when resetting General or all settings', () => {
		const initial = cloneSettings( DEFAULT_SETTINGS );
		initial.credentials.auth_model = 'legacy_webservice';
		initial.credentials.legacy_webservice = {
			username_configured: true,
			password_configured: true,
		};
		const state = createSettingsState( initial );

		const resetGeneral = settingsReducer( state, {
			type: 'reset-tab',
			tabId: 'general',
		} );
		expect( resetGeneral.draft.credentials.auth_model ).toBe(
			'unconfigured'
		);
		expect( resetGeneral.draft.credentials ).toEqual( {
			...initial.credentials,
			auth_model: 'unconfigured',
		} );

		const resetAll = settingsReducer( state, { type: 'reset-all' } );
		expect( resetAll.draft.credentials.auth_model ).toBe( 'unconfigured' );
		expect( resetAll.draft.credentials ).toEqual( {
			...initial.credentials,
			auth_model: 'unconfigured',
		} );
	} );

	it( 'treats pending credential inputs as dirty changes', () => {
		const updates = {
			legacy_webservice: { username: '', password: '' },
			console_rest: { auth_token: '' },
		};
		expect( hasCredentialChanges( updates ) ).toBe( false );
		expect(
			hasCredentialChanges( {
				...updates,
				console_rest: { auth_token: 'temporary-token' },
			} )
		).toBe( true );
		expect(
			hasCredentialChanges( {
				...updates,
				legacy_webservice: { username: 'fixture-user', password: '' },
			} )
		).toBe( true );
	} );

	it( 'disables saving while clean or saving, and confirms only after success', () => {
		const clean = createSettingsState();
		const draft = cloneSettings( clean.draft );
		draft.otp.sender_mode = 'specific';
		const edited = settingsReducer( clean, { type: 'update', draft } );
		const saving = settingsReducer( edited, { type: 'save-start' } );

		expect( isSaveDisabled( saving ) ).toBe( true );
		expect( saving.lifecycle ).toBe( 'saving' );

		const normalized = cloneSettings( draft );
		const saved = settingsReducer( saving, {
			type: 'save-success',
			submitted: draft,
			normalized,
		} );
		expect( saved.lifecycle ).toBe( 'saved' );
		expect( isSettingsDirty( saved ) ).toBe( false );
		expect( isSaveDisabled( saved ) ).toBe( true );

		const changedAgain = cloneSettings( saved.draft );
		changedAgain.otp.sender_mode = 'smart';
		const editedAfterSave = settingsReducer( saved, {
			type: 'update',
			draft: changedAgain,
		} );
		expect( editedAfterSave.lifecycle ).toBe( 'idle' );
		expect( isSettingsDirty( editedAfterSave ) ).toBe( true );
		expect( isSaveDisabled( editedAfterSave ) ).toBe( false );
	} );

	it( 'retains a dirty draft and field errors when saving fails', () => {
		const initial = createSettingsState();
		const draft = cloneSettings( initial.draft );
		draft.otp.length = 7;
		const edited = settingsReducer( initial, { type: 'update', draft } );
		const saving = settingsReducer( edited, { type: 'save-start' } );
		const failed = settingsReducer( saving, {
			type: 'save-error',
			message: 'Invalid settings.',
			fieldErrors: { 'otp.length': 'Choose a valid length.' },
		} );

		expect( failed.draft ).toEqual( draft );
		expect( failed.persisted ).toEqual( initial.persisted );
		expect( failed.lifecycle ).toBe( 'error' );
		expect( failed.error ).toBe( 'Invalid settings.' );
		expect( failed.fieldErrors[ 'otp.length' ] ).toBe(
			'Choose a valid length.'
		);
		expect( isSettingsDirty( failed ) ).toBe( true );
		expect( isSaveDisabled( failed ) ).toBe( false );
	} );

	it( 'keeps changes made during a request after accepting the server response', () => {
		const initial = createSettingsState();
		const submitted = cloneSettings( initial.draft );
		submitted.otp.sender_mode = 'specific';
		const edited = settingsReducer( initial, {
			type: 'update',
			draft: submitted,
		} );
		const saving = settingsReducer( edited, { type: 'save-start' } );
		const laterDraft = cloneSettings( submitted );
		laterDraft.otp.sender_mode = 'smart';
		const editedWhileSaving = settingsReducer( saving, {
			type: 'update',
			draft: laterDraft,
		} );
		expect( editedWhileSaving.lifecycle ).toBe( 'saving' );
		expect( isSaveDisabled( editedWhileSaving ) ).toBe( true );
		const saved = settingsReducer( editedWhileSaving, {
			type: 'save-success',
			submitted,
			normalized: submitted,
		} );

		expect( saved.persisted ).toEqual( submitted );
		expect( saved.draft ).toEqual( laterDraft );
		expect( saved.lifecycle ).toBe( 'idle' );
		expect( isSettingsDirty( saved ) ).toBe( true );
	} );

	it( 'reconciles credential status after edits made while saving', () => {
		const initial = cloneSettings( DEFAULT_SETTINGS );
		initial.credentials.auth_model = 'legacy_webservice';
		const state = createSettingsState( initial );
		const submitted = cloneSettings( initial );
		const editedDraft = cloneSettings( initial );
		editedDraft.credentials.auth_model = 'unconfigured';
		editedDraft.otp.sender_mode = 'smart';
		const savingState = {
			...state,
			draft: editedDraft,
			lifecycle: 'saving' as const,
		};
		const normalized = cloneSettings( initial );
		normalized.credentials.legacy_webservice.username_configured = true;

		const saved = settingsReducer( savingState, {
			type: 'save-success',
			submitted,
			normalized,
		} );

		expect( saved.draft.otp.sender_mode ).toBe( 'smart' );
		expect( saved.draft.credentials.auth_model ).toBe( 'unconfigured' );
		expect(
			saved.draft.credentials.legacy_webservice.username_configured
		).toBe( true );
	} );

	test( 'automatically validates relative paths and rejects domain-like fixed text', () => {
		const settings = cloneSettings( DEFAULT_SETTINGS );
		settings.provider.pattern_body_id = 123;
		settings.otp.sender_mode = 'service';
		settings.provider.pattern_variables = [
			{ parts: [ { type: 'text', value: 'account/profile?ref=123' } ] },
			{ parts: [ { type: 'otp', value: '' } ] },
		];
		expect( validateSettings( settings ) ).toEqual( {} );
		settings.provider.pattern_variables[ 0 ].parts[ 0 ].value = 'کد تأیید شما';
		expect( validateSettings( settings ) ).toEqual( {} );
		settings.provider.pattern_variables[ 0 ].parts[ 0 ].value = 'متن example.com';
		expect( validateSettings( settings ) ).toHaveProperty( [
			'provider.pattern_variables.0.parts.0.value',
		] );
	} );

} );
