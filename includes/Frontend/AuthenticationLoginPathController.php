<?php
/**
 * Resolves the canonical authentication landing page and integrates WordPress login URLs.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Frontend;

/**
 * Connects the configured login path to the unique plugin-template page.
 *
 * The controller changes URL routing only. Authentication policy, visitor
 * presentation, and form rendering remain owned by the existing services.
 */
final class AuthenticationLoginPathController {

	/**
	 * Cached route resolution for the current request.
	 *
	 * @var array|null
	 */
	private $route;

	/**
	 * Whether the route has been resolved for this request.
	 *
	 * @var bool
	 */
	private $route_resolved = false;

	/**
	 * Registers the public route and core login integrations.
	 */
	public function register(): void {
		add_filter( 'login_url', array( $this, 'filter_login_url' ), 10, 3 );
		add_filter( 'request', array( $this, 'filter_request' ), 0 );
		add_filter( 'redirect_canonical', array( $this, 'filter_redirect_canonical' ), 10, 2 );
		add_filter( 'get_canonical_url', array( $this, 'filter_page_canonical_url' ), 10, 2 );
		add_filter( 'wp_robots', array( $this, 'filter_robots' ) );
		add_action( 'login_init', array( $this, 'redirect_ordinary_login_request' ), 1 );
		add_action( 'template_redirect', array( $this, 'handle_landing_page_request' ), 1 );
		add_action( 'admin_notices', array( $this, 'render_configuration_notice' ) );
	}

	/**
	 * Accepts only a full same-origin URL and rejects unsafe input.
	 *
	 * @param mixed $value Configured path.
	 * @return string|null Normalized path without leading/trailing slashes, or null.
	 */
	public static function normalize_path( $value ): ?string {
		if ( ! is_string( $value ) || '' === trim( $value ) || 200 < strlen( $value ) ) {
			return null;
		}

		$value = trim( $value );
		if (
			false !== strpos( $value, '\\' )
			|| false !== strpos( $value, '?' )
			|| false !== strpos( $value, '#' )
			|| false !== strpos( $value, '%' )
			|| preg_match( '/[\x00-\x1F\x7F]/u', $value )
		) {
			return null;
		}

		$parsed = wp_parse_url( $value );
		if (
			false === $parsed
			|| isset( $parsed['query'] )
			|| isset( $parsed['fragment'] )
			|| isset( $parsed['user'] )
			|| isset( $parsed['pass'] )
			|| ! isset( $parsed['scheme'], $parsed['host'] )
		) {
			return null;
		}

		// The setting contract is a complete URL, never a slug or relative path.
		// Accept only URLs that point to this site's exact origin.
		$home = wp_parse_url( home_url( '/' ) );
		if (
			! is_array( $home )
			|| ! isset( $home['scheme'], $home['host'] )
			|| strtolower( (string) $parsed['scheme'] ) !== strtolower( (string) $home['scheme'] )
			|| strtolower( (string) $parsed['host'] ) !== strtolower( (string) $home['host'] )
			|| ( $parsed['port'] ?? null ) !== ( $home['port'] ?? null )
		) {
			return null;
		}

		$path = isset( $parsed['path'] ) ? $parsed['path'] : '';
		if ( false !== strpos( $path, '//' ) ) {
			return null;
		}

		$home_path = trim( isset( $home['path'] ) ? $home['path'] : '', '/' );
		if ( '' !== $home_path ) {
			$prefix = '/' . $home_path . '/';
			if ( 0 !== strpos( $path, $prefix ) ) {
				return null;
			}
			$path = substr( $path, strlen( $prefix ) );
		} else {
			$path = ltrim( $path, '/' );
		}

		$path = trim( $path, '/' );
		if ( '' === $path || false !== strpos( $path, '//' ) ) {
			return null;
		}

		$segments = explode( '/', $path );
		foreach ( $segments as $segment ) {
			if ( '' === $segment || '.' === $segment || '..' === $segment || ! preg_match( '/^[\p{L}\p{N}._~-]+$/u', $segment ) ) {
				return null;
			}
		}

		$reserved = array(
			'wp-admin',
			'wp-content',
			'wp-includes',
			'wp-json',
			'wp-login.php',
			'wp-cron.php',
			'xmlrpc.php',
			'wp-signup.php',
			'wp-activate.php',
			'wp-comments-post.php',
			'wp-trackback.php',
			'feed',
			'embed',
			'author',
			'category',
			'tag',
			'search',
			'comments',
			'wp-sitemap.xml',
			'sitemap_index.xml',
			'robots.txt',
		);
		if ( function_exists( 'rest_get_url_prefix' ) ) {
			$reserved[] = strtolower( (string) rest_get_url_prefix() );
		}
		if ( in_array( strtolower( $segments[0] ), $reserved, true ) ) {
			return null;
		}

		return implode( '/', $segments );
	}

