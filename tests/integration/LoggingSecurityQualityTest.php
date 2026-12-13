<?php
/**
 * Verifies the complete operational logging security and lifecycle boundaries.
 *
 * @package MelipayamakOTP
 */
declare(strict_types=1);

namespace Melipayamak\Otp\Tests\Integration;

use Melipayamak\Otp\Admin\Settings;
use Melipayamak\Otp\Logging\LoggingRepository;
use Melipayamak\Otp\Logging\LoggingSchema;
use Melipayamak\Otp\Logging\LogsController;
use Melipayamak\Otp\Logging\PrivacySafeLogger;
use WP_Error;
use WP_REST_Request;
use WP_UnitTestCase;

final class LoggingSecurityQualityTest extends WP_UnitTestCase {
	private $schema;
	private $repository;

	public function set_up(): void {
		parent::set_up();
		$this->schema = new LoggingSchema();
		delete_option( LoggingSchema::OPTION_NAME );
		$this->assertTrue( $this->schema->maybe_upgrade() );
		$this->repository = new LoggingRepository();
		global $wpdb;
		$wpdb->query( 'TRUNCATE TABLE ' . $this->repository->get_table_name() );
		$settings = Settings::defaults();
		$settings['logs']['error_reports_enabled'] = true;
		update_option( 'melipayamak_otp_settings', $settings, false );
	}

	public function tear_down(): void {
		global $wpdb;
		$wpdb->query( 'TRUNCATE TABLE ' . $this->repository->get_table_name() );
		delete_option( 'melipayamak_otp_settings' );
		parent::tear_down();
	}

	public function test_every_event_rejects_adversarial_canaries_at_all_boundaries(): void {
		$canaries = array(
			'phone' => '+989123456789',
			'otp' => 'synthetic-otp-927461',
			'password' => 'synthetic-password-secret',
			'api_key' => 'synthetic-api-key-secret',
			'token' => 'synthetic-auth-token-secret',
			'receipt' => 'synthetic-provider-receipt-secret',
			'url' => 'https://private.example.test/path?secret=synthetic-url-secret',
			'ip' => '203.0.113.42',
			'user_id' => 'synthetic-user-identifier',
			'challenge_id' => 'synthetic-challenge-identifier',
			'exception' => 'synthetic-exception-message-secret',
			'payload' => array( 'nested' => array( 'secret' => 'synthetic-arbitrary-payload-secret' ) ),
		);
		$events = array(
			'authentication.request_blocked' => array( 'component' => 'otp', 'reason' => 'rate_limited' ),
			'authentication.delivery_failed' => array(
				'component' => 'otp',
				'reason' => 'delivery_rejected',
			),
			'authentication.verification_failed' => array(
				'component' => 'otp',
				'reason' => 'invalid_code',
			),
			'authentication.succeeded' => array(
				'component' => 'authentication',
				'reason' => 'verified_identity',
			),
			'authentication.registration_succeeded' => array(
				'component' => 'registration',
				'reason' => 'verified_phone',
			),
			'phone_identity.conflict' => array(
				'component' => 'registration',
				'reason' => 'identity_claim_conflict',
			),
			'phone_migration.conflict' => array(
				'component' => 'migration',
				'reason' => 'duplicate_phone',
				'count' => 2,
			),
			'phone_migration.batch_completed' => array(
				'component' => 'migration',
				'status' => 'completed',
				'count' => 3,
			),
			'authentication.delivery_metadata_failed' => array(
				'component' => 'otp',
				'reason' => 'receipt_persistence_failed',
			),
		);

		$hook_events = array();
		$hook_callback = static function ( $event, $context ) use ( &$hook_events ): void {
			$hook_events[] = array( $event, $context );
		};
		add_action( 'melipayamak_otp_log_event', $hook_callback, 10, 2 );
		$http_requests = array();
		$http_callback = static function ( $preempt, $args, $url ) use ( &$http_requests ) {
			$http_requests[] = $url;
			return $preempt;
		};
		add_filter( 'pre_http_request', $http_callback, 10, 3 );

		$log_file = tempnam( sys_get_temp_dir(), 'otp-logs-' );
		$this->assertNotFalse( $log_file );
		$previous_error_log = ini_get( 'error_log' );
		ini_set( 'error_log', $log_file );

		try {
			$logger = new PrivacySafeLogger( $this->repository );
			foreach ( $events as $event => $safe_context ) {
				$logger->log( $event, array_merge( $safe_context, $canaries ) );
			}

			global $wpdb;
			$rows = $wpdb->get_results( 'SELECT * FROM ' . $this->repository->get_table_name() );
			$this->assertCount( count( $events ), $rows );
			$this->assertCount( count( $events ), $hook_events );
			$this->assertSame( array_keys( $events ), array_column( $hook_events, 0 ) );
			$this->assertSame( array(), $http_requests );

			$controller = new LogsController( $this->repository );
			$response = $controller->list_logs( new WP_REST_Request( 'GET', '/melipayamak-otp/v1/logs' ) );
			$this->assertIsArray( $response );
			$this->assertCount( count( $events ), $response['items'] );
			$expected_fields = array(
				'id',
				'created_at',
				'severity',
				'category',
				'event',
				'component',
				'reason',
				'status_code',
				'status_label',
				'count',
				'batch',
			);
			foreach ( $response['items'] as $item ) {
				$this->assertSame( $expected_fields, array_keys( $item ) );
			}

			$log_output = (string) file_get_contents( $log_file );
			foreach ( array_keys( $events ) as $event ) {
				$this->assertStringContainsString( $event, $log_output );
			}
			$observable = serialize( array( $rows, $hook_events, $response ) ) . $log_output;
			foreach ( $canaries as $canary ) {
				$values = is_array( $canary ) ? array( $canary['nested']['secret'] ) : array( $canary );
				foreach ( $values as $value ) {
					$this->assertStringNotContainsString( $value, $observable );
				}
			}
		} finally {
			remove_action( 'melipayamak_otp_log_event', $hook_callback, 10 );
			remove_filter( 'pre_http_request', $http_callback, 10 );
			ini_set( 'error_log', (string) $previous_error_log );
			if ( is_string( $log_file ) && file_exists( $log_file ) ) {
				unlink( $log_file );
			}
		}
	}

