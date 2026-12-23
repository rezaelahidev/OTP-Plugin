<?php
/**
 * Provides a safe, normalized account overview for the admin dashboard.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Provider;

/**
 * Builds the dashboard account overview without guessing undocumented provider contracts.
 *
 * Provider account-information operations remain disabled until MeliPayamak publishes
 * or confirms their current request and response contracts.
 */
final class MeliPayamakAccountOverviewService {

	private const CACHE_KEY = 'melipayamak_otp_account_overview_v1';
	private const CACHE_TTL = 300;

	/**
	 * Returns a cached account overview or a newly normalized unavailable snapshot.
	 *
	 * No provider request is made by this service until an operation contract is verified.
	 *
	 * @param bool $force_refresh Whether to invalidate the existing overview cache.
	 * @return array<string, mixed>
	 */
	public function get_overview( bool $force_refresh = false ): array {
		if ( $force_refresh ) {
			delete_transient( self::CACHE_KEY );
		} else {
			$cached = get_transient( self::CACHE_KEY );
			if ( is_array( $cached ) ) {
				return $cached;
			}
		}

		$settings = get_option( 'melipayamak_otp_settings', array() );
		$settings = is_array( $settings ) ? $settings : array();
		$credentials = isset( $settings['credentials'] ) && is_array( $settings['credentials'] )
			? $settings['credentials']
			: array();
		$legacy = isset( $credentials['legacy_webservice'] ) && is_array( $credentials['legacy_webservice'] )
			? $credentials['legacy_webservice']
			: array();

		$is_configured = 'legacy_webservice' === ( $credentials['auth_model'] ?? '' )
			&& isset( $legacy['username'], $legacy['password'] )
			&& is_string( $legacy['username'] )
			&& '' !== trim( $legacy['username'] )
			&& is_string( $legacy['password'] )
			&& '' !== $legacy['password'];

		$connection_status = $is_configured ? 'unavailable' : 'unconfigured';
		$connection_message = $is_configured
			? __( 'Provider account information is not available until the provider confirms a supported read-only API contract.', 'melipayamak-otp' )
			: __( 'Configure Legacy WebService credentials to make provider account information available.', 'melipayamak-otp' );

		$unavailable = array(
			'status' => 'unavailable',
		);

		$overview = array(
			'connection' => array(
				'status'  => $connection_status,
				'message' => $connection_message,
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
					'count' => null,
					'date' => null,
					'timezone' => null,
				)
			),
			'credits' => array_merge(
				$unavailable,
				array(
					'amount' => null,
					'unit' => null,
				)
			),
			'purchased_entitlements' => array_merge(
				$unavailable,
				array(
					'items' => array(),
				)
			),
			'fetched_at' => gmdate( 'c' ),
			'stale' => false,
		);

		set_transient( self::CACHE_KEY, $overview, self::CACHE_TTL );

		return $overview;
	}

	/**
	 * Invalidates only the dashboard account overview cache.
	 */
	public function invalidate_cache(): void {
		delete_transient( self::CACHE_KEY );
	}
}