	/**
	 * Replaces WordPress-generated login links only when the custom route is valid.
	 *
	 * @param string $login_url Existing login URL.
	 * @param string $redirect Requested post-login destination.
	 * @param bool   $force_reauth Whether reauthentication is required.
	 * @return string
	 */
	public function filter_login_url( string $login_url, string $redirect = '', bool $force_reauth = false ): string {
		$route = $this->resolve_route();
		if ( null === $route ) {
			return $login_url;
		}

		$url           = $route['url'];
		$args          = array();
		$safe_redirect = $this->safe_local_redirect( $redirect );
		if ( '' !== $safe_redirect ) {
			$args['redirect_to'] = $safe_redirect;
		}
		if ( $force_reauth ) {
			$args['reauth'] = '1';
		}

		return empty( $args ) ? $url : add_query_arg( $args, $url );
	}

	/**
	 * Maps the canonical path to the assigned page before the main query runs.
	 *
	 * @param array $query_vars Parsed WordPress query variables.
	 * @return array
	 */
	public function filter_request( array $query_vars ): array {
		$route = $this->resolve_route();
		if ( null === $route || ! $this->is_frontend_page_request() || ! $this->is_route_request_path( $route['path'] ) ) {
			return $query_vars;
		}

		// Keep query-string context in $_GET while preventing public query vars
		// (search, taxonomy, attachment, or preview vars) from replacing the page.
		$query_vars = array( 'page_id' => (int) $route['page_id'] );

		return $query_vars;
	}

	/**
	 * Determines whether a wp-login.php request is the ordinary login-page GET.
	 *
	 * @param string $method HTTP request method.
	 * @param mixed  $action Requested core action.
	 * @param array  $query Request query parameters.
	 * @return bool
	 */
	public static function is_ordinary_login_get( string $method, $action, array $query ): bool {
		if ( 'GET' !== strtoupper( $method ) ) {
			return false;
		}
		if ( null !== $action && '' !== $action && 'login' !== $action ) {
			return false;
		}

		foreach ( array( 'interim-login', 'loggedout', 'checkemail' ) as $protected_parameter ) {
			if ( array_key_exists( $protected_parameter, $query ) ) {
				return false;
			}
		}

		return true;
	}

	/**
	 * Redirects only ordinary GET requests to wp-login.php.
	 *
	 * Password reset, logout, registration, confirmation, interim, and POST
	 * handlers remain on WordPress's native endpoint.
	 */
	public function redirect_ordinary_login_request(): void {
		$route          = $this->resolve_route();
		$request_method = isset( $_SERVER['REQUEST_METHOD'] )
			? sanitize_text_field( wp_unslash( $_SERVER['REQUEST_METHOD'] ) )
			: '';
		if ( null === $route || 'GET' !== strtoupper( $request_method ) ) {
			return;
		}

		// phpcs:disable WordPress.Security.NonceVerification.Recommended
		// This branch handles GET-only login navigation and does not mutate state.
		$request = wp_unslash( $_REQUEST );
		$request = is_array( $request ) ? $request : array();
		$action  = null;
		if ( array_key_exists( 'action', $request ) ) {
			$action = is_string( $request['action'] ) ? sanitize_key( $request['action'] ) : false;
		}
		if ( ! self::is_ordinary_login_get( $request_method, $action, $request ) ) {
			return;
		}

		$args        = array();
		$redirect_to = isset( $_REQUEST['redirect_to'] ) && is_string( $_REQUEST['redirect_to'] )
			? sanitize_text_field( wp_unslash( $_REQUEST['redirect_to'] ) )
			: '';
		if ( false !== strpos( $redirect_to, '\\' ) ) {
			$redirect_to = '';
		}
		$redirect    = '' !== $redirect_to ? $this->safe_local_redirect( $redirect_to ) : '';
		if ( '' !== $redirect ) {
			$args['redirect_to'] = $redirect;
		}
		$reauth = isset( $_REQUEST['reauth'] ) ? sanitize_text_field( wp_unslash( $_REQUEST['reauth'] ) ) : '';
		// phpcs:enable WordPress.Security.NonceVerification.Recommended
		if ( '1' === $reauth ) {
			$args['reauth'] = '1';
		}

		$destination = empty( $args ) ? $route['url'] : add_query_arg( $args, $route['url'] );
		nocache_headers();
		wp_safe_redirect( $destination, 302, 'MeliPayamak OTP' );
		exit;
	}

