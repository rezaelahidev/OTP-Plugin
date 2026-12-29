<?php
/**
 * Provides a safe, normalized account overview for the admin dashboard.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Provider;

/**
 * Reads verified, read-only account information from MeliPayamak.
 *
 * The dashboard uses GetCredit2 for connection verification, GetUserNumbers
 * for dedicated-line display, and Actions.GetTodaySent for the daily counter.
 */
final class MeliPayamakAccountOverviewService {

	private const CACHE_PREFIX             = 'melipayamak_otp_account_overview_v4_';
	private const LAST_SUCCESS_PREFIX      = 'melipayamak_otp_account_overview_success_v4_';
	private const CACHE_TTL                = 300;
	private const FAILURE_CACHE_TTL        = 30;
	private const REQUEST_TIMEOUT          = 8;
	private const MAX_RESPONSE_SIZE        = 16384;
	private const CREDIT_ENDPOINT          = 'https://rest.payamak-panel.com/api/SendSMS/GetCredit2';
	private const DEDICATED_LINES_ENDPOINT = 'https://rest.payamak-panel.com/api/SendSMS/GetUserNumbers';
	private const TODAY_SENT_ENDPOINT      = 'https://api.payamak-panel.com/post/actions.asmx';
	private const SOAP_NAMESPACE           = 'http://tempuri.org/';

	/**
	 * Returns a cached account overview or fetches a fresh provider snapshot.
	 *
	 * GetCredit2 is checked first. If it succeeds, the two independent read-only
	 * metrics are fetched. A failed GetCredit2 check short-circuits the remaining
	 * calls because the account credentials could not be verified.
	 *
	 * @param bool $force_refresh Whether to invalidate the current account cache.
	 * @return array<string, mixed>
	 */
	public function get_overview( bool $force_refresh = false ): array {
		$credentials = $this->get_legacy_credentials();
		if ( null === $credentials ) {
			return $this->empty_snapshot( 'unconfigured' );
		}

		$cache_suffix = hash_hmac(
			'sha256',
			$credentials['username'] . "\0" . $credentials['password'],
			wp_salt( 'auth' )
		);
		$cache_key    = self::CACHE_PREFIX . $cache_suffix;
		$success_key  = self::LAST_SUCCESS_PREFIX . $cache_suffix;

		if ( $force_refresh ) {
			delete_transient( $cache_key );
		} else {
			$cached = get_transient( $cache_key );
			if ( is_array( $cached ) ) {
				return $cached;
			}
		}

		$credit_result = $this->request_credit2( $credentials['username'], $credentials['password'] );
		if ( is_wp_error( $credit_result ) ) {
			$snapshot = $this->failed_snapshot( 'unavailable', $success_key );
			set_transient( $cache_key, $snapshot, self::FAILURE_CACHE_TTL );
			return $snapshot;
		}

		if ( 'invalid_response' === $credit_result['status'] ) {
			$snapshot = $this->failed_snapshot( 'error', $success_key );
			set_transient( $cache_key, $snapshot, self::FAILURE_CACHE_TTL );
			return $snapshot;
		}

		if ( 'rejected' === $credit_result['status'] ) {
			$snapshot = $this->failed_snapshot( 'unavailable', $success_key );
			set_transient( $cache_key, $snapshot, self::FAILURE_CACHE_TTL );
			return $snapshot;
		}

		$now                                  = gmdate( 'c' );
		$snapshot                             = $this->empty_snapshot( 'connected' );
		$snapshot['connection']['checked_at'] = $now;
		$snapshot['credits']                  = array(
			'status' => 'available',
			'amount' => $credit_result['amount'],
			'unit'   => $credit_result['unit'],
		);

		$lines_result = $this->request_dedicated_lines( $credentials['username'], $credentials['password'] );
		if ( is_wp_error( $lines_result ) || 'rejected' === $lines_result['status'] ) {
			$snapshot['dedicated_lines']['status'] = 'unavailable';
		} elseif ( 'invalid_response' === $lines_result['status'] ) {
			$snapshot['dedicated_lines']['status'] = 'error';
		} else {
			$snapshot['dedicated_lines'] = array(
				'status' => 'available',
				'items'  => $lines_result['items'],
			);
		}

		$today_result = $this->request_today_sent( $credentials['username'], $credentials['password'] );
		if ( is_wp_error( $today_result ) || 'rejected' === $today_result['status'] ) {
			$snapshot['today_sent']['status'] = 'unavailable';
		} elseif ( 'invalid_response' === $today_result['status'] ) {
			$snapshot['today_sent']['status'] = 'error';
		} else {
			$snapshot['today_sent'] = array(
				'status' => 'available',
				'count'  => $today_result['count'],
			);
		}

		$snapshot['fetched_at'] = $now;
		$snapshot['stale']      = false;

		set_transient( $cache_key, $snapshot, self::CACHE_TTL );
		set_transient( $success_key, $snapshot, DAY_IN_SECONDS );

		return $snapshot;
	}

