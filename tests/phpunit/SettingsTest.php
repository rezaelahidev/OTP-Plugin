<?php
/**
 * Tests settings defaults, authorization, validation, and persistence.
 *
 * @package MelipayamakOTP
 */

declare( strict_types=1 );

namespace Melipayamak\Otp\Tests;

use Melipayamak\Otp\Admin\Settings;
use PHPUnit\Framework\TestCase;
use WP_Error;
use WP_REST_Request;

final class SettingsTest extends TestCase {
	protected function setUp(): void {
		melipayamak_otp_test_reset_state();
	}

	public function test_activation_adds_defaults_without_overwriting_existing_settings(): void {
		$settings = new Settings();

		$settings->activate();

		$this->assertSame( Settings::defaults(), Settings::get_settings() );
		$this->assertSame(
			array(
				'auth_model'        => 'unconfigured',
				'legacy_webservice' => array(
					'username' => '',
					'password' => '',
				),
				'console_rest'      => array(
					'auth_token' => '',
				),
			),
			$GLOBALS['otp_test_options']['melipayamak_otp_settings']['credentials']
		);

		$existing = array( 'preserve' => 'existing settings' );
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $existing;

		$settings->activate();

		$this->assertSame( $existing, $GLOBALS['otp_test_options']['melipayamak_otp_settings'] );
	}

	public function test_schema_v1_migration_prefers_effective_provider_method_and_canonical_sender_line(): void {
		$legacy = Settings::defaults();
		$legacy['schema_version'] = 1;
		$legacy['general'] = array(
			'send_voice_logic' => true,
			'smart_sms_logic'  => true,
		);
		$legacy['provider']['delivery_method'] = 'direct_otp';
		$legacy['otp']['sender_mode'] = 'service';
		$legacy['otp']['sender_line'] = '50004001';
		$legacy['login_register']['line_number'] = '30001234';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $legacy;

		Settings::maybe_upgrade();
		$migrated = $GLOBALS['otp_test_options']['melipayamak_otp_settings'];

		$this->assertSame( 4, $migrated['schema_version'] );
		$this->assertSame( 'default', $migrated['otp']['sender_mode'] );
		$this->assertSame( '50004001', $migrated['otp']['sender_line'] );
		$this->assertArrayNotHasKey( 'general', $migrated );
		$this->assertArrayNotHasKey( 'line_number', $migrated['login_register'] );
		$this->assertArrayNotHasKey( 'delivery_method', $migrated['provider'] );

		Settings::maybe_upgrade();
		$this->assertSame( $migrated, $GLOBALS['otp_test_options']['melipayamak_otp_settings'] );
	}

	public function test_schema_v1_migration_maps_pattern_and_falls_back_to_legacy_sender_line(): void {
		$legacy = Settings::defaults();
		$legacy['schema_version'] = 1;
		$legacy['provider']['delivery_method'] = 'pattern';
		$legacy['otp']['sender_mode'] = 'specific';
		$legacy['otp']['sender_line'] = '';
		$legacy['login_register']['line_number'] = '30001234';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $legacy;

		Settings::maybe_upgrade();
		$migrated = $GLOBALS['otp_test_options']['melipayamak_otp_settings'];

		$this->assertSame( 4, $migrated['schema_version'] );
		$this->assertSame( 'service', $migrated['otp']['sender_mode'] );
		$this->assertSame( '30001234', $migrated['otp']['sender_line'] );
	}

	public function test_schema_v2_migration_renames_old_specific_direct_otp_to_default(): void {
		$legacy = Settings::defaults();
		$legacy['schema_version'] = 2;
		$legacy['otp']['sender_mode'] = 'specific';
		$legacy['otp']['sender_line'] = '50004001';
		unset( $legacy['otp']['custom_message'] );
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $legacy;
		Settings::maybe_upgrade();
		$migrated = $GLOBALS['otp_test_options']['melipayamak_otp_settings'];
		$this->assertSame( 4, $migrated['schema_version'] );
		$this->assertSame( 'default', $migrated['otp']['sender_mode'] );
		$this->assertSame( '50004001', $migrated['otp']['sender_line'] );
		$this->assertSame( '', $migrated['otp']['custom_message'] );
	}

	public function test_legacy_logic_flags_do_not_select_a_sender_mode(): void {
		$legacy = Settings::defaults();
		$legacy['schema_version'] = 1;
		$legacy['general'] = array(
			'send_voice_logic' => true,
			'smart_sms_logic'  => true,
		);
		$legacy['otp']['sender_mode'] = 'voice';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $legacy;

		Settings::maybe_upgrade();

		$this->assertSame(
			'unconfigured',
			$GLOBALS['otp_test_options']['melipayamak_otp_settings']['otp']['sender_mode']
		);
	}

	public function test_unconfigured_provider_does_not_promote_legacy_ui_sender_mode(): void {
		$legacy = Settings::defaults();
		$legacy['schema_version'] = 1;
		$legacy['provider']['delivery_method'] = 'unconfigured';
		$legacy['otp']['sender_mode'] = 'specific';
		$legacy['otp']['sender_line'] = '50004001';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $legacy;

		Settings::maybe_upgrade();

		$this->assertSame(
			'unconfigured',
			$GLOBALS['otp_test_options']['melipayamak_otp_settings']['otp']['sender_mode']
		);
	}

	public function test_unsupported_legacy_provider_method_fails_closed(): void {
		$legacy = Settings::defaults();
		$legacy['schema_version'] = 1;
		$legacy['provider']['delivery_method'] = 'unknown-method';
		$legacy['otp']['sender_mode'] = 'specific';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $legacy;

		Settings::maybe_upgrade();

		$this->assertSame(
			'unconfigured',
			$GLOBALS['otp_test_options']['melipayamak_otp_settings']['otp']['sender_mode']
		);
	}

