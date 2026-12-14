<?php
/**
 * Enqueues the admin app assets.
 *
 * @package MelipayamakOTP
 */

declare( strict_types=1 );

namespace Melipayamak\Otp\Admin;

use Melipayamak\Otp\Admin\Settings;
use Melipayamak\Otp\Plugin;

/**
 * Enqueues the plugin administration assets.
 */
final class Assets {
	private const PAGE_HOOK = 'toplevel_page_melipayamak-otp';

	/**
	 * Absolute path to the plugin directory.
	 *
	 * @var string
	 */
	private $plugin_directory;

	/**
	 * URL of the plugin directory.
	 *
	 * @var string
	 */
	private $plugin_url;

	/**
	 * Creates the administration assets component.
	 *
	 * @param string $plugin_directory Absolute path to the plugin directory.
	 * @param string $plugin_url       URL of the plugin directory.
	 */
	public function __construct( string $plugin_directory, string $plugin_url ) {
		$this->plugin_directory = $plugin_directory;
		$this->plugin_url       = $plugin_url;
	}

	/**
	 * Registers the administration asset hook.
	 */
	public function register(): void {
		add_action( 'admin_enqueue_scripts', array( $this, 'enqueue' ) );
	}

	/**
	 * Enqueues assets only on the plugin administration page.
	 *
	 * @param string $hook_suffix Current admin page hook.
	 */
	public function enqueue( string $hook_suffix ): void {
		if ( self::PAGE_HOOK !== $hook_suffix || ! current_user_can( 'manage_options' ) ) {
			return;
		}

		$asset_file     = $this->plugin_directory . 'build/index.asset.php';
		$script_file    = $this->plugin_directory . 'build/index.js';
		$style_file     = $this->plugin_directory . 'build/index.css';
		$rtl_style_file = $this->plugin_directory . 'build/index-rtl.css';

		if (
			! file_exists( $asset_file )
			|| ! file_exists( $script_file )
			|| ! file_exists( $style_file )
		) {
			return;
		}

		wp_enqueue_media();

		$asset = require $asset_file;

		wp_enqueue_script(
			'melipayamak-otp-admin',
			$this->plugin_url . 'build/index.js',
			isset( $asset['dependencies'] ) ? $asset['dependencies'] : array(),
			isset( $asset['version'] ) ? $asset['version'] : Plugin::VERSION,
			true
		);

		wp_localize_script(
			'melipayamak-otp-admin',
			'melipayamakOtpAdmin',
			array(
				'bootstrap' => array(
					'settings'               => Settings::get_settings(),
					'saveUrl'                => rest_url( 'melipayamak-otp/v1/settings' ),
					'testUrl'                => rest_url( 'melipayamak-otp/v1/provider/test' ),
					'logsUrl'                => rest_url( 'melipayamak-otp/v1/logs' ),
					'timezone'               => wp_timezone_string(),
					'siteLocale'             => str_replace( '_', '-', get_locale() ),
					'locale'                 => str_replace( '_', '-', get_user_locale() ),
					'nonce'                  => wp_create_nonce( 'wp_rest' ),
					'credentialsSaveAllowed' => Settings::credentials_may_be_saved_over_current_transport(),
					'roleOptions'            => Settings::get_allowed_role_options(),
					'pageOptions'            => $this->get_page_options(),
					'experimentalProviderCard' => $this->experimental_flag( 'MELIPAYAMAK_OTP_EXPERIMENTAL_PROVIDER_CARD' ),
					'experimentalPatternVariables' => $this->experimental_flag( 'MELIPAYAMAK_OTP_EXPERIMENTAL_PATTERN_VARIABLES' ),
					'experimentalProviderCard' => $this->experimental_flag( 'MELIPAYAMAK_OTP_EXPERIMENTAL_PROVIDER_CARD' ),
					'experimentalPatternVariables' => $this->experimental_flag( 'MELIPAYAMAK_OTP_EXPERIMENTAL_PATTERN_VARIABLES' ),
				),
			)
		);

		$style_dependencies = array();

		if (
			0 === strpos( strtolower( get_locale() ), 'fa' )
			|| 0 === strpos( strtolower( get_user_locale() ), 'fa' )
		) {
			$font_style_file = $this->plugin_directory . 'assets/css/fonts.css';

			if ( file_exists( $font_style_file ) ) {
				wp_enqueue_style(
					'melipayamak-otp-fonts',
					$this->plugin_url . 'assets/css/fonts.css',
					array(),
					Plugin::VERSION
				);
				$style_dependencies[] = 'melipayamak-otp-fonts';
			}
		}

		wp_enqueue_style(
			'melipayamak-otp-admin',
			$this->plugin_url . 'build/index.css',
			$style_dependencies,
			filemtime( $style_file )
		);

		if ( file_exists( $rtl_style_file ) ) {
			wp_style_add_data( 'melipayamak-otp-admin', 'rtl', 'replace' );
		}

		wp_set_script_translations(
			'melipayamak-otp-admin',
			'melipayamak-otp',
			$this->plugin_directory . 'languages'
		);
	}

	/**
	 * Reads an explicit experimental flag from the PHP environment or WordPress root .env file.
	 *
	 * @param string $name Environment variable name.
	 * @return bool
	 */
	private function experimental_flag( string $name ): bool {
		$value = getenv( $name );
		if ( false !== $value ) {
			return '1' === trim( (string) $value );
		}
		$env_file = trailingslashit( ABSPATH ) . '.env';
		if ( ! is_readable( $env_file ) ) {
			return false;
		}
		$lines = file( $env_file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES );
		if ( ! is_array( $lines ) ) {
			return false;
		}
		foreach ( $lines as $line ) {
			$parts = explode( '=', $line, 2 );
			if ( 2 !== count( $parts ) || $name !== trim( $parts[0] ) ) {
				continue;
			}
			$flag = trim( $parts[1] );
			$flag = trim( $flag, "\\\"'" );
			return '1' === $flag;
		}
		return false;
	}

	/**
	 * Reads an explicit experimental flag from the PHP environment or WordPress root .env file.
	 *
	 * @param string $name Environment variable name.
	 * @return bool
	 */
	private function experimental_flag( string $name ): bool {
		$value = getenv( $name );
		if ( false !== $value ) {
			return '1' === trim( (string) $value );
		}
		$env_file = trailingslashit( ABSPATH ) . '.env';
		if ( ! is_readable( $env_file ) ) {
			return false;
		}
		$lines = file( $env_file, FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES );
		if ( ! is_array( $lines ) ) {
			return false;
		}
		foreach ( $lines as $line ) {
			$parts = explode( '=', $line, 2 );
			if ( 2 !== count( $parts ) || $name !== trim( $parts[0] ) ) {
				continue;
			}
			$flag = trim( $parts[1] );
			$flag = trim( $flag, "\\\"'" );
			return '1' === $flag;
		}
		return false;
	}

	/**
	 * Returns published local pages for the admin destination selector.
	 *
	 * @return array Page options.
	 */
	private function get_page_options(): array {
		$options = array();

		foreach (
			get_pages(
				array(
					'sort_column' => 'post_title',
					'sort_order'  => 'ASC',
				)
			) as $page
		) {
			$title = get_the_title( $page );
			if ( ! is_string( $title ) || '' === $title ) {
				continue;
			}

			$options[] = array(
				'value' => (string) $page->ID,
				'label' => $title,
			);
		}

		return $options;
	}
}
