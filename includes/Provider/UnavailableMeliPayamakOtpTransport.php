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

	public function send_direct_otp( MeliPayamakProviderConfiguration $configuration, string $destination, string $code ) {
		return new WP_Error( 'melipayamak_direct_otp_unavailable', __( 'MeliPayamak direct OTP delivery is not available yet.', 'melipayamak-otp' ), array( 'status' => 503 ) );
	}

	public function send_pattern( MeliPayamakProviderConfiguration $configuration, string $destination, array $ordered_variables ) {
		return new WP_Error( 'melipayamak_pattern_unavailable', __( 'MeliPayamak pattern delivery is not available yet.', 'melipayamak-otp' ), array( 'status' => 503 ) );
	}
}
