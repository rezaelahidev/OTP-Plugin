/**
 * External dependencies
 */
import { Button, Modal, Notice } from '@wordpress/components';
import { useEffect, useReducer, useRef, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';

/**
 * Internal dependencies
 */
import {
	cloneSettings,
	DEFAULT_SETTINGS,
	isOtpSettings,
	validateSettings,
	type ClearCredentialProfiles,
	type CredentialProfile,
	type CredentialUpdates,
} from '../settings';
import {
	createSettingsState,
	hasCredentialChanges,
	isSettingsDirty,
	settingsReducer,
} from '../settingsState';
import {
	getErrorDetails,
	emptyClearProfiles,
	getLocalizedOptions,
	emptyCredentialUpdates,
	getLocalizedPageOptions,
} from './helpers';
import { resolveActiveTabId, TAB_DEFINITIONS } from '../tabs';
import { SectionPanels } from './SectionPanels';
import { SectionNavigation } from './SectionNavigation';
import { UsageGuide } from './UsageGuide';

type TextDirection = 'ltr' | 'rtl';

type AdminShellProps = {
	direction: TextDirection;
};

type ResetIntent = 'all' | null;
type SaveNotice = { status: 'success' | 'error'; message: string };

function getResetDescription(): string {
	return __(
		'Reset all settings to plugin defaults? Your changes will remain unsaved until you choose Save settings.',
		'melipayamak-otp'
	);
}

export function AdminShell( { direction }: AdminShellProps ) {
	const bootstrap = window.melipayamakOtpAdmin?.bootstrap;
	const bootstrapAvailable = Boolean(
		bootstrap &&
			isOtpSettings( bootstrap.settings ) &&
			typeof bootstrap.saveUrl === 'string' &&
			Boolean( bootstrap.saveUrl ) &&
			typeof bootstrap.nonce === 'string' &&
			Boolean( bootstrap.nonce ) &&
			typeof bootstrap.credentialsSaveAllowed === 'boolean'
	);
	const initialSettings = bootstrapAvailable
		? bootstrap!.settings
		: DEFAULT_SETTINGS;
	const [ state, dispatch ] = useReducer(
		settingsReducer,
		initialSettings,
		createSettingsState
	);
	const [ credentialUpdates, setCredentialUpdates ] =
		useState< CredentialUpdates >( emptyCredentialUpdates );
	const [ clearProfiles, setClearProfiles ] =
		useState< ClearCredentialProfiles >( emptyClearProfiles );
	const [ activeTabId, setActiveTabId ] = useState( () =>
		resolveActiveTabId( window.location.hash.slice( 1 ) )
	);
	const activeTabLabel =
		TAB_DEFINITIONS.find( ( tab ) => tab.id === activeTabId )?.label ??
		__( 'Dashboard', 'melipayamak-otp' );
	const [ mobilePanelVisible, setMobilePanelVisible ] = useState( false );
	const [ resetIntent, setResetIntent ] = useState< ResetIntent >( null );
	const [ saveNotice, setSaveNotice ] = useState< SaveNotice | null >( null );
	const [ usageGuideVisible, setUsageGuideVisible ] = useState(
		() =>
			new URLSearchParams( window.location.search ).get( 'guide' ) === '1'
	);
	const saveInFlightRef = useRef( false );
	const backButtonRef = useRef< HTMLButtonElement | null >( null );
	const previousMobilePanelVisible = useRef( mobilePanelVisible );
	const credentialsDirty = hasCredentialChanges(
		credentialUpdates,
		clearProfiles
	);
	const dirty = isSettingsDirty( state ) || credentialsDirty;

	useEffect( () => {
		const url = new URL( window.location.href );
		if ( url.searchParams.get( 'guide' ) === '1' ) {
			url.searchParams.delete( 'guide' );
			window.history.replaceState(
				null,
				'',
				`${ url.pathname }${ url.search }${ url.hash }`
			);
		}
	}, [] );

	useEffect( () => {
		const onHashChange = () => {
			setActiveTabId(
				resolveActiveTabId( window.location.hash.slice( 1 ) )
			);
		};

		window.addEventListener( 'hashchange', onHashChange );
		return () => window.removeEventListener( 'hashchange', onHashChange );
	}, [] );

	useEffect( () => {
		if (
			previousMobilePanelVisible.current !== mobilePanelVisible &&
			mobilePanelVisible
		) {
			backButtonRef.current?.focus();
		}

		previousMobilePanelVisible.current = mobilePanelVisible;
	}, [ mobilePanelVisible ] );

	function activateTab( tabId: string ): void {
		const safeTabId = resolveActiveTabId( tabId );
		setActiveTabId( safeTabId );
		window.history.replaceState( null, '', `#${ safeTabId }` );
		setMobilePanelVisible( true );
	}

	function markDraftEdited(): void {
		setSaveNotice( null );
		dispatch( { type: 'update', draft: cloneSettings( state.draft ) } );
	}

	function updateLegacyCredential(
		field: keyof CredentialUpdates[ 'legacy_webservice' ],
		value: string
	): void {
		setCredentialUpdates( ( current ) => ( {
			...current,
			legacy_webservice: {
				...current.legacy_webservice,
				[ field ]: value,
			},
		} ) );
		if ( value ) {
			setClearProfiles( ( current ) => ( {
				...current,
				legacy_webservice: false,
			} ) );
		}
		markDraftEdited();
	}

	function updateConsoleAuthToken( value: string ): void {
		setCredentialUpdates( ( current ) => ( {
			...current,
			console_rest: { auth_token: value },
		} ) );
		if ( value ) {
			setClearProfiles( ( current ) => ( {
				...current,
				console_rest: false,
			} ) );
		}
		markDraftEdited();
	}

	function clearProfile( profile: CredentialProfile ): void {
		// eslint-disable-next-line no-alert -- Clearing saved credentials requires explicit confirmation.
		const confirmed = window.confirm(
			__(
				'Clear this credential profile? The change will remain unsaved until you choose Save settings.',
				'melipayamak-otp'
			)
		);
		if ( ! confirmed ) {
			return;
		}

		setCredentialUpdates( ( current ) => ( {
			...current,
			[ profile ]:
				profile === 'legacy_webservice'
					? { username: '', password: '' }
					: { auth_token: '' },
		} ) );
		const hasSavedCredentials =
			profile === 'legacy_webservice'
				? state.draft.credentials.legacy_webservice
						.username_configured ||
				  state.draft.credentials.legacy_webservice.password_configured
				: state.draft.credentials.console_rest.auth_token_configured;
		setClearProfiles( ( current ) => ( {
			...current,
			[ profile ]: hasSavedCredentials,
		} ) );
		markDraftEdited();
	}

	function cancelClearProfile( profile: CredentialProfile ): void {
		setClearProfiles( ( current ) => ( {
			...current,
			[ profile ]: false,
		} ) );
		markDraftEdited();
	}

	async function saveSettings(): Promise< void > {
		if (
			! bootstrap ||
			! bootstrapAvailable ||
			! dirty ||
			state.lifecycle === 'saving' ||
			saveInFlightRef.current
		) {
			return;
		}

		const validationErrors = validateSettings( state.draft );
		if ( Object.keys( validationErrors ).length ) {
			dispatch( {
				type: 'validation-error',
				fieldErrors: validationErrors,
			} );
			setSaveNotice( {
				status: 'error',
				message: __( 'Settings were not saved.', 'melipayamak-otp' ),
			} );
			return;
		}

		const submitted = cloneSettings( state.draft );
		const payload = {
			...submitted,
			credential_updates: credentialUpdates,
			clear_profiles: clearProfiles,
		};
		saveInFlightRef.current = true;
		setSaveNotice( null );
		dispatch( { type: 'save-start' } );

		try {
			const response = await window.fetch( bootstrap.saveUrl, {
				method: 'POST',
				cache: 'no-store',
				credentials: 'same-origin',
				headers: {
					'Content-Type': 'application/json',
					'X-WP-Nonce': bootstrap.nonce,
				},
				body: JSON.stringify( payload ),
			} );
			let responseData: unknown;

			try {
				responseData = await response.json();
			} catch {
				responseData = null;
			}

			if ( ! response.ok ) {
				const details = getErrorDetails( responseData );
				dispatch( {
					type: 'save-error',
					message: details.message,
					fieldErrors: details.fieldErrors,
				} );
				setSaveNotice( { status: 'error', message: details.message } );
				return;
			}

			if ( ! isOtpSettings( responseData ) ) {
				const message = __(
					'The server returned an invalid settings response. Your draft is still available.',
					'melipayamak-otp'
				);
				dispatch( { type: 'save-error', message } );
				setSaveNotice( { status: 'error', message } );
				return;
			}

			dispatch( {
				type: 'save-success',
				submitted,
				normalized: responseData,
			} );
			setCredentialUpdates( ( current ) =>
				JSON.stringify( current ) ===
				JSON.stringify( credentialUpdates )
					? emptyCredentialUpdates()
					: current
			);
			setClearProfiles( ( current ) =>
				JSON.stringify( current ) === JSON.stringify( clearProfiles )
					? emptyClearProfiles()
					: current
			);
			setSaveNotice( {
				status: 'success',
				message: __( 'Settings saved.', 'melipayamak-otp' ),
			} );
		} catch {
			const message = __(
				'The settings could not be saved because the request failed. Your draft is still available.',
				'melipayamak-otp'
			);
			dispatch( { type: 'save-error', message } );
			setSaveNotice( { status: 'error', message } );
		} finally {
			saveInFlightRef.current = false;
		}
	}

	function resetAll(): void {
		setSaveNotice( null );
		setCredentialUpdates( emptyCredentialUpdates() );
		setClearProfiles( emptyClearProfiles() );
		dispatch( { type: 'reset-all' } );
	}

	function resetActiveTab(): void {
		setSaveNotice( null );
		if ( activeTabId === 'general' ) {
			setCredentialUpdates( emptyCredentialUpdates() );
			setClearProfiles( emptyClearProfiles() );
		}
		dispatch( { type: 'reset-tab', tabId: activeTabId } );
	}

	function confirmReset(): void {
		resetAll();
		setResetIntent( null );
	}

	function openResetAll(): void {
		setResetIntent( 'all' );
	}

	function openResetActiveTab(): void {
		resetActiveTab();
	}

	const saveDisabled =
		! bootstrapAvailable || state.lifecycle === 'saving' || ! dirty;
	const resetDescription = getResetDescription();
	const resetConfirmLabel = __( 'Reset all', 'melipayamak-otp' );

	return (
		<div
			className={ `otp-app ${
				mobilePanelVisible ? 'is-mobile-panel' : 'is-mobile-navigation'
			}` }
			dir={ direction }
		>
			<div className="otp-app__layout">
				<SectionNavigation
					activeTabId={ activeTabId }
					bootstrapAvailable={ bootstrapAvailable }
					dirty={ dirty }
					lifecycle={ state.lifecycle }
					mobilePanelVisible={ mobilePanelVisible }
					onActivate={ activateTab }
					onSave={ saveSettings }
					saveDisabled={ saveDisabled }
				/>

				<main className="otp-app__main">
					<button
						className="otp-app__mobile-back"
						onClick={ () => setMobilePanelVisible( false ) }
						ref={ backButtonRef }
						type="button"
					>
						<span aria-hidden="true">
							{ direction === 'rtl' ? '→' : '←' }
						</span>
						{ __( 'Back to sections', 'melipayamak-otp' ) }
					</button>

					<header className="otp-app__page-header">
						<h1>{ activeTabLabel }</h1>
						{ bootstrapAvailable && bootstrap?.usageGuide && (
							<Button
								variant="secondary"
								onClick={ () => setUsageGuideVisible( true ) }
							>
								{ __( 'Usage guide', 'melipayamak-otp' ) }
							</Button>
						) }
					</header>

					<nav
						aria-label={ __(
							'MeliPayamak OTP',
							'melipayamak-otp'
						) }
						className="otp-app__breadcrumbs"
					>
						<ol>
							<li>
								{ __( 'MeliPayamak OTP', 'melipayamak-otp' ) }
							</li>
							<li aria-current="page">{ activeTabLabel }</li>
						</ol>
					</nav>

					{ ! bootstrapAvailable && (
						<div className="otp-app__error-notice" role="alert">
							{ __(
								'Settings could not be loaded because the admin bootstrap is unavailable or invalid. Contact a site administrator.',
								'melipayamak-otp'
							) }
						</div>
					) }

					{ saveNotice && (
						<Notice
							className="otp-app__save-notice"
							status={ saveNotice.status }
							isDismissible
							onRemove={ () => setSaveNotice( null ) }
						>
							{ saveNotice.message }
						</Notice>
					) }

					<SectionPanels
						activeTabId={ activeTabId }
						fieldErrors={ state.fieldErrors }
						pageOptions={ getLocalizedPageOptions(
							bootstrap?.pageOptions
						) }
						roleOptions={ getLocalizedOptions(
							bootstrap?.roleOptions
						) }
						settings={ state.draft }
						credentialUpdates={ credentialUpdates }
						clearProfiles={ clearProfiles }
						credentialsSaveAllowed={
							bootstrap?.credentialsSaveAllowed ?? false
						}
						credentialSaving={ state.lifecycle === 'saving' }
						onLegacyCredentialChange={ updateLegacyCredential }
						onConsoleAuthTokenChange={ updateConsoleAuthToken }
						onClearProfile={ clearProfile }
						onCancelClearProfile={ cancelClearProfile }
						onChange={ ( draft ) => {
							setSaveNotice( null );
							dispatch( { type: 'update', draft } );
						} }
						onResetAll={ openResetAll }
						onResetTab={ openResetActiveTab }
					/>
				</main>
			</div>
			{ bootstrap?.usageGuide && (
				<UsageGuide
					isOpen={ usageGuideVisible }
					direction={ direction }
					settings={ bootstrap!.settings }
					logoUrl={
						bootstrap?.pluginUrl
							? `${ bootstrap.pluginUrl }assets/img/logo.svg`
							: undefined
					}
					onFinish={ () => setUsageGuideVisible( false ) }
					onOpenStyles={ () => {
						setUsageGuideVisible( false );
						activateTab( 'styles' );
					} }
				/>
			) }
			{ resetIntent && (
				<Modal
					title={ __( 'Reset all', 'melipayamak-otp' ) }
					onRequestClose={ () => setResetIntent( null ) }
					isDismissible
				>
					<div className="otp-app__reset-modal-content">
						<span
							aria-hidden="true"
							className="otp-app__reset-modal-icon otp-app__reset-modal-icon--refresh-alert"
						/>
						<p className="otp-app__reset-modal-text">
							{ resetDescription }
						</p>
						<div className="otp-app__modal-actions">
							<Button
								variant="secondary"
								className="button otp-app__button--neutral"
								onClick={ () => setResetIntent( null ) }
							>
								{ __( 'Cancel', 'melipayamak-otp' ) }
							</Button>
							<Button
								variant="secondary"
								className="button otp-app__button--danger"
								onClick={ confirmReset }
							>
								{ resetConfirmLabel }
							</Button>
						</div>
					</div>
				</Modal>
			) }
		</div>
	);
}
