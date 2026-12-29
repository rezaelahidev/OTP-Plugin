<?php
/**
 * Minimal WordPress stubs for isolated plugin tests.
 *
 * @package MelipayamakOTP
 */

declare( strict_types=1 );

require_once dirname( __DIR__, 2 ) . '/vendor/autoload.php';

if ( ! defined( 'OBJECT' ) ) {
	define( 'OBJECT', 'OBJECT' );
}

// Plugin constants normally provided by the entry file in a WordPress request.
define( 'MELI_OTP_VERSION', '0.1.0' );
define( 'MELI_OTP_FILE', dirname( __DIR__, 2 ) . '/otp-plugin.php' );

if ( ! class_exists( 'WP_Session_Tokens' ) ) {
	class WP_Session_Tokens {
		private $user_id;

		public function __construct( int $user_id ) {
			$this->user_id = $user_id;
		}

		public static function get_instance( int $user_id ) {
			return new self( $user_id );
		}

		public function destroy_all(): void {
			$GLOBALS['otp_test_destroyed_sessions'][ $this->user_id ] = true;
		}
	}
}

if ( ! class_exists( 'WP_Error' ) ) {
	class WP_Error {
		private $code;
		private $message;
		private $data;

		public function __construct( string $code = '', string $message = '', $data = null ) {
			$this->code    = $code;
			$this->message = $message;
			$this->data    = $data;
		}

		public function get_error_code(): string {
			return $this->code;
		}

		public function get_error_message(): string {
			return $this->message;
		}

		public function get_error_data() {
			return $this->data;
		}
	}
}

if ( ! class_exists( 'WP_REST_Request' ) ) {
	class WP_REST_Request {
		private $json_params;
		private $headers;

		public function __construct( array $json_params = array(), array $headers = array() ) {
			$this->json_params = $json_params;
			$this->headers     = array_change_key_case( $headers, CASE_LOWER );
		}

		public function get_json_params(): array {
			return $this->json_params;
		}

		public function get_header( string $name ): string {
			$name = strtolower( $name );

			return isset( $this->headers[ $name ] ) ? $this->headers[ $name ] : '';
		}
	}
}

if ( ! function_exists( 'plugin_dir_path' ) ) {
	function plugin_dir_path( string $file ): string {
		return dirname( $file ) . DIRECTORY_SEPARATOR;
	}
}

if ( ! function_exists( 'trailingslashit' ) ) {
	function trailingslashit( string $value ): string {
		return rtrim( $value, '/\\' ) . '/';
	}
}

if ( ! function_exists( 'plugin_dir_url' ) ) {
	function plugin_dir_url( string $file ): string {
		return 'https://example.test/';
	}
}

if ( ! function_exists( 'add_filter' ) ) {
	function add_filter( string $hook, $callback, int $priority = 10, int $accepted_args = 1 ): bool {
		$GLOBALS['otp_test_filters'][] = array( $hook, $callback, $priority, $accepted_args );
		return true;
	}
}

if ( ! function_exists( 'add_action' ) ) {
	function add_action( string $hook, $callback ): void {
		$GLOBALS['otp_test_actions'][] = array( $hook, $callback );
	}
}

if ( ! function_exists( 'register_deactivation_hook' ) ) {
	function register_deactivation_hook( string $file, $callback ): void {
		$GLOBALS['otp_test_deactivation_hooks'][] = array( $file, $callback );
	}
}

if ( ! function_exists( 'register_activation_hook' ) ) {
	function register_activation_hook( string $file, $callback ): void {
		$GLOBALS['otp_test_activation_hooks'][] = array( $file, $callback );
	}
}

if ( ! function_exists( 'register_rest_route' ) ) {
	function register_rest_route( string $namespace, string $route, array $arguments ): void {
		$GLOBALS['otp_test_rest_routes'][] = array( $namespace, $route, $arguments );
	}
}

if ( ! function_exists( 'add_option' ) ) {
	function add_option( string $option, $value = '', string $deprecated = '', $autoload = 'yes' ): bool {
		if ( array_key_exists( $option, $GLOBALS['otp_test_options'] ) ) {
			return false;
		}

		$GLOBALS['otp_test_options'][ $option ] = $value;
		return true;
	}
}

if ( ! function_exists( 'get_option' ) ) {
	function get_option( string $option, $default = false ) {
		return array_key_exists( $option, $GLOBALS['otp_test_options'] )
			? $GLOBALS['otp_test_options'][ $option ]
			: $default;
	}
}