	/**
	 * Invalidates only the current account overview cache.
	 */
	public function invalidate_cache(): void {
		$credentials = $this->get_legacy_credentials();
		if ( null === $credentials ) {
			return;
		}

		$cache_suffix = hash_hmac(
			'sha256',
			$credentials['username'] . "\0" . $credentials['password'],
			wp_salt( 'auth' )
		);
		delete_transient( self::CACHE_PREFIX . $cache_suffix );
	}

	/**
	 * Reads the selected Legacy WebService credentials without exposing them.
	 *
	 * @return array{username:string,password:string}|null
	 */
	private function get_legacy_credentials(): ?array {
		$settings    = get_option( 'melipayamak_otp_settings', array() );
		$settings    = is_array( $settings ) ? $settings : array();
		$credentials = isset( $settings['credentials'] ) && is_array( $settings['credentials'] )
			? $settings['credentials']
			: array();
		$legacy      = isset( $credentials['legacy_webservice'] ) && is_array( $credentials['legacy_webservice'] )
			? $credentials['legacy_webservice']
			: array();

		$username = isset( $legacy['username'] ) && is_string( $legacy['username'] )
			? trim( $legacy['username'] )
			: '';
		$password = isset( $legacy['password'] ) && is_string( $legacy['password'] )
			? $legacy['password']
			: '';

		if (
			'legacy_webservice' !== ( $credentials['auth_model'] ?? '' ) ||
			'' === $username ||
			'' === trim( $password )
		) {
			return null;
		}

		return array(
			'username' => $username,
			'password' => $password,
		);
	}

	/**
	 * Calls the fixed, read-only GetCredit2 REST endpoint. The provider returns account credit in Iranian rials.
	 *
	 * @param string $username Legacy WebService username.
	 * @param string $password Legacy WebService API password.
	 * @return array{status:string,amount?:string,unit?:string}|\WP_Error
	 */
	private function request_credit2( string $username, string $password ) {
		$body = wp_json_encode(
			array(
				'username' => $username,
				'password' => $password,
			)
		);

		if ( ! is_string( $body ) ) {
			return new \WP_Error( 'melipayamak_account_request_encoding_error' );
		}

		$response = wp_remote_post(
			self::CREDIT_ENDPOINT,
			array(
				'timeout'             => self::REQUEST_TIMEOUT,
				'redirection'         => 0,
				'blocking'            => true,
				'sslverify'           => true,
				'reject_unsafe_urls'  => true,
				'limit_response_size' => self::MAX_RESPONSE_SIZE,
				'headers'             => array(
					'Accept'       => 'application/json',
					'Content-Type' => 'application/json; charset=utf-8',
				),
				'body'                => $body,
			)
		);

		if ( is_wp_error( $response ) ) {
			return $response;
		}

		if ( 200 !== (int) wp_remote_retrieve_response_code( $response ) ) {
			return new \WP_Error( 'melipayamak_account_http_error' );
		}

		$content_type = wp_remote_retrieve_header( $response, 'content-type' );
		if ( ! is_string( $content_type ) || false === stripos( $content_type, 'application/json' ) ) {
			return array( 'status' => 'invalid_response' );
		}

		$payload = json_decode(
			(string) wp_remote_retrieve_body( $response ),
			true,
			512,
			JSON_BIGINT_AS_STRING
		);

		if (
			! is_array( $payload ) ||
			! array_key_exists( 'RetStatus', $payload ) ||
			! array_key_exists( 'StrRetStatus', $payload ) ||
			! is_string( $payload['StrRetStatus'] ) ||
			! array_key_exists( 'Value', $payload )
		) {
			return array( 'status' => 'invalid_response' );
		}

		$ret_status = $payload['RetStatus'];
		if (
			! is_int( $ret_status ) &&
			( ! is_string( $ret_status ) || 1 !== preg_match( '/^[0-9]+$/D', $ret_status ) )
		) {
			return array( 'status' => 'invalid_response' );
		}

		if (
			1 !== (int) $ret_status ||
			0 !== strcasecmp( trim( $payload['StrRetStatus'] ), 'ok' )
		) {
			return array( 'status' => 'rejected' );
		}

		$value = $payload['Value'];
		if (
			! is_string( $value ) ||
			1 !== preg_match( '/^[0-9]+(?:\.[0-9]+)?$/D', trim( $value ) )
		) {
			return array( 'status' => 'invalid_response' );
		}

		return array(
			'status' => 'success',
			'amount' => trim( $value ),
			'unit'   => 'rial',
		);
	}

