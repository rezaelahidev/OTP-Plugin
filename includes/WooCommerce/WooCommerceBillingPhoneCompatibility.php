<?php
/**
 * WooCommerce billing-phone compatibility adapter.
 *
 * @package MelipayamakOTP
 */

declare( strict_types=1 );

namespace Melipayamak\Otp\WooCommerce;

use Melipayamak\Otp\Phone\PhoneIdentityService;

/**
 * Prefills an empty WooCommerce billing phone from the current user's verified
 * OTP identity without treating billing data as identity or overwriting choices.
 */
final class WooCommerceBillingPhoneCompatibility {

		/**
		 * WooCommerce feature configuration.
		 *
		 * @var WooCommerceIntegration
		 */
	private $integration;

		/**
		 * Authoritative verified phone identity service.
		 *
		 * @var PhoneIdentityService
		 */
	private $identity_service;

		/**
		 * Whether the current request is a Store API checkout read.
		 *
		 * @var bool
		 */
	private $store_api_checkout_read = false;

	/**
	 * Creates the billing-phone compatibility adapter.
	 *
	 * @param WooCommerceIntegration $integration Feature configuration.
	 * @param PhoneIdentityService   $identity_service Authoritative phone identity service.
	 */
	public function __construct( WooCommerceIntegration $integration, PhoneIdentityService $identity_service ) {
		$this->integration      = $integration;
		$this->identity_service = $identity_service;
	}

	/**
	 * Registers the WooCommerce customer getter filter only when enabled.
	 */
	public function register(): void {
		if ( ! $this->integration->is_billing_phone_compatibility_enabled() ) {
			return;
		}

		add_filter(
			'woocommerce_customer_get_billing_phone',
			array( $this, 'prefill_empty_billing_phone' ),
			10,
			2
		);
		add_filter(
			'rest_request_before_callbacks',
			array( $this, 'capture_store_api_checkout_read' ),
			10,
			3
		);
	}

	/**
	 * Detects the Checkout Block's initial Store API read request.
	 *
	 * Updates and order-submission requests are deliberately excluded so an
	 * explicitly submitted empty billing phone is not replaced during writes.
	 *
	 * @param mixed $response Existing REST response or error.
	 * @param mixed $handler Matched REST route handler.
	 * @param mixed $request Current REST request.
	 * @return mixed Existing REST response.
	 */
	public function capture_store_api_checkout_read( $response, $handler, $request ) {
		unset( $handler );
		$this->store_api_checkout_read = false;

		if (
			is_object( $request )
			&& is_callable( array( $request, 'get_route' ) )
			&& is_callable( array( $request, 'get_method' ) )
			&& is_string( $request->get_route() )
			&& '/wc/store/v1/checkout' === rtrim( $request->get_route(), '/' )
			&& 'GET' === strtoupper( (string) $request->get_method() )
		) {
			$this->store_api_checkout_read = true;
		}

		return $response;
	}

	/**
	 * Supplies a verified phone only when the current customer's billing field is empty.
	 *
	 * @param mixed $billing_phone Existing WooCommerce billing phone.
	 * @param mixed $customer WooCommerce customer object.
	 * @return mixed Existing value or a verified canonical phone number.
	 */
	public function prefill_empty_billing_phone( $billing_phone, $customer ) {
		if (
			! is_user_logged_in()
			|| ! function_exists( 'get_current_user_id' )
			|| ! is_object( $customer )
			|| ! is_callable( array( $customer, 'get_id' ) )
		) {
			return $billing_phone;
		}

		$user_id = (int) $customer->get_id();
		if ( 1 > $user_id || (int) get_current_user_id() !== $user_id ) {
			return $billing_phone;
		}

		$is_classic_checkout = function_exists( 'is_checkout' ) && is_checkout();
		if ( ! $is_classic_checkout && ! $this->store_api_checkout_read ) {
			return $billing_phone;
		}

		// phpcs:ignore WordPress.Security.NonceVerification.Missing -- Read-only detection; WooCommerce validates the checkout nonce.
		if ( $is_classic_checkout && isset( $_POST['billing_phone'] ) ) {
			return $billing_phone;
		}

		if ( ! ( null === $billing_phone || ( is_string( $billing_phone ) && '' === trim( $billing_phone ) ) ) ) {
			return $billing_phone;
		}

		$verified_phone = $this->identity_service->find_verified_phone_for_user( $user_id );

		return null !== $verified_phone ? $verified_phone : $billing_phone;
	}
}
