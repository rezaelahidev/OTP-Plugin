/**
 * External dependencies
 */
import { __, sprintf } from '@wordpress/i18n';
import type { ReactNode } from 'react';
import {
	useEffect,
	useLayoutEffect,
	useRef,
	useState,
} from '@wordpress/element';
import { RadioControl } from '@wordpress/components';

/**
 * Internal dependencies
 */
import { isValidPatternText } from '../settings';
import {
	getDashboardConnectionCopy,
	isDashboardAccountOverviewSnapshot,
	type DashboardAccountOverviewSnapshot,
	type DashboardMetricStatus,
} from '../dashboardConnection';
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
	ColorPickerControl,
	NumberControl,
	RadioChoiceControl,
	RepeatableFieldset,
	SelectControl,
	SettingsCard,
	TextControl,
	ToggleControl,
} from './SettingsControls';
import { getFieldError } from './helpers';
import { LogsPanel } from './LogsPanel';

type ProviderDescriptionListProps = {
	description: string;
	className?: string;
};

function ProviderDescriptionList( {
	description,
	className = '',
}: ProviderDescriptionListProps ) {
	const items = description
		.split( /(?<=\.)\s+/ )
		.map( ( item ) => item.trim() )
		.filter( Boolean );

	return (
		<ul className={ `otp-app__description-list ${ className }`.trim() }>
			{ items.map( ( item, index ) => (
				<li key={ index }>{ item }</li>
			) ) }
		</ul>
	);
}

function getSmsDeliveryDescription( settings: OtpSettings ): string {
	if ( settings.otp.sender_mode === 'unconfigured' ) {
		return __(
			'First configure an SMS sender method above.',
			'melipayamak-otp'
		);
	}
	if ( settings.credentials.auth_model !== 'legacy_webservice' ) {
		return __(
			'Select the Legacy WebService profile above before enabling SMS delivery.',
			'melipayamak-otp'
		);
	}
	if (
		! settings.credentials.legacy_webservice.username_configured ||
		! settings.credentials.legacy_webservice.password_configured
	) {
		return __(
			'Save both Legacy WebService username and password before enabling SMS delivery.',
			'melipayamak-otp'
		);
	}
	return __(
		'Visitors can request their code by text message.',
		'melipayamak-otp'
	);
}

function getVoiceDeliveryDescription( settings: OtpSettings ): string {
	if ( settings.credentials.auth_model !== 'legacy_webservice' ) {
		return __(
			'Select the Legacy WebService profile above to enable voice calls.',
			'melipayamak-otp'
		);
	}
	if (
		! settings.credentials.legacy_webservice.username_configured ||
		! settings.credentials.legacy_webservice.password_configured
	) {
		return __(
			'Save both Legacy WebService username and password before enabling voice delivery.',
			'melipayamak-otp'
		);
	}
	return __(
		'Visitors can receive their code in an automated voice call.',
		'melipayamak-otp'
	);
}

type SectionPanelsProps = {
	activeTabId: string;
	settings: OtpSettings;
	fieldErrors: Record< string, string >;
	roleOptions: AdminOption[];
	pageOptions: AdminOption[];
	credentialUpdates: CredentialUpdates;
	credentialsSaveAllowed: boolean;
	credentialSaving: boolean;
	onChange: ( settings: OtpSettings ) => void;
	onLegacyCredentialChange: (
		field: keyof CredentialUpdates[ 'legacy_webservice' ],
		value: string
	) => void;
	onConsoleAuthTokenChange: ( value: string ) => void;
};

type TemplatePreviewOption = {
	value: OtpSettings[ 'login_register' ][ 'template_id' ];
	label: string;
};

const authenticationTemplateOptions: TemplatePreviewOption[] = [
	{ value: 'basic', label: __( 'Basic', 'melipayamak-otp' ) },
	{
		value: 'digikala',
		label: __( 'Digikala-inspired', 'melipayamak-otp' ),
	},
	{ value: 'snapp', label: __( 'Snapp-inspired', 'melipayamak-otp' ) },
	{ value: 'tapsi', label: __( 'Tapsi-inspired', 'melipayamak-otp' ) },
	{
		value: 'occasion',
		label: __( 'Occasion-based (Yalda)', 'melipayamak-otp' ),
	},
];

/**
 * Compact, presentation-only previews communicate each template's visual
 * direction without duplicating the frontend form markup or behavior.
 * @param root0
 * @param root0.value
 * @param root0.onChange
 */
function AuthenticationTemplateSelector( {
	value,
	onChange,
}: {
	value: OtpSettings[ 'login_register' ][ 'template_id' ];
	onChange: (
		value: OtpSettings[ 'login_register' ][ 'template_id' ]
	) => void;
} ) {
	return (
		<fieldset
			aria-label={ __( 'Authentication template', 'melipayamak-otp' ) }
			className="otp-app__template-selector"
			id="authentication-template"
		>
			<legend className="otp-app__field-label">
				{ __( 'Authentication template', 'melipayamak-otp' ) }
			</legend>
			<div className="otp-app__template-grid">
				{ authenticationTemplateOptions.map( ( option ) => (
					<div
						className="otp-app__template-choice"
						key={ option.value }
					>
						<input
							checked={ value === option.value }
							className="otp-app__template-radio"
							id={ `authentication-template-${ option.value }` }
							name="authentication-template"
							onChange={ () => onChange( option.value ) }
							type="radio"
							value={ option.value }
						/>
						<label
							className="otp-app__template-card"
							htmlFor={ `authentication-template-${ option.value }` }
						>
							<span
								aria-hidden="true"
								className={ `otp-app__template-preview otp-app__template-preview--${ option.value }` }
							>
								<span className="otp-app__template-preview-brand">
									<span className="otp-app__template-preview-mark" />
									<span className="otp-app__template-preview-name" />
								</span>
								<span className="otp-app__template-preview-heading" />
								<span className="otp-app__template-preview-field" />
								<span className="otp-app__template-preview-action" />
								<span className="otp-app__template-preview-footer" />
							</span>
							<span className="otp-app__template-card-label">
								{ option.label }
							</span>
						</label>
					</div>
				) ) }
			</div>
		</fieldset>
	);
}

