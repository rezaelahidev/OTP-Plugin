<?php
/**
 * Tests optional WooCommerce loading from the plugin composition root.
 *
 * @package MelipayamakOTP
 */

declare( strict_types=1 );

namespace Melipayamak\Otp\Tests;

use Melipayamak\Otp\Admin\Settings;
use Melipayamak\Otp\Plugin;
use PHPUnit\Framework\TestCase;

final class PluginWooCommerceBootstrapTest extends TestCase {

	protected function setUp(): void {
		melipayamak_otp_test_reset_state();
		$GLOBALS['wpdb'] = (object) array( 'prefix' => 'wp_' );
	}

	/**
	 * Disabled settings must not schedule an integration bootstrap callback.
	 *
	 * @runInSeparateProcess
	 * @preserveGlobalState disabled
	 */
	public function test_disabled_features_do_not_register_a_bootstrap_hook(): void {
		$settings = Settings::defaults();
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$plugin = Plugin::get_instance( dirname( __DIR__, 2 ) . '/otp-plugin.php' );
		$plugin->register();

		$this->assertNull( $plugin->get_woocommerce_integration() );
		$this->assertFalse( $this->has_woocommerce_bootstrap_callback() );
	}

	/**
	 * Missing WooCommerce must leave the optional integration inactive.
	 *
	 * @runInSeparateProcess
	 * @preserveGlobalState disabled
	 */
	public function test_missing_woocommerce_does_not_initialize_the_integration(): void {
		$settings = Settings::defaults();
		$settings['woocommerce']['checkout_enabled'] = true;
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$plugin = Plugin::get_instance( dirname( __DIR__, 2 ) . '/otp-plugin.php' );
		$plugin->register();

		$callback = $this->woocommerce_bootstrap_callback();
		$this->assertNotNull( $callback );

		call_user_func( $callback );

		$this->assertNull( $plugin->get_woocommerce_integration() );
	}

	/**
	 * An installed plugin without its runtime factory is treated as inactive.
	 *
	 * @runInSeparateProcess
	 * @preserveGlobalState disabled
	 */
	public function test_installed_but_inactive_woocommerce_does_not_initialize(): void {
		eval( 'namespace { class WooCommerce {} }' );

		$settings = Settings::defaults();
		$settings['woocommerce']['checkout_enabled'] = true;
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$plugin = Plugin::get_instance( dirname( __DIR__, 2 ) . '/otp-plugin.php' );
		$plugin->register();
		$bootstrap_callback = $this->woocommerce_bootstrap_callback();

		$this->assertNotNull( $bootstrap_callback );
		call_user_func( $bootstrap_callback );
		$this->assertNull( $plugin->get_woocommerce_integration() );
		$this->assertNull( $this->woocommerce_init_callback() );
	}

	/**
	 * A present WooCommerce factory without an initialized runtime is inactive.
	 *
	 * @runInSeparateProcess
	 * @preserveGlobalState disabled
	 */
	public function test_woocommerce_factory_must_return_an_initialized_object(): void {
		eval( 'namespace { class WooCommerce {} }' );
		eval( 'namespace { function WC() { return null; } }' );

		$settings = Settings::defaults();
		$settings['woocommerce']['billing_phone_compatibility'] = true;
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$plugin = Plugin::get_instance( dirname( __DIR__, 2 ) . '/otp-plugin.php' );
		$plugin->register();
		$bootstrap_callback = $this->woocommerce_bootstrap_callback();

		$this->assertNotNull( $bootstrap_callback );
		call_user_func( $bootstrap_callback );
		$this->assertNull( $plugin->get_woocommerce_integration() );
		$woocommerce_init_callback = $this->woocommerce_init_callback();
		$this->assertNotNull( $woocommerce_init_callback );
		call_user_func( $woocommerce_init_callback );
		$this->assertNull( $plugin->get_woocommerce_integration() );
	}

