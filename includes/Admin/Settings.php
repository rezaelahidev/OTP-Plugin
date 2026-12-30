<?php
/**
 * Owns persisted OTP settings, credential redaction, validation, and REST boundary.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Admin;

use WP_Error;
use WP_REST_Request;

/**
 * Registers, validates, and persists the settings-only administration contract.
 */
final class Settings {

	private const OPTION_NAME                  = 'melipayamak_otp_settings';
	private const REST_NAMESPACE               = 'melipayamak-otp/v1';
	private const REST_ROUTE                   = '/settings';
	private const MAX_CREDENTIAL_LENGTH        = 4096;
	private const MAX_USERNAME_LENGTH          = 255;
	private const AUTH_MODELS                  = array(
		'unconfigured',
		'legacy_webservice',
		'console_rest_auth_token',
	);
	private const CREDENTIAL_FIELDS            = array(
		'legacy_webservice' => array( 'username', 'password' ),
		'console_rest'      => array( 'auth_token' ),
	);
	private const RESTRICTED_ROLE_CAPABILITIES = array(
		'activate_plugins',
		'create_users',
		'delete_plugins',
		'delete_themes',
		'delete_users',
		'edit_files',
		'edit_plugins',
		'edit_themes',
		'edit_users',
		'install_plugins',
		'install_themes',
		'list_users',
		'manage_network_options',
		'manage_options',
		'manage_sites',
		'manage_network_users',
		'manage_network_plugins',
		'manage_network_themes',
		'promote_users',
		'remove_users',
		'switch_themes',
		'unfiltered_html',
		'update_plugins',
		'update_themes',
	);

	/**
	 * Registers the settings REST route.
	 */
	public function register(): void {
		add_action( 'rest_api_init', array( $this, 'register_rest_route' ) );
	}

	/**
	 * Adds the settings option on activation only when it is absent.
	 */
	public function activate(): void {
		add_option( self::OPTION_NAME, self::persisted_defaults(), '', false );
		self::maybe_upgrade();
	}

	/**
	 * Migrates legacy settings through schema v3 into the schema-v4 delivery-channel contract.
	 *
	 * The previously active provider.delivery_method determines the migrated
	 * sender mode: direct_otp becomes default and pattern becomes service.
	 * Missing, unconfigured, or unsupported provider methods fail closed to
	 * unconfigured; version 1 otp.sender_mode was UI-only. A non-empty
	 * otp.sender_line takes precedence over login_register.line_number.
	 * Legacy SmartSMSLogic and SendVoiceLogic flags are discarded because they
	 * never selected a production delivery operation.
	 *
	 * The schema version makes this migration idempotent.
	 */
	public static function maybe_upgrade(): void {
		$settings = get_option( self::OPTION_NAME, null );
		if ( ! is_array( $settings ) ) {
			return;
		}

		if ( ! isset( $settings['schema_version'] ) || ! is_int( $settings['schema_version'] ) ) {
			return;
		}
		$version = $settings['schema_version'];
		if ( 4 <= $version || ! in_array( $version, array( 1, 2, 3 ), true ) ) {
			return;
		}

		if ( 2 === $version ) {
			$otp = isset( $settings['otp'] ) && is_array( $settings['otp'] ) ? $settings['otp'] : array();
			if ( isset( $otp['sender_mode'] ) && 'specific' === $otp['sender_mode'] ) {
				$otp['sender_mode'] = 'default';
			}
			$otp['custom_message']      = isset( $otp['custom_message'] ) && is_string( $otp['custom_message'] ) ? $otp['custom_message'] : '';
			$settings['otp']            = $otp;
			$settings['schema_version'] = 3;
			update_option( self::OPTION_NAME, $settings, false );
			self::maybe_upgrade();
			return;
		}

		if ( 3 === $version ) {
			$otp   = isset( $settings['otp'] ) && is_array( $settings['otp'] ) ? $settings['otp'] : array();
			$mode  = isset( $otp['sender_mode'] ) && is_string( $otp['sender_mode'] ) ? $otp['sender_mode'] : 'unconfigured';
			$voice = 'voice' === $mode;
			$sms   = in_array( $mode, array( 'default', 'specific', 'service', 'smart' ), true );
			if ( $voice || ! $sms ) {
				$otp['sender_mode'] = 'unconfigured';
			}
			$settings['otp']            = $otp;
			$settings['delivery']       = array(
				'channels'        => array(
					'sms'   => array( 'enabled' => $sms ),
					'voice' => array( 'enabled' => $voice ),
				),
				'default_channel' => $voice ? 'voice' : ( $sms ? 'sms' : '' ),
			);
			$settings['schema_version'] = 4;
			update_option( self::OPTION_NAME, $settings, false );
			return;
		}

		$otp            = isset( $settings['otp'] ) && is_array( $settings['otp'] )
			? $settings['otp']
			: array();
		$provider       = isset( $settings['provider'] ) && is_array( $settings['provider'] )
			? $settings['provider']
			: array();
		$login_register = isset( $settings['login_register'] ) && is_array( $settings['login_register'] )
			? $settings['login_register']
			: array();

		// Version 1 sender_mode was not consumed by the runtime; never activate it.
		$mode = 'unconfigured';

		if ( array_key_exists( 'delivery_method', $provider ) ) {
			if ( 'direct_otp' === $provider['delivery_method'] ) {
				$mode = 'default';
			} elseif ( 'pattern' === $provider['delivery_method'] ) {
				$mode = 'service';
			} elseif ( 'unconfigured' !== $provider['delivery_method'] ) {
				$mode = 'unconfigured';
			}
		}

		$sender_line = isset( $otp['sender_line'] ) && is_string( $otp['sender_line'] )
			? $otp['sender_line']
			: '';
		if (
			'' === trim( $sender_line ) &&
			isset( $login_register['line_number'] ) &&
			is_string( $login_register['line_number'] )
		) {
			$sender_line = $login_register['line_number'];
		}

		$otp['sender_mode'] = $mode;
		$otp['sender_line'] = $sender_line;
		$settings['otp']    = $otp;

		if ( isset( $settings['login_register'] ) && is_array( $settings['login_register'] ) ) {
			unset( $settings['login_register']['line_number'] );
		}
		if ( isset( $settings['provider'] ) && is_array( $settings['provider'] ) ) {
			unset( $settings['provider']['delivery_method'] );
		}
		unset( $settings['general'] );
		$settings['schema_version'] = 3;

		update_option( self::OPTION_NAME, $settings, false );
		self::maybe_upgrade();
	}

	/**
	 * Registers the authenticated settings write endpoint.
	 */
	public function register_rest_route(): void {
		register_rest_route(
			self::REST_NAMESPACE,
			self::REST_ROUTE,
			array(
				'methods'             => 'POST',
				'callback'            => array( $this, 'save_settings' ),
				'permission_callback' => array( $this, 'permissions_check' ),
			)
		);
	}

	/**
	 * Returns the private option defaults, including empty credential fields.
	 *
	 * @return array Default persisted settings.
	 */
	private static function persisted_defaults(): array {
		$settings                = self::defaults();
		$settings['credentials'] = array(
			'auth_model'        => 'unconfigured',
			'legacy_webservice' => array(
				'username' => '',
				'password' => '',
			),
			'console_rest'      => array(
				'auth_token' => '',
			),
		);

		return $settings;
	}

	/**
	 * Checks administrator capability and the WordPress REST cookie nonce.
	 *
	 * @param WP_REST_Request $request Current REST request.
	 * @return true|WP_Error Whether the request may proceed.
	 */
	public function permissions_check( WP_REST_Request $request ) {
		if ( ! current_user_can( 'manage_options' ) ) {
			return new WP_Error(
				'rest_forbidden',
				__( 'You are not allowed to manage OTP settings.', 'melipayamak-otp' ),
				array( 'status' => 403 )
			);
		}

		if ( ! wp_verify_nonce( $request->get_header( 'X-WP-Nonce' ), 'wp_rest' ) ) {
			return new WP_Error(
				'rest_cookie_invalid_nonce',
				__( 'The REST nonce is missing or invalid. Refresh the page and try again.', 'melipayamak-otp' ),
				array( 'status' => 403 )
			);
		}

		return true;
	}

