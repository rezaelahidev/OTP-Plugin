<?php
/**
 * Tests MeliPayamak HTTPS REST request construction and response normalization.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Tests;

use Melipayamak\Otp\Admin\Settings;
use Melipayamak\Otp\Provider\MeliPayamakProviderConfiguration;
use Melipayamak\Otp\Provider\MeliPayamakRestOtpTransport;
use Melipayamak\Otp\Provider\MeliPayamakTransportResult;
use PHPUnit\Framework\TestCase;
use WP_Error;

final class MeliPayamakRestOtpTransportTest extends TestCase {

	private $request_url = '';
	private $request_args = array();
	private $response_body = '1234567890123456';
	private $response_code = 200;
	private $http_error = false;

	protected function setUp(): void {
		add_filter( 'pre_http_request', array( $this, 'intercept_http_request' ), 10, 3 );
	}

	protected function tearDown(): void {
		remove_filter( 'pre_http_request', array( $this, 'intercept_http_request' ), 10 );
	}

	/**
	 * Intercepts WordPress HTTP requests so tests never contact the provider.
	 *
	 * @param false|array|WP_Error $preempt Existing preempted response.
	 * @param array                $args HTTP arguments.
	 * @param string               $url Request URL.
	 * @return array Mock HTTP response.
	 */
	public function intercept_http_request( $preempt, array $args, string $url ) {
		$this->request_url  = $url;
		$this->request_args = $args;

		if ( $this->http_error ) {
			return new WP_Error( 'http_request_failed', 'Simulated network failure.' );
		}

		return array(
			'headers'  => array(),
			'body'     => $this->response_body,
			'response' => array(
				'code'    => $this->response_code,
				'message' => 'OK',
			),
			'cookies'  => array(),
			'filename' => null,
		);
	}

	public function test_direct_otp_uses_fixed_https_endpoint_and_expected_form_fields(): void {
		$transport     = new MeliPayamakRestOtpTransport();
		$configuration = MeliPayamakProviderConfiguration::from_settings( $this->settings( 'direct_otp' ) );

		$this->assertInstanceOf( MeliPayamakProviderConfiguration::class, $configuration );
		$result = $transport->send_direct_otp( $configuration, '09121234567', '654321' );
		$this->assertInstanceOf( MeliPayamakTransportResult::class, $result );
		$this->assertSame( '1234567890123456', $result->receipt_id() );
		$this->assertSame( 'https://rest.payamak-panel.com/api/SendSMS/SendOtp', $this->request_url );
		$this->assertTrue( $this->request_args['sslverify'] );
		$this->assertSame( 0, $this->request_args['redirection'] );
		$this->assertSame(
			array(
				'username' => 'test-user',
				'password' => 'test-api-key',
				'from'     => '50004001',
				'to'       => '09121234567',
				'code'     => '654321',
			),
			$this->request_args['body']
		);
	}

	public function test_pattern_uses_array_based_rest_operation_and_keeps_variable_order(): void {
		$transport     = new MeliPayamakRestOtpTransport();
		$configuration = MeliPayamakProviderConfiguration::from_settings( $this->settings( 'pattern' ) );

		$this->assertInstanceOf( MeliPayamakProviderConfiguration::class, $configuration );
		$result = $transport->send_pattern( $configuration, '09121234567', array( 'Store;name', '654321' ) );
		$this->assertInstanceOf( MeliPayamakTransportResult::class, $result );
		$this->assertSame( '1234567890123456', $result->receipt_id() );
		$this->assertSame( 'https://rest.payamak-panel.com/api/SendSMS/BaseServiceNumber', $this->request_url );
		$this->assertSame(
			array(
				'username' => 'test-user',
				'password' => 'test-api-key',
				'text'     => array( 'Store;name', '654321' ),
				'to'       => '09121234567',
				'bodyId'   => 123,
			),
			$this->request_args['body']
		);
	}

	public function test_provider_error_code_is_normalized_without_exposing_response(): void {
		$this->response_body = '2';
		$transport            = new MeliPayamakRestOtpTransport();
		$configuration        = MeliPayamakProviderConfiguration::from_settings( $this->settings( 'direct_otp' ) );

		$result = $transport->send_direct_otp( $configuration, '09121234567', '654321' );

		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'melipayamak_insufficient_credit', $result->get_error_code() );
		$this->assertStringNotContainsString( 'test-api-key', $result->get_error_message() );
	}

	public function test_direct_otp_accepts_any_numeric_receipt_not_in_documented_error_codes(): void {
		$this->response_body = '123456';
		$transport            = new MeliPayamakRestOtpTransport();
		$configuration        = MeliPayamakProviderConfiguration::from_settings( $this->settings( 'direct_otp' ) );

		$result = $transport->send_direct_otp( $configuration, '09121234567', '654321' );

		$this->assertInstanceOf( MeliPayamakTransportResult::class, $result );
		$this->assertSame( '123456', $result->receipt_id() );
	}

	public function test_pattern_operation_rejects_receipts_shorter_than_sixteen_digits(): void {
		$this->response_body = '123456';
		$transport            = new MeliPayamakRestOtpTransport();
		$configuration        = MeliPayamakProviderConfiguration::from_settings( $this->settings( 'pattern' ) );

		$result = $transport->send_pattern( $configuration, '09121234567', array( '654321' ) );

		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'melipayamak_provider_rejected', $result->get_error_code() );
	}

	public function test_pattern_error_codes_use_the_pattern_specific_mapping(): void {
		$this->response_body = '-5';
		$transport            = new MeliPayamakRestOtpTransport();
		$configuration        = MeliPayamakProviderConfiguration::from_settings( $this->settings( 'pattern' ) );

		$result = $transport->send_pattern( $configuration, '09121234567', array( '654321' ) );

		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'melipayamak_pattern_variables_mismatch', $result->get_error_code() );
	}

	public function test_json_return_value_receipt_is_accepted(): void {
		$this->response_body = '{"ReturnValue":"5084123456789012345"}';
		$transport            = new MeliPayamakRestOtpTransport();
		$configuration        = MeliPayamakProviderConfiguration::from_settings( $this->settings( 'direct_otp' ) );

		$result = $transport->send_direct_otp( $configuration, '09121234567', '654321' );
		$this->assertInstanceOf( MeliPayamakTransportResult::class, $result);
		$this->assertSame( '5084123456789012345', $result->receipt_id() );
	}

	public function test_json_status_error_is_mapped_before_receipt_validation(): void {
		$this->response_body = '{"Value":"2","RetStatus":2,"StrRetStatus":"Insufficient credit"}';
		$transport            = new MeliPayamakRestOtpTransport();
		$configuration        = MeliPayamakProviderConfiguration::from_settings( $this->settings( 'direct_otp' ) );

		$result = $transport->send_direct_otp( $configuration, '09121234567', '654321' );

		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'melipayamak_insufficient_credit', $result->get_error_code() );
		$this->assertStringNotContainsString( 'Insufficient credit', $result->get_error_message() );
	}

	public function test_network_failure_is_normalized_without_provider_details(): void {
		$this->http_error = true;
		$transport       = new MeliPayamakRestOtpTransport();
		$configuration   = MeliPayamakProviderConfiguration::from_settings( $this->settings( 'direct_otp' ) );

		$result = $transport->send_direct_otp( $configuration, '09121234567', '654321' );

		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'melipayamak_transport_failed', $result->get_error_code() );
		$this->assertStringNotContainsString( 'Simulated network failure', $result->get_error_message() );
	}

	public function test_malformed_provider_response_is_rejected(): void {
		$this->response_body = 'not-a-receipt';
		$transport            = new MeliPayamakRestOtpTransport();
		$configuration        = MeliPayamakProviderConfiguration::from_settings( $this->settings( 'direct_otp' ) );

		$result = $transport->send_direct_otp( $configuration, '09121234567', '654321' );

		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'melipayamak_response_invalid', $result->get_error_code() );
	}

	public function test_non_success_http_status_is_rejected(): void {
		$this->response_code = 500;
		$transport           = new MeliPayamakRestOtpTransport();
		$configuration       = MeliPayamakProviderConfiguration::from_settings( $this->settings( 'direct_otp' ) );

		$this->assertInstanceOf( WP_Error::class, $transport->send_direct_otp( $configuration, '09121234567', '654321' ) );
	}

	private function settings( string $delivery_method ): array {
		$settings = Settings::defaults();
		$settings['credentials'] = array(
			'auth_model'        => 'legacy_webservice',
			'legacy_webservice' => array(
				'username' => 'test-user',
				'password' => 'test-api-key',
			),
		);
		$settings['provider'] = array(
			'delivery_method'   => $delivery_method,
			'pattern_body_id'   => 'pattern' === $delivery_method ? 123 : 0,
			'pattern_variant'   => 'base_number',
			'pattern_variables' => array(
				array( 'type' => 'otp', 'value' => '' ),
			),
		);
		$settings['otp']['sender_line'] = '50004001';

		return $settings;
	}
}
