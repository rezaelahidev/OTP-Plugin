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
				'count'     => 2,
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
				'count'     => 2,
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