	public function test_clear_uses_a_high_water_mark_and_preserves_a_concurrent_insert(): void {
		$this->insert_record( 'authentication.request_blocked' );
		$this->insert_record( 'authentication.delivery_failed' );
		$table = $this->repository->get_table_name();
		$inserted_during_clear = false;
		$inject_concurrent_record = function ( string $query ) use (
			$table,
			&$inserted_during_clear
		): string {
			$delete_prefix = 'DELETE FROM ' . $table . ' WHERE id <= 2';
			if ( ! $inserted_during_clear && false !== strpos( $query, $delete_prefix ) ) {
				$inserted_during_clear = true;
				$this->insert_record( 'authentication.verification_failed' );
			}
			return $query;
		};
		add_filter( 'query', $inject_concurrent_record );

		try {
			$result = $this->repository->clear_all();
		} finally {
			remove_filter( 'query', $inject_concurrent_record );
		}

		$this->assertTrue( $inserted_during_clear );
		$this->assertTrue( $result['success'] );
		$this->assertSame( 2, $result['cleared'] );
		$remaining = $this->repository->query();
		$this->assertCount( 1, $remaining['items'] );
		$this->assertSame( 'authentication.verification_failed', $remaining['items'][0]['event'] );
	}

	public function test_capacity_cleanup_restores_the_ten_thousand_record_site_limit(): void {
		global $wpdb;
		$table = $this->repository->get_table_name();
		$remaining = 10001;

		while ( $remaining > 0 ) {
			$batch_size = min( 500, $remaining );
			$values = array_fill(
				0,
				$batch_size,
				'(' . implode(
					', ',
					array(
						'UTC_TIMESTAMP()',
						"'warning'",
						"'authentication'",
						"'authentication.request_blocked'",
						"'otp'",
						"'rate_limited'",
						'NULL',
						'NULL',
						'NULL',
						'NULL',
				)
				) . ')'
			);
			$sql = 'INSERT INTO ' . $table .
				' (created_at, severity, category, `event`, component, reason, ' .
				'status_code, status_label, count, batch) VALUES ' .
				implode( ', ', $values );
			$this->assertSame( $batch_size, $wpdb->query( $sql ) );
			$remaining -= $batch_size;
		}

		$this->assertSame( 10001, (int) $wpdb->get_var( 'SELECT COUNT(*) FROM ' . $table ) );
		$this->assertTrue(
			$this->repository->cleanup(
				gmdate( 'Y-m-d H:i:s', time() - ( 30 * DAY_IN_SECONDS ) ),
				10000,
				500
			)
		);
		$this->assertSame( 10000, (int) $wpdb->get_var( 'SELECT COUNT(*) FROM ' . $table ) );
	}

