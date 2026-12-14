import { Guide } from '@wordpress/components';
import { __ } from '@wordpress/i18n';

type UsageGuideProps = {
	isOpen: boolean;
	direction: 'rtl' | 'ltr';
	onFinish: () => void;
};

/**
 * First-use introduction built on the same native Guide component used by WordPress.
 */
export function UsageGuide( {
	isOpen,
	direction,
	onFinish,
}: UsageGuideProps ) {
	if ( ! isOpen ) {
		return null;
	}

	return (
		<Guide
			className="otp-usage-guide"
			contentLabel={ __( 'MeliPayamak OTP usage guide', 'melipayamak-otp' ) }
			finishButtonText={ __( 'Finish', 'melipayamak-otp' ) }
			nextButtonText={ __( 'Next', 'melipayamak-otp' ) }
			previousButtonText={ __( 'Previous', 'melipayamak-otp' ) }
			onFinish={ onFinish }
			pages={ [
				{
					content: (
						<div className="otp-usage-guide__page" dir={ direction }>
							<h1>
								{ __( 'Welcome to MeliPayamak OTP', 'melipayamak-otp' ) }
							</h1>
							<p>
								{ __(
									'Your login and registration form is ready to be added to your website. This short guide shows how it works and how to display it on a page.',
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
