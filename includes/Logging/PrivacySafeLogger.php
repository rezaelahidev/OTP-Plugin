<?php
/**
 * Emits opt-in operational events without authentication secrets or phone PII.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Logging;

use Melipayamak\Otp\Admin\Settings;

/**
 * Central allowlist for privacy-conscious operational logging.
 */
final class PrivacySafeLogger {

	private const EVENTS = array(
		'authentication.request_blocked',
		'authentication.delivery_failed',
		'authentication.verification_failed',
		'authentication.succeeded',
		'authentication.registration_succeeded',
		'phone_identity.conflict',
		'phone_migration.conflict',
		'phone_migration.batch_completed',
	);

	private const CONTEXT_KEYS = array(
		'component',
		'reason',
		'status',
		'count',
		'batch',
	);

	/**
	 * Emits one event when privacy-conscious error reporting is enabled.
	 *
	 * Only allowlisted event names and low-risk operational fields are emitted.
	 * Phone numbers, user IDs, challenge IDs, OTPs, passwords, credentials,
	 * tokens, URLs, exception messages, and arbitrary payloads are discarded.
	 *
	 * @param string $event Event identifier.
	 * @param array  $context Optional operational context.
	 */
	public function log( string $event, array $context = array() ): void {
		if ( ! in_array( $event, self::EVENTS, true ) ) {
			return;
		}

		$settings = Settings::get_settings();

		if ( empty( $settings['logs']['error_reports_enabled'] ) ) {
			return;
		}

		$safe_context = array();

		foreach ( self::CONTEXT_KEYS as $key ) {
			if ( ! array_key_exists( $key, $context ) ) {
				continue;
			}

			$value = $context[ $key ];

			if ( 'status' === $key && is_int( $value ) && 100 <= $value && 599 >= $value ) {
				$safe_context[ $key ] = $value;
				continue;
			}

			if ( in_array( $key, array( 'count', 'batch' ), true ) ) {
				if ( is_int( $value ) && 0 <= $value && 1000000000 >= $value ) {
					$safe_context[ $key ] = $value;
				}
				continue;
			}

			if (
				is_string( $value ) &&
				1 <= strlen( $value ) &&
				64 >= strlen( $value ) &&
				preg_match( '/^[a-zA-Z0-9._-]+$/', $value )
			) {
				$safe_context[ $key ] = $value;
			}
		}

		$payload = array(
			'event'   => $event,
			'context' => $safe_context,
		);

		do_action( 'melipayamak_otp_log_event', $event, $safe_context );

		$encoded = wp_json_encode( $payload );

		if ( is_string( $encoded ) ) {
			error_log( '[MeliPayamak OTP] ' . $encoded ); // phpcs:ignore WordPress.PHP.DevelopmentFunctions.error_log_error_log -- Local opt-in diagnostics contain allowlisted non-sensitive fields only.
		}
	}
}
