<?php
/**
 * Tests dashboard account overview REST authorization.
 *
 * @package MelipayamakOTP
 */

declare( strict_types=1 );

namespace Melipayamak\Otp\Tests;

use Melipayamak\Otp\Admin\DashboardAccountOverviewController;
use Melipayamak\Otp\Provider\MeliPayamakAccountOverviewService;
use PHPUnit\Framework\TestCase;
use WP_Error;
use WP_REST_Request;

final class DashboardAccountOverviewControllerTest extends TestCase {
	protected function setUp(): void {
		parent::setUp();
		melipayamak_otp_test_reset_state();
		delete_transient( 'melipayamak_otp_dashboard_refresh_' . get_current_user_id() );
	}

	private function create_controller(): DashboardAccountOverviewController {
		return new DashboardAccountOverviewController(
			new MeliPayamakAccountOverviewService()
		);
	}

	public function test_authorized_administrator_with_valid_nonce_is_allowed(): void {
		$request = new WP_REST_Request(
			array(),
			array( 'X-WP-Nonce' => 'valid-rest-nonce' )
		);

		$this->assertTrue( $this->create_controller()->check_permission( $request ) );
	}

	public function test_invalid_nonce_is_rejected(): void {
		$request = new WP_REST_Request(
			array(),
			array( 'X-WP-Nonce' => 'invalid-nonce' )
		);

		$result = $this->create_controller()->check_permission( $request );

		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'melipayamak_otp_invalid_nonce', $result->get_error_code() );
		$this->assertSame( 403, $result->get_error_data()['status'] );
	}

	public function test_explicit_refresh_is_rate_limited(): void {
		$controller = $this->create_controller();

		$first = $controller->refresh_overview();
		$second = $controller->refresh_overview();

		$this->assertInstanceOf( \WP_REST_Response::class, $first );
		$this->assertInstanceOf( WP_Error::class, $second );
		$this->assertSame( 'melipayamak_otp_dashboard_refresh_rate_limited', $second->get_error_code() );
		$this->assertSame( 429, $second->get_error_data()['status'] );
	}

	public function test_users_without_manage_options_are_rejected(): void {
		$GLOBALS['otp_test_capabilities']['manage_options'] = false;
		$request = new WP_REST_Request(
			array(),
			array( 'X-WP-Nonce' => 'valid-rest-nonce' )
		);

		$result = $this->create_controller()->check_permission( $request );

		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'melipayamak_otp_forbidden', $result->get_error_code() );
		$this->assertSame( 401, $result->get_error_data()['status'] );
	}
}
