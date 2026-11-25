<?php
/**
 * Plugin composition root.
 *
 * @package MelipayamakOTP
 */

declare( strict_types=1 );

namespace Melipayamak\Otp;

use Melipayamak\Otp\Admin\AdminPage;
use Melipayamak\Otp\Admin\Assets;

/**
 * Boots plugin components and registers their WordPress hooks.
 */
final class Plugin {
	public const VERSION = '0.1.0';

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
	 * Creates the plugin and its administration components.
	 *
	 * @param string $plugin_file Absolute path to the plugin entry file.
	 */
	public function __construct( string $plugin_file ) {
		$this->plugin_file = $plugin_file;
		$plugin_directory  = plugin_dir_path( $plugin_file );

		$this->admin_page = new AdminPage( $plugin_directory );
		$this->assets     = new Assets( $plugin_directory, plugin_dir_url( $plugin_file ) );
	}

	/**
	 * Registers the plugin hooks.
	 */
	public function register(): void {
		add_action( 'plugins_loaded', array( $this, 'load_text_domain' ) );
		$this->admin_page->register();
		$this->assets->register();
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
