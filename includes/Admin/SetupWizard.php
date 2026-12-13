<?php
/**
 * Owns the first-run onboarding lifecycle and its administrator-only REST contract.
 *
 * @package MelipayamakOTP
 */

declare( strict_types=1 );

namespace Melipayamak\Otp\Admin;

use WP_Error;
use WP_REST_Request;

/**
 * Persists setup progress independently from business settings and credentials.
 */
final class SetupWizard {
	private const OPTION_NAME    = 'melipayamak_otp_setup_wizard';
	private const REST_NAMESPACE = 'melipayamak-otp/v1';
	private const REST_ROUTE     = '/setup-wizard';
	private const STEPS          = array( 'welcome', 'provider', 'authentication', 'appearance', 'review' );

	/**
	 * Registers the setup wizard REST routes.
	 */
	public function register(): void {
		add_action( 'rest_api_init', array( $this, 'register_rest_routes' ) );
		add_action( 'admin_notices', array( $this, 'render_admin_notice' ) );
	}

	/**
	 * Initializes first-run state before the settings activation callback runs.
	 *
	 * Existing installations already have the settings option and are deliberately
	 * marked as skipped so an upgrade or reactivation never launches onboarding.
	 */
	public function activate(): void {
		$is_fresh_install = false === get_option( 'melipayamak_otp_settings', false );
		$state            = array(
			'status'          => $is_fresh_install ? 'in_progress' : 'skipped',
			'current_step'    => 'welcome',
			'completed_steps' => array(),
			'updated_at'      => time(),
		);

		add_option( self::OPTION_NAME, $state, '', false );
	}

	/**
	 * Returns the public, credential-free wizard state.
	 *
	 * @return array<string, mixed> Public onboarding state.
	 */
	public static function get_state(): array {
		$stored = get_option( self::OPTION_NAME, array() );
		if ( ! is_array( $stored ) ) {
			$stored = array();
		}

		$status = isset( $stored['status'] ) && in_array( $stored['status'], array( 'in_progress', 'skipped', 'completed' ), true )
			? $stored['status']
			: 'skipped';
		$current_step = isset( $stored['current_step'] ) && in_array( $stored['current_step'], self::STEPS, true )
			? $stored['current_step']
			: 'welcome';
		$stored_completed_steps = isset( $stored['completed_steps'] ) && is_array( $stored['completed_steps'] )
			? $stored['completed_steps']
			: array();
		$completed_steps = array_values(
			array_filter(
				self::STEPS,
				static function ( string $step ) use ( $stored_completed_steps ): bool {
					return in_array( $step, $stored_completed_steps, true );
				}
			)
		);

		return array(
			'status'          => $status,
			'current_step'    => $current_step,
			'completed_steps' => $completed_steps,
			'updated_at'      => isset( $stored['updated_at'] ) && is_numeric( $stored['updated_at'] )
				? (int) $stored['updated_at']
				: 0,
		);
	}

	/**
	 * Displays a first-run entry point without redirecting administrators away
	 * from the screen they were working on after plugin activation.
	 */
	public function render_admin_notice(): void {
		if ( ! current_user_can( 'manage_options' ) || 'in_progress' !== self::get_state()['status'] ) {
			return;
		}

		$screen = function_exists( 'get_current_screen' ) ? get_current_screen() : null;
		if ( $screen && 'toplevel_page_melipayamak-otp' === $screen->id ) {
			return;
		}

		$setup_url = add_query_arg( array( 'page' => 'melipayamak-otp', 'setup' => '1' ), admin_url( 'admin.php' ) );
		?>
		<div class="notice notice-info">
			<p>
				<?php
				printf(
					/* translators: %s: link to the plugin setup wizard. */
					wp_kses_post( __( 'MeliPayamak OTP is ready. %s to complete the initial setup.', 'melipayamak-otp' ) ),
					'<a href="' . esc_url( $setup_url ) . '">' . esc_html__( 'Open the setup guide', 'melipayamak-otp' ) . '</a>'
				);
				?>
			</p>
		</div>
		<?php
	}

	/**
	 * Registers read and write routes for setup progress.
	 */
	public function register_rest_routes(): void {
		register_rest_route(
			self::REST_NAMESPACE,
			self::REST_ROUTE,
			array(
				array(
					'methods'             => 'GET',
					'callback'            => array( $this, 'read_state' ),
					'permission_callback' => array( $this, 'permissions_check' ),
				),
				array(
					'methods'             => 'POST',
					'callback'            => array( $this, 'save_state' ),
					'permission_callback' => array( $this, 'permissions_check' ),
				),
			)
		);
	}

