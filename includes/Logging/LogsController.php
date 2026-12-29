<?php
/**
 * Exposes administrator-only operational log management routes.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Logging;

use WP_Error;
use WP_REST_Request;

/** REST boundary for operational log retrieval and clearing. */
final class LogsController {
	private const REST_NAMESPACE = 'melipayamak-otp/v1';
	/**
	 * Structured operational log repository.
	 *
	 * @var LoggingRepository
	 */
	private $repository;

	/**
	 * Creates the controller.
	 *
	 * @param LoggingRepository $repository Structured log repository.
	 */
	public function __construct( LoggingRepository $repository ) {
		$this->repository = $repository;
	}

	/** Registers the administrator-only log routes. */
	public function register(): void {
		add_action( 'rest_api_init', array( $this, 'register_routes' ) );
	}

	/** Registers the GET and DELETE log endpoints. */
	public function register_routes(): void {
		register_rest_route(
			self::REST_NAMESPACE,
			'/logs',
			array(
				array(
					'methods'             => 'GET',
					'callback'            => array( $this, 'list_logs' ),
					'permission_callback' => array( $this, 'permissions_check' ),
				),
				array(
					'methods'             => 'DELETE',
					'callback'            => array( $this, 'clear_logs' ),
					'permission_callback' => array( $this, 'permissions_check' ),
				),
			)
		);
	}

	/**
	 * Enforces administrator capability and a valid REST cookie nonce.
	 *
	 * @param WP_REST_Request $_request Current REST request.
	 * @return true|WP_Error Permission result.
	 */
	public function permissions_check( WP_REST_Request $request ) {
		if ( ! current_user_can( 'manage_options' ) ) {
			return new WP_Error( 'rest_forbidden', __( 'You are not allowed to manage operational logs.', 'melipayamak-otp' ), array( 'status' => 403 ) );
		}
		if ( ! wp_verify_nonce( $request->get_header( 'X-WP-Nonce' ), 'wp_rest' ) ) {
			return new WP_Error( 'rest_cookie_invalid_nonce', __( 'The REST nonce is missing or invalid. Refresh the page and try again.', 'melipayamak-otp' ), array( 'status' => 403 ) );
		}
		return true;
	}

	/**
	 * Returns a validated, bounded page of structured records.
	 *
	 * @param WP_REST_Request $request Current REST request.
	 * @return array|WP_Error Page data or a REST error.
	 */
	public function list_logs( WP_REST_Request $request ) {
		$filters  = array();
		$metadata = PrivacySafeLogger::get_event_metadata();
		foreach ( array( 'severity', 'category', 'event' ) as $field ) {
			$value = $request->get_param( $field );
			if ( null === $value || '' === $value ) {
				continue;
			}
			if ( ! is_string( $value ) ) {
				return $this->invalid_filter( $field );
			}
			$allowed = 'severity' === $field
				? PrivacySafeLogger::get_severities()
				: ( 'category' === $field ? PrivacySafeLogger::get_categories() : array_keys( $metadata ) );
			if ( ! in_array( $value, $allowed, true ) ) {
				return $this->invalid_filter( $field );
			}
			$filters[ $field ] = $value;
		}

		foreach ( array( 'before_id', 'page_size' ) as $field ) {
			$value = $request->get_param( $field );
			if ( null === $value || '' === $value ) {
				continue;
			}
			if ( ! is_scalar( $value ) || ! preg_match( '/^[0-9]+$/D', (string) $value ) ) {
				return $this->invalid_filter( $field );
			}
			$number = (int) $value;
			if ( ( 'before_id' === $field && $number < 1 ) || ( 'page_size' === $field && ( $number < 1 || $number > 100 ) ) ) {
				return $this->invalid_filter( $field );
			}
			$filters[ $field ] = $number;
		}

		foreach ( array( 'date_from', 'date_to' ) as $field ) {
			$value = $request->get_param( $field );
			if ( null === $value || '' === $value ) {
				continue;
			}
			if ( ! is_string( $value ) || ! $this->is_valid_date( $value ) ) {
				return $this->invalid_filter( $field );
			}
			$filters[ $field ] = $value;
		}
		if ( isset( $filters['date_from'] ) !== isset( $filters['date_to'] ) ) {
			return $this->invalid_filter( 'date_range' );
		}
		if ( isset( $filters['date_from'], $filters['date_to'] ) ) {
			$from = new \DateTimeImmutable( $filters['date_from'], new \DateTimeZone( 'UTC' ) );
			$to   = new \DateTimeImmutable( $filters['date_to'], new \DateTimeZone( 'UTC' ) );
			if ( $from > $to || $from->diff( $to )->days > 31 ) {
				return $this->invalid_filter( 'date_range' );
			}
		}

		$filters['page_size'] = isset( $filters['page_size'] ) ? $filters['page_size'] : 25;
		try {
			$result = $this->repository->query( $filters );
		} catch ( \Throwable $exception ) {
			return $this->storage_error();
		}
		return is_wp_error( $result ) ? $this->storage_error() : $result;
	}

	/**
	 * Clears records that existed when the operation began.
	 *
	 * @param WP_REST_Request $request Current REST request.
	 * @return array|WP_Error Clear result or a REST error.
	 */
	public function clear_logs( WP_REST_Request $_request ) {
		try {
			$result = $this->repository->clear_all();
		} catch ( \Throwable $exception ) {
			return $this->storage_error();
		}
		if ( empty( $result['success'] ) ) {
			$code = isset( $result['error'] ) && 'clear_in_progress' === $result['error'] ? 'logs_clear_in_progress' : 'logs_clear_failed';
			return new WP_Error( $code, __( 'Operational logs could not be cleared. Please try again.', 'melipayamak-otp' ), array( 'status' => 500 ) );
		}
		return array(
			'success' => true,
			'cleared' => (int) $result['cleared'],
		);
	}

	/**
	 * Creates a generic validation error without echoing submitted values.
	 *
	 * @param string $field Invalid filter field.
	 * @return WP_Error Validation error.
	 */
	private function invalid_filter( string $field ): WP_Error {
		return new WP_Error(
			'invalid_log_filter',
			__( 'One or more log filters are invalid.', 'melipayamak-otp' ),
			array(
				'status' => 400,
				'field'  => $field,
			)
		);
	}

	/**
	 * Creates a generic storage error without exposing database details.
	 *
	 * @return WP_Error Safe storage error.
	 */
	private function storage_error(): WP_Error {
		return new WP_Error( 'logs_storage_unavailable', __( 'Operational logs are temporarily unavailable.', 'melipayamak-otp' ), array( 'status' => 500 ) );
	}

	/**
	 * Validates a strict UTC calendar date.
	 *
	 * @param string $value Date value to validate.
	 * @return bool Whether the value is a real UTC calendar date.
	 */
	private function is_valid_date( string $value ): bool {
		$date   = \DateTimeImmutable::createFromFormat( '!Y-m-d', $value, new \DateTimeZone( 'UTC' ) );
		$errors = \DateTimeImmutable::getLastErrors();
		return false !== $date && ( false === $errors || ( 0 === $errors['warning_count'] && 0 === $errors['error_count'] ) ) && $date->format( 'Y-m-d' ) === $value;
	}
}
