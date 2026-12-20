<?php
/**
 * Tests WooCommerce Checkout Block and Store API login enforcement.
 *
 * @package MelipayamakOTP
 */

declare( strict_types=1 );

namespace Melipayamak\Otp\Tests;

use Melipayamak\Otp\WooCommerce\WooCommerceCheckoutBlock;
use Melipayamak\Otp\WooCommerce\WooCommerceIntegration;
use PHPUnit\Framework\TestCase;

final class WooCommerceCheckoutBlockTest extends TestCase {

	protected function setUp(): void {
		melipayamak_otp_test_reset_state();
		$GLOBALS['otp_test_is_checkout'] = true;
		$GLOBALS['otp_test_account_url'] = 'https://example.test/my-account/';
	}

	public function test_disabled_checkout_does_not_register_store_api_or_block_filters(): void {
		$adapter = new WooCommerceCheckoutBlock(
			new WooCommerceIntegration(
				array(
					'checkout_enabled' => false,
					'force_login_before_checkout' => true,
				)
			)
		);

		$adapter->register();

		$this->assertSame( array(), $GLOBALS['otp_test_filters'] );
	}

	public function test_force_login_disabled_does_not_register_store_api_or_block_filters(): void {
		$adapter = new WooCommerceCheckoutBlock(
			new WooCommerceIntegration(
				array(
					'checkout_enabled' => true,
					'force_login_before_checkout' => false,
				)
			)
		);

		$adapter->register();

		$this->assertSame( array(), $GLOBALS['otp_test_filters'] );
	}

	public function test_enabled_login_enforcement_registers_rest_and_block_filters(): void {
		$adapter = $this->create_enabled_adapter();

		$adapter->register();

		$hooks = array_column( $GLOBALS['otp_test_filters'], 0 );
		$this->assertContains( 'rest_request_before_callbacks', $hooks );
		$this->assertContains( 'render_block', $hooks );
	}

	public function test_guest_store_api_checkout_post_returns_structured_unauthorized_error(): void {
		$adapter  = $this->create_enabled_adapter();
		$request = $this->create_request( '/wc/store/v1/checkout', 'POST' );

		$response = $adapter->require_authenticated_store_api_checkout( null, null, $request );

		$this->assertInstanceOf( \WP_Error::class, $response );
		$this->assertSame( 'melipayamak_otp_store_api_login_required', $response->get_error_code() );
		$this->assertSame( 401, $response->get_error_data()['status'] );
	}

	public function test_guest_store_api_rejection_does_not_mutate_cart_or_session(): void {
		$GLOBALS['otp_test_woocommerce_cart'] = array(
			'items' => array( array( 'product_id' => 23, 'quantity' => 1 ) ),
			'total' => '49.00',
		);
		$GLOBALS['otp_test_woocommerce_session'] = array(
			'customer_id' => 0,
			'checkout_state' => 'contact',
		);
		$cart_before = $GLOBALS['otp_test_woocommerce_cart'];
		$session_before = $GLOBALS['otp_test_woocommerce_session'];
		$adapter = $this->create_enabled_adapter();
		$request = $this->create_request( '/wc/store/v1/checkout', 'POST' );

		$response = $adapter->require_authenticated_store_api_checkout( null, null, $request );

		$this->assertInstanceOf( \\WP_Error::class, $response );
		$this->assertSame( $cart_before, $GLOBALS['otp_test_woocommerce_cart'] );
		$this->assertSame( $session_before, $GLOBALS['otp_test_woocommerce_session'] );
	}

	public function test_existing_rest_short_circuit_response_is_preserved(): void {
		$adapter = $this->create_enabled_adapter();
		$request = $this->create_request( '/wc/store/v1/checkout', 'POST' );
		$existing = (object) array( 'short_circuit' => true );

		$response = $adapter->require_authenticated_store_api_checkout( $existing, null, $request );

		$this->assertSame( $existing, $response );
	}

	public function test_authenticated_store_api_checkout_post_is_allowed(): void {
		$GLOBALS['otp_test_user_logged_in'] = true;
		$adapter  = $this->create_enabled_adapter();
		$request = $this->create_request( '/wc/store/v1/checkout', 'POST' );
		$response = $adapter->require_authenticated_store_api_checkout( null, null, $request );

		$this->assertNull( $response );
	}

	/**
	 * @dataProvider guest_checkout_preparation_methods
	 */
	public function test_guest_checkout_preparation_requests_remain_available( string $method ): void {
		$adapter  = $this->create_enabled_adapter();
		$request = $this->create_request( '/wc/store/v1/checkout', $method );
		$response = $adapter->require_authenticated_store_api_checkout( null, null, $request );

		$this->assertNull( $response );
	}

	public static function guest_checkout_preparation_methods(): array {
		return array(
			'get checkout data' => array( 'GET' ),
			'update checkout data' => array( 'PUT' ),
		);
	}

	public function test_existing_order_payment_endpoint_is_not_intercepted(): void {
		$adapter  = $this->create_enabled_adapter();
		$request = $this->create_request( '/wc/store/v1/checkout/123', 'POST' );
		$response = $adapter->require_authenticated_store_api_checkout( null, null, $request );

		$this->assertNull( $response );
	}

	public function test_other_store_api_routes_are_not_intercepted(): void {
		$adapter  = $this->create_enabled_adapter();
		$request = $this->create_request( '/wc/store/v1/cart', 'POST' );
		$response = $adapter->require_authenticated_store_api_checkout( null, null, $request );

		$this->assertNull( $response );
	}

	public function test_guest_checkout_block_receives_link_to_shared_my_account_authentication_flow(): void {
		$adapter = $this->create_enabled_adapter();
		$block = array( 'blockName' => 'woocommerce/checkout' );

		$html = $adapter->render_checkout_login_notice( '<div>Checkout</div>', $block );

		$this->assertStringContainsString( 'mp-otp-woocommerce-checkout-notice', $html );
		$this->assertStringContainsString( 'https://example.test/my-account/?mp_otp_checkout_login=1', $html );
		$this->assertStringContainsString( '<div>Checkout</div>', $html );
	}

	public function test_authenticated_customer_does_not_see_checkout_login_notice(): void {
		$GLOBALS['otp_test_user_logged_in'] = true;
		$adapter = $this->create_enabled_adapter();
		$html = '<div>Checkout</div>';

		$this->assertSame(
			$html,
			$adapter->render_checkout_login_notice( $html, array( 'blockName' => 'woocommerce/checkout' ) )
		);
	}

	public function test_non_checkout_blocks_are_not_modified(): void {
		$adapter = $this->create_enabled_adapter();
		$html = '<div>Cart</div>';

		$this->assertSame(
			$html,
			$adapter->render_checkout_login_notice( $html, array( 'blockName' => 'woocommerce/cart' ) )
		);
	}

	private function create_enabled_adapter(): WooCommerceCheckoutBlock {
		return new WooCommerceCheckoutBlock(
			new WooCommerceIntegration(
				array(
					'checkout_enabled' => true,
					'force_login_before_checkout' => true,
				)
			)
		);
	}

	private function create_request( string $route, string $method ) {
		return new class( $route, $method ) {
			private $route;
			private $method;

			public function __construct( string $route, string $method ) {
				$this->route  = $route;
				$this->method = $method;
			}

			public function get_route(): string {
				return $this->route;
			}

			public function get_method(): string {
				return $this->method;
			}
		};
	}
}