	public function test_schema_v3_migration_separates_voice_from_sms_sender_modes(): void {
		$legacy = Settings::defaults();
		$legacy['schema_version'] = 3;
		$legacy['otp']['sender_mode'] = 'voice';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $legacy;

		Settings::maybe_upgrade();
		$migrated = $GLOBALS['otp_test_options']['melipayamak_otp_settings'];

		$this->assertSame( 4, $migrated['schema_version'] );
		$this->assertSame( 'unconfigured', $migrated['otp']['sender_mode'] );
		$this->assertSame( array( 'enabled' => false ), $migrated['delivery']['channels']['sms'] );
		$this->assertSame( array( 'enabled' => true ), $migrated['delivery']['channels']['voice'] );
		$this->assertSame( 'voice', $migrated['delivery']['default_channel'] );
	}

	public function test_schema_v3_sms_migration_preserves_each_transport_and_does_not_enable_voice(): void {
		foreach ( array( 'default', 'specific', 'service', 'smart' ) as $mode ) {
			$legacy = Settings::defaults();
			$legacy['schema_version'] = 3;
			$legacy['otp']['sender_mode'] = $mode;
			$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $legacy;

			Settings::maybe_upgrade();
			$migrated = $GLOBALS['otp_test_options']['melipayamak_otp_settings'];

			$this->assertSame( $mode, $migrated['otp']['sender_mode'] );
			$this->assertSame( array( 'enabled' => true ), $migrated['delivery']['channels']['sms'] );
			$this->assertSame( array( 'enabled' => false ), $migrated['delivery']['channels']['voice'] );
			$this->assertSame( 'sms', $migrated['delivery']['default_channel'] );
		}
	}

	public function test_schema_v3_invalid_sender_mode_fails_closed(): void {
		$legacy = Settings::defaults();
		$legacy['schema_version'] = 3;
		$legacy['otp']['sender_mode'] = 'unsupported-legacy-mode';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $legacy;

		Settings::maybe_upgrade();
		$migrated = $GLOBALS['otp_test_options']['melipayamak_otp_settings'];

		$this->assertSame( 4, $migrated['schema_version'] );
		$this->assertSame( 'unconfigured', $migrated['otp']['sender_mode'] );
		$this->assertSame( array( 'enabled' => false ), $migrated['delivery']['channels']['sms'] );
		$this->assertSame( array( 'enabled' => false ), $migrated['delivery']['channels']['voice'] );
		$this->assertSame( '', $migrated['delivery']['default_channel'] );
	}

	public function test_unknown_schema_version_is_left_untouched(): void {
		$future = Settings::defaults();
		$future['schema_version'] = 5;
		$future['otp']['sender_mode'] = 'smart';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $future;

		Settings::maybe_upgrade();

		$this->assertSame( $future, $GLOBALS['otp_test_options']['melipayamak_otp_settings'] );
	}

	public function test_permission_requires_manage_options_and_a_rest_nonce(): void {
		$settings = new Settings();
		$request  = new WP_REST_Request(
			array(),
			array( 'X-WP-Nonce' => 'valid-rest-nonce' )
		);

		$GLOBALS['otp_test_capabilities']['manage_options'] = false;
		$permission = $settings->permissions_check( $request );

		$this->assertInstanceOf( WP_Error::class, $permission );
		$this->assertSame( 'rest_forbidden', $permission->get_error_code() );

		$GLOBALS['otp_test_capabilities']['manage_options'] = true;
		$invalid_nonce_request = new WP_REST_Request( array(), array( 'X-WP-Nonce' => 'wrong-nonce' ) );
		$permission            = $settings->permissions_check( $invalid_nonce_request );

		$this->assertInstanceOf( WP_Error::class, $permission );
		$this->assertSame( 'rest_cookie_invalid_nonce', $permission->get_error_code() );
		$this->assertTrue( $settings->permissions_check( $request ) );
	}

	public function test_invalid_settings_are_rejected_without_partial_update(): void {
		$settings = new Settings();
		$settings->activate();
		$existing                   = $GLOBALS['otp_test_options']['melipayamak_otp_settings'];
		$submitted                 = Settings::defaults();
		$submitted['otp']['length'] = 9;

		$error = $settings->save_settings( new WP_REST_Request( $submitted ) );

		$this->assertInstanceOf( WP_Error::class, $error );
		$this->assertSame( 'invalid_otp_setting', $error->get_error_code() );
		$this->assertSame( 'otp.length', $error->get_error_data()['field'] );
		$this->assertArrayHasKey( 'otp.length', $error->get_error_data()['params'] );
		$this->assertSame( $existing, $GLOBALS['otp_test_options']['melipayamak_otp_settings'] );
	}

	public function test_delivery_channels_require_valid_defaults_and_saved_provider_credentials(): void {
		$settings = new Settings();
		$settings->activate();
		$submitted = Settings::defaults();
		$submitted['otp']['sender_mode'] = 'service';
		$submitted['provider']['pattern_body_id'] = 123;
		$submitted['delivery']['channels']['sms']['enabled'] = true;
		$submitted['delivery']['default_channel'] = 'voice';

		$error = $settings->save_settings( new WP_REST_Request( $submitted ) );
		$this->assertInstanceOf( WP_Error::class, $error );
		$this->assertSame( 'delivery.default_channel', $error->get_error_data()['field'] );

		$submitted['delivery']['default_channel'] = 'sms';
		$submitted['credentials']['auth_model'] = 'legacy_webservice';
		$error = $settings->save_settings( new WP_REST_Request( $submitted ) );
		$this->assertInstanceOf( WP_Error::class, $error );
		$this->assertSame( 'delivery.channels.sms.enabled', $error->get_error_data()['field'] );

		$GLOBALS['otp_test_is_ssl'] = true;
		$submitted['credential_updates'] = array(
			'legacy_webservice' => array(
				'username' => 'm23-sms-user',
				'password' => 'm23-sms-password',
			),
		);
		$result = $settings->save_settings( new WP_REST_Request( $submitted ) );
		$this->assertSame( 'sms', $result['delivery']['default_channel'] );
		$this->assertTrue( $result['credentials']['legacy_webservice']['username_configured'] );
		$this->assertTrue( $result['credentials']['legacy_webservice']['password_configured'] );
	}

