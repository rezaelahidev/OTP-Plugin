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
	 * Send a custom SMS body through REST Send SMS.
	 *
	 * @param MeliPayamakProviderConfiguration $configuration Provider configuration.
	 * @param string                           $destination Provider-compatible recipient.
	 * @param string                           $text Complete message with generated OTP substituted.
	 * @return true|MeliPayamakTransportResult|WP_Error Delivery result.
	 */
	public function send_custom_sms( MeliPayamakProviderConfiguration $configuration, string $destination, string $text );

	/**
	 * Send through the provider's SmartSMS operation.
	 *
	 * @param MeliPayamakProviderConfiguration $configuration Provider configuration.
	 * @param string                           $destination Provider-compatible recipient.
	 * @param string                           $text Generated OTP content.
	 * @param string                           $from Primary sender line.
	 * @param string                           $from_support_one First fallback sender line.
	 * @param string                           $from_support_two Second fallback sender line.
	 * @return true|MeliPayamakTransportResult|WP_Error Delivery result.
	 */
	public function send_smart_sms(
		MeliPayamakProviderConfiguration $configuration,
		string $destination,
		string $text,
		string $from,
		string $from_support_one,
		string $from_support_two
	);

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
