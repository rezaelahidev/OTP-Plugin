<?php
/**
 * Provides a safe, normalized account overview for the admin dashboard.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Provider;

/**
 * Reads account credit through MeliPayamak's read-only REST GetCredit operation.
 *
 * Other dashboard metrics stay unavailable until their response contracts are verified.
 */
final class MeliPayamakAccountOverviewService {

	private const CACHE_PREFIX = 'melipayamak_otp_account_overview_v2_';
	private const LAST_SUCCESS_PREFIX = 'melipayamak_otp_account_overview_success_v2_';
	private const CACHE_TTL = 300;
	private const FAILURE_CACHE_TTL = 30;
	private const REQUEST_TIMEOUT = 15;
	private const CREDIT_ENDPOINT = 'https://rest.payamak-panel.com/api/SendSMS/GetCredit';

	/**
	 * Returns a cached account overview or fetches a fresh provider snapshot.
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

		$result = $this->request_credit( $credentials['username'], $credentials['password'] );
		if ( is_wp_error( $result ) ) {
			$snapshot = $this->failed_snapshot( 'unavailable', $success_key );
			set_transient( $cache_key, $snapshot, self::FAILURE_CACHE_TTL );
			return $snapshot;
		}

		if ( 'invalid_response' === $result['status'] ) {
			$snapshot = $this->failed_snapshot( 'error', $success_key );
			set_transient( $cache_key, $snapshot, self::FAILURE_CACHE_TTL );
			return $snapshot;
		}

		if ( 'rejected' === $result['status'] ) {
			$snapshot = $this->failed_snapshot( 'unavailable', $success_key );
			set_transient( $cache_key, $snapshot, self::FAILURE_CACHE_TTL );
			return $snapshot;
		}

		$now      = gmdate( 'c' );
		$snapshot = $this->empty_snapshot( 'connected' );
		$snapshot['connection']['checked_at'] = $now;
		$snapshot['credits'] = array(
			'status' => 'available',
			'amount' => $result['amount'],
			'unit'   => null,
		);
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
	 * Calls the fixed, read-only GetCredit REST endpoint.
	 *
	 * @param string $username Legacy WebService username.
	 * @param string $password Legacy WebService API password.
	 * @return array{status:string,amount?:string}| \WP_Error
	 */
	private function request_credit( string $username, string $password ) {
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
			self::CREDIT_ENDPOINT,
			array(
				'timeout'             => self::REQUEST_TIMEOUT,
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
			return $response;
		}

		if ( 200 !== (int) wp_remote_retrieve_response_code( $response ) ) {
			return new \WP_Error( 'melipayamak_account_http_error' );
		}

		$content_type = wp_remote_retrieve_header( $response, 'content-type' );
		if (
			! is_string( $content_type ) ||
			false === stripos( $content_type, 'application/json' )
		) {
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
			1 !== preg_match( '/^[0-9]+(?:\.[0-9]+)?$/D', trim( (string) $value ) )
		) {
			return array( 'status' => 'invalid_response' );
		}

		return array(
			'status' => 'success',
			'amount' => trim( (string) $value ),
		);
	}

	/**
	 * Creates a normalized snapshot with unsupported metrics explicitly unavailable.
	 *
	 * @param string $connection_status Connection state.
	 * @return array<string, mixed>
	 */
	private function empty_snapshot( string $connection_status ): array {
		$unavailable = array( 'status' => 'unavailable' );

		return array(
			'connection' => array(
				'status'     => $connection_status,
				'checked_at' => null,
			),
			'dedicated_lines' => array_merge(
				$unavailable,
				array(
					'items' => array(),
					'count' => null,
				)
			),
			'today_sent' => array_merge(
				$unavailable,
				array(
					'count'    => null,
					'date'     => null,
					'timezone' => null,
				)
			),
			'credits' => array_merge(
				$unavailable,
				array(
					'amount' => null,
					'unit'   => null,
				)
			),
			'purchased_entitlements' => array_merge(
				$unavailable,
				array(
					'items' => array(),
				)
			),
			'fetched_at' => gmdate( 'c' ),
			'stale'      => false,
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

		$snapshot = $this->empty_snapshot( $status );
		$snapshot['connection']['checked_at'] = gmdate( 'c' );
		$snapshot['credits']['status']        = $status;

		return $snapshot;
	}
}
