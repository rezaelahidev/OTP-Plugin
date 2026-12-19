<?php
/**
 * Tests first-use usage guide activation behavior.
 *
 * @package MelipayamakOTP
 */

declare( strict_types=1 );

namespace Melipayamak\Otp\Tests;

use Melipayamak\Otp\Admin\UsageGuide;
use PHPUnit\Framework\TestCase;
use RuntimeException;

final class UsageGuideTest extends TestCase {
	protected function setUp(): void {
		parent::setUp();
		delete_option( 'melipayamak_otp_settings' );
	}

	public function test_fresh_activation_schedules_the_guide_for_the_activating_user(): void {
		$user_id = $this->create_admin_user();
		wp_set_current_user( $user_id );

		$guide = new UsageGuide();
		$guide->activate();

		$this->assertSame(
			'1',
			get_user_meta( $user_id, '_melipayamak_otp_usage_guide_pending', true )
		);
		$this->assertFalse( get_option( 'melipayamak_otp_settings', false ) );
	}

	public function test_existing_installation_preserves_settings_and_does_not_schedule_the_guide(): void {
		$user_id = $this->create_admin_user();
		wp_set_current_user( $user_id );
		$existing_settings = array(
			'schema_version' => 2,
			'otp'            => array( 'sender_mode' => 'specific' ),
		);
		update_option( 'melipayamak_otp_settings', $existing_settings );

		$guide = new UsageGuide();
		$guide->activate();

		$this->assertSame( $existing_settings, get_option( 'melipayamak_otp_settings' ) );
		$this->assertSame( '', get_user_meta( $user_id, '_melipayamak_otp_usage_guide_pending', true ) );
	}

	public function test_redirect_targets_plugin_settings_and_consumes_the_user_marker_once(): void {
		$user_id = $this->create_admin_user();
		wp_set_current_user( $user_id );
		$guide = new UsageGuide();
		$guide->activate();
		set_current_screen( 'dashboard' );

		$redirect_url = '';
		$redirect_filter = static function ( string $location ) use ( &$redirect_url ): string {
			$redirect_url = $location;
			throw new RuntimeException( 'Intercept the redirect before the request exits.' );
		};
		add_filter( 'wp_redirect', $redirect_filter );

		try {
			$guide->maybe_redirect_after_activation();
		} catch ( RuntimeException $exception ) {
			$this->assertSame( 'Intercept the redirect before the request exits.', $exception->getMessage() );
		} finally {
			remove_filter( 'wp_redirect', $redirect_filter );
		}

		$this->assertSame(
			admin_url( 'admin.php?page=melipayamak-otp&guide=1' ),
			$redirect_url
		);
		$this->assertSame( '', get_user_meta( $user_id, '_melipayamak_otp_usage_guide_pending', true ) );
		$this->assertFalse( get_option( 'melipayamak_otp_settings', false ) );
	}

	public function test_does_not_redirect_a_different_user_or_user_without_admin_capability(): void {
		$activating_user_id = $this->create_admin_user();
		wp_set_current_user( $activating_user_id );
		$guide = new UsageGuide();
		$guide->activate();

		$other_user_id = wp_insert_user(
			array(
				'user_login' => 'guide-editor-' . wp_generate_password( 8, false ),
				'user_pass'  => wp_generate_password( 16 ),
				'role'       => 'editor',
			)
		);
		$this->assertIsInt( $other_user_id );
		wp_set_current_user( (int) $other_user_id );
		set_current_screen( 'dashboard' );

		$guide->maybe_redirect_after_activation();

		$this->assertSame(
			'1',
			get_user_meta( $activating_user_id, '_melipayamak_otp_usage_guide_pending', true )
		);
	}

	public function test_registers_the_admin_init_redirect_hook(): void {
		$guide = new UsageGuide();
		$guide->register();

		$this->assertSame( 1, has_action( 'admin_init', array( $guide, 'maybe_redirect_after_activation' ) ) );
	}

	private function create_admin_user(): int {
		$user_id = wp_insert_user(
			array(
				'user_login' => 'guide-admin-' . wp_generate_password( 8, false ),
				'user_pass'  => wp_generate_password( 16 ),
				'role'       => 'administrator',
			)
		);

		$this->assertIsInt( $user_id );

		return (int) $user_id;
	}
}
