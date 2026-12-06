/**
 * External dependencies
 */
import { __, sprintf } from '@wordpress/i18n';
import type { ReactNode } from 'react';
import { useState } from '@wordpress/element';
import { TabPanel } from '@wordpress/components';

/**
 * Internal dependencies
 */
import { isValidPatternText } from '../settings';
import { TAB_DEFINITIONS } from '../tabs';
import type {
	AdminOption,
	ClearCredentialProfiles,
	CredentialProfile,
	CredentialUpdates,
	OtpSettings,
	PatternVariableType,
	SenderMode,
} from '../settings';
import { MediaPickerControl } from './MediaPickerControl';
import {
	NumberControl,
	SelectControl,
	SettingsCard,
	TextControl,
	ToggleControl,
} from './SettingsControls';
import {
	CredentialStatusLine,
	CredentialProfileActions,
} from './CredentialProfileActions';
import { getFieldError } from './helpers';
import { AdminIcon } from './AdminIcon';

type SectionPanelsProps = {
	activeTabId: string;
	settings: OtpSettings;
	fieldErrors: Record< string, string >;
	roleOptions: AdminOption[];
	pageOptions: AdminOption[];
	credentialUpdates: CredentialUpdates;
	clearProfiles: ClearCredentialProfiles;
	credentialsSaveAllowed: boolean;
	credentialSaving: boolean;
	onChange: ( settings: OtpSettings ) => void;
	onLegacyCredentialChange: (
		field: keyof CredentialUpdates[ 'legacy_webservice' ],
		value: string
	) => void;
	onConsoleAuthTokenChange: ( value: string ) => void;
	onClearProfile: ( profile: CredentialProfile ) => void;
	onCancelClearProfile: ( profile: CredentialProfile ) => void;
	onResetTab: () => void;
	onResetAll: () => void;
};

const senderModeOptions = [
	{ value: 'unconfigured', label: __( 'Not configured', 'melipayamak-otp' ) },
	{ value: 'specific', label: __( 'Specific line', 'melipayamak-otp' ) },
	{
		value: 'service',
		label: __( 'Service or shared line', 'melipayamak-otp' ),
	},
	{
		value: 'smart',
		label: __( 'Smart with backup lines', 'melipayamak-otp' ),
	},
	{ value: 'voice', label: __( 'Voice', 'melipayamak-otp' ) },
];

const patternVariableTypeOptions = [
	{ value: 'otp', label: __( 'Generated OTP code', 'melipayamak-otp' ) },
	{ value: 'text', label: __( 'Fixed text', 'melipayamak-otp' ) },
	{ value: 'user_login', label: __( 'User — Username', 'melipayamak-otp' ) },
	{
		value: 'user_display_name',
		label: __( 'User — Display name', 'melipayamak-otp' ),
	},
	{
		value: 'user_first_name',
		label: __( 'User — First name', 'melipayamak-otp' ),
	},
	{
		value: 'user_last_name',
		label: __( 'User — Last name', 'melipayamak-otp' ),
	},
	{
		value: 'user_nickname',
		label: __( 'User — Nickname', 'melipayamak-otp' ),
	},
	{ value: 'user_role', label: __( 'User — Role', 'melipayamak-otp' ) },
	{
		value: 'user_custom_field',
		label: __( 'User — OTP-Plugin custom field', 'melipayamak-otp' ),
	},
	{
		value: 'user_billing_first_name',
		label: __( 'WooCommerce — Billing first name', 'melipayamak-otp' ),
	},
	{
		value: 'user_billing_last_name',
		label: __( 'WooCommerce — Billing last name', 'melipayamak-otp' ),
	},
	{
		value: 'user_billing_company',
		label: __( 'WooCommerce — Billing company', 'melipayamak-otp' ),
	},
	{ value: 'site_name', label: __( 'Site — Site name', 'melipayamak-otp' ) },
	{
		value: 'site_description',
		label: __( 'Site — Description', 'melipayamak-otp' ),
	},
];
const backupLineLabels = [
	__( 'Backup line 1', 'melipayamak-otp' ),
	__( 'Backup line 2', 'melipayamak-otp' ),
	__( 'Backup line 3', 'melipayamak-otp' ),
];

