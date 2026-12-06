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
		settings.provider.delivery_method = 'pattern';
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

	it( 'resets relocated fields according to their visible tab ownership', () => {
		const initial = cloneSettings( DEFAULT_SETTINGS );
		initial.general.send_voice_logic = true;
		initial.general.smart_sms_logic = true;
		initial.login_register.verification_mode = 'both';
		initial.login_register.template_id = 'snapp';
		initial.login_register.line_number = '50004001';
		initial.login_register.fallback_bale_enabled = true;
		initial.login_register.fallback_voice_enabled = true;
		initial.otp.length = 8;
		initial.advanced.custom_fields = [
			{
				label: 'Customer code',
				key: 'customer_code',
				type: 'text',
				required: false,
				options: [],
			},
		];
		initial.advanced.redirect_page_id = 42;
		initial.advanced.webhook_enabled = true;
		initial.advanced.webhook_url = 'https://example.test/hook';

		const resetOtp = resetSettingsTab( initial, 'otp-settings' );
		expect( resetOtp.otp ).toEqual( DEFAULT_SETTINGS.otp );
		expect( resetOtp.general ).toEqual( DEFAULT_SETTINGS.general );
		expect( resetOtp.login_register.fallback_bale_enabled ).toBe( false );
		expect( resetOtp.login_register.fallback_voice_enabled ).toBe( false );
		expect( resetOtp.login_register.verification_mode ).toBe( 'both' );
		expect( resetOtp.login_register.line_number ).toBe(
			DEFAULT_SETTINGS.login_register.line_number
		);
		expect( resetOtp.advanced.custom_fields ).toEqual(
			initial.advanced.custom_fields
		);

		const resetLogin = resetSettingsTab( initial, 'login-register' );
		expect( resetLogin.login_register.verification_mode ).toBe(
			DEFAULT_SETTINGS.login_register.verification_mode
		);
		expect( resetLogin.login_register.template_id ).toBe( 'snapp' );
		expect( resetLogin.login_register.line_number ).toBe( '50004001' );
		expect( resetLogin.login_register.fallback_bale_enabled ).toBe( true );
		expect( resetLogin.advanced.custom_fields ).toEqual( [] );
		expect( resetLogin.advanced.redirect_page_id ).toBe(
			DEFAULT_SETTINGS.advanced.redirect_page_id
		);
		expect( resetLogin.advanced.webhook_enabled ).toBe( true );

		const resetStyles = resetSettingsTab( initial, 'styles' );
		expect( resetStyles.styles ).toEqual( DEFAULT_SETTINGS.styles );
		expect( resetStyles.login_register.template_id ).toBe(
			DEFAULT_SETTINGS.login_register.template_id
		);
		expect( resetStyles.login_register.verification_mode ).toBe( 'both' );

		const resetAdvanced = resetSettingsTab( initial, 'advanced' );
		expect( resetAdvanced.advanced.webhook_enabled ).toBe( false );
		expect( resetAdvanced.advanced.webhook_url ).toBe( '' );
		expect( resetAdvanced.advanced.custom_fields ).toEqual(
			initial.advanced.custom_fields
		);
		expect( resetAdvanced.advanced.redirect_page_id ).toBe( 42 );

		const resetGeneral = resetSettingsTab( initial, 'general' );
		expect( resetGeneral.general ).toEqual( initial.general );
		expect( resetGeneral.otp ).toEqual( initial.otp );
		expect( resetGeneral.provider ).toEqual( DEFAULT_SETTINGS.provider );
	} );

	it( 'stages Reset All as a draft change only', () => {
		const initial = cloneSettings( DEFAULT_SETTINGS );
		initial.general.smart_sms_logic = true;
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

	it( 'treats credential input and staged profile clears as dirty changes', () => {
		const updates = {
			legacy_webservice: { username: '', password: '' },
			console_rest: { auth_token: '' },
		};
		const clearProfiles = {
			legacy_webservice: false,
			console_rest: false,
		};
		expect( hasCredentialChanges( updates, clearProfiles ) ).toBe( false );
		expect(
			hasCredentialChanges(
				{
					...updates,
					console_rest: { auth_token: 'temporary-token' },
				},
				clearProfiles
			)
		).toBe( true );
		expect(
			hasCredentialChanges( updates, {
				...clearProfiles,
				legacy_webservice: true,
			} )
		).toBe( true );
	} );

	it( 'disables saving while clean or saving, and confirms only after success', () => {
		const clean = createSettingsState();
		const draft = cloneSettings( clean.draft );
		draft.general.send_voice_logic = true;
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
		changedAgain.general.smart_sms_logic = true;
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
		submitted.general.send_voice_logic = true;
		const edited = settingsReducer( initial, {
			type: 'update',
			draft: submitted,
		} );
		const saving = settingsReducer( edited, { type: 'save-start' } );
		const laterDraft = cloneSettings( submitted );
		laterDraft.general.smart_sms_logic = true;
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
		editedDraft.general.smart_sms_logic = true;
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

		expect( saved.draft.general.smart_sms_logic ).toBe( true );
		expect( saved.draft.credentials.auth_model ).toBe( 'unconfigured' );
		expect(
			saved.draft.credentials.legacy_webservice.username_configured
		).toBe( true );
	} );

	test( 'automatically validates relative paths and rejects domain-like fixed text', () => {
		const settings = cloneSettings( DEFAULT_SETTINGS );
		settings.provider.pattern_body_id = 123;
		settings.provider.delivery_method = 'pattern';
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
