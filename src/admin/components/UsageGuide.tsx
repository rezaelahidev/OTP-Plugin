import { Guide } from '@wordpress/components';
import { __ } from '@wordpress/i18n';
import type { OtpSettings } from '../settings';

type UsageGuideProps = {
	isOpen: boolean;
	direction: 'rtl' | 'ltr';
	settings: Pick< OtpSettings, 'login_register' | 'advanced' | 'otp' >;
	logoUrl?: string;
	onFinish: () => void;
};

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
 * @param root0 Preview props.
 * @param root0.direction Text direction.
 * @param root0.logoUrl Bundled plugin logo URL.
 * @param root0.registrationEnabled Whether registration is enabled.
 * @param root0.separateForms Whether registration uses a separate form.
 * @param root0.verificationMode Active verification mode.
 * @param root0.otpLength Configured OTP length.
 */
function AuthenticationDemo( {
	direction,
	logoUrl,
	registrationEnabled,
	separateForms,
	verificationMode,
	otpLength,
}: AuthenticationDemoProps ) {
	const showsOtp = verificationMode !== 'password';
	const showsPassword = verificationMode !== 'otp';
	const stagesClassName = showsOtp
		? 'otp-usage-demo__stages has-otp'
		: 'otp-usage-demo__stages is-static';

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
									{ __( 'Example details', 'melipayamak-otp' ) }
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
			<p className="screen-reader-text">
				{ [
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
					.join( ' ' ) }
			</p>
		</div>
	);
}

/**
 * First-use introduction built on the same native Guide component used by WordPress.
 *
 * @param props Guide visibility, direction, settings, and finish callback.
 */
export function UsageGuide( props: UsageGuideProps ) {
	const { isOpen, direction, settings, onFinish } = props;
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
			] }
		/>
	);
}
