<?php
/**
 * Tests the secure dashboard account overview service.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Tests;

use Melipayamak\Otp\Provider\MeliPayamakAccountOverviewService;
use PHPUnit\Framework\TestCase;

final class MeliPayamakAccountOverviewServiceTest extends TestCase {

	protected function setUp(): void {
		parent::setUp();
		delete_transient( 'melipayamak_otp_account_overview_v1' );
		delete_option( 'melipayamak_otp_settings' );
	}

	public function test_missing_legacy_credentials_are_reported_as_unconfigured(): void {
		$overview = ( new MeliPayamakAccountOverviewService() )->get_overview();

		$this->assertSame( 'unconfigured', $overview['connection']['status'] );
		$this->assertNull( $overview['credits']['amount'] );
		$this->assertSame( 'unavailable', $overview['credits']['status'] );
		$this->assertNull( $overview['today_sent']['count'] );
		$this->assertSame( array(), $overview['purchased_entitlements']['items'] );
	}

	public function test_configured_legacy_credentials_do_not_claim_a_verified_connection(): void {
		update_option(
			'melipayamak_otp_settings',
			array(
				'credentials' => array(
					'auth_model' => 'legacy_webservice',
					'legacy_webservice' => array(
						'username' => 'synthetic-user',
						'password' => 'synthetic-password',
					),
				),
			),
			false
		);

		$overview = ( new MeliPayamakAccountOverviewService() )->get_overview();

		$this->assertSame( 'unavailable', $overview['connection']['status'] );
		$this->assertArrayNotHasKey( 'username', $overview );
		$this->assertArrayNotHasKey( 'password', $overview );
		$this->assertStringNotContainsString( 'synthetic-user', wp_json_encode( $overview ) );
		$this->assertStringNotContainsString( 'synthetic-password', wp_json_encode( $overview ) );
	}

	public function test_explicit_refresh_invalidates_the_cached_snapshot(): void {
		$service = new MeliPayamakAccountOverviewService();
		$first = $service->get_overview();

		update_option(
			'melipayamak_otp_settings',
			array(
				'credentials' => array(
					'auth_model' => 'legacy_webservice',
					'legacy_webservice' => array(
						'username' => 'synthetic-user',
						'password' => 'synthetic-password',
					),
				),
			),
			false
		);

		$this->assertSame( 'unconfigured', $service->get_overview()['connection']['status'] );
		$this->assertSame( 'unavailable', $service->get_overview( true )['connection']['status'] );
		$this->assertNotSame( $first['connection']['status'], $service->get_overview()['connection']['status'] );
	}
}
