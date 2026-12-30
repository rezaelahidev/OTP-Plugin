<?php
/**
 * Plugin Name: MeliPayamak OTP
 * Description: A WordPress plugin for OTP and password-based login and registration.
 * Version: 0.1.0
 * Author: Melipayamak
 * Requires at least: 7.1.5
 * Requires PHP: 8.3
 * License: GPL-2.0-or-later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: melipayamak-otp
 * Domain Path: /languages
 *
 * @package MelipayamakOTP
 */

use Melipayamak\Otp\Plugin;

defined( 'ABSPATH' ) || exit;

// Define the plugin constants.
define( 'MELI_OTP_VERSION', '0.1.0' );
define( 'MELI_OTP_FILE', __FILE__ );
define( 'MELI_OTP_NAME', 'Melipayamak OTP' );

$autoload_file = __DIR__ . '/vendor/autoload.php';

if ( ! is_readable( $autoload_file ) ) {
	add_action(
		'admin_notices',
		static function () {
			if ( ! current_user_can( 'manage_options' ) ) {
				return;
			}
			?>
			<div class="notice notice-error">
				<p>
					<?php
					esc_html_e(
						'Composer dependencies are missing. Run composer install in the plugin directory.',
						'melipayamak-otp'
					);
					?>
				</p>
			</div>
			<?php
		}
	);
	return;
}

// Load the autoloader files.
require_once $autoload_file;

// Enable Whoops error handler in debug mode.
if ( defined( 'WP_DEBUG' ) && WP_DEBUG && class_exists( \Whoops\Run::class ) ) {
	$whoops = new \Whoops\Run();
	$whoops->pushHandler( new \Whoops\Handler\PrettyPageHandler() );
	$whoops->register();
}

// Register the main plugin module.
Plugin::get_instance( __FILE__ )->register();
