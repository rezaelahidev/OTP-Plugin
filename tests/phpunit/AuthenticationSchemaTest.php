<?php
/**
 * Tests authentication schema upgrades and internal receipt metadata.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Tests;

use Melipayamak\Otp\Authentication\AuthenticationSchema;
use PHPUnit\Framework\TestCase;

final class AuthenticationSchemaTest extends TestCase {

	public function test_provider_receipt_metadata_uses_the_existing_challenge_table(): void {
		global $wpdb;

		$schema = new AuthenticationSchema();
		update_option( AuthenticationSchema::OPTION_NAME, '1.0.0', false );
		$this->assertTrue( $schema->maybe_upgrade() );

		$table   = $schema->get_table_name();
		$columns = $wpdb->get_col( $wpdb->prepare( 'SHOW COLUMNS FROM %i', $table ), 0 );

		$this->assertSame( $wpdb->prefix . AuthenticationSchema::TABLE_SUFFIX, $table );
		$this->assertContains( 'provider_receipt_id', $columns );
		$this->assertContains( 'delivery_channel', $columns );
		$this->assertSame( AuthenticationSchema::VERSION, get_option( AuthenticationSchema::OPTION_NAME ) );
	}
}
