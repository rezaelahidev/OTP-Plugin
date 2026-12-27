<?php
/**
 * Exposes public authentication actions through the WordPress REST API.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Authentication;

use WP_REST_Request;

/**
 * REST boundary for template-independent authentication actions.
 */
final class AuthenticationController {

	private const REST_NAMESPACE = 'melipayamak-otp/v1';

	/**
	 * Shared application service for authentication actions.
	 *
	 * @var AuthenticationService
	 */
	private $authentication;

	/**
	 * Creates the controller.
	 *
	 * @param AuthenticationService $authentication Shared authentication service.
	 */
	public function __construct( AuthenticationService $authentication ) {
		$this->authentication = $authentication;
	}

	/**
	 * Registers the public authentication routes.
	 */
	public function register(): void {
		add_action( 'rest_api_init', array( $this, 'register_routes' ) );
	}

	/**
	 * Registers public POST endpoints. Abuse protection is enforced in the service.
	 */
	public function register_routes(): void {
		$public_route = array(
			'permission_callback' => '__return_true',
		);

		register_rest_route(
			self::REST_NAMESPACE,
			'/auth/otp/request',
			array_merge(
				$public_route,
				array(
					'methods'  => 'POST',
					'callback' => array( $this, 'request_otp' ),
				)
			)
		);

		register_rest_route(
			self::REST_NAMESPACE,
			'/auth/otp/verify',
			array_merge(
				$public_route,
				array(
					'methods'  => 'POST',
					'callback' => array( $this, 'verify_otp' ),
				)
			)
		);

		register_rest_route(
			self::REST_NAMESPACE,
			'/auth/password/login',
			array_merge(
				$public_route,
				array(
					'methods'  => 'POST',
					'callback' => array( $this, 'password_login' ),
				)
			)
		);

		register_rest_route(
			self::REST_NAMESPACE,
			'/auth/password/reset',
			array_merge(
				$public_route,
				array(
					'methods'  => 'POST',
					'callback' => array( $this, 'reset_password' ),
				)
			)
		);
	}

	/**
	 * Starts a login or registration challenge.
	 *
	 * @param WP_REST_Request $request Current request.
	 * @return array|\WP_Error
	 */
	public function request_otp( WP_REST_Request $request ) {
		$params  = $request->get_json_params();
		$params  = is_array( $params ) ? $params : array();
		$purpose = isset( $params['purpose'] ) && is_string( $params['purpose'] ) ? $params['purpose'] : 'login';

		return $this->authentication->request_otp(
			isset( $params['phone'] ) ? $params['phone'] : '',
			$this->remote_address(),
			$purpose,
			array_key_exists( 'channel', $params ) ? $params['channel'] : null,
			isset( $params['resend_challenge_id'] ) ? $params['resend_challenge_id'] : null
		);
	}

	/**
	 * Verifies an OTP and establishes a WordPress session.
	 *
	 * @param WP_REST_Request $request Current request.
	 * @return array|\WP_Error
	 */
	public function verify_otp( WP_REST_Request $request ) {
		$params = $request->get_json_params();
		$params = is_array( $params ) ? $params : array();

		return $this->authentication->verify_otp(
			isset( $params['phone'] ) ? $params['phone'] : '',
			isset( $params['challenge_id'] ) ? $params['challenge_id'] : '',
			isset( $params['code'] ) ? $params['code'] : '',
			$this->remote_address(),
			isset( $params['password'] ) && is_string( $params['password'] ) ? $params['password'] : '',
			isset( $params['custom_fields'] ) ? $params['custom_fields'] : array()
		);
	}

	/**
	 * Authenticates with a phone identity and WordPress password.
	 *
	 * @param WP_REST_Request $request Current request.
	 * @return array|\WP_Error
	 */
	public function password_login( WP_REST_Request $request ) {
		$params = $request->get_json_params();
		$params = is_array( $params ) ? $params : array();

		return $this->authentication->password_login(
			isset( $params['phone'] ) ? $params['phone'] : '',
			isset( $params['password'] ) ? $params['password'] : '',
			$this->remote_address()
		);
	}

	/**
	 * Resets a password after a password-recovery OTP challenge.
	 *
	 * @param WP_REST_Request $request Current request.
	 * @return array|\WP_Error
	 */
	public function reset_password( WP_REST_Request $request ) {
		$params = $request->get_json_params();
		$params = is_array( $params ) ? $params : array();

		$password     = isset( $params['password'] ) && is_string( $params['password'] ) ? $params['password'] : null;
		$confirmation = isset( $params['password_confirmation'] ) && is_string( $params['password_confirmation'] ) ? $params['password_confirmation'] : null;

		if (
			null === $password ||
			null === $confirmation ||
			! hash_equals( $password, $confirmation )
		) {
			return new \WP_Error(
				'authentication_failed',
				__( 'The phone number or verification details are invalid. Please try again.', 'melipayamak-otp' ),
				array( 'status' => 400 )
			);
		}

		return $this->authentication->reset_password(
			isset( $params['phone'] ) ? $params['phone'] : '',
			isset( $params['challenge_id'] ) ? $params['challenge_id'] : '',
			isset( $params['code'] ) ? $params['code'] : '',
			$password
		);
	}

	/**
	 * Reads only the server-provided remote address; proxy headers are not trusted.
	 *
	 * @return string
	 */
	private function remote_address(): string {
		return isset( $_SERVER['REMOTE_ADDR'] ) && is_string( $_SERVER['REMOTE_ADDR'] )
			? sanitize_text_field( wp_unslash( $_SERVER['REMOTE_ADDR'] ) )
			: '';
	}
}