	/**
	 * Validates and atomically saves the complete settings object.
	 *
	 * @param WP_REST_Request $request Current REST request.
	 * @return array|WP_Error Normalized settings or a field-specific REST error.
	 */
	public function save_settings( WP_REST_Request $request ) {
		$submitted = $request->get_json_params();

		if ( ! is_array( $submitted ) ) {
			return $this->invalid_setting(
				'settings',
				__( 'Submit the complete settings object as a JSON object.', 'melipayamak-otp' )
			);
		}

		$credential_updates = array();
		if ( array_key_exists( 'credential_updates', $submitted ) ) {
			$credential_updates = $this->validate_credential_updates( $submitted['credential_updates'] );
			if ( is_wp_error( $credential_updates ) ) {
				return $credential_updates;
			}
			unset( $submitted['credential_updates'] );
		}

		$clear_profiles = array(
			'legacy_webservice' => false,
			'console_rest'      => false,
		);
		if ( array_key_exists( 'clear_profiles', $submitted ) ) {
			$clear_profiles = $this->validate_clear_profiles( $submitted['clear_profiles'] );
			if ( is_wp_error( $clear_profiles ) ) {
				return $clear_profiles;
			}
			unset( $submitted['clear_profiles'] );
		}

		$normalized = $this->validate_settings( $submitted );

		if ( is_wp_error( $normalized ) ) {
			return $normalized;
		}

		foreach ( $clear_profiles as $profile => $clear_profile ) {
			if ( $clear_profile && ! empty( $credential_updates[ $profile ] ) ) {
				foreach ( $credential_updates[ $profile ] as $value ) {
					if ( '' !== $value ) {
						return $this->invalid_setting(
							'credential_updates.' . $profile,
							__( 'A profile cannot be cleared and updated in the same request.', 'melipayamak-otp' )
						);
					}
				}
			}
		}

		$has_credential_write = $this->has_credential_write( $credential_updates, $clear_profiles );
		if ( $has_credential_write && ! self::credentials_may_be_saved_over_current_transport() ) {
			return new WP_Error(
				'otp_credentials_require_https',
				__(
					'Use HTTPS to save or clear credentials. For local development, set the WordPress environment type to local or configure the site host to resolve only to localhost or loopback addresses.',
					'melipayamak-otp'
				),
				array(
					'status' => 400,
					'field'  => 'credential_updates',
				)
			);
		}

		$stored = get_option( self::OPTION_NAME, array() );
		if ( ! is_array( $stored ) ) {
			$stored = array();
		}
		$stored_credentials = $this->stored_credentials( $stored );

		foreach ( $clear_profiles as $profile => $clear_profile ) {
			if ( $clear_profile ) {
				foreach ( self::CREDENTIAL_FIELDS[ $profile ] as $field ) {
					$stored_credentials[ $profile ][ $field ] = '';
				}
			}
		}

		foreach ( $credential_updates as $profile => $fields ) {
			foreach ( $fields as $field => $value ) {
				if ( '' !== $value ) {
					$stored_credentials[ $profile ][ $field ] = $value;
				}
			}
		}

		if (
			! empty( $normalized['delivery']['channels']['sms']['enabled'] ) &&
			( empty( $stored_credentials['legacy_webservice']['username'] ) || empty( $stored_credentials['legacy_webservice']['password'] ) )
		) {
			return $this->invalid_setting( 'delivery.channels.sms.enabled', __( 'Save both Legacy WebService username and password before enabling SMS delivery.', 'melipayamak-otp' ) );
		}
		if (
			! empty( $normalized['delivery']['channels']['voice']['enabled'] ) &&
			( empty( $stored_credentials['legacy_webservice']['username'] ) || empty( $stored_credentials['legacy_webservice']['password'] ) )
		) {
			return $this->invalid_setting( 'delivery.channels.voice.enabled', __( 'Save both Legacy WebService username and password before enabling voice delivery.', 'melipayamak-otp' ) );
		}

		$stored_credentials['auth_model'] = $normalized['credentials']['auth_model'];

		$persisted                = $normalized;
		$persisted['credentials'] = $stored_credentials;

		update_option( self::OPTION_NAME, $persisted, false );

		if ( get_option( self::OPTION_NAME ) !== $persisted ) {
			return new WP_Error(
				'otp_settings_save_failed',
				__( 'Settings could not be saved. Please try again.', 'melipayamak-otp' ),
				array(
					'status' => 500,
					'field'  => 'settings',
				)
			);
		}

		return $this->public_settings( $persisted );
	}

	/**
	 * Returns the stored settings for the capability-protected admin screen.
	 *
	 * @return array Persisted settings, or documented defaults if no option exists.
	 */
	public static function get_settings(): array {
		self::maybe_upgrade();
		$settings = get_option( self::OPTION_NAME, self::persisted_defaults() );
		$public   = self::public_settings( is_array( $settings ) ? $settings : self::defaults() );

		// Replace the previous built-in English default without overriding custom copy.
		if (
			isset( $public['styles']['copyright_text'] ) &&
			'Powered by MeliPayamak' === $public['styles']['copyright_text']
		) {
			$public['styles']['copyright_text'] = 'قدرت‌گرفته از ملی پیامک';
		}

		return $public;
	}

	/**
	 * Returns the schema version 4 defaults.
	 *
	 * @return array Default settings.
	 */
	public static function defaults(): array {
		return array(
			'schema_version' => 4,
			'delivery'       => array(
				'channels'        => array(
					'sms'   => array( 'enabled' => false ),
					'voice' => array( 'enabled' => false ),
				),
				'default_channel' => '',
			),
			'login_register' => array(
				'template_id'            => 'basic',
				'verification_mode'      => 'otp',
				'registration_enabled'   => true,
				'login_path_enabled'     => false,
				'login_path'             => '',
				'default_role'           => self::default_role(),
				'max_failed_attempts'    => 5,
				'lockout_minutes'        => 15,
				'fallback_bale_enabled'  => false,
				'fallback_voice_enabled' => false,
			),
			'provider'       => array(
				'pattern_body_id'   => 0,
				'pattern_variant'   => 'base_number2',
				'pattern_variables' => array(
					array(
						'parts' => array(
							array(
								'type'  => 'otp',
								'value' => '',
							),
						),
					),
				),
			),
			'otp'            => array(
				'length'               => 6,
				'expiry_seconds'       => 300,
				'resend_delay_seconds' => 60,
				'sender_mode'          => 'unconfigured',
				'sender_line'          => '',
				'custom_message'       => 'کد تأیید شما: {{otp}}',
				'smart_backup_lines'   => array( '', '', '' ),
			),
			'styles'         => array(
				'logo_enabled'       => true,
				'logo_attachment_id' => 0,
				'copyright_enabled'  => true,
				'copyright_text'     => 'قدرت‌گرفته از ملی پیامک',
				'background_color'   => '',
				'text_color'         => '',
				'accent_color'       => '',
				'border_color'       => '',
				'border_radius'      => -1,
				'content_width'      => 0,
				'spacing'            => 16,
				'font_size'          => 16,
				'alignment'          => 'center',
				'logo_alignment'     => 'center',
				'site_name'          => '',
				'site_name_position' => 'after',
				'terms_page_id'      => 0,
				// Retained for backward compatibility; no longer controls frontend presentation.
				'variation'          => 'standard',
			),
			'woocommerce'    => array(
				'checkout_enabled'            => false,
				'billing_phone_compatibility' => false,
				'force_login_before_checkout' => false,
			),
			'logs'           => array(
				'error_reports_enabled' => false,
			),
			'advanced'       => array(
				'custom_fields'    => array(),
				'webhook_enabled'  => false,
				'webhook_url'      => '',
				'redirect_page_id' => 0,
			),
			'credentials'    => array(
				'auth_model'        => 'unconfigured',
				'legacy_webservice' => array(
					'username_configured' => false,
					'password_configured' => false,
				),
				'console_rest'      => array(
					'auth_token_configured' => false,
				),
			),
		);
	}

