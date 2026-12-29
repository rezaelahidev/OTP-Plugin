<?php
/**
 * Registers the optional Elementor authentication widget.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Frontend;

/**
 * Keeps Elementor optional and isolates its API behind a delivery adapter.
 */
final class ElementorIntegration {

		/**
	 * Shared authentication form renderer.
	 *
	 * @var AuthenticationFormRenderer
	 */
	private $renderer;

	/**
	 * Creates the optional Elementor integration adapter.
	 *
	 * @param AuthenticationFormRenderer $renderer Shared authentication renderer.
	 */
	/**
	 * Creates the optional Elementor integration adapter.
	 *
	 * @param AuthenticationFormRenderer $renderer Shared authentication renderer.
	 */
	public function __construct( AuthenticationFormRenderer $renderer ) {
		$this->renderer = $renderer;
	}

	/**
	 * Hooks into Elementor only when its widget manager is available.
	 */
	public function register(): void {
		// Register handles only during WordPress's asset lifecycle. Calling
		// wp_register_style() during plugin boot triggers a doing_it_wrong notice.
		add_action( 'wp_enqueue_scripts', array( $this->renderer, 'register_assets' ), 5 );
		add_action( 'elementor/editor/after_enqueue_styles', array( $this, 'enqueue_editor_styles' ) );
		add_action( 'elementor/widgets/register', array( $this, 'register_widget' ) );
	}

	/**
	 * Enqueues the scoped token and builder styles in Elementor's editor only.
	 */
	public function enqueue_editor_styles(): void {
		$plugin_file  = \MELI_OTP_FILE;
		$plugin_path  = dirname( $plugin_file );
		$plugin_url   = plugin_dir_url( $plugin_file );
		$tokens_path  = $plugin_path . '/assets/css/ui-kit-tokens.css';
		$builder_path = $plugin_path . '/assets/css/ui-kit-builder.css';

		wp_enqueue_style(
			'melipayamak-otp-editor-tokens',
			$plugin_url . 'assets/css/ui-kit-tokens.css',
			array(),
			file_exists( $tokens_path ) ? (string) filemtime( $tokens_path ) : null
		);
		wp_enqueue_style(
			'melipayamak-otp-elementor-editor',
			$plugin_url . 'assets/css/ui-kit-builder.css',
			array( 'melipayamak-otp-editor-tokens' ),
			file_exists( $builder_path ) ? (string) filemtime( $builder_path ) : null
		);
	}

	/**
	 * Registers the widget without loading Elementor classes when Elementor is inactive.
	 *
	 * @param mixed $widgets_manager Elementor widget manager.
	 */
	public function register_widget( $widgets_manager ): void {
		if (
			! class_exists( '\\Elementor\\Widget_Base' )
			|| ! is_object( $widgets_manager )
			|| ! method_exists( $widgets_manager, 'register' )
		) {
			return;
		}

		require_once __DIR__ . '/ElementorAuthenticationWidget.php';
		ElementorAuthenticationWidget::set_shared_renderer( $this->renderer );
		$widgets_manager->register( new ElementorAuthenticationWidget() );
	}
}