if ( ! function_exists( 'update_option' ) ) {
	function update_option( string $option, $value, $autoload = null ): bool {
		if ( isset( $GLOBALS['otp_test_fail_option_update'] ) && $GLOBALS['otp_test_fail_option_update'] ) {
			return false;
		}

		$GLOBALS['otp_test_options'][ $option ] = $value;
		return true;
	}
}

if ( ! function_exists( 'wp_roles' ) ) {
	function wp_roles() {
		return (object) array( 'roles' => $GLOBALS['otp_test_roles'] );
	}
}

if ( ! function_exists( 'translate_user_role' ) ) {
	function translate_user_role( string $role ): string {
		return $role;
	}
}

if ( ! function_exists( 'get_pages' ) ) {
	function get_pages( array $arguments = array() ): array {
		return $GLOBALS['otp_test_pages'];
	}
}

if ( ! function_exists( 'get_the_title' ) ) {
	function get_the_title( $page ): string {
		return isset( $page->post_title ) ? $page->post_title : '';
	}
}

if ( ! function_exists( 'rest_authorization_required_code' ) ) {
	function rest_authorization_required_code(): int {
		return 401;
	}
}

if ( ! function_exists( 'wp_verify_nonce' ) ) {
	function wp_verify_nonce( string $nonce, string $action ): bool {
		return 'wp_rest' === $action && $nonce === $GLOBALS['otp_test_nonce'];
	}
}

if ( ! function_exists( 'wp_create_nonce' ) ) {
	function wp_create_nonce( string $action ): string {
		return 'wp_rest' === $action ? $GLOBALS['otp_test_nonce'] : '';
	}
}

if ( ! function_exists( 'rest_url' ) ) {
	function rest_url( string $path = '' ): string {
		return 'https://example.test/wp-json/' . ltrim( $path, '/' );
	}
}

if ( ! function_exists( 'get_bloginfo' ) ) {
	function get_bloginfo( string $show = 'name' ): string {
		return 'name' === $show ? 'Example Site' : '';
	}
}

if ( ! function_exists( 'get_permalink' ) ) {
	function get_permalink( int $post_id ): string {
		return isset( $GLOBALS['otp_test_permalink_by_id'][ $post_id ] )
			? $GLOBALS['otp_test_permalink_by_id'][ $post_id ]
			: 'https://example.test/terms/?page_id=' . $post_id;
	}
}

if ( ! function_exists( 'get_post_type' ) ) {
	function get_post_type( int $post_id ): string {
		return isset( $GLOBALS['otp_test_posts'][ $post_id ]->post_type )
			? $GLOBALS['otp_test_posts'][ $post_id ]->post_type
			: 'page';
	}
}

if ( ! function_exists( 'get_post_status' ) ) {
	function get_post_status( int $post_id ): string {
		return isset( $GLOBALS['otp_test_posts'][ $post_id ]->post_status )
			? $GLOBALS['otp_test_posts'][ $post_id ]->post_status
			: 'publish';
	}
}

if ( ! function_exists( 'get_post' ) ) {
	function get_post( int $post_id ) {
		return isset( $GLOBALS['otp_test_posts'][ $post_id ] ) ? $GLOBALS['otp_test_posts'][ $post_id ] : null;
	}
}

if ( ! function_exists( 'get_posts' ) ) {
	function get_posts( array $arguments = array() ): array {
		$results = array();
		foreach ( $GLOBALS['otp_test_posts'] as $post_id => $post ) {
			$post_types = isset( $arguments['post_type'] ) ? (array) $arguments['post_type'] : array( 'post' );
			$post_statuses = isset( $arguments['post_status'] ) ? (array) $arguments['post_status'] : array( 'publish' );
			if ( ! in_array( $post->post_type, $post_types, true ) || ! in_array( $post->post_status, $post_statuses, true ) ) {
				continue;
			}
			if ( isset( $arguments['meta_query'][0]['value'] ) ) {
				$template = $GLOBALS['otp_test_template_assignments'][ $post_id ] ?? '';
				if ( ! in_array( $template, (array) $arguments['meta_query'][0]['value'], true ) ) {
					continue;
				}
			}
			if ( isset( $arguments['name'] ) && $arguments['name'] !== ( $post->post_name ?? '' ) ) {
				continue;
			}
			$results[] = 'ids' === ( $arguments['fields'] ?? '' ) ? (int) $post_id : $post;
		}
		return $results;
	}
}

if ( ! function_exists( 'get_post_stati' ) ) {
	function get_post_stati(): array {
		return array( 'publish', 'draft', 'pending', 'private', 'future', 'auto-draft', 'trash' );
	}
}