	/**
	 * Validates and normalizes every field in the settings object.
	 *
	 * @param array $settings Submitted settings.
	 * @return array|WP_Error Normalized settings or the first validation error.
	 */
	private function validate_settings( array $settings ) {
		$error = $this->require_keys(
			$settings,
			array( 'schema_version', 'delivery', 'login_register', 'otp', 'provider', 'styles', 'woocommerce', 'logs', 'advanced', 'credentials' ),
			'settings'
		);

		if ( is_wp_error( $error ) ) {
			return $error;
		}

		if ( 4 !== ( isset( $settings['schema_version'] ) ? $settings['schema_version'] : null ) ) {
			return $this->invalid_setting( 'schema_version', __( 'Schema version must be 4.', 'melipayamak-otp' ) );
		}

		$delivery = $this->validate_group( $settings['delivery'], array( 'channels', 'default_channel' ), 'delivery' );
		if ( is_wp_error( $delivery ) ) {
			return $delivery;
		}
		$channels = $this->validate_group( $delivery['channels'], array( 'sms', 'voice' ), 'delivery.channels' );
		if ( is_wp_error( $channels ) ) {
			return $channels;
		}
		$sms_channel   = $this->validate_group( $channels['sms'], array( 'enabled' ), 'delivery.channels.sms' );
		$voice_channel = $this->validate_group( $channels['voice'], array( 'enabled' ), 'delivery.channels.voice' );
		if ( is_wp_error( $sms_channel ) ) {
			return $sms_channel;
		}
		if ( is_wp_error( $voice_channel ) ) {
			return $voice_channel;
		}
		if ( ! is_bool( $sms_channel['enabled'] ) || ! is_bool( $voice_channel['enabled'] ) ) {
			return $this->invalid_setting( 'delivery.channels', __( 'Choose whether each delivery channel is enabled.', 'melipayamak-otp' ) );
		}

		$login_register = $this->validate_group(
			$settings['login_register'],
			array(
				'template_id',
				'verification_mode',
				'registration_enabled',
				'login_path_enabled',
				'login_path',
				'default_role',
				'max_failed_attempts',
				'lockout_minutes',
				'fallback_bale_enabled',
				'fallback_voice_enabled',
			),
			'login_register'
		);

		if ( is_wp_error( $login_register ) ) {
			return $login_register;
		}

		$otp = $this->validate_group(
			$settings['otp'],
			array(
				'length',
				'expiry_seconds',
				'resend_delay_seconds',
				'sender_mode',
				'sender_line',
				'custom_message',
				'smart_backup_lines',
			),
			'otp'
		);

		if ( is_wp_error( $otp ) ) {
			return $otp;
		}

		$available_custom_fields = isset( $settings['advanced']['custom_fields'] ) && is_array( $settings['advanced']['custom_fields'] ) ? $settings['advanced']['custom_fields'] : array();
		$provider                = $this->validate_provider_settings(
			$settings['provider'],
			$available_custom_fields,
			$otp['sender_mode']
		);
		if ( is_wp_error( $provider ) ) {
			return $provider;
		}

		$default_channel = $delivery['default_channel'];
		if ( ! is_string( $default_channel ) || ! in_array( $default_channel, array( '', 'sms', 'voice' ), true ) ) {
			return $this->invalid_setting( 'delivery.default_channel', __( 'Choose a valid default delivery channel.', 'melipayamak-otp' ) );
		}
		if ( $sms_channel['enabled'] && 'unconfigured' === $otp['sender_mode'] ) {
			return $this->invalid_setting( 'delivery.channels.sms.enabled', __( 'Configure an SMS sender method before enabling SMS delivery.', 'melipayamak-otp' ) );
		}
		$enabled_channels = array();
		if ( $sms_channel['enabled'] ) {
			$enabled_channels[] = 'sms';
		}
		if ( $voice_channel['enabled'] ) {
			$enabled_channels[] = 'voice';
		}
		if (
			( 0 === count( $enabled_channels ) && '' !== $default_channel ) ||
			( 0 < count( $enabled_channels ) && ! in_array( $default_channel, $enabled_channels, true ) )
		) {
			return $this->invalid_setting( 'delivery.default_channel', __( 'The default delivery channel must be one of the enabled channels.', 'melipayamak-otp' ) );
		}

		$styles = $this->validate_group(
			$settings['styles'],
			array(
				'logo_enabled',
				'logo_attachment_id',
				'copyright_enabled',
				'copyright_text',
				'background_color',
				'text_color',
				'accent_color',
				'border_color',
				'border_radius',
				'content_width',
				'spacing',
				'font_size',
				'alignment',
				'logo_alignment',
				'site_name',
				'site_name_position',
				'terms_page_id',
				'variation',
			),
			'styles'
		);

		if ( is_wp_error( $styles ) ) {
			return $styles;
		}

		$woocommerce = $this->validate_group(
			$settings['woocommerce'],
			array( 'checkout_enabled', 'billing_phone_compatibility', 'force_login_before_checkout' ),
			'woocommerce'
		);

		if ( is_wp_error( $woocommerce ) ) {
			return $woocommerce;
		}

		$logs = $this->validate_group( $settings['logs'], array( 'error_reports_enabled' ), 'logs' );

		if ( is_wp_error( $logs ) ) {
			return $logs;
		}

		$advanced = $this->validate_group(
			$settings['advanced'],
			array( 'custom_fields', 'webhook_enabled', 'webhook_url', 'redirect_page_id' ),
			'advanced'
		);

		if ( is_wp_error( $advanced ) ) {
			return $advanced;
		}

		$credentials = $this->validate_group(
			$settings['credentials'],
			array( 'auth_model', 'legacy_webservice', 'console_rest' ),
			'credentials'
		);
		if ( is_wp_error( $credentials ) ) {
			return $credentials;
		}

		if ( ! is_string( $credentials['auth_model'] ) || ! in_array( $credentials['auth_model'], self::AUTH_MODELS, true ) ) {
			return $this->invalid_setting( 'credentials.auth_model', __( 'Choose an allowed authentication model.', 'melipayamak-otp' ) );
		}
		if ( $sms_channel['enabled'] && 'legacy_webservice' !== $credentials['auth_model'] ) {
			return $this->invalid_setting( 'delivery.channels.sms.enabled', __( 'Select the Legacy WebService profile above before enabling SMS delivery.', 'melipayamak-otp' ) );
		}
		if ( $voice_channel['enabled'] && 'legacy_webservice' !== $credentials['auth_model'] ) {
			return $this->invalid_setting( 'delivery.channels.voice.enabled', __( 'Select the Legacy WebService profile above to enable voice calls.', 'melipayamak-otp' ) );
		}

		$legacy_status = $this->validate_group(
			$credentials['legacy_webservice'],
			array( 'username_configured', 'password_configured' ),
			'credentials.legacy_webservice'
		);
		if ( is_wp_error( $legacy_status ) ) {
			return $legacy_status;
		}

		$console_status = $this->validate_group(
			$credentials['console_rest'],
			array( 'auth_token_configured' ),
			'credentials.console_rest'
		);
		if ( is_wp_error( $console_status ) ) {
			return $console_status;
		}

		$configured_fields = array(
			'credentials.legacy_webservice.username_configured' => $legacy_status['username_configured'],
			'credentials.legacy_webservice.password_configured' => $legacy_status['password_configured'],
			'credentials.console_rest.auth_token_configured'     => $console_status['auth_token_configured'],
		);
		foreach ( $configured_fields as $field => $configured ) {
			if ( ! is_bool( $configured ) ) {
				return $this->invalid_setting( $field, __( 'This value must be true or false.', 'melipayamak-otp' ) );
			}
		}

		$boolean_fields = array(
			'login_register.login_path_enabled',
			'login_register.registration_enabled',
			'login_register.fallback_bale_enabled',
			'login_register.fallback_voice_enabled',
			'styles.logo_enabled',
			'styles.copyright_enabled',
			'woocommerce.checkout_enabled',
			'woocommerce.billing_phone_compatibility',
			'woocommerce.force_login_before_checkout',
			'logs.error_reports_enabled',
			'advanced.webhook_enabled',
		);

		foreach ( $boolean_fields as $path ) {
			$value = $this->value_at_path( $settings, $path );

			if ( ! is_bool( $value ) ) {
				return $this->invalid_setting( $path, __( 'This value must be true or false.', 'melipayamak-otp' ) );
			}
		}

		if ( ! in_array( $login_register['verification_mode'], array( 'otp', 'password', 'both' ), true ) ) {
			return $this->invalid_setting( 'login_register.verification_mode', __( 'Choose OTP, password, or both verification methods.', 'melipayamak-otp' ) );
		}

		$login_register['template_id'] = $this->bounded_text( $login_register['template_id'], 'login_register.template_id', 100 );
		if ( is_wp_error( $login_register['template_id'] ) ) {
			return $login_register['template_id'];
		}
		if ( '' === $login_register['template_id'] ) {
			$login_register['template_id'] = 'basic';
		}
		if ( ! in_array( $login_register['template_id'], array( 'basic', 'digikala', 'snapp', 'tapsi', 'occasion' ), true ) ) {
			return $this->invalid_setting( 'login_register.template_id', __( 'Choose one of the available authentication templates.', 'melipayamak-otp' ) );
		}

		$login_register['login_path'] = $this->bounded_text( $login_register['login_path'], 'login_register.login_path', 200 );
		if ( is_wp_error( $login_register['login_path'] ) ) {
			return $login_register['login_path'];
		}

		if ( ! is_string( $login_register['default_role'] ) || ! in_array( $login_register['default_role'], $this->allowed_roles(), true ) ) {
			return $this->invalid_setting(
				'login_register.default_role',
				__( 'Choose an installed role other than administrator.', 'melipayamak-otp' )
			);
		}

		$error = $this->validate_integer_range( $login_register['max_failed_attempts'], 'login_register.max_failed_attempts', 1, 20 );
		if ( is_wp_error( $error ) ) {
			return $error;
		}

		$error = $this->validate_integer_range( $login_register['lockout_minutes'], 'login_register.lockout_minutes', 1, 1440 );
		if ( is_wp_error( $error ) ) {
			return $error;
		}

		$error = $this->validate_integer_range( $otp['length'], 'otp.length', 4, 8 );
		if ( is_wp_error( $error ) ) {
			return $error;
		}

		$error = $this->validate_integer_range( $otp['expiry_seconds'], 'otp.expiry_seconds', 30, 3600 );
		if ( is_wp_error( $error ) ) {
			return $error;
		}

		$error = $this->validate_integer_range( $otp['resend_delay_seconds'], 'otp.resend_delay_seconds', 1, 600 );
		if ( is_wp_error( $error ) ) {
			return $error;
		}

		if ( ! in_array( $otp['sender_mode'], array( 'unconfigured', 'default', 'specific', 'service', 'smart' ), true ) ) {
			return $this->invalid_setting( 'otp.sender_mode', __( 'Choose an allowed sender mode.', 'melipayamak-otp' ) );
		}

		$otp['sender_line'] = $this->bounded_text( $otp['sender_line'], 'otp.sender_line', 32 );
		if ( is_wp_error( $otp['sender_line'] ) ) {
			return $otp['sender_line'];
		}

		if ( in_array( $otp['sender_mode'], array( 'default', 'specific' ), true ) && '' === trim( $otp['sender_line'] ) ) {
			return $this->invalid_setting( 'otp.sender_line', __( 'A sender line is required for this delivery mode.', 'melipayamak-otp' ) );
		}

		if (
			! isset( $otp['custom_message'] ) ||
			! is_string( $otp['custom_message'] ) ||
			strlen( $otp['custom_message'] ) > 4000
		) {
			return $this->invalid_setting( 'otp.custom_message', __( 'Provide a message within the allowed length.', 'melipayamak-otp' ) );
		}
		$otp['custom_message'] = sanitize_textarea_field( $otp['custom_message'] );
		if (
			'specific' === $otp['sender_mode'] &&
			( '' === trim( $otp['custom_message'] ) || false === strpos( $otp['custom_message'], '{{otp}}' ) )
		) {
			return $this->invalid_setting( 'otp.custom_message', __( 'The custom message must contain the {{otp}} placeholder.', 'melipayamak-otp' ) );
		}

		if ( ! $this->is_list( $otp['smart_backup_lines'] ) || 3 !== count( $otp['smart_backup_lines'] ) ) {
			return $this->invalid_setting( 'otp.smart_backup_lines', __( 'Provide exactly three backup line values.', 'melipayamak-otp' ) );
		}

		foreach ( $otp['smart_backup_lines'] as $index => $line ) {
			$otp['smart_backup_lines'][ $index ] = $this->bounded_text(
				$line,
				'otp.smart_backup_lines.' . $index,
				32
			);

			if ( is_wp_error( $otp['smart_backup_lines'][ $index ] ) ) {
				return $otp['smart_backup_lines'][ $index ];
			}
		}

		if ( 'smart' === $otp['sender_mode'] && '' === trim( $otp['smart_backup_lines'][0] ) ) {
			return $this->invalid_setting( 'otp.smart_backup_lines.0', __( 'This setting is required.', 'melipayamak-otp' ) );
		}

		if ( ! is_int( $styles['logo_attachment_id'] ) || $styles['logo_attachment_id'] < 0 ) {
			return $this->invalid_setting( 'styles.logo_attachment_id', __( 'Choose a valid image from the media library.', 'melipayamak-otp' ) );
		}
		if ( $styles['logo_attachment_id'] > 0 && ! wp_attachment_is_image( $styles['logo_attachment_id'] ) ) {
			return $this->invalid_setting( 'styles.logo_attachment_id', __( 'The selected logo must be an image attachment from this site.', 'melipayamak-otp' ) );
		}
		$styles['copyright_text'] = $this->bounded_text( $styles['copyright_text'], 'styles.copyright_text', 250 );
		if ( is_wp_error( $styles['copyright_text'] ) ) {
			return $styles['copyright_text'];
		}
		$color_fields = array( 'background_color', 'text_color', 'accent_color', 'border_color' );
		foreach ( $color_fields as $field ) {
			if (
				! is_string( $styles[ $field ] ) ||
				( '' !== $styles[ $field ] && ! preg_match( '/^#(?:[a-fA-F0-9]{3}|[a-fA-F0-9]{6})$/', $styles[ $field ] ) )
			) {
				return $this->invalid_setting( 'styles.' . $field, __( 'Enter an empty value or a valid three- or six-digit hexadecimal color.', 'melipayamak-otp' ) );
			}
			$styles[ $field ] = strtolower( $styles[ $field ] );
		}

		$style_ranges = array(
			'border_radius' => array( -1, 40, -1 ),
			'content_width' => array( 0, 1000, 0 ),
			'spacing'       => array( 8, 48, null ),
			'font_size'     => array( 12, 24, null ),
		);
		foreach ( $style_ranges as $field => $range ) {
			$value = $styles[ $field ];
			if ( ! is_int( $value ) ) {
				return $this->invalid_setting( 'styles.' . $field, __( 'This value must be an integer.', 'melipayamak-otp' ) );
			}
			if ( null !== $range[2] && $range[2] === $value ) {
				continue;
			}
			if ( $value < $range[0] || $value > $range[1] || ( 'content_width' === $field && 0 !== $value && $value < 280 ) ) {
				return $this->invalid_setting( 'styles.' . $field, __( 'This value is outside the supported presentation range.', 'melipayamak-otp' ) );
			}
		}

		if ( ! is_string( $styles['alignment'] ) || ! in_array( $styles['alignment'], array( 'left', 'center', 'right' ), true ) ) {
			return $this->invalid_setting( 'styles.alignment', __( 'Choose left, center, or right alignment.', 'melipayamak-otp' ) );
		}

		if ( ! is_string( $styles['logo_alignment'] ) || ! in_array( $styles['logo_alignment'], array( 'left', 'center', 'right' ), true ) ) {
			return $this->invalid_setting( 'styles.logo_alignment', __( 'Choose left, center, or right logo alignment.', 'melipayamak-otp' ) );
		}
		if ( ! is_string( $styles['site_name_position'] ) || ! in_array( $styles['site_name_position'], array( 'before', 'after', 'above', 'below' ), true ) ) {
			return $this->invalid_setting( 'styles.site_name_position', __( 'Choose a valid site-name position.', 'melipayamak-otp' ) );
		}
		$styles['site_name'] = $this->bounded_text( $styles['site_name'], 'styles.site_name', 100 );
		if ( is_wp_error( $styles['site_name'] ) ) {
			return $styles['site_name'];
		}
		$error = $this->validate_page_id( $styles['terms_page_id'], 'styles.terms_page_id', true );
		if ( is_wp_error( $error ) ) {
			return $error;
		}

		// The legacy variation is accepted and preserved, but is no longer rendered.
		if ( ! in_array( $styles['variation'], array( 'standard', 'compact', 'minimal' ), true ) ) {
			return $this->invalid_setting( 'styles.variation', __( 'Choose an allowed legacy form style.', 'melipayamak-otp' ) );
		}

		$custom_fields = $this->validate_custom_fields( $advanced['custom_fields'] );
		if ( is_wp_error( $custom_fields ) ) {
			return $custom_fields;
		}

		if ( ! is_bool( $advanced['webhook_enabled'] ) ) {
			return $this->invalid_setting( 'advanced.webhook_enabled', __( 'This value must be true or false.', 'melipayamak-otp' ) );
		}

		$webhook_url = $this->validate_url( $advanced['webhook_url'], 'advanced.webhook_url' );
		if ( is_wp_error( $webhook_url ) ) {
			return $webhook_url;
		}

		$error = $this->validate_page_id( $advanced['redirect_page_id'] );
		if ( is_wp_error( $error ) ) {
			return $error;
		}

		return array(
			'schema_version' => 4,
			'delivery'       => array(
				'channels'        => array(
					'sms'   => array( 'enabled' => $sms_channel['enabled'] ),
					'voice' => array( 'enabled' => $voice_channel['enabled'] ),
				),
				'default_channel' => $default_channel,
			),
			'login_register' => array(
				'template_id'            => $login_register['template_id'],
				'verification_mode'      => $login_register['verification_mode'],
				'registration_enabled'   => $login_register['registration_enabled'],
				'login_path_enabled'     => $login_register['login_path_enabled'],
				'login_path'             => $login_register['login_path'],
				'default_role'           => $login_register['default_role'],
				'max_failed_attempts'    => $login_register['max_failed_attempts'],
				'lockout_minutes'        => $login_register['lockout_minutes'],
				'fallback_bale_enabled'  => $login_register['fallback_bale_enabled'],
				'fallback_voice_enabled' => $login_register['fallback_voice_enabled'],
			),
			'otp'            => array(
				'length'               => $otp['length'],
				'expiry_seconds'       => $otp['expiry_seconds'],
				'resend_delay_seconds' => $otp['resend_delay_seconds'],
				'sender_mode'          => $otp['sender_mode'],
				'sender_line'          => $otp['sender_line'],
				'custom_message'       => $otp['custom_message'],
				'smart_backup_lines'   => $otp['smart_backup_lines'],
			),
			'provider'       => $provider,
			'styles'         => array(
				'logo_enabled'       => $styles['logo_enabled'],
				'logo_attachment_id' => $styles['logo_attachment_id'],
				'copyright_enabled'  => $styles['copyright_enabled'],
				'copyright_text'     => $styles['copyright_text'],
				'background_color'   => $styles['background_color'],
				'text_color'         => $styles['text_color'],
				'accent_color'       => $styles['accent_color'],
				'border_color'       => $styles['border_color'],
				'border_radius'      => $styles['border_radius'],
				'content_width'      => $styles['content_width'],
				'spacing'            => $styles['spacing'],
				'font_size'          => $styles['font_size'],
				'alignment'          => $styles['alignment'],
				'logo_alignment'     => $styles['logo_alignment'],
				'site_name'          => $styles['site_name'],
				'site_name_position' => $styles['site_name_position'],
				'terms_page_id'      => $styles['terms_page_id'],
				'variation'          => $styles['variation'],
			),
			'woocommerce'    => array(
				'checkout_enabled'            => $woocommerce['checkout_enabled'],
				'billing_phone_compatibility' => $woocommerce['billing_phone_compatibility'],
				'force_login_before_checkout' => $woocommerce['force_login_before_checkout'],
			),
			'logs'           => array(
				'error_reports_enabled' => $logs['error_reports_enabled'],
			),
			'advanced'       => array(
				'custom_fields'    => $custom_fields,
				'webhook_enabled'  => $advanced['webhook_enabled'],
				'webhook_url'      => $webhook_url,
				'redirect_page_id' => $advanced['redirect_page_id'],
			),
			'credentials'    => array(
				'auth_model'        => $credentials['auth_model'],
				'legacy_webservice' => array(
					'username_configured' => $legacy_status['username_configured'],
					'password_configured' => $legacy_status['password_configured'],
				),
				'console_rest'      => array(
					'auth_token_configured' => $console_status['auth_token_configured'],
				),
			),
		);
	}

