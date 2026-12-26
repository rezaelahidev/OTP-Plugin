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

	private const CREDIT_ENDPOINT = 'https://rest.payamak-panel.com/api/SendSMS/GetCredit2';
	private const LINES_ENDPOINT  = 'https://rest.payamak-panel.com/api/SendSMS/GetUserNumbers';
	private const TODAY_ENDPOINT  = 'https://api.payamak-panel.com/post/actions.asmx';

	protected function setUp(): void {
		parent::setUp();
		delete_option( 'melipayamak_otp_settings' );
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
		delete_transient( 'melipayamak_otp_account_overview_v4_' . $suffix );
		delete_transient( 'melipayamak_otp_account_overview_success_v4_' . $suffix );
	}

	private function success_responses(): array {
		return array(
			self::CREDIT_ENDPOINT => array(
				'body' => '{"Value":"125000.5","RetStatus":1,"StrRetStatus":"Ok"}',
				'content_type' => 'application/json; charset=utf-8',
			),
			self::LINES_ENDPOINT => array(
				'body' => '{"MyBase":{"Value":"Ok","RetStatus":1,"StrRetStatus":"Ok"},"Data":[{"Number":"5000..."},{"Number":"+982100000000"}]}',
				'content_type' => 'application/json; charset=utf-8',
			),
			self::TODAY_ENDPOINT => array(
				'body' => '<?xml version="1.0" encoding="utf-8"?><soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body><GetTodaySentResponse xmlns="http://tempuri.org/"><GetTodaySentResult>17</GetTodaySentResult></GetTodaySentResponse></soap:Body></soap:Envelope>',
				'content_type' => 'text/xml; charset=utf-8',
			),
		);
	}

	/**
	 * Intercepts every MeliPayamak request; no test can reach the live provider.
	 *
	 * @param array       $responses URL-keyed synthetic responses.
	 * @param array|null  $captured_requests Captures request arguments by URL.
	 * @return callable
	 */
	private function mock_provider_responses( array $responses, ?array &$captured_requests = null ): callable {
		$callback = static function ( $preempt, $args, $url ) use ( $responses, &$captured_requests ) {
			if ( false === strpos( $url, 'payamak-panel.com' ) ) {
				return $preempt;
			}

			$captured_requests[ $url ] = $args;
			if ( ! isset( $responses[ $url ] ) ) {
				return new WP_Error( 'unexpected_synthetic_provider_request' );
			}

			$fixture = $responses[ $url ];
			if ( isset( $fixture['error'] ) && $fixture['error'] instanceof WP_Error ) {
				return $fixture['error'];
			}

			return array(
				'headers'  => array( 'content-type' => $fixture['content_type'] ?? 'application/json; charset=utf-8' ),
				'body'     => $fixture['body'] ?? '',
				'response' => array(
					'code'    => $fixture['status'] ?? 200,
					'message' => 200 === ( $fixture['status'] ?? 200 ) ? 'OK' : 'Provider error',
				),
				'cookies'  => array(),
				'filename' => null,
			);
		};

		add_filter( 'pre_http_request', $callback, 10, 3 );
		return $callback;
	}

	private function remove_provider_filter( callable $filter ): void {
		remove_filter( 'pre_http_request', $filter, 10 );
	}

	public function test_missing_legacy_credentials_are_unconfigured_without_provider_io(): void {
		$called = false;
		$filter = static function ( $preempt, $args, $url ) use ( &$called ) {
			if ( false !== strpos( $url, 'payamak-panel.com' ) ) {
				$called = true;
				return new WP_Error( 'unexpected_provider_io_without_credentials' );
			}
			return $preempt;
		};
		add_filter( 'pre_http_request', $filter, 10, 3 );

		$overview = ( new MeliPayamakAccountOverviewService() )->get_overview();

		remove_filter( 'pre_http_request', $filter, 10 );
		$this->assertFalse( $called );
		$this->assertSame( 'unconfigured', $overview['connection']['status'] );
		$this->assertSame( 'unavailable', $overview['dedicated_lines']['status'] );
		$this->assertSame( array(), $overview['dedicated_lines']['items'] );
		$this->assertNull( $overview['today_sent']['count'] );
		$this->assertArrayNotHasKey( 'purchased_entitlements', $overview );
	}

	public function test_verified_account_loads_credit_dedicated_lines_and_today_sent_counter(): void {
		$this->configure_credentials();
		$captured = array();
		$filter   = $this->mock_provider_responses( $this->success_responses(), $captured );

		$overview = ( new MeliPayamakAccountOverviewService() )->get_overview( true );

		$this->remove_provider_filter( $filter );
		$this->assertSame( 'connected', $overview['connection']['status'] );
		$this->assertSame( 'available', $overview['credits']['status'] );
		$this->assertSame( '125000.5', $overview['credits']['amount'] );
		$this->assertSame( 'rial', $overview['credits']['unit'] );
		$this->assertSame( array( '5000...', '+982100000000' ), $overview['dedicated_lines']['items'] );
		$this->assertSame( 'available', $overview['dedicated_lines']['status'] );
		$this->assertSame( 'available', $overview['today_sent']['status'] );
		$this->assertSame( 17, $overview['today_sent']['count'] );
		$this->assertArrayNotHasKey( 'date', $overview['today_sent'] );
		$this->assertArrayNotHasKey( 'timezone', $overview['today_sent'] );
		$this->assertArrayNotHasKey( 'purchased_entitlements', $overview );

		$this->assertCount( 3, $captured );
		foreach ( array( self::CREDIT_ENDPOINT, self::LINES_ENDPOINT, self::TODAY_ENDPOINT ) as $endpoint ) {
			$this->assertArrayHasKey( $endpoint, $captured );
			$this->assertTrue( $captured[ $endpoint ]['sslverify'] );
			$this->assertSame( 0, $captured[ $endpoint ]['redirection'] );
			$this->assertSame( 8, $captured[ $endpoint ]['timeout'] );
			$this->assertSame( 16384, $captured[ $endpoint ]['limit_response_size'] );
		}

		$this->assertSame(
			array(
				'username' => 'synthetic-user',
				'password' => 'synthetic-password',
			),
			json_decode( $captured[ self::CREDIT_ENDPOINT ]['body'], true )
		);
		$this->assertSame(
			'application/json; charset=utf-8',
			$captured[ self::CREDIT_ENDPOINT ]['headers']['Content-Type']
		);
		$this->assertSame(
			array(
				'username' => 'synthetic-user',
				'password' => 'synthetic-password',
			),
			$this->parse_form_body( $captured[ self::LINES_ENDPOINT ]['body'] )
		);
		$this->assertStringContainsString( '<GetTodaySent xmlns="http://tempuri.org/">', $captured[ self::TODAY_ENDPOINT ]['body'] );
		$this->assertStringContainsString( '<username>synthetic-user</username>', $captured[ self::TODAY_ENDPOINT ]['body'] );
		$this->assertStringContainsString( '<password>synthetic-password</password>', $captured[ self::TODAY_ENDPOINT ]['body'] );
		$this->assertSame( '"http://tempuri.org/GetTodaySent"', $captured[ self::TODAY_ENDPOINT ]['headers']['SOAPAction'] );
		$this->assertStringNotContainsString( 'synthetic-user', wp_json_encode( $overview ) );
		$this->assertStringNotContainsString( 'synthetic-password', wp_json_encode( $overview ) );
	}

	private function parse_form_body( string $body ): array {
		parse_str( $body, $parsed );
		return $parsed;
	}

	public function test_get_credit2_rejects_non_rial_or_malformed_credit_values(): void {
		$this->configure_credentials();
		$responses = $this->success_responses();
		$responses[ self::CREDIT_ENDPOINT ]['body'] = '{"Value":"-1","RetStatus":35,"StrRetStatus":"InvalidData"}';
		$filter = $this->mock_provider_responses( $responses );

		$overview = ( new MeliPayamakAccountOverviewService() )->get_overview( true );

		$this->remove_provider_filter( $filter );
		$this->assertSame( 'unavailable', $overview['connection']['status'] );
		$this->assertSame( 'unavailable', $overview['credits']['status'] );
		$this->assertNull( $overview['credits']['amount'] );
		$this->assertNull( $overview['credits']['unit'] );
	}

	public function test_get_user_numbers_accepts_an_empty_dedicated_line_list(): void {
		$this->configure_credentials();
		$responses = $this->success_responses();
		$responses[ self::LINES_ENDPOINT ]['body'] = '{"MyBase":{"Value":"Ok","RetStatus":1,"StrRetStatus":"Ok"},"Data":[]}';
		$filter = $this->mock_provider_responses( $responses );

		$overview = ( new MeliPayamakAccountOverviewService() )->get_overview( true );

		$this->remove_provider_filter( $filter );
		$this->assertSame( 'available', $overview['dedicated_lines']['status'] );
		$this->assertSame( array(), $overview['dedicated_lines']['items'] );
	}

	public function test_malformed_dedicated_line_records_fail_closed_without_affecting_other_metrics(): void {
		$this->configure_credentials();
		$responses = $this->success_responses();
		$responses[ self::LINES_ENDPOINT ]['body'] = '{"MyBase":{"Value":"Ok","RetStatus":1,"StrRetStatus":"Ok"},"Data":[{"Number":12345}]}';
		$filter = $this->mock_provider_responses( $responses );

		$overview = ( new MeliPayamakAccountOverviewService() )->get_overview( true );

		$this->remove_provider_filter( $filter );
		$this->assertSame( 'error', $overview['dedicated_lines']['status'] );
		$this->assertSame( array(), $overview['dedicated_lines']['items'] );
		$this->assertSame( 'available', $overview['today_sent']['status'] );
		$this->assertSame( 17, $overview['today_sent']['count'] );
	}

	public function test_metric_transport_failures_do_not_fake_empty_lines_or_zero_sent_count(): void {
		$this->configure_credentials();
		$responses = $this->success_responses();
		$responses[ self::LINES_ENDPOINT ] = array(
			'error' => new WP_Error( 'synthetic_lines_transport_error' ),
		);
		$responses[ self::TODAY_ENDPOINT ] = array(
			'error' => new WP_Error( 'synthetic_today_transport_error' ),
		);
		$filter = $this->mock_provider_responses( $responses );

		$overview = ( new MeliPayamakAccountOverviewService() )->get_overview( true );

		$this->remove_provider_filter( $filter );
		$this->assertSame( 'connected', $overview['connection']['status'] );
		$this->assertSame( 'unavailable', $overview['dedicated_lines']['status'] );
		$this->assertSame( array(), $overview['dedicated_lines']['items'] );
		$this->assertSame( 'unavailable', $overview['today_sent']['status'] );
		$this->assertNull( $overview['today_sent']['count'] );
	}

	public function test_get_today_sent_accepts_zero_without_a_timezone_contract(): void {
		$this->configure_credentials();
		$responses = $this->success_responses();
		$responses[ self::TODAY_ENDPOINT ]['body'] = '<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body><GetTodaySentResponse><GetTodaySentResult>0</GetTodaySentResult></GetTodaySentResponse></soap:Body></soap:Envelope>';
		$filter = $this->mock_provider_responses( $responses );

		$overview = ( new MeliPayamakAccountOverviewService() )->get_overview( true );

		$this->remove_provider_filter( $filter );
		$this->assertSame( 'available', $overview['today_sent']['status'] );
		$this->assertSame( 0, $overview['today_sent']['count'] );
	}

	public function test_get_today_sent_negative_provider_result_is_not_rendered_as_a_count(): void {
		$this->configure_credentials();
		$responses = $this->success_responses();
		$responses[ self::TODAY_ENDPOINT ]['body'] = '<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body><GetTodaySentResponse><GetTodaySentResult>-1</GetTodaySentResult></GetTodaySentResponse></soap:Body></soap:Envelope>';
		$filter = $this->mock_provider_responses( $responses );

		$overview = ( new MeliPayamakAccountOverviewService() )->get_overview( true );

		$this->remove_provider_filter( $filter );
		$this->assertSame( 'unavailable', $overview['today_sent']['status'] );
		$this->assertNull( $overview['today_sent']['count'] );
	}

	public function test_entity_declarations_are_rejected(): void {
		$this->configure_credentials();
		$responses = $this->success_responses();
		$responses[ self::TODAY_ENDPOINT ]['body'] = '<!DOCTYPE x [<!ENTITY x SYSTEM "file:///etc/passwd">]><soap:Envelope><soap:Body><GetTodaySentResult>&x;</GetTodaySentResult></soap:Body></soap:Envelope>';
		$filter = $this->mock_provider_responses( $responses );

		$overview = ( new MeliPayamakAccountOverviewService() )->get_overview( true );

		$this->remove_provider_filter( $filter );
		$this->assertSame( 'error', $overview['today_sent']['status'] );
		$this->assertNull( $overview['today_sent']['count'] );
	}

	public function test_soap_fault_is_rejected(): void {
		$this->configure_credentials();
		$responses = $this->success_responses();
		$responses[ self::TODAY_ENDPOINT ]['body'] = '<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body><soap:Fault><faultcode>soap:Server</faultcode><faultstring>Provider error</faultstring></soap:Fault></soap:Body></soap:Envelope>';
		$filter = $this->mock_provider_responses( $responses );

		$overview = ( new MeliPayamakAccountOverviewService() )->get_overview( true );

		$this->remove_provider_filter( $filter );
		$this->assertSame( 'error', $overview['today_sent']['status'] );
		$this->assertNull( $overview['today_sent']['count'] );
	}

	public function test_get_credit2_rejection_short_circuits_other_provider_operations(): void {
		$this->configure_credentials();
		$responses = $this->success_responses();
		$responses[ self::CREDIT_ENDPOINT ]['body'] = '{"Value":"-1","RetStatus":35,"StrRetStatus":"InvalidData"}';
		$captured = array();
		$filter = $this->mock_provider_responses( $responses, $captured );

		$overview = ( new MeliPayamakAccountOverviewService() )->get_overview( true );

		$this->remove_provider_filter( $filter );
		$this->assertSame( 'unavailable', $overview['connection']['status'] );
		$this->assertSame( array( self::CREDIT_ENDPOINT ), array_keys( $captured ) );
	}

	public function test_successful_snapshot_is_cached_until_explicit_refresh(): void {
		$this->configure_credentials();
		$requests = 0;
		$filter = static function ( $preempt, $args, $url ) use ( &$requests ) {
			if ( false === strpos( $url, 'payamak-panel.com' ) ) {
				return $preempt;
			}
			++$requests;
			$fixtures = array(
				self::CREDIT_ENDPOINT => array(
					'body' => '{"Value":"25","RetStatus":1,"StrRetStatus":"Ok"}',
					'content_type' => 'application/json',
				),
				self::LINES_ENDPOINT => array(
					'body' => '{"MyBase":{"Value":"Ok","RetStatus":1,"StrRetStatus":"Ok"},"Data":[{"Number":"5000..."}]}',
					'content_type' => 'application/json',
				),
				self::TODAY_ENDPOINT => array(
					'body' => '<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body><GetTodaySentResponse><GetTodaySentResult>3</GetTodaySentResult></GetTodaySentResponse></soap:Body></soap:Envelope>',
					'content_type' => 'text/xml',
				),
			);
			$fixture = $fixtures[ $url ] ?? null;
			if ( null === $fixture ) {
				return new WP_Error( 'unexpected_synthetic_provider_request' );
			}
			return array(
				'headers' => array( 'content-type' => $fixture['content_type'] ),
				'body' => $fixture['body'],
				'response' => array( 'code' => 200, 'message' => 'OK' ),
				'cookies' => array(),
				'filename' => null,
			);
		};
		add_filter( 'pre_http_request', $filter, 10, 3 );

		$service = new MeliPayamakAccountOverviewService();
		$service->get_overview( true );
		$service->get_overview();
		$service->get_overview( true );

		remove_filter( 'pre_http_request', $filter, 10 );
		$this->assertSame( 6, $requests );
	}

	public function test_failed_get_credit2_refresh_returns_last_successful_snapshot_as_stale(): void {
		$this->configure_credentials();
		$success_filter = $this->mock_provider_responses( $this->success_responses() );
		$service = new MeliPayamakAccountOverviewService();
		$service->get_overview( true );
		$this->remove_provider_filter( $success_filter );

		$failure_responses = array(
			self::CREDIT_ENDPOINT => array(
				'error' => new WP_Error( 'synthetic_network_error', 'private diagnostic' ),
			),
		);
		$error_filter = $this->mock_provider_responses( $failure_responses );
		$overview = $service->get_overview( true );
		$this->remove_provider_filter( $error_filter );

		$this->assertSame( 'connected', $overview['connection']['status'] );
		$this->assertSame( '125000.5', $overview['credits']['amount'] );
		$this->assertSame( 'rial', $overview['credits']['unit'] );
		$this->assertSame( array( '5000...', '+982100000000' ), $overview['dedicated_lines']['items'] );
		$this->assertSame( 17, $overview['today_sent']['count'] );
		$this->assertTrue( $overview['stale'] );
		$this->assertStringNotContainsString( 'private diagnostic', wp_json_encode( $overview ) );
	}

	public function test_malformed_get_credit2_response_is_error_not_connected(): void {
		$this->configure_credentials();
		$responses = $this->success_responses();
		$responses[ self::CREDIT_ENDPOINT ]['body'] = '{"Value":"not-a-balance","RetStatus":1}';
		$filter = $this->mock_provider_responses( $responses );

		$overview = ( new MeliPayamakAccountOverviewService() )->get_overview( true );

		$this->remove_provider_filter( $filter );
		$this->assertSame( 'error', $overview['connection']['status'] );
		$this->assertSame( 'error', $overview['credits']['status'] );
	}

}
