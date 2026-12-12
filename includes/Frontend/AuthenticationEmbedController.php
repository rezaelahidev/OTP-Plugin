<?php
/**
 * Registers the shared authentication renderer as a block and shortcode.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Frontend;

/**
 * Provides native WordPress embedding entry points for the shared form.
 */
final class AuthenticationEmbedController {

	/**
	 * Shared authentication form renderer.
	 *
	 * @var AuthenticationFormRenderer
	 */
	private $renderer;

	/**
	 * Absolute plugin directory.
	 *
	 * @var string
	 */
	private $plugin_directory;

	/**
	 * Creates the embedding controller.
	 *
	 * @param AuthenticationFormRenderer $renderer Shared form renderer.
	 * @param string                     $plugin_directory Absolute plugin directory.
	 */
	public function __construct( AuthenticationFormRenderer $renderer, string $plugin_directory ) {
		$this->renderer         = $renderer;
		$this->plugin_directory = trailingslashit( $plugin_directory );
	}

	/**
	 * Registers the block and shortcode on WordPress initialization.
	 */
	public function register(): void {
		add_action( 'init', array( $this, 'register_block' ) );
		add_action( 'init', array( $this, 'register_shortcode' ) );
	}

	/**
	 * Registers the dynamic Gutenberg block from its metadata.
	 */
	public function register_block(): void {
		if ( ! function_exists( 'register_block_type' ) ) {
			return;
		}

		$block_directory = $this->plugin_directory . 'blocks/authentication';

		if ( ! is_readable( $block_directory . '/block.json' ) ) {
			return;
		}

		register_block_type(
			$block_directory,
			array(
				'render_callback' => array( $this, 'render_block' ),
			)
		);
	}

	/**
	 * Registers the authentication shortcode.
	 */
	public function register_shortcode(): void {
		add_shortcode( 'melipayamak_otp_auth', array( $this, 'render_shortcode' ) );
	}

	/**
	 * Renders a dynamic block using only safe presentation attributes.
	 *
	 * @param mixed $attributes Block attributes.
	 * @param mixed $content Inner block content.
	 * @param mixed $block Current block instance.
	 * @return string
	 */
	public function render_block( $attributes = array(), $content = '', $block = null ): string {
		unset( $content, $block );
		return $this->render( $attributes );
	}

	/**
	 * Renders the authentication shortcode.
	 *
	 * @param mixed  $attributes Shortcode attributes.
	 * @param mixed  $content Enclosed shortcode content.
	 * @param string $tag Shortcode tag.
	 * @return string
	 */
	public function render_shortcode( $attributes = array(), $content = '', $tag = '' ): string {
		unset( $content, $tag );
		return $this->render( $attributes );
	}

	/**
	 * Applies allowlisted per-instance overrides and delegates all form behavior.
	 *
	 * @param mixed $attributes Block or shortcode attributes.
	 * @return string
	 */
	private function render( $attributes ): string {
		if ( ! is_array( $attributes ) ) {
			$attributes = array();
		}

		$allowed   = array(
			'template',
			'registration_visibility',
			'logo_visibility',
			'logo_id',
			'logo_alignment',
			'site_name',
			'site_name_position',
			'terms_page_id',
			'copyright_visibility',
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
		);
		$overrides = array_intersect_key( $attributes, array_fill_keys( $allowed, true ) );

		foreach ( $overrides as $key => $value ) {
			if ( ! is_scalar( $value ) ) {
				unset( $overrides[ $key ] );
			}
		}

		return $this->renderer->render( $overrides );
	}
}
