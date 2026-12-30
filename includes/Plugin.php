<?php
/**
 * Plugin composition root.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp;

use Melipayamak\Otp\Admin\AdminPage;
use Melipayamak\Otp\Admin\DashboardAccountOverviewController;
use Melipayamak\Otp\Admin\Assets;
use Melipayamak\Otp\Admin\Settings;
use Melipayamak\Otp\Authentication\AuthenticationController;
use Melipayamak\Otp\Authentication\AuthenticationSchema;
use Melipayamak\Otp\Authentication\AuthenticationService;
use Melipayamak\Otp\Authentication\OtpChallengeRepository;
use Melipayamak\Otp\Authentication\UnavailableOtpDeliveryGateway;
use Melipayamak\Otp\Provider\MeliPayamakAccountOverviewService;
use Melipayamak\Otp\Provider\MeliPayamakOtpDeliveryGateway;
use Melipayamak\Otp\Provider\MeliPayamakProviderConfiguration;
use Melipayamak\Otp\Provider\MeliPayamakRecipientFormatter;
use Melipayamak\Otp\Provider\MeliPayamakRestOtpTransport;
use Melipayamak\Otp\Provider\MeliPayamakProviderTestController;
use Melipayamak\Otp\Provider\MeliPayamakSoapVoiceOtpTransport;
use Melipayamak\Otp\Phone\LegacyPhoneMetadataMigrator;
use Melipayamak\Otp\Phone\PhoneIdentityRepository;
use Melipayamak\Otp\Phone\PhoneIdentitySchema;
use Melipayamak\Otp\Phone\PhoneIdentityService;
use Melipayamak\Otp\Phone\PhoneNumberNormalizer;
use Melipayamak\Otp\Frontend\AuthenticationFormRenderer;
use Melipayamak\Otp\Logging\PrivacySafeLogger;
use Melipayamak\Otp\Logging\LoggingSchema;
use Melipayamak\Otp\Logging\LoggingRepository;
use Melipayamak\Otp\Logging\LogsController;
use Melipayamak\Otp\Frontend\AuthenticationEmbedController;
use Melipayamak\Otp\Frontend\AuthenticationLandingPageTemplate;
use Melipayamak\Otp\Frontend\AuthenticationLoginPathController;
use Melipayamak\Otp\Frontend\ElementorIntegration;
use Melipayamak\Otp\WooCommerce\WooCommerceIntegration;
use Melipayamak\Otp\WooCommerce\WooCommerceClassicCheckout;
use Melipayamak\Otp\WooCommerce\WooCommerceCheckoutBlock;
use Melipayamak\Otp\WooCommerce\WooCommerceBillingPhoneCompatibility;

/**
 * Boots plugin components and registers their WordPress hooks.
 */
final class Plugin {

	public const VERSION = '0.1.0';

	/**
	 * The Plugin's instance is stored in a static field.
	 *
	 * @var null|Plugin
	 */
	private static $instance = null;

	/**
	 * Absolute path to the plugin entry file.
	 *
	 * @var string
	 */
	private $plugin_file;

	/**
	 * Plugin administration page component.
	 *
	 * @var AdminPage
	 */
	private $admin_page;

	/**
	 * Plugin administration assets component.
	 *
	 * @var Assets
	 */
	private $assets;

	/**
	 * Plugin settings and REST boundary.
	 *
	 * @var Settings
	 */
	private $settings;

	/**
	 * Phone identity schema lifecycle.
	 *
	 * @var PhoneIdentitySchema
	 */
	private $phone_identity_schema;

	/**
	 * Phone identity repository.
	 *
	 * @var PhoneIdentityRepository
	 */
	private $phone_identity_repository;

	/**
	 * Shared phone identity application service.
	 *
	 * @var PhoneIdentityService
	 */
	private $phone_identity_service;

	/**
	 * Legacy phone metadata migration service.
	 *
	 * @var LegacyPhoneMetadataMigrator
	 */
	private $legacy_phone_metadata_migrator;