	public function test_cleanup_continues_after_each_bounded_batch_of_five_hundred(): void {
		$expired = gmdate( 'Y-m-d H:i:s', time() - ( 40 * DAY_IN_SECONDS ) );
		for ( $index = 0; $index < 501; $index++ ) {
			$this->insert_record( 'authentication.request_blocked', $expired );
		}

		$this->schema->run_cleanup();

		global $wpdb;
		$table = $this->repository->get_table_name();
		$this->assertSame( 1, (int) $wpdb->get_var( 'SELECT COUNT(*) FROM ' . $table ) );
		$this->assertNotFalse( wp_next_scheduled( LoggingSchema::CLEANUP_CONTINUE_HOOK ) );

		$this->schema->run_cleanup();
		$this->assertSame( 0, (int) $wpdb->get_var( 'SELECT COUNT(*) FROM ' . $table ) );
		$this->assertFalse( wp_next_scheduled( LoggingSchema::CLEANUP_CONTINUE_HOOK ) );
	}

	public function test_rest_filters_reject_invalid_ranges_and_values_without_echoing_input(): void {
		$controller = new LogsController( $this->repository );
		$invalid_requests = array(
			array( 'severity' => 'critical-secret-value' ),
			array( 'category' => 'unknown-secret-category' ),
			array( 'before_id' => '0' ),
			array( 'page_size' => '101' ),
			array( 'date_from' => '2026-02-30', 'date_to' => '2026-03-01' ),
			array( 'date_from' => '2026-01-01' ),
			array( 'date_from' => '2026-01-01', 'date_to' => '2026-02-02' ),
		);

		foreach ( $invalid_requests as $params ) {
			$request = new WP_REST_Request( 'GET', '/melipayamak-otp/v1/logs' );
			foreach ( $params as $key => $value ) {
				$request->set_param( $key, $value );
			}
			$error = $controller->list_logs( $request );
			$this->assertInstanceOf( WP_Error::class, $error );
			$this->assertSame( 'invalid_log_filter', $error->get_error_code() );
			foreach ( $params as $value ) {
				if ( is_string( $value ) ) {
					$this->assertStringNotContainsString( $value, $error->get_error_message() );
				}
			}
		}

		$created_at = gmdate( 'Y-m-d H:i:s', strtotime( '2026-01-15 12:00:00 UTC' ) );
		$this->insert_record( 'authentication.request_blocked', $created_at );
		$request = new WP_REST_Request( 'GET', '/melipayamak-otp/v1/logs' );
		$request->set_param( 'date_from', '2026-01-15' );
		$request->set_param( 'date_to', '2026-01-15' );
		$request->set_param( 'page_size', '1' );
		$response = $controller->list_logs( $request );
		$this->assertIsArray( $response );
		$this->assertCount( 1, $response['items'] );
		$this->assertSame( 1, $response['items'][0]['id'] );
	}