	/**
	 * Validates the MeliPayamak approved-pattern configuration.
	 *
	 * @param mixed  $settings Submitted provider settings.
	 * @param array  $available_custom_fields Allowlisted registration fields.
	 * @param string $sender_mode Configured sender mode.
	 * @return array|WP_Error Normalized provider settings or a field error.
	 */
	private function validate_provider_settings(
		$settings,
		array $available_custom_fields = array(),
		$sender_mode = 'unconfigured'
	) {
		$provider = $this->validate_group(
			$settings,
			array( 'pattern_body_id', 'pattern_variant', 'pattern_variables' ),
			'provider'
		);
		if ( is_wp_error( $provider ) ) {
			return $provider;
		}

		if ( ! is_int( $provider['pattern_body_id'] ) || $provider['pattern_body_id'] < 0 || $provider['pattern_body_id'] > 2147483647 ) {
			return $this->invalid_setting( 'provider.pattern_body_id', __( 'Pattern body ID must be a positive integer.', 'melipayamak-otp' ) );
		}

		// Keep the legacy field in the settings schema for backward compatibility.
		// Runtime delivery always uses the standardized semicolon-delimited REST operation.

		$variables = $provider['pattern_variables'];
		if ( ! is_array( $variables ) || ! $this->is_list( $variables ) || count( $variables ) < 1 || count( $variables ) > 10 ) {
			return $this->invalid_setting( 'provider.pattern_variables', __( 'Provide between one and ten ordered pattern variables.', 'melipayamak-otp' ) );
		}

		$normalized_variables = array();
		$otp_count            = 0;
		$allowed_types        = array(
			'otp',
			'text',
			'user_login',
			'user_display_name',
			'user_first_name',
			'user_last_name',
			'user_nickname',
			'user_role',
			'user_custom_field',
			'user_billing_first_name',
			'user_billing_last_name',
			'user_billing_company',
			'site_name',
			'site_description',
		);
		foreach ( $variables as $index => $variable ) {
			$field = 'provider.pattern_variables.' . $index;
			if ( ! is_array( $variable ) ) {
				return $this->invalid_setting( $field, __( 'Each pattern argument must be an object.', 'melipayamak-otp' ) );
			}
			// Normalize legacy flat entries as a single-part argument.
			if ( isset( $variable['type'], $variable['value'] ) && ! isset( $variable['parts'] ) ) {
				$variable = array( 'parts' => array( $variable ) );
			}
			if ( ! isset( $variable['parts'] ) || ! is_array( $variable['parts'] ) || ! $this->is_list( $variable['parts'] ) ||
				count( $variable['parts'] ) < 1 || count( $variable['parts'] ) > 10 ) {
				return $this->invalid_setting( $field . '.parts', __( 'Each pattern argument must contain between one and ten ordered parts.', 'melipayamak-otp' ) );
			}
			$normalized_parts = array();
			foreach ( $variable['parts'] as $part_index => $part ) {
				$part_field = $field . '.parts.' . $part_index;
				if ( ! is_array( $part ) || ! isset( $part['type'], $part['value'] ) ||
					! is_string( $part['type'] ) || ! is_string( $part['value'] ) ||
					! in_array( $part['type'], $allowed_types, true ) ) {
					return $this->invalid_setting( $part_field, __( 'Choose a supported pattern variable type and provide a string value.', 'melipayamak-otp' ) );
				}
				$type  = $part['type'];
				$value = $part['value'];
				if ( 'otp' === $type ) {
					++$otp_count;
					if ( '' !== $value ) {
						return $this->invalid_setting( $part_field . '.value', __( 'The OTP placeholder value must remain empty.', 'melipayamak-otp' ) );
					}
				} elseif ( 'text' === $type ) {
					$value = $this->bounded_text( $value, $part_field . '.value', 100 );
					if ( is_wp_error( $value ) || '' === trim( $value ) || false !== strpos( $value, ';' ) ) {
						return is_wp_error( $value ) ? $value : $this->invalid_setting( $part_field . '.value', __( 'Fixed text must be non-empty and cannot contain semicolons.', 'melipayamak-otp' ) );
					}
					if ( ! \Melipayamak\Otp\Provider\MeliPayamakPatternVariableResolver::is_valid_fixed_text( $value ) ) {
						return $this->invalid_setting( $part_field . '.value', __( 'Fixed text must be non-empty and cannot contain semicolons.', 'melipayamak-otp' ) );
					}
				} elseif ( 'user_custom_field' === $type ) {
					$value          = $this->bounded_text( $value, $part_field . '.value', 50 );
					$available_keys = array();
					foreach ( $available_custom_fields as $custom_field ) {
						if ( is_array( $custom_field ) && isset( $custom_field['key'] ) && is_string( $custom_field['key'] ) ) {
							$available_keys[] = $custom_field['key'];
						}
					}
					if ( is_wp_error( $value ) || ! in_array( $value, $available_keys, true ) ) {
						return $this->invalid_setting( $part_field . '.value', __( 'Choose an available registration custom field.', 'melipayamak-otp' ) );
					}
				} elseif ( '' !== $value ) {
					return $this->invalid_setting( $part_field . '.value', __( 'Dynamic pattern variables do not accept a custom value.', 'melipayamak-otp' ) );
				}
				$normalized_parts[] = array(
					'type'  => $type,
					'value' => $value,
				);
			}
			$normalized_variables[] = array( 'parts' => $normalized_parts );
		}

		if ( $otp_count < 1 ) {
			return $this->invalid_setting( 'provider.pattern_variables', __( 'An approved pattern must contain at least one OTP placeholder.', 'melipayamak-otp' ) );
		}
		if ( 'service' === $sender_mode && $provider['pattern_body_id'] < 1 ) {
			return $this->invalid_setting( 'provider.pattern_body_id', __( 'Enter the approved pattern body ID before selecting pattern delivery.', 'melipayamak-otp' ) );
		}

		return array(
			'pattern_body_id'   => $provider['pattern_body_id'],
			'pattern_variant'   => 'base_number2',
			'pattern_variables' => $normalized_variables,
		);
	}

