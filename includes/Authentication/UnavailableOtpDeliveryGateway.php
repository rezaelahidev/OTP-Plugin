<?php
/**
 * Safe default transport while no delivery provider has been authorized.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Authentication;

use WP_Error;

/**
 * Prevents accidental SMS/voice delivery until an adapter is explicitly wired.
 */
final class UnavailableOtpDeliveryGateway implements OtpDeliveryGateway {

	/**
	 * Refuses delivery without making a network request.
	 *
	 * @param string $phone_e164 Canonical destination.
	 * @param string $code Plaintext OTP.
	 * @return WP_Error
	 */
	public function deliver( string $phone_e164, string $code ): OtpDeliveryResult|WP_Error {
		return new WP_Error(
			'otp_delivery_unavailable',
			__( 'OTP delivery is not configured.', 'melipayamak-otp' ),
			array( 'status' => 503 )
		);
	}
}
