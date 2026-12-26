<?php
/**
 * Tests MeliPayamak provider configuration and delivery routing.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Tests;

use Melipayamak\Otp\Authentication\OtpDeliveryResult;
use Melipayamak\Otp\Provider\MeliPayamakOtpDeliveryGateway;
use Melipayamak\Otp\Provider\MeliPayamakOtpTransport;
use Melipayamak\Otp\Provider\MeliPayamakProviderConfiguration;
use Melipayamak\Otp\Provider\MeliPayamakRecipientFormatter;
use Melipayamak\Otp\Provider\MeliPayamakTransportResult;
use PHPUnit\Framework\TestCase;
use WP_Error;

final class MeliPayamakProviderConfigurationTest extends TestCase {

	public function test_configuration_fails_closed_without_selected_legacy_profile(): void {
		$settings = $this->valid_direct_settings();
		$settings['credentials']['auth_model'] = 'console_rest_auth_token';

		$this->assertNull( MeliPayamakProviderConfiguration::from_settings( $settings ) );
	}

	public function test_default_configuration_requires_credentials_and_sender(): void {
		$settings = $this->valid_direct_settings();
		unset( $settings['credentials']['legacy_webservice']['password'] );

		$this->assertNull( MeliPayamakProviderConfiguration::from_settings( $settings ) );

		$settings = $this->valid_direct_settings();
		$settings['otp']['sender_line'] = '';

		$this->assertNull( MeliPayamakProviderConfiguration::from_settings( $settings ) );
	}

	public function test_specific_custom_sms_configuration_requires_sender_and_otp_placeholder(): void {
		$settings = $this->valid_direct_settings();
		$settings['otp']['sender_mode'] = 'specific';
		$settings['otp']['custom_message'] = "Your code is {{otp}}\\nThanks";
		$configuration = MeliPayamakProviderConfiguration::from_settings( $settings );
		$this->assertInstanceOf( MeliPayamakProviderConfiguration::class, $configuration );
		$this->assertSame( 'custom_sms', $configuration->mode() );
		$this->assertSame( $settings['otp']['custom_message'], $configuration->custom_message() );

		$settings['otp']['custom_message'] = 'Missing token';
		$this->assertNull( MeliPayamakProviderConfiguration::from_settings( $settings ) );
	}

	public function test_pattern_configuration_does_not_require_a_sender_line(): void {
		$settings = $this->valid_direct_settings();
		$settings['otp']['sender_line'] = '';
		$settings['otp']['sender_mode'] = 'service';
		$settings['provider'] = array(
			'pattern_body_id'   => 123,
			'pattern_variant'   => 'base_number',
			'pattern_variables' => array(
				array( 'type' => 'otp', 'value' => '' ),
			),
		);

		$configuration = MeliPayamakProviderConfiguration::from_settings( $settings );

		$this->assertInstanceOf( MeliPayamakProviderConfiguration::class, $configuration );
		$this->assertSame( '', $configuration->sender() );
	}

	public function test_pattern_configuration_requires_an_otp_placeholder_and_allows_repeats(): void {
		$settings = $this->valid_direct_settings();
		$settings['otp']['sender_mode'] = 'service';
		$settings['provider'] = array(
			'pattern_body_id'    => 123,
			'pattern_variant'    => 'base_number',
			'pattern_variables'  => array(
				array( 'type' => 'text', 'value' => 'Store' ),
			),
		);

		$this->assertNull( MeliPayamakProviderConfiguration::from_settings( $settings ) );

		$settings['provider']['pattern_variables'][] = array( 'type' => 'otp', 'value' => '' );
		$this->assertInstanceOf(
			MeliPayamakProviderConfiguration::class,
			MeliPayamakProviderConfiguration::from_settings( $settings )
		);

		$settings['provider']['pattern_variables'][1]['value'] = 'not-empty';
		$this->assertNull( MeliPayamakProviderConfiguration::from_settings( $settings ) );
		$settings['provider']['pattern_variables'][1]['value'] = '';

		$settings['provider']['pattern_variables'][] = array( 'type' => 'otp', 'value' => '' );
		$this->assertInstanceOf(
			MeliPayamakProviderConfiguration::class,
			MeliPayamakProviderConfiguration::from_settings( $settings )
		);
	}

	public function test_pattern_configuration_rejects_semicolons_in_fixed_values(): void {
		$settings = $this->valid_direct_settings();
		$settings['otp']['sender_mode'] = 'service';
		$settings['provider'] = array(
			'pattern_body_id'   => 123,
			'pattern_variant'   => 'base_number4',
			'pattern_variables' => array(
				array( 'type' => 'text', 'value' => 'Store;reference' ),
				array( 'type' => 'otp', 'value' => '' ),
			),
		);

		$this->assertNull( MeliPayamakProviderConfiguration::from_settings( $settings ) );
	}

	public function test_unconfigured_sender_mode_fails_closed_without_provider_transport(): void {
		foreach ( array( 'unconfigured' ) as $sender_mode ) {
			$settings = $this->valid_direct_settings();
			$settings['otp']['sender_mode'] = $sender_mode;

			$this->assertNull( MeliPayamakProviderConfiguration::from_settings( $settings ) );
		}
	}

	public function test_schema_v4_default_channel_resolves_voice_without_an_sms_sender_mode(): void {
		$settings = $this->valid_direct_settings();
		$settings['otp']['sender_mode'] = 'unconfigured';
		$settings['otp']['sender_line'] = '';
		$settings['delivery'] = array(
			'channels' => array(
				'sms'   => array( 'enabled' => false ),
				'voice' => array( 'enabled' => true ),
			),
			'default_channel' => 'voice',
		);

		$configuration = MeliPayamakProviderConfiguration::from_settings( $settings );

		$this->assertInstanceOf( MeliPayamakProviderConfiguration::class, $configuration );
		$this->assertSame( 'voice', $configuration->mode() );
	}

	public function test_schema_v4_disabled_default_channel_fails_closed(): void {
		$settings = $this->valid_direct_settings();
		$settings['delivery'] = array(
			'channels' => array(
				'sms'   => array( 'enabled' => false ),
				'voice' => array( 'enabled' => false ),
			),
			'default_channel' => '',
		);

		$this->assertNull( MeliPayamakProviderConfiguration::from_settings( $settings ) );
	}

	public function test_voice_configuration_requires_credentials_but_not_a_sender_line(): void {
		$settings = $this->valid_direct_settings();
		$settings['otp']['sender_mode'] = 'voice';
		$settings['otp']['sender_line'] = '';

		$configuration = MeliPayamakProviderConfiguration::from_settings( $settings );

		$this->assertInstanceOf( MeliPayamakProviderConfiguration::class, $configuration );
		$this->assertSame( 'voice', $configuration->mode() );
		$this->assertSame( '', $configuration->sender() );
	}

	public function test_smart_configuration_requires_a_primary_sender_and_preserves_fallback_order(): void {
		$settings = $this->valid_direct_settings();
		$settings['otp']['sender_mode'] = 'smart';
		$settings['otp']['smart_backup_lines'] = array( '', '50004002', '50004003' );

		$this->assertNull( MeliPayamakProviderConfiguration::from_settings( $settings ) );

		$settings['otp']['smart_backup_lines'] = array( str_repeat( '1', 33 ), '', '' );
		$this->assertNull( MeliPayamakProviderConfiguration::from_settings( $settings ) );

		$settings['otp']['smart_backup_lines'] = array( '50004001', '50004002', '50004003' );
		$settings['otp']['smart_backup_lines'][0] = '50004001';
		$configuration = MeliPayamakProviderConfiguration::from_settings( $settings );

		$this->assertInstanceOf( MeliPayamakProviderConfiguration::class, $configuration );
		$this->assertSame( 'smart', $configuration->mode() );
		$this->assertSame( array( '50004001', '50004002', '50004003' ), $configuration->smart_senders() );
	}

	public function test_gateway_routes_smart_mode_with_the_generated_code_and_ordered_sender_lines(): void {
		$settings = $this->valid_direct_settings();
		$settings['otp']['sender_mode'] = 'smart';
		$settings['otp']['smart_backup_lines'] = array( '50004001', '50004002', '50004003' );
		$configuration = MeliPayamakProviderConfiguration::from_settings( $settings );
		$this->assertInstanceOf( MeliPayamakProviderConfiguration::class, $configuration );

		$transport = new MeliPayamakProviderTransportFixture();
		$gateway   = new MeliPayamakOtpDeliveryGateway(
			$configuration,
			$transport,
			new MeliPayamakRecipientFormatter()
		);

		$result = $gateway->deliver( '+989121234567', '654321', true );

		$this->assertTrue( $result->is_accepted() );
		$this->assertSame( 'smart', $transport->method );
		$this->assertSame( '09121234567', $transport->destination );
		$this->assertSame(
			array( '654321', '50004001', '50004002', '50004003' ),
			$transport->variables
		);
	}

	public function test_gateway_routes_default_mode_to_direct_otp(): void {
		$settings = $this->valid_direct_settings();
		$configuration = MeliPayamakProviderConfiguration::from_settings( $settings );
		$this->assertInstanceOf( MeliPayamakProviderConfiguration::class, $configuration );
		$transport = new MeliPayamakProviderTransportFixture();
		$gateway = new MeliPayamakOtpDeliveryGateway( $configuration, $transport, new MeliPayamakRecipientFormatter() );
		$result = $gateway->deliver( '+989121234567', '654321' );
		$this->assertTrue( $result->is_accepted() );
		$this->assertSame( 'direct', $transport->method );
		$this->assertSame( '654321', $transport->code );
	}

	public function test_gateway_substitutes_otp_into_custom_sms_text(): void {
		$settings = $this->valid_direct_settings();
		$settings['otp']['sender_mode'] = 'specific';
		$settings['otp']['custom_message'] = "Code: {{otp}}\\nAgain: {{otp}}";
		$configuration = MeliPayamakProviderConfiguration::from_settings( $settings );
		$this->assertInstanceOf( MeliPayamakProviderConfiguration::class, $configuration );
		$transport = new MeliPayamakProviderTransportFixture();
		$gateway = new MeliPayamakOtpDeliveryGateway( $configuration, $transport, new MeliPayamakRecipientFormatter() );
		$result = $gateway->deliver( '+989121234567', '654321' );
		$this->assertTrue( $result->is_accepted() );
		$this->assertSame( array( "Code: 654321\\nAgain: 654321" ), $transport->variables );
	}

	public function test_gateway_routes_direct_otp_with_the_configured_sender_and_generated_code(): void {
		$settings = $this->valid_direct_settings();
		$configuration = MeliPayamakProviderConfiguration::from_settings( $settings );
		$this->assertInstanceOf( MeliPayamakProviderConfiguration::class, $configuration );

		$transport = new MeliPayamakProviderTransportFixture();
		$gateway   = new MeliPayamakOtpDeliveryGateway(
			$configuration,
			$transport,
			new MeliPayamakRecipientFormatter()
		);

		$result = $gateway->deliver( '+989121234567', '654321' );
		$this->assertInstanceOf( OtpDeliveryResult::class, $result );
		$this->assertTrue( $result->is_accepted() );
		$this->assertSame( 'direct', $transport->method );
		$this->assertSame( '09121234567', $transport->destination );
		$this->assertSame( '654321', $transport->code );
		$this->assertSame( '50004001', $transport->configuration->sender() );
	}

	public function test_gateway_resolves_allowlisted_wordpress_user_custom_and_site_values_in_order(): void {
		$user_id = wp_insert_user(
			array(
				'user_login'   => 'pattern_user_fixture',
				'user_pass'    => 'fixture-password',
				'user_email'   => 'pattern-user@example.test',
				'display_name' => 'Pattern; Customer',
			)
		);
		$this->assertIsInt( $user_id );
		update_user_meta( $user_id, 'melipayamak_otp_field_customer_code', 'VIP' );
		update_user_meta( $user_id, 'first_name', 'Ada' );

		$settings = $this->valid_direct_settings();
		$settings['otp']['sender_mode'] = 'service';
		$settings['provider'] = array(
			'pattern_body_id'   => 123,
			'pattern_variant'   => 'base_number2',
			'pattern_variables' => array(
				array( 'type' => 'user_login', 'value' => '' ),
				array( 'type' => 'user_login', 'value' => '' ),
				array( 'type' => 'user_display_name', 'value' => '' ),
				array( 'type' => 'user_custom_field', 'value' => 'customer_code' ),
				array( 'type' => 'user_first_name', 'value' => '' ),
				array( 'type' => 'site_name', 'value' => '' ),
				array( 'type' => 'otp', 'value' => '' ),
				array( 'type' => 'otp', 'value' => '' ),
			),
		);
		$settings['advanced'] = array(
			'custom_fields' => array(
				array(
					'label'    => 'Customer code',
					'key'      => 'customer_code',
					'type'     => 'text',
					'required' => false,
					'options'  => array(),
				),
			),
		);
		$configuration = MeliPayamakProviderConfiguration::from_settings( $settings );
		$this->assertInstanceOf( MeliPayamakProviderConfiguration::class, $configuration );

		$transport = new MeliPayamakProviderTransportFixture();
		$gateway   = new MeliPayamakOtpDeliveryGateway(
			$configuration,
			$transport,
			new MeliPayamakRecipientFormatter()
		);
		$result = $gateway->deliver( '+989121234567', '654321', false, $user_id );

		$this->assertInstanceOf( OtpDeliveryResult::class, $result );
		$this->assertTrue( $result->is_accepted() );
		$this->assertSame(
			array( 'pattern_user_fixture', 'pattern_user_fixture', 'Pattern Customer', 'VIP', 'Ada', get_bloginfo( 'name' ), '654321', '654321' ),
			$transport->variables
		);
		require_once ABSPATH . 'wp-admin/includes/user.php';
		wp_delete_user( $user_id );
	}

	public function test_gateway_keeps_user_variables_empty_without_a_verified_account(): void {
		$settings = $this->valid_direct_settings();
		$settings['otp']['sender_mode'] = 'service';
		$settings['provider'] = array(
			'pattern_body_id'   => 456,
			'pattern_variables' => array(
				array( 'type' => 'user_display_name', 'value' => '' ),
				array( 'type' => 'user_billing_company', 'value' => '' ),
				array( 'type' => 'user_custom_field', 'value' => 'customer_code' ),
				array( 'type' => 'user_nickname', 'value' => '' ),
				array( 'type' => 'site_name', 'value' => '' ),
				array( 'type' => 'otp', 'value' => '' ),
			),
		);
		$settings['advanced'] = array(
			'custom_fields' => array(
				array(
					'label'    => 'Customer code',
					'key'      => 'customer_code',
					'type'     => 'text',
					'required' => false,
					'options'  => array(),
				),
			),
		);
		$configuration = MeliPayamakProviderConfiguration::from_settings( $settings );
		$this->assertInstanceOf( MeliPayamakProviderConfiguration::class, $configuration );

		$transport = new MeliPayamakProviderTransportFixture();
		$gateway   = new MeliPayamakOtpDeliveryGateway(
			$configuration,
			$transport,
			new MeliPayamakRecipientFormatter()
		);
		$result = $gateway->deliver( '+989121234567', '123456' );

		$this->assertTrue( $result->is_accepted() );
		$this->assertSame(
			array( '-', '-', '-', '-', get_bloginfo( 'name' ), '123456' ),
			$transport->variables
		);
	}

	public function test_configuration_rejects_unregistered_custom_user_meta_keys(): void {
		$settings = $this->valid_direct_settings();
		$settings['otp']['sender_mode'] = 'service';
		$settings['provider'] = array(
			'pattern_body_id'   => 123,
			'pattern_variables' => array(
				array( 'type' => 'user_custom_field', 'value' => 'private_token' ),
				array( 'type' => 'otp', 'value' => '' ),
			),
		);
		$settings['advanced'] = array( 'custom_fields' => array() );

		$this->assertNull( MeliPayamakProviderConfiguration::from_settings( $settings ) );
	}

	public function test_gateway_keeps_provider_receipt_as_internal_metadata_only(): void {
		$configuration = MeliPayamakProviderConfiguration::from_settings( $this->valid_direct_settings() );
		$this->assertInstanceOf( MeliPayamakProviderConfiguration::class, $configuration );

		$gateway = new MeliPayamakOtpDeliveryGateway(
			$configuration,
			new MeliPayamakReceiptTransportFixture(),
			new MeliPayamakRecipientFormatter()
		);

		$result = $gateway->deliver( '+989121234567', '654321' );
		$this->assertInstanceOf( OtpDeliveryResult::class, $result );
		$this->assertTrue( $result->is_accepted() );
		$this->assertSame( '5084123456789012345', $result->receipt_id() );
	}

	public function test_gateway_preserves_ambiguous_transport_failure_as_indeterminate(): void {
		$configuration = MeliPayamakProviderConfiguration::from_settings( $this->valid_direct_settings() );
		$this->assertInstanceOf( MeliPayamakProviderConfiguration::class, $configuration );

		$gateway = new MeliPayamakOtpDeliveryGateway(
			$configuration,
			new MeliPayamakIndeterminateTransportFixture(),
			new MeliPayamakRecipientFormatter()
		);

		$result = $gateway->deliver( '+989121234567', '654321' );

		$this->assertInstanceOf( OtpDeliveryResult::class, $result );
		$this->assertTrue( $result->is_indeterminate() );
		$this->assertSame( 'melipayamak_transport_failed', $result->reason_code() );
	}

	public function test_gateway_rejects_non_iranian_recipient_formats_without_calling_transport(): void {
		$settings = $this->valid_direct_settings();
		$configuration = MeliPayamakProviderConfiguration::from_settings( $settings );
		$this->assertInstanceOf( MeliPayamakProviderConfiguration::class, $configuration );

		$transport = new MeliPayamakProviderTransportFixture();
		$gateway   = new MeliPayamakOtpDeliveryGateway(
			$configuration,
			$transport,
			new MeliPayamakRecipientFormatter()
		);

		$result = $gateway->deliver( '+14155550123', '654321' );

		$this->assertInstanceOf( OtpDeliveryResult::class, $result );
		$this->assertTrue( $result->is_rejected() );
		$this->assertSame( 'melipayamak_recipient_unsupported', $result->reason_code() );
		$this->assertNull( $transport->method );
	}

	public function test_gateway_substitutes_generated_otp_without_reordering_pattern_variables(): void {
		$settings = $this->valid_direct_settings();
		$settings['otp']['sender_mode'] = 'service';
		$settings['provider'] = array(
			'pattern_body_id'   => 123,
			'pattern_variant'   => 'base_number',
			'pattern_variables' => array(
				array( 'type' => 'text', 'value' => 'Store' ),
				array( 'type' => 'otp', 'value' => '' ),
				array( 'type' => 'text', 'value' => 'Order' ),
			),
		);
		$configuration = MeliPayamakProviderConfiguration::from_settings( $settings );
		$this->assertInstanceOf( MeliPayamakProviderConfiguration::class, $configuration );

		$transport = new MeliPayamakProviderTransportFixture();
		$gateway   = new MeliPayamakOtpDeliveryGateway(
			$configuration,
			$transport,
			new MeliPayamakRecipientFormatter()
		);

		$result = $gateway->deliver( '+989121234567', '654321' );
		$this->assertInstanceOf( OtpDeliveryResult::class, $result );
		$this->assertTrue( $result->is_accepted() );
		$this->assertSame( array( 'Store', '654321', 'Order' ), $transport->variables );
		$this->assertSame( '09121234567', $transport->destination );
	}

	public function test_gateway_concatenates_ordered_parts_into_one_argument_and_reuses_the_same_otp(): void {
		$settings = $this->valid_direct_settings();
		$settings['otp']['sender_mode'] = 'service';
		$settings['provider'] = array(
			'pattern_body_id' => 321,
			'pattern_variables' => array(
				array(
					'parts' => array(
						array( 'type' => 'text', 'value' => 'Hello' ),
						array( 'type' => 'user_login', 'value' => '' ),
					),
				),
				array(
					'parts' => array(
						array( 'type' => 'text', 'value' => '/account/?tab=profile' ),
						array( 'type' => 'otp', 'value' => '' ),
						array( 'type' => 'otp', 'value' => '' ),
					),
				),
			),
		);
		$user_id = wp_insert_user(
			array(
				'user_login' => 'composed_fixture',
				'user_pass' => 'fixture-password',
				'user_email' => 'composed@example.test',
			)
		);
		$this->assertIsInt( $user_id );
		$configuration = MeliPayamakProviderConfiguration::from_settings( $settings );
		$this->assertInstanceOf( MeliPayamakProviderConfiguration::class, $configuration );
		$transport = new MeliPayamakProviderTransportFixture();
		$gateway = new MeliPayamakOtpDeliveryGateway( $configuration, $transport, new MeliPayamakRecipientFormatter() );
		$result = $gateway->deliver( '+989121234567', '654321', false, $user_id );
		$this->assertTrue( $result->is_accepted() );
		$this->assertSame( array( 'Hello composed_fixture', '/account/?tab=profile 654321 654321' ), $transport->variables );
		require_once ABSPATH . 'wp-admin/includes/user.php';
		wp_delete_user( $user_id );
	}

	public function test_configuration_rejects_absolute_urls_in_fixed_text_parts(): void {
		$settings = $this->valid_direct_settings();
		$settings['otp']['sender_mode'] = 'service';
		$settings['provider'] = array(
			'pattern_body_id' => 321,
			'pattern_variables' => array(
				array( 'parts' => array( array( 'type' => 'text', 'value' => 'https://example.com/path', 'is_link' => true ) ) ),
				array( 'parts' => array( array( 'type' => 'otp', 'value' => '' ) ) ),
			),
		);
		$this->assertNull( MeliPayamakProviderConfiguration::from_settings( $settings ) );
	}

	public function test_configuration_automatically_accepts_relative_paths_and_rejects_domain_like_text(): void {
		$valid_values = array(
			'/account',
			'/account?tab=profile',
			'account/profile?ref=123',
			'کد تأیید شما',
		);
		foreach ( $valid_values as $value ) {
			$settings = $this->valid_direct_settings();
			$settings['otp']['sender_mode'] = 'service';
			$settings['provider'] = array(
				'pattern_body_id'   => 321,
				'pattern_variables' => array(
					array( 'parts' => array( array( 'type' => 'text', 'value' => $value ) ) ),
					array( 'parts' => array( array( 'type' => 'otp', 'value' => '' ) ) ),
				),
			);
			$this->assertInstanceOf(
				MeliPayamakProviderConfiguration::class,
				MeliPayamakProviderConfiguration::from_settings( $settings ),
				$value
			);
		}

		$invalid_values = array(
			'example.com',
			'example.com/account',
			'https://example.com',
			'https://localhost',
			'//example.com',
			'متن example.com',
		);
		foreach ( $invalid_values as $value ) {
			$settings = $this->valid_direct_settings();
			$settings['otp']['sender_mode'] = 'service';
			$settings['provider'] = array(
				'pattern_body_id'   => 321,
				'pattern_variables' => array(
					array( 'parts' => array( array( 'type' => 'text', 'value' => $value ) ) ),
					array( 'parts' => array( array( 'type' => 'otp', 'value' => '' ) ) ),
				),
			);
			$this->assertNull( MeliPayamakProviderConfiguration::from_settings( $settings ), $value );
		}
	}

	private function valid_direct_settings(): array {
		return array(
			'credentials' => array(
				'auth_model'        => 'legacy_webservice',
				'legacy_webservice' => array(
					'username' => 'fixture-user',
					'password' => 'fixture-api-key',
				),
			),
			'otp' => array( 'sender_mode' => 'default', 'sender_line' => '50004001', 'custom_message' => 'Your code is {{otp}}' ),
			'provider' => array(),
		);
	}
}

final class MeliPayamakProviderTransportFixture implements MeliPayamakOtpTransport {
	public $destination;
	public $variables;
	public $method;
	public $code;
	public $configuration;

	public function send_custom_sms( MeliPayamakProviderConfiguration $configuration, string $destination, string $text ) {
		$this->method = 'custom';
		$this->destination = $destination;
		$this->variables = array( $text );
		$this->configuration = $configuration;
		return true;
	}

	public function send_direct_otp( MeliPayamakProviderConfiguration $configuration, string $destination, string $code ) {
		$this->method        = 'direct';
		$this->destination   = $destination;
		$this->code          = $code;
		$this->configuration = $configuration;
		return true;
	}

	public function send_smart_sms(
		MeliPayamakProviderConfiguration $configuration,
		string $destination,
		string $text,
		string $from,
		string $from_support_one,
		string $from_support_two
	) {
		$this->method        = 'smart';
		$this->destination   = $destination;
		$this->variables     = array( $text, $from, $from_support_one, $from_support_two );
		$this->configuration = $configuration;
		return true;
	}

	public function send_pattern( MeliPayamakProviderConfiguration $configuration, string $destination, array $ordered_variables ) {
		$this->method        = 'pattern';
		$this->destination   = $destination;
		$this->variables     = $ordered_variables;
		$this->configuration = $configuration;
		return true;
	}
}

final class MeliPayamakReceiptTransportFixture implements MeliPayamakOtpTransport {
	public function send_custom_sms( MeliPayamakProviderConfiguration $configuration, string $destination, string $text ) {
		return new MeliPayamakTransportResult( '5084123456789012345' );
	}

	public function send_direct_otp( MeliPayamakProviderConfiguration $configuration, string $destination, string $code ) {
		return new MeliPayamakTransportResult( '5084123456789012345' );
	}

	public function send_pattern( MeliPayamakProviderConfiguration $configuration, string $destination, array $ordered_variables ) {
		return new MeliPayamakTransportResult( '5084123456789012345' );
	}

	public function send_smart_sms(
		MeliPayamakProviderConfiguration $configuration,
		string $destination,
		string $text,
		string $from,
		string $from_support_one,
		string $from_support_two
	) {
		return new MeliPayamakTransportResult( '5084123456789012345' );
	}
}


final class MeliPayamakIndeterminateTransportFixture implements MeliPayamakOtpTransport {
	public function send_custom_sms( MeliPayamakProviderConfiguration $configuration, string $destination, string $text ) {
		return new WP_Error( 'melipayamak_transport_failed', 'Transport unavailable.' );
	}

	public function send_direct_otp( MeliPayamakProviderConfiguration $configuration, string $destination, string $code ) {
		return new WP_Error( 'melipayamak_transport_failed', 'Transport unavailable.' );
	}

	public function send_pattern( MeliPayamakProviderConfiguration $configuration, string $destination, array $ordered_variables ) {
		return new WP_Error( 'melipayamak_transport_failed', 'Transport unavailable.' );
	}

	public function send_smart_sms(
		MeliPayamakProviderConfiguration $configuration,
		string $destination,
		string $text,
		string $from,
		string $from_support_one,
		string $from_support_two
	) {
		return new WP_Error( 'melipayamak_transport_failed', 'Transport unavailable.' );
	}
}
