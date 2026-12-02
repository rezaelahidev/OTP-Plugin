<?php
/**
 * Boots the real WordPress test suite and loads the plugin under test.
 *
 * @package MelipayamakOTP
 */

declare( strict_types=1 );

use Yoast\WPTestUtils\WPIntegration;

define( 'TESTS_PLUGIN_DIR', dirname( __DIR__, 2 ) );
define( 'TESTS_PLUGIN_FILE', TESTS_PLUGIN_DIR . '/otp-plugin.php' );
define( 'TESTS_PLUGIN_DATA_DIR', TESTS_PLUGIN_DIR . '/tests/data/' );

$wp_develop_dir = getenv( 'WP_DEVELOP_DIR' );

if ( ! defined( 'WP_CORE_DIR' ) && false !== $wp_develop_dir && '' !== $wp_develop_dir ) {
	define( 'WP_CORE_DIR', rtrim( $wp_develop_dir, '/\\' ) . '/src' );
}

if ( ! is_readable( TESTS_PLUGIN_FILE ) ) {
	fwrite( STDERR, 'The plugin entry file could not be found: ' . TESTS_PLUGIN_FILE . PHP_EOL );
	exit( 1 );
}

require_once TESTS_PLUGIN_DIR . '/vendor/yoast/wp-test-utils/src/WPIntegration/bootstrap-functions.php';

$tests_dir = WPIntegration\get_path_to_wp_test_dir();

if ( ! is_dir( $tests_dir . 'includes' ) ) {
	fwrite(
		STDERR,
		'The WordPress PHPUnit test suite could not be found at WP_TESTS_DIR. Start wp-env and run PHPUnit inside its CLI container.' . PHP_EOL
	);
	exit( 1 );
}

require_once $tests_dir . 'includes/functions.php';

/**
 * Loads the plugin before WordPress finishes bootstrapping.
 */
tests_add_filter(
	'muplugins_loaded',
	static function (): void {
		require_once TESTS_PLUGIN_FILE;
	}
);

WPIntegration\bootstrap_it();
