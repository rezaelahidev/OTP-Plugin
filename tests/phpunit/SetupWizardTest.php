<?php
/**
 * Tests first-run setup wizard lifecycle behavior.
 *
 * @package MelipayamakOTP
 */

declare( strict_types=1 );

namespace Melipayamak\Otp\Tests;

use Melipayamak\Otp\Admin\SetupWizard;
use PHPUnit\Framework\TestCase;

final class SetupWizardTest extends TestCase {
	protected function setUp(): void {
		melipayamak_otp_test_reset_state();
	}

	public function test_fresh_activation_starts_the_wizard_without_touching_settings(): void {
		$wizard = new SetupWizard();
		$wizard->activate();

		$this->assertSame(
			array(
				'status'          => 'in_progress',
				'current_step'    => 'welcome',
				'completed_steps' => array(),
				'updated_at'      => SetupWizard::get_state()['updated_at'],
			),
			SetupWizard::get_state()
		);
		$this->assertArrayNotHasKey( 'melipayamak_otp_settings', $GLOBALS['otp_test_options'] );
	}

	public function test_existing_installation_is_not_prompted_or_modified(): void {
		$existing_settings = array(
			'schema_version' => 2,
			'otp'            => array( 'sender_mode' => 'specific' ),
		);
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $existing_settings;

		$wizard = new SetupWizard();
		$wizard->activate();

		$this->assertSame( $existing_settings, get_option( 'melipayamak_otp_settings' ) );
		$this->assertSame( 'skipped', SetupWizard::get_state()['status'] );
	}

	public function test_activation_does_not_reset_an_existing_wizard_state(): void {
		$existing_state = array(
			'status'          => 'in_progress',
			'current_step'    => 'authentication',
			'completed_steps' => array( 'welcome', 'provider' ),
			'updated_at'      => 123,
		);
		$GLOBALS['otp_test_options']['melipayamak_otp_setup_wizard'] = $existing_state;

		$wizard = new SetupWizard();
		$wizard->activate();

		$this->assertSame( $existing_state, get_option( 'melipayamak_otp_setup_wizard' ) );
	}
}
