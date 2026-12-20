<?php
/**
 * Tests the optional WooCommerce integration configuration boundary.
 *
 * @package MelipayamakOTP
 */

declare( strict_types=1 );

namespace Melipayamak\Otp\Tests;

use Melipayamak\Otp\WooCommerce\WooCommerceIntegration;
use PHPUnit\Framework\TestCase;

final class WooCommerceIntegrationTest extends TestCase {

	public function test_missing_or_malformed_settings_fail_closed(): void {
		$integration = new WooCommerceIntegration( array() );

		$this->assertFalse( $integration->is_checkout_enabled() );
		$this->assertFalse( $integration->is_billing_phone_compatibility_enabled() );
		$this->assertFalse( $integration->is_force_login_before_checkout_enabled() );
	}

	public function test_checkout_and_force_login_are_gated_independently_from_billing_compatibility(): void {
		$integration = new WooCommerceIntegration(
			array(
				'checkout_enabled'            => true,
				'billing_phone_compatibility' => false,
				'force_login_before_checkout' => true,
			)
		);

		$this->assertTrue( $integration->is_checkout_enabled() );
		$this->assertFalse( $integration->is_billing_phone_compatibility_enabled() );
		$this->assertTrue( $integration->is_force_login_before_checkout_enabled() );
	}

	public function test_billing_phone_compatibility_can_be_enabled_without_checkout(): void {
		$integration = new WooCommerceIntegration(
			array(
				'checkout_enabled'            => false,
				'billing_phone_compatibility' => true,
				'force_login_before_checkout' => false,
			)
		);

		$this->assertFalse( $integration->is_checkout_enabled() );
		$this->assertTrue( $integration->is_billing_phone_compatibility_enabled() );
		$this->assertFalse( $integration->is_force_login_before_checkout_enabled() );
	}

	public function test_force_login_is_inert_when_checkout_is_disabled(): void {
		$integration = new WooCommerceIntegration(
			array(
				'checkout_enabled'            => false,
				'billing_phone_compatibility' => false,
				'force_login_before_checkout' => true,
			)
		);

		$this->assertFalse( $integration->is_force_login_before_checkout_enabled() );
	}

	/**
	 * All settings combinations preserve the documented precedence rules.
	 *
	 * @dataProvider settings_combinations
	 */
	public function test_all_woocommerce_settings_combinations( bool $checkout, bool $billing, bool $force_login, bool $expected_force_login ): void {
		$integration = new WooCommerceIntegration(
			array(
				'checkout_enabled' => $checkout,
				'billing_phone_compatibility' => $billing,
				'force_login_before_checkout' => $force_login,
			)
		);

		$this->assertSame( $checkout, $integration->is_checkout_enabled() );
		$this->assertSame( $billing, $integration->is_billing_phone_compatibility_enabled() );
		$this->assertSame( $expected_force_login, $integration->is_force_login_before_checkout_enabled() );
	}

	public static function settings_combinations(): array {
		return array(
			'all disabled' => array( false, false, false, false ),
			'checkout only' => array( true, false, false, false ),
			'billing only' => array( false, true, false, false ),
			'force login without checkout is inert' => array( false, false, true, false ),
			'checkout and billing' => array( true, true, false, false ),
			'checkout and force login' => array( true, false, true, true ),
			'billing and force login without checkout' => array( false, true, true, false ),
			'all enabled' => array( true, true, true, true ),
		);
	}

	public function test_only_boolean_true_enables_a_feature(): void {
		$integration = new WooCommerceIntegration(
			array(
				'checkout_enabled'            => '1',
				'billing_phone_compatibility' => 1,
				'force_login_before_checkout' => true,
			)
		);

		$this->assertFalse( $integration->is_checkout_enabled() );
		$this->assertFalse( $integration->is_billing_phone_compatibility_enabled() );
		$this->assertFalse( $integration->is_force_login_before_checkout_enabled() );
	}
}
