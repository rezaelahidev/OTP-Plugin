<?php
/**
 * Tests safe legacy phone metadata migration previews.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Tests;

use Melipayamak\Otp\Phone\LegacyPhoneMetadataMigrator;
use Melipayamak\Otp\Phone\PhoneIdentityRepository;
use Melipayamak\Otp\Phone\PhoneIdentityService;
use Melipayamak\Otp\Admin\Settings;
use Melipayamak\Otp\Phone\PhoneNumberNormalizer;
use PHPUnit\Framework\TestCase;
use WP_Error;

final class FakeLegacyMigrationDatabase {
	public $prefix = 'wp_';
	public $users = 'wp_users';
	public $usermeta = 'wp_usermeta';
	public $insert_id = 0;
	public $writes = 0;
	public $user_ids = array( 1, 2, 3 );
	public $identity_rows = array();
	public $staged_rows = array();

	public function prepare( string $query, ...$arguments ): string {
		$index = 0;

		return preg_replace_callback(
			'/%[ds]/',
			function ( array $matches ) use ( $arguments, &$index ): string {
				$argument = $arguments[ $index++ ];

				return '%d' === $matches[0]
					? (string) (int) $argument
					: "'" . addslashes( (string) $argument ) . "'";
			},
			$query
		);
	}

	public function get_row( string $query ) {
		$user_id = null;
		$phone   = null;

		if ( 1 === preg_match( '/user_id = ([0-9]+)/', $query, $matches ) ) {
			$user_id = (int) $matches[1];
		}

		if ( 1 === preg_match( "/phone_e164 = '([^']+)'/", $query, $matches ) ) {
			$phone = $matches[1];
		}

		foreach ( $this->identity_rows as $row ) {
			if ( null !== $user_id && $row->user_id !== $user_id ) {
				continue;
			}

			if ( null !== $phone && $row->phone_e164 !== $phone ) {
				continue;
			}

			if ( false !== strpos( $query, 'verified_at IS NOT NULL' ) && null === $row->verified_at ) {
				continue;
			}

			return clone $row;
		}

		return null;
	}

	public function get_col( string $query ): array {
		$after = 0;
		$limit = 500;

		if ( 1 === preg_match( '/users\.ID > ([0-9]+)/', $query, $matches ) ) {
			$after = (int) $matches[1];
		}

		if ( 1 === preg_match( '/LIMIT ([0-9]+)/', $query, $matches ) ) {
			$limit = (int) $matches[1];
		}

		$ids = array_values( array_filter( $this->user_ids, static function ( int $id ) use ( $after ): bool {
			return $id > $after;
		} ) );

		return array_slice( $ids, 0, $limit );
	}

	public function get_blog_prefix(): string {
		return 'wp_';
	}

	public function get_charset_collate(): string {
		return 'DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci';
	}

	public function esc_like( string $value ): string {
		return addcslashes( $value, '_%\\' );
	}

	public function query( string $query ) {
		++$this->writes;

		if ( false !== strpos( $query, 'DELETE FROM wp_melipayamak_otp_phone_migration' ) ) {
			$this->staged_rows = array();
			return 1;
		}

		if ( false !== strpos( $query, 'UPDATE wp_melipayamak_otp_phone_migration SET phone_e164 = NULL' ) ) {
			foreach ( $this->staged_rows as $row ) {
				$row->phone_e164 = null;
			}
			return 1;
		}

		return 0;
	}

	public function replace( string $table, array $data, array $format = array() ) {
		++$this->writes;
		$this->staged_rows[ $data['user_id'] ] = (object) $data;
		return 1;
	}

	public function insert( string $table, array $data, array $format = array() ) {
		foreach ( $this->identity_rows as $row ) {
			if ( $row->user_id === $data['user_id'] || $row->phone_e164 === $data['phone_e164'] ) {
				return false;
			}
		}

		++$this->writes;
		$this->insert_id = count( $this->identity_rows ) + 1;
		$data['id']      = $this->insert_id;
		$this->identity_rows[] = (object) $data;
		return 1;
	}

	public function update( string $table, array $data, array $where, array $format = array(), array $where_format = array() ) {
		$rows = false !== strpos( $table, 'phone_migration' ) ? $this->staged_rows : $this->identity_rows;

		foreach ( $rows as $row ) {
			$matches = true;

			foreach ( $where as $key => $value ) {
				if ( $row->{$key} !== $value ) {
					$matches = false;
					break;
				}
			}

			if ( ! $matches ) {
				continue;
			}

			foreach ( $data as $key => $value ) {
				$row->{$key} = $value;
			}

			++$this->writes;
			return 1;
		}

		return 0;
	}

	public function get_var( string $query ) {
		if ( false !== strpos( $query, 'SHOW TABLES LIKE' ) ) {
			return 'wp_melipayamak_otp_phone_migration';
		}

		if ( 1 === preg_match( "/phone_e164 = '([^']+)'/", $query, $matches ) ) {
			$phone = $matches[1];
			return count( array_filter( $this->staged_rows, static function ( $row ) use ( $phone ): bool {
				return $row->phone_e164 === $phone;
			} ) );
		}

		if ( false !== strpos( $query, "status = 'eligible'" ) && 1 === preg_match( '/user_id > ([0-9]+)/', $query, $matches ) ) {
			$after = (int) $matches[1];
			return count( array_filter( $this->staged_rows, static function ( $row ) use ( $after ): bool {
				return 'eligible' === $row->status && $row->user_id > $after;
			} ) );
		}

		if ( false !== strpos( $query, 'status IN (' ) ) {
			preg_match_all( "/'([^']+)'/", $query, $matches );
			$statuses = $matches[1];
			return count( array_filter( $this->staged_rows, static function ( $row ) use ( $statuses ): bool {
				return in_array( $row->status, $statuses, true );
			} ) );
		}

		if ( 1 === preg_match( '/WHERE user_id = ([0-9]+)/', $query, $matches ) ) {
			$user_id = (int) $matches[1];
			return isset( $this->staged_rows[ $user_id ] ) ? $user_id : null;
		}

		return null;
	}

	public function get_results( string $query ): array {
		if ( false !== strpos( $query, 'SELECT user_id, phone_e164' ) ) {
			$after = 0;
			$limit = 100;

			if ( 1 === preg_match( '/user_id > ([0-9]+)/', $query, $matches ) ) {
				$after = (int) $matches[1];
			}

			if ( 1 === preg_match( '/LIMIT ([0-9]+)/', $query, $matches ) ) {
				$limit = (int) $matches[1];
			}

			$rows = array_filter( $this->staged_rows, static function ( $row ) use ( $after ): bool {
				return 'eligible' === $row->status && $row->user_id > $after;
			} );
			usort( $rows, static function ( $left, $right ): int {
				return $left->user_id <=> $right->user_id;
			});

			return array_slice( array_values( $rows ), 0, $limit );
		}

		if ( false !== strpos( $query, 'GROUP BY status' ) ) {
			$counts = array();

			foreach ( $this->staged_rows as $row ) {
				$counts[ $row->status ] = isset( $counts[ $row->status ] ) ? $counts[ $row->status ] + 1 : 1;
			}

			$results = array();
			foreach ( $counts as $status => $total ) {
				$results[] = (object) array( 'status' => $status, 'total' => $total );
			}
			return $results;
		}

		return array();
	}
}
final class LegacyPhoneMetadataMigratorTest extends TestCase {
	/** @var FakeLegacyMigrationDatabase */
	private $database;

	/** @var LegacyPhoneMetadataMigrator */
	private $migrator;

	/** @var PhoneIdentityRepository */
	private $repository;

	protected function setUp(): void {
		melipayamak_otp_test_reset_state();
		$this->database  = new FakeLegacyMigrationDatabase();
		$this->repository = new PhoneIdentityRepository( $this->database );
		$service          = new PhoneIdentityService( new PhoneNumberNormalizer(), $this->repository );
		$this->migrator   = new LegacyPhoneMetadataMigrator( $service, $this->repository, $this->database );
	}

	public function test_preview_is_read_only_and_classifies_values_without_exposing_phone_numbers(): void {
		$GLOBALS['otp_test_user_meta'] = array(
			1 => array( 'billing_phone' => array( '09123456789' ) ),
			2 => array( 'phone' => array( 'not-a-phone' ) ),
			3 => array(
				'billing_phone' => array( '09123456789' ),
				'mobile'        => array( '09123456788' ),
			),
		);

		$preview = $this->migrator->preview_batch();

		$this->assertIsArray( $preview );
		$this->assertSame( 1, $preview['counts']['eligible'] );
		$this->assertSame( 1, $preview['counts']['invalid'] );
		$this->assertSame( 1, $preview['counts']['multiple_values'] );
		$this->assertArrayNotHasKey( 'phone_e164', $preview['records'][0] );
		$this->assertSame( 0, $this->database->writes );
		$this->assertSame( array(), $GLOBALS['otp_test_options'] );
	}

	public function test_preview_rejects_metadata_keys_outside_the_allowlist(): void {
		$result = $this->migrator->preview_batch( 0, 100, array( 'user_email' ) );

		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'invalid_phone_migration_keys', $result->get_error_code() );
	}

	public function test_preview_detects_duplicate_canonical_numbers_within_a_batch(): void {
		$this->database->user_ids = array( 1, 2 );
		$GLOBALS['otp_test_user_meta'] = array(
			1 => array( 'billing_phone' => array( '09123456789' ) ),
			2 => array( 'phone' => array( '+989123456789' ) ),
		);

		$preview = $this->migrator->preview_batch();

		$this->assertSame( 2, $preview['counts']['duplicate_in_preview_batch'] );
		$this->assertSame( 'duplicate_in_preview_batch', $preview['records'][0]['status'] );
		$this->assertSame( 'duplicate_in_preview_batch', $preview['records'][1]['status'] );
	}

	public function test_migration_detects_cross_batch_duplicates_and_requires_review_before_retry(): void {
		$settings = Settings::defaults();
		$settings['logs']['error_reports_enabled'] = true;
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;
		$GLOBALS['otp_test_user_meta'] = array(
			1 => array( 'billing_phone' => array( '09123456789' ) ),
			2 => array( 'phone' => array( '+989123456789' ) ),
			3 => array( 'mobile' => array( '09123456788' ) ),
		);

		$this->assertIsArray( $this->migrator->start() );
		$this->assertSame( 'scanning', $this->migrator->scan_batch( 1 )['status'] );
		$this->assertSame( 'scanning', $this->migrator->scan_batch( 1 )['status'] );
		$this->assertSame( 'scanning', $this->migrator->scan_batch( 1 )['status'] );
		$this->assertSame( 'ready', $this->migrator->scan_batch( 1 )['status'] );

		$this->assertSame( 'finalizing', $this->migrator->finalize_batch( 1 )['status'] );
		$this->assertSame( 'finalizing', $this->migrator->finalize_batch( 1 )['status'] );
		$this->assertSame( 'finalizing', $this->migrator->finalize_batch( 1 )['status'] );
		$this->assertSame( 'needs_review', $this->migrator->finalize_batch( 1 )['status'] );

		$this->assertNull( $this->repository->find_by_user( 1 ) );
		$this->assertNull( $this->repository->find_by_user( 2 ) );
		$this->assertNull( $this->repository->find_verified_by_phone( '+989123456788' ) );
		$review_summary = $this->migrator->get_summary();
		$this->assertSame( 2, $review_summary['counts']['duplicate'] );
		$log_events = array_values(
			array_filter(
				$GLOBALS['otp_test_fired_actions'],
				static function ( array $action ): bool {
					return 'melipayamak_otp_log_event' === $action[0];
				}
			)
		);
		$this->assertNotEmpty( $log_events );
		$this->assertSame( 'phone_migration.conflict', $log_events[0][1][0] );
		$this->assertSame( 1, $log_events[0][1][1]['batch'] );
		$completed_events = array_values(
			array_filter(
				$log_events,
				static function ( array $action ): bool {
					return 'phone_migration.batch_completed' === $action[1][0];
				}
			)
		);
		$completed_batches = array_map(
			static function ( array $action ): int {
				return (int) $action[1][1]['batch'];
			},
			$completed_events
		);
		$this->assertSame( array( 1, 2, 3, 4 ), $completed_batches );
		$this->assertStringNotContainsString( '09123456789', serialize( $log_events ) );

		$GLOBALS['otp_test_user_meta'][1]['billing_phone'] = array( '09123456787' );
		$this->assertSame( 'eligible', $this->migrator->retry_candidate( 1 )['status'] );
		$this->assertSame( 'eligible', $this->migrator->retry_candidate( 2 )['status'] );

		$this->assertSame( 'finalizing', $this->migrator->finalize_batch( 1 )['status'] );
		$this->assertSame( 'finalizing', $this->migrator->finalize_batch( 1 )['status'] );
		$this->assertSame( 'completed', $this->migrator->finalize_batch( 1 )['status'] );

		foreach ( array( 1, 2, 3 ) as $user_id ) {
			$identity = $this->repository->find_by_user( $user_id );
			$this->assertIsObject( $identity );
			$this->assertNull( $identity->verified_at );
		}

		$summary = $this->migrator->get_summary();
		$this->assertSame( 3, $summary['counts']['migrated'] );
		$this->assertNull( $this->database->staged_rows[1]->phone_e164 );
	}

}