	/**
	 * Checks administrator capability and the WordPress REST cookie nonce.
	 *
	 * @param WP_REST_Request $request Current REST request.
	 * @return true|WP_Error Whether the request may proceed.
	 */
	public function permissions_check( WP_REST_Request $request ) {
		if ( ! current_user_can( 'manage_options' ) ) {
			return new WP_Error(
				'rest_forbidden',
				__( 'You are not allowed to manage setup.', 'melipayamak-otp' ),
				array( 'status' => 403 )
			);
		}

		if ( ! wp_verify_nonce( $request->get_header( 'X-WP-Nonce' ), 'wp_rest' ) ) {
			return new WP_Error(
				'rest_cookie_invalid_nonce',
				__( 'The REST nonce is missing or invalid. Refresh the page and try again.', 'melipayamak-otp' ),
				array( 'status' => 403 )
			);
		}

		return true;
	}

	/**
	 * Returns the current setup state.
	 *
	 * @param WP_REST_Request $request Current REST request.
	 * @return array<string, mixed> Public wizard state.
	 */
	public function read_state( WP_REST_Request $request ): array {
		return self::get_state();
	}

	/**
	 * Validates and persists a credential-free wizard state transition.
	 *
	 * @param WP_REST_Request $request Current REST request.
	 * @return array<string, mixed>|WP_Error Saved state or validation error.
	 */
	public function save_state( WP_REST_Request $request ) {
		$submitted = $request->get_json_params();
		if ( ! is_array( $submitted ) ) {
			return new WP_Error(
				'otp_setup_invalid_state',
				__( 'Submit a valid setup state.', 'melipayamak-otp' ),
				array( 'status' => 400 )
			);
		}

		$allowed_keys = array( 'status', 'current_step', 'completed_steps' );
		if ( array_diff( array_keys( $submitted ), $allowed_keys ) ) {
			return new WP_Error(
				'otp_setup_unknown_field',
				__( 'The setup progress contains an unsupported field.', 'melipayamak-otp' ),
				array( 'status' => 400 )
			);
		}

		$status       = isset( $submitted['status'] ) && is_string( $submitted['status'] ) ? sanitize_key( $submitted['status'] ) : '';
		$current_step = isset( $submitted['current_step'] ) && is_string( $submitted['current_step'] ) ? sanitize_key( $submitted['current_step'] ) : '';
		$completed    = isset( $submitted['completed_steps'] ) && is_array( $submitted['completed_steps'] ) ? $submitted['completed_steps'] : null;

		if (
			! in_array( $status, array( 'in_progress', 'skipped', 'completed' ), true ) ||
			! in_array( $current_step, self::STEPS, true ) ||
			null === $completed ||
			count( $completed ) > count( self::STEPS )
		) {
			return new WP_Error(
				'otp_setup_invalid_state',
				__( 'The setup progress contains an unsupported value.', 'melipayamak-otp' ),
				array( 'status' => 400 )
			);
		}

		foreach ( $completed as $step ) {
			if ( ! is_string( $step ) || ! in_array( $step, self::STEPS, true ) ) {
				return new WP_Error(
					'otp_setup_invalid_step',
					__( 'The setup progress contains an unsupported step.', 'melipayamak-otp' ),
					array( 'status' => 400 )
				);
			}
		}

		$completed_steps = array_values(
			array_filter(
				self::STEPS,
				static function ( string $step ) use ( $completed ): bool {
					return in_array( $step, $completed, true );
				}
			)
		);
		if ( 'completed' === $status && ( 'review' !== $current_step || count( $completed_steps ) !== count( self::STEPS ) ) ) {
			return new WP_Error(
				'otp_setup_incomplete_completion',
				__( 'Complete every setup step before finishing the wizard.', 'melipayamak-otp' ),
				array( 'status' => 400 )
			);
		}

		$state = array(
			'status'          => $status,
			'current_step'    => $current_step,
			'completed_steps' => $completed_steps,
			'updated_at'      => time(),
		);

		update_option( self::OPTION_NAME, $state, false );
		if ( self::get_state() !== $state ) {
			return new WP_Error(
				'otp_setup_save_failed',
				__( 'Setup progress could not be saved. Please try again.', 'melipayamak-otp' ),
				array( 'status' => 500 )
			);
		}

		return $state;
	}
}
