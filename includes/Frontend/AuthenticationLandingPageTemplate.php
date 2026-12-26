<?php
/**
 * Registers the plugin-owned authentication landing-page templates.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Frontend;

/**
 * Exposes a selectable page template without changing active-theme files.
 *
 * Classic themes use the theme page-template filter and a plugin-owned PHP
 * file. Block themes use WordPress's plugin block-template registration API.
 * The two adapters share the same public template purpose but remain native
 * to their respective WordPress template systems.
 */
final class AuthenticationLandingPageTemplate {

	public const CLASSIC_TEMPLATE = 'melipayamak-otp-authentication-landing-page.php';

	public const BLOCK_TEMPLATE_SLUG = 'authentication-landing-page';

	/**
	 * Absolute plugin directory.
	 *
	 * @var string
	 */
	private $plugin_directory;

	/**
	 * @param string $plugin_directory Absolute plugin directory.
	 */
	public function __construct( string $plugin_directory ) {
		$this->plugin_directory = trailingslashit( $plugin_directory );
	}

	/**
	 * Registers the classic-theme and block-theme adapters.
	 */
	public function register(): void {
		add_filter( 'theme_page_templates', array( $this, 'register_classic_template' ), 10, 4 );
		add_filter( 'template_include', array( $this, 'load_classic_template' ), 99 );
		add_action( 'init', array( $this, 'register_block_template' ), 20 );
	}

	/**
	 * Adds the plugin template to the classic theme page-template selector.
	 *
	 * @param array    $templates Existing page templates.
	 * @param mixed    $theme Active theme.
	 * @param mixed    $post Current page, when available.
	 * @param string   $post_type Post type being edited.
	 * @return array
	 */
	public function register_classic_template( array $templates, $theme = null, $post = null, string $post_type = 'page' ): array {
		unset( $theme, $post );

		if ( 'page' !== $post_type || ( function_exists( 'wp_is_block_theme' ) && wp_is_block_theme() ) ) {
			return $templates;
		}

		$templates[ self::CLASSIC_TEMPLATE ] = __( 'Login/Register', 'melipayamak-otp' );

		return $templates;
	}

	/**
	 * Registers the plugin-owned block template for block themes.
	 *
	 * WordPress introduced this API in 6.7. The plugin's declared minimum
	 * WordPress version is newer, but the function check keeps startup safe
	 * when the plugin is loaded in an unsupported or partial environment.
	 */
	public function register_block_template(): void {
		if ( ! function_exists( 'register_block_template' ) || ! function_exists( 'wp_is_block_theme' ) || ! wp_is_block_theme() ) {
			return;
		}

		$plugin_slug   = sanitize_key( basename( rtrim( $this->plugin_directory, '/\\' ) ) );
		$template_name = $plugin_slug . '//' . self::BLOCK_TEMPLATE_SLUG;

		register_block_template(
			$template_name,
			array(
				'title'       => __( 'Login/Register', 'melipayamak-otp' ),
				'content'     => '<!-- wp:post-content /-->',
				'post_types'  => array( 'page' ),
				'plugin'      => $plugin_slug,
			)
		);
	}

	/**
	 * Resolves an assigned classic template to the plugin-owned PHP file.
	 *
	 * Unassigned pages, other post types, and missing plugin files keep the
	 * theme-selected template so the site fails back to normal theme rendering.
	 *
	 * @param string $template Theme-selected template path.
	 * @return string
	 */
	public function load_classic_template( string $template ): string {
		if ( ! function_exists( 'is_page' ) || ! is_page() || ! function_exists( 'get_page_template_slug' ) ) {
			return $template;
		}

		if ( self::CLASSIC_TEMPLATE !== get_page_template_slug() ) {
			return $template;
		}

		$plugin_template = $this->plugin_directory . 'templates/authentication-landing-page.php';

		return is_readable( $plugin_template ) ? $plugin_template : $template;
	}
}