	public function test_voice_channel_ignores_client_credential_flags_and_requires_saved_credentials(): void {
		$settings = new Settings();
		$settings->activate();
		$submitted = Settings::defaults();
		$submitted['credentials']['auth_model'] = 'legacy_webservice';
		$submitted['credentials']['legacy_webservice']['username_configured'] = true;
		$submitted['credentials']['legacy_webservice']['password_configured'] = true;
		$submitted['delivery']['channels']['voice']['enabled'] = true;
		$submitted['delivery']['default_channel'] = 'voice';

		$error = $settings->save_settings( new WP_REST_Request( $submitted ) );
		$this->assertInstanceOf( WP_Error::class, $error );
		$this->assertSame( 'delivery.channels.voice.enabled', $error->get_error_data()['field'] );

		$GLOBALS['otp_test_is_ssl'] = true;
		$submitted['credential_updates'] = array(
			'legacy_webservice' => array(
				'username' => 'm23-voice-user',
				'password' => 'm23-voice-password',
			),
		);
		$result = $settings->save_settings( new WP_REST_Request( $submitted ) );
		$this->assertSame( 'voice', $result['delivery']['default_channel'] );
		$this->assertTrue( $result['credentials']['legacy_webservice']['username_configured'] );
		$this->assertTrue( $result['credentials']['legacy_webservice']['password_configured'] );
	}

	public function test_custom_role_with_sensitive_capabilities_cannot_be_selected(): void {
		$settings = new Settings();
		$settings->activate();
		$GLOBALS['otp_test_roles']['privileged_editor'] = array(
			'name'         => 'Privileged Editor',
			'capabilities' => array( 'manage_options' => true ),
		);
		$submitted                                      = Settings::defaults();
		$submitted['login_register']['default_role']   = 'privileged_editor';

		$error = $settings->save_settings( new WP_REST_Request( $submitted ) );

		$this->assertInstanceOf( WP_Error::class, $error );
		$this->assertSame( 'login_register.default_role', $error->get_error_data()['field'] );
		$this->assertSame(
			'subscriber',
			$GLOBALS['otp_test_options']['melipayamak_otp_settings']['login_register']['default_role']
		);
	}

	public function test_privileged_subscriber_is_not_selected_as_default_registration_role(): void {
		$GLOBALS['otp_test_roles']['subscriber'] = array(
			'name'         => 'Subscriber',
			'capabilities' => array( 'manage_options' => true ),
		);

		$this->assertSame( 'editor', Settings::defaults()['login_register']['default_role'] );
	}

	public function test_verification_mode_and_registration_policy_are_validated_and_persisted(): void {
		$settings = new Settings();
		$settings->activate();
		$submitted = Settings::defaults();
		$submitted['login_register']['verification_mode'] = 'both';
		$submitted['login_register']['registration_enabled'] = false;

		$result = $settings->save_settings( new WP_REST_Request( $submitted ) );

		$this->assertSame( 'both', $result['login_register']['verification_mode'] );
		$this->assertFalse( $result['login_register']['registration_enabled'] );

		$submitted['login_register']['verification_mode'] = 'magic-link';
		$error = $settings->save_settings( new WP_REST_Request( $submitted ) );
		$this->assertInstanceOf( WP_Error::class, $error );
		$this->assertSame( 'login_register.verification_mode', $error->get_error_data()['field'] );
	}

	public function test_valid_complete_settings_are_saved_and_returned_normalized(): void {
		$settings = new Settings();
		$settings->activate();
		$submitted                         = Settings::defaults();
		$submitted['otp']['sender_line'] = '001234567';

		$result = $settings->save_settings( new WP_REST_Request( $submitted ) );

		$this->assertSame( $submitted, $result );
		$this->assertSame( 'unconfigured', $GLOBALS['otp_test_options']['melipayamak_otp_settings']['credentials']['auth_model'] );
		$this->assertSame( array( 'username' => '', 'password' => '' ), $GLOBALS['otp_test_options']['melipayamak_otp_settings']['credentials']['legacy_webservice'] );
		$this->assertSame( array( 'auth_token' => '' ), $GLOBALS['otp_test_options']['melipayamak_otp_settings']['credentials']['console_rest'] );
		$this->assertSame( '001234567', $result['otp']['sender_line'] );
	}

	public function test_credential_values_are_persisted_but_redacted_from_public_settings(): void {
		$settings = new Settings();
		$settings->activate();
		$GLOBALS['otp_test_is_ssl'] = true;
		$submitted                  = Settings::defaults();
		$submitted['credentials']['auth_model'] = 'legacy_webservice';
		$submitted['credential_updates'] = array(
			'legacy_webservice' => array(
				'username' => 'synthetic-user-fixture',
				'password' => ' synthetic-password-fixture ',
			),
			'console_rest' => array(
				'auth_token' => 'synthetic-auth-token-fixture',
			),
		);

		$result = $settings->save_settings( new WP_REST_Request( $submitted ) );

		$this->assertSame( 'legacy_webservice', $result['credentials']['auth_model'] );
		$this->assertTrue( $result['credentials']['legacy_webservice']['username_configured'] );
		$this->assertTrue( $result['credentials']['legacy_webservice']['password_configured'] );
		$this->assertTrue( $result['credentials']['console_rest']['auth_token_configured'] );
		$this->assertSame( 'sy********re', $result['credentials']['legacy_webservice']['username_masked'] );
		$this->assertSame( 'sy********re', $result['credentials']['console_rest']['auth_token_masked'] );
		$this->assertStringNotContainsString( 'synthetic-user-fixture', serialize( $result ) );
		$this->assertStringNotContainsString( 'synthetic-password-fixture', serialize( $result ) );
		$this->assertStringNotContainsString( 'synthetic-auth-token-fixture', serialize( $result ) );
		$this->assertStringNotContainsString( 'synthetic-user-fixture', serialize( Settings::get_settings() ) );
		$this->assertSame(
			'synthetic-user-fixture',
			$GLOBALS['otp_test_options']['melipayamak_otp_settings']['credentials']['legacy_webservice']['username']
		);
		$this->assertSame(
			' synthetic-password-fixture ',
			$GLOBALS['otp_test_options']['melipayamak_otp_settings']['credentials']['legacy_webservice']['password']
		);
	}

