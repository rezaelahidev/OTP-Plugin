<?php
/**
 * Tests opt-in operational logging and secret redaction.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Tests;

use Melipayamak\Otp\Admin\Settings;
use Melipayamak\Otp\Logging\PrivacySafeLogger;
use Melipayamak\Otp\Logging\LoggingRepository;
use PHPUnit\Framework\TestCase;

final class PrivacySafeLoggerTest extends TestCase {

	protected function setUp(): void {
		melipayamak_otp_test_reset_state();
	}

	public function test_logging_is_disabled_by_default(): void {
		$logger = new PrivacySafeLogger();

		$logger->log(
			'authentication.verification_failed',
			array(
				'component' => 'otp',
				'reason'    => 'invalid_code',
			)
		);

		$this->assertSame( array(), $GLOBALS['otp_test_fired_actions'] );
	}

	public function test_logging_emits_only_allowlisted_operational_context(): void {
		$settings = Settings::defaults();
		$settings['logs']['error_reports_enabled'] = true;
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;
		$logger = new PrivacySafeLogger();

		$logger->log(
			'authentication.verification_failed',
			array(
				'component' => 'otp',
				'reason'    => 'invalid_code',
				'status'    => 400,
				'phone'     => '+989123456789',
				'code'      => '123456',
				'password'  => 'synthetic-password-secret',
				'token'     => 'synthetic-api-token',
				'url'       => 'https://private.example.test/',
			)
		);

		$this->assertCount( 1, $GLOBALS['otp_test_fired_actions'] );
		$this->assertSame( 'melipayamak_otp_log_event', $GLOBALS['otp_test_fired_actions'][0][0] );
		$this->assertSame( 'authentication.verification_failed', $GLOBALS['otp_test_fired_actions'][0][1][0] );
		$this->assertSame(
			array(
				'component' => 'otp',
				'reason'    => 'invalid_code',
				'status'    => 400,
			),
			$GLOBALS['otp_test_fired_actions'][0][1][1]
		);

		$serialized = serialize( $GLOBALS['otp_test_fired_actions'] );
		$this->assertStringNotContainsString( '+989123456789', $serialized );
		$this->assertStringNotContainsString( '123456', $serialized );
		$this->assertStringNotContainsString( 'synthetic-password-secret', $serialized );
		$this->assertStringNotContainsString( 'synthetic-api-token', $serialized );
		$this->assertStringNotContainsString( 'private.example.test', $serialized );
	}

	public function test_event_specific_enum_values_are_enforced(): void {
		$settings = Settings::defaults();
		$settings['logs']['error_reports_enabled'] = true;
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		( new PrivacySafeLogger() )->log(
			'authentication.verification_failed',
			array(
				'component' => 'unexpected_component',
				'reason'    => 'raw-user-input',
				'status'    => 'https://private.example.test/',
				'count'     => 99,
				'batch'     => 4,
				'status'    => 600,
			)
		);

		$this->assertCount( 1, $GLOBALS['otp_test_fired_actions'] );
		$this->assertSame( array(), $GLOBALS['otp_test_fired_actions'][0][1][1] );
	}

	public function test_delivery_metadata_failure_is_an_explicitly_allowlisted_event(): void {
		$settings = Settings::defaults();
		$settings['logs']['error_reports_enabled'] = true;
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		( new PrivacySafeLogger() )->log(
			'authentication.delivery_metadata_failed',
			array(
				'component' => 'otp',
				'reason'    => 'receipt_persistence_failed',
				'receipt'   => 'synthetic-provider-receipt',
			)
		);

		$this->assertSame( 'authentication.delivery_metadata_failed', $GLOBALS['otp_test_fired_actions'][0][1][0] );
		$this->assertSame(
			array( 'component' => 'otp', 'reason' => 'receipt_persistence_failed' ),
			$GLOBALS['otp_test_fired_actions'][0][1][1]
		);
	}

	public function test_database_insert_failure_does_not_interrupt_event_emission(): void {
		$settings = Settings::defaults();
		$settings['logs']['error_reports_enabled'] = true;
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;
		$database = new class() {
			public $prefix = 'wp_';
			public function insert( $table, $data, $formats ) {
				return false;
			}
		};
		$logger = new PrivacySafeLogger( new LoggingRepository( $database ) );

		$logger->log(
			'authentication.delivery_failed',
			array( 'component' => 'otp', 'reason' => 'delivery_rejected' )
		);

		$this->assertCount( 1, $GLOBALS['otp_test_fired_actions'] );
		$this->assertSame( 'authentication.delivery_failed', $GLOBALS['otp_test_fired_actions'][0][1][0] );
	}

	public function test_unknown_event_names_are_discarded(): void {
		$settings = Settings::defaults();
		$settings['logs']['error_reports_enabled'] = true;
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		( new PrivacySafeLogger() )->log(
			'custom.event.with.raw.data',
			array( 'reason' => 'unknown' )
		);

		$this->assertSame( array(), $GLOBALS['otp_test_fired_actions'] );
	}
}