	/**
	 * Reads the provider's dedicated sender-line inventory through GetUserNumbers.
	 *
	 * The documented REST response exposes a MyBase status envelope and Data
	 * records whose Number field is the displayable dedicated line. No
	 * active/inactive meaning is inferred from this inventory.
	 *
	 * @param string $username Legacy WebService username.
	 * @param string $password Legacy WebService API password.
	 * @return array{status:string,items?:array<int,string>}|\WP_Error
	 */
	private function request_dedicated_lines( string $username, string $password ) {
		$body = http_build_query(
			array(
				'username' => $username,
				'password' => $password,
			),
			'',
			'&',
			PHP_QUERY_RFC3986
		);

		$response = wp_remote_post(
			self::DEDICATED_LINES_ENDPOINT,
			array(
				'timeout'             => self::REQUEST_TIMEOUT,
				'redirection'         => 0,
				'blocking'            => true,
				'sslverify'           => true,
				'reject_unsafe_urls'  => true,
				'limit_response_size' => self::MAX_RESPONSE_SIZE,
				'headers'             => array(
					'Accept'       => 'application/json',
					'Content-Type' => 'application/x-www-form-urlencoded; charset=utf-8',
				),
				'body'                => $body,
			)
		);

		if ( is_wp_error( $response ) ) {
			return $response;
		}
		if ( 200 !== (int) wp_remote_retrieve_response_code( $response ) ) {
			return new \WP_Error( 'melipayamak_dedicated_lines_http_error' );
		}

		$content_type = wp_remote_retrieve_header( $response, 'content-type' );
		if ( ! is_string( $content_type ) || false === stripos( $content_type, 'application/json' ) ) {
			return array( 'status' => 'invalid_response' );
		}

		$payload = json_decode(
			(string) wp_remote_retrieve_body( $response ),
			true,
			512,
			JSON_BIGINT_AS_STRING
		);
		if ( ! is_array( $payload ) ) {
			return array( 'status' => 'invalid_response' );
		}

		$meta = isset( $payload['MyBase'] ) && is_array( $payload['MyBase'] )
			? $payload['MyBase']
			: $payload;

		if (
			! isset( $meta['RetStatus'], $meta['StrRetStatus'] ) ||
			! is_string( $meta['StrRetStatus'] )
		) {
			return array( 'status' => 'invalid_response' );
		}

		$ret_status = $meta['RetStatus'];
		if (
			! is_int( $ret_status ) &&
			( ! is_string( $ret_status ) || 1 !== preg_match( '/^-?[0-9]+$/D', $ret_status ) )
		) {
			return array( 'status' => 'invalid_response' );
		}

		if ( 1 !== (int) $ret_status || 0 !== strcasecmp( trim( $meta['StrRetStatus'] ), 'ok' ) ) {
			return array( 'status' => 'rejected' );
		}

		if (
			isset( $meta['Value'] ) &&
			( ! is_string( $meta['Value'] ) || 0 !== strcasecmp( trim( $meta['Value'] ), 'ok' ) )
		) {
			return array( 'status' => 'invalid_response' );
		}

		if ( ! isset( $payload['Data'] ) || ! is_array( $payload['Data'] ) ) {
			return array( 'status' => 'invalid_response' );
		}

		$items = array();
		foreach ( $payload['Data'] as $record ) {
			if (
				! is_array( $record ) ||
				! isset( $record['Number'] ) ||
				! is_string( $record['Number'] )
			) {
				return array( 'status' => 'invalid_response' );
			}

			$number = trim( $record['Number'] );
			if (
				'' === $number ||
				strlen( $number ) > 64 ||
				1 === preg_match( '/[\x00-\x1F\x7F]/', $number )
			) {
				return array( 'status' => 'invalid_response' );
			}

			$items[] = $number;
		}

		return array(
			'status' => 'success',
			'items'  => array_values( array_unique( $items ) ),
		);
	}