if ( ! function_exists( 'get_post_types' ) ) {
	function get_post_types( array $arguments = array() ): array {
		return array( 'page' => 'page', 'post' => 'post', 'attachment' => 'attachment' );
	}
}

if ( ! function_exists( 'get_page_by_path' ) ) {
	function get_page_by_path( string $page_path, $output = 'OBJECT', $post_type = 'page' ) {
		return isset( $GLOBALS['otp_test_path_collisions'][ trim( $page_path, '/' ) ] )
			? $GLOBALS['otp_test_path_collisions'][ trim( $page_path, '/' ) ]
			: false;
	}
}

if ( ! function_exists( 'url_to_postid' ) ) {
	function url_to_postid( string $url ): int {
		return (int) ( $GLOBALS['otp_test_url_to_post_id'][ $url ] ?? 0 );
	}
}

if ( ! function_exists( 'user_trailingslashit' ) ) {
	function user_trailingslashit( string $string, string $type_of_url = '' ): string {
		return trailingslashit( $string );
	}
}

if ( ! function_exists( 'untrailingslashit' ) ) {
	function untrailingslashit( string $string ): string {
		return rtrim( $string, '/\\\\' );
	}
}

if ( ! function_exists( 'is_admin' ) ) {
	function is_admin(): bool {
		return ! empty( $GLOBALS['otp_test_is_admin'] );
	}
}

if ( ! function_exists( 'wp_doing_ajax' ) ) {
	function wp_doing_ajax(): bool {
		return ! empty( $GLOBALS['otp_test_is_ajax'] );
	}
}

if ( ! function_exists( 'nocache_headers' ) ) {
	function nocache_headers(): void {
		$GLOBALS['otp_test_nocache_headers'] = true;
	}
}

if ( ! function_exists( 'home_url' ) ) {
	function home_url( string $path = '/' ): string {
		return 'https://example.test/' . ltrim( $path, '/' );
	}
}

if ( ! function_exists( 'wp_validate_redirect' ) ) {
	function wp_validate_redirect( string $location, string $default = '' ): string {
		$parts = parse_url( $location );
		if ( false === $parts ) {
			return $default;
		}
		if ( isset( $parts['scheme'] ) && ! in_array( strtolower( $parts['scheme'] ), array( 'http', 'https' ), true ) ) {
			return $default;
		}
		if ( isset( $parts['host'] ) && 'example.test' !== strtolower( $parts['host'] ) ) {
			return $default;
		}
		if ( ! isset( $parts['host'] ) && 0 !== strpos( $location, '/' ) ) {
			return $default;
		}
		return $location;
	}
}

if ( ! function_exists( 'is_page' ) ) {
	function is_page( $page = '' ): bool {
		return ! empty( $GLOBALS['otp_test_is_page'] );
	}
}

if ( ! function_exists( 'get_queried_object_id' ) ) {
	function get_queried_object_id(): int {
		return (int) ( $GLOBALS['otp_test_queried_object_id'] ?? 0 );
	}
}

if ( ! function_exists( 'get_page_template_slug' ) ) {
	function get_page_template_slug( $post = null ): string {
		return isset( $GLOBALS['otp_test_page_template_slug'] ) ? $GLOBALS['otp_test_page_template_slug'] : '';
	}
}

if ( ! function_exists( 'is_ssl' ) ) {
	function is_ssl(): bool {
		return ! empty( $GLOBALS['otp_test_is_ssl'] );
	}
}

if ( ! function_exists( 'site_url' ) ) {
	function site_url(): string {
		return $GLOBALS['otp_test_site_url'];
	}
}

if ( ! function_exists( 'wp_get_environment_type' ) ) {
	function wp_get_environment_type(): string {
		return $GLOBALS['otp_test_environment_type'];
	}
}

if ( ! function_exists( 'wp_localize_script' ) ) {
	function wp_localize_script( ...$arguments ): void {
		$GLOBALS['otp_test_localized_scripts'][] = $arguments;
	}
}

if ( ! function_exists( 'sanitize_text_field' ) ) {
	function sanitize_text_field( string $value ): string {
		$value = strip_tags( $value );
		$value = preg_replace( '/[\r
	 ]+/', ' ', $value );

		return trim( $value );
	}
}

if ( ! function_exists( 'wp_html_excerpt' ) ) {
	function wp_html_excerpt( string $text, int $length, $more = null ): string {
		$text = sanitize_text_field( $text );
		if ( function_exists( 'mb_substr' ) ) {
			return mb_substr( $text, 0, $length ) . ( mb_strlen( $text ) > $length ? (string) $more : '' );
		}
		return substr( $text, 0, $length ) . ( strlen( $text ) > $length ? (string) $more : '' );
	}
}

