<?php
/**
 * Enqueues the admin app assets.
 *
 * @package MelipayamakOTP
 */

declare( strict_types=1 );

namespace Melipayamak\Otp\Admin;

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

		$asset = require $asset_file;

		wp_enqueue_script(
			'melipayamak-otp-admin',
			$this->plugin_url . 'build/index.js',
			isset( $asset['dependencies'] ) ? $asset['dependencies'] : array(),
			isset( $asset['version'] ) ? $asset['version'] : Plugin::VERSION,
			true
		);

		$style_dependencies = array();

		if ( 0 === strpos( strtolower( get_user_locale() ), 'fa' ) ) {
			$font_style_file = $this->plugin_directory . 'assets/fonts.css';

			if ( file_exists( $font_style_file ) ) {
				wp_enqueue_style(
					'melipayamak-otp-fonts',
					$this->plugin_url . 'assets/fonts.css',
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
}
