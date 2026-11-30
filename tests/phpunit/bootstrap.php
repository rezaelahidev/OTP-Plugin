<?php
/**
 * Minimal WordPress stubs for isolated plugin tests.
 *
 * @package MelipayamakOTP
 */

declare( strict_types=1 );

require_once dirname( __DIR__, 2 ) . '/vendor/autoload.php';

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

if ( ! function_exists( 'plugin_dir_url' ) ) {
	function plugin_dir_url( string $file ): string {
		return 'https://example.test/';
	}
}

if ( ! function_exists( 'add_action' ) ) {
	function add_action( string $hook, $callback ): void {
		$GLOBALS['otp_test_actions'][] = array( $hook, $callback );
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

if ( ! function_exists( 'get_user_locale' ) ) {
	function get_user_locale(): string {
		return $GLOBALS['otp_test_locale'];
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

function melipayamak_otp_test_reset_state(): void {
	$GLOBALS['otp_test_actions']      = array();
	$GLOBALS['otp_test_dbdelta']     = array();
	$GLOBALS['otp_test_capabilities'] = array( 'manage_options' => true );
	$GLOBALS['otp_test_locale']       = 'en_US';
	$GLOBALS['otp_test_activation_hooks'] = array();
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
	$GLOBALS['otp_test_scripts']      = array();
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
