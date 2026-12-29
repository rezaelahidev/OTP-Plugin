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

	protected function setUp(): void {
		melipayamak_otp_test_reset_state();
		$this->request_url  = '';
		$this->request_args = array();
		$GLOBALS['otp_test_http_response_body'] = '{"Value":"1234567890123456","RetStatus":1,"StrRetStatus":"Ok"}';
		$GLOBALS['otp_test_http_response_code'] = 200;
		$GLOBALS['otp_test_http_error']         = false;

		add_filter( 'pre_http_request', array( $this, 'intercept_http_request' ), 10, 3 );
	}

	protected function tearDown(): void {
		remove_filter( 'pre_http_request', array( $this, 'intercept_http_request' ), 10 );
		unset( $GLOBALS['otp_test_http_response_body'], $GLOBALS['otp_test_http_response_code'], $GLOBALS['otp_test_http_error'] );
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

		if ( ! empty( $GLOBALS['otp_test_http_error'] ) ) {
			return new WP_Error( 'http_request_failed', 'Simulated network failure.' );
		}

		return array(
			'headers'  => array(),
			'body'     => $GLOBALS['otp_test_http_response_body'],
			'response' => array(
				'code'    => $GLOBALS['otp_test_http_response_code'],
				'message' => 'OK',
			),
			'cookies'  => array(),
			'filename' => null,
		);
	}

	public function test_direct_otp_uses_fixed_https_endpoint_and_json_parameters(): void {
		$transport     = new MeliPayamakRestOtpTransport();
		$configuration = MeliPayamakProviderConfiguration::from_settings( $this->settings( 'direct_otp' ) );

		$this->assertInstanceOf( MeliPayamakProviderConfiguration::class, $configuration );
		$result = $transport->send_direct_otp( $configuration, '09121234567', '654321' );
		$this->assertInstanceOf( MeliPayamakTransportResult::class, $result );
		$this->assertSame( '1234567890123456', $result->receipt_id() );
		$this->assertSame( 'https://rest.payamak-panel.com/api/SendSMS/SendOTP', $this->request_url );
		$this->assertTrue( $this->request_args['sslverify'] );
		$this->assertSame( 'application/json; charset=utf-8', $this->request_args['headers']['Content-Type'] );
		$this->assertSame( array(
			'username' => 'test-user',
			'password' => 'test-api-key',
			'from'     => '50004001',
			'to'       => '09121234567',
			'code'     => '654321',
		), json_decode( $this->request_args['body'], true ) );
		$this->assertSame( 0, $this->request_args['redirection'] );
	}

	public function test_custom_sms_uses_rest_send_operation_with_complete_text(): void {
		$transport = new MeliPayamakRestOtpTransport();
		$configuration = MeliPayamakProviderConfiguration::from_settings( $this->settings( 'specific' ) );
		$this->assertInstanceOf( MeliPayamakProviderConfiguration::class, $configuration );
		$result = $transport->send_custom_sms( $configuration, '09121234567', 'Your code is 654321' );
		$this->assertInstanceOf( MeliPayamakTransportResult::class, $result );
		$this->assertSame( 'https://rest.payamak-panel.com/api/SendSMS/SendSMS', $this->request_url );
		$this->assertSame( 'application/x-www-form-urlencoded; charset=utf-8', $this->request_args['headers']['Content-Type'] );
		parse_str( $this->request_args['body'], $body );
		$this->assertSame( array(
			'username' => 'test-user',
			'password' => 'test-api-key',
			'from' => '50004001',
			'to' => '09121234567',
			'text' => 'Your code is 654321',
			'isFlash' => '0',
		), $body );
	}

	public function test_smart_sms_uses_official_form_encoded_rest_operation_and_sender_order(): void {
		$transport     = new MeliPayamakRestOtpTransport();
		$configuration = MeliPayamakProviderConfiguration::from_settings( $this->settings( 'smart' ) );

		$this->assertInstanceOf( MeliPayamakProviderConfiguration::class, $configuration );
		$result = $transport->send_smart_sms(
			$configuration,
			'09121234567',
			'654321',
			'50004001',
			'50004002',
			'50004003'
		);

		$this->assertInstanceOf( MeliPayamakTransportResult::class, $result );
		$this->assertSame( '1234567890123456', $result->receipt_id() );
		$this->assertSame( 'https://rest.payamak-panel.com/api/Smartsms/Send', $this->request_url );
		$this->assertTrue( $this->request_args['sslverify'] );
		$this->assertSame( 0, $this->request_args['redirection'] );
		$this->assertSame(
			'application/x-www-form-urlencoded; charset=utf-8',
			$this->request_args['headers']['Content-Type']
		);

		parse_str( $this->request_args['body'], $body );
		$this->assertSame(
			array(
				'username'       => 'test-user',
				'password'       => 'test-api-key',
				'to'             => '09121234567',
				'text'           => '654321',
				'from'           => '50004001',
				'fromSupportOne' => '50004002',
				'fromSupportTwo' => '50004003',
			),
			$body
		);
	}

	public function test_smart_sms_provider_rejection_is_normalized_without_exposing_response(): void {
		$this->set_response_body( '{"Value":"2","RetStatus":2,"StrRetStatus":"Insufficient credit"}' );
		$transport            = new MeliPayamakRestOtpTransport();
		$configuration        = MeliPayamakProviderConfiguration::from_settings( $this->settings( 'smart' ) );

		$result = $transport->send_smart_sms( $configuration, '09121234567', '654321', '50004001', '', '' );

		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'melipayamak_insufficient_credit', $result->get_error_code() );
		$this->assertStringNotContainsString( 'test-api-key', $result->get_error_message() );
		$this->assertStringNotContainsString( 'Insufficient credit', $result->get_error_message() );
	}

	public function test_smart_sms_malformed_response_is_rejected_as_indeterminate(): void {
		$this->set_response_body( 'not-json' );
		$transport            = new MeliPayamakRestOtpTransport();
		$configuration        = MeliPayamakProviderConfiguration::from_settings( $this->settings( 'smart' ) );

		$result = $transport->send_smart_sms( $configuration, '09121234567', '654321', '50004001', '', '' );

		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'melipayamak_response_invalid', $result->get_error_code() );
	}

	public function test_smart_sms_transport_failure_is_normalized_without_provider_details(): void {
		$this->set_http_error( true );
		$transport        = new MeliPayamakRestOtpTransport();
		$configuration    = MeliPayamakProviderConfiguration::from_settings( $this->settings( 'smart' ) );

		$result = $transport->send_smart_sms( $configuration, '09121234567', '654321', '50004001', '', '' );

		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'melipayamak_transport_failed', $result->get_error_code() );
		$this->assertStringNotContainsString( 'Simulated network failure', $result->get_error_message() );
	}

	public function test_pattern_uses_rest_operation_and_semicolon_serializes_variable_order(): void {
		$transport     = new MeliPayamakRestOtpTransport();
		$configuration = MeliPayamakProviderConfiguration::from_settings( $this->settings( 'pattern' ) );

		$this->assertInstanceOf( MeliPayamakProviderConfiguration::class, $configuration );
		$result = $transport->send_pattern( $configuration, '09121234567', array( 'Store', '654321' ) );
		$this->assertInstanceOf( MeliPayamakTransportResult::class, $result );
		$this->assertSame( '1234567890123456', $result->receipt_id() );
		$this->assertSame( 'https://rest.payamak-panel.com/api/SendSMS/BaseServiceNumber', $this->request_url );
		$this->assertSame( 'application/json; charset=utf-8', $this->request_args['headers']['Content-Type'] );
		$this->assertSame(
			array(
				'username' => 'test-user',
				'password' => 'test-api-key',
				'text'     => 'Store;654321',
				'to'       => '09121234567',
				'bodyId'   => 123,
			),
			json_decode( $this->request_args['body'], true )
		);
	}

	public function test_provider_error_code_is_normalized_without_exposing_response(): void {
		$this->set_response_body( '{"Value":"2","RetStatus":2,"StrRetStatus":"Insufficient credit"}' );
		$transport            = new MeliPayamakRestOtpTransport();
		$configuration        = MeliPayamakProviderConfiguration::from_settings( $this->settings( 'direct_otp' ) );

		$result = $transport->send_direct_otp( $configuration, '09121234567', '654321' );

		$this->assertTrue( $GLOBALS['otp_test_http_stub_called'] ?? false, 'The isolated HTTP stub must handle provider requests.' );
		$this->assertSame( '{"Value":"2","RetStatus":2,"StrRetStatus":"Insufficient credit"}', $GLOBALS['otp_test_http_last_retrieved_body'] ?? null );
		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'melipayamak_insufficient_credit', $result->get_error_code() );
		$this->assertStringNotContainsString( 'test-api-key', $result->get_error_message() );
	}

	public function test_direct_otp_accepts_a_short_numeric_record_id_with_documented_success_status(): void {
		$this->set_response_body( '{"Value":"123456","RetStatus":1,"StrRetStatus":"Ok"}' );
		$transport            = new MeliPayamakRestOtpTransport();
		$configuration        = MeliPayamakProviderConfiguration::from_settings( $this->settings( 'direct_otp' ) );

		$result = $transport->send_direct_otp( $configuration, '09121234567', '654321' );

		$this->assertInstanceOf( MeliPayamakTransportResult::class, $result );
		$this->assertSame( '123456', $result->receipt_id() );
	}

	public function test_pattern_operation_rejects_receipts_shorter_than_sixteen_digits(): void {
		$this->set_response_body( '{"Value":"123456","RetStatus":1,"StrRetStatus":"Ok"}' );
		$transport            = new MeliPayamakRestOtpTransport();
		$configuration        = MeliPayamakProviderConfiguration::from_settings( $this->settings( 'pattern' ) );

		$result = $transport->send_pattern( $configuration, '09121234567', array( '654321' ) );

		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'melipayamak_provider_rejected', $result->get_error_code() );
	}

	public function test_pattern_error_codes_use_the_pattern_specific_mapping(): void {
		$this->set_response_body( '{"Value":"-5","RetStatus":35,"StrRetStatus":"InvalidData"}' );
		$transport            = new MeliPayamakRestOtpTransport();
		$configuration        = MeliPayamakProviderConfiguration::from_settings( $this->settings( 'pattern' ) );

		$result = $transport->send_pattern( $configuration, '09121234567', array( '654321' ) );

		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'melipayamak_pattern_variables_mismatch', $result->get_error_code() );
	}

	public function test_official_json_response_envelope_is_accepted(): void {
		$this->set_response_body( '{"Value":"5084123456789012345","RetStatus":1,"StrRetStatus":"Ok"}' );
		$transport            = new MeliPayamakRestOtpTransport();
		$configuration        = MeliPayamakProviderConfiguration::from_settings( $this->settings( 'direct_otp' ) );

		$result = $transport->send_direct_otp( $configuration, '09121234567', '654321' );
		$this->assertInstanceOf( MeliPayamakTransportResult::class, $result);
		$this->assertSame( '5084123456789012345', $result->receipt_id() );
	}

	public function test_json_status_error_is_mapped_before_receipt_validation(): void {
		$this->set_response_body( '{"Value":"2","RetStatus":2,"StrRetStatus":"Insufficient credit"}' );
		$transport            = new MeliPayamakRestOtpTransport();
		$configuration        = MeliPayamakProviderConfiguration::from_settings( $this->settings( 'direct_otp' ) );

		$result = $transport->send_direct_otp( $configuration, '09121234567', '654321' );

		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'melipayamak_insufficient_credit', $result->get_error_code() );
		$this->assertStringNotContainsString( 'Insufficient credit', $result->get_error_message() );
	}

	public function test_direct_code_six_uses_direct_method_error_mapping(): void {
		$this->set_response_body( '{"Value":"6","RetStatus":35,"StrRetStatus":"InvalidData"}' );
		$transport            = new MeliPayamakRestOtpTransport();
		$configuration        = MeliPayamakProviderConfiguration::from_settings( $this->settings( 'direct_otp' ) );

		$result = $transport->send_direct_otp( $configuration, '09121234567', '654321' );

		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'melipayamak_sender_not_allowed_or_provider_updating', $result->get_error_code() );
	}

	public function test_pattern_code_six_uses_pattern_method_error_mapping(): void {
		$this->set_response_body( '{"Value":"6","RetStatus":35,"StrRetStatus":"InvalidData"}' );
		$transport            = new MeliPayamakRestOtpTransport();
		$configuration        = MeliPayamakProviderConfiguration::from_settings( $this->settings( 'pattern' ) );

		$result = $transport->send_pattern( $configuration, '09121234567', array( '654321' ) );

		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'melipayamak_provider_maintenance', $result->get_error_code() );
	}

	public function test_missing_ret_status_is_rejected_even_when_value_looks_like_a_receipt(): void {
		$this->set_response_body( '{"Value":"1234567890123456"}' );
		$transport            = new MeliPayamakRestOtpTransport();
		$configuration        = MeliPayamakProviderConfiguration::from_settings( $this->settings( 'direct_otp' ) );

		$result = $transport->send_direct_otp( $configuration, '09121234567', '654321' );

		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'melipayamak_response_invalid', $result->get_error_code() );
	}

	public function test_network_failure_is_normalized_without_provider_details(): void {
		$this->set_http_error( true );
		$transport       = new MeliPayamakRestOtpTransport();
		$configuration   = MeliPayamakProviderConfiguration::from_settings( $this->settings( 'direct_otp' ) );

		$result = $transport->send_direct_otp( $configuration, '09121234567', '654321' );

		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'melipayamak_transport_failed', $result->get_error_code() );
		$this->assertStringNotContainsString( 'Simulated network failure', $result->get_error_message() );
	}

	public function test_malformed_provider_response_is_rejected(): void {
		$this->set_response_body( 'not-a-receipt' );
		$transport            = new MeliPayamakRestOtpTransport();
		$configuration        = MeliPayamakProviderConfiguration::from_settings( $this->settings( 'direct_otp' ) );

		$result = $transport->send_direct_otp( $configuration, '09121234567', '654321' );

		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'melipayamak_response_invalid', $result->get_error_code() );
	}

	public function test_non_success_http_status_is_rejected(): void {
		$this->set_response_code( 500 );
		$transport           = new MeliPayamakRestOtpTransport();
		$configuration       = MeliPayamakProviderConfiguration::from_settings( $this->settings( 'direct_otp' ) );

		$this->assertInstanceOf( WP_Error::class, $transport->send_direct_otp( $configuration, '09121234567', '654321' ) );
	}

	private function set_response_body( string $body ): void {
		$GLOBALS['otp_test_http_response_body'] = $body;
	}

	private function set_response_code( int $code ): void {
		$GLOBALS['otp_test_http_response_code'] = $code;
	}

	private function set_http_error( bool $enabled ): void {
		$GLOBALS['otp_test_http_error'] = $enabled;
	}

	private function settings( string $delivery_method ): array {
		$settings = Settings::defaults();
		$settings['delivery']['channels']['sms']['enabled'] = true;
		$settings['delivery']['default_channel'] = 'sms';
		$settings['credentials'] = array(
			'auth_model'        => 'legacy_webservice',
			'legacy_webservice' => array(
				'username' => 'test-user',
				'password' => 'test-api-key',
			),
		);
		$settings['otp']['sender_mode'] = 'pattern' === $delivery_method
			? 'service'
			: ( 'smart' === $delivery_method ? 'smart' : ( 'specific' === $delivery_method ? 'specific' : 'default' ) );
		$settings['otp']['smart_backup_lines'] = array( '50004001', '50004002', '50004003' );
		$settings['provider'] = array(
			'pattern_body_id'   => 'pattern' === $delivery_method ? 123 : 0,
			'pattern_variant'   => 'base_number',
			'pattern_variables' => array(
				array( 'type' => 'otp', 'value' => '' ),
			),
		);
		$settings['otp']['sender_line'] = '50004001';
		$settings['otp']['custom_message'] = 'Your code is {{otp}}';

		return $settings;
	}
}