	/**
	 * Validates partial credential field updates without altering secret contents.
	 *
	 * @param mixed $updates Submitted credential updates.
	 * @return array|WP_Error Validated partial updates or an error.
	 */
	private function validate_credential_updates( $updates ) {
		if ( ! is_array( $updates ) ) {
			return $this->invalid_setting( 'credential_updates', __( 'Credential updates must be an object.', 'melipayamak-otp' ) );
		}

		foreach ( array_keys( $updates ) as $profile ) {
			if ( ! is_string( $profile ) || ! array_key_exists( $profile, self::CREDENTIAL_FIELDS ) ) {
				return $this->invalid_setting( 'credential_updates', __( 'Choose a supported credential profile.', 'melipayamak-otp' ) );
			}

			if ( ! is_array( $updates[ $profile ] ) ) {
				return $this->invalid_setting(
					'credential_updates.' . $profile,
					__( 'Credential fields must be an object.', 'melipayamak-otp' )
				);
			}

			foreach ( $updates[ $profile ] as $field => $value ) {
				if ( ! is_string( $field ) || ! in_array( $field, self::CREDENTIAL_FIELDS[ $profile ], true ) ) {
					return $this->invalid_setting(
						'credential_updates.' . $profile,
						__( 'Unknown credential field.', 'melipayamak-otp' )
					);
				}

				$limit = 'username' === $field ? self::MAX_USERNAME_LENGTH : self::MAX_CREDENTIAL_LENGTH;
				if ( ! is_string( $value ) || strlen( $value ) > $limit ) {
					return $this->invalid_setting(
						'credential_updates.' . $profile . '.' . $field,
						__( 'Credential text exceeds the allowed length or has an invalid type.', 'melipayamak-otp' )
					);
				}
			}
		}

		return $updates;
	}