	/**
	 * Prevents core canonical redirects from changing the configured route.
	 *
	 * @param string|false $redirect_url Canonical redirect URL.
	 * @param string       $_requested_url Requested URL.
	 * @return string|false
	 */
	public function filter_redirect_canonical( $redirect_url, string $requested_url ) {
		$route = $this->resolve_route();
		if ( null !== $route && $this->is_canonical_request_path( $route['path'] ) ) {
			return false;
		}

		return $redirect_url;
	}

	/**
	 * Makes WordPress's canonical URL metadata agree with the configured path.
	 *
	 * @param string  $canonical_url Core canonical URL.
	 * @param WP_Post $post Current page.
	 * @return string
	 */
	public function filter_page_canonical_url( string $canonical_url, $post ): string {
		$route = $this->resolve_route();
		if ( null !== $route && is_object( $post ) && isset( $post->ID ) && (int) $post->ID === (int) $route['page_id'] ) {
			return $route['url'];
		}

		return $canonical_url;
	}

	/**
	 * Marks the authentication landing page as non-indexable.
	 *
	 * @param array $robots WordPress robots directives.
	 * @return array
	 */
	public function filter_robots( array $robots ): array {
		if ( $this->is_assigned_landing_page() ) {
			$robots['noindex']  = true;
			$robots['nofollow'] = true;
		}

		return $robots;
	}

	/**
	 * Redirects the assigned page's ordinary permalink to the canonical path.
	 */
	public function handle_landing_page_request(): void {
		if ( ! $this->is_assigned_landing_page() ) {
			return;
		}

		// Authentication output is visitor-specific even when custom routing is disabled.
		nocache_headers();
		$route = $this->resolve_route();
		if ( null === $route || ! is_page( (int) $route['page_id'] ) ) {
			return;
		}

		if ( $this->is_canonical_request_path( $route['path'] ) ) {
			return;
		}

		$destination = $route['url'];
		// phpcs:disable WordPress.Security.NonceVerification.Recommended
		// Read-only redirect query parameter; no state-changing operation occurs.
		$redirect_to = isset( $_GET['redirect_to'] ) && is_string( $_GET['redirect_to'] )
			? sanitize_text_field( wp_unslash( $_GET['redirect_to'] ) )
			: '';
		// phpcs:enable WordPress.Security.NonceVerification.Recommended
		if ( false !== strpos( $redirect_to, '\\' ) ) {
			$redirect_to = '';
		}
		$redirect    = '' !== $redirect_to ? $this->safe_local_redirect( $redirect_to ) : '';
		if ( '' !== $redirect ) {
			$destination = add_query_arg( 'redirect_to', $redirect, $destination );
		}

		nocache_headers();
		wp_safe_redirect( $destination, 302, 'MeliPayamak OTP' );
		exit;
	}

	/**
	 * Shows administrators why custom routing is inactive.
	 */
	public function render_configuration_notice(): void {
		if ( ! function_exists( 'current_user_can' ) || ! current_user_can( 'manage_options' ) ) {
			return;
		}

		$settings = $this->stored_settings();
		$login    = isset( $settings['login_register'] ) && is_array( $settings['login_register'] ) ? $settings['login_register'] : array();
		if ( empty( $login['login_path_enabled'] ) ) {
			return;
		}

		if ( null === $this->resolve_route() ) {
			printf(
				'<div class="notice notice-warning"><p>%s</p></div>',
				esc_html__( 'MeliPayamak OTP: The custom login path is inactive. Check that the path is valid and does not conflict with another route, and that only one page uses the Authentication Landing Page template and that page is published.', 'melipayamak-otp' )
			);
		}
	}

	/**
	 * Checks whether the queried page uses either plugin-owned template adapter.
	 */
	private function is_assigned_landing_page(): bool {
		if ( ! function_exists( 'is_page' ) || ! function_exists( 'get_queried_object_id' ) || ! function_exists( 'get_page_template_slug' ) ) {
			return false;
		}

		$page_id = (int) get_queried_object_id();
		if ( $page_id <= 0 || ! is_page( $page_id ) ) {
			return false;
		}

		$template    = (string) get_page_template_slug( $page_id );
		$plugin_slug = sanitize_key( basename( dirname( __DIR__, 2 ) ) );

		return in_array(
			$template,
			array(
				AuthenticationLandingPageTemplate::CLASSIC_TEMPLATE,
				AuthenticationLandingPageTemplate::BLOCK_TEMPLATE_SLUG,
				$plugin_slug . '//' . AuthenticationLandingPageTemplate::BLOCK_TEMPLATE_SLUG,
			),
			true
		);
	}