	public function test_rest_storage_failures_are_generic_and_do_not_leak_database_details(): void {
		$database = new class() {
			public $prefix = 'wp_';
			public $last_error = 'synthetic SQL connection secret';

			public function prepare( $query, $arguments = array() ) {
				return $query;
			}

			public function get_results( $query, $output ) {
				return null;
			}

			public function get_var( $query ) {
				return null;
			}
		};
		$controller = new LogsController( new LoggingRepository( $database ) );

		$list_error = $controller->list_logs(
			new WP_REST_Request( 'GET', '/melipayamak-otp/v1/logs' )
		);
		$this->assertInstanceOf( WP_Error::class, $list_error );
		$this->assertSame( 'logs_storage_unavailable', $list_error->get_error_code() );
		$this->assertSame( 'Operational logs are temporarily unavailable.', $list_error->get_error_message() );

		$clear_error = $controller->clear_logs(
			new WP_REST_Request( 'DELETE', '/melipayamak-otp/v1/logs' )
		);
		$this->assertInstanceOf( WP_Error::class, $clear_error );
		$this->assertSame( 'logs_clear_failed', $clear_error->get_error_code() );
		$this->assertSame(
			'Operational logs could not be cleared. Please try again.',
			$clear_error->get_error_message()
		);
		$this->assertStringNotContainsString( 'synthetic SQL connection secret', $list_error->get_error_message() );
		$this->assertStringNotContainsString( 'synthetic SQL connection secret', $clear_error->get_error_message() );
	}

	public function test_rest_routes_reject_missing_invalid_and_insufficient_authorization(): void {
		$controller = new LogsController( $this->repository );
		$request = new WP_REST_Request( 'GET', '/melipayamak-otp/v1/logs' );
		$administrator = self::factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $administrator );

		$this->assertInstanceOf( WP_Error::class, $controller->permissions_check( $request ) );
		$request->set_header( 'X-WP-Nonce', 'invalid-nonce' );
		$this->assertInstanceOf( WP_Error::class, $controller->permissions_check( $request ) );
		$request->set_header( 'X-WP-Nonce', wp_create_nonce( 'wp_rest' ) );
		$this->assertTrue( $controller->permissions_check( $request ) );

		$subscriber = self::factory()->user->create( array( 'role' => 'subscriber' ) );
		wp_set_current_user( $subscriber );
		$this->assertInstanceOf( WP_Error::class, $controller->permissions_check( $request ) );
	}

	public function test_disabling_and_deactivation_preserve_existing_history(): void {
		$this->insert_record( 'authentication.request_blocked' );
		$settings = Settings::defaults();
		$settings['logs']['error_reports_enabled'] = false;
		update_option( 'melipayamak_otp_settings', $settings, false );

		( new PrivacySafeLogger( $this->repository ) )->log(
			'authentication.delivery_failed',
			array( 'component' => 'otp', 'reason' => 'delivery_rejected' )
		);
		$this->assertCount( 1, $this->repository->query()['items'] );

		wp_schedule_event( time() + HOUR_IN_SECONDS, 'daily', LoggingSchema::CLEANUP_HOOK );
		wp_schedule_single_event( time() + MINUTE_IN_SECONDS, LoggingSchema::CLEANUP_CONTINUE_HOOK );
		$this->schema->deactivate();
		$this->assertFalse( wp_next_scheduled( LoggingSchema::CLEANUP_HOOK ) );
		$this->assertFalse( wp_next_scheduled( LoggingSchema::CLEANUP_CONTINUE_HOOK ) );
		$this->assertCount( 1, $this->repository->query()['items'] );
	}

	private function insert_record( string $event, ?string $created_at = null ): void {
		$contexts = array(
			'authentication.request_blocked' => array( 'component' => 'otp', 'reason' => 'rate_limited' ),
			'authentication.delivery_failed' => array(
				'component' => 'otp',
				'reason' => 'delivery_rejected',
			),
			'authentication.verification_failed' => array(
				'component' => 'otp',
				'reason' => 'invalid_code',
			),
		);
		$context = isset( $contexts[ $event ] )
			? $contexts[ $event ]
			: array( 'component' => 'otp', 'reason' => 'invalid_request' );
		$record = array(
			'created_at' => $created_at ? $created_at : gmdate( 'Y-m-d H:i:s' ),
			'severity' => 'warning',
			'category' => 'authentication',
			'event' => $event,
			'component' => isset( $context['component'] ) ? $context['component'] : null,
			'reason' => isset( $context['reason'] ) ? $context['reason'] : null,
			'status_code' => null,
			'status_label' => null,
			'count' => null,
			'batch' => null,
		);
		$this->assertTrue( $this->repository->insert( $record ) );
	}
}
