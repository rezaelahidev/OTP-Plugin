<?php
/**
 * Coordinates OTP and password authentication using WordPress identities.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Authentication;

use Melipayamak\Otp\Admin\Settings;
use Melipayamak\Otp\Phone\PhoneIdentityService;
use Melipayamak\Otp\Logging\PrivacySafeLogger;
use WP_Error;

/**
 * Authentication application service, independent of form templates and delivery transport.
 */
final class AuthenticationService {

	private const MAX_PASSWORD_LENGTH = 4096;

	/**
	 * Canonical phone identity service.
	 *
	 * @var PhoneIdentityService
	 */
	private $identities;

	/**
	 * Persistent OTP challenge repository.
	 *
	 * @var OtpChallengeRepository
	 */
	private $challenges;

	/**
	 * Configured OTP delivery adapter.
	 *
	 * @var OtpDeliveryGateway
	 */
	private $delivery;

	/**
	 * Privacy-conscious operational logger.
	 *
	 * @var PrivacySafeLogger
	 */
	private $logger;

	/**
	 * Creates the authentication service.
	 *
	 * @param PhoneIdentityService   $identities Canonical identity service.
	 * @param OtpChallengeRepository $challenges Challenge persistence.
	 * @param OtpDeliveryGateway     $delivery Delivery adapter.
	 * @param PrivacySafeLogger|null $logger Optional privacy-safe logger.
	 */
	public function __construct( PhoneIdentityService $identities, OtpChallengeRepository $challenges, OtpDeliveryGateway $delivery, ?PrivacySafeLogger $logger = null ) {
		$this->identities = $identities;
		$this->challenges = $challenges;
		$this->delivery   = $delivery;
		$this->logger     = $logger instanceof PrivacySafeLogger ? $logger : new PrivacySafeLogger();
	}

