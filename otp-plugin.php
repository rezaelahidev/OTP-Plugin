<?php
/**
 * Plugin Name: MeliPayamak OTP
 * Description: A navigable, static administration shell for future OTP settings.
 * Version: 0.1.0
 * Text Domain: melipayamak-otp
 * Domain Path: /languages
 *
 * @package MelipayamakOTP
 */

defined( 'ABSPATH' ) || exit;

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
				<p><?php esc_html_e( 'The MeliPayamak OTP Composer autoloader is missing. Run composer dump-autoload --optimize in the plugin directory.', 'melipayamak-otp' ); ?></p>
			</div>
			<?php
		}
	);
	return;
}

require_once $autoload_file;

( new \Melipayamak\Otp\Plugin( __FILE__ ) )->register();
