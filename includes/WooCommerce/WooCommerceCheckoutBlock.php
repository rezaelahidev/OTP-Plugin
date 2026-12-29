<?php
/**
 * WooCommerce Checkout Block and Store API authentication adapter.
 *
 * @package MelipayamakOTP
 */

declare( strict_types=1 );

namespace Melipayamak\Otp\WooCommerce;

/**
 * Applies login-before-checkout to the Checkout Block without changing Store API
 * cart preparation or existing-order payment requests.
 */
final class WooCommerceCheckoutBlock {

	private const LOGIN_QUERY_ARG = 'mp_otp_checkout_login';

		/**
		 * Checkout feature configuration.
		 *
		 * @var WooCommerceIntegration
		 */
	private $integration;

	/**
	 * Creates the Checkout Block adapter.
	 *
	 * @param WooCommerceIntegration $integration Feature configuration.
	 */
	public function __construct( WooCommerceIntegration $integration ) {
		$this->integration = $integration;
	}

	/**
	 * Registers Checkout Block behavior only when login enforcement is enabled.
	 */
	public function register(): void {
		if ( ! $this->integration->is_checkout_enabled() || ! $this->integration->is_force_login_before_checkout_enabled() ) {
			return;
		}

		add_filter(
			'rest_request_before_callbacks',
			array( $this, 'require_authenticated_store_api_checkout' ),
			10,
			3
		);
		add_filter(
			'render_block',
			array( $this, 'render_checkout_login_notice' ),
			10,
			3
		);
	}

	/**
	 * Rejects guest order submissions through the Store API checkout route.
	 *
	 * Guest GET/PUT requests are intentionally allowed so WooCommerce can load
	 * and persist checkout state. The separate checkout/{order_id} endpoint
	 * processes an existing order's payment and is intentionally not intercepted.
	 *
	 * @param mixed $response Existing REST response or error.
	 * @param mixed $handler Matched REST route handler.
	 * @param mixed $request Current REST request.
	 * @return mixed REST response, unchanged when this is not a guest checkout POST.
	 */
	public function require_authenticated_store_api_checkout( $response, $handler, $request ) {
		unset( $handler );

		if (
			is_user_logged_in()
			|| null !== $response
			|| ! is_object( $request )
			|| ! is_callable( array( $request, 'get_route' ) )
			|| ! is_callable( array( $request, 'get_method' ) )
		) {
			return $response;
		}

		$route  = $request->get_route();
		$method = strtoupper( (string) $request->get_method() );

		if (
			! is_string( $route )
			|| '/wc/store/v1/checkout' !== rtrim( $route, '/' )
			|| 'POST' !== $method
		) {
			return $response;
		}

		return new \WP_Error(
			'melipayamak_otp_store_api_login_required',
			__( 'Please sign in before placing your order.', 'melipayamak-otp' ),
			array( 'status' => 401 )
		);
	}

	/**
	 * Adds a link to the existing My Account authentication flow above the block.
	 *
	 * The My Account adapter already renders the shared OTP form and returns the
	 * customer to the canonical checkout URL, preserving WooCommerce's session.
	 *
	 * @param string $block_content Rendered block HTML.
	 * @param array  $block Parsed block data.
	 * @param mixed  $instance Rendered block instance.
	 * @return string Block HTML with the authentication notice when applicable.
	 */
	public function render_checkout_login_notice( $block_content, $block, $instance = null ): string {
		unset( $instance );

		if (
			! is_string( $block_content )
			|| ! is_array( $block )
			|| 'woocommerce/checkout' !== ( $block['blockName'] ?? '' )
			|| is_user_logged_in()
			|| ! function_exists( 'is_checkout' )
			|| ! is_checkout()
		) {
			return is_string( $block_content ) ? $block_content : '';
		}

		$account_url = function_exists( 'wc_get_page_permalink' ) ? wc_get_page_permalink( 'myaccount' ) : '';
		if ( ! is_string( $account_url ) || '' === $account_url || ! function_exists( 'add_query_arg' ) ) {
			return $block_content;
		}

		$login_url = add_query_arg( self::LOGIN_QUERY_ARG, '1', $account_url );

		$notice = sprintf(
			'<div class="woocommerce-info mp-otp-woocommerce-checkout-notice" role="status">%1$s <a href="%2$s">%3$s</a></div>',
			esc_html__( 'Sign in is required before you can place your order.', 'melipayamak-otp' ),
			esc_url( $login_url ),
			esc_html__( 'Sign in', 'melipayamak-otp' )
		);

		return $notice . $block_content;
	}
}