	public function test_blank_credential_updates_preserve_existing_profile_values(): void {
		$settings = new Settings();
		$settings->activate();
		$stored = $GLOBALS['otp_test_options']['melipayamak_otp_settings'];
		$stored['credentials'] = array(
			'auth_model'        => 'legacy_webservice',
			'legacy_webservice' => array(
				'username' => 'synthetic-existing-user',
				'password' => 'synthetic-existing-password',
			),
			'console_rest'      => array(
				'auth_token' => 'synthetic-existing-token',
			),
		);
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $stored;

		$submitted = Settings::get_settings();
		$submitted['credential_updates'] = array(
			'legacy_webservice' => array(
				'username' => '',
				'password' => '',
			),
			'console_rest' => array(
				'auth_token' => '',
			),
		);

		$result = $settings->save_settings( new WP_REST_Request( $submitted ) );

		$this->assertSame( 'synthetic-existing-user', $GLOBALS['otp_test_options']['melipayamak_otp_settings']['credentials']['legacy_webservice']['username'] );
		$this->assertSame( 'synthetic-existing-password', $GLOBALS['otp_test_options']['melipayamak_otp_settings']['credentials']['legacy_webservice']['password'] );
		$this->assertSame( 'synthetic-existing-token', $GLOBALS['otp_test_options']['melipayamak_otp_settings']['credentials']['console_rest']['auth_token'] );
		$this->assertTrue( $result['credentials']['legacy_webservice']['username_configured'] );
		$this->assertTrue( $result['credentials']['console_rest']['auth_token_configured'] );
	}

	public function test_clear_profile_removes_only_that_profile_on_save(): void {
		$settings = new Settings();
		$settings->activate();
		$GLOBALS['otp_test_is_ssl'] = true;
		$stored = $GLOBALS['otp_test_options']['melipayamak_otp_settings'];
		$stored['credentials'] = array(
			'auth_model'        => 'console_rest_auth_token',
			'legacy_webservice' => array(
				'username' => 'synthetic-clear-user',
				'password' => 'synthetic-clear-password',
			),
			'console_rest'      => array(
				'auth_token' => 'synthetic-preserved-token',
			),
		);
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $stored;
		$submitted = Settings::get_settings();
		$submitted['clear_profiles'] = array(
			'legacy_webservice' => true,
			'console_rest'      => false,
		);

		$result = $settings->save_settings( new WP_REST_Request( $submitted ) );

		$this->assertSame(
			array( 'username' => '', 'password' => '' ),
			$GLOBALS['otp_test_options']['melipayamak_otp_settings']['credentials']['legacy_webservice']
		);
		$this->assertSame(
			'synthetic-preserved-token',
			$GLOBALS['otp_test_options']['melipayamak_otp_settings']['credentials']['console_rest']['auth_token']
		);
		$this->assertFalse( $result['credentials']['legacy_webservice']['username_configured'] );
		$this->assertTrue( $result['credentials']['console_rest']['auth_token_configured'] );
	}

	public function test_credential_writes_require_https_outside_approved_local_conditions(): void {
		$settings = new Settings();
		$settings->activate();
		$submitted = Settings::defaults();
		$submitted['credential_updates'] = array(
			'console_rest' => array( 'auth_token' => 'synthetic-http-token' ),
		);

		$error = $settings->save_settings( new WP_REST_Request( $submitted ) );

		$this->assertInstanceOf( WP_Error::class, $error );
		$this->assertSame( 'otp_credentials_require_https', $error->get_error_code() );
		$this->assertStringContainsString( 'HTTPS', $error->get_error_message() );
		$this->assertSame( Settings::defaults(), Settings::get_settings() );
		$this->assertSame(
			'',
			$GLOBALS['otp_test_options']['melipayamak_otp_settings']['credentials']['console_rest']['auth_token']
		);

		$public_settings = Settings::defaults();
		$public_settings['credentials']['auth_model'] = 'legacy_webservice';
		$public_result = $settings->save_settings( new WP_REST_Request( $public_settings ) );
		$this->assertSame( 'legacy_webservice', $public_result['credentials']['auth_model'] );

		$GLOBALS['otp_test_environment_type'] = 'local';
		$local_result = $settings->save_settings( new WP_REST_Request( $submitted ) );
		$this->assertIsArray( $local_result );
		$this->assertTrue( $local_result['credentials']['console_rest']['auth_token_configured'] );
	}

	public function test_literal_loopback_hosts_allow_insecure_credential_writes_but_private_hosts_do_not(): void {
		$settings = new Settings();
		$settings->activate();
		$submitted = Settings::defaults();
		$submitted['credential_updates'] = array(
			'legacy_webservice' => array( 'username' => 'synthetic-loopback-user' ),
		);

		$GLOBALS['otp_test_site_url'] = 'http://localhost/';
		$this->assertIsArray( $settings->save_settings( new WP_REST_Request( $submitted ) ) );

		$GLOBALS['otp_test_site_url'] = 'http://127.0.0.1:8080/';
		$this->assertIsArray( $settings->save_settings( new WP_REST_Request( $submitted ) ) );

		$GLOBALS['otp_test_site_url'] = 'http://[::1]:8080/';
		$this->assertIsArray( $settings->save_settings( new WP_REST_Request( $submitted ) ) );

		$GLOBALS['otp_test_site_url'] = 'http://192.168.1.50/';
		$error = $settings->save_settings( new WP_REST_Request( $submitted ) );
		$this->assertInstanceOf( WP_Error::class, $error );
		$this->assertSame( 'otp_credentials_require_https', $error->get_error_code() );
	}

