<?php
/**
 * Tests the MeliPayamak Voice OTP SOAP transport and sender-mode integration.
 *
 * @package MelipayamakOTP
 */
declare(strict_types=1);

namespace Melipayamak\Otp\Tests;

use Melipayamak\Otp\Admin\Settings;
use Melipayamak\Otp\Provider\MeliPayamakOtpDeliveryGateway;
use Melipayamak\Otp\Provider\MeliPayamakOtpTransport;
use Melipayamak\Otp\Provider\MeliPayamakProviderConfiguration;
use Melipayamak\Otp\Provider\MeliPayamakRecipientFormatter;
use Melipayamak\Otp\Provider\MeliPayamakSoapVoiceOtpTransport;
use Melipayamak\Otp\Provider\MeliPayamakTransportResult;
use Melipayamak\Otp\Provider\MeliPayamakVoiceOtpTransport;
use PHPUnit\Framework\TestCase;
use WP_Error;

final class MeliPayamakVoiceOtpTransportTest extends TestCase {

	private $request_url = '';
	private $request_args = array();
	private $response_body = '';
	private $response_code = 200;
	private $http_error = false;

	protected function setUp(): void {
		$this->response_body = $this->success_response( '5084123456789012345' );
		add_filter( 'pre_http_request', array( $this, 'intercept_http_request' ), 10, 3 );
	}

	protected function tearDown(): void {
		remove_filter( 'pre_http_request', array( $this, 'intercept_http_request' ), 10 );
	}