if ( ! function_exists( 'sanitize_key' ) ) {
	function sanitize_key( string $key ): string {
		return strtolower( preg_replace( '/[^a-z0-9_\-]/', '', $key ) );
	}
}

if ( ! function_exists( 'esc_url_raw' ) ) {
	function esc_url_raw( string $url, ?array $protocols = null ): string {
		$url = filter_var( $url, FILTER_SANITIZE_URL );

		if ( null !== $protocols && ! in_array( strtolower( (string) wp_parse_url( $url, PHP_URL_SCHEME ) ), $protocols, true ) ) {
			return '';
		}

		return $url;
	}
}

if ( ! function_exists( 'wp_parse_url' ) ) {
	function wp_parse_url( string $url, int $component = -1 ) {
		return parse_url( $url, $component );
	}
}

if ( ! function_exists( 'get_post_type' ) ) {
	function get_post_type( int $post_id ): ?string {
		return isset( $GLOBALS['otp_test_post_types'][ $post_id ] )
			? $GLOBALS['otp_test_post_types'][ $post_id ]
			: null;
	}
}

if ( ! function_exists( 'dbDelta' ) ) {
	function dbDelta( string $sql ): array {
		$GLOBALS['otp_test_dbdelta'][] = $sql;
		return array();
	}
}

if ( ! function_exists( 'get_user_meta' ) ) {
	function get_user_meta( int $user_id, string $key = '', bool $single = false ) {
		$values = isset( $GLOBALS['otp_test_user_meta'][ $user_id ][ $key ] )
			? $GLOBALS['otp_test_user_meta'][ $user_id ][ $key ]
			: array();

		if ( $single ) {
			return empty( $values ) ? '' : reset( $values );
		}

		return $values;
	}
}

if ( ! function_exists( 'is_wp_error' ) ) {
	function is_wp_error( $thing ): bool {
		return $thing instanceof WP_Error;
	}
}

if ( ! function_exists( '__' ) ) {
	function __( string $text, string $domain = 'default' ): string {
		return $text;
	}
}

if ( ! function_exists( 'is_checkout' ) ) {
	function is_checkout(): bool {
		return ! empty( $GLOBALS['otp_test_is_checkout'] );
	}
}

if ( ! function_exists( 'wc_get_page_permalink' ) ) {
	function wc_get_page_permalink( string $page ): string {
		return 'myaccount' === $page ? $GLOBALS['otp_test_account_url'] : '';
	}
}

if ( ! function_exists( 'add_query_arg' ) ) {
	function add_query_arg( $key, $value = null, string $url = '' ): string {
		if ( is_array( $key ) ) {
			$args = $key;
			$url = (string) $value;
		} else {
			$args = array( (string) $key => $value );
		}
		return $url . ( false === strpos( $url, '?' ) ? '?' : '&' ) . http_build_query( $args );
	}
}

if ( ! function_exists( 'get_current_user_id' ) ) {
	function get_current_user_id(): int {
		return (int) ( $GLOBALS['otp_test_current_user_id'] ?? 0 );
	}
}

if ( ! function_exists( 'is_user_logged_in' ) ) {
	function is_user_logged_in(): bool {
		return ! empty( $GLOBALS['otp_test_user_logged_in'] );
	}
}

if ( ! function_exists( 'current_user_can' ) ) {
	function current_user_can( string $capability ): bool {
		return ! empty( $GLOBALS['otp_test_capabilities'][ $capability ] );
	}
}

if ( ! function_exists( 'wp_die' ) ) {
	function wp_die( string $message ): void {
		throw new RuntimeException( $message );
	}
}

if ( ! function_exists( 'esc_html__' ) ) {
	function esc_html__( string $text, string $domain = 'default' ): string {
		return htmlspecialchars( $text, ENT_QUOTES, 'UTF-8' );
	}
}

if ( ! function_exists( 'esc_html_e' ) ) {
	function esc_html_e( string $text, string $domain = 'default' ): void {
		echo htmlspecialchars( $text, ENT_QUOTES, 'UTF-8' );
	}
}

if ( ! function_exists( 'get_locale' ) ) {
	function get_locale(): string {
		return $GLOBALS['otp_test_locale'];
	}
}

if ( ! function_exists( 'wp_timezone_string' ) ) {
	function wp_timezone_string(): string {
		return 'UTC';
	}
}