	/**
	 * Validates the profile-clear request flags.
	 *
	 * @param mixed $profiles Submitted clear flags.
	 * @return array|WP_Error Validated clear flags or an error.
	 */
	private function validate_clear_profiles( $profiles ) {
		if ( ! is_array( $profiles ) ) {
			return $this->invalid_setting( 'clear_profiles', __( 'Profile clear flags must be an object.', 'melipayamak-otp' ) );
		}

		$keys  = array( 'legacy_webservice', 'console_rest' );
		$error = $this->require_keys( $profiles, $keys, 'clear_profiles' );
		if ( is_wp_error( $error ) ) {
			return $error;
		}

		foreach ( $keys as $profile ) {
			if ( ! is_bool( $profiles[ $profile ] ) ) {
				return $this->invalid_setting(
					'clear_profiles.' . $profile,
					__( 'This value must be true or false.', 'melipayamak-otp' )
				);
			}
		}

		return $profiles;
	}

	/**
	 * Determines whether the request adds, replaces, or clears credential data.
	 *
	 * @param array $updates Validated credential updates.
	 * @param array $clear_profiles Validated profile clear flags.
	 * @return bool Whether credentials would be written.
	 */
	private function has_credential_write( array $updates, array $clear_profiles ): bool {
		foreach ( $clear_profiles as $clear_profile ) {
			if ( $clear_profile ) {
				return true;
			}
		}

		foreach ( $updates as $fields ) {
			foreach ( $fields as $value ) {
				if ( '' !== $value ) {
					return true;
				}
			}
		}

		return false;
	}

	/**
	 * Checks transport security or the narrowly-defined local development exception.
	 *
	 * @return bool Whether credential persistence is allowed over the current transport.
	 */
	public static function credentials_may_be_saved_over_current_transport(): bool {
		if ( is_ssl() ) {
			return true;
		}

		if ( function_exists( 'wp_get_environment_type' ) && 'local' === wp_get_environment_type() ) {
			return true;
		}

		$site_host = wp_parse_url( site_url(), PHP_URL_HOST );
		if ( ! is_string( $site_host ) || '' === $site_host ) {
			return false;
		}

		$site_host = strtolower( trim( $site_host, '[]' ) );
		if ( 'localhost' === rtrim( $site_host, '.' ) || self::is_loopback_address( $site_host ) ) {
			return true;
		}
		if ( false !== filter_var( $site_host, FILTER_VALIDATE_IP ) ) {
			return false;
		}

		if ( ! function_exists( 'dns_get_record' ) || ! defined( 'DNS_A' ) || ! defined( 'DNS_AAAA' ) ) {
			return false;
		}

		$records = dns_get_record( $site_host, DNS_A | DNS_AAAA );
		if ( ! is_array( $records ) || empty( $records ) ) {
			return false;
		}

		$addresses = array();
		foreach ( $records as $record ) {
			if ( isset( $record['type'], $record['ip'] ) && 'A' === $record['type'] ) {
				$addresses[] = $record['ip'];
			} elseif ( isset( $record['type'], $record['ipv6'] ) && 'AAAA' === $record['type'] ) {
				$addresses[] = $record['ipv6'];
			}
		}

		if ( empty( $addresses ) ) {
			return false;
		}

		foreach ( $addresses as $address ) {
			if ( ! self::is_loopback_address( $address ) ) {
				return false;
			}
		}

		return true;
	}

	/**
	 * Identifies IPv4 127/8 and IPv6 ::1 addresses only.
	 *
	 * @param string $address Address to inspect.
	 * @return bool Whether the address is loopback.
	 */
	private static function is_loopback_address( string $address ): bool {
		if ( false === filter_var( $address, FILTER_VALIDATE_IP ) ) {
			return false;
		}

		$packed = inet_pton( $address );
		if ( false === $packed ) {
			return false;
		}

		if ( 4 === strlen( $packed ) ) {
			return 127 === ord( $packed[0] );
		}

		return 16 === strlen( $packed ) && inet_pton( '::1' ) === $packed;
	}

	/**
	 * Reads credential storage with safe defaults for pre-credential options.
	 *
	 * @param array $settings Persisted settings option.
	 * @return array Stored credential profile values.
	 */
	private function stored_credentials( array $settings ): array {
		$defaults = array(
			'auth_model'        => 'unconfigured',
			'legacy_webservice' => array(
				'username' => '',
				'password' => '',
			),
			'console_rest'      => array(
				'auth_token' => '',
			),
		);
		$stored   = isset( $settings['credentials'] ) && is_array( $settings['credentials'] )
			? $settings['credentials']
			: array();

		foreach ( self::AUTH_MODELS as $model ) {
			if ( isset( $stored['auth_model'] ) && $stored['auth_model'] === $model ) {
				$defaults['auth_model'] = $model;
				break;
			}
		}

		foreach ( self::CREDENTIAL_FIELDS as $profile => $fields ) {
			$profile_values = isset( $stored[ $profile ] ) && is_array( $stored[ $profile ] )
				? $stored[ $profile ]
				: array();
			foreach ( $fields as $field ) {
				if ( isset( $profile_values[ $field ] ) && is_string( $profile_values[ $field ] ) ) {
					$defaults[ $profile ][ $field ] = $profile_values[ $field ];
				}
			}
		}

		return $defaults;
	}