	/**
	 * Site-scoped authentication challenge schema lifecycle.
	 *
	 * @var AuthenticationSchema
	 */
	private $authentication_schema;

	/**
	 * Public authentication REST controller.
	 *
	 * @var AuthenticationController
	 */
	private $authentication_controller;

	/**
	 * Shared frontend authentication form renderer.
	 *
	 * @var AuthenticationFormRenderer
	 */
	private $authentication_form_renderer;

	/**
	 * Gutenberg block and shortcode registration.
	 *
	 * @var AuthenticationEmbedController
	 */
	private $authentication_embed_controller;

	/**
	 * Plugin-owned authentication landing-page template registration.
	 *
	 * @var AuthenticationLandingPageTemplate
	 */
	private $authentication_landing_page_template;

	/**
	 * Canonical public authentication URL and WordPress login integration.
	 *
	 * @var AuthenticationLoginPathController
	 */
	private $authentication_login_path_controller;

	/**
	 * Optional Elementor delivery adapter.
	 *
	 * @var ElementorIntegration
	 */
	private $elementor_integration;

	/**
	 * Optional WooCommerce integration context.
	 *
	 * @var WooCommerceIntegration|null
	 */
	private $woocommerce_integration;

	/**
	 * Privacy-conscious operational logger shared by backend services.
	 *
	 * @var PrivacySafeLogger
	 */
	private $privacy_safe_logger;

	/**
	 * Operational log schema lifecycle.
	 *
	 * @var LoggingSchema
	 */
	private $logging_schema;

	/**
	 * Structured operational log repository.
	 *
	 * @var LoggingRepository
	 */
	private $logging_repository;

	/**
	 * Administrator-only log REST controller.
	 *
	 * @var LogsController
	 */
	private $logs_controller;

	/**
	 * Administrator-only provider test endpoint.
	 *
	 * @var MeliPayamakProviderTestController
	 */
	private $provider_test_controller;

	/**
	 * Administrator-only dashboard account overview endpoint.
	 *
	 * @var DashboardAccountOverviewController
	 */
	private $dashboard_account_overview_controller;