	/**
	 * Requests a code for login or registration without exposing account existence.
	 *
	 * Registration ownership checks may use OTP even when password is the selected
	 * login method. OTP-based login itself is still controlled by verification_mode.
	 *
	 * @param mixed       $phone User-supplied phone number.
	 * @param string      $ip_address Remote address used only for a keyed rate-limit hash.
	 * @param string      $purpose login, registration, or password_reset.
	 * @param string|null $channel Requested delivery channel.
	 * @param string|null $resend_challenge_id Existing challenge identifier for a resend.
	 * @return array|WP_Error
	 */
	public function request_otp( $phone, string $ip_address, string $purpose = 'login', $channel = null, $resend_challenge_id = null ) {
		$phone_e164 = $this->identities->normalize( $phone );

		if ( is_wp_error( $phone_e164 ) || ! in_array( $purpose, array( 'login', 'registration', 'password_reset' ), true ) ) {
			$this->logger->log(
				'authentication.request_blocked',
				array(
					'component' => 'otp',
					'reason'    => 'invalid_request',
					'status'    => 400,
				)
			);
			return $this->generic_failure();
		}

		if ( 'password_reset' === $purpose && null !== $channel ) {
			return $this->generic_failure();
		}

		$settings = $this->authentication_settings();
		$mode     = $settings['login_register']['verification_mode'];
		$enabled  = $settings['login_register']['registration_enabled'];

		if ( ( 'login' === $purpose && ! in_array( $mode, array( 'otp', 'both' ), true ) ) || ( 'registration' === $purpose && ! $enabled ) ) {
			$this->logger->log(
				'authentication.request_blocked',
				array(
					'component' => 'otp',
					'reason'    => 'mode_disabled',
					'status'    => 400,
				)
			);
			return $this->generic_failure();
		}

		$phone_hash         = $this->keyed_hash( $phone_e164 );
		$ip_hash            = $this->keyed_hash( $ip_address );
		$cooldown           = (int) $settings['otp']['resend_delay_seconds'];
		$previous_challenge = null;

		if ( null !== $resend_challenge_id ) {
			if ( ! is_string( $resend_challenge_id ) || ! preg_match( '/^[a-f0-9]{64}$/', $resend_challenge_id ) ) {
				return $this->generic_failure();
			}
			$previous_challenge = $this->challenges->find_active( $resend_challenge_id, $phone_hash );
			if (
				null === $previous_challenge ||
				$purpose !== $previous_challenge->purpose ||
				! in_array( $previous_challenge->delivery_channel ?? null, array( 'sms', 'voice' ), true ) ||
				( null !== $channel && ( ! is_string( $channel ) || $channel !== $previous_challenge->delivery_channel ) )
			) {
				return $this->generic_failure();
			}
			$delivery_channel = $previous_challenge->delivery_channel;
			$resend_after     = strtotime( (string) $previous_challenge->resend_after . ' UTC' );
			if ( false === $resend_after || time() < $resend_after ) {
				return new WP_Error( 'otp_rate_limited', __( 'Please wait before requesting another code.', 'melipayamak-otp' ), array( 'status' => 429 ) );
			}
		} else {
			$delivery_settings = isset( $settings['delivery'] ) && is_array( $settings['delivery'] ) ? $settings['delivery'] : array();
			$delivery_channel  = null === $channel
				? ( isset( $delivery_settings['default_channel'] ) ? $delivery_settings['default_channel'] : null )
				: $channel;
			if ( ! is_string( $delivery_channel ) || ! in_array( $delivery_channel, array( 'sms', 'voice' ), true ) ) {
				return $this->delivery_unavailable();
			}
		}

		$delivery_settings = isset( $settings['delivery'] ) && is_array( $settings['delivery'] ) ? $settings['delivery'] : array();
		if (
			empty( $delivery_settings['channels'][ $delivery_channel ]['enabled'] ) ||
			! $this->delivery->is_available( $delivery_channel )
		) {
			return $this->delivery_unavailable();
		}

		$identity = $this->identities->find_verified_identity( $phone_e164 );

		if ( ! $this->challenges->may_request( $phone_hash, $ip_hash, $cooldown ) ) {
			$this->logger->log(
				'authentication.request_blocked',
				array(
					'component' => 'otp',
					'reason'    => 'rate_limited',
					'status'    => 429,
				)
			);
			return new WP_Error( 'otp_rate_limited', __( 'Please wait before requesting another code.', 'melipayamak-otp' ), array( 'status' => 429 ) );
		}

		if (
			( 'registration' === $purpose && ! is_wp_error( $identity ) && null !== $identity )
			|| ( 'login' === $purpose && ( ! $enabled || ! empty( $settings['advanced']['custom_fields'] ) ) && ( is_wp_error( $identity ) || null === $identity ) )
			|| ( 'password_reset' === $purpose && ( is_wp_error( $identity ) || null === $identity ) )
		) {
			$silent = $this->create_silent_challenge( $phone_hash, $ip_hash, $purpose, (int) $settings['otp']['expiry_seconds'], $cooldown, $delivery_channel );
			if ( is_array( $silent ) && null !== $previous_challenge && ! $this->challenges->consume( $resend_challenge_id ) ) {
				$this->challenges->delete( $silent['challenge_id'] );
				return $this->generic_failure();
			}
			return $silent;
		}

		$length  = (int) $settings['otp']['length'];
		$code    = (string) random_int( 10 ** ( $length - 1 ), ( 10 ** $length ) - 1 );
		$id      = bin2hex( random_bytes( 32 ) );
		$now     = time();
		$expires = (int) $settings['otp']['expiry_seconds'];

		$created = $this->challenges->create(
			array(
				'id'                  => $id,
				'phone_hash'          => $phone_hash,
				'code_hash'           => $this->code_hash( $id, $code ),
				'purpose'             => $purpose,
				'ip_hash'             => $ip_hash,
				'attempts'            => 0,
				'expires_at'          => gmdate( 'Y-m-d H:i:s', $now + $expires ),
				'resend_after'        => gmdate( 'Y-m-d H:i:s', $now + $cooldown ),
				'consumed_at'         => null,
				'created_at'          => gmdate( 'Y-m-d H:i:s', $now ),
				'provider_receipt_id' => null,
				'delivery_channel'    => $delivery_channel,
			)
		);

		if ( ! $created ) {
			$this->logger->log(
				'authentication.request_blocked',
				array(
					'component' => 'otp',
					'reason'    => 'challenge_unavailable',
					'status'    => 503,
				)
			);
			return new WP_Error( 'otp_challenge_unavailable', __( 'A verification challenge could not be created.', 'melipayamak-otp' ), array( 'status' => 503 ) );
		}

		try {
			$delivery_user_id = ! is_wp_error( $identity ) && is_object( $identity ) && isset( $identity->user_id ) ? (int) $identity->user_id : null;
			$sent             = $this->delivery->deliver( $phone_e164, $code, false, $delivery_user_id, $delivery_channel );
		} catch ( Throwable $exception ) {
			$sent = OtpDeliveryResult::indeterminate( 'transport_exception' );
		}
		if ( is_wp_error( $sent ) ) {
			$sent = OtpDeliveryResult::rejected( $sent->get_error_code() );
		}

		if ( ! $sent instanceof OtpDeliveryResult || ! $sent->is_accepted() ) {
			$indeterminate = $sent instanceof OtpDeliveryResult && $sent->is_indeterminate();
			$reason        = $indeterminate ? 'delivery_indeterminate' : 'delivery_rejected';
			$this->logger->log(
				'authentication.delivery_failed',
				array(
					'component' => 'otp',
					'reason'    => $reason,
					'status'    => 503,
				)
			);

			if ( 'password_reset' === $purpose ) {
				if ( $indeterminate ) {
					// The provider may already have delivered this code. Keep its
					// challenge active and return the same response shape as a silent
					// challenge so the result cannot reveal account existence.
					if ( null !== $previous_challenge ) {
						$this->challenges->consume( $resend_challenge_id );
					}
					return array(
						'accepted'     => true,
						'challenge_id' => $id,
						'expires_in'   => $expires,
						'resend_after' => $cooldown,
						'channel'      => $delivery_channel,
					);
				}

				// A definitive rejection means no code was delivered. Replace the
				// challenge with a silent one, matching unknown/unverified phones.
				$this->challenges->delete( $id );
				$silent = $this->create_silent_challenge(
					$phone_hash,
					$ip_hash,
					$purpose,
					$expires,
					$cooldown,
					$delivery_channel
				);
				if ( is_array( $silent ) && null !== $previous_challenge && ! $this->challenges->consume( $resend_challenge_id ) ) {
					$this->challenges->delete( $silent['challenge_id'] );
					return $this->generic_failure();
				}
				return $silent;
			}

			$this->challenges->delete( $id );
			return new WP_Error( 'otp_delivery_unavailable', __( 'Verification delivery is temporarily unavailable.', 'melipayamak-otp' ), array( 'status' => 503 ) );
		}

		if ( null !== $previous_challenge && ! $this->challenges->consume( $resend_challenge_id ) ) {
			$this->challenges->delete( $id );
			return $this->generic_failure();
		}

		$receipt_id = $sent->receipt_id();
		if ( null !== $receipt_id && ! $this->challenges->set_provider_receipt_id( $id, $receipt_id ) ) {
			$this->logger->log(
				'authentication.delivery_metadata_failed',
				array(
					'component' => 'otp',
					'reason'    => 'receipt_persistence_failed',
				)
			);
		}

		return array(
			'accepted'     => true,
			'challenge_id' => $id,
			'expires_in'   => $expires,
			'resend_after' => $cooldown,
			'channel'      => $delivery_channel,
		);
	}

