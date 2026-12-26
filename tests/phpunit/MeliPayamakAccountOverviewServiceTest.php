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
use WP_Error;

final class MeliPayamakAccountOverviewServiceTest extends TestCase {

	protected function setUp(): void {
		parent::setUp();
		delete_option( 'melipayamak_otp_settings' );
	}

	private function parse_form_body( string $body ): array {
		parse_str( $body, $parsed );
		return $parsed;
	}

	private function configure_credentials(): void {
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
		$suffix = hash_hmac( 'sha256', 'synthetic-user' . "\0" . 'synthetic-password', wp_salt( 'auth' ) );
		delete_transient( 'melipayamak_otp_account_overview_v2_' . $suffix );
		delete_transient( 'melipayamak_otp_account_overview_success_v2_' . $suffix );
	}

	/**
	 * Intercepts WordPress HTTP requests without making a network connection.
	 *
	 * @param string|WP_Error $body Response body or transport error.
	 * @param array|null      $captured_args Captures request arguments.
	 * @param string|null     $captured_url Captures request URL.
	 * @return callable
	 */
	private function mock_provider_response( $body, ?array &$captured_args = null, ?string &$captured_url = null ): callable {
		$callback = static function ( $preempt, $args, $url ) use ( $body, &$captured_args, &$captured_url ) {
			if ( 'https://rest.payamak-panel.com/api/SendSMS/GetCredit' !== $url ) {
				return $preempt;
			}

			$captured_args = $args;
			$captured_url  = $url;

			if ( is_wp_error( $body ) ) {
				return $body;
			}

			return array(
				'headers'  => array( 'content-type' => 'application/json; charset=utf-8' ),
				'body'     => $body,
				'response' => array(
					'code'    => 200,
					'message' => 'OK',
				),
				'cookies'  => array(),
				'filename' => null,
			);
		};

		add_filter( 'pre_http_request', $callback, 10, 3 );
		return $callback;
	}

	public function test_missing_legacy_credentials_are_reported_as_unconfigured_without_provider_io(): void {
		$called = false;
		$filter = static function ( $preempt ) use ( &$called ) {
			$called = true;
			return $preempt;
		};
		add_filter( 'pre_http_request', $filter, 10, 1 );

		$overview = ( new MeliPayamakAccountOverviewService() )->get_overview();

		remove_filter( 'pre_http_request', $filter, 10 );
		$this->assertFalse( $called );
		$this->assertSame( 'unconfigured', $overview['connection']['status'] );
		$this->assertNull( $overview['credits']['amount'] );
		$this->assertSame( 'unavailable', $overview['credits']['status'] );
		$this->assertNull( $overview['today_sent']['count'] );
		$this->assertSame( array(), $overview['purchased_entitlements']['items'] );
	}

	public function test_get_credit_verifies_connection_and_returns_provider_balance_without_guessing_a_unit(): void {
		$this->configure_credentials();
		$args = null;
		$url  = null;
		$filter = $this->mock_provider_response(
			'{"Value":"125000.5","RetStatus":1,"StrRetStatus":"Ok"}',
			$args,
			$url
		);

		$overview = ( new MeliPayamakAccountOverviewService() )->get_overview( true );

		remove_filter( 'pre_http_request', $filter, 10 );
		$this->assertSame( 'https://rest.payamak-panel.com/api/SendSMS/GetCredit', $url );
		$this->assertSame( 'connected', $overview['connection']['status'] );
		$this->assertSame( 'available', $overview['credits']['status'] );
		$this->assertSame( '125000.5', $overview['credits']['amount'] );
		$this->assertNull( $overview['credits']['unit'] );
		$this->assertSame( true, $args['sslverify'] );
		$this->assertSame( 0, $args['redirection'] );
		$this->assertSame( 15, $args['timeout'] );
		$this->assertSame( 16384, $args['limit_response_size'] );
		$this->assertSame( 'application/x-www-form-urlencoded; charset=utf-8', $args['headers']['Content-Type'] );
		$this->assertSame(
			array(
				'username' => 'synthetic-user',
				'password' => 'synthetic-password',
			),
			$this->parse_form_body( $args['body'] )
		);
		$this->assertStringNotContainsString( 'synthetic-user', wp_json_encode( $overview ) );
		$this->assertStringNotContainsString( 'synthetic-password', wp_json_encode( $overview ) );
	}

	public function test_provider_rejection_does_not_claim_connected_or_disconnected_without_documented_auth_mapping(): void {
		$this->configure_credentials();
		$filter = $this->mock_provider_response(
			'{"Value":"-1","RetStatus":35,"StrRetStatus":"InvalidData"}'
		);

		$overview = ( new MeliPayamakAccountOverviewService() )->get_overview( true );

		remove_filter( 'pre_http_request', $filter, 10 );
		$this->assertSame( 'unavailable', $overview['connection']['status'] );
		$this->assertSame( 'unavailable', $overview['credits']['status'] );
		$this->assertNull( $overview['credits']['amount'] );
	}

