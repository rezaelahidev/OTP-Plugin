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

	/**
	 * Creates the provider delivery gateway.
	 *
	 * @param MeliPayamakProviderConfiguration $configuration Validated provider configuration.
	 * @param MeliPayamakOtpTransport          $transport Provider transport implementation.
	 * @param MeliPayamakRecipientFormatter    $recipient_formatter Formats canonical destinations.
	 */
	public function __construct(
		private MeliPayamakProviderConfiguration $configuration,
		private MeliPayamakOtpTransport $transport,
		private MeliPayamakRecipientFormatter $recipient_formatter
	) {}

	/**
	 * Dispatch the existing authentication challenge to the configured method.
	 *
	 * @param string $phone_e164 Canonical destination.
	 * @param string $code Generated OTP.
	 * @return true|WP_Error
	 */
	public function deliver( string $phone_e164, string $code ) {
		$destination = $this->recipient_formatter->format( $phone_e164 );
		if ( is_wp_error( $destination ) ) {
			return $destination;
		}

		if ( 'direct_otp' === $this->configuration->mode() ) {
			return $this->transport->send_direct_otp(
				$this->configuration,
				$destination,
				$code
			);
		}

		if ( 'pattern' !== $this->configuration->mode() ) {
			return new WP_Error(
				'melipayamak_delivery_mode_invalid',
				__( 'MeliPayamak delivery is not configured.', 'melipayamak-otp' ),
				array( 'status' => 503 )
			);
		}

		$variables = array();
		foreach ( $this->configuration->variables() as $variable ) {
			$variables[] = 'otp' === $variable['type'] ? $code : $variable['value'];
		}

		return $this->transport->send_pattern(
			$this->configuration,
			$destination,
			$variables
		);
	}
}
