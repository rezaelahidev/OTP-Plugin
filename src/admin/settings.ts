import { __ } from '@wordpress/i18n';

export type SenderMode =
	| 'unconfigured'
	| 'default'
	| 'specific'
	| 'service'
	| 'smart';

export type AuthModel =
	| 'unconfigured'
	| 'legacy_webservice'
	| 'console_rest_auth_token';

export type PatternMethodVariant =
	| 'base_number'
	| 'base_number2'
	| 'base_number3'
	| 'base_number4';
export type PatternVariableType =
	| 'otp'
	| 'text'
	| 'user_login'
	| 'user_display_name'
	| 'user_first_name'
	| 'user_last_name'
	| 'user_nickname'
	| 'user_role'
	| 'user_custom_field'
	| 'user_billing_first_name'
	| 'user_billing_last_name'
	| 'user_billing_company'
	| 'site_name'
	| 'site_description';

export interface PatternVariablePartSetting {
	type: PatternVariableType;
	value: string;
}

export interface PatternVariableSetting {
	parts: PatternVariablePartSetting[];
}

/**
 * Mirrors server-side fixed-text and automatic relative-path validation.
 *
 * @param value Fixed text to validate.
 */
export function isValidPatternText( value: string ): boolean {
	if (
		! value.trim() ||
		value.includes( ';' ) ||
		/[\u0000-\u001F\u007F]/.test( value ) ||
		/\p{L}\.\p{L}/u.test( value ) ||
		/^[a-z][a-z0-9+.-]*:/i.test( value )
	) {
		return false;
	}

	const looksLikePath =
		value.startsWith( '/' ) ||
		( value.includes( '/' ) && ! /\s/u.test( value ) ) ||
		( value.includes( '?' ) &&
			value.includes( '=' ) &&
			! /\s/u.test( value ) );
	if ( ! looksLikePath ) {
		return true;
	}

	if (
		value.startsWith( '//' ) ||
		value.includes( '\\' ) ||
		/\s/u.test( value ) ||
		/^[a-z][a-z0-9+.-]*:/i.test( value )
	) {
		return false;
	}

	return /^\/?(?:[\p{L}\p{N}_~%-]+\/)*[\p{L}\p{N}_~%-]+\/?(?:\?[\p{L}\p{N}_~%=&+\-._/:@]*)?$/u.test(
		value
	);
}

export type CustomFieldType =
	| 'text'
	| 'email'
	| 'phone'
	| 'select'
	| 'checkbox';

export interface CustomFieldSetting {
	label: string;
	key: string;
	type: CustomFieldType;
	required: boolean;
	options: string[];
}

export interface CredentialUpdates {
	legacy_webservice: {
		username: string;
		password: string;
	};
	console_rest: {
		auth_token: string;
	};
}

export interface OtpSettings {
	schema_version: 4;
	delivery: {
		channels: { sms: { enabled: boolean }; voice: { enabled: boolean } };
		default_channel: '' | 'sms' | 'voice';
	};
	credentials: {
		auth_model: AuthModel;
		legacy_webservice: {
			username_configured: boolean;
			password_configured: boolean;
			username_masked: string;
			password_masked: string;
		};
		console_rest: {
			auth_token_configured: boolean;
			auth_token_masked: string;
		};
	};
	provider: {
		pattern_body_id: number;
		pattern_variant: PatternMethodVariant;
		pattern_variables: PatternVariableSetting[];
	};
	login_register: {
		template_id: 'basic' | 'digikala' | 'snapp' | 'tapsi' | 'occasion';
		verification_mode: 'otp' | 'password' | 'both';
		registration_enabled: boolean;
		login_path_enabled: boolean;
		login_path: string;
		default_role: string;
		max_failed_attempts: number;
		lockout_minutes: number;
		fallback_bale_enabled: boolean;
		fallback_voice_enabled: boolean;
	};
	otp: {
		length: number;
		expiry_seconds: number;
		resend_delay_seconds: number;
		sender_mode: SenderMode;
		sender_line: string;
		custom_message: string;
		smart_backup_lines: [ string, string, string ];
	};
	styles: {
		logo_enabled: boolean;
		logo_attachment_id: number;
		copyright_enabled: boolean;
		copyright_text: string;
		background_color: string;
		text_color: string;
		accent_color: string;
		border_color: string;
		border_radius: number;
		content_width: number;
		spacing: number;
		font_size: number;
		alignment: 'left' | 'center' | 'right';
		logo_alignment: 'left' | 'center' | 'right';
		site_name: string;
		site_name_position: 'before' | 'after' | 'above' | 'below';
		terms_page_id: number;
		/** @deprecated Retained for existing saved settings; it has no frontend effect. */
		variation: 'standard' | 'compact' | 'minimal';
	};
	woocommerce: {
		checkout_enabled: boolean;
		billing_phone_compatibility: boolean;
		force_login_before_checkout: boolean;
	};
	logs: {
		error_reports_enabled: boolean;
	};
	advanced: {
		custom_fields: CustomFieldSetting[];
		webhook_enabled: boolean;
		webhook_url: string;
		redirect_page_id: number;
	};
}