	public function test_credential_payload_types_unknown_keys_and_lengths_are_rejected(): void {
		$settings = new Settings();
		$settings->activate();
		$submitted = Settings::defaults();
		$submitted['credential_updates'] = array(
			'legacy_webservice' => array( 'password' => array( 'not', 'a', 'string' ) ),
		);

		$error = $settings->save_settings( new WP_REST_Request( $submitted ) );
		$this->assertInstanceOf( WP_Error::class, $error );
		$this->assertSame( 'credential_updates.legacy_webservice.password', $error->get_error_data()['field'] );
		$this->assertStringNotContainsString( 'not', $error->get_error_message() );

		$submitted = Settings::defaults();
		$submitted['credential_updates'] = array(
			'legacy_webservice' => array( 'unknown_field' => 'synthetic-value' ),
		);
		$error = $settings->save_settings( new WP_REST_Request( $submitted ) );
		$this->assertInstanceOf( WP_Error::class, $error );

		$submitted = Settings::defaults();
		$submitted['credential_updates'] = array(
			'console_rest' => array( 'auth_token' => str_repeat( 'x', 4097 ) ),
		);
		$error = $settings->save_settings( new WP_REST_Request( $submitted ) );
		$this->assertInstanceOf( WP_Error::class, $error );
		$this->assertSame( 'credential_updates.console_rest.auth_token', $error->get_error_data()['field'] );
	}

	public function test_invalid_sender_mode_is_rejected_server_side(): void {
		$settings = new Settings();
		$settings->activate();
		$submitted = Settings::defaults();
		$submitted['otp']['sender_mode'] = 'unsupported-mode';

		$error = $settings->save_settings( new WP_REST_Request( $submitted ) );

		$this->assertInstanceOf( WP_Error::class, $error );
		$this->assertSame( 'otp.sender_mode', $error->get_error_data()['field'] );
	}

	public function test_provider_delivery_configuration_is_validated_and_persisted(): void {
		$settings = new Settings();
		$settings->activate();

		$submitted = Settings::defaults();
		$submitted['otp']['sender_mode'] = 'specific';
		$submitted['otp']['sender_line'] = '50004001';
		$result = $settings->save_settings( new WP_REST_Request( $submitted ) );

		$this->assertSame( 'specific', $result['otp']['sender_mode'] );
		$this->assertSame( '50004001', $result['otp']['sender_line'] );

		$submitted['otp']['sender_mode'] = 'service';
		$submitted['provider']['pattern_body_id'] = 12345;
		$submitted['provider']['pattern_variant'] = 'base_number2';
		$submitted['provider']['pattern_variables'] = array(
			array( 'type' => 'text', 'value' => 'Store' ),
			array( 'type' => 'otp', 'value' => '' ),
		);
		$submitted['otp']['sender_line'] = '';
		$result = $settings->save_settings( new WP_REST_Request( $submitted ) );

		$this->assertSame( 'service', $result['otp']['sender_mode'] );
		$this->assertSame( 12345, $result['provider']['pattern_body_id'] );
		$this->assertSame( 'base_number2', $result['provider']['pattern_variant'] );
		$this->assertSame(
			array(
				array( 'parts' => array( array( 'type' => 'text', 'value' => 'Store' ) ) ),
				array( 'parts' => array( array( 'type' => 'otp', 'value' => '' ) ) ),
			),
			$result['provider']['pattern_variables']
		);
	}

	public function test_direct_provider_mode_requires_sender_line_and_pattern_requires_one_otp_placeholder(): void {
		$settings = new Settings();
		$settings->activate();

		$submitted = Settings::defaults();
		$submitted['otp']['sender_mode'] = 'specific';
		$error = $settings->save_settings( new WP_REST_Request( $submitted ) );
		$this->assertInstanceOf( WP_Error::class, $error );
		$this->assertSame( 'otp.sender_line', $error->get_error_data()['field'] );

		$submitted = Settings::defaults();
		$submitted['otp']['sender_mode'] = 'smart';
		$error = $settings->save_settings( new WP_REST_Request( $submitted ) );
		$this->assertInstanceOf( WP_Error::class, $error );
		$this->assertSame( 'otp.smart_backup_lines.0', $error->get_error_data()['field'] );

		$submitted['otp']['smart_backup_lines'] = array( '50004001', '', '' );
		$result = $settings->save_settings( new WP_REST_Request( $submitted ) );
		$this->assertSame( 'smart', $result['otp']['sender_mode'] );
		$this->assertSame( array( '50004001', '', '' ), $result['otp']['smart_backup_lines'] );

		$submitted = Settings::defaults();
		$submitted['otp']['sender_mode'] = 'service';
		$submitted['provider']['pattern_body_id'] = 12345;
		$submitted['provider']['pattern_variables'] = array(
			array( 'type' => 'text', 'value' => 'Only text' ),
		);
		$error = $settings->save_settings( new WP_REST_Request( $submitted ) );
		$this->assertInstanceOf( WP_Error::class, $error );
		$this->assertSame( 'provider.pattern_variables', $error->get_error_data()['field'] );
	}

	public function test_standard_pattern_method_rejects_semicolons_inside_fixed_values(): void {
		$settings = new Settings();
		$settings->activate();

		$submitted = Settings::defaults();
		$submitted['otp']['sender_mode'] = 'service';
		$submitted['provider']['pattern_body_id'] = 12345;
		$submitted['provider']['pattern_variant'] = 'base_number4';
		$submitted['provider']['pattern_variables'] = array(
			array( 'type' => 'text', 'value' => 'Store;reference' ),
			array( 'type' => 'otp', 'value' => '' ),
		);

		$error = $settings->save_settings( new WP_REST_Request( $submitted ) );

		$this->assertInstanceOf( WP_Error::class, $error );
		$this->assertSame( 'provider.pattern_variables.0.parts.0.value', $error->get_error_data()['field'] );
	}

