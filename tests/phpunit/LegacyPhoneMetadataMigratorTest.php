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
use Melipayamak\Otp\Phone\PhoneNumberNormalizer;
use PHPUnit\Framework\TestCase;
use WP_Error;

final class FakeLegacyMigrationDatabase {
	public $prefix = 'wp_';
	public $users = 'wp_users';
	public $usermeta = 'wp_usermeta';
	public $writes = 0;
	public $user_ids = array( 1, 2, 3 );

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
		return null;
	}

	public function get_col( string $query ): array {
		return $this->user_ids;
	}

	public function get_blog_prefix(): string {
		return 'wp_';
	}
}

final class LegacyPhoneMetadataMigratorTest extends TestCase {
	/** @var FakeLegacyMigrationDatabase */
	private $database;

	/** @var LegacyPhoneMetadataMigrator */
	private $migrator;

	protected function setUp(): void {
		melipayamak_otp_test_reset_state();
		$this->database  = new FakeLegacyMigrationDatabase();
		$repository     = new PhoneIdentityRepository( $this->database );
		$service       = new PhoneIdentityService( new PhoneNumberNormalizer(), $repository );
		$this->migrator = new LegacyPhoneMetadataMigrator( $service, $repository, $this->database );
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
}