	/**
	 * Resolves and validates the configured path and unique assigned page.
	 *
	 * @return array|null
	 */
	private function resolve_route(): ?array {
		if ( $this->route_resolved ) {
			return $this->route;
		}
		$this->route_resolved = true;
		$this->route          = null;

		$settings = $this->stored_settings();
		$login    = isset( $settings['login_register'] ) && is_array( $settings['login_register'] ) ? $settings['login_register'] : array();
		if ( empty( $login['login_path_enabled'] ) ) {
			return null;
		}

		$path = self::normalize_path( $login['login_path'] ?? null );
		if ( null === $path ) {
			return null;
		}

		$plugin_slug     = sanitize_key( basename( dirname( __DIR__, 2 ) ) );
		$template_values = array(
			AuthenticationLandingPageTemplate::CLASSIC_TEMPLATE,
			AuthenticationLandingPageTemplate::BLOCK_TEMPLATE_SLUG,
			$plugin_slug . '//' . AuthenticationLandingPageTemplate::BLOCK_TEMPLATE_SLUG,
		);
		$page_statuses   = get_post_stati();
		if ( ! is_array( $page_statuses ) || empty( $page_statuses ) ) {
			$page_statuses = array( 'publish', 'draft', 'pending', 'private', 'future', 'auto-draft', 'trash' );
		}
		$pages = get_posts(
			array(
				'post_type'              => 'page',
				'post_status'            => $page_statuses,
				'posts_per_page'         => -1,
				'fields'                 => 'ids',
				'orderby'                => 'ID',
				'order'                  => 'ASC',
				'no_found_rows'          => true,
				'suppress_filters'       => true,
				'update_post_meta_cache' => false,
				'update_post_term_cache' => false,
				// phpcs:ignore WordPress.DB.SlowDBQuery.slow_db_query_meta_query -- Bounded published-page lookup returning IDs for a unique plugin landing page.
				'meta_query'             => array(
					array(
						'key'     => '_wp_page_template',
						'value'   => $template_values,
						'compare' => 'IN',
					),
				),
			)
		);

		if ( 1 !== count( $pages ) ) {
			return null;
		}

		$page_id = (int) reset( $pages );
		$page    = get_post( $page_id );
		if ( ! $page || 'page' !== $page->post_type || 'publish' !== $page->post_status || '' !== (string) $page->post_password ) {
			return null;
		}

		$url         = user_trailingslashit( home_url( '/' . $path . '/' ), 'page' );
		$existing_id = (int) url_to_postid( $url );
		if ( $existing_id > 0 && $existing_id !== $page_id ) {
			return null;
		}

		$public_post_types = get_post_types( array( 'public' => true ) );
		$existing          = get_page_by_path( $path, OBJECT, $public_post_types );
		if ( $existing && (int) $existing->ID !== $page_id ) {
			return null;
		}

		$path_segments  = explode( '/', $path );
		$slug           = (string) end( $path_segments );
		$candidates     = get_posts(
			array(
				'post_type'              => $public_post_types,
				'post_status'            => 'publish',
				'name'                   => $slug,
				'posts_per_page'         => -1,
				'fields'                 => 'ids',
				'no_found_rows'          => true,
				'suppress_filters'       => true,
				'update_post_meta_cache' => false,
				'update_post_term_cache' => false,
			)
		);
		$canonical_path = rawurldecode( (string) wp_parse_url( $url, PHP_URL_PATH ) );
		foreach ( $candidates as $candidate_id ) {
			if ( (int) $candidate_id === $page_id ) {
				continue;
			}
			$candidate_url  = get_permalink( (int) $candidate_id );
			$candidate_path = is_string( $candidate_url ) ? rawurldecode( (string) wp_parse_url( $candidate_url, PHP_URL_PATH ) ) : '';
			if ( '' !== $candidate_path && untrailingslashit( $candidate_path ) === untrailingslashit( $canonical_path ) ) {
				return null;
			}
		}

		$this->route = array(
			'path'    => $path,
			'page_id' => $page_id,
			'url'     => $url,
		);

		return $this->route;
	}

	/**
	 * Reads the private settings option without changing or exposing it.
	 *
	 * @return array
	 */
	private function stored_settings(): array {
		$settings = get_option( 'melipayamak_otp_settings', array() );
		return is_array( $settings ) ? $settings : array();
	}

