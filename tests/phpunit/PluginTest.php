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

	public function test_register_adds_plugin_admin_phone_identity_and_embed_hooks(): void {
		$plugin = Plugin::get_instance( dirname( __DIR__, 2 ) . '/otp-plugin.php' );

		$plugin->register();

		$registered_hooks = array_map(
			static function ( array $action ): string {
				return $action[0];
			},
			$GLOBALS['otp_test_actions']
		);

		foreach (
			array(
				'init',
				'admin_menu',
				'admin_enqueue_scripts',
				'rest_api_init',
				'plugins_loaded',
				'melipayamak_otp_logs_cleanup',
				'melipayamak_otp_logs_cleanup_continue',
				'delete_user',
				'wpmu_delete_user',
				'wp_enqueue_scripts',
				'elementor/widgets/register',
				'login_init',
				'template_redirect',
				'admin_notices',
			) as $hook
		) {
			$this->assertContains( $hook, $registered_hooks );
		}

		$enqueue_callbacks = array_map(
			static function ( array $action ): string {
				return $action[1][1];
			},
			array_values(
				array_filter(
					$GLOBALS['otp_test_actions'],
					static function ( array $action ): bool {
						return 'wp_enqueue_scripts' === $action[0];
					}
				)
			)
		);
		$this->assertContains( 'enqueue_assets', $enqueue_callbacks );
		$this->assertContains( 'enqueue_landing_page_styles', $enqueue_callbacks );

		$this->assertInstanceOf( PhoneIdentityService::class, $plugin->get_phone_identity_service() );
		$this->assertCount( 5, $GLOBALS['otp_test_activation_hooks'] );
		$this->assertSame( 'activate', $GLOBALS['otp_test_activation_hooks'][0][1][1] );
		$this->assertSame( 'activate', $GLOBALS['otp_test_activation_hooks'][1][1][1] );
		$this->assertSame( 'maybe_upgrade', $GLOBALS['otp_test_activation_hooks'][2][1][1] );
		$this->assertSame( 'maybe_upgrade', $GLOBALS['otp_test_activation_hooks'][3][1][1] );
		$this->assertSame( 'maybe_upgrade', $GLOBALS['otp_test_activation_hooks'][4][1][1] );
		$this->assertCount( 1, $GLOBALS['otp_test_deactivation_hooks'] );
		$this->assertSame( 'deactivate', $GLOBALS['otp_test_deactivation_hooks'][0][1][1] );
	}
}