	/**
	 * Verifies a one-time code and either authenticates or creates an account.
	 *
	 * @param mixed  $phone User-supplied phone.
	 * @param mixed  $challenge_id Challenge identifier.
	 * @param mixed  $code User-supplied OTP.
	 * @param string $ip_address Remote address.
	 * @param string $password Optional registration password.
	 * @param mixed  $custom_fields Submitted registration fields.
	 * @return array|WP_Error
	 */
	public function verify_otp( $phone, $challenge_id, $code, string $ip_address, string $password = '', $custom_fields = array() ) {
		$phone_e164 = $this->identities->normalize( $phone );
		$code       = $this->normalize_code( $code );
		if ( is_wp_error( $phone_e164 ) || ! is_string( $challenge_id ) || ! preg_match( '/^[a-f0-9]{64}$/', $challenge_id ) || ! is_string( $code ) || strlen( $code ) > 8 ) {
			$this->logger->log(
				'authentication.verification_failed',
				array(
					'component' => 'otp',
					'reason'    => 'invalid_request',
					'status'    => 400,
				)
			);
			return $this->generic_failure();
		}

		$settings  = $this->authentication_settings();
		$challenge = $this->challenges->find_active( $challenge_id, $this->keyed_hash( $phone_e164 ) );
		if ( null === $challenge || ! in_array( $challenge->purpose, array( 'login', 'registration' ), true ) || (int) $challenge->attempts >= (int) $settings['login_register']['max_failed_attempts'] ) {
			$this->logger->log(
				'authentication.verification_failed',
				array(
					'component' => 'otp',
					'reason'    => 'challenge_unavailable',
					'status'    => 400,
				)
			);
			return $this->generic_failure();
		}

		if ( 'login' === $challenge->purpose && ! in_array( $settings['login_register']['verification_mode'], array( 'otp', 'both' ), true ) ) {
			return $this->generic_failure();
		}

		if ( 'registration' === $challenge->purpose && 'password' === $settings['login_register']['verification_mode'] && '' === $password ) {
			return new WP_Error( 'registration_password_required', __( 'Choose a password to complete registration.', 'melipayamak-otp' ), array( 'status' => 400 ) );
		}

		if ( '' !== $password && ( strlen( $password ) < 12 || strlen( $password ) > self::MAX_PASSWORD_LENGTH ) ) {
			return new WP_Error( 'registration_password_invalid', __( 'Use a password containing at least 12 characters.', 'melipayamak-otp' ), array( 'status' => 400 ) );
		}

		if ( ! hash_equals( (string) $challenge->code_hash, $this->code_hash( $challenge_id, $code ) ) ) {
			$this->logger->log(
				'authentication.verification_failed',
				array(
					'component' => 'otp',
					'reason'    => 'invalid_code',
					'status'    => 400,
				)
			);
			$this->challenges->record_failed_attempt( $challenge_id, (int) $settings['login_register']['max_failed_attempts'] );
			return $this->generic_failure();
		}

		if ( 'registration' === $challenge->purpose ) {
			$custom_fields = $this->validate_registration_fields( $custom_fields );
			if ( is_wp_error( $custom_fields ) ) {
				return $custom_fields;
			}
		} elseif ( ! empty( $custom_fields ) ) {
			return $this->generic_failure();
		}

		if ( ! $this->challenges->consume( $challenge_id ) ) {
			return $this->generic_failure();
		}

		$identity = $this->identities->find_verified_identity( $phone_e164 );

		if ( 'registration' === $challenge->purpose ) {
			if ( empty( $settings['login_register']['registration_enabled'] ) || ( ! is_wp_error( $identity ) && null !== $identity ) ) {
				return $this->generic_failure();
			}
			return $this->register_verified_phone( $phone_e164, $password, $custom_fields );
		}

		if ( ! is_wp_error( $identity ) && null !== $identity ) {
			return $this->authenticate_user( (int) $identity->user_id );
		}

		if ( empty( $settings['login_register']['registration_enabled'] ) || ! empty( $settings['advanced']['custom_fields'] ) ) {
			return $this->generic_failure();
		}

		return $this->register_verified_phone( $phone_e164, $password );
	}

