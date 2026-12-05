<?php
/**
 * MeliPayamak implementation of the authentication OTP delivery boundary.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Provider;

use Melipayamak\Otp\Authentication\OtpDeliveryGateway;
use WP_Error;

/**
 * Routes OTP delivery to the explicitly configured provider method.
 */
final class MeliPayamakOtpDeliveryGateway implements OtpDeliveryGateway {

	public function __construct(
		private MeliPayamakProviderConfiguration $configuration,
		private MeliPayamakOtpTransport $transport
	) {}

	/**
	 * Dispatch the existing authentication challenge to the configured method.
	 *
	 * @param string $phone_e164 Canonical destination.
	 * @param string $code Generated OTP.
	 * @return true|WP_Error
	 */
	public function deliver( string $phone_e164, string $code ) {
		if ( 'direct_otp' === $this->configuration->mode() ) {
			return $this->transport->send_direct_otp( $this->configuration, $phone_e164, $code );
		}

		if ( 'pattern' !== $this->configuration->mode() ) {
			return new WP_Error( 'melipayamak_delivery_mode_invalid', __( 'MeliPayamak delivery is not configured.', 'melipayamak-otp' ), array( 'status' => 503 ) );
		}

		$variables = array();
		foreach ( $this->configuration->variables() as $variable ) {
			$variables[] = 'otp' === $variable['type'] ? $code : $variable['value'];
		}

		return $this->transport->send_pattern( $this->configuration, $phone_e164, $variables );
	}
}