	/**
	 * Checks whether the request is a front-end GET/HEAD request.
	 */
	private function is_frontend_page_request(): bool {
		if ( function_exists( 'is_admin' ) && is_admin() ) {
			return false;
		}
		if ( function_exists( 'wp_doing_ajax' ) && wp_doing_ajax() ) {
			return false;
		}
		if ( defined( 'REST_REQUEST' ) && REST_REQUEST ) {
			return false;
		}
		if ( defined( 'DOING_CRON' ) && DOING_CRON ) {
			return false;
		}
		if ( defined( 'XMLRPC_REQUEST' ) && XMLRPC_REQUEST ) {
			return false;
		}

		$request_method = isset( $_SERVER['REQUEST_METHOD'] )
			? sanitize_text_field( wp_unslash( $_SERVER['REQUEST_METHOD'] ) )
			: 'GET';
		$method         = strtoupper( $request_method );
		return in_array( $method, array( 'GET', 'HEAD' ), true );
	}

	/**
	 * Compares the current request path relative to the WordPress home path.
	 *
	 * @param string $path Normalized configured path.
	 * @return bool
	 */
	private function is_route_request_path( string $path ): bool {
		$request_uri  = isset( $_SERVER['REQUEST_URI'] )
			? sanitize_text_field( wp_unslash( $_SERVER['REQUEST_URI'] ) )
			: '';
		$request_path = wp_parse_url( $request_uri, PHP_URL_PATH );
		$home_path    = wp_parse_url( home_url( '/' ), PHP_URL_PATH );
		if ( ! is_string( $request_path ) || preg_match( '/%(?:2f|5c|2e)/i', $request_path ) ) {
			return false;
		}
		$request_path = rawurldecode( $request_path );
		$home_path    = is_string( $home_path ) ? untrailingslashit( $home_path ) : '';

		if ( '' !== $home_path && 0 === strpos( $request_path, $home_path . '/' ) ) {
			$request_path = substr( $request_path, strlen( $home_path ) );
		} elseif ( '' !== $home_path && $request_path !== $home_path ) {
			return false;
		}

		return trim( $request_path, '/' ) === $path;
	}

	/**
	 * Checks that the current request uses the exact canonical slash policy.
	 *
	 * @param string $path Normalized configured path.
	 * @return bool
	 */
	private function is_canonical_request_path( string $path ): bool {
		$request_uri    = isset( $_SERVER['REQUEST_URI'] )
			? sanitize_text_field( wp_unslash( $_SERVER['REQUEST_URI'] ) )
			: '';
		$request_path   = wp_parse_url( $request_uri, PHP_URL_PATH );
		$canonical_url  = user_trailingslashit( home_url( '/' . $path . '/' ), 'page' );
		$canonical_path = wp_parse_url( $canonical_url, PHP_URL_PATH );

		if (
			! is_string( $request_path )
			|| ! is_string( $canonical_path )
			|| preg_match( '/%(?:2f|5c|2e)/i', $request_path )
		) {
			return false;
		}

		return rawurldecode( $request_path ) === rawurldecode( $canonical_path );
	}

	/**
	 * Accepts only safe same-site redirect destinations.
	 *
	 * @param mixed $redirect Requested destination.
	 * @return string
	 */
	private function safe_local_redirect( $redirect ): string {
		if ( ! is_string( $redirect ) || '' === $redirect ) {
			return '';
		}

		$validated = wp_validate_redirect( $redirect, '' );
		if ( '' === $validated || false !== strpos( $validated, '\\' ) || preg_match( '/%(?:2f|5c|2e)/i', $validated ) || preg_match( '/[\\x00-\\x1F\\x7F]/', $validated ) ) {
			return '';
		}

		$home   = wp_parse_url( home_url( '/' ) );
		$target = wp_parse_url( $validated );
		if ( ! is_array( $home ) || ! is_array( $target ) ) {
			return '';
		}
		if ( isset( $target['host'] ) ) {
			if (
				! isset( $home['host'] )
				|| strtolower( $target['host'] ) !== strtolower( $home['host'] )
				|| ( $target['scheme'] ?? null ) !== ( $home['scheme'] ?? null )
				|| ( $target['port'] ?? null ) !== ( $home['port'] ?? null )
			) {
				return '';
			}
		} elseif ( 0 !== strpos( $validated, '/' ) || 0 === strpos( $validated, '//' ) ) {
			return '';
		}

		return $validated;
	}
}
