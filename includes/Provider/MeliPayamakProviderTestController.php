<?php
/**
 * Capability-protected administrator OTP delivery test action.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Provider;

use Melipayamak\Otp\Authentication\OtpDeliveryGateway;
use Melipayamak\Otp\Authentication\OtpDeliveryResult;
use WP_Error;
use WP_REST_Request;
use Melipayamak\Otp\Phone\PhoneNumberNormalizer;

/**
 * Sends an administrator-requested test code through the configured gateway.
 */
final class MeliPayamakProviderTestController {

	private const REST_NAMESPACE = 'melipayamak-otp/v1';
	private const REST_ROUTE     = '/provider/test';
	private const COOLDOWN       = 60;

	/**
	 * Configured OTP delivery gateway.
	 *
	 * @var OtpDeliveryGateway
	 */
	private $gateway;

	/**
	 * Creates the controller.
	 *
	 * @param OtpDeliveryGateway $gateway Configured delivery gateway.
	 */
	public function __construct( OtpDeliveryGateway $gateway ) {
		$this->gateway = $gateway;
	}

	/**
	 * Registers the protected test route.
	 */
	public function register(): void {
		add_action( 'rest_api_init', array( $this, 'register_route' ) );
	}

	/**
	 * Registers the administrator-only test endpoint.
	 */
	public function register_route(): void {
		register_rest_route(
			self::REST_NAMESPACE,
			self::REST_ROUTE,
			array(
				'methods'             => 'POST',
				'callback'            => array( $this, 'send_test_code' ),
				'permission_callback' => array( $this, 'permissions_check' ),
			)
		);
	}

	/**
	 * Checks capability and WordPress REST nonce.
	 *
	 * @param WP_REST_Request $request Current request.
	 * @return true|WP_Error
	 */
	public function permissions_check( WP_REST_Request $request ) {
		if ( ! current_user_can( 'manage_options' ) ) {
			return new WP_Error( 'rest_forbidden', __( 'You are not allowed to test SMS delivery.', 'melipayamak-otp' ), array( 'status' => 403 ) );
		}

		if ( ! wp_verify_nonce( $request->get_header( 'X-WP-Nonce' ), 'wp_rest' ) ) {
			return new WP_Error( 'rest_cookie_invalid_nonce', __( 'The security token is invalid. Refresh the page and try again.', 'melipayamak-otp' ), array( 'status' => 403 ) );
		}

		return true;
	}

	/**
	 * Sends one generated OTP to the administrator-supplied recipient.
	 *
	 * @param WP_REST_Request $request Current request.
	 * @return array|WP_Error
	 */
	public function send_test_code( WP_REST_Request $request ) {
		$user_id = get_current_user_id();
		$lock    = 'melipayamak_otp_provider_test_' . (int) $user_id;

		if ( get_transient( $lock ) ) {
			return new WP_Error( 'provider_test_rate_limited', __( 'Please wait before sending another test code.', 'melipayamak-otp' ), array( 'status' => 429 ) );
		}

		$params      = $request->get_json_params();
		$destination = is_array( $params ) && isset( $params['phone'] ) && is_string( $params['phone'] )
			? trim( $params['phone'] )
			: '';

		$phone_e164 = ( new PhoneNumberNormalizer() )->normalize( $destination );
		if ( is_wp_error( $phone_e164 ) || strlen( $destination ) > 32 || 1 !== preg_match( '/^\\+989[0-9]{9}$/D', $phone_e164 ) ) {
			return new WP_Error( 'provider_test_invalid_recipient', __( 'Enter a valid Iranian mobile number.', 'melipayamak-otp' ), array( 'status' => 400 ) );
		}

		$settings = get_option( 'melipayamak_otp_settings', array() );
		$settings = is_array( $settings ) ? $settings : array();
		$length   = isset( $settings['otp']['length'] ) && is_int( $settings['otp']['length'] )
			? max( 4, min( 8, $settings['otp']['length'] ) )
			: 6;
		$code     = (string) random_int( 10 ** ( $length - 1 ), ( 10 ** $length ) - 1 );

		set_transient( $lock, 1, self::COOLDOWN );
		$result = $this->gateway->deliver( $phone_e164, $code, true );

		if ( ! $result instanceof OtpDeliveryResult || ! $result->is_accepted() ) {
			return new WP_Error( 'provider_test_delivery_failed', __( 'The test verification message could not be sent. Check the provider settings and try again.', 'melipayamak-otp' ), array( 'status' => 503 ) );
		}

		return array(
			'success' => true,
			'message' => __( 'The test verification code was accepted by the SMS provider.', 'melipayamak-otp' ),
		);
	}
}