	/**
	 * Resets a verified phone identity's password using a password-reset challenge.
	 *
	 * Recovery is independent of the configured login verification mode and never
	 * establishes an authenticated WordPress session.
	 *
	 * @param mixed $phone User-supplied phone.
	 * @param mixed $challenge_id Recovery challenge identifier.
	 * @param mixed $code Submitted one-time code.
	 * @param mixed $password New password.
	 * @return array|WP_Error
	 */
	public function reset_password( $phone, $challenge_id, $code, $password ) {
		$phone_e164 = $this->identities->normalize( $phone );
		$code       = $this->normalize_code( $code );

		if (
			is_wp_error( $phone_e164 ) ||
			! is_string( $challenge_id ) ||
			! preg_match( '/^[a-f0-9]{64}$/', $challenge_id ) ||
			! is_string( $code ) ||
			strlen( $code ) > 8 ||
			! is_string( $password ) ||
			strlen( $password ) < 12 ||
			strlen( $password ) > self::MAX_PASSWORD_LENGTH
		) {
			return $this->generic_failure();
		}

		$settings   = $this->authentication_settings();
		$phone_hash = $this->keyed_hash( $phone_e164 );
		$challenge  = $this->challenges->find_active( $challenge_id, $phone_hash );

		if (
			null === $challenge ||
			'password_reset' !== $challenge->purpose ||
			(int) $challenge->attempts >= (int) $settings['login_register']['max_failed_attempts']
		) {
			return $this->generic_failure();
		}

		if ( ! hash_equals( (string) $challenge->code_hash, $this->code_hash( $challenge_id, $code ) ) ) {
			$this->logger->log(
				'authentication.password_reset_failed',
				array(
					'component' => 'password_reset',
					'reason'    => 'invalid_code',
					'status'    => 400,
				)
			);
			$this->challenges->record_failed_attempt( $challenge_id, (int) $settings['login_register']['max_failed_attempts'] );
			return $this->generic_failure();
		}

		$identity = $this->identities->find_verified_identity( $phone_e164 );
		if ( is_wp_error( $identity ) || null === $identity ) {
			return $this->generic_failure();
		}

		$user_id = (int) $identity->user_id;
		$user    = get_user_by( 'id', $user_id );
		if ( ! $user || ! $this->challenges->consume( $challenge_id ) ) {
			return $this->generic_failure();
		}

		wp_set_password( $password, $user_id );
		\WP_Session_Tokens::get_instance( $user_id )->destroy_all();
		delete_transient( 'mpotp_' . substr( $phone_hash, 0, 40 ) );
		do_action( 'password_reset', $user, $password );

		$this->logger->log(
			'authentication.password_reset_succeeded',
			array(
				'component' => 'password_reset',
				'reason'    => 'verified_phone',
			)
		);

		return array( 'reset' => true );
	}

