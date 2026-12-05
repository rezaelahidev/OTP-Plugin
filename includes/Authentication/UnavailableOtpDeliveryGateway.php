<?php
/**
 * Safe default transport while no delivery provider has been authorized.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Authentication;

/**
 * Prevents accidental SMS/voice delivery until an adapter is explicitly wired.
 */
final class UnavailableOtpDeliveryGateway implements OtpDeliveryGateway {

	/**
	 * Refuses delivery without making a network request.
	 *
	 * @param string $phone_e164 Canonical destination.
	 * @param string $code Plaintext OTP.
	 * @return OtpDeliveryResult
	 */
	public function deliver( string $phone_e164, string $code ): OtpDeliveryResult {
		return OtpDeliveryResult::rejected( 'delivery_unavailable' );
	}
}
