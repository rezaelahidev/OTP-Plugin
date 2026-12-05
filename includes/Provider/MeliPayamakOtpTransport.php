<?php
/**
 * Contract for MeliPayamak OTP transport implementations.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Provider;

use WP_Error;

/**
 * Provider-specific HTTP operations stay behind this injectable infrastructure contract.
 */
interface MeliPayamakOtpTransport {

	/**
	 * Send through the provider's direct OTP operation.
	 *
	 * @param MeliPayamakProviderConfiguration $configuration Provider configuration.
	 * @param string                           $destination Provider-compatible recipient.
	 * @param string                           $code Generated OTP.
	 * @return true|MeliPayamakTransportResult|WP_Error Delivery result.
	 */
	public function send_direct_otp( MeliPayamakProviderConfiguration $configuration, string $destination, string $code );

	/**
	 * Send through an approved provider pattern.
	 *
	 * @param MeliPayamakProviderConfiguration $configuration Provider configuration.
	 * @param string                           $destination Provider-compatible recipient.
	 * @param array                            $ordered_variables Variables in approved pattern order.
	 * @return true|MeliPayamakTransportResult|WP_Error Delivery result.
	 */
	public function send_pattern( MeliPayamakProviderConfiguration $configuration, string $destination, array $ordered_variables );
}
