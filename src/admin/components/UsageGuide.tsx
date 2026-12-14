import { Guide } from '@wordpress/components';
import { __ } from '@wordpress/i18n';

type UsageGuideProps = {
	isOpen: boolean;
	direction: 'rtl' | 'ltr';
	onFinish: () => void;
};

/**
 * First-use introduction built on the same native Guide component used by WordPress.
 *
 * @param props Guide visibility, direction, and finish callback.
 */
export function UsageGuide( props: UsageGuideProps ) {
	const { isOpen, direction, onFinish } = props;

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
							<p>
								{ __(
									'Your login and registration form is ready to be added to your website.',
									'melipayamak-otp'
								) }
							</p>
						</div>
					),
				},
			] }
		/>
	);
}