export function SectionPanels( {
	activeTabId,
	settings,
	fieldErrors,
	roleOptions,
	pageOptions,
	credentialUpdates,
	clearProfiles,
	credentialsSaveAllowed,
	credentialSaving,
	onChange,
	onLegacyCredentialChange,
	onConsoleAuthTokenChange,
	onClearProfile,
	onCancelClearProfile,
	onResetTab,
	onResetAll,
}: SectionPanelsProps ) {
	const [ testRecipient, setTestRecipient ] = useState( '' );
	const [ testSending, setTestSending ] = useState( false );
	const [ testFeedback, setTestFeedback ] = useState( '' );
	const patternVariablesLength = settings.provider.pattern_variables.length;
	const patternVariablesError = fieldErrors[ 'provider.pattern_variables' ];
	const currentRoleIsAvailable = roleOptions.some(
		( option ) => option.value === settings.login_register.default_role
	);
	const selectedPageIsAvailable = pageOptions.some(
		( option ) =>
			Number( option.value ) === settings.advanced.redirect_page_id
	);
	const patternParts = settings.provider.pattern_variables.flatMap(
		( argument ) => argument.parts
	);
	const hasValidPatternTestConfiguration =
		settings.provider.pattern_body_id > 0 &&
		settings.provider.pattern_variables.length >= 1 &&
		settings.provider.pattern_variables.length <= 10 &&
		settings.provider.pattern_variables.every(
			( argument ) =>
				argument.parts.length >= 1 && argument.parts.length <= 10
		) &&
		patternParts.filter(
			( part ) => part.type === 'otp' && part.value === ''
		).length >= 1 &&
		patternParts.every( ( part ) => {
			if ( part.type === 'otp' ) {
				return part.value === '';
			}

			if ( part.type === 'text' ) {
				return isValidPatternText( part.value );
			}
			if ( part.type === 'user_custom_field' ) {
				return settings.advanced.custom_fields.some(
					( field ) => field.key === part.value
				);
			}

			return part.value === '';
		} );
	const providerTestReady =
		settings.credentials.auth_model === 'legacy_webservice' &&
		settings.credentials.legacy_webservice.username_configured &&
		settings.credentials.legacy_webservice.password_configured &&
		( ( settings.provider.delivery_method === 'direct_otp' &&
			Boolean( settings.otp.sender_line.trim() ) ) ||
			( settings.provider.delivery_method === 'pattern' &&
				hasValidPatternTestConfiguration ) );
	const selectedRole = currentRoleIsAvailable
		? settings.login_register.default_role
		: '';
	let selectedPage = '';
	if ( selectedPageIsAvailable ) {
		selectedPage = String( settings.advanced.redirect_page_id );
	} else if ( settings.advanced.redirect_page_id === 0 ) {
		selectedPage = '0';
	}

	function updateGeneral( changes: Partial< OtpSettings[ 'general' ] > ) {
		onChange( {
			...settings,
			general: { ...settings.general, ...changes },
		} );
	}

	function updateLogin(
		changes: Partial< OtpSettings[ 'login_register' ] >
	) {
		onChange( {
			...settings,
			login_register: { ...settings.login_register, ...changes },
		} );
	}

	function updateOtp( changes: Partial< OtpSettings[ 'otp' ] > ) {
		onChange( {
			...settings,
			otp: { ...settings.otp, ...changes },
		} );
	}

	function updateAuthModel( authModel: string ) {
		onChange( {
			...settings,
			credentials: {
				...settings.credentials,
				auth_model:
					authModel as OtpSettings[ 'credentials' ][ 'auth_model' ],
			},
		} );
	}

	function movePatternVariable( index: number, direction: -1 | 1 ) {
		const targetIndex = index + direction;
		const variables = [ ...settings.provider.pattern_variables ];
		if ( targetIndex < 0 || targetIndex >= variables.length ) {
			return;
		}
		[ variables[ index ], variables[ targetIndex ] ] = [
			variables[ targetIndex ],
			variables[ index ],
		];
		updateProvider( { pattern_variables: variables } );
	}

	function updatePatternPart(
		argumentIndex: number,
		partIndex: number,
		changes: Partial<
			OtpSettings[ 'provider' ][ 'pattern_variables' ][ number ][ 'parts' ][ number ]
		>
	) {
		const variables = settings.provider.pattern_variables.map(
			( argument, index ) =>
				index === argumentIndex
					? {
							parts: argument.parts.map( ( part, position ) =>
								position === partIndex
									? { ...part, ...changes }
									: part
							),
					  }
					: argument
		);
		updateProvider( { pattern_variables: variables } );
	}

	function updatePatternPartType(
		argumentIndex: number,
		partIndex: number,
		type: PatternVariableType
	) {
		updatePatternPart( argumentIndex, partIndex, {
			type,
			value: '',
		} );
	}

	function addPatternPart( argumentIndex: number ) {
		const variables = settings.provider.pattern_variables.map(
			( argument, index ) =>
				index === argumentIndex
					? {
							parts: [
								...argument.parts,
								{
									type: 'text' as const,
									value: '',
								},
							],
					  }
					: argument
		);
		updateProvider( { pattern_variables: variables } );
	}

	function removePatternPart( argumentIndex: number, partIndex: number ) {
		const variables = settings.provider.pattern_variables.map(
			( argument, index ) =>
				index === argumentIndex
					? {
							parts: argument.parts.filter(
								( _, position ) => position !== partIndex
							),
					  }
					: argument
		);
		if ( variables[ argumentIndex ].parts.length === 0 ) {
			return;
		}
		updateProvider( { pattern_variables: variables } );
	}

	function movePatternPart(
		argumentIndex: number,
		partIndex: number,
		direction: -1 | 1
	) {
		const variables = settings.provider.pattern_variables.map(
			( argument, index ) => {
				if ( index !== argumentIndex ) {
					return argument;
				}
				const parts = [ ...argument.parts ];
				const target = partIndex + direction;
				if ( target < 0 || target >= parts.length ) {
					return argument;
				}
				[ parts[ partIndex ], parts[ target ] ] = [
					parts[ target ],
					parts[ partIndex ],
				];
				return { parts };
			}
		);
		updateProvider( { pattern_variables: variables } );
	}

	function removePatternVariable( index: number ) {
		updateProvider( {
			pattern_variables: settings.provider.pattern_variables.filter(
				( _, position ) => position !== index
			),
		} );
	}

	function addPatternVariable() {
		updateProvider( {
			pattern_variables: [
				...settings.provider.pattern_variables,
				{ parts: [ { type: 'text', value: '' } ] },
			],
		} );
	}

	function updateProvider( changes: Partial< OtpSettings[ 'provider' ] > ) {
		onChange( {
			...settings,
			provider: { ...settings.provider, ...changes },
		} );
	}

	function updateStyles( changes: Partial< OtpSettings[ 'styles' ] > ) {
		onChange( {
			...settings,
			styles: { ...settings.styles, ...changes },
		} );
	}

	function updateWooCommerce(
		changes: Partial< OtpSettings[ 'woocommerce' ] >
	) {
		onChange( {
			...settings,
			woocommerce: { ...settings.woocommerce, ...changes },
		} );
	}

	function updateLogs( changes: Partial< OtpSettings[ 'logs' ] > ) {
		onChange( {
			...settings,
			logs: { ...settings.logs, ...changes },
		} );
	}

	function updateAdvanced( changes: Partial< OtpSettings[ 'advanced' ] > ) {
		onChange( {
			...settings,
			advanced: { ...settings.advanced, ...changes },
		} );
	}

	function updateCustomField(
		index: number,
		changes: Partial<
			OtpSettings[ 'advanced' ][ 'custom_fields' ][ number ]
		>
	) {
		const fields = settings.advanced.custom_fields.map(
			( field, fieldIndex ) =>
				fieldIndex === index ? { ...field, ...changes } : field
		);
		updateAdvanced( { custom_fields: fields } );
	}

	function setSenderMode( value: string ) {
		updateOtp( { sender_mode: value as SenderMode } );
	}

	async function sendTestCode() {
		const bootstrap = window.melipayamakOtpAdmin?.bootstrap;
		if ( ! bootstrap?.testUrl || ! bootstrap.nonce ) {
			setTestFeedback(
				__(
					'The test service is unavailable. Refresh the page and try again.',
					'melipayamak-otp'
				)
			);
			return;
		}

		setTestSending( true );
		setTestFeedback( '' );
		try {
			const response = await fetch( bootstrap.testUrl, {
				method: 'POST',
				credentials: 'same-origin',
				headers: {
					'Content-Type': 'application/json',
					'X-WP-Nonce': bootstrap.nonce,
				},
				body: JSON.stringify( { phone: testRecipient.trim() } ),
			} );
			const result = await response.json();
			if ( ! response.ok ) {
				throw new Error(
					result.message ||
						__(
							'The test code could not be sent.',
							'melipayamak-otp'
						)
				);
			}
			setTestFeedback(
				result.message ||
					__(
						'The test code was accepted by the SMS provider.',
						'melipayamak-otp'
					)
			);
		} catch ( error ) {
			setTestFeedback(
				error instanceof Error
					? error.message
					: __(
							'The test code could not be sent.',
							'melipayamak-otp'
					  )
			);
		} finally {
			setTestSending( false );
		}
	}

	const panels: Record< string, ReactNode > = {
		dashboard: (
			<div className="otp-app__card-grid">
				<SettingsCard
					title={ __( 'Connection status', 'melipayamak-otp' ) }
					icon="settings"
				>
					<p className="otp-app__status-value">
						{ __( 'Not connected', 'melipayamak-otp' ) }
					</p>
					<p className="otp-app__field-description">
						{ __(
							'Credential profiles may be stored, but they are unverified. No connection or API request is attempted.',
							'melipayamak-otp'
						) }
					</p>
				</SettingsCard>
				<SettingsCard
					title={ __( 'Active lines', 'melipayamak-otp' ) }
					icon="send"
				>
					<p className="otp-app__status-value">
						{ __( 'Unavailable', 'melipayamak-otp' ) }
					</p>
				</SettingsCard>
				<SettingsCard
					title={ __( 'SMS sent today', 'melipayamak-otp' ) }
					icon="send"
				>
					<p className="otp-app__status-value">
						{ __( 'Unavailable', 'melipayamak-otp' ) }
					</p>
				</SettingsCard>
				<SettingsCard
					title={ __( 'SMS received today', 'melipayamak-otp' ) }
					icon="send"
				>
					<p className="otp-app__status-value">
						{ __( 'Unavailable', 'melipayamak-otp' ) }
					</p>
				</SettingsCard>
				<SettingsCard
					title={ __(
						'Credits and entitlements',
						'melipayamak-otp'
					) }
					icon="badge-check"
				>
					<p className="otp-app__status-value">
						{ __( 'Unavailable', 'melipayamak-otp' ) }
					</p>
				</SettingsCard>
			</div>
		),
		general: (
			<>
				<SettingsCard
					title={ __(
						'MeliPayamak Authentication',
						'melipayamak-otp'
					) }
					icon="settings"
					wide
				>
					<SelectControl
						id="provider-auth-model"
						label={ __(
							'Active authentication profile',
							'melipayamak-otp'
						) }
						value={ settings.credentials.auth_model }
						options={ [
							{
								value: 'unconfigured',
								label: __(
									'Not configured',
									'melipayamak-otp'
								),
							},
							{
								value: 'legacy_webservice',
								label: __(
									'Legacy WebService',
									'melipayamak-otp'
								),
							},
							{
								value: 'console_rest_auth_token',
								label: __(
									'Console REST Auth Token',
									'melipayamak-otp'
								),
							},
						] }
						description={ __(
							'MeliPayamak OTP WebService delivery uses the Legacy WebService profile. The Console REST Auth Token remains a separate credential profile.',
							'melipayamak-otp'
						) }
						onChange={ updateAuthModel }
					/>
					<TabPanel
						className="otp-tab-panel"
						activeClass="active-tab"
						initialTabName={
							settings.credentials.auth_model ===
							'console_rest_auth_token'
								? 'console-rest-auth-token'
								: 'legacy-webservice'
						}
						tabs={ [
							{
								name: 'legacy-webservice',
								title: __(
									'Legacy WebService',
									'melipayamak-otp'
								),
								className: 'tab-one',
							},
							{
								name: 'console-rest-auth-token',
								title: __(
									'Console REST Auth Token',
									'melipayamak-otp'
								),
								className: 'tab-two',
							},
						] }
					>
						{ ( tab ) => {
							const legacy = (
								<SettingsCard
											title={ tab.title }
											icon="key-round"
										>
									<CredentialStatusLine
										configured={
											! credentialUpdates
												.legacy_webservice.username &&
											! credentialUpdates
												.legacy_webservice.password
										}
										label={ __(
											'Username / Password / API key',
											'melipayamak-otp'
										) }
									/>

									<TextControl
										autoComplete="off"
										description={ __(
											'Leave blank to keep the saved username.',
											'melipayamak-otp'
										) }
										disabled={
											credentialSaving ||
											! credentialsSaveAllowed
										}
										error={ getFieldError(
											fieldErrors,
											'credential_updates.legacy_webservice.username'
										) }
										id="legacy-webservice-username"
										label={ __(
											'Username',
											'melipayamak-otp'
										) }
										value={
											credentialUpdates.legacy_webservice
												.username
										}
										onChange={ ( value ) =>
											onLegacyCredentialChange(
												'username',
												value
											)
										}
									/>
									<TextControl
										autoComplete="new-password"
										description={ __(
											'Leave blank to keep the saved password / API key.',
											'melipayamak-otp'
										) }
										disabled={
											credentialSaving ||
											! credentialsSaveAllowed
										}
										error={ getFieldError(
											fieldErrors,
											'credential_updates.legacy_webservice.password'
										) }
										id="legacy-webservice-password"
										label={ __(
											'Password / API key',
											'melipayamak-otp'
										) }
										type="password"
										value={
											credentialUpdates.legacy_webservice
												.password
										}
										onChange={ ( value ) =>
											onLegacyCredentialChange(
												'password',
												value
											)
										}
									/>
									<CredentialProfileActions
										hasInput={
											Boolean(
												credentialUpdates
													.legacy_webservice.username
											) ||
											Boolean(
												credentialUpdates
													.legacy_webservice.password
											)
										}
										hasSavedCredentials={
											settings.credentials
												.legacy_webservice
												.username_configured ||
											settings.credentials
												.legacy_webservice
												.password_configured
										}
										profile="legacy_webservice"
										saveAllowed={ credentialsSaveAllowed }
										saving={ credentialSaving }
										stagedClear={
											clearProfiles.legacy_webservice
										}
										onCancel={ onCancelClearProfile }
										onClear={ onClearProfile }
									/>
								</SettingsCard>
							);

							if ( 'legacy-webservice' === tab.name ) {
								return legacy;
							}

							const consoleRestAuthToken = (
								<SettingsCard
									title={ __(
										'Console REST Auth Token',
										'melipayamak-otp'
									) }
								>
									<CredentialStatusLine
										configured={
											! settings.credentials.console_rest
												.auth_token_configured
										}
										label={ __(
											'Auth Token',
											'melipayamak-otp'
										) }
									/>
									<TextControl
										autoComplete="new-password"
										description={ __(
											'Leave blank to keep the saved Auth Token.',
											'melipayamak-otp'
										) }
										disabled={
											credentialSaving ||
											! credentialsSaveAllowed
										}
										error={ getFieldError(
											fieldErrors,
											'credential_updates.console_rest.auth_token'
										) }
										id="console-rest-auth-token"
										label={ __(
											'Auth Token',
											'melipayamak-otp'
										) }
										type="password"
										value={
											credentialUpdates.console_rest
												.auth_token
										}
										onChange={ onConsoleAuthTokenChange }
									/>
									<CredentialProfileActions
										hasInput={ Boolean(
											credentialUpdates.console_rest
												.auth_token
										) }
										hasSavedCredentials={
											settings.credentials.console_rest
												.auth_token_configured
										}
										profile="console_rest"
										saveAllowed={ credentialsSaveAllowed }
										saving={ credentialSaving }
										stagedClear={
											clearProfiles.console_rest
										}
										onCancel={ onCancelClearProfile }
										onClear={ onClearProfile }
									/>
								</SettingsCard>
							);

							return 'console-rest-auth-token' === tab.name ? (
								consoleRestAuthToken
							) : (
								<></>
							);
						} }
					</TabPanel>
					<p className="otp-app__field-description">
						{ __(
							'Credential values are stored in the WordPress database without encryption at rest. Saved values are never returned to the browser. No connection is attempted.',
							'melipayamak-otp'
						) }
					</p>
					{ ! credentialsSaveAllowed && (
						<div className="otp-app__error-notice" role="alert">
							{ __(
								'Credential changes are unavailable because this site is not using HTTPS and has not been verified as local development.',
								'melipayamak-otp'
							) }
						</div>
					) }
				</SettingsCard>
				<SettingsCard
					title={ __( 'OTP delivery provider', 'melipayamak-otp' ) }
					icon="send"
					wide
				>
					{ settings.credentials.auth_model !==
						'legacy_webservice' && (
						<p className="otp-app__notice" role="status">
							{ __(
								'Select the Legacy WebService authentication profile to activate this provider configuration. Console REST credentials are not used by this WebService adapter.',
								'melipayamak-otp'
							) }
						</p>
					) }
					<SelectControl
						id="provider-delivery-method"
						label={ __( 'OTP delivery method', 'melipayamak-otp' ) }
						value={ settings.provider.delivery_method }
						options={ [
							{
								value: 'unconfigured',
								label: __(
									'Not configured',
									'melipayamak-otp'
								),
							},
							{
								value: 'direct_otp',
								label: __(
									'Direct OTP WebService method',
									'melipayamak-otp'
								),
							},
							{
								value: 'pattern',
								label: __(
									'Approved pattern',
									'melipayamak-otp'
								),
							},
						] }
						onChange={ ( deliveryMethod ) =>
							updateProvider( {
								delivery_method:
									deliveryMethod as OtpSettings[ 'provider' ][ 'delivery_method' ],
							} )
						}
					/>
					{ settings.provider.delivery_method === 'direct_otp' && (
						<p className="otp-app__notice">
							{ __(
								'The direct OTP operation requires the Legacy WebService profile and a sender line. Set Sender mode to Specific line in OTP settings and enter the sender line there.',
								'melipayamak-otp'
							) }
						</p>
					) }
					{ settings.provider.delivery_method === 'pattern' && (
						<>
							<NumberControl
								id="provider-pattern-body-id"
								label={ __(
									'Approved pattern body ID',
									'melipayamak-otp'
								) }
								min={ 1 }
								max={ 2147483647 }
								value={ settings.provider.pattern_body_id }
								error={ getFieldError(
									fieldErrors,
									'provider.pattern_body_id'
								) }
								onChange={ ( patternBodyId ) =>
									updateProvider( {
										pattern_body_id: patternBodyId,
									} )
								}
							/>
							<p className="otp-app__field-description">
								{ __(
									'Add at least one OTP part. Repeated OTP parts all use the same generated code. Parts inside an argument are concatenated in order; each argument becomes one provider variable.',
									'melipayamak-otp'
								) }
							</p>
							{ settings.provider.pattern_variables.map(
								( argument, index ) => (
									<div
										className="otp-app__card"
										key={ index }
									>
										<p className="otp-app__field-label">
											{ sprintf(
												/* translators: %1$d is the one-based position of this argument in the approved pattern. */ __(
													'Pattern argument %1$d',
													'melipayamak-otp'
												),
												index + 1
											) }
										</p>
										<p className="otp-app__field-description">
											{ __(
												'Parts are concatenated in order and sent as one pattern value.',
												'melipayamak-otp'
											) }
										</p>
										{ argument.parts.map(
											( part, partIndex ) => {
												const label =
													patternVariableTypeOptions.find(
														( option ) =>
															option.value ===
															part.type
													)?.label || '';
												let control: ReactNode;
												if ( part.type === 'otp' ) {
													control = (
														<TextControl
															id={ `provider-pattern-${ index }-${ partIndex }` }
															label={ __(
																'Generated OTP code',
																'melipayamak-otp'
															) }
															value={ __(
																'Generated by the authentication service',
																'melipayamak-otp'
															) }
															onChange={ () =>
																undefined
															}
															disabled
														/>
													);
												} else if (
													part.type === 'text'
												) {
													control = (
														<>
															<TextControl
																id={ `provider-pattern-${ index }-${ partIndex }` }
																label={ __(
																	'Fixed text value',
																	'melipayamak-otp'
																) }
																value={
																	part.value
																}
																error={ getFieldError(
																	fieldErrors,
																	`provider.pattern_variables.${ index }.parts.${ partIndex }.value`
																) }
																onChange={ (
																	value
																) =>
																	updatePatternPart(
																		index,
																		partIndex,
																		{
																			value,
																		}
																	)
																}
															/>
														</>
													);
												} else if (
													part.type ===
													'user_custom_field'
												) {
													control = (
														<SelectControl
															id={ `provider-pattern-custom-${ index }-${ partIndex }` }
															label={ __(
																'Registration custom field',
																'melipayamak-otp'
															) }
															value={ part.value }
															options={ [
																{
																	value: '',
																	label: __(
																		'Choose a custom field',
																		'melipayamak-otp'
																	),
																},
																...settings.advanced.custom_fields.map(
																	(
																		field
																	) => ( {
																		value: field.key,
																		label: field.label,
																	} )
																),
															] }
															onChange={ (
																value
															) =>
																updatePatternPart(
																	index,
																	partIndex,
																	{ value }
																)
															}
														/>
													);
												} else {
													control = (
														<p className="otp-app__field-description">
															{ sprintf(
																/* translators: %s is the selected dynamic pattern variable type. */ __(
																	'%s is resolved from WordPress when the OTP is sent.',
																	'melipayamak-otp'
																),
																label
															) }
														</p>
													);
												}
												return (
													<div
														className="otp-app__field-grid"
														key={ partIndex }
													>
														<SelectControl
															id={ `provider-pattern-type-${ index }-${ partIndex }` }
															label={ sprintf(
																/* translators: %1$d is the one-based position of this part within a pattern argument. */ __(
																	'Part %1$d type',
																	'melipayamak-otp'
																),
																partIndex + 1
															) }
															value={ part.type }
															options={
																patternVariableTypeOptions
															}
															onChange={ (
																value
															) =>
																updatePatternPartType(
																	index,
																	partIndex,
																	value as PatternVariableType
																)
															}
														/>
														{ control }
														<div className="otp-app__field-actions">
															<button
																className="button"
																type="button"
																disabled={
																	partIndex ===
																	0
																}
																onClick={ () =>
																	movePatternPart(
																		index,
																		partIndex,
																		-1
																	)
																}
															>
																<AdminIcon
																	name="arrow-up"
																	size={ 14 }
																/>
																{ __(
																	'Move part up',
																	'melipayamak-otp'
																) }
															</button>
															<button
																className="button"
																type="button"
																disabled={
																	partIndex ===
																	argument
																		.parts
																		.length -
																		1
																}
																onClick={ () =>
																	movePatternPart(
																		index,
																		partIndex,
																		1
																	)
																}
															>
																<AdminIcon
																	name="arrow-down"
																	size={ 14 }
																/>
																{ __(
																	'Move part down',
																	'melipayamak-otp'
																) }
															</button>
															{ argument.parts
																.length > 1 && (
																<button
																	className="button"
																	type="button"
																	onClick={ () =>
																		removePatternPart(
																			index,
																			partIndex
																		)
																	}
																>
																	<AdminIcon
																		name="trash"
																		size={
																			14
																		}
																	/>
																	{ __(
																		'Remove part',
																		'melipayamak-otp'
																	) }
																</button>
															) }
														</div>
													</div>
												);
											}
										) }
										<div className="otp-app__field-actions">
											<button
												className="button"
												type="button"
												disabled={
													argument.parts.length >= 10
												}
												onClick={ () =>
													addPatternPart( index )
												}
											>
												<AdminIcon
													name="plus"
													size={ 14 }
												/>
												{ __(
													'Add part to this argument',
													'melipayamak-otp'
												) }
											</button>
											<button
												className="button"
												type="button"
												disabled={ index === 0 }
												onClick={ () =>
													movePatternVariable(
														index,
														-1
													)
												}
											>
												<AdminIcon
													name="arrow-up"
													size={ 14 }
												/>
												{ __(
													'Move argument up',
													'melipayamak-otp'
												) }
											</button>
											<button
												className="button"
												type="button"
												disabled={
													index ===
													patternVariablesLength - 1
												}
												onClick={ () =>
													movePatternVariable(
														index,
														1
													)
												}
											>
												<AdminIcon
													name="arrow-down"
													size={ 14 }
												/>
												{ __(
													'Move argument down',
													'melipayamak-otp'
												) }
											</button>
											<button
												className="button"
												type="button"
												onClick={ () =>
													removePatternVariable(
														index
													)
												}
											>
												<AdminIcon
													name="trash"
													size={ 14 }
												/>
												{ __(
													'Remove argument',
													'melipayamak-otp'
												) }
											</button>
										</div>
									</div>
								)
							) }
							<button
								className="button"
								disabled={ patternVariablesLength >= 10 }
								type="button"
								onClick={ addPatternVariable }
							>
								<AdminIcon name="plus" size={ 14 } />
								{ __(
									'Add pattern argument',
									'melipayamak-otp'
								) }
							</button>
							{ patternVariablesError && (
								<p
									className="otp-app__field-error"
									role="alert"
								>
									{ patternVariablesError }
								</p>
							) }
							<p className="otp-app__field-description">
								{ __(
									'Pattern delivery uses the standard REST BaseServiceNumber operation with semicolon-separated values. Keep variables in pattern order; fixed text values cannot contain semicolons.',
									'melipayamak-otp'
								) }
							</p>
						</>
					) }
				</SettingsCard>

			</>
		),
		'login-register': (
			<>
				<SettingsCard
					title={ __( 'Authentication behavior', 'melipayamak-otp' ) }
					icon="users"
				>
					<SelectControl
						id="verification-mode"
						label={ __( 'Verification method', 'melipayamak-otp' ) }
						description={ __(
							'The server enforces this mode for every authentication request.',
							'melipayamak-otp'
						) }
						value={ settings.login_register.verification_mode }
						options={ [
							{
								value: 'otp',
								label: __( 'OTP only', 'melipayamak-otp' ),
							},
							{
								value: 'password',
								label: __( 'Password only', 'melipayamak-otp' ),
							},
							{
								value: 'both',
								label: __(
									'Allow OTP or password',
									'melipayamak-otp'
								),
							},
						] }
						onChange={ ( verificationMode ) =>
							updateLogin( {
								verification_mode:
									verificationMode as OtpSettings[ 'login_register' ][ 'verification_mode' ],
							} )
						}
					/>
					<ToggleControl
						checked={ settings.login_register.registration_enabled }
						id="registration-enabled"
						label={ __(
							'Enable new account registration',
							'melipayamak-otp'
						) }
						description={ __(
							'Disabling registration leaves existing-account login available and prevents new account creation.',
							'melipayamak-otp'
						) }
						onChange={ ( registrationEnabled ) =>
							updateLogin( {
								registration_enabled: registrationEnabled,
							} )
						}
					/>
				</SettingsCard>
				<SettingsCard
					title={ __( 'Line number', 'melipayamak-otp' ) }
					icon="key-round"
				>
					<TextControl
						id="login-line-number"
						label={ __( 'Line number', 'melipayamak-otp' ) }
						value={ settings.login_register.line_number }
						onChange={ ( lineNumber ) =>
							updateLogin( { line_number: lineNumber } )
						}
					/>
				</SettingsCard>
				<SettingsCard
					title={ __( 'Login path', 'melipayamak-otp' ) }
					icon="arrow-right"
				>
					<ToggleControl
						checked={ settings.login_register.login_path_enabled }
						description={ __(
							'This option is stored only. WordPress login URLs are not changed.',
							'melipayamak-otp'
						) }
						id="login-path-enabled"
						label={ __(
							'Enable custom login path',
							'melipayamak-otp'
						) }
						onChange={ ( loginPathEnabled ) =>
							updateLogin( {
								login_path_enabled: loginPathEnabled,
							} )
						}
					/>
					{ settings.login_register.login_path_enabled && (
						<TextControl
							id="login-path"
							label={ __(
								'Custom login path',
								'melipayamak-otp'
							) }
							value={ settings.login_register.login_path }
							onChange={ ( loginPath ) =>
								updateLogin( { login_path: loginPath } )
							}
						/>
					) }
				</SettingsCard>
				<SettingsCard
					title={ __(
						'Registration and security',
						'melipayamak-otp'
					) }
					icon="shield-check"
				>
					<SelectControl
						description={ __(
							'Only roles provided by the server are available. Administrator and other unsafe roles are excluded by the server.',
							'melipayamak-otp'
						) }
						id="default-role"
						error={ getFieldError(
							fieldErrors,
							'login_register.default_role'
						) }
						label={ __(
							'Default registration role',
							'melipayamak-otp'
						) }
						options={ [
							{
								value: '',
								label: roleOptions.length
									? __(
											'Choose an eligible role',
											'melipayamak-otp'
									  )
									: __(
											'No safe roles were provided.',
											'melipayamak-otp'
									  ),
							},
							...roleOptions,
						] }
						disabled={ roleOptions.length === 0 }
						value={ selectedRole }
						onChange={ ( defaultRole ) =>
							updateLogin( { default_role: defaultRole } )
						}
					/>
					{ ! currentRoleIsAvailable && (
						<p className="otp-app__field-description" role="status">
							{ roleOptions.length
								? __(
										'The saved role is not in the current safe role list. Choose an available role to replace it.',
										'melipayamak-otp'
								  )
								: __(
										'Role choices are unavailable until the server supplies safe role options.',
										'melipayamak-otp'
								  ) }
						</p>
					) }
					<div className="otp-app__field-grid">
						<NumberControl
							error={ getFieldError(
								fieldErrors,
								'login_register.max_failed_attempts'
							) }
							id="max-failed-attempts"
							label={ __(
								'Maximum failed attempts',
								'melipayamak-otp'
							) }
							max={ 20 }
							min={ 1 }
							value={
								settings.login_register.max_failed_attempts
							}
							onChange={ ( maxFailedAttempts ) =>
								updateLogin( {
									max_failed_attempts: maxFailedAttempts,
								} )
							}
						/>
						<NumberControl
							error={ getFieldError(
								fieldErrors,
								'login_register.lockout_minutes'
							) }
							id="lockout-minutes"
							label={ __(
								'Temporary lockout duration',
								'melipayamak-otp'
							) }
							max={ 1440 }
							min={ 1 }
							unit={ __( 'minutes', 'melipayamak-otp' ) }
							value={ settings.login_register.lockout_minutes }
							onChange={ ( lockoutMinutes ) =>
								updateLogin( {
									lockout_minutes: lockoutMinutes,
								} )
							}
						/>
					</div>
				</SettingsCard>

				<SettingsCard
					title={ __( 'Custom fields', 'melipayamak-otp' ) }
					icon="users"
					wide
				>
					<p className="otp-app__field-description">
						{ __(
							'Custom fields are rendered only in registration forms and validated by the authentication service. They never appear in login forms.',
							'melipayamak-otp'
						) }
					</p>
					{ settings.advanced.custom_fields.map( ( field, index ) => (
						<fieldset className="otp-app__repeatable" key={ index }>
							<legend>
								{ __( 'Custom field', 'melipayamak-otp' ) }{ ' ' }
								{ index + 1 }
							</legend>
							<div className="otp-app__field-grid">
								<TextControl
									error={ getFieldError(
										fieldErrors,
										`advanced.custom_fields.${ index }.label`
									) }
									id={ `custom-field-${ index }-label` }
									label={ __( 'Label', 'melipayamak-otp' ) }
									value={ field.label }
									onChange={ ( label ) =>
										updateCustomField( index, { label } )
									}
								/>
								<TextControl
									error={ getFieldError(
										fieldErrors,
										`advanced.custom_fields.${ index }.key`
									) }
									id={ `custom-field-${ index }-key` }
									label={ __(
										'Machine key',
										'melipayamak-otp'
									) }
									value={ field.key }
									onChange={ ( key ) =>
										updateCustomField( index, { key } )
									}
								/>
								<SelectControl
									id={ `custom-field-${ index }-type` }
									label={ __(
										'Field type',
										'melipayamak-otp'
									) }
									options={ [
										{
											value: 'text',
											label: __(
												'Text',
												'melipayamak-otp'
											),
										},
										{
											value: 'email',
											label: __(
												'Email',
												'melipayamak-otp'
											),
										},
										{
											value: 'phone',
											label: __(
												'Phone',
												'melipayamak-otp'
											),
										},
										{
											value: 'select',
											label: __(
												'Select',
												'melipayamak-otp'
											),
										},
										{
											value: 'checkbox',
											label: __(
												'Checkbox',
												'melipayamak-otp'
											),
										},
									] }
									value={ field.type }
									onChange={ ( type ) =>
										updateCustomField( index, {
											type: type as typeof field.type,
										} )
									}
								/>
							</div>
							<ToggleControl
								checked={ field.required }
								id={ `custom-field-${ index }-required` }
								label={ __(
									'Required field',
									'melipayamak-otp'
								) }
								onChange={ ( required ) =>
									updateCustomField( index, { required } )
								}
							/>
							{ field.type === 'select' && (
								<div className="otp-app__choice-list">
									<h4>
										{ __(
											'Select choices',
											'melipayamak-otp'
										) }
									</h4>
									{ field.options.map(
										( choice, choiceIndex ) => (
											<div
												className="otp-app__choice-row"
												key={ choiceIndex }
											>
												<TextControl
													id={ `custom-field-${ index }-choice-${ choiceIndex }` }
													label={ __(
														'Choice',
														'melipayamak-otp'
													) }
													value={ choice }
													onChange={ ( value ) => {
														const options = [
															...field.options,
														];
														options[ choiceIndex ] =
															value;
														updateCustomField(
															index,
															{
																options,
															}
														);
													} }
												/>
												<button
													className="button"
													onClick={ () =>
														updateCustomField(
															index,
															{
																options:
																	field.options.filter(
																		(
																			_,
																			itemIndex
																		) =>
																			itemIndex !==
																			choiceIndex
																	),
															}
														)
													}
													type="button"
												>
													<AdminIcon
														name="trash"
														size={ 14 }
													/>
													{ __(
														'Remove choice',
														'melipayamak-otp'
													) }
												</button>
											</div>
										)
									) }
									{ fieldErrors[
										`advanced.custom_fields.${ index }.options`
									] && (
										<p
											className="otp-app__field-error"
											role="alert"
										>
											{
												fieldErrors[
													`advanced.custom_fields.${ index }.options`
												]
											}
										</p>
									) }
									<button
										className="button"
										disabled={ field.options.length >= 50 }
										onClick={ () =>
											updateCustomField( index, {
												options: [
													...field.options,
													'',
												],
											} )
										}
										type="button"
									>
										<AdminIcon name="plus" size={ 14 } />
										{ __(
											'Add choice',
											'melipayamak-otp'
										) }
									</button>
								</div>
							) }
							<button
								className="button"
								onClick={ () =>
									updateAdvanced( {
										custom_fields:
											settings.advanced.custom_fields.filter(
												( _, itemIndex ) =>
													itemIndex !== index
											),
									} )
								}
								type="button"
							>
								<AdminIcon name="trash" size={ 14 } />
								{ __( 'Remove field', 'melipayamak-otp' ) }
							</button>
						</fieldset>
					) ) }
					<button
						className="button"
						disabled={
							settings.advanced.custom_fields.length >= 20
						}
						onClick={ () =>
							updateAdvanced( {
								custom_fields: [
									...settings.advanced.custom_fields,
									{
										label: '',
										key: '',
										type: 'text',
										required: false,
										options: [],
									},
								],
							} )
						}
						type="button"
					>
						<AdminIcon name="plus" size={ 14 } />
						{ __( 'Add custom field', 'melipayamak-otp' ) }
					</button>
					{ fieldErrors[ 'advanced.custom_fields' ] && (
						<p className="otp-app__field-error" role="alert">
							{ fieldErrors[ 'advanced.custom_fields' ] }
						</p>
					) }
				</SettingsCard>
				<SettingsCard
					title={ __( 'After-login destination', 'melipayamak-otp' ) }
					icon="arrow-right"
				>
					<SelectControl
						description={ __(
							'Only local page choices supplied by WordPress are listed. No external page destinations are accepted.',
							'melipayamak-otp'
						) }
						id="redirect-page-id"
						label={ __( 'Redirect page', 'melipayamak-otp' ) }
						options={ [
							...( settings.advanced.redirect_page_id &&
							! selectedPageIsAvailable
								? [
										{
											value: '',
											label: __(
												'Saved page is not in the local page list.',
												'melipayamak-otp'
											),
										},
								  ]
								: [] ),
							{
								value: '0',
								label: __(
									'No destination',
									'melipayamak-otp'
								),
							},
							...pageOptions,
						] }
						value={ selectedPage }
						onChange={ ( redirectPageId ) =>
							updateAdvanced( {
								redirect_page_id: Number( redirectPageId ),
							} )
						}
					/>
					{ pageOptions.length === 0 && (
						<p className="otp-app__field-description" role="status">
							{ __(
								'Local page choices are unavailable until the server supplies page options.',
								'melipayamak-otp'
							) }
						</p>
					) }
				</SettingsCard>

			</>
		),
		'otp-settings': (
			<>
				<SettingsCard
					title={ __(
						'Code timing and security',
						'melipayamak-otp'
					) }
					icon="shield-check"
				>
					<div className="otp-app__field-grid">
						<NumberControl
							error={ getFieldError( fieldErrors, 'otp.length' ) }
							id="otp-length"
							label={ __( 'OTP length', 'melipayamak-otp' ) }
							max={ 8 }
							min={ 4 }
							unit={ __( 'digits', 'melipayamak-otp' ) }
							value={ settings.otp.length }
							onChange={ ( length ) => updateOtp( { length } ) }
						/>
						<NumberControl
							error={ getFieldError(
								fieldErrors,
								'otp.expiry_seconds'
							) }
							id="otp-expiry"
							label={ __( 'OTP expiry', 'melipayamak-otp' ) }
							max={ 3600 }
							min={ 30 }
							unit={ __( 'seconds', 'melipayamak-otp' ) }
							value={ settings.otp.expiry_seconds }
							onChange={ ( expirySeconds ) =>
								updateOtp( { expiry_seconds: expirySeconds } )
							}
						/>
						<NumberControl
							error={ getFieldError(
								fieldErrors,
								'otp.resend_delay_seconds'
							) }
							id="otp-resend-delay"
							label={ __( 'Resend delay', 'melipayamak-otp' ) }
							max={ 600 }
							min={ 1 }
							unit={ __( 'seconds', 'melipayamak-otp' ) }
							value={ settings.otp.resend_delay_seconds }
							onChange={ ( resendDelaySeconds ) =>
								updateOtp( {
									resend_delay_seconds: resendDelaySeconds,
								} )
							}
						/>
					</div>
				</SettingsCard>
				<SenderControls
					errorFor={ ( name ) => getFieldError( fieldErrors, name ) }
					idPrefix="otp"
					senderLine={ settings.otp.sender_line }
					senderMode={ settings.otp.sender_mode }
					smartBackupLines={ settings.otp.smart_backup_lines }
					onLineChange={ ( senderLine ) =>
						updateOtp( { sender_line: senderLine } )
					}
					onModeChange={ setSenderMode }
					onSmartLineChange={ ( index, value ) => {
						const lines = [
							...settings.otp.smart_backup_lines,
						] as [ string, string, string ];
						lines[ index ] = value;
						updateOtp( { smart_backup_lines: lines } );
					} }
				/>
				<SettingsCard
					title={ __( 'Message routing options', 'melipayamak-otp' ) }
					icon="sliders-horizontal"
				>
					<ToggleControl
						checked={ settings.general.send_voice_logic }
						description={ __(
							'Stored for future configuration only; it does not send voice messages.',
							'melipayamak-otp'
						) }
						id="send-voice-logic"
						label={ __( 'SendVoiceLogic', 'melipayamak-otp' ) }
						onChange={ ( checked ) =>
							updateGeneral( { send_voice_logic: checked } )
						}
					/>
					<ToggleControl
						checked={ settings.general.smart_sms_logic }
						description={ __(
							'Stored for future configuration only; provider behavior is not active.',
							'melipayamak-otp'
						) }
						id="smart-sms-logic"
						label={ __( 'SmartSMSLogic', 'melipayamak-otp' ) }
						onChange={ ( checked ) =>
							updateGeneral( { smart_sms_logic: checked } )
						}
					/>
				</SettingsCard>
				<SettingsCard
					title={ __( 'Fallback methods', 'melipayamak-otp' ) }
					icon="send"
				>
					<ToggleControl
						checked={
							settings.login_register.fallback_bale_enabled
						}
						description={ __(
							'Stored only. No Bale Bot connection or message is activated.',
							'melipayamak-otp'
						) }
						id="fallback-bale"
						label={ __( 'Bale Bot fallback', 'melipayamak-otp' ) }
						onChange={ ( fallbackBaleEnabled ) =>
							updateLogin( {
								fallback_bale_enabled: fallbackBaleEnabled,
							} )
						}
					/>
					<ToggleControl
						checked={
							settings.login_register.fallback_voice_enabled
						}
						description={ __(
							'Stored only. Voice delivery is not activated.',
							'melipayamak-otp'
						) }
						id="fallback-voice"
						label={ __( 'Voice OTP fallback', 'melipayamak-otp' ) }
						onChange={ ( fallbackVoiceEnabled ) =>
							updateLogin( {
								fallback_voice_enabled: fallbackVoiceEnabled,
							} )
						}
					/>
				</SettingsCard>

			</>
		),
		styles: (
			<>
				<SettingsCard
					title={ __( 'Template and branding', 'melipayamak-otp' ) }
					icon="palette"
					wide
				>
					<SelectControl
						id="authentication-template"
						label={ __(
							'Authentication template',
							'melipayamak-otp'
						) }
						value={ settings.login_register.template_id }
						options={ [
							{
								value: 'basic',
								label: __( 'Basic', 'melipayamak-otp' ),
							},
							{
								value: 'digikala',
								label: __(
									'Digikala-inspired',
									'melipayamak-otp'
								),
							},
							{
								value: 'snapp',
								label: __(
									'Snapp-inspired',
									'melipayamak-otp'
								),
							},
							{
								value: 'tapsi',
								label: __(
									'Tapsi-inspired',
									'melipayamak-otp'
								),
							},
						] }
						onChange={ ( templateId ) =>
							updateLogin( {
								template_id:
									templateId as OtpSettings[ 'login_register' ][ 'template_id' ],
							} )
						}
					/>
					<ToggleControl
						checked={ settings.styles.logo_enabled }
						description={ __(
							'Used as the site-wide default. A block or shortcode can override visibility for its own instance.',
							'melipayamak-otp'
						) }
						id="logo-enabled"
						label={ __(
							'Show logo by default',
							'melipayamak-otp'
						) }
						onChange={ ( logoEnabled ) =>
							updateStyles( { logo_enabled: logoEnabled } )
						}
					/>
					<MediaPickerControl
						attachmentId={ settings.styles.logo_attachment_id }
						description={ __(
							'Choose a local Media Library image. A per-instance logo ID overrides this site-wide image.',
							'melipayamak-otp'
						) }
						id="logo-attachment"
						label={ __( 'Default logo image', 'melipayamak-otp' ) }
						onChange={ ( logoAttachmentId ) =>
							updateStyles( {
								logo_attachment_id: logoAttachmentId,
							} )
						}
					/>
					<ToggleControl
						checked={ settings.styles.copyright_enabled }
						description={ __(
							'Used as the site-wide default. A block or shortcode can override visibility for its own instance.',
							'melipayamak-otp'
						) }
						id="copyright-enabled"
						label={ __(
							'Show copyright by default',
							'melipayamak-otp'
						) }
						onChange={ ( copyrightEnabled ) =>
							updateStyles( {
								copyright_enabled: copyrightEnabled,
							} )
						}
					/>
					<TextControl
						id="copyright-text"
						label={ __(
							'Default copyright text',
							'melipayamak-otp'
						) }
						value={ settings.styles.copyright_text }
						description={ __(
							'Plain text only, up to 250 characters. A non-empty per-instance copyright_text overrides this value.',
							'melipayamak-otp'
						) }
						onChange={ ( copyrightText ) =>
							updateStyles( { copyright_text: copyrightText } )
						}
					/>
				</SettingsCard>
				<SettingsCard
					title={ __( 'Default colors', 'melipayamak-otp' ) }
					icon="palette"
				>
					<p className="otp-app__field-description">
						{ __(
							'Enter a three- or six-digit hexadecimal color. Leave a field empty to use the selected template color. Explicit block or shortcode colors override these defaults.',
							'melipayamak-otp'
						) }
					</p>
					<TextControl
						id="style-background-color"
						label={ __( 'Background color', 'melipayamak-otp' ) }
						value={ settings.styles.background_color }
						onChange={ ( backgroundColor ) =>
							updateStyles( {
								background_color: backgroundColor,
							} )
						}
						error={ getFieldError(
							fieldErrors,
							'styles.background_color'
						) }
					/>
					<TextControl
						id="style-text-color"
						label={ __( 'Text color', 'melipayamak-otp' ) }
						value={ settings.styles.text_color }
						onChange={ ( textColor ) =>
							updateStyles( { text_color: textColor } )
						}
						error={ getFieldError(
							fieldErrors,
							'styles.text_color'
						) }
					/>
					<TextControl
						id="style-accent-color"
						label={ __(
							'Accent and button color',
							'melipayamak-otp'
						) }
						value={ settings.styles.accent_color }
						onChange={ ( accentColor ) =>
							updateStyles( { accent_color: accentColor } )
						}
						error={ getFieldError(
							fieldErrors,
							'styles.accent_color'
						) }
					/>
					<TextControl
						id="style-border-color"
						label={ __(
							'Field and border color',
							'melipayamak-otp'
						) }
						value={ settings.styles.border_color }
						onChange={ ( borderColor ) =>
							updateStyles( { border_color: borderColor } )
						}
						error={ getFieldError(
							fieldErrors,
							'styles.border_color'
						) }
					/>
				</SettingsCard>
				<SettingsCard
					title={ __(
						'Default layout and typography',
						'melipayamak-otp'
					) }
					icon="type"
				>
					<NumberControl
						id="style-border-radius"
						label={ __( 'Border radius', 'melipayamak-otp' ) }
						value={ settings.styles.border_radius }
						min={ -1 }
						max={ 40 }
						unit="px"
						description={ __(
							'Use -1 to inherit the selected template radius; otherwise enter 0–40 pixels.',
							'melipayamak-otp'
						) }
						error={ getFieldError(
							fieldErrors,
							'styles.border_radius'
						) }
						onChange={ ( borderRadius ) =>
							updateStyles( { border_radius: borderRadius } )
						}
					/>
					<NumberControl
						id="style-content-width"
						label={ __( 'Form width', 'melipayamak-otp' ) }
						value={ settings.styles.content_width }
						min={ 0 }
						max={ 1000 }
						unit="px"
						description={ __(
							'Use 0 for the template width or 280–1000 pixels. The frontend remains capped by its container width.',
							'melipayamak-otp'
						) }
						error={ getFieldError(
							fieldErrors,
							'styles.content_width'
						) }
						onChange={ ( contentWidth ) =>
							updateStyles( { content_width: contentWidth } )
						}
					/>
					<NumberControl
						id="style-spacing"
						label={ __( 'Field spacing', 'melipayamak-otp' ) }
						value={ settings.styles.spacing }
						min={ 8 }
						max={ 48 }
						unit="px"
						error={ getFieldError( fieldErrors, 'styles.spacing' ) }
						onChange={ ( spacing ) => updateStyles( { spacing } ) }
					/>
					<NumberControl
						id="style-font-size"
						label={ __( 'Base font size', 'melipayamak-otp' ) }
						value={ settings.styles.font_size }
						min={ 12 }
						max={ 24 }
						unit="px"
						error={ getFieldError(
							fieldErrors,
							'styles.font_size'
						) }
						onChange={ ( fontSize ) =>
							updateStyles( { font_size: fontSize } )
						}
					/>
					<SelectControl
						id="style-alignment"
						label={ __( 'Form alignment', 'melipayamak-otp' ) }
						value={ settings.styles.alignment }
						options={ [
							{
								value: 'left',
								label: __( 'Left', 'melipayamak-otp' ),
							},
							{
								value: 'center',
								label: __( 'Center', 'melipayamak-otp' ),
							},
							{
								value: 'right',
								label: __( 'Right', 'melipayamak-otp' ),
							},
						] }
						onChange={ ( alignment ) =>
							updateStyles( {
								alignment:
									alignment as OtpSettings[ 'styles' ][ 'alignment' ],
							} )
						}
					/>
				</SettingsCard>
			</>
		),
		woocommerce: (
			<SettingsCard
				title={ __( 'WooCommerce settings', 'melipayamak-otp' ) }
				icon="shopping-bag"
				wide
			>
				<p className="otp-app__field-description">
					{ __(
						'These preferences are stored only. No WooCommerce hooks or checkout behavior are active.',
						'melipayamak-otp'
					) }
				</p>
				<ToggleControl
					checked={ settings.woocommerce.checkout_enabled }
					id="woocommerce-checkout-enabled"
					label={ __(
						'Change WooCommerce checkout behavior',
						'melipayamak-otp'
					) }
					onChange={ ( checkoutEnabled ) =>
						updateWooCommerce( {
							checkout_enabled: checkoutEnabled,
						} )
					}
				/>
				<ToggleControl
					checked={ settings.woocommerce.billing_phone_compatibility }
					id="billing-phone-compatibility"
					label={ __(
						'Billing phone metadata compatibility',
						'melipayamak-otp'
					) }
					onChange={ ( billingPhoneCompatibility ) =>
						updateWooCommerce( {
							billing_phone_compatibility:
								billingPhoneCompatibility,
						} )
					}
				/>
				<ToggleControl
					checked={ settings.woocommerce.force_login_before_checkout }
					id="force-login-before-checkout"
					label={ __(
						'Require login before checkout',
						'melipayamak-otp'
					) }
					onChange={ ( forceLoginBeforeCheckout ) =>
						updateWooCommerce( {
							force_login_before_checkout:
								forceLoginBeforeCheckout,
						} )
					}
				/>
			</SettingsCard>
		),
		logs: (
			<SettingsCard
				title={ __( 'Operational logging', 'melipayamak-otp' ) }
				icon="scroll-text"
				wide
			>
				<ToggleControl
					checked={ settings.logs.error_reports_enabled }
					description={ __(
						'Enables local operational events with allowlisted fields only. Phone numbers, OTPs, passwords, credentials, tokens, and URLs are never logged; no remote reporting is enabled.',
						'melipayamak-otp'
					) }
					id="error-reports-enabled"
					label={ __(
						'Enable privacy-safe operational logs',
						'melipayamak-otp'
					) }
					onChange={ ( errorReportsEnabled ) =>
						updateLogs( {
							error_reports_enabled: errorReportsEnabled,
						} )
					}
				/>
			</SettingsCard>
		),
		test: (
			<SettingsCard
				title={ __( 'Test OTP delivery', 'melipayamak-otp' ) }
				icon="send"
				wide
			>
				<p className="otp-app__notice">
					{ __(
						'Sending a test code contacts the SMS provider and may incur message charges. Save provider settings first and use a number you control.',
						'melipayamak-otp'
					) }
				</p>
				<TextControl
					id="test-recipient"
					label={ __( 'Recipient phone number', 'melipayamak-otp' ) }
					type="tel"
					value={ testRecipient }
					description={ __(
						'Enter an Iranian mobile number, for example 09121234567.',
						'melipayamak-otp'
					) }
					onChange={ setTestRecipient }
				/>
				{ ! providerTestReady && (
					<p className="otp-app__notice" role="status">
						{ __(
							'Configure the Legacy WebService credentials and a valid delivery method before sending a test code.',
							'melipayamak-otp'
						) }
					</p>
				) }
				<button
					className="button button-primary"
					disabled={
						! providerTestReady ||
						testSending ||
						! testRecipient.trim()
					}
					onClick={ () => void sendTestCode() }
					type="button"
				>
					<AdminIcon name="send" size={ 15 } />
					{ testSending
						? __( 'Sending…', 'melipayamak-otp' )
						: __( 'Send test code', 'melipayamak-otp' ) }
				</button>
				{ testFeedback && (
					<p className="otp-app__notice" role="status">
						{ testFeedback }
					</p>
				) }
			</SettingsCard>
		),
		advanced: (
			<>

				<SettingsCard
					title={ __( 'Webhook', 'melipayamak-otp' ) }
					icon="sliders-horizontal"
					wide
				>
					<ToggleControl
						checked={ settings.advanced.webhook_enabled }
						description={ __(
							'Stored only. No webhook requests are made.',
							'melipayamak-otp'
						) }
						id="webhook-enabled"
						label={ __( 'Enable webhook', 'melipayamak-otp' ) }
						onChange={ ( webhookEnabled ) =>
							updateAdvanced( {
								webhook_enabled: webhookEnabled,
							} )
						}
					/>
					<TextControl
						error={ getFieldError(
							fieldErrors,
							'advanced.webhook_url'
						) }
						id="webhook-url"
						label={ __( 'Webhook URL', 'melipayamak-otp' ) }
						type="url"
						value={ settings.advanced.webhook_url }
						onChange={ ( webhookUrl ) =>
							updateAdvanced( { webhook_url: webhookUrl } )
						}
					/>
				</SettingsCard>

			</>
		),
	};

	return (
		<>
			{ TAB_DEFINITIONS.map( ( tab ) => (
				<section
					aria-labelledby={ `otp-tab-${ tab.id }` }
					className="otp-app__panel"
					hidden={ activeTabId !== tab.id }
					id={ `otp-panel-${ tab.id }` }
					key={ tab.id }
					role="tabpanel"
					tabIndex={ 0 }
				>
					<div className="otp-app__panel-heading">
						<div className="otp-app__panel-title">
							<h2>
								<AdminIcon name={ tab.icon } size={ 22 } />
								{ tab.label }
							</h2>
							<p>{ tab.description }</p>
						</div>
						<div className="otp-app__panel-actions">
							<button
								className="button"
								disabled={
									tab.id === 'dashboard' || tab.id === 'test'
								}
								onClick={ onResetTab }
								type="button"
							>
								<AdminIcon name="rotate-ccw" size={ 15 } />
								{ __( 'Reset this tab', 'melipayamak-otp' ) }
							</button>
							<button
								className="button"
								onClick={ onResetAll }
								type="button"
							>
								<AdminIcon name="rotate-ccw" size={ 15 } />
								{ __( 'Reset all', 'melipayamak-otp' ) }
							</button>
						</div>
					</div>
					<div className="otp-app__panel-content">
						{ panels[ tab.id ] }
					</div>
				</section>
			) ) }
		</>
	);
}