	public function test_composite_pattern_arguments_validate_paths_and_allow_repeated_otp_parts(): void {
		$settings = new Settings();
		$settings->activate();
		$submitted = Settings::defaults();
		$submitted['otp']['sender_mode'] = 'service';
		$submitted['provider']['pattern_body_id'] = 12345;
		$submitted['provider']['pattern_variables'] = array(
			array(
				'parts' => array(
					array( 'type' => 'text', 'value' => 'Visit ' ),
					array( 'type' => 'text', 'value' => '/account/?tab=profile', 'is_link' => true ),
				),
			),
			array(
				'parts' => array(
					array( 'type' => 'otp', 'value' => '' ),
					array( 'type' => 'otp', 'value' => '' ),
				),
			),
		);
		$result = $settings->save_settings( new WP_REST_Request( $submitted ) );
		$this->assertIsArray( $result );
		$this->assertCount( 2, $result['provider']['pattern_variables'] );
		$this->assertArrayNotHasKey( 'is_link', $result['provider']['pattern_variables'][0]['parts'][1] );

		$submitted['provider']['pattern_variables'][0]['parts'][1]['value'] = 'https://example.com/account';
		$error = $settings->save_settings( new WP_REST_Request( $submitted ) );
		$this->assertInstanceOf( WP_Error::class, $error );
		$this->assertSame( 'provider.pattern_variables.0.parts.1.value', $error->get_error_data()['field'] );
	}

	public function test_fixed_pattern_text_automatically_accepts_relative_paths_and_persian_but_rejects_domains(): void {
		$settings = new Settings();
		$settings->activate();
		$valid_values = array(
			'/account',
			'/account?tab=profile',
			'account/profile?ref=123',
			'Visit /account',
			'کد تأیید شما',
			'متن فارسی و English',
		);
		foreach ( $valid_values as $value ) {
			$submitted = Settings::defaults();
			$submitted['otp']['sender_mode'] = 'service';
			$submitted['provider']['pattern_body_id'] = 12345;
			$submitted['provider']['pattern_variables'] = array(
				array( 'parts' => array( array( 'type' => 'text', 'value' => $value, 'is_link' => true ) ) ),
				array( 'parts' => array( array( 'type' => 'otp', 'value' => '' ) ) ),
			);
			$result = $settings->save_settings( new WP_REST_Request( $submitted ) );
			$this->assertIsArray( $result, $value );
			$this->assertArrayNotHasKey( 'is_link', $result['provider']['pattern_variables'][0]['parts'][0] );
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
			$submitted = Settings::defaults();
			$submitted['otp']['sender_mode'] = 'service';
			$submitted['provider']['pattern_body_id'] = 12345;
			$submitted['provider']['pattern_variables'] = array(
				array( 'parts' => array( array( 'type' => 'text', 'value' => $value ) ) ),
				array( 'parts' => array( array( 'type' => 'otp', 'value' => '' ) ) ),
			);
			$error = $settings->save_settings( new WP_REST_Request( $submitted ) );
			$this->assertInstanceOf( WP_Error::class, $error, $value );
		}
	}

	public function test_template_and_branding_settings_are_allowlisted_and_persisted(): void {
		$settings = new Settings();
		$settings->activate();
		$GLOBALS['otp_test_image_attachments'][73] = true;
		$submitted = Settings::defaults();
		$submitted['login_register']['template_id'] = 'snapp';
		$submitted['login_register']['verification_mode'] = 'both';
		$submitted['login_register']['registration_enabled'] = false;
		$submitted['styles']['logo_attachment_id'] = 73;
		$submitted['styles']['copyright_text'] = 'Copyright Example';

		$result = $settings->save_settings( new WP_REST_Request( $submitted ) );

		$this->assertSame( 'snapp', $result['login_register']['template_id'] );
		$this->assertSame( 'both', $result['login_register']['verification_mode'] );
		$this->assertFalse( $result['login_register']['registration_enabled'] );
		$this->assertSame( 73, $result['styles']['logo_attachment_id'] );
		$this->assertSame( 'Copyright Example', $result['styles']['copyright_text'] );
	}

	public function test_occasion_template_is_accepted_and_persisted_without_changing_basic_default(): void {
		$settings = new Settings();
		$settings->activate();
		$this->assertSame( 'basic', Settings::defaults()['login_register']['template_id'] );

		$submitted = Settings::defaults();
		$submitted['login_register']['template_id'] = 'occasion';
		$result = $settings->save_settings( new WP_REST_Request( $submitted ) );

		$this->assertSame( 'occasion', $result['login_register']['template_id'] );
	}

	/**
	 * Site-wide presentation values share the block and shortcode renderer contract.
	 */
	public function test_sitewide_presentation_styles_are_validated_and_persisted(): void {
		$settings = new Settings();
		$settings->activate();
		$submitted = Settings::defaults();
		$submitted['styles']['background_color'] = '#f8fafc';
		$submitted['styles']['text_color'] = '#202833';
		$submitted['styles']['accent_color'] = '#16a34a';
		$submitted['styles']['border_color'] = '#d7dce2';
		$submitted['styles']['border_radius'] = 18;
		$submitted['styles']['content_width'] = 640;
		$submitted['styles']['spacing'] = 20;
		$submitted['styles']['font_size'] = 17;
		$submitted['styles']['alignment'] = 'right';

		$result = $settings->save_settings( new WP_REST_Request( $submitted ) );

		foreach ( array_keys( $submitted['styles'] ) as $field ) {
			$this->assertSame( $submitted['styles'][ $field ], $result['styles'][ $field ], $field );
		}
		$this->assertSame(
			$result['styles'],
			$GLOBALS['otp_test_options']['melipayamak_otp_settings']['styles']
		);
	}

