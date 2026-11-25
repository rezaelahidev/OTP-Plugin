<?php
/**
 * Smoke test for the Composer autoloader and WordPress hook registration.
 *
 * @package MelipayamakOTP
 */

declare( strict_types=1 );

if ( 'cli' !== PHP_SAPI ) {
	exit;
}

function plugin_dir_path( string $file ): string {
	return dirname( $file ) . DIRECTORY_SEPARATOR;
}

function plugin_dir_url( string $file ): string {
	return 'https://example.test/';
}

function add_action( string $hook, callable $callback ): void {
	$GLOBALS['registered_hooks'][] = $hook;
}

require dirname( __DIR__ ) . '/vendor/autoload.php';

$plugin_class = 'Melipayamak\\Otp\\Plugin';
$page_class   = 'Melipayamak\\Otp\\Admin\\AdminPage';
$assets_class = 'Melipayamak\\Otp\\Admin\\Assets';

foreach ( array( $plugin_class, $page_class, $assets_class ) as $class ) {
	if ( ! class_exists( $class ) ) {
		fwrite( STDERR, $class . " was not autoloaded.\n" );
		exit(1);
	}
}

$plugin = new $plugin_class( dirname( __DIR__ ) . '/otp-plugin.php' );
$plugin->register();

$expected_hooks = array( 'plugins_loaded', 'admin_menu', 'admin_enqueue_scripts' );

if ( $expected_hooks !== $GLOBALS['registered_hooks'] ) {
	fwrite( STDERR, "Unexpected WordPress hooks were registered.\n" );
	exit(1);
}

echo "Composer PSR-4 autoload and hook smoke test passed.\n";
