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
	 * Checks whether a delivery channel is configured and available.
	 *
	 * @param string $channel Requested delivery channel.
	 * @return bool Whether the channel can deliver OTPs.
	 */
	public function is_available( string $channel ): bool;

	/**
	 * Delivers an OTP to a canonical phone number.
	 *
	 * @param string      $phone_e164 Canonical destination.
	 * @param string      $code Plaintext code; implementations must never log it.
	 * @param bool        $is_test Indicates if the delivery is for testing purposes.
	 * @param int|null    $user_id Verified WordPress user associated with the destination, when known.
	 * @param string|null $channel Requested delivery channel.
	 * @return OtpDeliveryResult|WP_Error Provider-independent delivery outcome.
	 */
	public function deliver( string $phone_e164, string $code, bool $is_test = false, ?int $user_id = null, ?string $channel = null ): OtpDeliveryResult|WP_Error;
}
