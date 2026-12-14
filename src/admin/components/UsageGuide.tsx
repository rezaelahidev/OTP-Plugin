import { Guide } from '@wordpress/components';
import { useState } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import type { OtpSettings } from '../settings';

type UsageGuideProps = {
	isOpen: boolean;
	direction: 'rtl' | 'ltr';
	settings: Pick< OtpSettings, 'login_register' | 'advanced' | 'otp' >;
	logoUrl?: string;
	onFinish: () => void;
	onOpenStyles: () => void;
};

const AUTHENTICATION_SHORTCODE = '[melipayamak_otp_auth]';

/**
 * Copies text using the Clipboard API with a legacy browser fallback.
 *
 * @param value Text to copy.
 */
function copyTextToClipboard( value: string ): void {
	const textarea = document.createElement( 'textarea' );
	textarea.value = value;
	textarea.setAttribute( 'readonly', '' );
	textarea.style.position = 'fixed';
	textarea.style.left = '-9999px';
	document.body.appendChild( textarea );
	textarea.select();
	const copied = document.execCommand( 'copy' );
	textarea.remove();

	if ( ! copied ) {
		throw new Error( 'Clipboard copy failed.' );
	}
}

/**
 * Provides a keyboard-accessible shortcode copy control with live feedback.
 */
function ShortcodeCopyControl() {
	const [ copyStatus, setCopyStatus ] = useState<
		'idle' | 'copied' | 'error'
	>( 'idle' );

	async function copyShortcode(): Promise< void > {
		try {
			if ( navigator.clipboard?.writeText ) {
				try {
					await navigator.clipboard.writeText(
						AUTHENTICATION_SHORTCODE
					);
				} catch {
					copyTextToClipboard( AUTHENTICATION_SHORTCODE );
				}
			} else {
				copyTextToClipboard( AUTHENTICATION_SHORTCODE );
			}
			setCopyStatus( 'copied' );
		} catch {
			setCopyStatus( 'error' );
		}
	}

	return (
		<div className="otp-usage-guide__shortcode-control">
			<code dir="ltr">{ AUTHENTICATION_SHORTCODE }</code>
			<button
				className="otp-usage-guide__copy-button"
				type="button"
				onClick={ copyShortcode }
			>
				{ __( 'Copy shortcode', 'melipayamak-otp' ) }
			</button>
			<p
				className="otp-usage-guide__copy-status"
				role="status"
				aria-live="polite"
			>
				{ copyStatus === 'copied'
					? __( 'Shortcode copied.', 'melipayamak-otp' )
					: copyStatus === 'error'
					? __(
							'Copy failed. Select the shortcode text and copy it manually.',
							'melipayamak-otp'
					  )
					: '' }
			</p>
		</div>
	);
}

type AuthenticationDemoProps = {
	direction: 'rtl' | 'ltr';
	logoUrl?: string;
	registrationEnabled: boolean;
	separateForms: boolean;
	verificationMode: OtpSettings[ 'login_register' ][ 'verification_mode' ];
	otpLength: number;
};

/**
 * A non-interactive preview of the Basic authentication template.
 *
 * The preview intentionally has no form, event handlers, or network integration.
 *
 * @param props Preview presentation and authentication-policy values.
 */
