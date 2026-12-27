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
	 * Optional environment callbacks, primarily for deterministic integration tests.
	 *
	 * @var array<string, callable|null>
	 */
	private $environment;

	/**
	 * @param string        $plugin_directory Absolute plugin directory.
	 * @param callable|null $is_block_theme Optional block-theme detector.
	 * @param callable|null $is_page Optional queried-page detector.
	 * @param callable|null $get_page_template_slug Optional page-template resolver.
	 * @param callable|null $register_block_template Optional block-template registrar.
	 */
	public function __construct(
		string $plugin_directory,
		?callable $is_block_theme = null,
		?callable $is_page = null,
		?callable $get_page_template_slug = null,
		?callable $register_block_template = null
	) {
		$this->plugin_directory = trailingslashit( $plugin_directory );
		$this->environment      = array(
			'is_block_theme'         => $is_block_theme,
			'is_page'                => $is_page,
			'get_page_template_slug' => $get_page_template_slug,
			'register_block_template' => $register_block_template,
		);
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
	 * @param array  $templates Existing page templates.
	 * @param mixed  $theme Active theme.
	 * @param mixed  $post Current page, when available.
	 * @param string $post_type Post type being edited.
	 * @return array
	 */
	public function register_classic_template( array $templates, $theme = null, $post = null, string $post_type = 'page' ): array {
		unset( $theme, $post );

		if ( 'page' !== $post_type || $this->is_block_theme() ) {
			return $templates;
		}

		$templates[ self::CLASSIC_TEMPLATE ] = __( 'Login/Register', 'melipayamak-otp' );

		return $templates;
	}

	/**
	 * Registers the plugin-owned block template for block themes.
	 *
	 * WordPress introduced this API in 6.7. The function check keeps startup
	 * safe when the plugin is loaded in an unsupported or partial environment.
	 */
	public function register_block_template(): void {
		$register = $this->environment['register_block_template'];

		if ( ! is_callable( $register ) && ! function_exists( 'register_block_template' ) ) {
			return;
		}

		if ( ! $this->is_block_theme() ) {
			return;
		}

		$plugin_slug    = sanitize_key( basename( rtrim( $this->plugin_directory, '/\\' ) ) );
		$template_name = $plugin_slug . '//' . self::BLOCK_TEMPLATE_SLUG;
		$args           = array(
			'title'      => __( 'Login/Register', 'melipayamak-otp' ),
			'content'    => '<!-- wp:post-content /-->',
			'post_types' => array( 'page' ),
			'plugin'     => $plugin_slug,
		);

		if ( is_callable( $register ) ) {
			call_user_func( $register, $template_name, $args );
			return;
		}

		register_block_template( $template_name, $args );
	}

	/**
	 * Resolves an assigned classic template to the plugin-owned PHP file.
	 *
	 * A saved classic-template assignment must never override block-theme
	 * rendering, including after a site changes from a classic theme.
	 *
	 * @param string $template Theme-selected template path.
	 * @return string
	 */
	public function load_classic_template( string $template ): string {
		if ( $this->is_block_theme() || ! $this->is_page() ) {
			return $template;
		}

		if ( self::CLASSIC_TEMPLATE !== $this->get_page_template_slug() ) {
			return $template;
		}

		$plugin_template = $this->plugin_directory . 'templates/authentication-landing-page.php';

		return is_readable( $plugin_template ) ? $plugin_template : $template;
	}

	/**
	 * Checks whether the active theme is a block theme.
	 */
	private function is_block_theme(): bool {
		$callback = $this->environment['is_block_theme'];

		if ( is_callable( $callback ) ) {
			return (bool) call_user_func( $callback );
		}

		return function_exists( 'wp_is_block_theme' ) && wp_is_block_theme();
	}

	/**
	 * Checks whether the current request resolves to a page.
	 */
	private function is_page(): bool {
		$callback = $this->environment['is_page'];

		if ( is_callable( $callback ) ) {
			return (bool) call_user_func( $callback );
		}

		return function_exists( 'is_page' ) && is_page();
	}

	/**
	 * Gets the current page's assigned template slug.
	 *
	 * @return string
	 */
	private function get_page_template_slug(): string {
		$callback = $this->environment['get_page_template_slug'];

		if ( is_callable( $callback ) ) {
			return (string) call_user_func( $callback );
		}

		return function_exists( 'get_page_template_slug' ) ? (string) get_page_template_slug() : '';
	}
}