export interface AdminBootstrap {
	settings: OtpSettings;
	saveUrl: string;
	testUrl: string;
	logsUrl: string;
	accountOverviewUrl?: string;
	accountOverviewRefreshUrl?: string;
	timezone?: string;
	siteLocale?: string;
	locale?: string;
	nonce: string;
	credentialsSaveAllowed: boolean;
	roleOptions?: Array< { value: string; label: string } >;
	pageOptions?: Array< { value: string | number; label: string } >;
	comingSoonLabel?: string;
	experimentalProviderCard?: boolean;
	experimentalPatternVariables?: boolean;
}

export interface AdminOption {
	value: string;
	label: string;
}

declare global {
	interface Window {
		melipayamakOtpAdmin?: {
			bootstrap: AdminBootstrap;
		};
	}
}

export const DEFAULT_SETTINGS: OtpSettings = {
	schema_version: 4,
	delivery: {
		channels: { sms: { enabled: false }, voice: { enabled: false } },
		default_channel: '',
	},
	credentials: {
		auth_model: 'unconfigured',
		legacy_webservice: {
			username_configured: false,
			password_configured: false,
			username_masked: '',
			password_masked: '',
		},
		console_rest: {
			auth_token_configured: false,
			auth_token_masked: '',
		},
	},
	provider: {
		pattern_body_id: 0,
		pattern_variant: 'base_number2',
		pattern_variables: [ { parts: [ { type: 'otp', value: '' } ] } ],
	},
	login_register: {
		template_id: 'basic',
		verification_mode: 'otp',
		registration_enabled: true,
		login_path_enabled: false,
		login_path: '',
		default_role: 'subscriber',
		max_failed_attempts: 5,
		lockout_minutes: 15,
		fallback_bale_enabled: false,
		fallback_voice_enabled: false,
	},
	otp: {
		length: 6,
		expiry_seconds: 300,
		resend_delay_seconds: 60,
		sender_mode: 'unconfigured',
		sender_line: '',
		custom_message: 'کد تأیید شما: {{otp}}',
		smart_backup_lines: [ '', '', '' ],
	},
	styles: {
		logo_enabled: true,
		logo_attachment_id: 0,
		copyright_enabled: true,
		copyright_text: __( 'Powered by MeliPayamak', 'melipayamak-otp' ),
		background_color: '',
		text_color: '',
		accent_color: '',
		border_color: '',
		border_radius: -1,
		content_width: 0,
		spacing: 16,
		font_size: 16,
		alignment: 'center',
		logo_alignment: 'center',
		site_name: '',
		site_name_position: 'after',
		terms_page_id: 0,
		variation: 'standard',
	},
	woocommerce: {
		checkout_enabled: false,
		billing_phone_compatibility: false,
		force_login_before_checkout: false,
	},
	logs: {
		error_reports_enabled: false,
	},
	advanced: {
		custom_fields: [],
		webhook_enabled: false,
		webhook_url: '',
		redirect_page_id: 0,
	},
};

