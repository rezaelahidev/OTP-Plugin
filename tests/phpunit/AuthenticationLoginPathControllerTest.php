<?php
/**
 * Tests canonical authentication login-path routing and protected core flows.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Tests;

use Melipayamak\Otp\Frontend\AuthenticationLoginPathController;
use PHPUnit\Framework\TestCase;

final class AuthenticationLoginPathControllerTest extends TestCase {

	protected function setUp(): void {
		melipayamak_otp_test_reset_state();
	}

	public function test_normalizes_local_paths_without_repairing_unsafe_input(): void {
		$this->assertSame( 'account/sign-in', AuthenticationLoginPathController::normalize_path( '/account/sign-in/' ) );
		$this->assertSame( 'ورود', AuthenticationLoginPathController::normalize_path( 'ورود' ) );
		$this->assertNull( AuthenticationLoginPathController::normalize_path( '' ) );
		$this->assertNull( AuthenticationLoginPathController::normalize_path( 'https://example.test/login' ) );
		$this->assertNull( AuthenticationLoginPathController::normalize_path( '//example.test/login' ) );
		$this->assertNull( AuthenticationLoginPathController::normalize_path( 'login?next=admin' ) );
		$this->assertNull( AuthenticationLoginPathController::normalize_path( 'login#section' ) );
		$this->assertNull( AuthenticationLoginPathController::normalize_path( 'login\\admin' ) );
		$this->assertNull( AuthenticationLoginPathController::normalize_path( 'account/../login' ) );
		$this->assertNull( AuthenticationLoginPathController::normalize_path( 'account/%2Fadmin' ) );
		$this->assertNull( AuthenticationLoginPathController::normalize_path( 'wp-admin/custom-login' ) );
		$this->assertNull( AuthenticationLoginPathController::normalize_path( 'wp-json/melipayamak-otp' ) );
	}

	public function test_only_ordinary_login_get_requests_are_redirectable(): void {
		$this->assertTrue( AuthenticationLoginPathController::is_ordinary_login_get( 'GET', null, array() ) );
		$this->assertTrue( AuthenticationLoginPathController::is_ordinary_login_get( 'GET', 'login', array( 'reauth' => '1' ) ) );
		$this->assertFalse( AuthenticationLoginPathController::is_ordinary_login_get( 'POST', 'login', array() ) );
		$this->assertFalse( AuthenticationLoginPathController::is_ordinary_login_get( 'GET', 'lostpassword', array() ) );
		$this->assertFalse( AuthenticationLoginPathController::is_ordinary_login_get( 'GET', 'logout', array() ) );
		$this->assertFalse( AuthenticationLoginPathController::is_ordinary_login_get( 'GET', 'register', array() ) );
		$this->assertFalse( AuthenticationLoginPathController::is_ordinary_login_get( 'GET', false, array( 'action' => array( 'lostpassword' ) ) ) );
		$this->assertFalse( AuthenticationLoginPathController::is_ordinary_login_get( 'GET', 'login', array( 'interim-login' => '1' ) ) );
		$this->assertFalse( AuthenticationLoginPathController::is_ordinary_login_get( 'GET', 'login', array( 'loggedout' => 'true' ) ) );
		$this->assertFalse( AuthenticationLoginPathController::is_ordinary_login_get( 'GET', 'login', array( 'checkemail' => 'confirm' ) ) );
	}

	public function test_registers_core_login_and_frontend_route_hooks_without_mutating_settings(): void {
		$controller = new AuthenticationLoginPathController();
		$controller->register();

		$filters = array_column( $GLOBALS['otp_test_filters'], 0 );
		$actions = array_column( $GLOBALS['otp_test_actions'], 0 );

		$this->assertContains( 'login_url', $filters );
		$this->assertContains( 'request', $filters );
		$this->assertContains( 'redirect_canonical', $filters );
		$this->assertContains( 'get_canonical_url', $filters );
		$this->assertContains( 'wp_robots', $filters );
		$this->assertContains( 'login_init', $actions );
		$this->assertContains( 'template_redirect', $actions );
		$this->assertContains( 'admin_notices', $actions );
		$this->assertSame( array(), $GLOBALS['otp_test_options'] );
	}

	public function test_plugin_composition_registers_login_path_controller(): void {
		$plugin = file_get_contents( dirname( __DIR__, 2 ) . '/includes/Plugin.php' );

		$this->assertIsString( $plugin );
		$this->assertStringContainsString( 'new AuthenticationLoginPathController()', $plugin );
		$this->assertStringContainsString( '$this->authentication_login_path_controller->register();', $plugin );
	}
}
