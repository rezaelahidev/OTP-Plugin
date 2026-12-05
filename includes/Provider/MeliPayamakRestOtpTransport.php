<?php
/**
 * HTTPS REST transport for MeliPayamak OTP and shared-pattern operations.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Provider;

use WP_Error;

/**
 * Sends provider requests through fixed HTTPS endpoints using WordPress HTTP APIs.
 */
final class MeliPayamakRestOtpTransport implements MeliPayamakOtpTransport {

	private const BASE_URL = 'https://rest.payamak-panel.com/api/SendSMS/';
	private const TIMEOUT  = 15;

	/**
	 * Send a code using the provider's fixed OTP message.
	 *
	 * @param MeliPayamakProviderConfiguration $configuration Provider configuration.
	 * @param string                           $destination National-format recipient.
	 * @param string                           $code Generated OTP.
	 * @return true|WP_Error Delivery result.
	 */
	public function send_direct_otp( MeliPayamakProviderConfiguration $configuration, string $destination, string $code ) {
		return $this->request(
			'SendOtp',
			array(
				'username' => $configuration->username(),
				'password' => $configuration->password(),
				'from'     => $configuration->sender(),
				'to'       => $destination,
				'code'     => $code,
			),
			false
		);
	}

	/**
	 * Send an approved pattern using the ordered array-based REST operation.
	 *
	 * @param MeliPayamakProviderConfiguration $configuration Provider configuration.
	 * @param string                           $destination National-format recipient.
	 * @param array                            $ordered_variables Approved pattern arguments.
	 * @return true|WP_Error Delivery result.
	 */
	public function send_pattern( MeliPayamakProviderConfiguration $configuration, string $destination, array $ordered_variables ) {
		return $this->request(
			'BaseServiceNumber',
			array(
				'username' => $configuration->username(),
				'password' => $configuration->password(),
				'text'     => array_values( $ordered_variables ),
				'to'       => $destination,
				'bodyId'   => $configuration->body_id(),
			),
			true
		);
	}

	/**
	 * Execute and normalize one provider operation without exposing provider details.
	 *
	 * @param string $operation Fixed provider operation name.
	 * @param array  $body Form fields.
	 * @param bool   $pattern Whether the operation requires a pattern receipt ID.
	 * @return true|WP_Error
	 */
	private function request( string $operation, array $body, bool $pattern ) {
		$response = wp_remote_post(
			self::BASE_URL . $operation,
			array(
				'timeout'             => self::TIMEOUT,
				'redirection'         => 0,
				'blocking'            => true,
				'sslverify'            => true,
				'reject_unsafe_urls'  => true,
				'limit_response_size' => 16384,
				'headers'             => array(
					'Accept'       => 'application/json',
					'Content-Type' => 'application/x-www-form-urlencoded; charset=UTF-8',
				),
				'body'                => $body,
			)
		);

		if ( is_wp_error( $response ) || 200 !== (int) wp_remote_retrieve_response_code( $response ) ) {
			return $this->delivery_error();
		}

		$raw_payload = trim( (string) wp_remote_retrieve_body( $response ) );
		$payload     = json_decode( $raw_payload, true );
		$value       = is_array( $payload )
			? ( $payload['ReturnValue'] ?? $payload['returnValue'] ?? $payload['Value'] ?? $payload['value'] ?? null )
			: $raw_payload;
		$ret_status  = is_array( $payload ) ? ( $payload['RetStatus'] ?? $payload['retStatus'] ?? null ) : null;
		$receipt     = is_string( $value ) || is_int( $value ) || is_float( $value )
			? trim( (string) $value )
			: '';

		// Provider documentation defines a successful receipt as a unique ID
		// longer than 15 digits; short numeric values are documented error codes.
		if (
			1 !== preg_match( '/^[0-9]{16,}$/D', $receipt ) ||
			( null !== $ret_status && 1 !== (int) $ret_status )
		) {
			return $this->delivery_error();
		}

		return true;
	}

	/**
	 * Return a stable error without leaking provider responses or credentials.
	 *
	 * @return WP_Error
	 */
	private function delivery_error(): WP_Error {
		return new WP_Error(
			'melipayamak_delivery_failed',
			__( 'The SMS provider could not accept the verification message.', 'melipayamak-otp' ),
			array( 'status' => 503 )
		);
	}
}
