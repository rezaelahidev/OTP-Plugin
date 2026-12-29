<?php
/**
 * HTTPS SOAP transport for the MeliPayamak SendVoiceOtp operation.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Provider;

use WP_Error;

/**
 * Sends one Voice OTP using the provider's documented SOAP operation.
 *
 * The provider SDK invokes SendVoiceOtp on Voice.asmx with username,
 * password, to, and code. Voice has no sender-line argument.
 */
final class MeliPayamakSoapVoiceOtpTransport implements MeliPayamakVoiceOtpTransport {

	private const ENDPOINT       = 'https://api.payamak-panel.com/post/Voice.asmx';
	private const SOAP_NAMESPACE = 'http://tempuri.org/';
	private const TIMEOUT        = 15;
	private const MAX_LENGTH     = 16384;

	/**
	 * Send a Voice OTP through the SOAP 1.1 endpoint.
	 *
	 * @param MeliPayamakProviderConfiguration $configuration Validated credentials.
	 * @param string                           $destination Provider-compatible recipient.
	 * @param string                           $code Generated OTP.
	 * @return MeliPayamakTransportResult|WP_Error
	 */
	public function send_voice_otp( MeliPayamakProviderConfiguration $configuration, string $destination, string $code ) {
		$body     = $this->build_envelope( $configuration->username(), $configuration->password(), $destination, $code );
		$response = wp_remote_post(
			self::ENDPOINT,
			array(
				'timeout'             => self::TIMEOUT,
				'redirection'         => 0,
				'blocking'            => true,
				'sslverify'           => true,
				'reject_unsafe_urls'  => true,
				'limit_response_size' => self::MAX_LENGTH,
				'headers'             => array(
					'Accept'       => 'text/xml',
					'Content-Type' => 'text/xml; charset=utf-8',
					'SOAPAction'   => '"' . self::SOAP_NAMESPACE . 'SendVoiceOtp"',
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

		$raw_response = (string) wp_remote_retrieve_body( $response );
		if ( '' === $raw_response || strlen( $raw_response ) > self::MAX_LENGTH ) {
			return $this->delivery_error( 'response_invalid' );
		}

		$result = $this->extract_result( $raw_response );
		if ( null === $result || 1 !== preg_match( '/^-?[0-9]+$/D', $result ) ) {
			return $this->delivery_error( 'response_invalid' );
		}

		$known_errors = array(
			'0'    => 'credentials_invalid',
			'2'    => 'insufficient_credit',
			'7'    => 'message_rejected',
			'10'   => 'account_inactive',
			'11'   => 'provider_rejected',
			'12'   => 'account_documents_incomplete',
			'18'   => 'recipient_invalid',
			'19'   => 'daily_limit_reached',
			'-108' => 'provider_ip_blocked',
			'-109' => 'provider_ip_allowlist_required',
			'-110' => 'api_key_required',
			'-111' => 'requester_ip_not_allowed',
			'-112' => 'webservice_disabled',
		);
		if ( isset( $known_errors[ $result ] ) ) {
			return $this->delivery_error( $known_errors[ $result ] );
		}

		// Established MeliPayamak send APIs use long numeric receipt identifiers.
		// Unknown/short values are deliberately not guessed to be accepted.
		if ( strlen( ltrim( $result, '-' ) ) <= 15 || '-' === $result[0] ) {
			return $this->delivery_error( 'response_invalid' );
		}

		return new MeliPayamakTransportResult( $result );
	}

	/**
	 * Build a fixed SOAP envelope; user-controlled values are XML escaped.
	 *
	 * @param string $username Provider username.
	 * @param string $password Provider password/API key.
	 * @param string $destination Recipient phone.
	 * @param string $code OTP.
	 * @return string
	 */
	private function build_envelope( string $username, string $password, string $destination, string $code ): string {
		$escape = static function ( string $value ): string {
			return htmlspecialchars( $value, ENT_XML1 | ENT_QUOTES, 'UTF-8' );
		};

		return '<?xml version="1.0" encoding="utf-8"?>'
			. '<soap:Envelope xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" '
			. 'xmlns:xsd="http://www.w3.org/2001/XMLSchema" '
			. 'xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">'
			. '<soap:Body><SendVoiceOtp xmlns="' . self::SOAP_NAMESPACE . '">'
			. '<username>' . $escape( $username ) . '</username>'
			. '<password>' . $escape( $password ) . '</password>'
			. '<to>' . $escape( $destination ) . '</to>'
			. '<code>' . $escape( $code ) . '</code>'
			. '</SendVoiceOtp></soap:Body></soap:Envelope>';
	}

	/**
	 * Extract the scalar SendVoiceOtpResult without parsing arbitrary XML entities.
	 *
	 * @param string $response SOAP response body.
	 * @return string|null Scalar result, or null for malformed/fault responses.
	 */
	private function extract_result( string $response ): ?string {
		if (
			false !== stripos( $response, '<!DOCTYPE' ) ||
			false !== stripos( $response, '<!ENTITY' ) ||
			1 === preg_match( '/<(?:[A-Za-z_][A-Za-z0-9_.-]*:)?Fault\b/i', $response )
		) {
			return null;
		}

		$tag = '(?:[A-Za-z_][A-Za-z0-9_.-]*:)?SendVoiceOtpResult';
		if ( 1 !== preg_match( '/<' . $tag . '\b[^>]*>(.*?)<\/' . $tag . '\s*>/is', $response, $matches ) ) {
			return null;
		}

		$value = trim( $matches[1] );
		if ( 1 === preg_match( '/^<!\[CDATA\[(.*?)\]\]>$/s', $value, $cdata ) ) {
			$value = $cdata[1];
		} elseif ( false !== strpos( $value, '<' ) || false !== strpos( $value, '>' ) ) {
			return null;
		} else {
			$value = html_entity_decode( $value, ENT_QUOTES | ENT_XML1, 'UTF-8' );
		}
		return trim( $value );
	}

	/**
	 * Return a stable provider error without exposing credentials or raw response data.
	 *
	 * @param string $reason Internal failure category.
	 * @return WP_Error
	 */
	private function delivery_error( string $reason ): WP_Error {
		return new WP_Error(
			'melipayamak_' . $reason,
			__( 'The voice verification provider could not confirm the request.', 'melipayamak-otp' ),
			array( 'status' => 503 )
		);
	}
}