function SenderControls( {
	idPrefix,
	senderMode,
	senderLine,
	smartBackupLines,
	errorFor,
	onModeChange,
	onLineChange,
	onSmartLineChange,
}: {
	idPrefix: string;
	senderMode: SenderMode;
	senderLine: string;
	smartBackupLines: [ string, string, string ];
	errorFor: ( name: string ) => string | undefined;
	onModeChange: ( value: string ) => void;
	onLineChange: ( value: string ) => void;
	onSmartLineChange: ( index: 0 | 1 | 2, value: string ) => void;
} ) {
	return (
		<SettingsCard
			title={ __( 'Sender settings', 'melipayamak-otp' ) }
			icon="send"
		>
			<SelectControl
				id={ `${ idPrefix }-sender-mode` }
				label={ __( 'Sender mode', 'melipayamak-otp' ) }
				options={ senderModeOptions }
				value={ senderMode }
				onChange={ onModeChange }
			/>
			{ senderMode === 'specific' && (
				<TextControl
					error={ errorFor( 'otp.sender_line' ) }
					id={ `${ idPrefix }-sender-line` }
					label={ __( 'Sender line', 'melipayamak-otp' ) }
					value={ senderLine }
					onChange={ onLineChange }
				/>
			) }
			{ senderMode === 'smart' && (
				<div className="otp-app__field-grid">
					{ smartBackupLines.map( ( line, index ) => (
						<TextControl
							error={ errorFor(
								`otp.smart_backup_lines.${ index }`
							) }
							id={ `${ idPrefix }-smart-backup-line-${
								index + 1
							}` }
							key={ index }
							label={ backupLineLabels[ index ] ?? '' }
							value={ line }
							onChange={ ( value ) =>
								onSmartLineChange( index as 0 | 1 | 2, value )
							}
						/>
					) ) }
				</div>
			) }
			{ senderMode === 'unconfigured' && (
				<p className="otp-app__field-description">
					{ __(
						'Choose a sender mode when you are ready to configure a line. No provider connection is attempted.',
						'melipayamak-otp'
					) }
				</p>
			) }
		</SettingsCard>
	);
}
