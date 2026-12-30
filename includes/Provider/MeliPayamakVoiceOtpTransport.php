<?php
/**
 * Contract for the MeliPayamak Voice OTP SOAP operation.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Provider;

use WP_Error;

/** Keeps the Voice SOAP operation independently injectable from SMS transports. */
interface MeliPayamakVoiceOtpTransport {
	/**
	 * Send a generated code through the provider's Voice OTP operation.
	 *
	 * @param MeliPayamakProviderConfiguration $configuration Validated credentials.
	 * @param string                           $destination Provider-compatible recipient.
	 * @param string                           $code Generated OTP.
	 * @return MeliPayamakTransportResult|WP_Error
	 */
	public function send_voice_otp( MeliPayamakProviderConfiguration $configuration, string $destination, string $code );
}
