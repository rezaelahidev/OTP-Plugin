<?php
/**
 * Optional WooCommerce integration context.
 *
 * @package MelipayamakOTP
 */

declare( strict_types=1 );

namespace Melipayamak\Otp\WooCommerce;

/**
 * Holds the independently enabled WooCommerce feature configuration.
 *
 * WooCommerce-specific behavior is registered by focused adapters in the
 * dependent integration issues. This context is created only after the
 * WooCommerce runtime has been detected by the plugin composition root.
 */
final class WooCommerceIntegration {

	/**
	 * Whether checkout integration is enabled.
	 *
	 * @var bool
	 */
	private $checkout_enabled;

	/**
	 * Whether billing phone compatibility is enabled.
	 *
	 * @var bool
	 */
	private $billing_phone_compatibility_enabled;

	/**
	 * Whether login is required before checkout.
	 *
	 * @var bool
	 */
	private $force_login_before_checkout_enabled;

	/**
	 * Creates the integration context from the WooCommerce settings group.
	 *
	 * @param array $settings Persisted WooCommerce settings.
	 */
	public function __construct( array $settings ) {
		$this->checkout_enabled                    = true === ( $settings['checkout_enabled'] ?? false );
		$this->billing_phone_compatibility_enabled = true === ( $settings['billing_phone_compatibility'] ?? false );
		$this->force_login_before_checkout_enabled = $this->checkout_enabled
			&& true === ( $settings['force_login_before_checkout'] ?? false );
	}

	/**
	 * Determines whether checkout integration is enabled.
	 *
	 * @return bool Whether checkout integration is enabled.
	 */
	public function is_checkout_enabled(): bool {
		return $this->checkout_enabled;
	}

	/**
	 * Determines whether billing phone compatibility is enabled.
	 *
	 * @return bool Whether billing phone compatibility is enabled.
	 */
	public function is_billing_phone_compatibility_enabled(): bool {
		return $this->billing_phone_compatibility_enabled;
	}

	/**
	 * Determines whether login is required before checkout.
	 *
	 * This option is inert unless checkout integration is enabled.
	 *
	 * @return bool Whether login is required before checkout.
	 */
	public function is_force_login_before_checkout_enabled(): bool {
		return $this->force_login_before_checkout_enabled;
	}
}