const senderModeOptions = [
	{ value: 'unconfigured', label: __( 'Not configured', 'melipayamak-otp' ) },
	{
		value: 'default',
		label: __( 'Default', 'melipayamak-otp' ),
	},
	{ value: 'specific', label: __( 'Dedicated line', 'melipayamak-otp' ) },
	{
		value: 'service',
		label: __( 'Service or shared line', 'melipayamak-otp' ),
	},
	{
		value: 'smart',
		label: __( 'Smart with backup lines', 'melipayamak-otp' ),
	},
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
	__( 'Sender line', 'melipayamak-otp' ),
	__( 'Backup line 1', 'melipayamak-otp' ),
	__( 'Backup line 2', 'melipayamak-otp' ),
];

type DashboardAccountOverviewCardsProps = {
	active: boolean;
};

function DashboardAccountOverviewCards( {
	active,
}: DashboardAccountOverviewCardsProps ) {
	const bootstrap = window.melipayamakOtpAdmin?.bootstrap;
	const [ snapshot, setSnapshot ] =
		useState< DashboardAccountOverviewSnapshot | null >( null );
	const [ loading, setLoading ] = useState( active );
	const [ loadError, setLoadError ] = useState( false );
	const [ refreshing, setRefreshing ] = useState( false );
	const [ retryCount, setRetryCount ] = useState( 0 );

	useEffect( () => {
		if ( ! active ) {
			return;
		}

		const accountOverviewUrl = bootstrap?.accountOverviewUrl;
		const nonce = bootstrap?.nonce;
		let cancelled = false;
		setLoading( true );

		async function loadOverview(): Promise< void > {
			if ( ! accountOverviewUrl || ! nonce ) {
				setLoadError( true );
				setLoading( false );
				return;
			}

			setLoadError( false );
			try {
				const response = await window.fetch( accountOverviewUrl, {
					method: 'GET',
					cache: 'no-store',
					credentials: 'same-origin',
					headers: { 'X-WP-Nonce': nonce },
				} );
				let responseData: unknown;
				try {
					responseData = await response.json();
				} catch {
					responseData = null;
				}

				if (
					! response.ok ||
					! isDashboardAccountOverviewSnapshot( responseData )
				) {
					throw new Error( 'Invalid account overview response.' );
				}

				if ( ! cancelled ) {
					setSnapshot( responseData );
				}
			} catch {
				if ( ! cancelled ) {
					setLoadError( true );
				}
			} finally {
				if ( ! cancelled ) {
					setLoading( false );
				}
			}
		}

		void loadOverview();
		return () => {
			cancelled = true;
		};
	}, [
		active,
		bootstrap?.accountOverviewUrl,
		bootstrap?.nonce,
		retryCount,
	] );

	async function refreshOverview(): Promise< void > {
		const refreshUrl = bootstrap?.accountOverviewRefreshUrl;
		const nonce = bootstrap?.nonce;
		if ( ! refreshUrl || ! nonce ) {
			setLoadError( true );
			return;
		}

		setRefreshing( true );
		setLoadError( false );
		try {
			const response = await window.fetch( refreshUrl, {
				method: 'POST',
				cache: 'no-store',
				credentials: 'same-origin',
				headers: { 'X-WP-Nonce': nonce },
			} );
			let responseData: unknown;
			try {
				responseData = await response.json();
			} catch {
				responseData = null;
			}

			if (
				! response.ok ||
				! isDashboardAccountOverviewSnapshot( responseData )
			) {
				throw new Error( 'Invalid account overview response.' );
			}
			setSnapshot( responseData );
		} catch {
			setLoadError( true );
		} finally {
			setRefreshing( false );
		}
	}

	const statusCopy = snapshot
		? getDashboardConnectionCopy( snapshot.connection.status )
		: null;
	const dashboardLocale = bootstrap?.locale?.replace( /_/g, '-' );
	const numberFormatter = new Intl.NumberFormat( dashboardLocale );

	function formatCreditAmount( amount: string ): string {
		const [ integerPart, fractionPart ] = amount.split( '.' );
		const formattedInteger = numberFormatter.format(
			BigInt( integerPart )
		);

		if ( ! fractionPart ) {
			return formattedInteger;
		}

		const decimalSeparator =
			numberFormatter
				.formatToParts( 1.1 )
				.find( ( part ) => part.type === 'decimal' )?.value ?? '.';
		const localizedFraction = fractionPart
			.split( '' )
			.map( ( digit ) =>
				new Intl.NumberFormat( dashboardLocale, {
					useGrouping: false,
					maximumFractionDigits: 0,
				} ).format( Number( digit ) )
			)
			.join( '' );

		return formattedInteger + decimalSeparator + localizedFraction;
	}

	function renderMetricValue(
		status: DashboardMetricStatus,
		count: number | null
	): string {
		if ( status === 'available' && count !== null ) {
			return numberFormatter.format( count );
		}

		return status === 'error'
			? __( 'Could not verify', 'melipayamak-otp' )
			: __( 'Unavailable', 'melipayamak-otp' );
	}

	function getMetricDescription(
		status: DashboardMetricStatus | undefined,
		unavailableMessage: string,
		availableMessage: string = __(
			'The count below is reported by the provider.',
			'melipayamak-otp'
		)
	): string {
		if ( loadError ) {
			return __(
				'We could not load your account information. Please try again.',
				'melipayamak-otp'
			);
		}

		if ( status === 'error' ) {
			return __(
				'We could not confirm this information with MeliPayamak. Please try again.',
				'melipayamak-otp'
			);
		}

		if ( status === 'available' ) {
			return availableMessage;
		}

		return unavailableMessage;
	}

	return (
		<>
			<SettingsCard>
				<div className="otp-divider">
					<span className="otp-divider__label">
						{ __( 'MeliPayamak connection', 'melipayamak-otp' ) }
					</span>
					{ loading && (
						<p
							className="otp-app__status-value"
							role="status"
							aria-live="polite"
						>
							{ __(
								'Loading connection status…',
								'melipayamak-otp'
							) }
						</p>
					) }
					{ ! loading && loadError && (
						<div
							role="alert"
							className="otp-app__connection-message is-error"
						>
							<strong>
								{ __(
									'Could not load status',
									'melipayamak-otp'
								) }
							</strong>
							<p>
								{ __(
									'We could not load your account information. Please try again.',
									'melipayamak-otp'
								) }
							</p>
							<button
								className="button button-secondary"
								type="button"
								onClick={ () =>
									setRetryCount( ( count ) => count + 1 )
								}
							>
								{ __( 'Try again', 'melipayamak-otp' ) }
							</button>
						</div>
					) }
					{ ! loading && ! loadError && snapshot && statusCopy && (
						<div
							className={
								'otp-app__connection-message is-' +
								snapshot.connection.status
							}
						>
							<p
								className="otp-app__status-value"
								role="status"
								aria-live="polite"
							>
								{ statusCopy.label }
							</p>
							<p className="otp-app__field-description">
								{ statusCopy.description }
							</p>
							{ snapshot.stale && (
								<p
									className="otp-app__connection-stale"
									role="status"
								>
									{ __(
										'The latest update was not successful. The last saved account information is shown instead.',
										'melipayamak-otp'
									) }
								</p>
							) }
						</div>
					) }
					{ ! loading && ! loadError && ! snapshot && (
						<p
							className="otp-app__status-value"
							role="status"
							aria-live="polite"
						>
							{ __(
								'Connection status has not been loaded.',
								'melipayamak-otp'
							) }
						</p>
					) }
					<div>
						<a
							className="button button-secondary otp-app__connection-settings warning"
							href="#general"
						>
							{ __(
								'Open MeliPayamak settings',
								'melipayamak-otp'
							) }
						</a>
						<button
							className="button button-secondary"
							disabled={ loading || refreshing }
							onClick={ () => void refreshOverview() }
							type="button"
						>
							{ refreshing
								? __(
										'Updating account information…',
										'melipayamak-otp'
								  )
								: __(
										'Update account information',
										'melipayamak-otp'
								  ) }
						</button>
					</div>
				</div>
			</SettingsCard>
			<SettingsCard>
				<div className="otp-divider">
					<span className="otp-divider__label">
						{ __( 'Dedicated sender numbers', 'melipayamak-otp' ) }
					</span>
					{ loading && (
						<p
							className="otp-app__status-value"
							role="status"
							aria-live="polite"
						>
							{ __( 'Loading…', 'melipayamak-otp' ) }
						</p>
					) }
					{ ! loading &&
						( loadError ||
							! snapshot ||
							snapshot.dedicated_lines.status !==
								'available' ) && (
							<p
								className="otp-app__status-value"
								role="status"
								aria-live="polite"
							>
								{ snapshot?.dedicated_lines.status === 'error'
									? __(
											'Could not verify',
											'melipayamak-otp'
									  )
									: __( 'Unavailable', 'melipayamak-otp' ) }
							</p>
						) }
					{ ! loading &&
						snapshot?.dedicated_lines.status === 'available' &&
						( snapshot.dedicated_lines.items.length > 0 ? (
							<ul
								className="otp-app__description-list"
								role="status"
								aria-live="polite"
							>
								{ snapshot.dedicated_lines.items.map(
									( line ) => (
										<li key={ line }>
											<bdi dir="ltr">{ line }</bdi>
										</li>
									)
								) }
							</ul>
						) : (
							<p
								className="otp-app__field-description"
								role="status"
								aria-live="polite"
							>
								{ __(
									'No dedicated sender numbers are registered for this account.',
									'melipayamak-otp'
								) }
							</p>
						) ) }
					<p className="otp-app__field-description">
						{ getMetricDescription(
							snapshot?.dedicated_lines.status,
							__(
								'The list of dedicated sender numbers is not available right now.',
								'melipayamak-otp'
							),
							__(
								'Dedicated sender numbers registered for your MeliPayamak account are shown here.',
								'melipayamak-otp'
							)
						) }
					</p>
					{ snapshot?.stale && ! loading && (
						<p className="otp-app__connection-stale" role="status">
							{ __(
								'The latest update was not successful. The last saved account information is shown instead.',
								'melipayamak-otp'
							) }
						</p>
					) }
				</div>
			</SettingsCard>
			<SettingsCard>
				<div className="otp-divider">
					<span className="otp-divider__label">
						{ __( 'SMS messages sent today', 'melipayamak-otp' ) }
					</span>
					<p
						className="otp-app__status-value"
						role="status"
						aria-live="polite"
					>
						{ loading && __( 'Loading…', 'melipayamak-otp' ) }
						{ ! loading &&
							( loadError || ! snapshot ) &&
							__( 'Unavailable', 'melipayamak-otp' ) }
						{ ! loading &&
							! loadError &&
							snapshot &&
							renderMetricValue(
								snapshot.today_sent.status,
								snapshot.today_sent.count
							) }
					</p>
					<p className="otp-app__field-description">
						{ getMetricDescription(
							snapshot?.today_sent.status,
							__(
								"Today's sent-message count is not available right now.",
								'melipayamak-otp'
							),
							__(
								'The number of SMS messages sent today from your MeliPayamak account.',
								'melipayamak-otp'
							)
						) }
					</p>
					{ snapshot?.stale && ! loading && (
						<p className="otp-app__connection-stale" role="status">
							{ __(
								'The latest update was not successful. The last saved account information is shown instead.',
								'melipayamak-otp'
							) }
						</p>
					) }
				</div>
			</SettingsCard>
			<SettingsCard>
				<div className="otp-divider">
					<span className="otp-divider__label">
						{ __( 'Account balance', 'melipayamak-otp' ) }
					</span>
					<p
						className="otp-app__status-value"
						role="status"
						aria-live="polite"
					>
						{ loading && __( 'Loading…', 'melipayamak-otp' ) }
						{ ! loading &&
							( loadError || ! snapshot ) &&
							__( 'Unavailable', 'melipayamak-otp' ) }
						{ ! loading &&
							! loadError &&
							snapshot &&
							snapshot.credits.status === 'available' &&
							snapshot.credits.amount !== null && (
								<>
									<bdi dir="ltr">
										{ formatCreditAmount(
											snapshot.credits.amount
										) }
									</bdi>{ ' ' }
									{ __( 'Rials', 'melipayamak-otp' ) }
								</>
							) }
						{ ! loading &&
							! loadError &&
							snapshot &&
							snapshot.credits.status === 'error' &&
							__( 'Could not verify', 'melipayamak-otp' ) }
						{ ! loading &&
							! loadError &&
							snapshot &&
							snapshot.credits.status !== 'available' &&
							snapshot.credits.status !== 'error' &&
							__( 'Unavailable', 'melipayamak-otp' ) }
					</p>
					<p className="otp-app__field-description">
						{ getMetricDescription(
							snapshot?.credits.status,
							__(
								'Your account balance is not available right now.',
								'melipayamak-otp'
							),
							__(
								'This is the remaining balance in your MeliPayamak account.',
								'melipayamak-otp'
							)
						) }
					</p>
					{ snapshot?.stale && ! loading && (
						<p className="otp-app__connection-stale" role="status">
							{ __(
								'The latest update was not successful. The last saved account information is shown instead.',
								'melipayamak-otp'
							) }
						</p>
					) }
				</div>
			</SettingsCard>
		</>
	);
}

