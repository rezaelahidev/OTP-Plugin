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
	 * @param string   $phone_e164 Canonical destination.
	 * @param string   $code Plaintext OTP.
	 * @param bool     $is_test Indicates if the delivery is for testing purposes.
	 * @param int|null $user_id Verified recipient account, when known.
	 * @return WP_Error
	 */
	public function is_available( string $channel ): bool {
		return false;
	}

	public function deliver( string $phone_e164, string $code, bool $is_test = false, ?int $user_id = null, ?string $channel = null ): OtpDeliveryResult|WP_Error {
		return new WP_Error(
			'otp_delivery_unavailable',
			__( 'OTP delivery is not configured.', 'melipayamak-otp' ),
			array( 'status' => 503 )
		);
	}
}