function AuthenticationDemo( props: AuthenticationDemoProps ) {
	const {
		direction,
		logoUrl,
		registrationEnabled,
		separateForms,
		verificationMode,
		otpLength,
	} = props;
	const showsOtp = verificationMode !== 'password';
	const showsPassword = verificationMode !== 'otp';
	const stagesClassName = showsOtp
		? 'otp-usage-demo__stages has-otp'
		: 'otp-usage-demo__stages is-static';
	const screenReaderText = [
		showsOtp
			? __(
					'The preview shows phone entry followed by a verification-code step.',
					'melipayamak-otp'
			  )
			: __(
					'The preview shows phone and password sign-in.',
					'melipayamak-otp'
			  ),
		verificationMode === 'both'
			? __(
					'An optional password can also be used for sign-in.',
					'melipayamak-otp'
			  )
			: '',
		registrationEnabled && separateForms
			? __(
					'Login and registration are shown in separate tabs.',
					'melipayamak-otp'
			  )
			: '',
		registrationEnabled && ! separateForms
			? __(
					'One form handles sign-in and registration.',
					'melipayamak-otp'
			  )
			: '',
		! registrationEnabled
			? __( 'Registration is disabled.', 'melipayamak-otp' )
			: '',
	]
		.filter( Boolean )
		.join( ' ' );

	return (
		<div className="otp-usage-demo" dir={ direction } data-template="basic">
			<div className="otp-usage-demo__card" aria-hidden="true">
				<div className="otp-usage-demo__brand">
					{ logoUrl ? (
						<img src={ logoUrl } alt="" />
					) : (
						<span className="otp-usage-demo__brand-mark">MP</span>
					) }
					<span>MeliPayamak OTP</span>
				</div>

				{ separateForms && (
					<div className="otp-usage-demo__tabs">
						<span className="is-active">
							{ __( 'Sign in', 'melipayamak-otp' ) }
						</span>
						<span>
							{ __( 'Create account', 'melipayamak-otp' ) }
						</span>
					</div>
				) }

				{ ! separateForms && registrationEnabled && (
					<p className="otp-usage-demo__mode-label">
						{ __(
							'One form handles sign-in and registration.',
							'melipayamak-otp'
						) }
					</p>
				) }
				{ ! separateForms &&
					registrationEnabled &&
					verificationMode === 'password' && (
						<div className="otp-usage-demo__register-link">
							{ __( 'Create account', 'melipayamak-otp' ) }
						</div>
					) }

				<div className={ stagesClassName }>
					<div className="otp-usage-demo__stage otp-usage-demo__stage--phone">
						<p className="otp-usage-demo__stage-title">
							{ __(
								'Enter your mobile number to continue.',
								'melipayamak-otp'
							) }
						</p>
						<div className="otp-usage-demo__field">
							<span>
								{ __( 'Mobile number', 'melipayamak-otp' ) }
							</span>
							<strong dir="ltr">09•• ••• ••••</strong>
						</div>
						{ separateForms && (
							<div className="otp-usage-demo__field otp-usage-demo__registration-field">
								<span>
									{ __(
										'Additional registration details',
										'melipayamak-otp'
									) }
								</span>
								<strong>
									{ __(
										'Example details',
										'melipayamak-otp'
									) }
								</strong>
							</div>
						) }
						{ showsPassword && (
							<>
								<div className="otp-usage-demo__field">
									<span>
										{ __( 'Password', 'melipayamak-otp' ) }
									</span>
									<strong>••••••••</strong>
								</div>
								{ verificationMode === 'both' && (
									<p className="otp-usage-demo__hint">
										{ __(
											'Use a password or continue with a code.',
											'melipayamak-otp'
										) }
									</p>
								) }
							</>
						) }
						<div className="otp-usage-demo__submit">
							{ verificationMode === 'password'
								? __( 'Sign in', 'melipayamak-otp' )
								: __(
										'Send verification code',
										'melipayamak-otp'
								  ) }
						</div>
					</div>

					{ showsOtp && (
						<div className="otp-usage-demo__stage otp-usage-demo__stage--code">
							<p className="otp-usage-demo__stage-title">
								{ __(
									'Enter the verification code sent to your phone.',
									'melipayamak-otp'
								) }
							</p>
							<span className="otp-usage-demo__field-label">
								{ __( 'Verification code', 'melipayamak-otp' ) }
							</span>
							<div
								className="otp-usage-demo__digits"
								dir="ltr"
								style={ {
									gridTemplateColumns: `repeat(${ otpLength }, minmax(0, 1fr))`,
								} }
							>
								{ Array.from(
									{ length: otpLength },
									( _, index ) => (
										<span key={ index }>
											{ index < 2 ? '•' : '' }
										</span>
									)
								) }
							</div>
							<p className="otp-usage-demo__sent-to">
								{ __( 'Code sent to', 'melipayamak-otp' ) }{ ' ' }
								<bdi dir="ltr">09•• ••• ••••</bdi>
							</p>
							<div className="otp-usage-demo__change">
								{ __( 'Change number', 'melipayamak-otp' ) }
							</div>
							<div className="otp-usage-demo__submit">
								{ __(
									'Verify and continue',
									'melipayamak-otp'
								) }
							</div>
						</div>
					) }
				</div>

				{ ! registrationEnabled && (
					<p className="otp-usage-demo__mode-label">
						{ __( 'Registration is disabled.', 'melipayamak-otp' ) }
					</p>
				) }
			</div>

			<p className="otp-usage-demo__caption">
				{ __(
					'This is a preview of the Basic template.',
					'melipayamak-otp'
				) }{ ' ' }
				{ __( 'Preview only — no code is sent.', 'melipayamak-otp' ) }
			</p>
			<p className="screen-reader-text">{ screenReaderText }</p>
		</div>
	);
}

/**
 * First-use introduction built on the same native Guide component used by WordPress.
 *
 * @param props Guide visibility, direction, settings, and finish callback.
 */