	/**
	 * Authenticates with a password only when the phone identity is verified.
	 *
	 * @param mixed  $phone User-supplied phone.
	 * @param mixed  $password User-supplied password.
	 * @param string $ip_address Remote address.
	 * @return array|WP_Error
	 */
	public function password_login( $phone, $password, string $ip_address ) {
		$settings = $this->authentication_settings();
		if ( ! in_array( $settings['login_register']['verification_mode'], array( 'password', 'both' ), true ) || ! is_string( $password ) || '' === $password || strlen( $password ) > self::MAX_PASSWORD_LENGTH ) {
			$this->logger->log(
				'authentication.verification_failed',
				array(
					'component' => 'password',
					'reason'    => 'mode_or_input_invalid',
					'status'    => 400,
				)
			);
			return $this->generic_failure();
		}

		$phone_e164 = $this->identities->normalize( $phone );
		if ( is_wp_error( $phone_e164 ) ) {
			$this->logger->log(
				'authentication.verification_failed',
				array(
					'component' => 'password',
					'reason'    => 'invalid_request',
					'status'    => 400,
				)
			);
			return $this->generic_failure();
		}

		$lockout_key    = 'mpotp_' . substr( $this->keyed_hash( $phone_e164 ), 0, 40 );
		$attempts       = (int) get_transient( $lockout_key );
		$ip_lockout_key = 'mpotp_ip_' . substr( $this->keyed_hash( $ip_address ), 0, 40 );
		$ip_attempts    = (int) get_transient( $ip_lockout_key );
		$maximum        = (int) $settings['login_register']['max_failed_attempts'];

		if ( $attempts >= $maximum || $ip_attempts >= 20 ) {
			$this->logger->log(
				'authentication.verification_failed',
				array(
					'component' => 'password',
					'reason'    => 'rate_limited',
					'status'    => 400,
				)
			);
			return $this->generic_failure();
		}

		$identity = $this->identities->find_verified_identity( $phone_e164 );
		$user     = ( ! is_wp_error( $identity ) && null !== $identity ) ? get_user_by( 'id', (int) $identity->user_id ) : false;

		if ( ! $user || ! wp_check_password( $password, $user->user_pass, $user->ID ) ) {
			$this->logger->log(
				'authentication.verification_failed',
				array(
					'component' => 'password',
					'reason'    => 'invalid_credentials',
					'status'    => 400,
				)
			);
			$lockout_seconds = (int) $settings['login_register']['lockout_minutes'] * 60;
			set_transient( $lockout_key, $attempts + 1, $lockout_seconds );
			set_transient( $ip_lockout_key, $ip_attempts + 1, $lockout_seconds );
			return $this->generic_failure();
		}

		delete_transient( $lockout_key );

		return $this->authenticate_user( (int) $user->ID );
	}

