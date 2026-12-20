<?php
/**
 * Tests classic WooCommerce checkout authentication enforcement.
 *
 * @package MelipayamakOTP
 */

declare( strict_types=1 );

namespace Melipayamak\Otp\Tests;

use Melipayamak\Otp\Frontend\AuthenticationFormRenderer;
use Melipayamak\Otp\WooCommerce\WooCommerceClassicCheckout;
use Melipayamak\Otp\WooCommerce\WooCommerceIntegration;
use PHPUnit\Framework\TestCase;

final class WooCommerceClassicCheckoutTest extends TestCase {

	protected function setUp(): void {
		melipayamak_otp_test_reset_state();
	}

	public function test_checkout_disabled_does_not_register_classic_checkout_hooks(): void {
		$integration = new WooCommerceIntegration(
			array(
				'checkout_enabled' => false,
				'force_login_before_checkout' => true,
			)
		);
		$adapter = new WooCommerceClassicCheckout( $integration, new AuthenticationFormRenderer( 'https://example.test/plugin' ) );

		$adapter->register();

		$this->assertSame( array(), $GLOBALS['otp_test_actions'] );
	}

	public function test_force_login_disabled_preserves_guest_checkout_behavior(): void {
		$integration = new WooCommerceIntegration(
			array(
				'checkout_enabled' => true,
				'force_login_before_checkout' => false,
			)
		);
		$adapter = new WooCommerceClassicCheckout( $integration, new AuthenticationFormRenderer( 'https://example.test/plugin' ) );

		$adapter->register();

		$this->assertSame( array(), $GLOBALS['otp_test_actions'] );
	}

	public function test_guest_enforcement_registers_classic_checkout_hooks_only_when_both_flags_are_enabled(): void {
		$integration = new WooCommerceIntegration(
			array(
				'checkout_enabled' => true,
				'force_login_before_checkout' => true,
			)
		);
		$adapter = new WooCommerceClassicCheckout( $integration, new AuthenticationFormRenderer( 'https://example.test/plugin' ) );

		$adapter->register();

		$hooks = array_column( $GLOBALS['otp_test_actions'], 0 );
		$this->assertContains( 'template_redirect', $hooks );
		$this->assertContains( 'woocommerce_before_customer_login_form', $hooks );
		$this->assertContains( 'woocommerce_login_form_end', $hooks );
		$this->assertContains( 'woocommerce_register_form_end', $hooks );
		$this->assertContains( 'woocommerce_after_checkout_validation', $hooks );
	}

	public function test_guest_classic_checkout_validation_adds_a_generic_error(): void {
		$integration = new WooCommerceIntegration(
			array(
				'checkout_enabled' => true,
				'force_login_before_checkout' => true,
			)
		);
		$adapter = new WooCommerceClassicCheckout( $integration, new AuthenticationFormRenderer( 'https://example.test/plugin' ) );
		$errors = new class() {
			public $messages = array();

			public function add( string $code, string $message ): void {
				$this->messages[ $code ] = $message;
			}
		};

		$adapter->validate_classic_checkout_customer( array(), $errors );

		$this->assertArrayHasKey( 'melipayamak_otp_login_required', $errors->messages );
	}

	public function test_guest_validation_does_not_mutate_cart_or_customer_session(): void {
		$GLOBALS['otp_test_woocommerce_cart'] = array(
			'items' => array( array( 'product_id' => 17, 'quantity' => 2 ) ),
			'total' => '125.00',
		);
		$GLOBALS['otp_test_woocommerce_session'] = array(
			'customer_id' => 42,
			'checkout_state' => 'address',
		);
		$cart_before = $GLOBALS['otp_test_woocommerce_cart'];
		$session_before = $GLOBALS['otp_test_woocommerce_session'];
		$adapter = new WooCommerceClassicCheckout(
			new WooCommerceIntegration(
				array(
					'checkout_enabled' => true,
					'force_login_before_checkout' => true,
				)
			),
			new AuthenticationFormRenderer( 'https://example.test/plugin' )
		);
		$errors = new class() {
			public $messages = array();

			public function add( string $code, string $message ): void {
				$this->messages[ $code ] = $message;
			}
		};

		$adapter->validate_classic_checkout_customer( array(), $errors );

		$this->assertSame( $cart_before, $GLOBALS['otp_test_woocommerce_cart'] );
		$this->assertSame( $session_before, $GLOBALS['otp_test_woocommerce_session'] );
		$this->assertArrayHasKey( 'melipayamak_otp_login_required', $errors->messages );
	}

	public function test_authenticated_customer_is_not_blocked_by_classic_checkout_validation(): void {
		$GLOBALS['otp_test_user_logged_in'] = true;
		$integration = new WooCommerceIntegration(
			array(
				'checkout_enabled' => true,
				'force_login_before_checkout' => true,
			)
		);
		$adapter = new WooCommerceClassicCheckout( $integration, new AuthenticationFormRenderer( 'https://example.test/plugin' ) );
		$errors = new class() {
			public $messages = array();

			public function add( string $code, string $message ): void {
				$this->messages[ $code ] = $message;
			}
		};

		$adapter->validate_classic_checkout_customer( array(), $errors );

		$this->assertSame( array(), $errors->messages );
	}
}