	public function test_style_inheritance_sentinels_and_numeric_boundaries_round_trip(): void {
		$settings = new Settings();
		$settings->activate();
		$cases = array(
			array( 'background_color' => '#ABC', 'text_color' => '#123456', 'accent_color' => '', 'border_color' => '#FfA', 'border_radius' => -1, 'content_width' => 0, 'spacing' => 8, 'font_size' => 12 ),
			array( 'background_color' => '#abcdef', 'text_color' => '#000', 'accent_color' => '#FFF', 'border_color' => '', 'border_radius' => 40, 'content_width' => 1000, 'spacing' => 48, 'font_size' => 24 ),
		);
		foreach ( $cases as $case ) {
			$submitted = Settings::defaults();
			$submitted['styles'] = array_merge( $submitted['styles'], $case );
			$result = $settings->save_settings( new WP_REST_Request( $submitted ) );
			$this->assertIsArray( $result );
			foreach ( array( 'background_color', 'text_color', 'accent_color', 'border_color' ) as $field ) {
				$this->assertSame( strtolower( $case[ $field ] ), $result['styles'][ $field ], $field );
			}
			foreach ( array( 'border_radius', 'content_width', 'spacing', 'font_size' ) as $field ) {
				$this->assertSame( $case[ $field ], $result['styles'][ $field ], $field );
			}
			$this->assertSame( $result, Settings::get_settings(), 'Saved Styles values must survive a fresh settings read.' );
		}
	}

	public function test_style_numeric_values_below_the_supported_minimum_are_rejected(): void {
		$settings = new Settings();
		$settings->activate();
		$invalid_values = array( 'border_radius' => -2, 'content_width' => 279, 'spacing' => 7, 'font_size' => 11 );
		foreach ( $invalid_values as $field => $value ) {
			$submitted = Settings::defaults();
			$submitted['styles'][ $field ] = $value;
			$error = $settings->save_settings( new WP_REST_Request( $submitted ) );
			$this->assertInstanceOf( WP_Error::class, $error, $field );
			$this->assertSame( 'styles.' . $field, $error->get_error_data()['field'], $field );
		}
	}

	public function test_invalid_sitewide_presentation_values_are_rejected_with_field_errors(): void {
		$settings = new Settings();
		$settings->activate();

		$invalid_values = array(
			'background_color' => 'url(javascript:alert(1))',
			'text_color'       => '#12',
			'accent_color'     => 'red',
			'border_color'     => '#gggggg',
			'border_radius'    => 41,
			'content_width'    => 279,
			'spacing'           => 7,
			'font_size'         => 25,
			'alignment'         => 'justify',
		);

		foreach ( $invalid_values as $field => $value ) {
			$submitted = Settings::defaults();
			$submitted['styles'][ $field ] = $value;
			$error = $settings->save_settings( new WP_REST_Request( $submitted ) );

			$this->assertInstanceOf( WP_Error::class, $error, $field );
			$this->assertSame( 'styles.' . $field, $error->get_error_data()['field'], $field );
		}
	}

	public function test_unknown_template_and_non_image_logo_are_rejected(): void {
		$settings = new Settings();
		$settings->activate();
		$submitted = Settings::defaults();
		$submitted['login_register']['template_id'] = 'external-theme';
		$error = $settings->save_settings( new WP_REST_Request( $submitted ) );

		$this->assertInstanceOf( WP_Error::class, $error );
		$this->assertSame( 'login_register.template_id', $error->get_error_data()['field'] );

		$submitted = Settings::defaults();
		$submitted['styles']['logo_attachment_id'] = 404;
		$error = $settings->save_settings( new WP_REST_Request( $submitted ) );

		$this->assertInstanceOf( WP_Error::class, $error );
		$this->assertSame( 'styles.logo_attachment_id', $error->get_error_data()['field'] );
	}

	public function test_legacy_english_copyright_default_is_returned_in_persian(): void {
		$stored = Settings::defaults();
		$stored['styles']['copyright_text'] = 'Powered by MeliPayamak';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $stored;

		$public = Settings::get_settings();

		$this->assertSame( 'قدرت‌گرفته از ملی پیامک', $public['styles']['copyright_text'] );
	}

	public function test_legacy_saved_style_settings_receive_safe_new_defaults(): void {
		$stored = Settings::defaults();
		unset( $stored['styles']['logo_attachment_id'], $stored['styles']['copyright_text'] );
		$stored['login_register']['template_id'] = '';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $stored;

		$public = Settings::get_settings();

		$this->assertSame( 0, $public['styles']['logo_attachment_id'] );
		$this->assertSame( 'قدرت‌گرفته از ملی پیامک', $public['styles']['copyright_text'] );
		$this->assertSame( '', $public['styles']['background_color'] );
		$this->assertSame( '', $public['styles']['text_color'] );
		$this->assertSame( '', $public['styles']['accent_color'] );
		$this->assertSame( '', $public['styles']['border_color'] );
		$this->assertSame( -1, $public['styles']['border_radius'] );
		$this->assertSame( 0, $public['styles']['content_width'] );
		$this->assertSame( 16, $public['styles']['spacing'] );
		$this->assertSame( 16, $public['styles']['font_size'] );
		$this->assertSame( 'center', $public['styles']['alignment'] );
		$this->assertSame( 'center', $public['styles']['logo_alignment'] );
		$this->assertSame( '', $public['styles']['site_name'] );
		$this->assertSame( 'after', $public['styles']['site_name_position'] );
		$this->assertSame( 0, $public['styles']['terms_page_id'] );
		$this->assertSame( 'basic', $public['login_register']['template_id'] );
	}

