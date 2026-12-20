<?php
/**
 * Tests that Elementor remains an optional integration.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Tests;

use Melipayamak\Otp\Frontend\AuthenticationFormRenderer;
use Melipayamak\Otp\Frontend\ElementorIntegration;
use PHPUnit\Framework\TestCase;

final class ElementorIntegrationTest extends TestCase {

	protected function setUp(): void {
		melipayamak_otp_test_reset_state();
	}

	public function test_widget_registration_is_skipped_when_elementor_is_unavailable(): void {
		if ( class_exists( '\\Elementor\\Widget_Base' ) ) {
			$this->markTestSkipped( 'This test covers the Elementor-inactive environment.' );
		}

		$widgets_manager = new class() {
			/** @var array */
			public $widgets = array();

			public function register( $widget ): void {
				$this->widgets[] = $widget;
			}
		};

		$integration = new ElementorIntegration( new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ) );
		$integration->register_widget( $widgets_manager );

		$this->assertSame( array(), $widgets_manager->widgets );
		$this->assertFalse( class_exists( '\\Melipayamak\\Otp\\Frontend\\ElementorAuthenticationWidget', false ) );
	}

	public function test_invalid_widget_manager_is_ignored_when_elementor_is_unavailable(): void {
		if ( class_exists( '\\Elementor\\Widget_Base' ) ) {
			$this->markTestSkipped( 'This test covers the Elementor-inactive environment.' );
		}

		$integration = new ElementorIntegration( new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ) );
		$integration->register_widget( new \stdClass() );

		$this->assertFalse( class_exists( '\\Melipayamak\\Otp\\Frontend\\ElementorAuthenticationWidget', false ) );
	}
}
