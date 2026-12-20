<?php
/**
 * Tests safe WooCommerce billing-phone compatibility.
 *
 * @package MelipayamakOTP
 */

declare( strict_types=1 );

namespace Melipayamak\Otp\Tests;

use Melipayamak\Otp\Phone\PhoneIdentityRepository;
use Melipayamak\Otp\Phone\PhoneIdentityService;
use Melipayamak\Otp\Phone\PhoneNumberNormalizer;
use Melipayamak\Otp\WooCommerce\WooCommerceBillingPhoneCompatibility;
use Melipayamak\Otp\WooCommerce\WooCommerceIntegration;
use PHPUnit\Framework\TestCase;

final class WooCommerceBillingPhoneCompatibilityTest extends TestCase {

	protected function setUp(): void {
		melipayamak_otp_test_reset_state();
		$GLOBALS['otp_test_user_logged_in'] = true;
		$GLOBALS['otp_test_current_user_id'] = 42;
		$GLOBALS['otp_test_is_checkout'] = true;
		$_POST = array();
	}

	public function test_disabled_setting_does_not_register_billing_phone_filter(): void {
		$adapter = new WooCommerceBillingPhoneCompatibility(
			new WooCommerceIntegration( array( 'billing_phone_compatibility' => false ) ),
			$this->create_identity_service( null )
		);

		$adapter->register();

		$this->assertSame( array(), $GLOBALS['otp_test_filters'] );
	}

	public function test_enabled_setting_registers_customer_billing_phone_filter(): void {
		$adapter = new WooCommerceBillingPhoneCompatibility(
			new WooCommerceIntegration( array( 'billing_phone_compatibility' => true ) ),
			$this->create_identity_service( null )
		);

		$adapter->register();

		$this->assertSame( 'woocommerce_customer_get_billing_phone', $GLOBALS['otp_test_filters'][0][0] );
		$this->assertSame( 2, $GLOBALS['otp_test_filters'][0][3] );
		$this->assertSame( 'rest_request_before_callbacks', $GLOBALS['otp_test_filters'][1][0] );
		$this->assertSame( 3, $GLOBALS['otp_test_filters'][1][3] );
	}

	public function test_empty_billing_phone_is_prefilled_from_current_users_verified_identity(): void {
		$adapter = $this->create_adapter_with_identity(
			(object) array(
				'user_id' => 42,
				'phone_e164' => '+989121234567',
				'verified_at' => '2026-12-01 10:00:00',
			)
		);

		$this->assertSame( '+989121234567', $adapter->prefill_empty_billing_phone( '', $this->create_customer( 42 ) ) );
	}

	/**
	 * @dataProvider existing_billing_phone_values
	 */
	public function test_existing_billing_phone_is_never_overwritten( $billing_phone ): void {
		$adapter = $this->create_adapter_with_identity(
			(object) array(
				'user_id' => 42,
				'phone_e164' => '+989121234567',
				'verified_at' => '2026-12-01 10:00:00',
			)
		);

		$this->assertSame( $billing_phone, $adapter->prefill_empty_billing_phone( $billing_phone, $this->create_customer( 42 ) ) );
	}

	public static function existing_billing_phone_values(): array {
		return array(
			'different phone' => array( '+442071838750' ),
			'formatted phone' => array( '0912 123 4567' ),
		);
	}

	/**
	 * @dataProvider empty_billing_phone_values
	 */
	public function test_empty_billing_phone_values_can_be_prefilled( $billing_phone ): void {
		$adapter = $this->create_adapter_with_identity(
			(object) array(
				'user_id' => 42,
				'phone_e164' => '+989121234567',
				'verified_at' => '2026-12-01 10:00:00',
			)
		);

		$this->assertSame( '+989121234567', $adapter->prefill_empty_billing_phone( $billing_phone, $this->create_customer( 42 ) ) );
	}

	public static function empty_billing_phone_values(): array {
		return array(
			'empty string' => array( '' ),
			'null value' => array( null ),
			'whitespace' => array( '   ' ),
		);
	}

	public function test_unverified_identity_is_never_used_for_prefill(): void {
		$adapter = $this->create_adapter_with_identity(
			(object) array(
				'user_id' => 42,
				'phone_e164' => '+989121234567',
				'verified_at' => null,
			)
		);

		$this->assertSame( '', $adapter->prefill_empty_billing_phone( '', $this->create_customer( 42 ) ) );
	}

	/**
	 * @dataProvider malformed_verified_identity_values
	 */
	public function test_invalid_identity_values_are_never_used_for_prefill( $phone_e164 ): void {
		$adapter = $this->create_adapter_with_identity(
			(object) array(
				'user_id' => 42,
				'phone_e164' => $phone_e164,
				'verified_at' => '2026-12-01 10:00:00',
			)
		);

		$this->assertSame( '', $adapter->prefill_empty_billing_phone( '', $this->create_customer( 42 ) ) );
	}

	public static function malformed_verified_identity_values(): array {
		return array(
			'local phone format' => array( '09121234567' ),
			'letters' => array( 'not-a-phone' ),
			'incomplete E.164' => array( '+' ),
			'empty value' => array( '' ),
		);
	}

	public function test_identity_owned_by_another_user_is_never_used(): void {
		$adapter = $this->create_adapter_with_identity(
			(object) array(
				'user_id' => 99,
				'phone_e164' => '+989121234567',
				'verified_at' => '2026-12-01 10:00:00',
			)
		);

		$this->assertSame( '', $adapter->prefill_empty_billing_phone( '', $this->create_customer( 42 ) ) );
	}