	/**
	 * Creates the plugin and its administration components.
	 *
	 * @param string $plugin_file Absolute path to the plugin entry file.
	 */
	protected function __construct( string $plugin_file ) {
		$this->plugin_file = $plugin_file;
		$plugin_directory  = plugin_dir_path( $plugin_file );

		$this->admin_page          = new AdminPage( $plugin_directory );
		$this->assets              = new Assets( $plugin_directory, plugin_dir_url( $plugin_file ) );
		$this->settings            = new Settings();
		$this->logging_schema      = new LoggingSchema();
		$this->logging_repository  = new LoggingRepository();
		$this->privacy_safe_logger = new PrivacySafeLogger( $this->logging_repository );
		$this->logs_controller     = new LogsController( $this->logging_repository );

		$this->phone_identity_schema          = new PhoneIdentitySchema();
		$this->phone_identity_repository      = new PhoneIdentityRepository();
		$this->phone_identity_service         = new PhoneIdentityService(
			new PhoneNumberNormalizer(),
			$this->phone_identity_repository
		);
		$this->legacy_phone_metadata_migrator = new LegacyPhoneMetadataMigrator(
			$this->phone_identity_service,
			$this->phone_identity_repository,
			null,
			$this->privacy_safe_logger
		);
		$this->authentication_schema          = new AuthenticationSchema();

		/*
		 * Provider configuration is read only from the private server-side option.
		 * The public Settings DTO intentionally redacts all credential values.
		 * The provider transport uses fixed HTTPS REST endpoints and keeps TLS
		 * verification enabled.
		 */
		Settings::maybe_upgrade();
		$stored_settings        = get_option( 'melipayamak_otp_settings', array() );
		$stored_settings        = is_array( $stored_settings ) ? $stored_settings : array();
		$delivery_settings      = isset( $stored_settings['delivery'] ) && is_array( $stored_settings['delivery'] ) ? $stored_settings['delivery'] : array();
		$default_channel        = isset( $delivery_settings['default_channel'] ) && is_string( $delivery_settings['default_channel'] )
			? $delivery_settings['default_channel']
			: null;
		$sms_configuration      = MeliPayamakProviderConfiguration::from_settings( $stored_settings, 'sms' );
		$voice_configuration    = MeliPayamakProviderConfiguration::from_settings( $stored_settings, 'voice' );
		$provider_configuration = 'voice' === $default_channel
			? $voice_configuration
			: $sms_configuration;
		$provider_configuration = $provider_configuration ?? $sms_configuration ?? $voice_configuration;
		$delivery_gateway       = null === $provider_configuration
			? new UnavailableOtpDeliveryGateway()
			: new MeliPayamakOtpDeliveryGateway(
				$provider_configuration,
				new MeliPayamakRestOtpTransport(),
				new MeliPayamakRecipientFormatter(),
				null,
				new MeliPayamakSoapVoiceOtpTransport(),
				$sms_configuration,
				$voice_configuration
			);

		$this->provider_test_controller              = new MeliPayamakProviderTestController( $delivery_gateway );
		$this->dashboard_account_overview_controller = new DashboardAccountOverviewController(
			new MeliPayamakAccountOverviewService()
		);

		$authentication_service                     = new AuthenticationService(
			$this->phone_identity_service,
			new OtpChallengeRepository(),
			$delivery_gateway,
			$this->privacy_safe_logger
		);
		$this->authentication_controller            = new AuthenticationController( $authentication_service );
		$this->authentication_form_renderer         = new AuthenticationFormRenderer( plugin_dir_url( $plugin_file ) );
		$this->authentication_embed_controller      = new AuthenticationEmbedController(
			$this->authentication_form_renderer,
			$plugin_directory
		);
		$this->authentication_landing_page_template = new AuthenticationLandingPageTemplate(
			$plugin_directory,
			null,
			null,
			null,
			null,
			plugin_dir_url( $plugin_file )
		);
		$this->authentication_login_path_controller = new AuthenticationLoginPathController();
		$this->elementor_integration                = new ElementorIntegration( $this->authentication_form_renderer );
	}

	/**
	 * Retrieve the static instance of Plugin object.
	 *
	 * @param string $plugin_file Absolute path to the plugin entry file.
	 * @return Plugin
	 */
	public static function get_instance( string $plugin_file ): Plugin {
		if ( null !== self::$instance ) {
			return self::$instance;
		}

		self::$instance = new Plugin( $plugin_file );

		return self::$instance;
	}

	/**
	 * Registers the plugin hooks.
	 */
	public function register(): void {
		add_action( 'init', array( $this, 'load_text_domain' ) );
		$this->admin_page->register();
		$this->assets->register();
		$this->settings->register();
		$this->logging_schema->register();
		$this->logs_controller->register();
		$this->phone_identity_schema->register();
		$this->phone_identity_repository->register();
		$this->authentication_schema->register();
		$this->authentication_controller->register();
		$this->provider_test_controller->register();
		$this->dashboard_account_overview_controller->register();
		$this->authentication_embed_controller->register();
		$this->authentication_landing_page_template->register();
		$this->authentication_login_path_controller->register();
		$this->elementor_integration->register();
		$this->register_woocommerce_bootstrap();
		register_activation_hook( $this->plugin_file, array( $this->settings, 'activate' ) );
		register_activation_hook( $this->plugin_file, array( $this->phone_identity_schema, 'maybe_upgrade' ) );
		register_activation_hook( $this->plugin_file, array( $this->authentication_schema, 'maybe_upgrade' ) );
		register_activation_hook( $this->plugin_file, array( $this->logging_schema, 'maybe_upgrade' ) );
		register_deactivation_hook( $this->plugin_file, array( $this->logging_schema, 'deactivate' ) );
	}

