<?php
/**
 * Tests unified and separate authentication form rendering.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Tests;

use Melipayamak\Otp\Admin\Settings;
use Melipayamak\Otp\Frontend\AuthenticationFormRenderer;
use PHPUnit\Framework\TestCase;

final class AuthenticationFormRendererTest extends TestCase {

	protected function setUp(): void {
		melipayamak_otp_test_reset_state();
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = Settings::defaults();
	}

	public function test_no_custom_fields_uses_one_integrated_form_with_login_and_registration_choices(): void {
		$renderer = new AuthenticationFormRenderer( 'https://example.test/wp-content/plugins/otp-plugin' );
		$html     = $renderer->render();

		$this->assertStringContainsString( 'mp-otp-auth--unified', $html );
		$this->assertStringContainsString( 'data-auth-purpose="login"', $html );
		$this->assertStringContainsString( 'data-auth-purpose="registration"', $html );
		$this->assertSame( 1, substr_count( $html, 'data-otp-auth-form' ) );
		$this->assertStringNotContainsString( 'data-custom-field=', $html );
		$this->assertContains( 'melipayamak-otp-authentication', array_column( $GLOBALS['otp_test_scripts'], 0 ) );
		$this->assertContains( 'melipayamak-otp-authentication', array_column( $GLOBALS['otp_test_styles'], 0 ) );
		$this->assertContains( 'melipayamakOtpAuth', array_column( $GLOBALS['otp_test_localized_scripts'], 1 ) );
	}

	public function test_custom_fields_switch_to_separate_forms_and_are_rendered_only_in_registration(): void {
		$settings = Settings::defaults();
		$settings['advanced']['custom_fields'] = array(
			array( 'label' => '<img src=x onerror=alert(1)>', 'key' => 'display_name', 'type' => 'text', 'required' => true, 'options' => array() ),
			array( 'label' => 'Account type', 'key' => 'account_type', 'type' => 'select', 'required' => false, 'options' => array( 'Personal', 'Business' ) ),
			array( 'label' => 'Accept terms', 'key' => 'accept_terms', 'type' => 'checkbox', 'required' => true, 'options' => array() ),
		);
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$renderer = new AuthenticationFormRenderer( 'https://example.test/plugins/otp' );
		$html     = $renderer->render();
		$login    = substr( $html, strpos( $html, 'mp-otp-login-heading' ), strpos( $html, 'mp-otp-registration-heading' ) - strpos( $html, 'mp-otp-login-heading' ) );
		$register = substr( $html, strpos( $html, 'mp-otp-registration-heading' ) );

		$this->assertStringContainsString( 'mp-otp-auth--separate', $html );
		$this->assertSame( 2, substr_count( $html, 'data-otp-auth-form' ) );
		$this->assertStringNotContainsString( 'data-custom-field=', $login );
		$this->assertStringContainsString( 'data-custom-field="display_name"', $register );
		$this->assertStringContainsString( 'data-custom-field="account_type"', $register );
		$this->assertStringContainsString( 'data-custom-field="accept_terms"', $register );
		$this->assertStringContainsString( '&lt;img src=x onerror=alert(1)&gt;', $register );
		$this->assertStringNotContainsString( '<img src=x', $register );
	}

	public function test_disabled_registration_renders_login_without_registration_controls(): void {
		$settings = Settings::defaults();
		$settings['login_register']['registration_enabled'] = false;
		$settings['advanced']['custom_fields'] = array(
			array( 'label' => 'Display name', 'key' => 'display_name', 'type' => 'text', 'required' => true, 'options' => array() ),
		);
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$html = ( new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ) )->render();

		$this->assertStringContainsString( 'mp-otp-auth--unified', $html );
		$this->assertStringNotContainsString( 'data-auth-purpose="registration"', $html );
		$this->assertStringNotContainsString( 'data-custom-field=', $html );
	}
}
