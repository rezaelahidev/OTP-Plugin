<?php
/**
 * Classic WooCommerce checkout authentication adapter.
 *
 * @package MelipayamakOTP
 */

declare( strict_types=1 );

namespace Melipayamak\Otp\WooCommerce;

use Melipayamak\Otp\Frontend\AuthenticationFormRenderer;

/**
 * Enforces the optional login-before-classic-checkout policy.
 *
 * The adapter never owns authentication or cart state. It redirects guests to
 * the WooCommerce My Account page, where the shared OTP form establishes the
 * normal WordPress session; WooCommerce then resumes its existing cart.
 */
final class WooCommerceClassicCheckout {

	private const LOGIN_QUERY_ARG = 'mp_otp_checkout_login';

		/**
		 * Checkout feature configuration.
		 *
		 * @var WooCommerceIntegration
		 */
	private $integration;

		/**
		 * Shared authentication form renderer.
		 *
		 * @var AuthenticationFormRenderer
		 */
	private $renderer;

	/**
	 * Creates the classic checkout adapter.
	 *
	 * @param WooCommerceIntegration     $integration Feature configuration.
	 * @param AuthenticationFormRenderer $renderer Shared authentication UI.
	 */
	public function __construct( WooCommerceIntegration $integration, AuthenticationFormRenderer $renderer ) {
		$this->integration = $integration;
		$this->renderer    = $renderer;
	}

	/**
	 * Registers classic-checkout-only hooks when login enforcement is enabled.
	 */
	public function register(): void {
		if ( ! $this->integration->is_checkout_enabled() || ! $this->integration->is_force_login_before_checkout_enabled() ) {
			return;
		}

		add_action( 'template_redirect', array( $this, 'redirect_guest_from_classic_checkout' ), 5 );
		add_action( 'woocommerce_before_customer_login_form', array( $this, 'render_checkout_authentication_form' ), 5 );
		add_action( 'woocommerce_after_customer_login_form', array( $this, 'remove_default_checkout_form' ), 5 );
		add_action( 'woocommerce_login_form_end', array( $this, 'render_checkout_login_redirect_field' ), 20 );
		add_action( 'woocommerce_register_form_end', array( $this, 'render_checkout_login_redirect_field' ), 20 );
		add_action( 'woocommerce_after_checkout_validation', array( $this, 'validate_classic_checkout_customer' ), 10, 2 );
	}


	/**
	 * Remove the default customer login form.
	 *
	 * @since 0.1.0
	 */
	public function remove_default_checkout_form() {
		ob_get_clean();
	}

	/**
	 * Redirects unauthenticated visitors from the classic checkout page.
	 *
	 * Store API / Checkout Block requests are deliberately not handled here.
	 */
	public function redirect_guest_from_classic_checkout(): void {
		if ( is_user_logged_in() || ! $this->is_classic_checkout_page() || $this->is_post_checkout_endpoint() ) {
			return;
		}

		$account_url  = function_exists( 'wc_get_page_permalink' ) ? wc_get_page_permalink( 'myaccount' ) : '';
		$checkout_url = function_exists( 'wc_get_checkout_url' ) ? wc_get_checkout_url() : '';
		if ( ! is_string( $account_url ) || '' === $account_url || ! is_string( $checkout_url ) || '' === $checkout_url ) {
			return;
		}

		$login_url = add_query_arg( self::LOGIN_QUERY_ARG, '1', $account_url );
		wp_safe_redirect( $login_url );
		exit;
	}

	/**
	 * Renders the shared OTP form only on the My Account login page reached from checkout.
	 */
	public function render_checkout_authentication_form(): void {
		// phpcs:disable WordPress.Security.NonceVerification.Recommended
		// Read-only query marker; this path does not process or mutate submitted form data.
		if (
			is_user_logged_in()
			|| ! isset( $_GET[ self::LOGIN_QUERY_ARG ] )
			|| ! is_string( $_GET[ self::LOGIN_QUERY_ARG ] )
			|| '1' !== sanitize_text_field( wp_unslash( $_GET[ self::LOGIN_QUERY_ARG ] ) )
		) {
			return;
		}
		// phpcs:enable WordPress.Security.NonceVerification.Recommended

		$checkout_url = function_exists( 'wc_get_checkout_url' ) ? wc_get_checkout_url() : '';
		if ( ! is_string( $checkout_url ) || '' === $checkout_url ) {
			return;
		}

		$registration_allowed = 'yes' === get_option( 'woocommerce_enable_myaccount_registration', 'no' );
		$attributes           = array(
			'redirect_url' => $checkout_url,
		);
		if ( ! $registration_allowed ) {
			$attributes['registration_visibility'] = 'hide';
		}

		echo $this->renderer->render( $attributes ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Shared renderer returns escaped, trusted form markup.

		ob_start();
	}

	/**
	 * Keeps WooCommerce's native login and registration forms on the checkout return path.
	 *
	 * @return void
	 */
	public function render_checkout_login_redirect_field(): void {
		// phpcs:disable WordPress.Security.NonceVerification.Recommended
		// Read-only query marker; this path does not process or mutate submitted form data.
		if (
			! isset( $_GET[ self::LOGIN_QUERY_ARG ] )
			|| ! is_string( $_GET[ self::LOGIN_QUERY_ARG ] )
			|| '1' !== sanitize_text_field( wp_unslash( $_GET[ self::LOGIN_QUERY_ARG ] ) )
		) {
			return;
		}
		// phpcs:enable WordPress.Security.NonceVerification.Recommended

		$checkout_url = function_exists( 'wc_get_checkout_url' ) ? wc_get_checkout_url() : '';
		if ( is_string( $checkout_url ) && '' !== $checkout_url ) {
			echo '<input type="hidden" name="redirect" value="' . esc_url( $checkout_url ) . '" />';
		}
	}

	/**
	 * Adds a server-side error when a guest submits the classic checkout form.
	 *
	 * This protects direct POST requests even if the visitor bypasses the page
	 * redirect or disables browser-side navigation.
	 *
	 * @param array     $data   Validated checkout data.
	 * @param WC_Errors $errors Checkout validation errors.
	 */
	public function validate_classic_checkout_customer( $data, $errors ): void {
		unset( $data );

		if ( ! is_user_logged_in() && is_object( $errors ) && is_callable( array( $errors, 'add' ) ) ) {
			$errors->add(
				'melipayamak_otp_login_required',
				__( 'Please sign in before placing your order.', 'melipayamak-otp' )
			);
		}
	}

	/**
	 * Determines whether the current checkout page uses the classic shortcode.
	 *
	 * @return bool
	 */
	private function is_classic_checkout_page(): bool {
		if ( ! function_exists( 'is_checkout' ) || ! is_checkout() || ! function_exists( 'get_post' ) || ! function_exists( 'has_shortcode' ) ) {
			return false;
		}

		$post = get_post();
		return $post instanceof \WP_Post && has_shortcode( (string) $post->post_content, 'woocommerce_checkout' );
	}

	/**
	 * Excludes order/payment endpoints from the checkout access redirect.
	 *
	 * @return bool
	 */
	private function is_post_checkout_endpoint(): bool {
		if ( function_exists( 'is_order_received_page' ) && is_order_received_page() ) {
			return true;
		}

		return function_exists( 'is_wc_endpoint_url' )
			&& ( is_wc_endpoint_url( 'order-pay' ) || is_wc_endpoint_url( 'order-received' ) );
	}
}