	/**
	 * Schedules the optional WooCommerce bootstrap only when a feature is enabled.
	 */
	private function register_woocommerce_bootstrap(): void {
		$settings = get_option( 'melipayamak_otp_settings', array() );
		if ( ! is_array( $settings ) || ! isset( $settings['woocommerce'] ) || ! is_array( $settings['woocommerce'] ) ) {
			return;
		}

		$woocommerce_settings = $settings['woocommerce'];
		if ( ! $this->has_enabled_woocommerce_feature( $woocommerce_settings ) ) {
			return;
		}

		/*
		 * WooCommerce fires this action from its init lifecycle after its
		 * translation domain is available. Do not call WC() from plugins_loaded:
		 * constructing the runtime there can trigger just-in-time translations
		 * before WordPress init.
		 */
		add_action( 'woocommerce_init', array( $this, 'load_woocommerce_integration' ) );
	}

	/**
	 * Checks whether either independently configurable WooCommerce feature is enabled.
	 *
	 * @param array $settings Persisted WooCommerce settings.
	 * @return bool Whether a WooCommerce feature should be bootstrapped.
	 */
	private function has_enabled_woocommerce_feature( array $settings ): bool {
		return true === ( $settings['checkout_enabled'] ?? false )
			|| true === ( $settings['billing_phone_compatibility'] ?? false );
	}


	/**
	 * Loads the integration context after WooCommerce has completed initialization.
	 */
	public function load_woocommerce_integration(): void {
		/*
		 * This callback is dispatched by WooCommerce during its init lifecycle.
		 * Keep runtime checks here, never in plugins_loaded.
		 */
		if ( ! class_exists( 'WooCommerce' ) || ! function_exists( 'WC' ) ) {
			return;
		}

		$settings = get_option( 'melipayamak_otp_settings', array() );
		if ( ! is_array( $settings ) || ! isset( $settings['woocommerce'] ) || ! is_array( $settings['woocommerce'] ) ) {
			return;
		}

		$woocommerce_settings = $settings['woocommerce'];
		if ( ! $this->has_enabled_woocommerce_feature( $woocommerce_settings ) ) {
			return;
		}

		$this->woocommerce_integration = new WooCommerceIntegration( $woocommerce_settings );
		$classic_checkout              = new WooCommerceClassicCheckout( $this->woocommerce_integration, $this->authentication_form_renderer );
		$classic_checkout->register();
		$checkout_block = new WooCommerceCheckoutBlock( $this->woocommerce_integration );
		$checkout_block->register();
		$billing_phone = new WooCommerceBillingPhoneCompatibility(
			$this->woocommerce_integration,
			$this->phone_identity_service
		);
		$billing_phone->register();
	}

	/**
	 * Returns the initialized optional WooCommerce integration context.
	 *
	 * @return WooCommerceIntegration|null WooCommerce integration context.
	 */
	public function get_woocommerce_integration(): ?WooCommerceIntegration {
		return $this->woocommerce_integration;
	}

	/**
	 * Returns the shared frontend authentication form renderer.
	 *
	 * @return AuthenticationFormRenderer
	 */
	public function get_authentication_form_renderer(): AuthenticationFormRenderer {
		return $this->authentication_form_renderer;
	}

	/**
	 * Returns the shared phone identity application service.
	 *
	 * @return PhoneIdentityService
	 */
	public function get_phone_identity_service(): PhoneIdentityService {
		return $this->phone_identity_service;
	}

	/**
	 * Returns the legacy phone metadata migration service.
	 *
	 * @return LegacyPhoneMetadataMigrator
	 */
	public function get_legacy_phone_metadata_migrator(): LegacyPhoneMetadataMigrator {
		return $this->legacy_phone_metadata_migrator;
	}

	/**
	 * Loads the plugin translation files.
	 */
	public function load_text_domain(): void {
		load_plugin_textdomain(
			'melipayamak-otp',
			false,
			dirname( plugin_basename( $this->plugin_file ) ) . '/languages'
		);
	}
}
