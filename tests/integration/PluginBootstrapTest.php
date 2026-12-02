<?php
/**
 * Verifies the plugin boots inside the real WordPress test environment.
 *
 * @package MelipayamakOTP
 */

declare( strict_types=1 );

namespace Melipayamak\Otp\Tests\Integration;

use Melipayamak\Otp\Admin\Settings;
use Yoast\WPTestUtils\WPIntegration\TestCase;

/**
 * Covers the plugin's integration with WordPress core.
 */
final class PluginBootstrapTest extends TestCase {

	public function test_wordpress_core_apis_are_loaded_from_the_real_core_installation(): void {
		$this->assertTrue( defined( 'ABSPATH' ) );
		$this->assertFileExists( ABSPATH . 'wp-includes/plugin.php' );
		$this->assertTrue( function_exists( 'add_action' ) );
		$this->assertTrue( class_exists( \WP_Error::class ) );
		$this->assertInstanceOf( \wpdb::class, $GLOBALS['wpdb'] );
	}

	public function test_plugin_entry_file_is_loaded_by_the_wordpress_bootstrap(): void {
		$this->assertTrue( defined( 'MELI_OTP_VERSION' ) );
		$this->assertSame( TESTS_PLUGIN_FILE, MELI_OTP_FILE );
		$this->assertNotFalse( has_action( 'plugins_loaded' ) );
	}

	public function test_plugin_settings_use_the_real_wordpress_options_api(): void {
		$settings = Settings::defaults();

		update_option( 'melipayamak_otp_settings', $settings, false );

		$this->assertSame( $settings, get_option( 'melipayamak_otp_settings' ) );
	}
}