	/**
	 * Intercept requests so automated tests never contact the provider.
	 *
	 * @param false|array|WP_Error $preempt Existing preempted response.
	 * @param array $args HTTP arguments.
	 * @param string $url Request URL.
	 * @return array|WP_Error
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
			'response' => array( 'code' => $this->response_code, 'message' => 'OK' ),
			'cookies'  => array(),
			'filename' => null,
		);
	}

	public function test_voice_uses_soap_operation_and_four_documented_arguments(): void {
		$result = ( new MeliPayamakSoapVoiceOtpTransport() )->send_voice_otp(
			$this->voice_configuration(),
			'09121234567',
			'654321'
		);
		$this->assertInstanceOf( MeliPayamakTransportResult::class, $result );
		$this->assertSame( '5084123456789012345', $result->receipt_id() );
		$this->assertSame( 'https://api.payamak-panel.com/post/Voice.asmx', $this->request_url );
		$this->assertTrue( $this->request_args['sslverify'] );
		$this->assertSame( 0, $this->request_args['redirection'] );
		$this->assertSame( 'text/xml; charset=utf-8', $this->request_args['headers']['Content-Type'] );
		$this->assertSame( '"http://tempuri.org/SendVoiceOtp"', $this->request_args['headers']['SOAPAction'] );
		$this->assertStringContainsString( '<SendVoiceOtp xmlns="http://tempuri.org/">', $this->request_args['body'] );
		$this->assertStringContainsString( '<username>test-user</username>', $this->request_args['body'] );
		$this->assertStringContainsString( '<password>test-api-key</password>', $this->request_args['body'] );
		$this->assertStringContainsString( '<to>09121234567</to>', $this->request_args['body'] );
		$this->assertStringContainsString( '<code>654321</code>', $this->request_args['body'] );
		$this->assertStringNotContainsString( '<from>', $this->request_args['body'] );
	}

	public function test_voice_configuration_fails_closed_without_legacy_credentials(): void {
		$settings = Settings::defaults();
		$settings['otp']['sender_mode'] = 'voice';
		$this->assertNull( MeliPayamakProviderConfiguration::from_settings( $settings ) );
	}

	public function test_voice_xml_escapes_values(): void {
		( new MeliPayamakSoapVoiceOtpTransport() )->send_voice_otp(
			$this->voice_configuration(),
			'09121234567',
			'654&321'
		);
		$this->assertStringContainsString( '<code>654&amp;321</code>', $this->request_args['body'] );
	}

	public function test_known_provider_error_is_rejected_without_leaking_response(): void {
		$this->response_body = $this->success_response( '2' );
		$result = ( new MeliPayamakSoapVoiceOtpTransport() )->send_voice_otp(
			$this->voice_configuration(),
			'09121234567',
			'654321'
		);
		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'melipayamak_insufficient_credit', $result->get_error_code() );
		$this->assertStringNotContainsString( 'test-api-key', $result->get_error_message() );
	}

	public function test_malformed_unknown_and_soap_fault_responses_are_indeterminate(): void {
		$transport = new MeliPayamakSoapVoiceOtpTransport();
		foreach (
			array(
				'<soap:Envelope><soap:Body><unexpected>accepted</unexpected></soap:Body></soap:Envelope>',
				$this->success_response( '123456' ),
				'<soap:Envelope><soap:Body><soap:Fault><faultstring>internal</faultstring></soap:Fault></soap:Body></soap:Envelope>',
			) as $response
		) {
			$this->response_body = $response;
			$result = $transport->send_voice_otp( $this->voice_configuration(), '09121234567', '654321' );
			$this->assertInstanceOf( WP_Error::class, $result );
			$this->assertSame( 'melipayamak_response_invalid', $result->get_error_code() );
		}
	}

	public function test_transport_failure_and_http_failure_are_indeterminate(): void {
		$transport = new MeliPayamakSoapVoiceOtpTransport();
		$this->http_error = true;
		$result = $transport->send_voice_otp( $this->voice_configuration(), '09121234567', '654321' );
		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'melipayamak_transport_failed', $result->get_error_code() );

		$this->http_error = false;
		$this->response_code = 502;
		$result = $transport->send_voice_otp( $this->voice_configuration(), '09121234567', '654321' );
		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'melipayamak_http_failed', $result->get_error_code() );
	}

	public function test_gateway_dispatches_voice_through_shared_delivery_contract(): void {
		$voice = new MeliPayamakVoiceTransportFixture();
		$gateway = new MeliPayamakOtpDeliveryGateway(
			$this->voice_configuration(),
			new MeliPayamakUnusedSmsTransportFixture(),
			new MeliPayamakRecipientFormatter(),
			null,
			$voice
		);
		$result = $gateway->deliver( '+989121234567', '654321' );
		$this->assertTrue( $result->is_accepted() );
		$this->assertSame( '09121234567', $voice->destination );
		$this->assertSame( '654321', $voice->code );
	}

	public function test_gateway_preserves_ambiguous_voice_transport_failure_as_indeterminate(): void {
		$gateway = new MeliPayamakOtpDeliveryGateway(
			$this->voice_configuration(),
			new MeliPayamakUnusedSmsTransportFixture(),
			new MeliPayamakRecipientFormatter(),
			null,
			new MeliPayamakVoiceFailureTransportFixture()
		);
		$result = $gateway->deliver( '+989121234567', '654321' );
		$this->assertTrue( $result->is_indeterminate() );
		$this->assertSame( 'melipayamak_transport_failed', $result->reason_code() );
	}

	private function voice_configuration(): MeliPayamakProviderConfiguration {
		$settings = Settings::defaults();
		$settings['delivery']['channels']['voice']['enabled'] = true;
		$settings['delivery']['default_channel'] = 'voice';
		$settings['credentials'] = array(
			'auth_model' => 'legacy_webservice',
			'legacy_webservice' => array( 'username' => 'test-user', 'password' => 'test-api-key' ),
		);
		$settings['otp']['sender_mode'] = 'voice';
		$settings['otp']['sender_line'] = '';
		$configuration = MeliPayamakProviderConfiguration::from_settings( $settings );
		$this->assertInstanceOf( MeliPayamakProviderConfiguration::class, $configuration );
		return $configuration;
	}

	private function success_response( string $result ): string {
		return '<?xml version="1.0" encoding="utf-8"?>'
			. '<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">'
			. '<soap:Body><SendVoiceOtpResponse xmlns="http://tempuri.org/">'
			. '<SendVoiceOtpResult>' . $result . '</SendVoiceOtpResult>'
			. '</SendVoiceOtpResponse></soap:Body></soap:Envelope>';
	}
}

final class MeliPayamakVoiceTransportFixture implements MeliPayamakVoiceOtpTransport {
	public $destination;
	public $code;

	public function send_voice_otp( MeliPayamakProviderConfiguration $configuration, string $destination, string $code ) {
		$this->destination = $destination;
		$this->code = $code;
		return new MeliPayamakTransportResult( '5084123456789012345' );
	}
}

final class MeliPayamakUnusedSmsTransportFixture implements MeliPayamakOtpTransport {
	public function send_custom_sms( MeliPayamakProviderConfiguration $configuration, string $destination, string $text ) {
		return new WP_Error( 'unexpected_sms_operation', 'Unexpected SMS operation.' );
	}

	public function send_direct_otp( MeliPayamakProviderConfiguration $configuration, string $destination, string $code ) {
		return new WP_Error( 'unexpected_sms_operation', 'Unexpected SMS operation.' );
	}
	public function send_smart_sms(
		MeliPayamakProviderConfiguration $configuration,
		string $destination,
		string $text,
		string $from,
		string $from_support_one,
		string $from_support_two
	) {
		return new WP_Error( 'unexpected_sms_operation', 'Unexpected SMS operation.' );
	}
	public function send_pattern(
		MeliPayamakProviderConfiguration $configuration,
		string $destination,
		array $ordered_variables
	) {
		return new WP_Error( 'unexpected_sms_operation', 'Unexpected SMS operation.' );
	}
}

final class MeliPayamakVoiceFailureTransportFixture implements MeliPayamakVoiceOtpTransport {
	public function send_voice_otp( MeliPayamakProviderConfiguration $configuration, string $destination, string $code ) {
		return new WP_Error( 'melipayamak_transport_failed', 'Transport unavailable.' );
	}
}
