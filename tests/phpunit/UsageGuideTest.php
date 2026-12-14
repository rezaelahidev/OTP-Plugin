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
	}

	public function test_existing_installation_does_not_schedule_the_guide(): void {
		$user_id = $this->create_admin_user();
		wp_set_current_user( $user_id );
		update_option(
			'melipayamak_otp_settings',
			array(
				'schema_version' => 2,
				'otp'            => array( 'sender_mode' => 'specific' ),
			)
		);

		$guide = new UsageGuide();
		$guide->activate();

		$this->assertSame( '', get_user_meta( $user_id, '_melipayamak_otp_usage_guide_pending', true ) );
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
