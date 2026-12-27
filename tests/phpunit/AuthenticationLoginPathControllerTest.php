<?php
/**
 * Tests canonical authentication login-path routing and protected core flows.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Tests;

use Melipayamak\Otp\Admin\Settings;
use Melipayamak\Otp\Frontend\AuthenticationLandingPageTemplate;
use Melipayamak\Otp\Frontend\AuthenticationLoginPathController;
use PHPUnit\Framework\TestCase;

final class AuthenticationLoginPathControllerTest extends TestCase {

	protected function setUp(): void {
		melipayamak_otp_test_reset_state();
	}


	/**
	 * Configures one assigned landing page and an enabled canonical path.
	 *
	 * @param int    $page_id Page ID.
	 * @param string $status Page status.
	 * @param string $path Configured path.
	 */
	private function configure_assigned_page( int $page_id = 41, string $status = 'publish', string $path = 'https://example.test/member-login/' ): void {
		$settings = Settings::defaults();
		$settings['login_register']['login_path_enabled'] = true;
		$settings['login_register']['login_path'] = $path;
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;
		$GLOBALS['otp_test_posts'][ $page_id ] = (object) array(
			'ID'            => $page_id,
			'post_type'     => 'page',
			'post_status'   => $status,
			'post_password' => '',
			'post_name'     => 'authentication',
		);
		$GLOBALS['otp_test_template_assignments'][ $page_id ] = AuthenticationLandingPageTemplate::CLASSIC_TEMPLATE;
		$GLOBALS['otp_test_permalink_by_id'][ $page_id ] = 'https://example.test/authentication/';
		$_SERVER['REQUEST_METHOD'] = 'GET';
		$request_path = wp_parse_url( $path, PHP_URL_PATH );
		$_SERVER['REQUEST_URI'] = '/' . trim( is_string( $request_path ) ? $request_path : $path, '/' ) . '/';
	}

	public function test_accepts_only_full_same_origin_urls_without_repairing_unsafe_input(): void {
		$this->assertNull( AuthenticationLoginPathController::normalize_path( '/account/sign-in/' ) );
		$this->assertNull( AuthenticationLoginPathController::normalize_path( 'account/sign-in' ) );
		$this->assertNull( AuthenticationLoginPathController::normalize_path( 'ورود' ) );
		$this->assertNull( AuthenticationLoginPathController::normalize_path( '' ) );
		$this->assertSame( 'login', AuthenticationLoginPathController::normalize_path( 'https://example.test/login' ) );
		$this->assertSame( 'login', AuthenticationLoginPathController::normalize_path( 'https://EXAMPLE.test/login/' ) );
		$this->assertNull( AuthenticationLoginPathController::normalize_path( 'https://other.test/login/' ) );
		$this->assertNull( AuthenticationLoginPathController::normalize_path( 'http://example.test/login/' ) );
		$this->assertNull( AuthenticationLoginPathController::normalize_path( 'https://example.test/login/?next=admin' ) );
		$this->assertNull( AuthenticationLoginPathController::normalize_path( 'https://example.test/login/#form' ) );
		$this->assertNull( AuthenticationLoginPathController::normalize_path( 'https://example.test//login/' ) );
		$this->assertNull( AuthenticationLoginPathController::normalize_path( '//example.test/login' ) );
		$this->assertNull( AuthenticationLoginPathController::normalize_path( 'login?next=admin' ) );
		$this->assertNull( AuthenticationLoginPathController::normalize_path( 'login#section' ) );
		$this->assertNull( AuthenticationLoginPathController::normalize_path( 'login\\admin' ) );
		$this->assertNull( AuthenticationLoginPathController::normalize_path( 'account/../login' ) );
		$this->assertNull( AuthenticationLoginPathController::normalize_path( 'account/%2Fadmin' ) );
		$this->assertNull( AuthenticationLoginPathController::normalize_path( 'wp-admin/custom-login' ) );
		$this->assertNull( AuthenticationLoginPathController::normalize_path( 'wp-json/melipayamak-otp' ) );
	}

	public function test_full_same_site_url_activates_the_canonical_route_and_generated_login_url(): void {
		$this->configure_assigned_page( 41, 'publish', 'https://example.test/member-login/' );
		$controller = new AuthenticationLoginPathController();

		$this->assertSame(
			array( 'page_id' => 41 ),
			$controller->filter_request( array( 'pagename' => 'member-login' ) )
		);
		$this->assertSame(
			'https://example.test/member-login/',
			$controller->filter_login_url( 'https://example.test/wp-login.php' )
		);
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
	public function test_enabled_route_maps_the_canonical_path_to_the_assigned_page_and_login_url(): void {
		$this->configure_assigned_page();
		$controller = new AuthenticationLoginPathController();

		$this->assertSame(
			array( 'page_id' => 41 ),
			$controller->filter_request( array( 'pagename' => 'member-login', 's' => 'must-not-override-page' ) )
		);
		$this->assertSame(
			'https://example.test/member-login/',
			$controller->filter_login_url( 'https://example.test/wp-login.php' )
		);
		$this->assertSame(
			'https://example.test/member-login/?redirect_to=%2Fmy-account%2F',
			$controller->filter_login_url( 'https://example.test/wp-login.php', '/my-account/' )
		);
		$this->assertSame(
			'https://example.test/member-login/',
			$controller->filter_login_url( 'https://example.test/wp-login.php', '/\\attacker.example' )
		);
		$this->assertSame(
			'https://example.test/member-login/',
			$controller->filter_login_url( 'https://example.test/wp-login.php', '/%2F%2Fattacker.example' )
		);
	}

	public function test_missing_unpublished_or_ambiguous_page_assignment_fails_closed(): void {
		$settings = Settings::defaults();
		$settings['login_register']['login_path_enabled'] = true;
		$settings['login_register']['login_path'] = 'https://example.test/member-login/';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;
		$controller = new AuthenticationLoginPathController();
		$this->assertSame( 'https://example.test/wp-login.php', $controller->filter_login_url( 'https://example.test/wp-login.php' ) );

		melipayamak_otp_test_reset_state();
		$this->configure_assigned_page( 41, 'draft' );
		$controller = new AuthenticationLoginPathController();
		$this->assertSame( 'https://example.test/wp-login.php', $controller->filter_login_url( 'https://example.test/wp-login.php' ) );

		melipayamak_otp_test_reset_state();
		$this->configure_assigned_page();
		$this->configure_assigned_page( 42 );
		$controller = new AuthenticationLoginPathController();
		$this->assertSame( 'https://example.test/wp-login.php', $controller->filter_login_url( 'https://example.test/wp-login.php' ) );
	}

	public function test_path_collision_with_another_public_resource_disables_custom_routing(): void {
		$this->configure_assigned_page();
		$GLOBALS['otp_test_url_to_post_id']['https://example.test/member-login/'] = 99;
		$controller = new AuthenticationLoginPathController();

		$this->assertSame(
			'https://example.test/wp-login.php',
			$controller->filter_login_url( 'https://example.test/wp-login.php' )
		);
	}

	public function test_assigned_landing_page_is_noindex_and_uncached_even_when_custom_path_is_disabled(): void {
		$GLOBALS['otp_test_is_page'] = true;
		$GLOBALS['otp_test_queried_object_id'] = 41;
		$GLOBALS['otp_test_page_template_slug'] = AuthenticationLandingPageTemplate::CLASSIC_TEMPLATE;
		$controller = new AuthenticationLoginPathController();

		$this->assertSame(
			array( 'noindex' => true, 'nofollow' => true ),
			$controller->filter_robots( array() )
		);

		$controller->handle_landing_page_request();
		$this->assertTrue( $GLOBALS['otp_test_nocache_headers'] );
	}


}