export function SectionPanels( {
	activeTabId,
	settings,
	fieldErrors,
	roleOptions,
	pageOptions,
	credentialUpdates,
	credentialsSaveAllowed,
	credentialSaving,
	onChange,
	onLegacyCredentialChange,
	onConsoleAuthTokenChange,
}: SectionPanelsProps ) {
	const [ testRecipient, setTestRecipient ] = useState( '' );
	const adminBootstrap = window.melipayamakOtpAdmin?.bootstrap;
	const experimentalProviderCard =
		adminBootstrap?.experimentalProviderCard === true;
	const experimentalPatternVariables =
		adminBootstrap?.experimentalPatternVariables === true;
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
		( ( settings.otp.sender_mode === 'default' &&
			Boolean( settings.otp.sender_line.trim() ) ) ||
			( settings.otp.sender_mode === 'specific' &&
				Boolean( settings.otp.sender_line.trim() ) &&
				settings.otp.custom_message.includes( '{{otp}}' ) ) ||
			( settings.otp.sender_mode === 'service' &&
				hasValidPatternTestConfiguration ) ||
			( settings.otp.sender_mode === 'smart' &&
				Boolean( settings.otp.smart_backup_lines[ 0 ].trim() ) ) );
	const selectedRole = currentRoleIsAvailable
		? settings.login_register.default_role
		: '';
	let selectedPage = '';
	if ( selectedPageIsAvailable ) {
		selectedPage = String( settings.advanced.redirect_page_id );
	} else if ( settings.advanced.redirect_page_id === 0 ) {
		selectedPage = '0';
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
		const disableDelivery = authModel !== 'legacy_webservice';
		const channels = disableDelivery
			? { sms: { enabled: false }, voice: { enabled: false } }
			: settings.delivery.channels;
		const defaultChannel = disableDelivery
			? ''
			: settings.delivery.default_channel;
		onChange( {
			...settings,
			credentials: {
				...settings.credentials,
				auth_model:
					authModel as OtpSettings[ 'credentials' ][ 'auth_model' ],
			},
			delivery: { channels, default_channel: defaultChannel },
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

	function updateDeliveryChannel(
		channel: 'sms' | 'voice',
		enabled: boolean
	) {
		const channels = {
			...settings.delivery.channels,
			[ channel ]: { enabled },
		};
		let defaultChannel = settings.delivery.default_channel;
		if ( enabled && ! defaultChannel ) {
			defaultChannel = channel;
		} else if ( ! enabled && defaultChannel === channel ) {
			if ( channels.sms.enabled ) {
				defaultChannel = 'sms';
			} else if ( channels.voice.enabled ) {
				defaultChannel = 'voice';
			} else {
				defaultChannel = '';
			}
		}
		onChange( {
			...settings,
			delivery: { channels, default_channel: defaultChannel },
		} );
	}

	function setDefaultDeliveryChannel( value: string ) {
		onChange( {
			...settings,
			delivery: {
				...settings.delivery,
				default_channel:
					value as OtpSettings[ 'delivery' ][ 'default_channel' ],
			},
		} );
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
				<DashboardAccountOverviewCards
					active={ activeTabId === 'dashboard' }
				/>
			</div>
		),
		general: (
			<>
				<SettingsCard wide>
					<div className="otp-divider">
						<span className="otp-divider__label">
							{ __(
								'Active authentication profile',
								'melipayamak-otp'
							) }
						</span>
						<SelectControl
							id="provider-auth-model"
							label={ __( 'Config Type', 'melipayamak-otp' ) }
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
						{ ( ( authModel ) => {
							const legacy = (
								<>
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
								</>
							);

							if ( 'legacy_webservice' === authModel ) {
								return legacy;
							}

							const consoleRestAuthToken = (
								<>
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
								</>
							);

							return 'console_rest_auth_token' === authModel ? (
								consoleRestAuthToken
							) : (
								<></>
							);
						} )( settings.credentials.auth_model ) }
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
						<SenderControls
							errorFor={ ( name ) =>
								getFieldError( fieldErrors, name )
							}
							idPrefix="general"
							senderLine={ settings.otp.sender_line }
							customMessage={ settings.otp.custom_message }
							senderMode={ settings.otp.sender_mode }
							smartBackupLines={ settings.otp.smart_backup_lines }
							patternBodyId={ settings.provider.pattern_body_id }
							experimentalPatternVariables={
								experimentalPatternVariables
							}
							onCustomMessageChange={ ( customMessage ) =>
								updateOtp( { custom_message: customMessage } )
							}
							onPatternBodyIdChange={ ( patternBodyId ) =>
								updateProvider( {
									pattern_body_id: patternBodyId,
								} )
							}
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
					</div>
					<div className="otp-divider">
						<span className="otp-divider__label">
							{ __(
								'Visitor delivery channels',
								'melipayamak-otp'
							) }
						</span>
						<p className="otp-app__field-description">
							{ __(
								'Choose which ways visitors can receive their one-time code. These options are separate from the provider sending method configured above.',
								'melipayamak-otp'
							) }
						</p>
						<ToggleControl
							id="delivery-channel-sms"
							label={ __(
								'SMS text message',
								'melipayamak-otp'
							) }
							checked={ settings.delivery.channels.sms.enabled }
							disabled={
								( settings.otp.sender_mode === 'unconfigured' ||
									settings.credentials.auth_model !==
										'legacy_webservice' ||
									! settings.credentials.legacy_webservice
										.username_configured ||
									! settings.credentials.legacy_webservice
										.password_configured ) &&
								! settings.delivery.channels.sms.enabled
							}
							description={ getSmsDeliveryDescription(
								settings
							) }
							onChange={ ( enabled ) =>
								updateDeliveryChannel( 'sms', enabled )
							}
						/>
						<ToggleControl
							id="delivery-channel-voice"
							label={ __( 'Voice call', 'melipayamak-otp' ) }
							checked={ settings.delivery.channels.voice.enabled }
							disabled={
								( settings.credentials.auth_model !==
									'legacy_webservice' ||
									! settings.credentials.legacy_webservice
										.username_configured ||
									! settings.credentials.legacy_webservice
										.password_configured ) &&
								! settings.delivery.channels.voice.enabled
							}
							description={ getVoiceDeliveryDescription(
								settings
							) }
							onChange={ ( enabled ) =>
								updateDeliveryChannel( 'voice', enabled )
							}
						/>
						<SelectControl
							id="delivery-default-channel"
							label={ __(
								'Default delivery method',
								'melipayamak-otp'
							) }
							value={ settings.delivery.default_channel }
							disabled={
								! settings.delivery.channels.sms.enabled &&
								! settings.delivery.channels.voice.enabled
							}
							options={ [
								...( settings.delivery.channels.sms.enabled
									? [
											{
												value: 'sms',
												label: __(
													'SMS text message',
													'melipayamak-otp'
												),
											},
									  ]
									: [] ),
								...( settings.delivery.channels.voice.enabled
									? [
											{
												value: 'voice',
												label: __(
													'Voice call',
													'melipayamak-otp'
												),
											},
									  ]
									: [] ),
							] }
							description={ __(
								'The preselected option shown to visitors when more than one delivery method is available.',
								'melipayamak-otp'
							) }
							onChange={ setDefaultDeliveryChannel }
						/>
						{ ( fieldErrors[ 'delivery.default_channel' ] ||
							fieldErrors[ 'delivery.channels.sms.enabled' ] ||
							fieldErrors[
								'delivery.channels.voice.enabled'
							] ) && (
							<p className="otp-app__field-error" role="alert">
								{ fieldErrors[ 'delivery.default_channel' ] ||
									fieldErrors[
										'delivery.channels.sms.enabled'
									] ||
									fieldErrors[
										'delivery.channels.voice.enabled'
									] }
							</p>
						) }
					</div>
				</SettingsCard>
				{ experimentalProviderCard && (
					<SettingsCard
						title={ __(
							'OTP delivery provider',
							'melipayamak-otp'
						) }
						wide
					>
						{ settings.credentials.auth_model !==
							'legacy_webservice' && (
							<div className="otp-app__notice" role="status">
								<ProviderDescriptionList
									description={ __(
										'Select the Legacy WebService authentication profile to activate this provider configuration. Console REST credentials are not used by this WebService adapter.',
										'melipayamak-otp'
									) }
								/>
							</div>
						) }

						{ settings.otp.sender_mode === 'specific' && (
							<div className="otp-app__notice">
								<ProviderDescriptionList
									description={ __(
										'Custom REST SMS sends the complete message from this sender configuration and replaces the {{otp}} token immediately before sending.',
										'melipayamak-otp'
									) }
								/>
							</div>
						) }
					</SettingsCard>
				) }
				{ experimentalPatternVariables && (
					<SettingsCard
						title={ __(
							'Pattern variables (experimental)',
							'melipayamak-otp'
						) }
						wide
					>
						{ settings.otp.sender_mode === 'service' && (
							<>
								<ProviderDescriptionList
									description={ __(
										'Add at least one OTP part. Repeated OTP parts all use the same generated code. Parts inside an argument are concatenated in order; each argument becomes one provider variable.',
										'melipayamak-otp'
									) }
								/>
								{ settings.provider.pattern_variables.map(
									( argument, index ) => (
										<RepeatableFieldset
											key={ index }
											title={ sprintf(
												/* translators: %1$d is the one-based position of this argument in the approved pattern. */ __(
													'Pattern argument %1$d',
													'melipayamak-otp'
												),
												index + 1
											) }
										>
											<ProviderDescriptionList
												description={ __(
													'Parts are concatenated in order and sent as one pattern value.',
													'melipayamak-otp'
												) }
											/>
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
																value={
																	part.value
																}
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
																		{
																			value,
																		}
																	)
																}
															/>
														);
													} else {
														control = (
															<ProviderDescriptionList
																description={ sprintf(
																	/* translators: %s is the selected dynamic pattern variable type. */ __(
																		'%s is resolved from WordPress when the OTP is sent.',
																		'melipayamak-otp'
																	),
																	label
																) }
															/>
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
																	partIndex +
																		1
																) }
																value={
																	part.type
																}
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
																	className="button otp-app__field-action"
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
																	{ __(
																		'Move part up',
																		'melipayamak-otp'
																	) }
																</button>
																<button
																	className="button otp-app__field-action"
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
																	{ __(
																		'Move part down',
																		'melipayamak-otp'
																	) }
																</button>
																{ argument.parts
																	.length >
																	1 && (
																	<button
																		className="button otp-app__field-action otp-app__button--danger"
																		type="button"
																		onClick={ () =>
																			removePatternPart(
																				index,
																				partIndex
																			)
																		}
																	>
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
													className="button otp-app__field-action otp-app__field-action--primary"
													type="button"
													disabled={
														argument.parts.length >=
														10
													}
													onClick={ () =>
														addPatternPart( index )
													}
												>
													{ __(
														'Add part to this argument',
														'melipayamak-otp'
													) }
												</button>
												<button
													className="button otp-app__field-action"
													type="button"
													disabled={ index === 0 }
													onClick={ () =>
														movePatternVariable(
															index,
															-1
														)
													}
												>
													{ __(
														'Move argument up',
														'melipayamak-otp'
													) }
												</button>
												<button
													className="button otp-app__field-action"
													type="button"
													disabled={
														index ===
														patternVariablesLength -
															1
													}
													onClick={ () =>
														movePatternVariable(
															index,
															1
														)
													}
												>
													{ __(
														'Move argument down',
														'melipayamak-otp'
													) }
												</button>
												<button
													className="button otp-app__button--danger"
													type="button"
													onClick={ () =>
														removePatternVariable(
															index
														)
													}
												>
													{ __(
														'Remove argument',
														'melipayamak-otp'
													) }
												</button>
											</div>
										</RepeatableFieldset>
									)
								) }
								<button
									className="button"
									disabled={ patternVariablesLength >= 10 }
									type="button"
									onClick={ addPatternVariable }
								>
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
								<ProviderDescriptionList
									description={ __(
										'Pattern delivery uses the standard REST BaseServiceNumber operation with semicolon-separated values. Keep variables in pattern order; fixed text values cannot contain semicolons.',
										'melipayamak-otp'
									) }
								/>
							</>
						) }
					</SettingsCard>
				) }
			</>
		),
		'login-register': (
			<>
				<SettingsCard>
					<div className="otp-divider">
						<span className="otp-divider__label">
							{ __(
								'Authentication behavior',
								'melipayamak-otp'
							) }
						</span>
						<ToggleControl
							checked={
								settings.login_register.registration_enabled
							}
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
						<SelectControl
							id="verification-mode"
							label={ __(
								'Verification method',
								'melipayamak-otp'
							) }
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
									label: __(
										'Password only',
										'melipayamak-otp'
									),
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
					</div>
				</SettingsCard>
				<SettingsCard>
					<div className="otp-divider">
						<span className="otp-divider__label">
							{ __( 'Login path', 'melipayamak-otp' ) }
						</span>
						<ToggleControl
							checked={
								settings.login_register.login_path_enabled
							}
							description={ __(
								'When enabled, ordinary WordPress login-page visits are redirected to this URL. Assign the Authentication Landing Page template to exactly one published page.',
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
								type="url"
								description={ __(
									'Enter the full URL on this site, for example https://example.com/login/.',
									'melipayamak-otp'
								) }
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
					</div>
				</SettingsCard>
				<SettingsCard>
					<div className="otp-divider">
						<span className="otp-divider__label">
							{ __(
								'Registration and security',
								'melipayamak-otp'
							) }
						</span>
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
							<p
								className="otp-app__field-description"
								role="status"
							>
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
								value={
									settings.login_register.lockout_minutes
								}
								onChange={ ( lockoutMinutes ) =>
									updateLogin( {
										lockout_minutes: lockoutMinutes,
									} )
								}
							/>
						</div>
					</div>
				</SettingsCard>
				<SettingsCard>
					<div className="otp-divider">
						<span className="otp-divider__label">
							{ __(
								'After-login destination',
								'melipayamak-otp'
							) }
						</span>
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
							<p
								className="otp-app__field-description"
								role="status"
							>
								{ __(
									'Local page choices are unavailable until the server supplies page options.',
									'melipayamak-otp'
								) }
							</p>
						) }
					</div>
				</SettingsCard>
				<SettingsCard wide>
					<div className="otp-divider">
						<span className="otp-divider__label">
							{ __( 'Custom fields', 'melipayamak-otp' ) }
						</span>
						<p className="otp-app__field-description">
							{ __(
								'Custom fields are rendered only in registration forms and validated by the authentication service. They never appear in login forms.',
								'melipayamak-otp'
							) }
						</p>
						{ settings.advanced.custom_fields.map(
							( field, index ) => (
								<RepeatableFieldset
									key={ index }
									title={
										<>
											{ __(
												'Custom field',
												'melipayamak-otp'
											) }{ ' ' }
											{ index + 1 }
										</>
									}
								>
									<div className="otp-app__field-grid">
										<TextControl
											error={ getFieldError(
												fieldErrors,
												`advanced.custom_fields.${ index }.label`
											) }
											id={ `custom-field-${ index }-label` }
											label={ __(
												'Label',
												'melipayamak-otp'
											) }
											value={ field.label }
											onChange={ ( label ) =>
												updateCustomField( index, {
													label,
												} )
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
												updateCustomField( index, {
													key,
												} )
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
											updateCustomField( index, {
												required,
											} )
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
															onChange={ (
																value
															) => {
																const options =
																	[
																		...field.options,
																	];
																options[
																	choiceIndex
																] = value;
																updateCustomField(
																	index,
																	{
																		options,
																	}
																);
															} }
														/>
														<button
															className="button otp-app__button--danger"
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
												className="button otp-app__button--compact-secondary add-custom-field"
												disabled={
													field.options.length >= 50
												}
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
												{ __(
													'Add choice',
													'melipayamak-otp'
												) }
											</button>
										</div>
									) }
									<button
										className="button otp-app__button--danger"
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
										{ __(
											'Remove field',
											'melipayamak-otp'
										) }
									</button>
								</RepeatableFieldset>
							)
						) }
						<div className="otp-app__field-actions">
							<button
								className="button otp-app__button--compact-secondary add-custom-field"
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
								{ __( 'Add custom field', 'melipayamak-otp' ) }
							</button>
							{ fieldErrors[ 'advanced.custom_fields' ] && (
								<p
									className="otp-app__field-error"
									role="alert"
								>
									{ fieldErrors[ 'advanced.custom_fields' ] }
								</p>
							) }
						</div>
					</div>
				</SettingsCard>
			</>
		),
		'otp-settings': (
			<>
				<SettingsCard>
					<div className="otp-divider">
						<span className="otp-divider__label">
							{ __(
								'Code timing and security',
								'melipayamak-otp'
							) }
						</span>
						<div className="otp-app__field-grid">
							<NumberControl
								error={ getFieldError(
									fieldErrors,
									'otp.length'
								) }
								id="otp-length"
								label={ __( 'OTP length', 'melipayamak-otp' ) }
								max={ 8 }
								min={ 4 }
								unit={ __( 'digits', 'melipayamak-otp' ) }
								value={ settings.otp.length }
								onChange={ ( length ) =>
									updateOtp( { length } )
								}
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
									updateOtp( {
										expiry_seconds: expirySeconds,
									} )
								}
							/>
							<NumberControl
								error={ getFieldError(
									fieldErrors,
									'otp.resend_delay_seconds'
								) }
								id="otp-resend-delay"
								label={ __(
									'Resend delay',
									'melipayamak-otp'
								) }
								max={ 600 }
								min={ 1 }
								unit={ __( 'seconds', 'melipayamak-otp' ) }
								value={ settings.otp.resend_delay_seconds }
								onChange={ ( resendDelaySeconds ) =>
									updateOtp( {
										resend_delay_seconds:
											resendDelaySeconds,
									} )
								}
							/>
						</div>
					</div>
				</SettingsCard>
				<SettingsCard
					comingSoon={
						window.melipayamakOtpAdmin?.bootstrap.comingSoonLabel ??
						'Coming soon'
					}
				>
					<div className="otp-divider">
						<span className="otp-divider__label">
							{ __( 'Fallback methods', 'melipayamak-otp' ) }
						</span>
						<ToggleControl
							checked={
								settings.login_register.fallback_bale_enabled
							}
							description={ __(
								'Stored only. No Bale Bot connection or message is activated.',
								'melipayamak-otp'
							) }
							id="fallback-bale"
							label={ __(
								'Bale Bot fallback',
								'melipayamak-otp'
							) }
							onChange={ ( fallbackBaleEnabled ) =>
								updateLogin( {
									fallback_bale_enabled: fallbackBaleEnabled,
								} )
							}
						/>
					</div>
				</SettingsCard>
			</>
		),
		styles: (
			<>
				<SettingsCard wide>
					<div className="otp-divider">
						<span className="otp-divider__label">
							{ __( 'Template and branding', 'melipayamak-otp' ) }
						</span>
						<AuthenticationTemplateSelector
							value={ settings.login_register.template_id }
							onChange={ ( templateId ) =>
								updateLogin( { template_id: templateId } )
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
							label={ __(
								'Default logo image',
								'melipayamak-otp'
							) }
							onChange={ ( logoAttachmentId ) =>
								updateStyles( {
									logo_attachment_id: logoAttachmentId,
								} )
							}
						/>
						<RadioControl
							className="otp-app__branding-radio spacer"
							id="logo-alignment"
							label={ __( 'Logo alignment', 'melipayamak-otp' ) }
							selected={ settings.styles.logo_alignment }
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
							onChange={ ( logoAlignment ) =>
								updateStyles( {
									logo_alignment:
										logoAlignment as OtpSettings[ 'styles' ][ 'logo_alignment' ],
								} )
							}
						/>
						<TextControl
							id="site-name"
							label={ __(
								'Site name beside the logo',
								'melipayamak-otp'
							) }
							value={ settings.styles.site_name }
							maxLength={ 100 }
							description={ __(
								'Leave empty to use the WordPress site title. A block or shortcode can override this text.',
								'melipayamak-otp'
							) }
							onChange={ ( siteName ) =>
								updateStyles( { site_name: siteName } )
							}
						/>
						<RadioControl
							className="otp-app__branding-radio spacer"
							id="site-name-position"
							label={ __(
								'Site-name position',
								'melipayamak-otp'
							) }
							selected={ settings.styles.site_name_position }
							options={ [
								{
									value: 'before',
									label: __(
										'Before logo',
										'melipayamak-otp'
									),
								},
								{
									value: 'after',
									label: __(
										'After logo',
										'melipayamak-otp'
									),
								},
								{
									value: 'above',
									label: __(
										'Above logo',
										'melipayamak-otp'
									),
								},
								{
									value: 'below',
									label: __(
										'Below logo',
										'melipayamak-otp'
									),
								},
							] }
							onChange={ ( siteNamePosition ) =>
								updateStyles( {
									site_name_position:
										siteNamePosition as OtpSettings[ 'styles' ][ 'site_name_position' ],
								} )
							}
						/>
						<SelectControl
							id="terms-page"
							label={ __(
								'Terms and conditions page',
								'melipayamak-otp'
							) }
							value={ String( settings.styles.terms_page_id ) }
							options={ [
								{
									value: '0',
									label: __(
										'Do not link to a page',
										'melipayamak-otp'
									),
								},
								...pageOptions,
							] }
							onChange={ ( pageId ) =>
								updateStyles( {
									terms_page_id: Number( pageId ) || 0,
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
							maxLength={ 250 }
							description={ __(
								'Plain text only, up to 250 characters. A non-empty per-instance copyright_text overrides this value.',
								'melipayamak-otp'
							) }
							onChange={ ( copyrightText ) =>
								updateStyles( {
									copyright_text: copyrightText,
								} )
							}
						/>
					</div>
					<div className="otp-divider">
						<span className="otp-divider__label">
							{ __( 'Default colors', 'melipayamak-otp' ) }
						</span>
						<p className="otp-app__field-description">
							{ __(
								'Enter a three- or six-digit hexadecimal color. Leave a field empty to use the selected template color. Explicit block or shortcode colors override these defaults.',
								'melipayamak-otp'
							) }
						</p>
						<div className="otp-app__template-grid col-2">
							<ColorPickerControl
								id="style-background-color"
								label={ __(
									'Background color',
									'melipayamak-otp'
								) }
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
							<ColorPickerControl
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
							<ColorPickerControl
								id="style-accent-color"
								label={ __(
									'Accent and button color',
									'melipayamak-otp'
								) }
								value={ settings.styles.accent_color }
								onChange={ ( accentColor ) =>
									updateStyles( {
										accent_color: accentColor,
									} )
								}
								error={ getFieldError(
									fieldErrors,
									'styles.accent_color'
								) }
							/>
							<ColorPickerControl
								id="style-border-color"
								label={ __(
									'Field and border color',
									'melipayamak-otp'
								) }
								value={ settings.styles.border_color }
								onChange={ ( borderColor ) =>
									updateStyles( {
										border_color: borderColor,
									} )
								}
								error={ getFieldError(
									fieldErrors,
									'styles.border_color'
								) }
							/>
						</div>
					</div>
					<div className="otp-divider">
						<span className="otp-divider__label">
							{ __(
								'Default layout and typography',
								'melipayamak-otp'
							) }
						</span>
						<NumberControl
							id="style-border-radius"
							label={ __( 'Border radius', 'melipayamak-otp' ) }
							value={ settings.styles.border_radius }
							min={ -1 }
							max={ 40 }
							rangeMin={ 0 }
							rangeMax={ 40 }
							specialValue={ -1 }
							specialLabel={ __(
								'Use template default radius',
								'melipayamak-otp'
							) }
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
							rangeMin={ 280 }
							rangeMax={ 1000 }
							specialValue={ 0 }
							specialLabel={ __(
								'Use template width',
								'melipayamak-otp'
							) }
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
							rangeMin={ 8 }
							rangeMax={ 48 }
							unit="px"
							error={ getFieldError(
								fieldErrors,
								'styles.spacing'
							) }
							onChange={ ( spacing ) =>
								updateStyles( { spacing } )
							}
						/>
						<NumberControl
							id="style-font-size"
							label={ __( 'Base font size', 'melipayamak-otp' ) }
							value={ settings.styles.font_size }
							min={ 12 }
							max={ 24 }
							rangeMin={ 12 }
							rangeMax={ 24 }
							unit="px"
							error={ getFieldError(
								fieldErrors,
								'styles.font_size'
							) }
							onChange={ ( fontSize ) =>
								updateStyles( { font_size: fontSize } )
							}
						/>
						<RadioChoiceControl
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
							error={ getFieldError(
								fieldErrors,
								'styles.alignment'
							) }
							onChange={ ( alignment ) =>
								updateStyles( {
									alignment:
										alignment as OtpSettings[ 'styles' ][ 'alignment' ],
								} )
							}
						/>
					</div>
				</SettingsCard>
			</>
		),
		woocommerce: (
			<SettingsCard wide>
				<div className="otp-divider">
					<span className="otp-divider__label">
						{ __( 'WooCommerce settings', 'melipayamak-otp' ) }
					</span>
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
						checked={
							settings.woocommerce.billing_phone_compatibility
						}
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
						checked={
							settings.woocommerce.force_login_before_checkout
						}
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
				</div>
			</SettingsCard>
		),
		logs:
			activeTabId === 'logs' ? (
				<SettingsCard wide>
					<div className="otp-divider">
						<span className="otp-divider__label">
							{ __(
								'Operational log history',
								'melipayamak-otp'
							) }
						</span>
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
						<p
							className={
								'otp-app__field-info ' +
								( settings.logs.error_reports_enabled
									? 'enabled'
									: 'disabled' )
							}
							role="status"
						>
							{ settings.logs.error_reports_enabled
								? __(
										'Logging is enabled. New privacy-safe events are stored locally; existing records remain subject to retention.',
										'melipayamak-otp'
								  )
								: __(
										'Logging is disabled. No new operational events are recorded; existing records remain available until retention or manual clearing.',
										'melipayamak-otp'
								  ) }
						</p>
						<LogsPanel />
					</div>
				</SettingsCard>
			) : null,
		test: (
			<SettingsCard wide>
				<div className="otp-divider">
					<span className="otp-divider__label">
						{ __( 'Test OTP delivery', 'melipayamak-otp' ) }
					</span>
					<p className="otp-app__notice">
						{ __(
							'Sending a test code contacts the SMS provider and may incur message charges. Save provider settings first and use a number you control.',
							'melipayamak-otp'
						) }
					</p>
					<TextControl
						id="test-recipient"
						label={ __(
							'Recipient phone number',
							'melipayamak-otp'
						) }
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
						{ testSending
							? __( 'Sending…', 'melipayamak-otp' )
							: __( 'Send test code', 'melipayamak-otp' ) }
					</button>
					{ testFeedback && (
						<p className="otp-app__notice" role="status">
							{ testFeedback }
						</p>
					) }
				</div>
			</SettingsCard>
		),
		advanced: (
			<>
				<SettingsCard
					wide
					comingSoon={
						window.melipayamakOtpAdmin?.bootstrap.comingSoonLabel ??
						'Coming soon'
					}
				>
					<div className="otp-divider">
						<span className="otp-divider__label">
							{ __( 'Webhook', 'melipayamak-otp' ) }
						</span>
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
					</div>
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
	customMessage,
	smartBackupLines,
	patternBodyId,
	experimentalPatternVariables,
	onCustomMessageChange,
	onPatternBodyIdChange,
	errorFor,
	onModeChange,
	onLineChange,
	onSmartLineChange,
}: {
	idPrefix: string;
	senderMode: SenderMode;
	senderLine: string;
	customMessage: string;
	patternBodyId: number;
	experimentalPatternVariables: boolean;
	onCustomMessageChange: ( value: string ) => void;
	onPatternBodyIdChange: ( value: number ) => void;
	smartBackupLines: [ string, string, string ];
	errorFor: ( name: string ) => string | undefined;
	onModeChange: ( value: string ) => void;
	onLineChange: ( value: string ) => void;
	onSmartLineChange: ( index: 0 | 1 | 2, value: string ) => void;
} ) {
	return (
		<>
			<SelectControl
				id={ `${ idPrefix }-sender-mode` }
				label={ __( 'Sender mode', 'melipayamak-otp' ) }
				options={ senderModeOptions }
				value={ senderMode }
				onChange={ onModeChange }
			/>
			{ ( senderMode === 'default' || senderMode === 'specific' ) && (
				<TextControl
					error={ errorFor( 'otp.sender_line' ) }
					id={ `${ idPrefix }-sender-line` }
					label={ __( 'Sender line', 'melipayamak-otp' ) }
					value={ senderLine }
					onChange={ onLineChange }
				/>
			) }
			{ senderMode === 'specific' && (
				<CustomMessageControl
					value={ customMessage }
					error={ errorFor( 'otp.custom_message' ) }
					onChange={ onCustomMessageChange }
				/>
			) }
			{ senderMode === 'service' && (
				<NumberControl
					id={ `${ idPrefix }-pattern-body-id` }
					label={ __(
						'Approved pattern body ID',
						'melipayamak-otp'
					) }
					min={ 1 }
					max={ 2147483647 }
					value={ patternBodyId }
					error={ errorFor( 'provider.pattern_body_id' ) }
					onChange={ onPatternBodyIdChange }
				/>
			) }
			{ senderMode === 'service' && experimentalPatternVariables && (
				<p className="otp-app__field-description">
					{ __(
						'Experimental pattern-variable editor is enabled in the experimental provider panel.',
						'melipayamak-otp'
					) }
				</p>
			) }
			{ senderMode === 'smart'
				? smartBackupLines.map( ( line, index ) => (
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
				  ) )
				: null }

			{ senderMode === 'unconfigured' && (
				<p className="otp-app__field-description">
					{ __(
						'Choose a sender mode when you are ready to configure a line. No provider connection is attempted.',
						'melipayamak-otp'
					) }
				</p>
			) }
		</>
	);
}

function CustomMessageControl( {
	value,
	error,
	onChange,
}: {
	value: string;
	error?: string;
	onChange: ( value: string ) => void;
} ) {
	const textarea = useRef< HTMLTextAreaElement >( null );
	const pendingSelection = useRef< number | null >( null );

	useLayoutEffect( () => {
		if ( null === pendingSelection.current || ! textarea.current ) {
			return;
		}

		const cursor = pendingSelection.current;
		pendingSelection.current = null;
		textarea.current.focus();
		textarea.current.setSelectionRange( cursor, cursor );
	}, [ value ] );

	function insertOtpPlaceholder() {
		const element = textarea.current;
		if ( ! element ) {
			onChange( `${ value }{{otp}}` );
			return;
		}
		const start = element.selectionStart;
		const end = element.selectionEnd;
		const next = `${ value.slice( 0, start ) }{{otp}}${ value.slice(
			end
		) }`;
		pendingSelection.current = start + 7;
		onChange( next );
	}
	return (
		<div className="otp-app__field">
			<label
				className="otp-app__field-label"
				htmlFor="specific-custom-message"
			>
				{ __( 'Custom SMS message', 'melipayamak-otp' ) }
			</label>
			<textarea
				ref={ textarea }
				id="specific-custom-message"
				className="otp-app__input otp-app__textarea"
				rows={ 5 }
				value={ value }
				onChange={ ( event ) => onChange( event.currentTarget.value ) }
				aria-invalid={ error ? true : undefined }
			/>
			<div className="otp-app__custom-message-actions otp-app__panel-actions">
				<button
					type="button"
					className="button button-secondary"
					onClick={ insertOtpPlaceholder }
				>
					{ __( 'Insert verification code', 'melipayamak-otp' ) }
				</button>
			</div>
			{ error && (
				<p className="otp-app__field-error" role="alert">
					{ error }
				</p>
			) }
		</div>
	);
}