export function cloneSettings( settings: OtpSettings ): OtpSettings {
	return {
		...settings,
		delivery: {
			...settings.delivery,
			channels: {
				sms: { ...settings.delivery.channels.sms },
				voice: { ...settings.delivery.channels.voice },
			},
		},
		credentials: {
			...settings.credentials,
			legacy_webservice: {
				...settings.credentials.legacy_webservice,
			},
			console_rest: { ...settings.credentials.console_rest },
		},
		provider: {
			...settings.provider,
			pattern_variables: settings.provider.pattern_variables.map(
				( argument ) => ( {
					parts: argument.parts.map( ( part ) => ( { ...part } ) ),
				} )
			),
		},
		login_register: { ...settings.login_register },
		otp: {
			...settings.otp,
			smart_backup_lines: [ ...settings.otp.smart_backup_lines ] as [
				string,
				string,
				string,
			],
		},
		styles: { ...settings.styles },
		woocommerce: { ...settings.woocommerce },
		logs: { ...settings.logs },
		advanced: {
			...settings.advanced,
			custom_fields: settings.advanced.custom_fields.map( ( field ) => ( {
				...field,
				options: [ ...field.options ],
			} ) ),
		},
	};
}

function stableValue( value: unknown ): unknown {
	if ( Array.isArray( value ) ) {
		return value.map( stableValue );
	}

	if ( value && typeof value === 'object' ) {
		return Object.fromEntries(
			Object.entries( value )
				.sort( ( [ left ], [ right ] ) => left.localeCompare( right ) )
				.map( ( [ key, entry ] ) => [ key, stableValue( entry ) ] )
		);
	}

	return value;
}

export function settingsEqual(
	left: OtpSettings,
	right: OtpSettings
): boolean {
	return (
		JSON.stringify( stableValue( left ) ) ===
		JSON.stringify( stableValue( right ) )
	);
}

export function resetSettingsTab(
	draft: OtpSettings,
	tabId: string
): OtpSettings {
	const next = cloneSettings( draft );
	const defaults = DEFAULT_SETTINGS;

	switch ( tabId ) {
		case 'general':
			next.otp.sender_mode = defaults.otp.sender_mode;
			next.otp.sender_line = defaults.otp.sender_line;
			next.otp.custom_message = defaults.otp.custom_message;
			next.otp.smart_backup_lines = [
				...defaults.otp.smart_backup_lines,
			];
			next.credentials = {
				auth_model: defaults.credentials.auth_model,
				legacy_webservice: {
					...next.credentials.legacy_webservice,
				},
				console_rest: {
					...next.credentials.console_rest,
				},
			};
			next.provider = cloneSettings( defaults ).provider;
			break;
		case 'login-register':
			next.login_register = {
				...next.login_register,
				verification_mode: defaults.login_register.verification_mode,
				registration_enabled:
					defaults.login_register.registration_enabled,
				login_path_enabled: defaults.login_register.login_path_enabled,
				login_path: defaults.login_register.login_path,
			};
			next.advanced.custom_fields = [];
			next.advanced.redirect_page_id = defaults.advanced.redirect_page_id;
			break;
		case 'security':
			next.login_register.default_role =
				defaults.login_register.default_role;
			next.login_register.max_failed_attempts =
				defaults.login_register.max_failed_attempts;
			next.login_register.lockout_minutes =
				defaults.login_register.lockout_minutes;
			break;
		case 'otp-settings':
			next.delivery = {
				...defaults.delivery,
				channels: {
					sms: { ...defaults.delivery.channels.sms },
					voice: { ...defaults.delivery.channels.voice },
				},
			};
			next.otp.length = defaults.otp.length;
			next.otp.expiry_seconds = defaults.otp.expiry_seconds;
			next.otp.resend_delay_seconds = defaults.otp.resend_delay_seconds;
			next.login_register.fallback_bale_enabled =
				defaults.login_register.fallback_bale_enabled;
			break;
		case 'styles':
			next.styles = { ...defaults.styles };
			next.login_register.template_id =
				defaults.login_register.template_id;
			break;
		case 'woocommerce':
			next.woocommerce = { ...defaults.woocommerce };
			break;
		case 'logs':
			next.logs = { ...defaults.logs };
			break;
		case 'advanced':
			next.advanced.webhook_enabled = defaults.advanced.webhook_enabled;
			next.advanced.webhook_url = defaults.advanced.webhook_url;
			break;
		default:
			break;
	}

	return next;
}