	/**
	 * Creates an account only after the supplied phone has been OTP-verified.
	 *
	 * @param string $phone_e164 Verified canonical phone.
	 * @param string $password Optional password selected during registration.
	 * @param array  $custom_fields Validated registration field values.
	 * @return array|WP_Error
	 */
	private function register_verified_phone( string $phone_e164, string $password, array $custom_fields = array() ) {
		if ( strlen( $password ) > self::MAX_PASSWORD_LENGTH || ( '' !== $password && strlen( $password ) < 12 ) ) {
			return new WP_Error( 'registration_password_invalid', __( 'Use a password containing at least 12 characters.', 'melipayamak-otp' ), array( 'status' => 400 ) );
		}

		$existing = $this->identities->find_verified_identity( $phone_e164 );
		if ( ! is_wp_error( $existing ) && null !== $existing ) {
			return $this->generic_failure();
		}

		$login = 'mpotp_' . substr( hash( 'sha256', $phone_e164 ), 0, 24 );
		if ( get_user_by( 'login', $login ) ) {
			return $this->generic_failure();
		}

		$role = $this->safe_registration_role();
		if ( '' === $role ) {
			return new WP_Error( 'registration_role_unavailable', __( 'A safe registration role is not available.', 'melipayamak-otp' ), array( 'status' => 503 ) );
		}

		$user_id = wp_insert_user(
			array(
				'user_login' => $login,
				'user_pass'  => '' === $password ? wp_generate_password( 48, true, true ) : $password,
				'role'       => $role,
			)
		);

		if ( is_wp_error( $user_id ) || ! is_numeric( $user_id ) || (int) $user_id < 1 ) {
			return $this->generic_failure();
		}

		$claimed = $this->identities->claim_unverified( (int) $user_id, $phone_e164 );
		if ( is_wp_error( $claimed ) ) {
			$this->logger->log(
				'phone_identity.conflict',
				array(
					'component' => 'registration',
					'reason'    => 'identity_claim_conflict',
				)
			);
			$this->delete_new_user( (int) $user_id );
			return $this->generic_failure();
		}

		$verified = $this->identities->mark_verified( (int) $user_id, $phone_e164 );
		if ( is_wp_error( $verified ) ) {
			$this->delete_new_user( (int) $user_id );
			return $this->generic_failure();
		}

		foreach ( $custom_fields as $key => $value ) {
			$meta_key = 'melipayamak_otp_field_' . $key;
			$updated  = update_user_meta( (int) $user_id, $meta_key, $value );

			if ( false === $updated && get_user_meta( (int) $user_id, $meta_key, true ) !== $value ) {
				$this->identities->release( (int) $user_id );
				$this->delete_new_user( (int) $user_id );
				return $this->generic_failure();
			}
		}

		$result = $this->authenticate_user( (int) $user_id );
		if ( is_array( $result ) && ! empty( $result['authenticated'] ) ) {
			$this->logger->log(
				'authentication.registration_succeeded',
				array(
					'component' => 'registration',
					'reason'    => 'verified_phone',
				)
			);
		}

		return $result;
	}

	/**
	 * Validates registration values against the currently saved custom-field schema.
	 *
	 * @param mixed $submitted Submitted registration values.
	 * @return array|WP_Error Sanitized values or a field-specific error.
	 */
	private function validate_registration_fields( $submitted ) {
		if ( ! is_array( $submitted ) ) {
			return new WP_Error(
				'registration_fields_invalid',
				__( 'Registration details are invalid.', 'melipayamak-otp' ),
				array(
					'status' => 400,
					'field'  => 'custom_fields',
				)
			);
		}

		$settings = Settings::get_settings();
		$fields   = $settings['advanced']['custom_fields'];
		$allowed  = array_column( $fields, 'key' );

		foreach ( array_keys( $submitted ) as $key ) {
			if ( ! is_string( $key ) || ! in_array( $key, $allowed, true ) ) {
				return new WP_Error(
					'registration_field_unknown',
					__( 'A registration field is not recognized.', 'melipayamak-otp' ),
					array(
						'status' => 400,
						'field'  => 'custom_fields',
					)
				);
			}
		}

		$values = array();
		foreach ( $fields as $field ) {
			$key      = $field['key'];
			$type     = $field['type'];
			$required = ! empty( $field['required'] );
			$value    = array_key_exists( $key, $submitted ) ? $submitted[ $key ] : ( 'checkbox' === $type ? false : '' );

			if ( 'checkbox' === $type ) {
				if ( ! in_array( $value, array( true, false, '1', '0', 1, 0 ), true ) ) {
					return $this->registration_field_error( $key );
				}
				$value = in_array( $value, array( true, '1', 1 ), true );
				if ( $required && ! $value ) {
					return $this->registration_field_error( $key );
				}
				$values[ $key ] = $value;
				continue;
			}

			if ( ! is_string( $value ) ) {
				return $this->registration_field_error( $key );
			}
			$value = trim( $value );
			if ( '' === $value ) {
				if ( $required ) {
					return $this->registration_field_error( $key );
				}
				$values[ $key ] = '';
				continue;
			}

			if ( 'email' === $type ) {
				$value = sanitize_email( $value );
				if ( strlen( $value ) > 254 || ! is_email( $value ) ) {
					return $this->registration_field_error( $key );
				}
			} elseif ( 'phone' === $type ) {
				$value = $this->identities->normalize( $value );
				if ( is_wp_error( $value ) ) {
					return $this->registration_field_error( $key );
				}
			} else {
				$value = sanitize_text_field( $value );
				if ( $required && '' === $value ) {
					return $this->registration_field_error( $key );
				}
				if ( strlen( $value ) > 500 ) {
					return $this->registration_field_error( $key );
				}
			}

			if ( 'select' === $type && ! in_array( $value, $field['options'], true ) ) {
				return $this->registration_field_error( $key );
			}
			$values[ $key ] = $value;
		}

		return $values;
	}

