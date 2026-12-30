<?php
/**
 * Tests operational log persistence, retention, pagination, and authorization.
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

final class LoggingBackendTest extends WP_UnitTestCase {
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

	public function test_logger_persists_only_fixed_event_fields_and_enum_values(): void {
		$logger = new PrivacySafeLogger( $this->repository );
		$logger->log(
			'phone_migration.batch_completed',
			array(
				'component' => 'migration',
				'status' => 'completed',
				'count' => 3,
				'batch' => 44,
				'phone' => '+989123456789',
				'otp' => '123456',
				'password' => 'synthetic-password',
				'token' => 'synthetic-token',
				'receipt' => 'synthetic-receipt',
				'url' => 'https://private.example.test/',
				'nested' => array( 'secret' => 'synthetic-nested-secret' ),
			)
		);

		$row = $this->get_latest_row();
		$this->assertSame( 'phone_migration.batch_completed', $row->event );
		$this->assertSame( 'migration', $row->component );
		$this->assertSame( 'completed', $row->status_label );
		$this->assertSame( 'info', $row->severity );
		$this->assertSame( 'migration', $row->category );
		$this->assertSame( '3', (string) $row->count );
		$this->assertSame( 44, (int) $row->batch );
		$this->assertStringNotContainsString( '989123456789', serialize( $row ) );
		$this->assertStringNotContainsString( 'synthetic-password', serialize( $row ) );
		$this->assertStringNotContainsString( 'synthetic-token', serialize( $row ) );
		$this->assertStringNotContainsString( 'private.example.test', serialize( $row ) );
		$this->assertStringNotContainsString( 'synthetic-nested-secret', serialize( $row ) );
	}

	public function test_logger_persists_only_valid_http_like_status_codes(): void {
		$logger = new PrivacySafeLogger( $this->repository );
		$logger->log(
			'authentication.delivery_failed',
			array(
				'component' => 'otp',
				'reason'    => 'delivery_rejected',
				'status'    => 503,
				'batch'     => 7,
			)
		);
		$row = $this->get_latest_row();
		$this->assertSame( 503, (int) $row->status_code );
		$this->assertNull( $row->status_label );
		$this->assertNull( $row->batch );

		$logger->log(
			'authentication.delivery_failed',
			array(
				'component' => 'otp',
				'reason'    => 'delivery_rejected',
				'status'    => 600,
			)
		);
		$row = $this->get_latest_row();
		$this->assertNull( $row->status_code );

		$logger->log(
			'phone_migration.batch_completed',
			array(
				'component' => 'migration',
				'status'    => 'completed',
				'count'     => 1,
				'batch'     => 1000000001,
			)
		);
		$row = $this->get_latest_row();
		$this->assertSame( 'completed', $row->status_label );
		$this->assertSame( 1, (int) $row->count );
		$this->assertNull( $row->batch );
	}

	public function test_disabled_logging_does_not_persist_records(): void {
		$settings = Settings::defaults();
		$settings['logs']['error_reports_enabled'] = false;
		update_option( 'melipayamak_otp_settings', $settings, false );

		( new PrivacySafeLogger( $this->repository ) )->log(
			'authentication.delivery_failed',
			array( 'component' => 'otp', 'reason' => 'delivery_rejected' )
		);

		$this->assertNull( $this->get_latest_row() );
	}

	public function test_cursor_pagination_is_newest_first_and_bounded(): void {
		$this->insert_record( 'authentication.request_blocked', 'warning', 'authentication' );
		$first_id = (int) $GLOBALS['wpdb']->insert_id;
		$this->insert_record( 'authentication.delivery_failed', 'error', 'delivery' );
		$this->insert_record( 'authentication.verification_failed', 'warning', 'authentication' );

		$page = $this->repository->query( array( 'page_size' => 2 ) );
		$this->assertCount( 2, $page['items'] );
		$this->assertTrue( $page['has_more'] );
		$this->assertSame( 'authentication.verification_failed', $page['items'][0]['event'] );
		$this->assertSame( 'authentication.delivery_failed', $page['items'][1]['event'] );

		$next = $this->repository->query( array( 'page_size' => 2, 'before_id' => $page['next_cursor'] ) );
		$this->assertCount( 1, $next['items'] );
		$this->assertSame( $first_id, $next['items'][0]['id'] );
		$this->assertFalse( $next['has_more'] );
	}

	public function test_retention_and_capacity_cleanup_are_bounded(): void {
		$this->insert_record( 'authentication.request_blocked', 'warning', 'authentication', gmdate( 'Y-m-d H:i:s', time() - ( 40 * DAY_IN_SECONDS ) ) );
		$this->insert_record( 'authentication.request_blocked', 'warning', 'authentication' );
		$this->assertSame( 1, $this->repository->cleanup_expired( gmdate( 'Y-m-d H:i:s', time() - ( 30 * DAY_IN_SECONDS ) ), 1 ) );
		$this->insert_record( 'authentication.request_blocked', 'warning', 'authentication' );
		$this->insert_record( 'authentication.delivery_failed', 'error', 'delivery' );
		$this->assertSame( 1, $this->repository->trim_to_limit( 1, 1 ) );
		$this->assertSame( 2, (int) $GLOBALS['wpdb']->get_var( 'SELECT COUNT(*) FROM ' . $this->repository->get_table_name() ) );
		$this->assertSame( 1, $this->repository->trim_to_limit( 1, 1 ) );
		$this->assertSame( 1, (int) $GLOBALS['wpdb']->get_var( 'SELECT COUNT(*) FROM ' . $this->repository->get_table_name() ) );
	}

	public function test_clear_and_cleanup_share_a_recoverable_management_lock(): void {
		$lock_name = 'melipayamak_otp_logs_management_lock';
		add_option( $lock_name, array( 'token' => 'synthetic-lock', 'created_at' => time() ), '', false );

		$this->assertFalse( $this->repository->cleanup( gmdate( 'Y-m-d H:i:s', time() - ( 30 * DAY_IN_SECONDS ) ) ) );
		$clear = $this->repository->clear_all();
		$this->assertFalse( $clear['success'] );
		$this->assertSame( 'clear_in_progress', $clear['error'] );

		delete_option( $lock_name );
		$this->assertTrue( $this->repository->cleanup( gmdate( 'Y-m-d H:i:s', time() - ( 30 * DAY_IN_SECONDS ) ) ) );
		$this->assertFalse( get_option( $lock_name, false ) );
	}

	public function test_clear_operation_is_successful_and_leaves_no_preexisting_rows(): void {
		$this->insert_record( 'authentication.request_blocked', 'warning', 'authentication' );
		$this->insert_record( 'authentication.delivery_failed', 'error', 'delivery' );

		$result = $this->repository->clear_all();
		$this->assertTrue( $result['success'] );
		$this->assertSame( 2, $result['cleared'] );
		$this->assertSame( 0, (int) $GLOBALS['wpdb']->get_var( 'SELECT COUNT(*) FROM ' . $this->repository->get_table_name() ) );
	}

	public function test_logs_rest_boundary_requires_capability_and_nonce(): void {
		$controller = new LogsController( $this->repository );
		$request = new WP_REST_Request( 'GET', '/melipayamak-otp/v1/logs' );
		wp_set_current_user( 0 );
		$this->assertInstanceOf( WP_Error::class, $controller->permissions_check( $request ) );

		$administrator = self::factory()->user->create( array( 'role' => 'administrator' ) );
		wp_set_current_user( $administrator );
		$request->set_header( 'X-WP-Nonce', wp_create_nonce( 'wp_rest' ) );
		$this->assertTrue( $controller->permissions_check( $request ) );

		$request->set_param( 'event', 'untrusted.event' );
		$this->assertInstanceOf( WP_Error::class, $controller->list_logs( $request ) );
	}

	private function insert_record( string $event, string $severity, string $category, ?string $created_at = null ): void {
		$this->assertTrue(
			$this->repository->insert(
				array(
					'created_at' => $created_at ? $created_at : gmdate( 'Y-m-d H:i:s' ),
					'severity' => $severity,
					'category' => $category,
					'event' => $event,
					'component' => 'otp',
					'reason' => 'invalid_request',
					'status_code' => null,
					'status_label' => null,
					'count' => null,
					'batch' => null,
				)
			)
		);
	}

	private function get_latest_row() {
		global $wpdb;
		return $wpdb->get_row( 'SELECT * FROM ' . $this->repository->get_table_name() . ' ORDER BY id DESC LIMIT 1' );
	}
}
