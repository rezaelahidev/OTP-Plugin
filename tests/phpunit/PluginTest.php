<?php
/**
 * Tests plugin composition and WordPress hook registration.
 *
 * @package MelipayamakOTP
 */

declare( strict_types=1 );

namespace Melipayamak\Otp\Tests;

use Melipayamak\Otp\Plugin;
use Melipayamak\Otp\Phone\PhoneIdentityService;
use PHPUnit\Framework\TestCase;

final class PluginTest extends TestCase {
	protected function setUp(): void {
		melipayamak_otp_test_reset_state();
		$GLOBALS['wpdb'] = (object) array( 'prefix' => 'wp_' );
	}

	public function test_register_adds_plugin_admin_and_phone_identity_hooks(): void {
		$plugin = Plugin::get_instance( dirname( __DIR__, 2 ) . '/otp-plugin.php' );

		$plugin->register();

		$registered_hooks = array_map(
			static function ( array $action ): string {
				return $action[0];
			},
			$GLOBALS['otp_test_actions']
		);

		$this->assertSame(
			array(
				'plugins_loaded',
				'admin_menu',
				'admin_enqueue_scripts',
				'rest_api_init',
				'plugins_loaded',
				'delete_user',
				'wpmu_delete_user',
			),
			$registered_hooks
		);

		$this->assertInstanceOf( PhoneIdentityService::class, $plugin->get_phone_identity_service() );
	}
}