if ( ! function_exists( 'get_user_locale' ) ) {
	function get_user_locale(): string {
		return isset( $GLOBALS['otp_test_user_locale'] )
			? $GLOBALS['otp_test_user_locale']
			: $GLOBALS['otp_test_locale'];
	}
}

if ( ! function_exists( 'esc_url' ) ) {
	function esc_url( string $url ): string {
		return htmlspecialchars( $url, ENT_QUOTES, 'UTF-8' );
	}
}

if ( ! function_exists( 'esc_html' ) ) {
	function esc_html( string $text ): string {
		return htmlspecialchars( $text, ENT_QUOTES, 'UTF-8' );
	}
}

if ( ! function_exists( 'esc_attr_e' ) ) {
	function esc_attr_e( string $text, string $domain = 'default' ): void {
		echo htmlspecialchars( $text, ENT_QUOTES, 'UTF-8' );
	}
}

if ( ! function_exists( 'is_rtl' ) ) {
	function is_rtl(): bool {
		if ( null !== $GLOBALS['otp_test_is_rtl'] ) {
			return (bool) $GLOBALS['otp_test_is_rtl'];
		}
		return (bool) preg_match( '/^(ar|fa|he|ur)(_|$)/i', get_locale() );
	}
}

if ( ! function_exists( 'sanitize_email' ) ) {
	function sanitize_email( string $email ): string {
		return filter_var( $email, FILTER_SANITIZE_EMAIL );
	}
}

if ( ! function_exists( 'is_email' ) ) {
	function is_email( string $email ) {
		return false !== filter_var( $email, FILTER_VALIDATE_EMAIL ) ? $email : false;
	}
}

if ( ! function_exists( 'update_user_meta' ) ) {
	function update_user_meta( int $user_id, string $key, $value ) {
		$GLOBALS['otp_test_user_meta'][ $user_id ][ $key ] = array( $value );
		return 1;
	}
}

if ( ! function_exists( 'esc_attr' ) ) {
	function esc_attr( string $text ): string {
		return htmlspecialchars( $text, ENT_QUOTES, 'UTF-8' );
	}
}

if ( ! function_exists( 'add_menu_page' ) ) {
	function add_menu_page( ...$arguments ): void {
		$GLOBALS['otp_test_menu_pages'][] = $arguments;
	}
}

if ( ! function_exists( 'wp_register_script' ) ) {
	function wp_register_script( ...$arguments ): bool {
		$GLOBALS['otp_test_registered_scripts'][] = $arguments;
		return true;
	}
}

if ( ! function_exists( 'wp_register_style' ) ) {
	function wp_register_style( ...$arguments ): bool {
		$GLOBALS['otp_test_registered_styles'][] = $arguments;
		return true;
	}
}

if ( ! function_exists( 'wp_enqueue_script' ) ) {
	function wp_enqueue_script( ...$arguments ): void {
		$GLOBALS['otp_test_scripts'][] = $arguments;
	}
}

if ( ! function_exists( 'wp_enqueue_style' ) ) {
	function wp_enqueue_style( ...$arguments ): void {
		$GLOBALS['otp_test_styles'][] = $arguments;
	}
}

if ( ! function_exists( 'wp_style_add_data' ) ) {
	function wp_style_add_data( ...$arguments ): void {
		$GLOBALS['otp_test_style_data'][] = $arguments;
	}
}

if ( ! function_exists( 'wp_set_script_translations' ) ) {
	function wp_set_script_translations( ...$arguments ): void {
		$GLOBALS['otp_test_translations'][] = $arguments;
	}
}

if ( ! function_exists( 'wp_salt' ) ) {
	function wp_salt( string $scheme = 'auth' ): string {
		return 'otp-test-secret-' . $scheme;
	}
}

if ( ! function_exists( 'wp_unslash' ) ) {
	function wp_unslash( $value ) {
		return is_string( $value ) ? stripslashes( $value ) : $value;
	}
}

if ( ! function_exists( 'do_action' ) ) {
	function do_action( string $hook, ...$arguments ): void {
		$GLOBALS['otp_test_fired_actions'][] = array( $hook, $arguments );
	}
}

if ( ! function_exists( 'get_transient' ) ) {
	function get_transient( string $key ) {
		return isset( $GLOBALS['otp_test_transients'][ $key ] ) ? $GLOBALS['otp_test_transients'][ $key ] : false;
	}
}

if ( ! function_exists( 'set_transient' ) ) {
	function set_transient( string $key, $value, int $expiration = 0 ): bool {
		$GLOBALS['otp_test_transients'][ $key ] = $value;
		return true;
	}
}

if ( ! function_exists( 'delete_transient' ) ) {
	function delete_transient( string $key ): bool {
		unset( $GLOBALS['otp_test_transients'][ $key ] );
		return true;
	}
}