	/**
	 * Available WooCommerce initializes only the enabled feature context.
	 *
	 * @runInSeparateProcess
	 * @preserveGlobalState disabled
	 */
	public function test_available_woocommerce_initializes_enabled_features(): void {
		eval( 'namespace { class WooCommerce {} }' );
		eval( 'namespace { function WC() { $GLOBALS["otp_wc_factory_calls"] = ( $GLOBALS["otp_wc_factory_calls"] ?? 0 ) + 1; return new \\stdClass(); } }' );

		$settings = Settings::defaults();
		$settings['woocommerce']['checkout_enabled'] = true;
		$settings['woocommerce']['billing_phone_compatibility'] = false;
		$settings['woocommerce']['force_login_before_checkout'] = true;
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$plugin = Plugin::get_instance( dirname( __DIR__, 2 ) . '/otp-plugin.php' );
		$plugin->register();

		$callback = $this->woocommerce_bootstrap_callback();
		$this->assertNotNull( $callback );

		call_user_func( $callback );
		$this->assertSame( 0, $GLOBALS['otp_wc_factory_calls'] ?? 0, 'WC() must not run during plugins_loaded.' );
		$this->assertNull( $plugin->get_woocommerce_integration() );

		$woocommerce_init_callback = $this->woocommerce_init_callback();
		$this->assertNotNull( $woocommerce_init_callback );
		call_user_func( $woocommerce_init_callback );
		$this->assertSame( 1, $GLOBALS['otp_wc_factory_calls'] ?? 0, 'WC() should run only after woocommerce_init.' );

		$integration = $plugin->get_woocommerce_integration();
		$this->assertNotNull( $integration );
		$this->assertTrue( $integration->is_checkout_enabled() );
		$this->assertFalse( $integration->is_billing_phone_compatibility_enabled() );
		$this->assertTrue( $integration->is_force_login_before_checkout_enabled() );

		$actions = array_column( $GLOBALS['otp_test_actions'], 0 );
		$filters = array_column( $GLOBALS['otp_test_filters'], 0 );
		$this->assertContains( 'template_redirect', $actions );
		$this->assertContains( 'woocommerce_after_checkout_validation', $actions );
		$this->assertContains( 'rest_request_before_callbacks', $filters );
		$this->assertContains( 'render_block', $filters );
	}

	/**
	 * The force-login option alone must not activate checkout integration.
	 *
	 * @runInSeparateProcess
	 * @preserveGlobalState disabled
	 */
	public function test_force_login_alone_does_not_schedule_the_bootstrap(): void {
		$settings = Settings::defaults();
		$settings['woocommerce']['force_login_before_checkout'] = true;
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$plugin = Plugin::get_instance( dirname( __DIR__, 2 ) . '/otp-plugin.php' );
		$plugin->register();

		$this->assertFalse( $this->has_woocommerce_bootstrap_callback() );
	}

	/**
	 * Billing-phone compatibility can initialize without checkout integration.
	 *
	 * @runInSeparateProcess
	 * @preserveGlobalState disabled
	 */
	public function test_billing_phone_compatibility_bootstraps_independently(): void {
		eval( 'namespace { class WooCommerce {} }' );
		eval( 'namespace { function WC() { return new \\stdClass(); } }' );

		$settings = Settings::defaults();
		$settings['woocommerce']['billing_phone_compatibility'] = true;
		$settings['woocommerce']['force_login_before_checkout'] = true;
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$plugin = Plugin::get_instance( dirname( __DIR__, 2 ) . '/otp-plugin.php' );
		$plugin->register();

		$bootstrap_callback = $this->woocommerce_bootstrap_callback();
		$this->assertNotNull( $bootstrap_callback );
		call_user_func( $bootstrap_callback );

		$woocommerce_init_callback = $this->woocommerce_init_callback();
		$this->assertNotNull( $woocommerce_init_callback );
		call_user_func( $woocommerce_init_callback );

		$integration = $plugin->get_woocommerce_integration();
		$this->assertNotNull( $integration );
		$this->assertFalse( $integration->is_checkout_enabled() );
		$this->assertTrue( $integration->is_billing_phone_compatibility_enabled() );
		$this->assertFalse( $integration->is_force_login_before_checkout_enabled() );

		$actions = array_column( $GLOBALS['otp_test_actions'], 0 );
		$filters = array_column( $GLOBALS['otp_test_filters'], 0 );
		$this->assertNotContains( 'template_redirect', $actions );
		$this->assertNotContains( 'woocommerce_after_checkout_validation', $actions );
		$this->assertContains( 'woocommerce_customer_get_billing_phone', $filters );
	}

	/**
	 * Returns whether the plugin scheduled its WooCommerce bootstrap callback.
	 *
	 * @return bool Whether the callback exists.
	 */
	private function has_woocommerce_bootstrap_callback(): bool {
		return null !== $this->woocommerce_bootstrap_callback();
	}

	/**
	 * Finds the callback scheduled for WooCommerce's initialized lifecycle.
	 *
	 * @return callable|null Callback when registered.
	 */
	private function woocommerce_init_callback() {
		foreach ( $GLOBALS['otp_test_actions'] as $action ) {
			if (
				'woocommerce_init' === $action[0]
				&& is_array( $action[1] )
				&& isset( $action[1][1] )
				&& 'load_woocommerce_integration' === $action[1][1]
			) {
				return $action[1];
			}
		}

		return null;
	}

	/**
	 * Finds the plugin's WooCommerce bootstrap callback.
	 *
	 * @return callable|null Callback when registered.
	 */
	private function woocommerce_bootstrap_callback() {
		foreach ( $GLOBALS['otp_test_actions'] as $action ) {
			if (
				'plugins_loaded' === $action[0]
				&& is_array( $action[1] )
				&& isset( $action[1][1] )
				&& 'initialize_woocommerce_integration' === $action[1][1]
			) {
				return $action[1];
			}
		}

		return null;
	}
}
