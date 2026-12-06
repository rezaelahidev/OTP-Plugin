/**
 * External dependencies
 */
import { Button, Modal } from '@wordpress/components';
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
import { AdminIcon } from './AdminIcon';

type TextDirection = 'ltr' | 'rtl';

type AdminShellProps = {
	direction: TextDirection;
};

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
	const [ mobilePanelVisible, setMobilePanelVisible ] = useState( false );
	const [ resetConfirmationOpen, setResetConfirmationOpen ] =
		useState( false );
	const activeTabLabel =
		TAB_DEFINITIONS.find( ( tab ) => tab.id === activeTabId )?.label ??
		__( 'Settings sections', 'melipayamak-otp' );
	const backButtonRef = useRef< HTMLButtonElement | null >( null );
	const previousMobilePanelVisible = useRef( mobilePanelVisible );
	const credentialsDirty = hasCredentialChanges(
		credentialUpdates,
		clearProfiles
	);
	const dirty = isSettingsDirty( state ) || credentialsDirty;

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
			state.lifecycle === 'saving'
		) {
			return;
		}

		const validationErrors = validateSettings( state.draft );
		if ( Object.keys( validationErrors ).length ) {
			dispatch( {
				type: 'validation-error',
				fieldErrors: validationErrors,
			} );
			return;
		}

		const submitted = cloneSettings( state.draft );
		const payload = {
			...submitted,
			credential_updates: credentialUpdates,
			clear_profiles: clearProfiles,
		};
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
				return;
			}

			if ( ! isOtpSettings( responseData ) ) {
				dispatch( {
					type: 'save-error',
					message: __(
						'The server returned an invalid settings response. Your draft is still available.',
						'melipayamak-otp'
					),
				} );
				return;
			}

			dispatch( {
				type: 'save-success',
				submitted,
				normalized: responseData,
			} );
			setCredentialUpdates( emptyCredentialUpdates() );
			setClearProfiles( emptyClearProfiles() );
		} catch {
			dispatch( {
				type: 'save-error',
				message: __(
					'The settings could not be saved because the request failed. Your draft is still available.',
					'melipayamak-otp'
				),
			} );
		}
	}

	function resetAll(): void {
		setCredentialUpdates( emptyCredentialUpdates() );
		setClearProfiles( emptyClearProfiles() );
		dispatch( { type: 'reset-all' } );
		setResetConfirmationOpen( false );
	}

	function resetActiveTab(): void {
		if ( activeTabId === 'general' ) {
			setCredentialUpdates( emptyCredentialUpdates() );
			setClearProfiles( emptyClearProfiles() );
		}
		dispatch( { type: 'reset-tab', tabId: activeTabId } );
	}

	const saveDisabled =
		! bootstrapAvailable || state.lifecycle === 'saving' || ! dirty;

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
					error={ state.error }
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
						<AdminIcon
							name={
								direction === 'rtl'
									? 'arrow-right'
									: 'arrow-left'
							}
							size={ 16 }
						/>
						{ __( 'Back to sections', 'melipayamak-otp' ) }
					</button>

					<header className="otp-app__page-header">
						<nav
							className="otp-app__breadcrumbs"
							aria-label={ __( 'Breadcrumb', 'melipayamak-otp' ) }
						>
							<ol>
								<li>
									{ __(
										'MeliPayamak OTP',
										'melipayamak-otp'
									) }
								</li>
								<li aria-current="page">{ activeTabLabel }</li>
							</ol>
						</nav>
						<p className="otp-app__eyebrow">
							{ __( 'MeliPayamak OTP', 'melipayamak-otp' ) }
						</p>
						<h1>{ __( 'OTP settings', 'melipayamak-otp' ) }</h1>
						<p>
							{ __(
								'Manage authentication, OTP delivery, and messaging-provider settings for this site.',
								'melipayamak-otp'
							) }
						</p>
					</header>

					{ ! bootstrapAvailable && (
						<div className="otp-app__error-notice" role="alert">
							{ __(
								'Settings could not be loaded because the admin bootstrap is unavailable or invalid. Contact a site administrator.',
								'melipayamak-otp'
							) }
						</div>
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
						onChange={ ( draft ) =>
							dispatch( { type: 'update', draft } )
						}
						onResetAll={ () => setResetConfirmationOpen( true ) }
						onResetTab={ resetActiveTab }
					/>
					{ resetConfirmationOpen && (
						<Modal
							title={ __( 'Reset all', 'melipayamak-otp' ) }
							onRequestClose={ () =>
								setResetConfirmationOpen( false )
							}
						>
							<p>
								{ __(
									'Reset all settings to plugin defaults? Your changes will remain unsaved until you choose Save settings.',
									'melipayamak-otp'
								) }
							</p>
							<div className="otp-app__modal-actions">
								<Button
									variant="primary"
									isDestructive
									onClick={ resetAll }
								>
									<AdminIcon name="rotate-ccw" size={ 15 } />
									{ __( 'Reset all', 'melipayamak-otp' ) }
								</Button>
							</div>
						</Modal>
					) }
				</main>
			</div>
		</div>
	);
}