export function UsageGuide( props: UsageGuideProps ) {
	const { isOpen, direction, settings, onFinish, onOpenStyles } = props;
	const registrationEnabled = settings.login_register.registration_enabled;
	const separateForms =
		registrationEnabled && settings.advanced.custom_fields.length > 0;

	if ( ! isOpen ) {
		return null;
	}

	return (
		<Guide
			className="otp-usage-guide"
			contentLabel={ __( 'Usage guide', 'melipayamak-otp' ) }
			finishButtonText={ __( 'Finish guide', 'melipayamak-otp' ) }
			nextButtonText={ __( 'Continue', 'melipayamak-otp' ) }
			previousButtonText={ __( 'Back', 'melipayamak-otp' ) }
			onFinish={ onFinish }
			pages={ [
				{
					content: (
						<div
							className="otp-usage-guide__page"
							dir={ direction }
						>
							<h1>
								{ __(
									'Welcome to MeliPayamak OTP',
									'melipayamak-otp'
								) }
							</h1>
							<p className="otp-usage-guide__intro">
								{ __(
									'Your login and registration form is ready to be added to your website.',
									'melipayamak-otp'
								) }
							</p>
							<AuthenticationDemo
								direction={ direction }
								logoUrl={ props.logoUrl }
								registrationEnabled={ registrationEnabled }
								separateForms={ separateForms }
								verificationMode={
									settings.login_register.verification_mode
								}
								otpLength={ settings.otp.length }
							/>
						</div>
					),
				},
				{
					content: (
						<div
							className="otp-usage-guide__page"
							dir={ direction }
						>
							<h1>
								{ __(
									'Add the form with the WordPress block editor',
									'melipayamak-otp'
								) }
							</h1>
							<ol className="otp-usage-guide__steps">
								<li>
									{ __(
										'Create a new page or edit an existing page.',
										'melipayamak-otp'
									) }
								</li>
								<li>
									{ __(
										'Open the block inserter with the + button.',
										'melipayamak-otp'
									) }
								</li>
								<li>
									{ __(
										'Search for the MeliPayamak authentication block and select it.',
										'melipayamak-otp'
									) }
								</li>
								<li>
									{ __(
										'Publish or update the page, then view it on your website.',
										'melipayamak-otp'
									) }
								</li>
							</ol>
							<div
								className="otp-usage-guide__block-illustration"
								aria-hidden="true"
							>
								<div className="otp-usage-guide__block-toolbar">
									<span className="otp-usage-guide__block-plus">
										+
									</span>
									<span>
										{ __( 'Add block', 'melipayamak-otp' ) }
									</span>
								</div>
								<div className="otp-usage-guide__block-search">
									<span aria-hidden="true">⌕</span>
									<span>
										{ __(
											'Search blocks',
											'melipayamak-otp'
										) }
									</span>
								</div>
								<div className="otp-usage-guide__block-result">
									<span
										className="otp-usage-guide__block-symbol"
										aria-hidden="true"
									>
										▦
									</span>
									<span>
										<strong>
											ورود و ثبت‌نام ملی پیامک
										</strong>
										<code dir="ltr">
											melipayamak-otp/authentication
										</code>
									</span>
								</div>
							</div>
							<p className="screen-reader-text">
								{ __(
									'The block is registered as melipayamak-otp/authentication.',
									'melipayamak-otp'
								) }
							</p>
						</div>
					),
				},
				{
					content: (
						<div
							className="otp-usage-guide__page"
							dir={ direction }
						>
							<h1>
								{ __(
									'Add the form with a shortcode',
									'melipayamak-otp'
								) }
							</h1>
							<p>
								{ __(
									'Use the shortcode in a Shortcode block or supported content area.',
									'melipayamak-otp'
								) }
							</p>
							<ShortcodeCopyControl />
							<ol className="otp-usage-guide__steps">
								<li>
									{ __(
										'Create a new page or edit an existing page.',
										'melipayamak-otp'
									) }
								</li>
								<li>
									{ __(
										'Add a Shortcode block, paste the shortcode, and save or publish the page.',
										'melipayamak-otp'
									) }
								</li>
								<li>
									{ __(
										'View the published page to confirm the form appears.',
										'melipayamak-otp'
									) }
								</li>
							</ol>
							<p>
								{ __(
									'The block and shortcode use the same authentication form. The Basic template is used by default unless another site-wide template is selected.',
									'melipayamak-otp'
								) }
							</p>
							<p>
								{ __(
									'Styles controls the site-wide appearance. Block attributes can override the template or visual options for that block; empty values inherit site-wide settings. Authentication and security rules remain controlled by plugin settings.',
									'melipayamak-otp'
								) }
							</p>
							<button
								className="otp-usage-guide__styles-button"
								type="button"
								onClick={ onOpenStyles }
							>
								{ __(
									'Open Styles settings',
									'melipayamak-otp'
								) }
							</button>
						</div>
					),
				},
			] }
		/>
	);
}
