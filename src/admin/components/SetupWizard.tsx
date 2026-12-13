import { Button, Modal, Notice } from '@wordpress/components';
import { useEffect, useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import {
	getSetupWizardStep,
	getSetupWizardStepIndex,
	normalizeSetupWizardState,
	SETUP_WIZARD_STEPS,
	type SetupWizardState,
	type SetupWizardStep,
} from '../setupWizard';

type SetupWizardProps = {
	isOpen: boolean;
	initialState: SetupWizardState;
	endpoint: string;
	nonce: string;
	onClose: () => void;
	direction: 'rtl' | 'ltr';
};

const STEP_COPY: Record<
	SetupWizardStep,
	{ title: string; description: string }
> = {
	welcome: {
		title: __( 'Welcome to MeliPayamak OTP', 'melipayamak-otp' ),
		description: __(
			'Let’s prepare your authentication setup in a few clear steps. You can leave at any time and continue later.',
			'melipayamak-otp'
		),
	},
	provider: {
		title: __( 'SMS provider', 'melipayamak-otp' ),
		description: __(
			'Connect your SMS provider and choose how verification messages will be delivered.',
			'melipayamak-otp'
		),
	},
	authentication: {
		title: __( 'Authentication', 'melipayamak-otp' ),
		description: __(
			'Choose the login and registration experience for your website.',
			'melipayamak-otp'
		),
	},
	appearance: {
		title: __( 'Appearance', 'melipayamak-otp' ),
		description: __(
			'Set the essential appearance of your authentication form.',
			'melipayamak-otp'
		),
	},
	review: {
		title: __( 'Review and finish', 'melipayamak-otp' ),
		description: __(
			'Review the onboarding guide and finish this introduction.',
			'melipayamak-otp'
		),
	},
};

export function SetupWizard( {
	isOpen,
	initialState,
	endpoint,
	nonce,
	onClose,
	direction,
}: SetupWizardProps ) {
	const [ state, setState ] = useState( () =>
		normalizeSetupWizardState( initialState )
	);
	const [ isSaving, setIsSaving ] = useState( false );
	const [ error, setError ] = useState( '' );
	const activeIndex = getSetupWizardStepIndex( state.current_step );
	const activeCopy = STEP_COPY[ state.current_step ];
	const progress = ( ( activeIndex + 1 ) / SETUP_WIZARD_STEPS.length ) * 100;

	useEffect( () => {
		setState( normalizeSetupWizardState( initialState ) );
	}, [ initialState ] );

	async function persist( nextState: SetupWizardState ): Promise< boolean > {
		setIsSaving( true );
		setError( '' );

		try {
			const payload = {
				status: nextState.status,
				current_step: nextState.current_step,
				completed_steps: nextState.completed_steps,
			};
			const response = await window.fetch( endpoint, {
				method: 'POST',
				cache: 'no-store',
				credentials: 'same-origin',
				headers: {
					'Content-Type': 'application/json',
					'X-WP-Nonce': nonce,
				},
				body: JSON.stringify( payload ),
			} );
			const responseData: unknown = await response.json();

			if (
				! response.ok ||
				! responseData ||
				typeof responseData !== 'object'
			) {
				throw new Error(
					__(
						'Setup progress could not be saved. Please try again.',
						'melipayamak-otp'
					)
				);
			}

			setState(
				normalizeSetupWizardState( responseData as SetupWizardState )
			);
			return true;
		} catch ( requestError ) {
			setError(
				requestError instanceof Error
					? requestError.message
					: __(
							'An unexpected error occurred. Please try again.',
							'melipayamak-otp'
					  )
			);
			return false;
		} finally {
			setIsSaving( false );
		}
	}

	async function move(
		navigationDirection: 'next' | 'previous'
	): Promise< void > {
		const nextStep = getSetupWizardStep(
			state.current_step,
			navigationDirection
		);
		const completed = new Set( state.completed_steps );
		if ( navigationDirection === 'next' ) {
			completed.add( state.current_step );
		}

		await persist( {
			...state,
			status: 'in_progress',
			current_step: nextStep,
			completed_steps: Array.from( completed ),
		} );
	}

	async function closeWizard(): Promise< void > {
		const saved = await persist( { ...state, status: 'in_progress' } );
		if ( saved ) {
			onClose();
		}
	}

	async function skipWizard(): Promise< void > {
		const saved = await persist( { ...state, status: 'skipped' } );
		if ( saved ) {
			onClose();
		}
	}

	async function finishWizard(): Promise< void > {
		const saved = await persist( {
			...state,
			status: 'completed',
			current_step: 'review',
			completed_steps: [ ...SETUP_WIZARD_STEPS ],
		} );
		if ( saved ) {
			onClose();
		}
	}

	async function restartWizard(): Promise< void > {
		await persist( {
			status: 'in_progress',
			current_step: 'welcome',
			completed_steps: [],
			updated_at: 0,
		} );
	}

	useEffect( () => {
		if ( isOpen && state.status !== 'in_progress' ) {
			void restartWizard();
		}
		// The wizard only restarts when the dialog is explicitly opened.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [ isOpen ] );

	if ( ! isOpen ) {
		return null;
	}

	return (
		<Modal
			title={ __( 'Setup guide', 'melipayamak-otp' ) }
			onRequestClose={ closeWizard }
			isDismissible={ false }
			isFullScreen
			className="otp-setup-wizard-modal"
		>
			<div className="otp-setup-wizard" dir={ direction }>
				<div className="otp-setup-wizard__surface">
					<header className="otp-setup-wizard__header">
						<p className="otp-setup-wizard__eyebrow">
							{ __(
								'MeliPayamak OTP · Setup',
								'melipayamak-otp'
							) }
						</p>
						<Button
							variant="tertiary"
							className="otp-setup-wizard__button--text"
							onClick={ closeWizard }
							disabled={ isSaving }
							aria-label={ __(
								'Save progress and exit setup',
								'melipayamak-otp'
							) }
						>
							{ __( 'Save and exit', 'melipayamak-otp' ) }
						</Button>
					</header>

					<div
						className="otp-setup-wizard__progress"
						role="progressbar"
						aria-label={ __( 'Setup progress', 'melipayamak-otp' ) }
						aria-valuemin={ 0 }
						aria-valuemax={ 100 }
						aria-valuenow={ Math.round( progress ) }
					>
						<div
							className="otp-setup-wizard__progress-value"
							style={ { width: `${ progress }%` } }
						/>
					</div>

					<div className="otp-setup-wizard__body">
						<nav
							className="otp-setup-wizard__steps"
							aria-label={ __(
								'Setup steps',
								'melipayamak-otp'
							) }
						>
							<ol>
								{ SETUP_WIZARD_STEPS.map( ( step, index ) => (
									<li
										key={ step }
										className={
											step === state.current_step
												? 'is-active'
												: ''
										}
										aria-current={
											step === state.current_step
												? 'step'
												: undefined
										}
									>
										<span className="otp-setup-wizard__step-number">
											{ index + 1 }
										</span>
										<span>{ STEP_COPY[ step ].title }</span>
									</li>
								) ) }
							</ol>
						</nav>

						<main className="otp-setup-wizard__content">
							{ error && (
								<Notice status="error" isDismissible={ false }>
									{ error }
								</Notice>
							) }
							<p className="otp-setup-wizard__step-count">
								{ __( 'Step', 'melipayamak-otp' ) }{ ' ' }
								{ activeIndex + 1 } /{ ' ' }
								{ SETUP_WIZARD_STEPS.length }
							</p>
							<h1 id="otp-setup-wizard-title">
								{ activeCopy.title }
							</h1>
							<p className="otp-setup-wizard__description">
								{ activeCopy.description }
							</p>
							{ state.current_step !== 'welcome' &&
								state.current_step !== 'review' && (
									<div
										className="otp-setup-wizard__placeholder"
										role="status"
									>
										{ __(
											'Configuration options for this step will be available in the next onboarding update. Your existing settings remain unchanged.',
											'melipayamak-otp'
										) }
									</div>
								) }
							{ state.current_step === 'welcome' && (
								<div className="otp-setup-wizard__placeholder">
									{ __(
										'This guided setup will help you prepare the provider, authentication method, and form appearance without changing settings until you choose to save them.',
										'melipayamak-otp'
									) }
								</div>
							) }
							{ state.current_step === 'review' && (
								<div className="otp-setup-wizard__placeholder">
									{ __(
										'This completes the setup guide foundation only. Provider, authentication, and appearance configuration will be added in the remaining onboarding steps.',
										'melipayamak-otp'
									) }
								</div>
							) }
						</main>
					</div>

					<footer className="otp-setup-wizard__footer">
						<Button
							variant="tertiary"
							className="otp-setup-wizard__button--text"
							onClick={ skipWizard }
							disabled={ isSaving }
						>
							{ __( 'Skip setup', 'melipayamak-otp' ) }
						</Button>
						<Button
							variant="secondary"
							className="otp-setup-wizard__button--secondary"
							onClick={ () => move( 'previous' ) }
							disabled={ isSaving || activeIndex === 0 }
						>
							{ __( 'Back', 'melipayamak-otp' ) }
						</Button>
						{ state.current_step === 'review' ? (
							<Button
								variant="primary"
								className="otp-setup-wizard__button--primary"
								onClick={ finishWizard }
								disabled={ isSaving }
							>
								{ __( 'Finish guide', 'melipayamak-otp' ) }
							</Button>
						) : (
							<Button
								variant="primary"
								className="otp-setup-wizard__button--primary"
								onClick={ () => move( 'next' ) }
								disabled={ isSaving }
							>
								{ __( 'Continue', 'melipayamak-otp' ) }
							</Button>
						) }
					</footer>
				</div>
			</div>
		</Modal>
	);
}