if ( ! function_exists( 'wp_generate_password' ) ) {
	function wp_generate_password( int $length = 12, bool $special_chars = true, bool $extra_special_chars = false ): string {
		return substr( bin2hex( random_bytes( (int) ceil( $length / 2 ) ) ), 0, $length );
	}
}

if ( ! function_exists( 'wp_insert_user' ) ) {
	function wp_insert_user( array $userdata ) {
		foreach ( $GLOBALS['otp_test_users'] as $user ) {
			if ( $user->user_login === $userdata['user_login'] ) {
				return new WP_Error( 'existing_user_login', 'User login already exists.' );
			}
		}

		$user_id           = ++$GLOBALS['otp_test_next_user_id'];
		$user              = (object) $userdata;
		$user->ID          = $user_id;
		$user->user_pass   = password_hash( $userdata['user_pass'], PASSWORD_DEFAULT );
		$GLOBALS['otp_test_users'][ $user_id ] = $user;

		return $user_id;
	}
}

if ( ! function_exists( 'get_user_by' ) ) {
	function get_user_by( string $field, $value ) {
		foreach ( $GLOBALS['otp_test_users'] as $user ) {
			if ( ( 'id' === $field && (int) $user->ID === (int) $value ) || ( 'login' === $field && $user->user_login === $value ) ) {
				return $user;
			}
		}

		return false;
	}
}

if ( ! function_exists( 'wp_delete_user' ) ) {
	function wp_delete_user( int $user_id ): bool {
		unset( $GLOBALS['otp_test_users'][ $user_id ] );
		return true;
	}
}

if ( ! function_exists( 'wp_check_password' ) ) {
	function wp_check_password( string $password, string $hash, int $user_id = 0 ): bool {
		return password_verify( $password, $hash );
	}
}

if ( ! function_exists( 'wp_set_password' ) ) {
	function wp_set_password( string $password, int $user_id ): void {
		$user = get_user_by( 'id', $user_id );
		if ( $user ) {
			$user->user_pass = password_hash( $password, PASSWORD_DEFAULT );
		}
	}
}

if ( ! function_exists( 'wp_set_current_user' ) ) {
	function wp_set_current_user( int $user_id ) {
		$GLOBALS['otp_test_current_user'] = $user_id;
		return get_user_by( 'id', $user_id );
	}
}

if ( ! function_exists( 'wp_set_auth_cookie' ) ) {
	function wp_set_auth_cookie( int $user_id, bool $remember = false, $secure = '', string $token = '' ): void {
		$GLOBALS['otp_test_auth_cookie'] = array( $user_id, $remember, $secure );
	}
}


if ( ! function_exists( 'wp_attachment_is_image' ) ) {
	function wp_attachment_is_image( int $attachment_id ): bool {
		return ! empty( $GLOBALS['otp_test_image_attachments'][ $attachment_id ] );
	}
}


if ( ! function_exists( 'wp_get_attachment_image' ) ) {
	function wp_get_attachment_image( int $attachment_id, $size = 'thumbnail', bool $icon = false, array $attr = array() ): string {
		if ( ! wp_attachment_is_image( $attachment_id ) ) {
			return '';
		}
		$class = isset( $attr['class'] ) ? esc_attr( $attr['class'] ) : '';
		$alt   = isset( $attr['alt'] ) ? esc_attr( $attr['alt'] ) : '';
		return '<img src="' . esc_url( 'https://example.test/media/' . $attachment_id . '.png' ) . '" class="' . $class . '" alt="' . $alt . '" />';
	}
}

if ( ! function_exists( 'wp_enqueue_media' ) ) {
	function wp_enqueue_media(): void {
		$GLOBALS['otp_test_media_enqueued'] = true;
	}
}



if ( ! function_exists( 'wp_json_encode' ) ) {
	function wp_json_encode( $data, int $options = 0, int $depth = 512 ) {
		return json_encode( $data, $options, $depth );
	}
}

if ( ! function_exists( 'wp_unique_id' ) ) {
	function wp_unique_id( string $prefix = '' ): string {
		$GLOBALS['otp_test_unique_id']++;
		return $prefix . $GLOBALS['otp_test_unique_id'];
	}
}

if ( ! function_exists( 'register_block_type' ) ) {
	function register_block_type( string $block_type, array $args = array() ): bool {
		$GLOBALS['otp_test_registered_blocks'][] = array( $block_type, $args );
		return true;
	}
}