export function isOtpSettings( value: unknown ): value is OtpSettings {
	if ( ! value || typeof value !== 'object' ) {
		return false;
	}

	const settings = value as Partial< OtpSettings >;
	const isRecord = (
		candidate: unknown
	): candidate is Record< string, unknown > =>
		Boolean(
			candidate &&
				typeof candidate === 'object' &&
				! Array.isArray( candidate )
		);
	const isBoolean = ( candidate: unknown ) => typeof candidate === 'boolean';
	const isString = ( candidate: unknown ) => typeof candidate === 'string';
	const isNumber = ( candidate: unknown ) =>
		typeof candidate === 'number' && Number.isFinite( candidate );

	return (
		settings.schema_version === 4 &&
		isRecord( settings.delivery ) &&
		isRecord( settings.delivery.channels ) &&
		isRecord( settings.delivery.channels.sms ) &&
		isBoolean( settings.delivery.channels.sms.enabled ) &&
		isRecord( settings.delivery.channels.voice ) &&
		isBoolean( settings.delivery.channels.voice.enabled ) &&
		[ '', 'sms', 'voice' ].includes(
			settings.delivery.default_channel as string
		) &&
		isRecord( settings.credentials ) &&
		typeof settings.credentials.auth_model === 'string' &&
		[
			'unconfigured',
			'legacy_webservice',
			'console_rest_auth_token',
		].includes( settings.credentials.auth_model ) &&
		isRecord( settings.credentials.legacy_webservice ) &&
		isBoolean(
			settings.credentials.legacy_webservice.username_configured
		) &&
		isBoolean(
			settings.credentials.legacy_webservice.password_configured
		) &&
		isString( settings.credentials.legacy_webservice.username_masked ) &&
		isString( settings.credentials.legacy_webservice.password_masked ) &&
		isRecord( settings.credentials.console_rest ) &&
		isBoolean( settings.credentials.console_rest.auth_token_configured ) &&
		isString( settings.credentials.console_rest.auth_token_masked ) &&
		isRecord( settings.provider ) &&
		isNumber( settings.provider.pattern_body_id ) &&
		Number.isInteger( settings.provider.pattern_body_id ) &&
		settings.provider.pattern_body_id >= 0 &&
		typeof settings.provider.pattern_variant === 'string' &&
		[
			'base_number',
			'base_number2',
			'base_number3',
			'base_number4',
		].includes( settings.provider.pattern_variant ) &&
		Array.isArray( settings.provider.pattern_variables ) &&
		settings.provider.pattern_variables.length >= 1 &&
		settings.provider.pattern_variables.length <= 10 &&
		settings.provider.pattern_variables.every(
			( argument ) =>
				isRecord( argument ) &&
				Array.isArray( argument.parts ) &&
				argument.parts.length > 0 &&
				argument.parts.length <= 10 &&
				argument.parts.every(
					( part ) =>
						isRecord( part ) &&
						typeof part.type === 'string' &&
						[
							'otp',
							'text',
							'user_login',
							'user_display_name',
							'user_first_name',
							'user_last_name',
							'user_nickname',
							'user_role',
							'user_custom_field',
							'user_billing_first_name',
							'user_billing_last_name',
							'user_billing_company',
							'site_name',
							'site_description',
						].includes( part.type ) &&
						isString( part.value )
				)
		) &&
		isRecord( settings.login_register ) &&
		isString( settings.login_register.template_id ) &&
		[ 'basic', 'digikala', 'snapp', 'tapsi', 'occasion' ].includes(
			settings.login_register.template_id
		) &&
		typeof settings.login_register.verification_mode === 'string' &&
		[ 'otp', 'password', 'both' ].includes(
			settings.login_register.verification_mode
		) &&
		isBoolean( settings.login_register.registration_enabled ) &&
		isBoolean( settings.login_register.login_path_enabled ) &&
		isString( settings.login_register.login_path ) &&
		isString( settings.login_register.default_role ) &&
		isNumber( settings.login_register.max_failed_attempts ) &&
		isNumber( settings.login_register.lockout_minutes ) &&
		isBoolean( settings.login_register.fallback_bale_enabled ) &&
		isBoolean( settings.login_register.fallback_voice_enabled ) &&
		isRecord( settings.otp ) &&
		isNumber( settings.otp.length ) &&
		isNumber( settings.otp.expiry_seconds ) &&
		isNumber( settings.otp.resend_delay_seconds ) &&
		typeof settings.otp.sender_mode === 'string' &&
		[ 'unconfigured', 'default', 'specific', 'service', 'smart' ].includes(
			settings.otp.sender_mode
		) &&
		isString( settings.otp.sender_line ) &&
		isString( settings.otp.custom_message ) &&
		Array.isArray( settings.otp.smart_backup_lines ) &&
		settings.otp.smart_backup_lines.length === 3 &&
		settings.otp.smart_backup_lines.every( isString ) &&
		isRecord( settings.styles ) &&
		isBoolean( settings.styles.logo_enabled ) &&
		isNumber( settings.styles.logo_attachment_id ) &&
		Number.isInteger( settings.styles.logo_attachment_id ) &&
		settings.styles.logo_attachment_id >= 0 &&
		isBoolean( settings.styles.copyright_enabled ) &&
		isString( settings.styles.copyright_text ) &&
		typeof settings.styles.variation === 'string' &&
		[ 'standard', 'compact', 'minimal' ].includes(
			settings.styles.variation
		) &&
		isRecord( settings.woocommerce ) &&
		isBoolean( settings.woocommerce.checkout_enabled ) &&
		isBoolean( settings.woocommerce.billing_phone_compatibility ) &&
		isBoolean( settings.woocommerce.force_login_before_checkout ) &&
		isRecord( settings.logs ) &&
		isBoolean( settings.logs.error_reports_enabled ) &&
		isRecord( settings.advanced ) &&
		Array.isArray( settings.advanced.custom_fields ) &&
		settings.advanced.custom_fields.every(
			( field ) =>
				isRecord( field ) &&
				isString( field.label ) &&
				isString( field.key ) &&
				typeof field.type === 'string' &&
				[ 'text', 'email', 'phone', 'select', 'checkbox' ].includes(
					field.type
				) &&
				isBoolean( field.required ) &&
				Array.isArray( field.options ) &&
				field.options.every( isString )
		) &&
		isBoolean( settings.advanced.webhook_enabled ) &&
		isString( settings.advanced.webhook_url ) &&
		isNumber( settings.advanced.redirect_page_id )
	);
}