	/**
	 * Creates a field-specific but value-safe validation error.
	 *
	 * @param string $key Configured field key.
	 * @return WP_Error
	 */
	private function registration_field_error( string $key ): WP_Error {
		return new WP_Error(
			'registration_field_invalid',
			__( 'Please check this registration field.', 'melipayamak-otp' ),
			array(
				'status' => 400,
				'field'  => 'custom_fields.' . $key,
			)
		);
	}

	/**
	 * Returns a safe, localized error when the requested delivery channel is unavailable.
	 *
	 * @return WP_Error
	 */
	private function delivery_unavailable(): WP_Error {
		return new WP_Error( 'otp_delivery_unavailable', __( 'Verification delivery is temporarily unavailable.', 'melipayamak-otp' ), array( 'status' => 503 ) );
	}

	/**
	 * Stores a non-deliverable challenge to preserve uniform responses and throttling.
	 *
	 * @param string $phone_hash Keyed phone digest.
	 * @param string $ip_hash Keyed remote-address digest.
	 * @param string $purpose Challenge purpose.
	 * @param int    $expires Challenge lifetime.
	 * @param int    $cooldown Resend delay.
	 * @param string $delivery_channel Requested delivery channel.
	 * @return array|WP_Error
	 */
	private function create_silent_challenge( string $phone_hash, string $ip_hash, string $purpose, int $expires, int $cooldown, string $delivery_channel ) {
		$id   = bin2hex( random_bytes( 32 ) );
		$now  = time();
		$code = str_pad( (string) random_int( 0, 999999 ), 6, '0', STR_PAD_LEFT );

		$created = $this->challenges->create(
			array(
				'id'                  => $id,
				'phone_hash'          => $phone_hash,
				'code_hash'           => $this->code_hash( $id, $code ),
				'purpose'             => $purpose,
				'ip_hash'             => $ip_hash,
				'attempts'            => 0,
				'expires_at'          => gmdate( 'Y-m-d H:i:s', $now + $expires ),
				'resend_after'        => gmdate( 'Y-m-d H:i:s', $now + $cooldown ),
				'consumed_at'         => null,
				'created_at'          => gmdate( 'Y-m-d H:i:s', $now ),
				'provider_receipt_id' => null,
				'delivery_channel'    => $delivery_channel,
			)
		);

		if ( ! $created ) {
			return new WP_Error( 'otp_challenge_unavailable', __( 'A verification challenge could not be created.', 'melipayamak-otp' ), array( 'status' => 503 ) );
		}

		return array(
			'accepted'     => true,
			'challenge_id' => $id,
			'expires_in'   => $expires,
			'resend_after' => $cooldown,
			'channel'      => $delivery_channel,
		);
	}

	/**
	 * Loads the WordPress user deletion API when running on the public frontend.
	 *
	 * @param int $user_id Newly created user to roll back.
	 * @return void
	 */
	private function delete_new_user( int $user_id ): void {
		if ( ! function_exists( 'wp_delete_user' ) && defined( 'ABSPATH' ) ) {
			require_once ABSPATH . 'wp-admin/includes/user.php';
		}

		if ( function_exists( 'wp_delete_user' ) ) {
			wp_delete_user( $user_id );
		}
	}

