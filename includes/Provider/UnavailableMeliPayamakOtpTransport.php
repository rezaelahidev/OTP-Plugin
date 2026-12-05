<?php
/**
 * Fail-closed transport used until the method-specific clients are installed.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Provider;

use WP_Error;

/**
 * Guarantees that selecting a delivery mode cannot trigger an unimplemented call.
 */
final class UnavailableMeliPayamakOtpTransport implements MeliPayamakOtpTransport {

	/**
	 * Rejects direct OTP delivery until M14.2 installs its transport.
	 *
	 * @param MeliPayamakProviderConfiguration $configuration Provider configuration.
	 * @param string                           $destination Provider-compatible recipient.
	 * @param string                           $code Generated OTP.
	 * @return WP_Error Delivery-unavailable error.
	 */
	public function send_direct_otp( MeliPayamakProviderConfiguration $configuration, string $destination, string $code ) {
		return new WP_Error(
			'melipayamak_direct_otp_unavailable',
			__( 'MeliPayamak direct OTP delivery is not available yet.', 'melipayamak-otp' ),
			array( 'status' => 503 )
		);
	}

	/**
	 * Rejects pattern delivery until M14.3 installs its transport.
	 *
	 * @param MeliPayamakProviderConfiguration $configuration Provider configuration.
	 * @param string                           $destination Provider-compatible recipient.
	 * @param array                            $ordered_variables Ordered pattern values.
	 * @return WP_Error Delivery-unavailable error.
	 */
	public function send_pattern( MeliPayamakProviderConfiguration $configuration, string $destination, array $ordered_variables ) {
		return new WP_Error(
			'melipayamak_pattern_unavailable',
			__( 'MeliPayamak pattern delivery is not available yet.', 'melipayamak-otp' ),
			array( 'status' => 503 )
		);
	}
}
