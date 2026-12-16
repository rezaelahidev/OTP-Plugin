<?php
/**
 * Owns the first-use usage guide activation redirect.
 *
 * @package MelipayamakOTP
 */

declare( strict_types=1 );

namespace Melipayamak\Otp\Admin;

/**
 * Redirects the activating administrator to the plugin settings and opens the guide once.
 */
final class UsageGuide {
	private const PENDING_META = '_melipayamak_otp_usage_guide_pending';

	/**
	 * Registers the one-time post-activation redirect.
	 */
	public function register(): void {
		add_action( 'admin_init', array( $this, 'maybe_redirect_after_activation' ), 1 );
	}

	/**
	 * Schedules the guide only for a genuinely fresh installation.
	 *
	 * This callback runs before Settings::activate(), so the existence of the
	 * business settings option distinguishes an existing installation.
	 */
	public function activate(): void {
		if ( false !== get_option( 'melipayamak_otp_settings', false ) ) {
			return;
		}

		$user_id = get_current_user_id();
		if ( $user_id > 0 ) {
			update_user_meta( $user_id, self::PENDING_META, '1' );
		}
	}

	/**
	 * Redirects the activating administrator to the plugin settings once.
	 */
	public function maybe_redirect_after_activation(): void {
		if (
			! is_admin() ||
			( defined( 'REST_REQUEST' ) && REST_REQUEST ) ||
			( function_exists( 'wp_doing_ajax' ) && wp_doing_ajax() ) ||
			( function_exists( 'wp_doing_cron' ) && wp_doing_cron() ) ||
			! current_user_can( 'manage_options' )
		) {
			return;
		}

		$user_id = get_current_user_id();
		if (
			$user_id < 1 ||
			'1' !== (string) get_user_meta( $user_id, self::PENDING_META, true )
		) {
			return;
		}

		delete_user_meta( $user_id, self::PENDING_META );

		$settings_url = add_query_arg(
			array(
				'page'  => 'melipayamak-otp',
				'guide' => '1',
			),
			admin_url( 'admin.php' )
		);

		wp_safe_redirect( $settings_url );
		exit;
	}
}
