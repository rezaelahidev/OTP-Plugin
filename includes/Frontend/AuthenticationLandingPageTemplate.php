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
 * document. Block themes use WordPress's plugin block-template registration
 * API. Both adapters render the assigned page content inside the same
 * theme-independent, plugin-owned layout.
 */
final class AuthenticationLandingPageTemplate {

	public const CLASSIC_TEMPLATE = 'melipayamak-otp-authentication-landing-page.php';

	public const BLOCK_TEMPLATE_SLUG = 'authentication-landing-page';

	private const STYLE_HANDLE = 'melipayamak-otp-authentication-landing-page';

	/**
	 * Absolute plugin directory.
	 *
	 * @var string
	 */
	private $plugin_directory;

	/**
	 * Plugin base URL.
	 *
	 * @var string
	 */
	private $plugin_url;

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
	 * @param string        $plugin_url Plugin base URL.
	 */
	public function __construct(
		string $plugin_directory,
		?callable $is_block_theme = null,
		?callable $is_page = null,
		?callable $get_page_template_slug = null,
		?callable $register_block_template = null,
		string $plugin_url = ''
	) {
		$this->plugin_directory = trailingslashit( $plugin_directory );
		$this->plugin_url       = trailingslashit( $plugin_url );
		$this->environment      = array(
			'is_block_theme'          => $is_block_theme,
			'is_page'                 => $is_page,
			'get_page_template_slug'  => $get_page_template_slug,
			'register_block_template' => $register_block_template,
		);
	}

	/**
	 * Registers the classic-theme and block-theme adapters.
	 */
	public function register(): void {
		add_filter( 'theme_page_templates', array( $this, 'register_classic_template' ), 10, 4 );
		add_filter( 'template_include', array( $this, 'load_classic_template' ), 99 );
		add_filter( 'body_class', array( $this, 'add_landing_page_body_class' ) );
		add_filter( 'get_block_templates', array( $this, 'normalize_registered_block_template_indexes' ), PHP_INT_MAX, 3 );
		add_action( 'wp_enqueue_scripts', array( $this, 'enqueue_landing_page_styles' ), 20 );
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

		$plugin_slug    = $this->plugin_slug();
		$template_name = $plugin_slug . '//' . self::BLOCK_TEMPLATE_SLUG;
		$args           = array(
			'title'      => __( 'Login/Register', 'melipayamak-otp' ),
			'content'    => '<!-- wp:group {"tagName":"main","align":"full","className":"mp-otp-authentication-page__main"} --><!-- wp:group {"className":"mp-otp-authentication-page__content"} --><!-- wp:post-content /--><!-- /wp:group --><!-- /wp:group -->',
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
	 * Normalizes WordPress's plugin-template registry result to a numeric list.
	 *
	 * Some WordPress versions merge registry templates keyed by their full
	 * template name into the result of get_block_templates(). Core consumers
	 * such as wp_get_post_content_block_attributes() assume index 0 exists.
	 * Reindex only results that contain this plugin's registered template so
	 * unrelated template queries and third-party results remain untouched.
	 *
	 * @param array  $templates Queried block templates.
	 * @param array  $query Template query arguments.
	 * @param string $template_type Template type.
	 * @return array
	 */
	public function normalize_registered_block_template_indexes( array $templates, array $query, string $template_type ): array {
		unset( $query );

		if ( 'wp_template' !== $template_type ) {
			return $templates;
		}

		$registered_template_name = $this->plugin_slug() . '//' . self::BLOCK_TEMPLATE_SLUG;

		if ( ! array_key_exists( $registered_template_name, $templates ) ) {
			return $templates;
		}

		return array_values( $templates );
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
		if ( $this->is_block_theme() || ! $this->is_landing_page() ) {
			return $template;
		}

		$plugin_template = $this->plugin_directory . 'templates/authentication-landing-page.php';

		return is_readable( $plugin_template ) ? $plugin_template : $template;
	}

	/**
	 * Adds a stable body class only to the assigned landing page.
	 *
	 * @param array $classes Existing body classes.
	 * @return array
	 */
	public function add_landing_page_body_class( array $classes ): array {
		if ( ! $this->is_landing_page() ) {
			return $classes;
		}

		$classes[] = 'mp-otp-authentication-page';

		return array_values( array_unique( $classes ) );
	}

	/**
	 * Loads the isolated shell stylesheet only on the assigned landing page.
	 */
	public function enqueue_landing_page_styles(): void {
		/*
		 * Enqueue on frontend requests and scope every rule to the unique
		 * plugin-template wrapper. Block-template assignment identifiers can
		 * vary across WordPress/editor contexts, so stylesheet delivery must
		 * not depend on resolving the page-template post meta here.
		 */
		if ( '' === $this->plugin_url || ! function_exists( 'wp_enqueue_style' ) ) {
			return;
		}

		$style_path = $this->plugin_directory . 'assets/css/authentication-landing-page.css';
		if ( ! is_readable( $style_path ) ) {
			return;
		}

		$version = (string) filemtime( $style_path );
		wp_enqueue_style(
			self::STYLE_HANDLE,
			$this->plugin_url . 'assets/css/authentication-landing-page.css',
			array(),
			$version
		);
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
	 * Checks whether the current request is the page assigned the plugin template.
	 */
	private function is_landing_page(): bool {
		if ( ! $this->is_page() ) {
			return false;
		}

		$template_slug = $this->get_page_template_slug();

		return self::CLASSIC_TEMPLATE === $template_slug
			|| self::BLOCK_TEMPLATE_SLUG === $template_slug
			|| $this->plugin_slug() . '//' . self::BLOCK_TEMPLATE_SLUG === $template_slug;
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

	/**
	 * Gets the normalized plugin directory slug used by WordPress block templates.
	 */
	private function plugin_slug(): string {
		return sanitize_key( basename( rtrim( $this->plugin_directory, '/\\' ) ) );
	}
}
