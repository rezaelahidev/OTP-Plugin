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
 * Central event taxonomy, privacy boundary, and structured persistence adapter.
 */
final class PrivacySafeLogger {
	private const EVENTS = array(
		'authentication.request_blocked'          => array(
			'category'   => 'authentication',
			'severity'   => 'warning',
			'components' => array( 'otp' ),
			'reasons'    => array( 'invalid_request', 'mode_disabled', 'rate_limited', 'challenge_unavailable' ),
		),
		'authentication.delivery_failed'          => array(
			'category'   => 'delivery',
			'severity'   => 'error',
			'components' => array( 'otp' ),
			'reasons'    => array( 'delivery_indeterminate', 'delivery_rejected' ),
		),
		'authentication.verification_failed'      => array(
			'category'   => 'authentication',
			'severity'   => 'warning',
			'components' => array( 'otp', 'password' ),
			'reasons'    => array( 'invalid_request', 'challenge_unavailable', 'invalid_code', 'mode_or_input_invalid', 'rate_limited', 'invalid_credentials' ),
		),
		'authentication.succeeded'                => array(
			'category'   => 'authentication',
			'severity'   => 'info',
			'components' => array( 'authentication' ),
			'reasons'    => array( 'verified_identity' ),
		),
		'authentication.registration_succeeded'   => array(
			'category'   => 'authentication',
			'severity'   => 'info',
			'components' => array( 'registration' ),
			'reasons'    => array( 'verified_phone' ),
		),
		'phone_identity.conflict'                 => array(
			'category'   => 'identity',
			'severity'   => 'warning',
			'components' => array( 'registration' ),
			'reasons'    => array( 'identity_claim_conflict' ),
		),
		'phone_migration.conflict'                => array(
			'category'   => 'migration',
			'severity'   => 'warning',
			'components' => array( 'migration' ),
			'reasons'    => array( 'duplicate_phone', 'identity_conflict' ),
			'count'      => true,
			'batch'      => true,
		),
		'phone_migration.batch_completed'         => array(
			'category'      => 'migration',
			'severity'      => 'info',
			'components'    => array( 'migration' ),
			'status_labels' => array( 'finalizing', 'needs_review', 'completed' ),
			'count'         => true,
			'batch'         => true,
		),
		'authentication.delivery_metadata_failed' => array(
			'category'   => 'delivery',
			'severity'   => 'error',
			'components' => array( 'otp' ),
			'reasons'    => array( 'receipt_persistence_failed' ),
		),
	);

	/**
	 * Optional structured log repository.
	 *
	 * @var LoggingRepository|null
	 */
	private $repository;

	/**
	 * Creates the logger.
	 *
	 * @param LoggingRepository|null $repository Optional structured log repository.
	 */
	public function __construct( ?LoggingRepository $repository = null ) {
		$this->repository = $repository;
	}

	/**
	 * Emits one event when privacy-conscious error reporting is enabled.
	 *
	 * @param string $event Event identifier.
	 * @param array  $context Untrusted producer context.
	 */
	public function log( string $event, array $context = array() ): void {
		if ( ! isset( self::EVENTS[ $event ] ) ) {
			return;
		}
		$settings = Settings::get_settings();
		if ( empty( $settings['logs']['error_reports_enabled'] ) ) {
			return;
		}

		$definition   = self::EVENTS[ $event ];
		$safe_context = array();
		if ( isset( $context['component'] ) && is_string( $context['component'] ) && in_array( $context['component'], $definition['components'], true ) ) {
			$safe_context['component'] = $context['component'];
		}
		if ( isset( $definition['reasons'], $context['reason'] ) && is_string( $context['reason'] ) && in_array( $context['reason'], $definition['reasons'], true ) ) {
			$safe_context['reason'] = $context['reason'];
		}
		if ( isset( $definition['status_labels'], $context['status'] ) && is_string( $context['status'] ) && in_array( $context['status'], $definition['status_labels'], true ) ) {
			$safe_context['status'] = $context['status'];
		} elseif ( isset( $context['status'] ) && is_int( $context['status'] ) && 100 <= $context['status'] && 599 >= $context['status'] ) {
			$safe_context['status'] = $context['status'];
		}
		if ( ! empty( $definition['count'] ) && isset( $context['count'] ) && is_int( $context['count'] ) && 0 <= $context['count'] && 1000000000 >= $context['count'] ) {
			$safe_context['count'] = $context['count'];
		}
		if ( ! empty( $definition['batch'] ) && isset( $context['batch'] ) && is_int( $context['batch'] ) && 1 <= $context['batch'] && 1000000000 >= $context['batch'] ) {
			$safe_context['batch'] = $context['batch'];
		}

		// Preserve the established hook contract and the local PHP diagnostic sink.
		do_action( 'melipayamak_otp_log_event', $event, $safe_context );
		$encoded = wp_json_encode(
			array(
				'event'   => $event,
				'context' => $safe_context,
			)
		);
		if ( is_string( $encoded ) ) {
			error_log( '[MeliPayamak OTP] ' . $encoded ); // phpcs:ignore WordPress.PHP.DevelopmentFunctions.error_log_error_log -- Local opt-in diagnostics contain event-specific allowlisted fields only.
		}

		if ( null === $this->repository ) {
			return;
		}
		$record = array(
			'created_at'   => gmdate( 'Y-m-d H:i:s' ),
			'severity'     => $definition['severity'],
			'category'     => $definition['category'],
			'event'        => $event,
			'component'    => isset( $safe_context['component'] ) ? $safe_context['component'] : null,
			'reason'       => isset( $safe_context['reason'] ) ? $safe_context['reason'] : null,
			'status_code'  => isset( $safe_context['status'] ) && is_int( $safe_context['status'] ) ? $safe_context['status'] : null,
			'status_label' => isset( $safe_context['status'] ) && is_string( $safe_context['status'] ) ? $safe_context['status'] : null,
			'count'        => isset( $safe_context['count'] ) ? $safe_context['count'] : null,
			'batch'        => isset( $safe_context['batch'] ) ? $safe_context['batch'] : null,
		);
		try {
			if ( $this->repository->insert( $record ) ) {
				( new LoggingSchema() )->ensure_cleanup_schedule();
			}
		} catch ( \Throwable $exception ) {
			// A diagnostics failure must never affect authentication or expose DB details.
			unset( $exception );
		}
	}

	/** Returns the immutable event taxonomy for validated administrator filters. */
	public static function get_event_metadata(): array {
		$metadata = array();
		foreach ( self::EVENTS as $event => $definition ) {
			$metadata[ $event ] = array(
				'category' => $definition['category'],
				'severity' => $definition['severity'],
			);
		}
		return $metadata;
	}

	/** Returns the fixed severity filter values. */
	public static function get_severities(): array {
		return array( 'info', 'warning', 'error' );
	}

	/** Returns the fixed category filter values. */
	public static function get_categories(): array {
		return array_values( array_unique( array_column( self::EVENTS, 'category' ) ) );
	}
}