	public function test_public_settings_strip_legacy_link_flags_from_composable_parts(): void {
		$stored = Settings::defaults();
		$stored['provider']['pattern_variables'] = array(
			array(
				'parts' => array(
					array( 'type' => 'text', 'value' => '/account?tab=profile', 'is_link' => true ),
					array( 'type' => 'otp', 'value' => '', 'is_link' => false ),
				),
			),
		);
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $stored;

		$public = Settings::get_settings();

		$this->assertSame(
			array(
				array( 'type' => 'text', 'value' => '/account?tab=profile' ),
				array( 'type' => 'otp', 'value' => '' ),
			),
			$public['provider']['pattern_variables'][0]['parts']
		);
	}

	public function test_styles_choice_values_and_branding_limits_round_trip(): void {
		$settings = new Settings();
		$settings->activate();

		$templates = array( 'basic', 'digikala', 'snapp', 'tapsi', 'occasion' );
		foreach ( $templates as $template ) {
			$submitted = Settings::defaults();
			$submitted['login_register']['template_id'] = $template;
			$result = $settings->save_settings( new WP_REST_Request( $submitted ) );
			$this->assertIsArray( $result, $template );
			$this->assertSame( $template, $result['login_register']['template_id'] );
			$this->assertSame( $result, Settings::get_settings() );
		}

		$choices = array(
			array( 'alignment' => 'left', 'logo_alignment' => 'center', 'site_name_position' => 'before' ),
			array( 'alignment' => 'center', 'logo_alignment' => 'right', 'site_name_position' => 'after' ),
			array( 'alignment' => 'right', 'logo_alignment' => 'left', 'site_name_position' => 'above' ),
			array( 'alignment' => 'left', 'logo_alignment' => 'right', 'site_name_position' => 'below' ),
		);
		foreach ( $choices as $choice ) {
			$submitted = Settings::defaults();
			$submitted['styles'] = array_merge(
				$submitted['styles'],
				$choice,
				array(
					'logo_enabled'      => false,
					'copyright_enabled' => false,
					'site_name'         => str_repeat( 'S', 100 ),
					'copyright_text'    => str_repeat( 'C', 250 ),
				)
			);

			$result = $settings->save_settings( new WP_REST_Request( $submitted ) );
			$this->assertIsArray( $result );
			foreach ( $choice as $field => $value ) {
				$this->assertSame( $value, $result['styles'][ $field ], $field );
			}
			$this->assertFalse( $result['styles']['logo_enabled'] );
			$this->assertFalse( $result['styles']['copyright_enabled'] );
			$this->assertSame( str_repeat( 'S', 100 ), $result['styles']['site_name'] );
			$this->assertSame( str_repeat( 'C', 250 ), $result['styles']['copyright_text'] );
			$this->assertSame( $result, Settings::get_settings() );
		}
	}

	public function test_styles_reject_invalid_choice_values_boolean_types_and_text_overflow(): void {
		$settings = new Settings();
		$settings->activate();

		$invalid_values = array(
			'alignment'         => array( 'justify', 'styles.alignment' ),
			'logo_alignment'    => array( 'justify', 'styles.logo_alignment' ),
			'site_name_position' => array( 'middle', 'styles.site_name_position' ),
			'site_name'         => array( str_repeat( 'S', 101 ), 'styles.site_name' ),
			'copyright_text'    => array( str_repeat( 'C', 251 ), 'styles.copyright_text' ),
			'logo_attachment_id' => array( -1, 'styles.logo_attachment_id' ),
		);
		foreach ( $invalid_values as $field => $case ) {
			$submitted = Settings::defaults();
			$submitted['styles'][ $field ] = $case[0];
			$error = $settings->save_settings( new WP_REST_Request( $submitted ) );
			$this->assertInstanceOf( WP_Error::class, $error, $field );
			$this->assertSame( $case[1], $error->get_error_data()['field'], $field );
		}

		foreach ( array( 'logo_enabled', 'copyright_enabled' ) as $field ) {
			$submitted = Settings::defaults();
			$submitted['styles'][ $field ] = 'false';
			$error = $settings->save_settings( new WP_REST_Request( $submitted ) );
			$this->assertInstanceOf( WP_Error::class, $error, $field );
			$this->assertSame( 'styles.' . $field, $error->get_error_data()['field'], $field );
		}
	}


	public function test_terms_page_selection_accepts_only_an_existing_published_local_page(): void {
		$settings = new Settings();
		$settings->activate();

		$GLOBALS['otp_test_posts'][701] = (object) array(
			'ID'          => 701,
			'post_type'   => 'page',
			'post_status' => 'publish',
		);
		$submitted = Settings::defaults();
		$submitted['styles']['terms_page_id'] = 701;
		$result = $settings->save_settings( new WP_REST_Request( $submitted ) );

		$this->assertIsArray( $result );
		$this->assertSame( 701, $result['styles']['terms_page_id'] );
		$this->assertSame( 701, Settings::get_settings()['styles']['terms_page_id'] );

		$GLOBALS['otp_test_posts'][702] = (object) array(
			'ID'          => 702,
			'post_type'   => 'page',
			'post_status' => 'draft',
		);
		$submitted['styles']['terms_page_id'] = 702;
		$error = $settings->save_settings( new WP_REST_Request( $submitted ) );
		$this->assertInstanceOf( WP_Error::class, $error );
		$this->assertSame( 'styles.terms_page_id', $error->get_error_data()['field'] );

		$GLOBALS['otp_test_posts'][703] = (object) array(
			'ID'          => 703,
			'post_type'   => 'post',
			'post_status' => 'publish',
		);
		$submitted['styles']['terms_page_id'] = 703;
		$error = $settings->save_settings( new WP_REST_Request( $submitted ) );
		$this->assertInstanceOf( WP_Error::class, $error );
		$this->assertSame( 'styles.terms_page_id', $error->get_error_data()['field'] );
	}

}