	public function test_malformed_provider_response_is_an_error_not_a_successful_connection(): void {
		$this->configure_credentials();
		$filter = $this->mock_provider_response( '{"Value":"not-a-balance","RetStatus":1}' );

		$overview = ( new MeliPayamakAccountOverviewService() )->get_overview( true );

		remove_filter( 'pre_http_request', $filter, 10 );
		$this->assertSame( 'error', $overview['connection']['status'] );
		$this->assertSame( 'error', $overview['credits']['status'] );
	}

	public function test_transport_failure_is_unavailable_and_does_not_expose_provider_details(): void {
		$this->configure_credentials();
		$filter = $this->mock_provider_response( new WP_Error( 'synthetic_network_error', 'private diagnostic' ) );

		$overview = ( new MeliPayamakAccountOverviewService() )->get_overview( true );

		remove_filter( 'pre_http_request', $filter, 10 );
		$this->assertSame( 'unavailable', $overview['connection']['status'] );
		$this->assertStringNotContainsString( 'private diagnostic', wp_json_encode( $overview ) );
	}

	public function test_successful_snapshot_is_cached_until_explicit_refresh(): void {
		$this->configure_credentials();
		$requests = 0;
		$filter = static function ( $preempt, $args, $url ) use ( &$requests ) {
			if ( 'https://rest.payamak-panel.com/api/SendSMS/GetCredit' !== $url ) {
				return $preempt;
			}
			++$requests;
			return array(
				'headers'  => array( 'content-type' => 'application/json; charset=utf-8' ),
				'body'     => '{"Value":"25","RetStatus":1,"StrRetStatus":"Ok"}',
				'response' => array( 'code' => 200, 'message' => 'OK' ),
				'cookies'  => array(),
				'filename' => null,
			);
		};
		add_filter( 'pre_http_request', $filter, 10, 3 );

		$service = new MeliPayamakAccountOverviewService();
		$service->get_overview( true );
		$service->get_overview();
		$service->get_overview( true );

		remove_filter( 'pre_http_request', $filter, 10 );
		$this->assertSame( 2, $requests );
	}

	public function test_failed_refresh_falls_back_to_last_successful_snapshot_as_stale(): void {
		$this->configure_credentials();
		$success_filter = $this->mock_provider_response(
			'{"Value":"900.25","RetStatus":1,"StrRetStatus":"Ok"}'
		);
		$service = new MeliPayamakAccountOverviewService();
		$service->get_overview( true );
		remove_filter( 'pre_http_request', $success_filter, 10 );

		$error_filter = $this->mock_provider_response( new WP_Error( 'synthetic_network_error' ) );
		$overview = $service->get_overview( true );
		remove_filter( 'pre_http_request', $error_filter, 10 );

		$this->assertSame( 'connected', $overview['connection']['status'] );
		$this->assertSame( '900.25', $overview['credits']['amount'] );
		$this->assertTrue( $overview['stale'] );
	}

	public function test_non_ok_text_status_cannot_claim_a_connected_account(): void {
		$this->configure_credentials();
		$filter = $this->mock_provider_response(
			'{"Value":"100","RetStatus":1,"StrRetStatus":"InvalidData"}'
		);

		$overview = ( new MeliPayamakAccountOverviewService() )->get_overview( true );

		remove_filter( 'pre_http_request', $filter, 10 );
		$this->assertSame( 'unavailable', $overview['connection']['status'] );
		$this->assertSame( 'unavailable', $overview['credits']['status'] );
	}


	public function test_non_json_content_type_is_rejected(): void {
		$this->configure_credentials();
		$filter = static function ( $preempt, $args, $url ) {
			if ( 'https://rest.payamak-panel.com/api/SendSMS/GetCredit' !== $url ) {
				return $preempt;
			}
			return array(
				'headers'  => array( 'content-type' => 'text/plain' ),
				'body'     => '{"Value":"100","RetStatus":1,"StrRetStatus":"Ok"}',
				'response' => array( 'code' => 200, 'message' => 'OK' ),
				'cookies'  => array(),
				'filename' => null,
			);
		};
		add_filter( 'pre_http_request', $filter, 10, 3 );

		$overview = ( new MeliPayamakAccountOverviewService() )->get_overview( true );

		remove_filter( 'pre_http_request', $filter, 10 );
		$this->assertSame( 'error', $overview['connection']['status'] );
	}

}
