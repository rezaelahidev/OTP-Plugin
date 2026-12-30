<?php
/**
 * Exposes the account overview to authorized administrators.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Admin;

use Melipayamak\Otp\Provider\MeliPayamakAccountOverviewService;
use WP_Error;
use WP_REST_Request;
use WP_REST_Response;

/**
 * Registers the administrator-only account overview REST routes.
 */
final class DashboardAccountOverviewController {

	private const REST_NAMESPACE = 'melipayamak-otp/v1';

	/**
	 * Provider account overview service.
	 *
	 * @var MeliPayamakAccountOverviewService
	 */
	private $service;

	/**
	 * Creates the dashboard account overview controller.
	 *
	 * @param MeliPayamakAccountOverviewService $service Account overview service.
	 */
	public function __construct( MeliPayamakAccountOverviewService $service ) {
		$this->service = $service;
	}

	/**
	 * Registers the read and explicit refresh routes.
	 */
	public function register(): void {
		add_action( 'rest_api_init', array( $this, 'register_routes' ) );
	}

	/**
	 * Registers administrator-only routes.
	 */
	public function register_routes(): void {
		register_rest_route(
			self::REST_NAMESPACE,
			'/dashboard/account',
			array(
				'methods'             => 'GET',
				'callback'            => array( $this, 'get_overview' ),
				'permission_callback' => array( $this, 'check_permission' ),
			)
		);

		register_rest_route(
			self::REST_NAMESPACE,
			'/dashboard/account/refresh',
			array(
				'methods'             => 'POST',
				'callback'            => array( $this, 'refresh_overview' ),
				'permission_callback' => array( $this, 'check_permission' ),
			)
		);
	}

	/**
	 * Checks administrator capability and an explicit REST nonce.
	 *
	 * @param WP_REST_Request $request REST request.
	 * @return true|WP_Error
	 */
	public function check_permission( WP_REST_Request $request ) {
		if ( ! current_user_can( 'manage_options' ) ) {
			return new WP_Error(
				'melipayamak_otp_forbidden',
				__( 'You are not allowed to view account information.', 'melipayamak-otp' ),
				array( 'status' => rest_authorization_required_code() )
			);
		}

		$nonce = $request->get_header( 'X-WP-Nonce' );
		if ( ! is_string( $nonce ) || ! wp_verify_nonce( $nonce, 'wp_rest' ) ) {
			return new WP_Error(
				'melipayamak_otp_invalid_nonce',
				__( 'The security token is invalid. Reload the page and try again.', 'melipayamak-otp' ),
				array( 'status' => 403 )
			);
		}

		return true;
	}

	/**
	 * Returns the normalized cached account overview.
	 *
	 * @return WP_REST_Response
	 */
	public function get_overview(): WP_REST_Response {
		return new WP_REST_Response( $this->service->get_overview(), 200 );
	}

	/**
	 * Invalidates and rebuilds the overview after an explicit administrator action.
	 *
	 * @return WP_REST_Response|WP_Error
	 */
	public function refresh_overview() {
		$rate_limit_key = 'melipayamak_otp_dashboard_refresh_' . get_current_user_id();
		if ( get_transient( $rate_limit_key ) ) {
			return new WP_Error(
				'melipayamak_otp_dashboard_refresh_rate_limited',
				__( 'Please wait before refreshing account information again.', 'melipayamak-otp' ),
				array( 'status' => 429 )
			);
		}

		set_transient( $rate_limit_key, 1, 10 );

		return new WP_REST_Response( $this->service->get_overview( true ), 200 );
	}
}