	/**
	 * Projects persisted settings to the public DTO without credential values.
	 *
	 * @param array $settings Persisted settings.
	 * @return array Public settings DTO.
	 */
	private static function public_settings( array $settings ): array {
		$public = self::defaults();
		foreach ( $public as $key => $default_value ) {
			if ( 'credentials' !== $key && array_key_exists( $key, $settings ) ) {
				if ( in_array( $key, array( 'delivery', 'login_register', 'styles', 'provider' ), true ) && is_array( $settings[ $key ] ) ) {
					$public[ $key ] = array_merge( $default_value, $settings[ $key ] );
					if ( 'login_register' === $key && empty( $public[ $key ]['template_id'] ) ) {
						$public[ $key ]['template_id'] = 'basic';
					}
				} else {
					$public[ $key ] = $settings[ $key ];
				}
			}
		}

		// Present legacy flat variables to the current admin as one-part arguments.
		if ( isset( $public['provider']['pattern_variables'] ) && is_array( $public['provider']['pattern_variables'] ) ) {
			$normalized = array();
			foreach ( $public['provider']['pattern_variables'] as $argument ) {
				if ( is_array( $argument ) && isset( $argument['type'], $argument['value'] ) && ! isset( $argument['parts'] ) ) {
					$normalized[] = array(
						'parts' => array(
							array(
								'type'  => $argument['type'],
								'value' => $argument['value'],
							),
						),
					);
				} elseif ( is_array( $argument ) && isset( $argument['parts'] ) && is_array( $argument['parts'] ) ) {
					$parts = array();
					foreach ( $argument['parts'] as $part ) {
						if ( is_array( $part ) && isset( $part['type'], $part['value'] ) ) {
							$parts[] = array(
								'type'  => $part['type'],
								'value' => $part['value'],
							);
						}
					}
					$normalized[] = array( 'parts' => $parts );
				}
			}
			$public['provider']['pattern_variables'] = $normalized;
		}

		$credentials = isset( $settings['credentials'] ) && is_array( $settings['credentials'] )
			? $settings['credentials']
			: array();
		$legacy      = isset( $credentials['legacy_webservice'] ) && is_array( $credentials['legacy_webservice'] )
			? $credentials['legacy_webservice']
			: array();
		$console     = isset( $credentials['console_rest'] ) && is_array( $credentials['console_rest'] )
			? $credentials['console_rest']
			: array();

		return array_merge(
			$public,
			array(
				'credentials' => array(
					'auth_model'        => isset( $credentials['auth_model'] ) && in_array( $credentials['auth_model'], self::AUTH_MODELS, true )
						? $credentials['auth_model']
						: 'unconfigured',
					'legacy_webservice' => array(
						'username_configured' => isset( $legacy['username'] ) && is_string( $legacy['username'] ) && '' !== $legacy['username'],
						'password_configured' => isset( $legacy['password'] ) && is_string( $legacy['password'] ) && '' !== $legacy['password'],
						'username_masked'     => self::masked_credential_preview( $legacy['username'] ?? '' ),
						'password_masked'     => self::masked_credential_preview( $legacy['password'] ?? '' ),
					),
					'console_rest'      => array(
						'auth_token_configured' => isset( $console['auth_token'] ) && is_string( $console['auth_token'] ) && '' !== $console['auth_token'],
						'auth_token_masked'     => self::masked_credential_preview( $console['auth_token'] ?? '' ),
					),
				),
			)
		);
	}

	/**
	 * Builds a display-only credential preview without returning the stored secret.
	 *
	 * The first and last two characters are retained for recognition; the middle
	 * is replaced with a fixed mask so the original value and its length are not
	 * exposed to the browser.
	 *
	 * @param mixed $value Stored credential value.
	 * @return string Masked display value, or an empty string when not configured.
	 */
	private static function masked_credential_preview( $value ): string {
		if ( ! is_string( $value ) || '' === $value ) {
			return '';
		}

		if ( strlen( $value ) <= 4 ) {
			return '********';
		}

		return substr( $value, 0, 2 ) . '********' . substr( $value, -2 );
	}

	/**
	 * Validates an associative settings group and rejects missing or unknown keys.
	 *
	 * @param mixed  $group    Submitted group.
	 * @param array  $keys     Allowed keys.
	 * @param string $field    Group name.
	 * @return array|WP_Error Validated group or an error.
	 */
	private function validate_group( $group, array $keys, string $field ) {
		if ( ! is_array( $group ) ) {
			return $this->invalid_setting( $field, __( 'This settings group must be an object.', 'melipayamak-otp' ) );
		}

		$error = $this->require_keys( $group, $keys, $field );

		return is_wp_error( $error ) ? $error : $group;
	}

	/**
	 * Requires an exact set of object keys.
	 *
	 * @param array  $value Submitted object.
	 * @param array  $keys  Expected keys.
	 * @param string $field Field path.
	 * @return true|WP_Error Whether the keys match.
	 */
	private function require_keys( array $value, array $keys, string $field ) {
		foreach ( array_keys( $value ) as $key ) {
			if ( ! is_string( $key ) || ! in_array( $key, $keys, true ) ) {
				return $this->invalid_setting( $field . '.' . (string) $key, __( 'Unknown setting key.', 'melipayamak-otp' ) );
			}
		}

		foreach ( $keys as $key ) {
			if ( ! array_key_exists( $key, $value ) ) {
				return $this->invalid_setting( $field . '.' . $key, __( 'This setting is required.', 'melipayamak-otp' ) );
			}
		}

		return true;
	}

	/**
	 * Validates custom-field definitions and their select choices.
	 *
	 * @param mixed $fields Submitted definitions.
	 * @return array|WP_Error Normalized fields or an error.
	 */
	private function validate_custom_fields( $fields ) {
		if ( ! is_array( $fields ) || ! $this->is_list( $fields ) || count( $fields ) > 20 ) {
			return $this->invalid_setting( 'advanced.custom_fields', __( 'Provide no more than 20 custom fields.', 'melipayamak-otp' ) );
		}

		$normalized = array();
		$seen_keys  = array();
		$reserved   = array(
			'action',
			'email',
			'id',
			'nonce',
			'otp',
			'otp_code',
			'password',
			'role',
			'submit',
			'user_email',
			'user_id',
			'user_login',
			'user_pass',
			'username',
		);

		foreach ( $fields as $index => $field ) {
			$field_path = 'advanced.custom_fields.' . $index;

			if ( ! is_array( $field ) ) {
				return $this->invalid_setting( $field_path, __( 'Each custom field must be an object.', 'melipayamak-otp' ) );
			}

			$error = $this->require_keys( $field, array( 'label', 'key', 'type', 'required', 'options' ), $field_path );
			if ( is_wp_error( $error ) ) {
				return $error;
			}

			$label = $this->bounded_text( $field['label'], $field_path . '.label', 100 );
			if ( is_wp_error( $label ) || '' === trim( $label ) ) {
				return is_wp_error( $label )
					? $label
					: $this->invalid_setting( $field_path . '.label', __( 'A custom field label is required.', 'melipayamak-otp' ) );
			}

			if ( ! is_string( $field['key'] ) || strlen( $field['key'] ) > 60 ) {
				return $this->invalid_setting( $field_path . '.key', __( 'Provide a valid machine key.', 'melipayamak-otp' ) );
			}

			$key = sanitize_key( $field['key'] );
			if ( ! preg_match( '/^[a-z][a-z0-9_]{0,39}$/', $key ) || in_array( $key, $reserved, true ) ) {
				return $this->invalid_setting( $field_path . '.key', __( 'This machine key is invalid or reserved.', 'melipayamak-otp' ) );
			}

			if ( in_array( $key, $seen_keys, true ) ) {
				return $this->invalid_setting( $field_path . '.key', __( 'Machine keys must be unique.', 'melipayamak-otp' ) );
			}
			$seen_keys[] = $key;

			$allowed_types = array( 'text', 'email', 'phone', 'select', 'checkbox' );
			if ( ! is_string( $field['type'] ) || ! in_array( $field['type'], $allowed_types, true ) ) {
				return $this->invalid_setting( $field_path . '.type', __( 'Choose an allowed custom field type.', 'melipayamak-otp' ) );
			}

			if ( ! is_bool( $field['required'] ) ) {
				return $this->invalid_setting( $field_path . '.required', __( 'This value must be true or false.', 'melipayamak-otp' ) );
			}

			if ( ! is_array( $field['options'] ) || ! $this->is_list( $field['options'] ) || count( $field['options'] ) > 50 ) {
				return $this->invalid_setting( $field_path . '.options', __( 'Provide no more than 50 select choices.', 'melipayamak-otp' ) );
			}

			if ( 'select' !== $field['type'] && ! empty( $field['options'] ) ) {
				return $this->invalid_setting( $field_path . '.options', __( 'Choices are only allowed for select fields.', 'melipayamak-otp' ) );
			}

			if ( 'select' === $field['type'] && empty( $field['options'] ) ) {
				return $this->invalid_setting( $field_path . '.options', __( 'Select fields require at least one choice.', 'melipayamak-otp' ) );
			}

			$options = array();
			foreach ( $field['options'] as $option_index => $option ) {
				$option_path = $field_path . '.options.' . $option_index;
				$option      = $this->bounded_text( $option, $option_path, 100 );

				if ( is_wp_error( $option ) || '' === trim( $option ) ) {
					return is_wp_error( $option )
						? $option
						: $this->invalid_setting( $option_path, __( 'Choice text cannot be empty.', 'melipayamak-otp' ) );
				}

				if ( in_array( $option, $options, true ) ) {
					return $this->invalid_setting( $option_path, __( 'Select choices must be unique.', 'melipayamak-otp' ) );
				}
				$options[] = $option;
			}

			$normalized[] = array(
				'label'    => $label,
				'key'      => $key,
				'type'     => $field['type'],
				'required' => $field['required'],
				'options'  => $options,
			);
		}

		return $normalized;
	}