if ( ! function_exists( 'add_shortcode' ) ) {
	function add_shortcode( string $tag, $callback ): void {
		$GLOBALS['otp_test_shortcodes'][ $tag ] = $callback;
	}
}


if ( ! class_exists( 'WP_REST_Response' ) ) {
	class WP_REST_Response {
		private $data;
		private $status;

		public function __construct( $data = null, int $status = 200 ) {
			$this->data = $data;
			$this->status = $status;
		}

		public function get_data() {
			return $this->data;
		}

		public function get_status(): int {
			return $this->status;
		}
	}
}

if ( ! function_exists( 'checked' ) ) {
	function checked( $checked, $current = true, bool $display = true ): string {
		$result = (string) $checked === (string) $current ? "checked='checked'" : '';
		if ( $display ) {
			echo $result;
		}
		return $result;
	}
}

if ( ! function_exists( 'delete_option' ) ) {
	function delete_option( string $option ): bool {
		$exists = array_key_exists( $option, $GLOBALS['otp_test_options'] );
		unset( $GLOBALS['otp_test_options'][ $option ] );
		return $exists;
	}
}

if ( ! function_exists( 'get_userdata' ) ) {
	function get_userdata( int $user_id ) {
		$user = get_user_by( 'id', $user_id );
		if ( $user ) {
			foreach ( array( 'first_name', 'last_name', 'display_name', 'nickname', 'user_email' ) as $property ) {
				$meta_value = get_user_meta( $user_id, $property, true );
				if ( '' !== $meta_value ) {
					$user->{$property} = $meta_value;
				} elseif ( ! isset( $user->{$property} ) ) {
					$user->{$property} = '';
				}
			}
		}
		return $user;
	}
}

if ( ! function_exists( 'remove_filter' ) ) {
	function remove_filter( string $hook, $callback, int $priority = 10 ): bool {
		$removed = false;
		$GLOBALS['otp_test_filters'] = array_values(
			array_filter(
				$GLOBALS['otp_test_filters'],
				static function ( array $filter ) use ( $hook, $callback, $priority, &$removed ): bool {
					$matches = $filter[0] === $hook && $filter[1] === $callback && $filter[2] === $priority;
					if ( $matches ) {
						$removed = true;
					}
					return ! $matches;
				}
			)
		);
		return $removed;
	}
}

if ( ! function_exists( 'sanitize_textarea_field' ) ) {
	function sanitize_textarea_field( string $value ): string {
		$value = str_replace( array( "\r\n", "\r" ), "\n", $value );
		return trim( preg_replace( '/[\\x00-\\x08\\x0B\\x0C\\x0E-\\x1F\\x7F]/u', '', strip_tags( $value ) ) );
	}
}

if ( ! function_exists( 'wp_remote_post' ) ) {
	function wp_remote_post( string $url, array $arguments = array() ) {
		$GLOBALS['otp_test_http_stub_called'] = true;
		$preempt = false;
		foreach ( $GLOBALS['otp_test_filters'] as $filter ) {
			if ( 'pre_http_request' !== $filter[0] ) {
				continue;
			}
			$preempt = call_user_func( $filter[1], $preempt, $arguments, $url );
		}
		// Provider transport tests use this explicit fixture as the final response source.
		// Run filters first so they can still capture the request URL and arguments.
		if ( array_key_exists( 'otp_test_http_response_body', $GLOBALS ) ) {
			$GLOBALS['otp_test_http_stub_response_body'] = $GLOBALS['otp_test_http_response_body'];
			if ( ! empty( $GLOBALS['otp_test_http_error'] ) ) {
				return new WP_Error( 'http_request_failed', 'Simulated network failure.' );
			}

			return array(
				'headers'  => array(),
				'body'     => $GLOBALS['otp_test_http_response_body'],
				'response' => array(
					'code'    => $GLOBALS['otp_test_http_response_code'] ?? 200,
					'message' => 'OK',
				),
				'cookies'  => array(),
				'filename' => null,
			);
		}

		return false !== $preempt
			? $preempt
			: new WP_Error( 'http_request_failed', 'No synthetic HTTP response was configured.' );
	}
}

if ( ! function_exists( 'wp_remote_retrieve_body' ) ) {
	function wp_remote_retrieve_body( $response ): string {
		$body = is_array( $response ) && isset( $response['body'] ) ? (string) $response['body'] : '';
		$GLOBALS['otp_test_http_last_retrieved_body'] = $body;
		return $body;
	}
}

if ( ! function_exists( 'wp_remote_retrieve_response_code' ) ) {
	function wp_remote_retrieve_response_code( $response ): int {
		return is_array( $response ) && isset( $response['response']['code'] ) ? (int) $response['response']['code'] : 0;
	}
}