	/**
	 * Reads today's sent count from the secure Actions SOAP endpoint.
	 *
	 * The provider returns GetTodaySentResult as an integer counter. The
	 * counter is displayed as returned; no local date or timezone is inferred.
	 *
	 * @param string $username Legacy WebService username.
	 * @param string $password Legacy WebService API password.
	 * @return array{status:string,count?:int}|\WP_Error
	 */
	private function request_today_sent( string $username, string $password ) {
		$escape = static function ( string $value ): string {
			return htmlspecialchars( $value, ENT_XML1 | ENT_QUOTES, 'UTF-8' );
		};

		$body = '<?xml version="1.0" encoding="utf-8"?>'
			. '<soap:Envelope xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" '
			. 'xmlns:xsd="http://www.w3.org/2001/XMLSchema" '
			. 'xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">'
			. '<soap:Body><GetTodaySent xmlns="' . self::SOAP_NAMESPACE . '">'
			. '<username>' . $escape( $username ) . '</username>'
			. '<password>' . $escape( $password ) . '</password>'
			. '</GetTodaySent></soap:Body></soap:Envelope>';

		$response = wp_remote_post(
			self::TODAY_SENT_ENDPOINT,
			array(
				'timeout'             => self::REQUEST_TIMEOUT,
				'redirection'         => 0,
				'blocking'            => true,
				'sslverify'           => true,
				'reject_unsafe_urls'  => true,
				'limit_response_size' => self::MAX_RESPONSE_SIZE,
				'headers'             => array(
					'Accept'       => 'text/xml',
					'Content-Type' => 'text/xml; charset=utf-8',
					'SOAPAction'   => '"' . self::SOAP_NAMESPACE . 'GetTodaySent"',
				),
				'body'                => $body,
			)
		);

		if ( is_wp_error( $response ) ) {
			return $response;
		}
		if ( 200 !== (int) wp_remote_retrieve_response_code( $response ) ) {
			return new \WP_Error( 'melipayamak_today_sent_http_error' );
		}

		$content_type = wp_remote_retrieve_header( $response, 'content-type' );
		if (
			! is_string( $content_type ) ||
			( false === stripos( $content_type, 'text/xml' ) && false === stripos( $content_type, 'application/soap+xml' ) )
		) {
			return array( 'status' => 'invalid_response' );
		}

		$raw_response = (string) wp_remote_retrieve_body( $response );
		if ( '' === $raw_response || strlen( $raw_response ) > self::MAX_RESPONSE_SIZE ) {
			return array( 'status' => 'invalid_response' );
		}

		$result = $this->extract_today_sent_result( $raw_response );
		if ( null === $result || 1 !== preg_match( '/^-?[0-9]+$/D', $result ) ) {
			return array( 'status' => 'invalid_response' );
		}

		$count = filter_var( $result, FILTER_VALIDATE_INT );
		if ( false === $count ) {
			return array( 'status' => 'invalid_response' );
		}
		if ( $count < 0 ) {
			return array( 'status' => 'rejected' );
		}

		return array(
			'status' => 'success',
			'count'  => $count,
		);
	}

	/**
	 * Extracts the scalar GetTodaySentResult without resolving XML entities.
	 *
	 * @param string $response SOAP response body.
	 * @return string|null Scalar result, or null for malformed/fault responses.
	 */
	private function extract_today_sent_result( string $response ): ?string {
		if (
			false !== stripos( $response, '<!DOCTYPE' ) ||
			false !== stripos( $response, '<!ENTITY' ) ||
			1 === preg_match( '/<(?:[A-Za-z_][A-Za-z0-9_.-]*:)?Fault\b/i', $response ) ||
			1 !== preg_match( '/<(?:[A-Za-z_][A-Za-z0-9_.-]*:)?Envelope\b/i', $response ) ||
			1 !== preg_match( '/<(?:[A-Za-z_][A-Za-z0-9_.-]*:)?Body\b/i', $response )
		) {
			return null;
		}

		$tag = '(?:[A-Za-z_][A-Za-z0-9_.-]*:)?GetTodaySentResult';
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
	 * Creates a normalized snapshot with no unsupported dashboard concepts.
	 *
	 * @param string $connection_status Connection state.
	 * @return array<string, mixed>
	 */
	private function empty_snapshot( string $connection_status ): array {
		$unavailable = array( 'status' => 'unavailable' );

		return array(
			'connection'      => array(
				'status'     => $connection_status,
				'checked_at' => null,
			),
			'dedicated_lines' => array_merge(
				$unavailable,
				array( 'items' => array() )
			),
			'today_sent'      => array_merge(
				$unavailable,
				array( 'count' => null )
			),
			'credits'         => array_merge(
				$unavailable,
				array(
					'amount' => null,
					'unit'   => null,
				)
			),
			'fetched_at'      => gmdate( 'c' ),
			'stale'           => false,
		);
	}

	/**
	 * Returns a safe failure state or the last successful normalized snapshot.
	 *
	 * @param string $status Failure status.
	 * @param string $success_key Last-success transient key.
	 * @return array<string, mixed>
	 */
	private function failed_snapshot( string $status, string $success_key ): array {
		$previous = get_transient( $success_key );
		if ( is_array( $previous ) ) {
			$previous['stale'] = true;
			return $previous;
		}

		$snapshot                             = $this->empty_snapshot( $status );
		$snapshot['connection']['checked_at'] = gmdate( 'c' );
		$snapshot['credits']['status']        = $status;

		return $snapshot;
	}
}
