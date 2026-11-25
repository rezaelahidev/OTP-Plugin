<?php
/**
 * Minimal WordPress stubs for isolated plugin tests.
 *
 * @package MelipayamakOTP
 */

declare( strict_types=1 );

require_once dirname( __DIR__, 2 ) . '/vendor/autoload.php';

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
	$GLOBALS['otp_test_capabilities'] = array( 'manage_options' => true );
	$GLOBALS['otp_test_locale']       = 'en_US';
	$GLOBALS['otp_test_menu_pages']   = array();
	$GLOBALS['otp_test_scripts']      = array();
	$GLOBALS['otp_test_styles']       = array();
	$GLOBALS['otp_test_style_data']   = array();
	$GLOBALS['otp_test_translations'] = array();
}

melipayamak_otp_test_reset_state();