if ( ! function_exists( 'wp_remote_retrieve_header' ) ) {
	function wp_remote_retrieve_header( $response, string $header ) {
		$headers = is_array( $response ) && isset( $response['headers'] ) ? $response['headers'] : array();
		return $headers[ strtolower( $header ) ] ?? '';
	}
}

if ( ! defined( 'DAY_IN_SECONDS' ) ) {
	define( 'DAY_IN_SECONDS', 86400 );
}

function melipayamak_otp_test_reset_state(): void {
	$GLOBALS['otp_test_actions']      = array();
	$GLOBALS['otp_test_filters']      = array();
	$GLOBALS['otp_test_http_stub_called'] = false;
	unset( $GLOBALS['otp_test_http_last_retrieved_body'], $GLOBALS['otp_test_http_stub_response_body'] );
	$GLOBALS['otp_test_fired_actions'] = array();
	$GLOBALS['otp_test_transients'] = array();
	$GLOBALS['otp_test_users'] = array();
	$GLOBALS['otp_test_next_user_id'] = 100;
	$GLOBALS['otp_test_current_user'] = 0;
	$GLOBALS['otp_test_auth_cookie'] = null;
	$GLOBALS['otp_test_dbdelta']     = array();
	$GLOBALS['otp_test_capabilities'] = array( 'manage_options' => true );
	$GLOBALS['otp_test_locale']       = 'en_US';
	$GLOBALS['otp_test_user_locale']  = 'en_US';
	$GLOBALS['otp_test_activation_hooks'] = array();
	$GLOBALS['otp_test_deactivation_hooks'] = array();
	$GLOBALS['otp_test_menu_pages']   = array();
	$GLOBALS['otp_test_options']      = array();
	$GLOBALS['otp_test_user_meta'] = array();
	$GLOBALS['otp_test_nonce']        = 'valid-rest-nonce';
	$GLOBALS['otp_test_post_types']   = array();
	$GLOBALS['otp_test_rest_routes']  = array();
	$GLOBALS['otp_test_roles']        = array(
		'administrator' => array( 'name' => 'Administrator', 'capabilities' => array( 'manage_options' => true ) ),
		'subscriber'    => array( 'name' => 'Subscriber', 'capabilities' => array() ),
		'editor'        => array( 'name' => 'Editor', 'capabilities' => array() ),
	);
	$GLOBALS['otp_test_pages'] = array();
	$GLOBALS['otp_test_posts'] = array();
	$GLOBALS['otp_test_template_assignments'] = array();
	$GLOBALS['otp_test_permalink_by_id'] = array();
	$GLOBALS['otp_test_path_collisions'] = array();
	$GLOBALS['otp_test_url_to_post_id'] = array();
	$GLOBALS['otp_test_is_admin'] = false;
	$GLOBALS['otp_test_is_ajax'] = false;
	$GLOBALS['otp_test_nocache_headers'] = false;
	$GLOBALS['otp_test_image_attachments'] = array();
	$GLOBALS['otp_test_media_enqueued'] = false;
	$GLOBALS['otp_test_unique_id'] = 0;
	$GLOBALS['otp_test_is_rtl'] = null;
	$GLOBALS['otp_test_user_logged_in'] = false;
	$GLOBALS['otp_test_current_user_id'] = 0;
	$GLOBALS['otp_test_is_checkout'] = false;
	$GLOBALS['otp_test_is_page'] = false;
	$GLOBALS['otp_test_page_template_slug'] = '';
	$GLOBALS['otp_test_queried_object_id'] = 0;
	$GLOBALS['otp_test_account_url'] = 'https://example.test/my-account/';
	$GLOBALS['otp_test_registered_blocks'] = array();
	$GLOBALS['otp_test_shortcodes'] = array();
	$GLOBALS['otp_test_scripts']      = array();
	$GLOBALS['otp_test_registered_scripts'] = array();
	$GLOBALS['otp_test_registered_styles'] = array();
	$GLOBALS['otp_test_styles']       = array();
	$GLOBALS['otp_test_style_data']   = array();
	$GLOBALS['otp_test_translations'] = array();
	$GLOBALS['otp_test_localized_scripts'] = array();
	$GLOBALS['otp_test_fail_option_update'] = false;
	$GLOBALS['otp_test_is_ssl'] = false;
	$GLOBALS['otp_test_site_url'] = 'http://192.168.1.50/';
	$GLOBALS['otp_test_environment_type'] = 'development';
}

melipayamak_otp_test_reset_state();
