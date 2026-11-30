<?php
/**
 * Defines the boundary for OTP delivery transports.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Authentication;

use WP_Error;

/**
 * Adapter contract implemented by a separately authorized delivery provider.
 */
interface OtpDeliveryGateway {

	/**
	 * Delivers an OTP to a canonical phone number.
	 *
	 * @param string $phone_e164 Canonical destination.
	 * @param string $code Plaintext code; implementations must never log it.
	 * @return true|WP_Error
	 */
	public function deliver( string $phone_e164, string $code );
}