	/**
	 * Validates and sanitizes a bounded single-line text value.
	 *
	 * @param mixed  $value Submitted value.
	 * @param string $field Field path.
	 * @param int    $limit Maximum byte length.
	 * @return string|WP_Error Sanitized value or an error.
	 */
	private function bounded_text( $value, string $field, int $limit ) {
		if ( ! is_string( $value ) || strlen( $value ) > $limit ) {
			return $this->invalid_setting( $field, __( 'Provide text within the allowed length.', 'melipayamak-otp' ) );
		}

		$sanitized = sanitize_text_field( $value );

		if ( strlen( $sanitized ) > $limit ) {
			return $this->invalid_setting( $field, __( 'Provide text within the allowed length.', 'melipayamak-otp' ) );
		}

		return $sanitized;
	}

	/**
	 * Validates an HTTP(S) URL without making a network request.
	 *
	 * @param mixed  $value Submitted URL.
	 * @param string $field Field path.
	 * @return string|WP_Error Sanitized URL or an error.
	 */
	private function validate_url( $value, string $field ) {
		if ( ! is_string( $value ) || strlen( $value ) > 2048 ) {
			return $this->invalid_setting( $field, __( 'Provide a valid URL no longer than 2048 characters.', 'melipayamak-otp' ) );
		}

		if ( '' === $value ) {
			return '';
		}

		$url   = esc_url_raw( $value, array( 'http', 'https' ) );
		$parts = is_string( $url ) ? wp_parse_url( $url ) : false;

		if (
			! is_array( $parts )
			|| empty( $parts['host'] )
			|| ! isset( $parts['scheme'] )
			|| ! in_array( strtolower( $parts['scheme'] ), array( 'http', 'https' ), true )
			|| false === filter_var( $url, FILTER_VALIDATE_URL )
		) {
			return $this->invalid_setting( $field, __( 'Provide a valid HTTP or HTTPS URL.', 'melipayamak-otp' ) );
		}

		return $url;
	}

	/**
	 * Checks integer type and inclusive bounds.
	 *
	 * @param mixed  $value Submitted value.
	 * @param string $field Field path.
	 * @param int    $minimum Minimum allowed value.
	 * @param int    $maximum Maximum allowed value.
	 * @return true|WP_Error Whether the value is valid.
	 */
	private function validate_integer_range( $value, string $field, int $minimum, int $maximum ) {
		if ( ! is_int( $value ) || $value < $minimum || $value > $maximum ) {
			return $this->invalid_setting(
				$field,
				sprintf(
					/* translators: 1: minimum value, 2: maximum value. */
					__( 'Enter a whole number from %1$d to %2$d.', 'melipayamak-otp' ),
					$minimum,
					$maximum
				)
			);
		}

		return true;
	}

	/**
	 * Restricts page destinations to existing local WordPress pages.
	 *
	 * @param mixed  $page_id Submitted page ID.
	 * @param string $field Settings field path for errors.
	 * @param bool   $published_only Whether only published pages are accepted.
	 * @return true|WP_Error Whether the destination is valid.
	 */
	private function validate_page_id(
		$page_id,
		string $field = 'advanced.redirect_page_id',
		bool $published_only = false
	) {
		if ( ! is_int( $page_id ) || $page_id < 0 ) {
			return $this->invalid_setting( $field, __( 'Choose a local page destination.', 'melipayamak-otp' ) );
		}

		if (
			0 !== $page_id
			&& (
				'page' !== get_post_type( $page_id )
				|| ( $published_only && 'publish' !== get_post_status( $page_id ) )
			)
		) {
			return $this->invalid_setting( $field, __( 'Choose an existing local WordPress page.', 'melipayamak-otp' ) );
		}

		return true;
	}

	/**
	 * Returns installed role slugs other than administrator.
	 *
	 * @return array Allowed role slugs.
	 */
	public static function get_allowed_role_options(): array {
		$roles   = wp_roles()->roles;
		$options = array();

		foreach ( $roles as $role_slug => $role_data ) {
			if (
				self::is_safe_default_role( $role_slug, $role_data )
				&& isset( $role_data['name'] )
				&& is_string( $role_data['name'] )
			) {
				$options[] = array(
					'value' => $role_slug,
					'label' => translate_user_role( $role_data['name'] ),
				);
			}
		}

		return $options;
	}

	/**
	 * Returns installed role slugs suitable for default registration.
	 *
	 * @return array Allowed role slugs.
	 */
	private function allowed_roles(): array {
		return array_column( self::get_allowed_role_options(), 'value' );
	}

	/**
	 * Selects subscriber when installed, otherwise the first non-administrator role.
	 *
	 * @return string Default registration role.
	 */
	private static function default_role(): string {
		$roles = wp_roles()->roles;

		if (
			isset( $roles['subscriber'] )
			&& self::is_safe_default_role( 'subscriber', $roles['subscriber'] )
		) {
			return 'subscriber';
		}

		foreach ( $roles as $role_slug => $role_data ) {
			if ( self::is_safe_default_role( $role_slug, $role_data ) ) {
				return $role_slug;
			}
		}

		return '';
	}

	/**
	 * Excludes administrator-like roles from automatic registration.
	 *
	 * @param string $role_slug Role identifier.
	 * @param mixed  $role_data Role definition.
	 * @return bool Whether the role is safe for new registrations.
	 */
	private static function is_safe_default_role( string $role_slug, $role_data ): bool {
		if ( 'administrator' === $role_slug || ! is_array( $role_data ) ) {
			return false;
		}

		$capabilities = isset( $role_data['capabilities'] ) && is_array( $role_data['capabilities'] )
			? $role_data['capabilities']
			: array();

		foreach ( self::RESTRICTED_ROLE_CAPABILITIES as $capability ) {
			if ( ! empty( $capabilities[ $capability ] ) ) {
				return false;
			}
		}

		return true;
	}

	/**
	 * Determines whether an array has sequential integer keys starting at zero.
	 *
	 * @param array $value Candidate list.
	 * @return bool Whether the array is a list.
	 */
	private function is_list( array $value ): bool {
		$index = 0;

		foreach ( $value as $key => $unused ) {
			if ( $index !== $key ) {
				return false;
			}
			++$index;
		}

		return true;
	}

	/**
	 * Reads a value from a dotted settings path.
	 *
	 * @param array  $settings Settings object.
	 * @param string $path     Dotted field path.
	 * @return mixed Field value.
	 */
	private function value_at_path( array $settings, string $path ) {
		$value = $settings;

		foreach ( explode( '.', $path ) as $segment ) {
			$value = $value[ $segment ];
		}

		return $value;
	}

	/**
	 * Creates a field-specific client error.
	 *
	 * @param string $field   Field path.
	 * @param string $message Error message.
	 * @return WP_Error REST validation error.
	 */
	private function invalid_setting( string $field, string $message ): WP_Error {
		return new WP_Error(
			'invalid_otp_setting',
			$message,
			array(
				'status' => 400,
				'field'  => $field,
				'params' => array( $field => $message ),
			)
		);
	}
}
