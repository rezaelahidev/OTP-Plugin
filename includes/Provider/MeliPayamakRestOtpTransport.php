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
	 * @return MeliPayamakTransportResult|WP_Error Delivery result.
	 */
	public function send_direct_otp( MeliPayamakProviderConfiguration $configuration, string $destination, string $code ) {
		return $this->request(
			'SendOTP',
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
	 * Send the complete administrator-defined message through REST Send SMS.
	 *
	 * @param MeliPayamakProviderConfiguration $configuration Provider configuration.
	 * @param string                           $destination National-format recipient.
	 * @param string                           $text Message after OTP substitution.
	 * @return MeliPayamakTransportResult|WP_Error
	 */
	public function send_custom_sms( MeliPayamakProviderConfiguration $configuration, string $destination, string $text ) {
		return $this->request(
			'SendSMS',
			array(
				'username' => $configuration->username(),
				'password' => $configuration->password(),
				'from'     => $configuration->sender(),
				'to'       => $destination,
				'text'     => $text,
				'isFlash'  => false,
			),
			false,
			true
		);
	}

	/**
	 * Send generated OTP content through the provider's SmartSMS REST operation.
	 *
	 * The official MeliPayamak PHP REST client uses POST form fields at
	 * /api/Smartsms/Send. Keep this request separate from the JSON SendOTP and
	 * BaseServiceNumber operations.
	 *
	 * @param MeliPayamakProviderConfiguration $configuration Provider configuration.
	 * @param string                           $destination National-format recipient.
	 * @param string                           $text Generated OTP content.
	 * @param string                           $from Primary sender line.
	 * @param string                           $from_support_one First fallback sender line.
	 * @param string                           $from_support_two Second fallback sender line.
	 * @return MeliPayamakTransportResult|WP_Error Delivery result.
	 */
	public function send_smart_sms(
		MeliPayamakProviderConfiguration $configuration,
		string $destination,
		string $text,
		string $from,
		string $from_support_one,
		string $from_support_two
	) {
		$body = http_build_query(
			array(
				'username'       => $configuration->username(),
				'password'       => $configuration->password(),
				'to'             => $destination,
				'text'           => $text,
				'from'           => $from,
				'fromSupportOne' => $from_support_one,
				'fromSupportTwo' => $from_support_two,
			),
			'',
			'&',
			PHP_QUERY_RFC3986
		);

		$response = wp_remote_post(
			'https://rest.payamak-panel.com/api/Smartsms/Send',
			array(
				'timeout'             => self::TIMEOUT,
				'redirection'         => 0,
				'blocking'            => true,
				'sslverify'           => true,
				'reject_unsafe_urls'  => true,
				'limit_response_size' => 16384,
				'headers'             => array(
					'Accept'       => 'application/json',
					'Content-Type' => 'application/x-www-form-urlencoded; charset=utf-8',
				),
				'body'                => $body,
			)
		);

		if ( is_wp_error( $response ) ) {
			return $this->delivery_error( 'transport_failed' );
		}

		if ( 200 !== (int) wp_remote_retrieve_response_code( $response ) ) {
			return $this->delivery_error( 'http_failed' );
		}

		$raw_payload = trim( (string) wp_remote_retrieve_body( $response ) );
		$payload     = json_decode( $raw_payload, true, 512, JSON_BIGINT_AS_STRING );

		if (
			! is_array( $payload ) ||
			! array_key_exists( 'Value', $payload ) ||
			! array_key_exists( 'RetStatus', $payload )
		) {
			return $this->delivery_error( 'response_invalid' );
		}

		$ret_status = $payload['RetStatus'];
		if (
			! is_int( $ret_status ) &&
			( ! is_string( $ret_status ) || 1 !== preg_match( '/^[0-9]+$/D', $ret_status ) )
		) {
			return $this->delivery_error( 'response_invalid' );
		}

		$value   = $payload['Value'];
		$receipt = is_string( $value ) || is_int( $value )
			? trim( (string) $value )
			: '';

		if ( 1 !== (int) $ret_status ) {
			return $this->delivery_error( 'provider_rejected', 'SendSmartSMS', $receipt );
		}

		if ( 1 !== preg_match( '/^[0-9]+$/D', $receipt ) ) {
			return $this->delivery_error( 'response_invalid' );
		}

		return new MeliPayamakTransportResult( $receipt );
	}

	/**
	 * Send an approved pattern using the REST operation's ordered, semicolon-delimited text value.
	 *
	 * @param MeliPayamakProviderConfiguration $configuration Provider configuration.
	 * @param string                           $destination National-format recipient.
	 * @param array                            $ordered_variables Ordered pattern arguments.
	 * @return MeliPayamakTransportResult|WP_Error Delivery result.
	 */
	public function send_pattern( MeliPayamakProviderConfiguration $configuration, string $destination, array $ordered_variables ) {
		return $this->request(
			'BaseServiceNumber',
			array(
				'username' => $configuration->username(),
				'password' => $configuration->password(),
				'text'     => implode( ';', array_values( $ordered_variables ) ),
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
	 * @param array  $body Provider request parameters.
	 * @param bool   $form_encoded Send form-encoded parameters instead of JSON.
	 * @param bool   $require_long_receipt Whether this operation requires a 16-digit receipt.
	 * @return MeliPayamakTransportResult|WP_Error
	 */
	private function request( string $operation, array $body, bool $require_long_receipt, bool $form_encoded = false ) {
		if ( $form_encoded ) {
			$request_body = http_build_query( $body, '', '&', PHP_QUERY_RFC3986 );
			$content_type = 'application/x-www-form-urlencoded; charset=utf-8';
		} else {
			$request_body = wp_json_encode( $body );
			$content_type = 'application/json; charset=utf-8';
		}
		if ( ! is_string( $request_body ) ) {
			return $this->delivery_error( 'request_encoding_failed' );
		}

		$response = wp_remote_post(
			self::BASE_URL . $operation,
			array(
				'timeout'             => self::TIMEOUT,
				'redirection'         => 0,
				'blocking'            => true,
				'sslverify'           => true,
				'reject_unsafe_urls'  => true,
				'limit_response_size' => 16384,
				'headers'             => array(
					'Accept'       => 'application/json',
					'Content-Type' => $content_type,
				),
				'body'                => $request_body,
			)
		);

		if ( is_wp_error( $response ) ) {
			return $this->delivery_error( 'transport_failed' );
		}

		if ( 200 !== (int) wp_remote_retrieve_response_code( $response ) ) {
			return $this->delivery_error( 'http_failed' );
		}

		$raw_payload = trim( (string) wp_remote_retrieve_body( $response ) );
		$payload     = json_decode( $raw_payload, true, 512, JSON_BIGINT_AS_STRING );

		// The official REST contract is a JSON object with both Value and RetStatus.
		// Do not accept legacy scalar bodies or SDK-specific response envelopes.
		if (
			! is_array( $payload ) ||
			! array_key_exists( 'Value', $payload ) ||
			! array_key_exists( 'RetStatus', $payload )
		) {
			return $this->delivery_error( 'response_invalid' );
		}

		$ret_status = $payload['RetStatus'];
		if (
			! is_int( $ret_status ) &&
			( ! is_string( $ret_status ) || 1 !== preg_match( '/^[0-9]+$/D', $ret_status ) )
		) {
			return $this->delivery_error( 'response_invalid' );
		}

		$value   = $payload['Value'];
		$receipt = is_string( $value ) || is_int( $value )
			? trim( (string) $value )
			: '';

		if ( 1 !== (int) $ret_status ) {
			$has_provider_error_code = $this->is_known_provider_error( $operation, $receipt );
			$status_code             = $has_provider_error_code
				? $receipt
				: (string) (int) $ret_status;

			return $this->delivery_error( 'provider_rejected', $operation, $status_code );
		}

		if ( 1 !== preg_match( '/^[0-9]+$/D', $receipt ) ) {
			return $this->delivery_error( 'response_invalid' );
		}

		// BaseServiceNumber documents a single record ID longer than 15 digits.
		if ( $require_long_receipt && strlen( $receipt ) <= 15 ) {
			return $this->delivery_error( 'provider_rejected', $operation, $receipt );
		}

		return new MeliPayamakTransportResult( $receipt );
	}

	/**
	 * Checks whether a short numeric value is a documented error for this operation.
	 *
	 * Direct OTP and SendSMS document explicit numeric error values; pattern
	 * receipts are separately required to be longer than 15 digits.
	 *
	 * @param string $operation Provider operation.
	 * @param string $code Provider response value.
	 * @return bool
	 */
	private function is_known_provider_error( string $operation, string $code ): bool {
		$common = array( '0', '2', '7', '10', '11', '12', '18', '19', '-108', '-109', '-110', '-111', '-112' );
		$method = in_array( $operation, array( 'SendOTP', 'SendSMS' ), true )
			? array( '3', '4', '5', '6', '9', '14', '15', '16', '17', '-100' )
			: ( 'BaseServiceNumber' === $operation ? array( '-10', '-6', '-5', '-4', '-3', '-2', '-1', '6' ) : array() );

		return in_array( $code, array_merge( $common, $method ), true );
	}

	/**
	 * Return a stable, method-aware error without leaking provider details.
	 *
	 * @param string      $kind Internal failure category.
	 * @param string|null $operation Provider operation.
	 * @param string|null $provider_code Provider response code.
	 * @return WP_Error
	 */
	private function delivery_error( string $kind, ?string $operation = null, ?string $provider_code = null ): WP_Error {
		$common  = array(
			'-112' => 'webservice_disabled',
			'-111' => 'requester_ip_not_allowed',
			'-110' => 'api_key_required',
			'-109' => 'provider_ip_allowlist_required',
			'-108' => 'provider_ip_blocked',
			'0'    => 'credentials_invalid',
			'2'    => 'insufficient_credit',
			'7'    => 'message_rejected',
			'10'   => 'account_inactive',
			'11'   => 'provider_rejected',
			'12'   => 'account_documents_incomplete',
			'18'   => 'recipient_invalid',
			'19'   => 'daily_limit_reached',
		);
		$direct  = array(
			'-100' => 'provider_parameter_invalid',
			'3'    => 'daily_limit_reached',
			'4'    => 'volume_limit_reached',
			'5'    => 'sender_invalid',
			'6'    => 'sender_not_allowed_or_provider_updating',
			'9'    => 'sender_not_allowed',
			'14'   => 'message_rejected',
			'15'   => 'sender_policy_rejected',
			'16'   => 'recipient_not_found',
			'17'   => 'message_empty',
		);
		$pattern = array(
			'-10' => 'pattern_variable_rejected',
			'-6'  => 'provider_internal_error',
			'-5'  => 'pattern_variables_mismatch',
			'-4'  => 'pattern_body_not_approved',
			'-3'  => 'pattern_sender_not_configured',
			'-2'  => 'recipient_count_invalid',
			'-1'  => 'pattern_service_disabled',
			'6'   => 'provider_maintenance',
		);

		$code_map = $common;
		if ( in_array( $operation, array( 'SendOTP', 'SendSMS' ), true ) ) {
			$code_map = array_merge( $code_map, $direct );
		} elseif ( 'BaseServiceNumber' === $operation ) {
			$code_map = array_merge( $code_map, $pattern );
		}

		$error_code = 'melipayamak_' . ( isset( $code_map[ (string) $provider_code ] ) ? $code_map[ (string) $provider_code ] : $kind );

		return new WP_Error(
			$error_code,
			__( 'The SMS provider could not accept the verification message.', 'melipayamak-otp' ),
			array( 'status' => 503 )
		);
	}
}