	public function test_classic_checkout_does_not_replace_an_explicitly_submitted_empty_phone(): void {
		$_POST['billing_phone'] = '';
		$adapter = $this->create_adapter_with_identity(
			(object) array(
				'user_id' => 42,
				'phone_e164' => '+989121234567',
				'verified_at' => '2026-12-01 10:00:00',
			)
		);

		$this->assertSame( '', $adapter->prefill_empty_billing_phone( '', $this->create_customer( 42 ) ) );
	}

	public function test_checkout_block_initial_get_can_prefill_but_update_requests_do_not(): void {
		$GLOBALS['otp_test_is_checkout'] = false;
		$adapter = $this->create_adapter_with_identity(
			(object) array(
				'user_id' => 42,
				'phone_e164' => '+989121234567',
				'verified_at' => '2026-12-01 10:00:00',
			)
		);
		$get_request = $this->create_request( '/wc/store/v1/checkout', 'GET' );
		$adapter->capture_store_api_checkout_read( null, null, $get_request );
		$this->assertSame( '+989121234567', $adapter->prefill_empty_billing_phone( '', $this->create_customer( 42 ) ) );

		$put_request = $this->create_request( '/wc/store/v1/checkout', 'PUT' );
		$adapter->capture_store_api_checkout_read( null, null, $put_request );
		$this->assertSame( '', $adapter->prefill_empty_billing_phone( '', $this->create_customer( 42 ) ) );

		$post_request = $this->create_request( '/wc/store/v1/checkout', 'POST' );
		$adapter->capture_store_api_checkout_read( null, null, $post_request );
		$this->assertSame( '', $adapter->prefill_empty_billing_phone( '', $this->create_customer( 42 ) ) );
	}

	public function test_checkout_disabled_does_not_disable_independent_billing_compatibility(): void {
		$adapter = new WooCommerceBillingPhoneCompatibility(
			new WooCommerceIntegration(
				array(
					'checkout_enabled' => false,
					'billing_phone_compatibility' => true,
					'force_login_before_checkout' => true,
				)
			),
			$this->create_identity_service(
				(object) array(
					'user_id' => 42,
					'phone_e164' => '+989121234567',
					'verified_at' => '2026-12-01 10:00:00',
				)
			)
		);
		$adapter->register();

		$this->assertSame( 'woocommerce_customer_get_billing_phone', $GLOBALS['otp_test_filters'][0][0] );
		$this->assertSame( '+989121234567', $adapter->prefill_empty_billing_phone( '', $this->create_customer( 42 ) ) );
	}

	public function test_guest_customer_does_not_receive_a_verified_phone_prefill(): void {
		$GLOBALS['otp_test_user_logged_in'] = false;
		$adapter = $this->create_adapter_with_identity(
			(object) array(
				'user_id' => 42,
				'phone_e164' => '+989121234567',
				'verified_at' => '2026-12-01 10:00:00',
			)
		);

		$this->assertSame( '', $adapter->prefill_empty_billing_phone( '', $this->create_customer( 42 ) ) );
	}

	public function test_customer_id_must_match_the_current_wordpress_user(): void {
		$adapter = $this->create_adapter_with_identity(
			(object) array(
				'user_id' => 99,
				'phone_e164' => '+989121234567',
				'verified_at' => '2026-12-01 10:00:00',
			)
		);

		$this->assertSame( '', $adapter->prefill_empty_billing_phone( '', $this->create_customer( 99 ) ) );
	}

	public function test_new_otp_registered_customer_can_be_prefilled_after_verification(): void {
		$adapter = $this->create_adapter_with_identity(
			(object) array(
				'user_id' => 42,
				'phone_e164' => '+989121234567',
				'verified_at' => '2026-12-20 09:00:00',
			)
		);

		$this->assertSame( '+989121234567', $adapter->prefill_empty_billing_phone( null, $this->create_customer( 42 ) ) );
	}

	private function create_adapter_with_identity( $identity ): WooCommerceBillingPhoneCompatibility {
		return new WooCommerceBillingPhoneCompatibility(
			new WooCommerceIntegration( array( 'billing_phone_compatibility' => true ) ),
			$this->create_identity_service( $identity )
		);
	}

	private function create_identity_service( $identity ): PhoneIdentityService {
		$database = new class( $identity ) {
			public $prefix = 'wp_';
			private $identity;

			public function __construct( $identity ) {
				$this->identity = $identity;
			}

			public function prepare( string $query, int $user_id ): string {
				return sprintf( $query, $user_id );
			}

			public function get_row( string $query ) {
				if ( null === $this->identity || ! preg_match( '/WHERE user_id = ([0-9]+)/', $query, $matches ) ) {
					return null;
				}

				return (int) $matches[1] === (int) ( $this->identity->user_id ?? 0 )
					? $this->identity
					: null;
			}
		};

		return new PhoneIdentityService(
			new PhoneNumberNormalizer(),
			new PhoneIdentityRepository( $database )
		);
	}

	private function create_request( string $route, string $method ) {
		return new class( $route, $method ) {
			private $route;
			private $method;

			public function __construct( string $route, string $method ) {
				$this->route = $route;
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

	private function create_customer( int $user_id ) {
		return new class( $user_id ) {
			private $user_id;

			public function __construct( int $user_id ) {
				$this->user_id = $user_id;
			}

			public function get_id(): int {
				return $this->user_id;
			}
		};
	}
}
