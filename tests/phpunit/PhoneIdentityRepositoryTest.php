<?php
/**
 * Tests phone identity persistence and schema lifecycle.
 *
 * @package MelipayamakOTP
 */

declare( strict_types=1 );

namespace Melipayamak\Otp\Tests;

use Melipayamak\Otp\Phone\PhoneIdentityRepository;
use Melipayamak\Otp\Phone\PhoneIdentitySchema;
use PHPUnit\Framework\TestCase;
use WP_Error;

final class FakePhoneIdentityDatabase {
	public $prefix = 'wp_';
	public $insert_id = 0;
	public $last_error = '';
	public $missing_phone_index = false;
	public $simulate_concurrent_claim = false;

	/**
	 * Stored fake identity rows.
	 *
	 * @var array<int, object>
	 */
	private $rows = array();

	public function prepare( string $query, ...$arguments ): string {
		foreach ( $arguments as $argument ) {
			if ( false !== strpos( $query, '%d' ) ) {
				$query = preg_replace( '/%d/', (string) (int) $argument, $query, 1 );
			} elseif ( false !== strpos( $query, '%i' ) ) {
				$query = preg_replace( '/%i/', '`' . str_replace( '`', '``', (string) $argument ) . '`', $query, 1 );
			} else {
				$query = preg_replace( '/%s/', "'" . addslashes( (string) $argument ) . "'", $query, 1 );
			}
		}

		return $query;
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

		foreach ( $this->rows as $row ) {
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

	public function insert( string $table, array $data, array $format = array() ) {
		if ( $this->simulate_concurrent_claim ) {
			$this->simulate_concurrent_claim = false;
			$this->insert_id                  = count( $this->rows ) + 1;
			$data['id']                       = $this->insert_id;
			$data['user_id']                 += 1;
			$this->rows[]                     = (object) $data;

			return false;
		}

		foreach ( $this->rows as $row ) {
			if ( $row->user_id === $data['user_id'] || $row->phone_e164 === $data['phone_e164'] ) {
				$this->last_error = 'Duplicate unique key.';
				return false;
			}
		}

		$this->insert_id = count( $this->rows ) + 1;
		$data['id']      = $this->insert_id;
		$this->rows[]    = (object) $data;
		$this->last_error = '';

		return 1;
	}

	public function update( string $table, array $data, array $where, array $format = array(), array $where_format = array() ) {
		foreach ( $this->rows as $index => $row ) {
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

			if ( isset( $data['phone_e164'] ) ) {
				foreach ( $this->rows as $other_index => $other_row ) {
					if ( $other_index !== $index && $other_row->phone_e164 === $data['phone_e164'] ) {
						$this->last_error = 'Duplicate unique key.';
						return false;
					}
				}
			}

			$changed = false;

			foreach ( $data as $key => $value ) {
				if ( $row->{$key} !== $value ) {
					$row->{$key} = $value;
					$changed     = true;
				}
			}

			$this->rows[ $index ] = $row;
			$this->last_error     = '';

			return $changed ? 1 : 0;
		}

		return 0;
	}

	public function delete( string $table, array $where, array $where_format = array() ) {
		$remaining = array();
		$deleted   = 0;

		foreach ( $this->rows as $row ) {
			$matches = true;

			foreach ( $where as $key => $value ) {
				if ( $row->{$key} !== $value ) {
					$matches = false;
					break;
				}
			}

			if ( $matches ) {
				++$deleted;
				continue;
			}

			$remaining[] = $row;
		}

		$this->rows = $remaining;

		return $deleted;
	}

	public function get_var( string $query ) {
		if ( 1 === preg_match( "/SHOW TABLES LIKE '([^']+)'/", $query, $matches ) ) {
			return stripslashes( $matches[1] );
		}

		return null;
	}

	public function get_results( string $query ): array {
		if ( false !== strpos( $query, 'SHOW COLUMNS' ) ) {
			$fields = array( 'id', 'user_id', 'phone_e164', 'verified_at', 'created_at', 'updated_at' );

			return array_map(
				static function ( string $field ): object {
					return (object) array( 'Field' => $field );
				},
				$fields
			);
		}

		if ( false !== strpos( $query, 'SHOW INDEX' ) ) {
			$indexes = array(
				(object) array( 'Key_name' => 'PRIMARY', 'Column_name' => 'id', 'Non_unique' => 0 ),
				(object) array( 'Key_name' => 'user_id', 'Column_name' => 'user_id', 'Non_unique' => 0 ),
			);

			if ( ! $this->missing_phone_index ) {
				$indexes[] = (object) array( 'Key_name' => 'phone_e164', 'Column_name' => 'phone_e164', 'Non_unique' => 0 );
			}

			return $indexes;
		}

		return array();
	}

	public function get_charset_collate(): string {
		return 'DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci';
	}

	public function esc_like( string $value ): string {
		return addcslashes( $value, '_%\\\\' );
	}
}

final class PhoneIdentityRepositoryTest extends TestCase {
	/**
	 * Fake database connection.
	 *
	 * @var FakePhoneIdentityDatabase
	 */
	private $database;

	/**
	 * Repository under test.
	 *
	 * @var PhoneIdentityRepository
	 */
	private $repository;

	protected function setUp(): void {
		melipayamak_otp_test_reset_state();
		$this->database   = new FakePhoneIdentityDatabase();
		$GLOBALS['wpdb']  = $this->database;
		$this->repository = new PhoneIdentityRepository( $this->database );
	}

	public function test_unique_claims_are_idempotent_and_conflicts_are_rejected(): void {
		$identity_id = $this->repository->claim_unverified( 10, '+989123456789' );

		$this->assertSame( 1, $identity_id );
		$this->assertSame( 1, $this->repository->claim_unverified( 10, '+989123456789' ) );

		$duplicate_phone = $this->repository->claim_unverified( 11, '+989123456789' );
		$different_phone = $this->repository->claim_unverified( 10, '+989123456788' );

		$this->assertInstanceOf( WP_Error::class, $duplicate_phone );
		$this->assertInstanceOf( WP_Error::class, $different_phone );
		$this->assertSame( 'phone_identity_conflict', $duplicate_phone->get_error_code() );
	}

	public function test_database_unique_constraint_rejects_a_concurrent_phone_claim(): void {
		$this->database->simulate_concurrent_claim = true;

		$result = $this->repository->claim_unverified( 10, '+989123456789' );

		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'phone_identity_conflict', $result->get_error_code() );
		$this->assertSame( 11, $this->repository->find_by_phone( '+989123456789' )->user_id );
	}

	public function test_only_verified_identities_are_returned_for_authentication_lookup(): void {
		$this->repository->claim_unverified( 10, '+989123456789' );

		$this->assertNull( $this->repository->find_verified_by_phone( '+989123456789' ) );
		$this->assertTrue( $this->repository->mark_verified( 10, '+989123456789' ) );

		$identity = $this->repository->find_verified_by_phone( '+989123456789' );

		$this->assertIsObject( $identity );
		$this->assertSame( 10, $identity->user_id );
		$this->assertNotNull( $identity->verified_at );
	}

	public function test_phone_update_resets_verification_and_release_is_idempotent(): void {
		$this->repository->claim_unverified( 10, '+989123456789' );
		$this->repository->mark_verified( 10, '+989123456789' );

		$this->assertTrue( $this->repository->update_phone( 10, '+989123456788' ) );
		$this->assertNull( $this->repository->find_verified_by_phone( '+989123456788' ) );

		$pending = $this->repository->find_by_user( 10 );
		$this->assertSame( '+989123456788', $pending->phone_e164 );
		$this->assertNull( $pending->verified_at );

		$this->assertTrue( $this->repository->release( 10 ) );
		$this->assertTrue( $this->repository->release( 10 ) );
		$this->assertNull( $this->repository->find_by_user( 10 ) );
	}

	public function test_schema_does_not_store_version_when_a_unique_index_is_missing(): void {
		$this->database->missing_phone_index = true;
		$schema = new PhoneIdentitySchema();

		$this->assertFalse( $schema->maybe_upgrade() );
		$this->assertSame( '', get_option( PhoneIdentitySchema::OPTION_NAME, '' ) );
	}

	public function test_schema_installs_once_and_uses_the_active_site_prefix(): void {
		$schema = new PhoneIdentitySchema();

		$this->assertSame( 'wp_melipayamak_otp_phone_identities', $schema->get_table_name() );
		$this->assertTrue( $schema->maybe_upgrade() );
		$this->assertCount( 1, $GLOBALS['otp_test_dbdelta'] );
		$this->assertStringContainsString( 'UNIQUE KEY user_id (user_id)', $GLOBALS['otp_test_dbdelta'][0] );
		$this->assertStringContainsString( 'UNIQUE KEY phone_e164 (phone_e164)', $GLOBALS['otp_test_dbdelta'][0] );
		$this->assertSame( PhoneIdentitySchema::VERSION, get_option( PhoneIdentitySchema::OPTION_NAME ) );

		$this->assertTrue( $schema->maybe_upgrade() );
		$this->assertCount( 1, $GLOBALS['otp_test_dbdelta'] );

		$this->database->prefix = 'wp_3_';
		$this->assertSame( 'wp_3_melipayamak_otp_phone_identities', $schema->get_table_name() );
	}
}
