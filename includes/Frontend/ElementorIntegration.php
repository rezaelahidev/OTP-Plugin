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

	/** @var AuthenticationFormRenderer */
	private $renderer;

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
		add_action( 'elementor/widgets/register', array( $this, 'register_widget' ) );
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