	/**
	 * Applies the configured default role only when it is non-privileged.
	 *
	 * @return string
	 */
	private function safe_registration_role(): string {
		$settings = $this->authentication_settings();
		$role     = (string) $settings['login_register']['default_role'];
		$allowed  = array_column( Settings::get_allowed_role_options(), 'value' );

		if ( in_array( $role, $allowed, true ) ) {
			return $role;
		}

		return in_array( 'subscriber', $allowed, true ) ? 'subscriber' : ( isset( $allowed[0] ) ? $allowed[0] : '' );
	}

	/**
	 * Establishes a standard WordPress authenticated session.
	 *
	 * @param int $user_id Authenticated user ID.
	 * @return array|WP_Error
	 */
	private function authenticate_user( int $user_id ) {
		$user = get_user_by( 'id', $user_id );
		if ( ! $user ) {
			return $this->generic_failure();
		}

		wp_set_current_user( $user_id );
		wp_set_auth_cookie( $user_id, false, is_ssl() );
		do_action( 'wp_login', $user->user_login, $user );
		$this->logger->log(
			'authentication.succeeded',
			array(
				'component' => 'authentication',
				'reason'    => 'verified_identity',
			)
		);

		return array( 'authenticated' => true );
	}

	/**
	 * Returns current authentication settings with fail-safe defaults.
	 *
	 * @return array
	 */
	private function authentication_settings(): array {
		$settings = Settings::get_settings();
		$login    = $settings['login_register'];

		if ( ! in_array( $login['verification_mode'], array( 'otp', 'password', 'both' ), true ) ) {
			$settings['login_register']['verification_mode'] = 'otp';
		}

		if ( ! is_bool( $login['registration_enabled'] ) ) {
			$settings['login_register']['registration_enabled'] = false;
		}

		$settings['otp']['length']                         = max( 4, min( 8, (int) $settings['otp']['length'] ) );
		$settings['otp']['expiry_seconds']                 = max( 30, min( 3600, (int) $settings['otp']['expiry_seconds'] ) );
		$settings['otp']['resend_delay_seconds']           = max( 1, min( 600, (int) $settings['otp']['resend_delay_seconds'] ) );
		$settings['login_register']['max_failed_attempts'] = max( 1, min( 20, (int) $settings['login_register']['max_failed_attempts'] ) );
		$settings['login_register']['lockout_minutes']     = max( 1, min( 1440, (int) $settings['login_register']['lockout_minutes'] ) );

		return $settings;
	}

	/**
	 * Converts Persian and Arabic-Indic numerals before validating a code.
	 *
	 * @param mixed $code Submitted code.
	 * @return mixed
	 */
	private function normalize_code( $code ) {
		if ( ! is_string( $code ) ) {
			return $code;
		}

		return strtr(
			$code,
			array(
				'۰' => '0',
				'۱' => '1',
				'۲' => '2',
				'۳' => '3',
				'۴' => '4',
				'۵' => '5',
				'۶' => '6',
				'۷' => '7',
				'۸' => '8',
				'۹' => '9',
				'٠' => '0',
				'١' => '1',
				'٢' => '2',
				'٣' => '3',
				'٤' => '4',
				'٥' => '5',
				'٦' => '6',
				'٧' => '7',
				'٨' => '8',
				'٩' => '9',
			)
		);
	}

	/**
	 * Produces a keyed digest without retaining phone numbers or plaintext OTPs.
	 *
	 * @param string $value Sensitive value.
	 * @return string
	 */
	private function keyed_hash( string $value ): string {
		return hash_hmac( 'sha256', $value, wp_salt( 'auth' ) );
	}

	/**
	 * Binds a code digest to its unpredictable challenge identifier.
	 *
	 * @param string $id Challenge identifier.
	 * @param string $code OTP.
	 * @return string
	 */
	private function code_hash( string $id, string $code ): string {
		return hash_hmac( 'sha256', $id . ':' . $code, wp_salt( 'secure_auth' ) );
	}

	/**
	 * Returns a uniform authentication failure.
	 *
	 * @return WP_Error
	 */
	private function generic_failure(): WP_Error {
		return new WP_Error( 'authentication_failed', __( 'The phone number or verification details are invalid. Please try again.', 'melipayamak-otp' ), array( 'status' => 400 ) );
	}
}