export function validateSettings(
	settings: OtpSettings
): Record< string, string > {
	const errors: Record< string, string > = {};
	const enabledChannels = [
		settings.delivery.channels.sms.enabled ? 'sms' : '',
		settings.delivery.channels.voice.enabled ? 'voice' : '',
	].filter( Boolean );
	if (
		enabledChannels.length === 0 &&
		settings.delivery.default_channel !== ''
	) {
		errors[ 'delivery.default_channel' ] = __(
			'Choose an enabled delivery channel as the default.',
			'melipayamak-otp'
		);
	} else if (
		enabledChannels.length > 0 &&
		! enabledChannels.includes( settings.delivery.default_channel )
	) {
		errors[ 'delivery.default_channel' ] = __(
			'Choose an enabled delivery channel as the default.',
			'melipayamak-otp'
		);
	}
	if (
		settings.delivery.channels.sms.enabled &&
		settings.otp.sender_mode === 'unconfigured'
	) {
		errors[ 'delivery.channels.sms.enabled' ] = __(
			'Configure an SMS sender method before enabling SMS delivery.',
			'melipayamak-otp'
		);
	} else if (
		settings.delivery.channels.sms.enabled &&
		settings.credentials.auth_model !== 'legacy_webservice'
	) {
		errors[ 'delivery.channels.sms.enabled' ] = __(
			'Select the Legacy WebService profile above before enabling SMS delivery.',
			'melipayamak-otp'
		);
	} else if (
		settings.delivery.channels.sms.enabled &&
		( ! settings.credentials.legacy_webservice.username_configured ||
			! settings.credentials.legacy_webservice.password_configured )
	) {
		errors[ 'delivery.channels.sms.enabled' ] = __(
			'Save both Legacy WebService username and password before enabling SMS delivery.',
			'melipayamak-otp'
		);
	} else if (
		settings.delivery.channels.sms.enabled &&
		settings.credentials.auth_model !== 'legacy_webservice'
	) {
		errors[ 'delivery.channels.sms.enabled' ] = __(
			'Select the Legacy WebService profile above before enabling SMS delivery.',
			'melipayamak-otp'
		);
	} else if (
		settings.delivery.channels.sms.enabled &&
		( ! settings.credentials.legacy_webservice.username_configured ||
			! settings.credentials.legacy_webservice.password_configured )
	) {
		errors[ 'delivery.channels.sms.enabled' ] = __(
			'Save both Legacy WebService username and password before enabling SMS delivery.',
			'melipayamak-otp'
		);
	}
	if (
		settings.delivery.channels.voice.enabled &&
		settings.credentials.auth_model !== 'legacy_webservice'
	) {
		errors[ 'delivery.channels.voice.enabled' ] = __(
			'Select the Legacy WebService profile before enabling voice delivery.',
			'melipayamak-otp'
		);
	} else if (
		settings.delivery.channels.voice.enabled &&
		( ! settings.credentials.legacy_webservice.username_configured ||
			! settings.credentials.legacy_webservice.password_configured )
	) {
		errors[ 'delivery.channels.voice.enabled' ] = __(
			'Save both Legacy WebService username and password before enabling voice delivery.',
			'melipayamak-otp'
		);
	}
	const checkInteger = (
		path: string,
		value: number,
		min: number,
		max: number
	) => {
		if ( ! Number.isInteger( value ) || value < min || value > max ) {
			errors[ path ] = __(
				'Enter a whole number within the allowed range.',
				'melipayamak-otp'
			);
		}
	};

	checkInteger(
		'provider.pattern_body_id',
		settings.provider.pattern_body_id,
		0,
		2147483647
	);
	if (
		settings.otp.sender_mode === 'service' &&
		settings.provider.pattern_body_id < 1
	) {
		errors[ 'provider.pattern_body_id' ] = __(
			'Enter the approved pattern body ID.',
			'melipayamak-otp'
		);
	}
	if (
		[ 'default', 'specific' ].includes( settings.otp.sender_mode ) &&
		! settings.otp.sender_line.trim()
	) {
		errors[ 'otp.sender_line' ] = __(
			'A sender line is required.',
			'melipayamak-otp'
		);
	}
	if (
		settings.otp.sender_mode === 'specific' &&
		( ! settings.otp.custom_message.trim() ||
			! settings.otp.custom_message.includes( '{{otp}}' ) )
	) {
		errors[ 'otp.custom_message' ] = __(
			'The custom message must contain the {{otp}} placeholder.',
			'melipayamak-otp'
		);
	}
	if (
		settings.otp.sender_mode === 'smart' &&
		! settings.otp.smart_backup_lines[ 0 ].trim()
	) {
		errors[ 'otp.smart_backup_lines.0' ] = __(
			'This setting is required.',
			'melipayamak-otp'
		);
	}
	const allParts = settings.provider.pattern_variables.flatMap(
		( argument ) => argument.parts
	);
	const otpPlaceholders = allParts.filter(
		( part ) => part.type === 'otp'
	).length;
	if ( otpPlaceholders < 1 ) {
		errors[ 'provider.pattern_variables' ] = __(
			'An approved pattern must contain at least one OTP placeholder.',
			'melipayamak-otp'
		);
	}
	settings.provider.pattern_variables.forEach( ( argument, index ) => {
		argument.parts.forEach( ( part, partIndex ) => {
			const field = `provider.pattern_variables.${ index }.parts.${ partIndex }.value`;
			if ( part.type === 'text' && ! isValidPatternText( part.value ) ) {
				errors[ field ] = __(
					'Use a root-relative path without a domain or URL scheme.',
					'melipayamak-otp'
				);
			} else if (
				part.type === 'user_custom_field' &&
				! settings.advanced.custom_fields.some(
					( customField ) => customField.key === part.value
				)
			) {
				errors[ field ] = __(
					'Choose an available registration custom field.',
					'melipayamak-otp'
				);
			} else if ( part.type === 'otp' && part.value !== '' ) {
				errors[ field ] = __(
					'The OTP placeholder value must remain empty.',
					'melipayamak-otp'
				);
			} else if (
				part.type !== 'text' &&
				part.type !== 'user_custom_field' &&
				part.value !== ''
			) {
				errors[ field ] = __(
					'Dynamic pattern variables do not accept a custom value.',
					'melipayamak-otp'
				);
			}
		} );
	} );

	checkInteger( 'otp.length', settings.otp.length, 4, 8 );
	checkInteger( 'otp.expiry_seconds', settings.otp.expiry_seconds, 30, 3600 );
	checkInteger(
		'otp.resend_delay_seconds',
		settings.otp.resend_delay_seconds,
		1,
		600
	);
	checkInteger(
		'login_register.max_failed_attempts',
		settings.login_register.max_failed_attempts,
		1,
		20
	);
	checkInteger(
		'login_register.lockout_minutes',
		settings.login_register.lockout_minutes,
		1,
		1440
	);

	if ( settings.login_register.default_role === 'administrator' ) {
		errors[ 'login_register.default_role' ] = __(
			'Administrator cannot be used as the automatic registration role.',
			'melipayamak-otp'
		);
	}

	if ( settings.advanced.custom_fields.length > 20 ) {
		errors[ 'advanced.custom_fields' ] = __(
			'Remove custom fields until there are no more than 20.',
			'melipayamak-otp'
		);
	}

	if (
		! [ 'basic', 'digikala', 'snapp', 'tapsi', 'occasion' ].includes(
			settings.login_register.template_id
		)
	) {
		errors[ 'login_register.template_id' ] = __(
			'Choose one of the available authentication templates.',
			'melipayamak-otp'
		);
	}

	if (
		! Number.isInteger( settings.styles.logo_attachment_id ) ||
		settings.styles.logo_attachment_id < 0
	) {
		errors[ 'styles.logo_attachment_id' ] = __(
			'Choose a valid image from the media library.',
			'melipayamak-otp'
		);
	}

	if ( settings.styles.copyright_text.length > 250 ) {
		errors[ 'styles.copyright_text' ] = __(
			'Keep copyright text within 250 characters.',
			'melipayamak-otp'
		);
	}

	const seenKeys = new Set< string >();
	settings.advanced.custom_fields.forEach( ( field, index ) => {
		const prefix = `advanced.custom_fields.${ index }`;
		if ( ! field.label.trim() ) {
			errors[ `${ prefix }.label` ] = __(
				'Enter a label for this custom field.',
				'melipayamak-otp'
			);
		}
		if ( ! /^[a-z][a-z0-9_]*$/.test( field.key ) ) {
			errors[ `${ prefix }.key` ] = __(
				'Use a unique key starting with a lowercase letter and containing only lowercase letters, numbers, and underscores.',
				'melipayamak-otp'
			);
		} else if ( seenKeys.has( field.key ) ) {
			errors[ `${ prefix }.key` ] = __(
				'Each custom field key must be unique.',
				'melipayamak-otp'
			);
		}
		seenKeys.add( field.key );

		if ( field.type === 'select' ) {
			if ( field.options.length > 50 ) {
				errors[ `${ prefix }.options` ] = __(
					'A select field can have no more than 50 choices.',
					'melipayamak-otp'
				);
			} else if ( field.options.some( ( option ) => ! option.trim() ) ) {
				errors[ `${ prefix }.options` ] = __(
					'Enter a value for every select choice.',
					'melipayamak-otp'
				);
			}
		}
	} );

	if (
		! Number.isInteger( settings.advanced.redirect_page_id ) ||
		settings.advanced.redirect_page_id < 0
	) {
		errors[ 'advanced.redirect_page_id' ] = __(
			'Choose a valid local page destination.',
			'melipayamak-otp'
		);
	}

	return errors;
}
