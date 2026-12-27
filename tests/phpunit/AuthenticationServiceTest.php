<?php
/**
 * Tests authentication lifecycle and identity/session integration.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Tests;

use Melipayamak\Otp\Authentication\AuthenticationService;
use Melipayamak\Otp\Admin\Settings;
use Melipayamak\Otp\Authentication\OtpChallengeRepository;
use Melipayamak\Otp\Authentication\OtpDeliveryGateway;
use Melipayamak\Otp\Authentication\OtpDeliveryResult;
use Melipayamak\Otp\Phone\PhoneIdentityRepository;
use Melipayamak\Otp\Phone\PhoneIdentityService;
use Melipayamak\Otp\Phone\PhoneNumberNormalizer;
use Melipayamak\Otp\Provider\MeliPayamakOtpDeliveryGateway;
use Melipayamak\Otp\Provider\MeliPayamakOtpTransport;
use Melipayamak\Otp\Provider\MeliPayamakProviderConfiguration;
use Melipayamak\Otp\Provider\MeliPayamakRecipientFormatter;
use Melipayamak\Otp\Provider\MeliPayamakTransportResult;
use Melipayamak\Otp\Provider\MeliPayamakVoiceOtpTransport;
use PHPUnit\Framework\TestCase;
use WP_Error;

final class FakeOtpAuthenticationDatabase {
	public $prefix = 'wp_';
	public $insert_id = 0;
	public $identities = array();
	public $challenges = array();

	public function prepare( string $query, ...$arguments ): string {
		$index = 0;
		return preg_replace_callback(
			'/%[ds]/',
			static function ( array $matches ) use ( $arguments, &$index ): string {
				$value = $arguments[ $index++ ];
				return '%d' === $matches[0] ? (string) (int) $value : "'" . addslashes( (string) $value ) . "'";
			},
			$query
		);
	}

	public function insert( string $table, array $data, array $format = array() ) {
		if ( isset( $data['user_id'] ) ) {
			foreach ( $this->identities as $row ) {
				if ( $row->user_id === $data['user_id'] || $row->phone_e164 === $data['phone_e164'] ) {
					return false;
				}
			}
			$data['id'] = ++$this->insert_id;
			$this->identities[] = (object) $data;
			return 1;
		}

		$this->challenges[ $data['id'] ] = (object) $data;
		return 1;
	}

	public function get_row( string $query ) {
		if ( false !== strpos( $query, 'phone_e164 =' ) || false !== strpos( $query, 'user_id =' ) ) {
			$user_id = null;
			$phone = null;
			if ( preg_match( '/user_id = ([0-9]+)/', $query, $matches ) ) {
				$user_id = (int) $matches[1];
			}
			if ( preg_match( "/phone_e164 = '([^']+)'/", $query, $matches ) ) {
				$phone = stripslashes( $matches[1] );
			}
			foreach ( $this->identities as $row ) {
				if ( null !== $user_id && $row->user_id !== $user_id ) continue;
				if ( null !== $phone && $row->phone_e164 !== $phone ) continue;
				if ( false !== strpos( $query, 'verified_at IS NOT NULL' ) && null === $row->verified_at ) continue;
				return clone $row;
			}
			return null;
		}

		if ( preg_match( "/id = '([a-f0-9]{64})'/", $query, $matches ) ) {
			$row = $this->challenges[ $matches[1] ] ?? null;
			if ( ! $row ) return null;
			if ( preg_match( "/phone_hash = '([^']+)'/", $query, $phone_matches ) && $row->phone_hash !== $phone_matches[1] ) return null;
			if ( false !== strpos( $query, 'consumed_at IS NULL' ) && null !== $row->consumed_at ) return null;
			if ( preg_match( "/expires_at > '([^']+)'/", $query, $date_matches ) && $row->expires_at <= $date_matches[1] ) return null;
			return clone $row;
		}
		return null;
	}

	public function update( string $table, array $data, array $where, array $format = array(), array $where_format = array() ) {
		if ( isset( $where['id'], $this->challenges[ $where['id'] ] ) ) {
			foreach ( $data as $key => $value ) {
				$this->challenges[ $where['id'] ]->{$key} = $value;
			}
			return 1;
		}

		foreach ( $this->identities as $row ) {
			$matches = true;
			foreach ( $where as $key => $value ) {
				if ( $row->{$key} !== $value ) $matches = false;
			}
			if ( $matches ) {
				foreach ( $data as $key => $value ) $row->{$key} = $value;
				return 1;
			}
		}
		return 0;
	}

	public function delete( string $table, array $where, array $where_format = array() ) {
		foreach ( $this->identities as $index => $row ) {
			$matches = true;
			foreach ( $where as $key => $value ) {
				if ( $row->{$key} !== $value ) $matches = false;
			}
			if ( $matches ) {
				unset( $this->identities[ $index ] );
				return 1;
			}
		}
		return 0;
	}

	public function get_var( string $query ) {
		if ( false === strpos( $query, 'SELECT COUNT(*)' ) ) return null;
		$field = false !== strpos( $query, 'phone_hash =' ) ? 'phone_hash' : 'ip_hash';
		preg_match( "/{$field} = '([^']+)'/", $query, $hash );
		preg_match( "/created_at >= '([^']+)'/", $query, $date );
		$count = 0;
		foreach ( $this->challenges as $row ) {
			if ( $row->{$field} === $hash[1] && $row->created_at >= $date[1] ) ++$count;
		}
		return $count;
	}

	public function query( string $query ) {
		if ( preg_match( "/DELETE FROM [^ ]+ WHERE id = '([a-f0-9]{64})'/", $query, $matches ) ) {
			unset( $this->challenges[ $matches[1] ] );
			return 1;
		}
		if ( preg_match( "/SET consumed_at = IF\\(attempts >= ([0-9]+), '([^']+)', consumed_at\\), attempts = attempts \\+ 1 WHERE id = '([a-f0-9]{64})'.*attempts < ([0-9]+)/", $query, $matches ) ) {
			$row = $this->challenges[ $matches[3] ] ?? null;
			if ( ! $row || null !== $row->consumed_at || $row->attempts >= (int) $matches[4] ) return 0;
			++$row->attempts;
			if ( $row->attempts > (int) $matches[1] ) $row->consumed_at = $matches[2];
			return 1;
		}
		if ( preg_match( "/SET consumed_at = '([^']+)' WHERE id = '([a-f0-9]{64})'.*expires_at > '([^']+)'/", $query, $matches ) ) {
			$row = $this->challenges[ $matches[2] ] ?? null;
			if ( ! $row || null !== $row->consumed_at || $row->expires_at <= $matches[3] ) return 0;
			$row->consumed_at = $matches[1];
			return 1;
		}
		return 0;
	}
}

final class FakeOtpAuthenticationDelivery implements OtpDeliveryGateway {
	public $code = '';
	public $fail = false;
	public $indeterminate = false;
	public $receipt_id = null;
	public $user_id = null;
	public $channel = null;

	public function is_available( string $channel ): bool {
		return in_array( $channel, array( 'sms', 'voice' ), true );
	}

	public function deliver( string $phone_e164, string $code, bool $is_test = false, ?int $user_id = null, ?string $channel = null ): OtpDeliveryResult {
		$this->channel = $channel;
		$this->user_id = $user_id;
		if ( $this->indeterminate ) return OtpDeliveryResult::indeterminate( 'test_timeout' );
		if ( $this->fail ) return OtpDeliveryResult::rejected( 'delivery_failed' );
		$this->code = $code;
		return OtpDeliveryResult::accepted( $this->receipt_id );
	}
}

final class AuthenticationServiceTest extends TestCase {
	private $database;
	private $repository;
	private $service;
	private $delivery;

	protected function setUp(): void {
		melipayamak_otp_test_reset_state();
		$this->database = new FakeOtpAuthenticationDatabase();
		$GLOBALS['wpdb'] = $this->database;
		$this->repository = new PhoneIdentityRepository( $this->database );
		$identity_service = new PhoneIdentityService( new PhoneNumberNormalizer(), $this->repository );
		$this->delivery = new FakeOtpAuthenticationDelivery();
		$settings = Settings::defaults();
		$settings['delivery']['channels']['sms']['enabled'] = true;
		$settings['delivery']['default_channel'] = 'sms';
		$this->set_auth_settings( $settings );
		$this->service = new AuthenticationService( $identity_service, new OtpChallengeRepository( $this->database ), $this->delivery );
	}

	private function set_auth_settings( array $settings ): void {
		if ( empty( $settings['delivery']['default_channel'] ) ) {
			$settings['delivery']['channels']['sms']['enabled'] = true;
			$settings['delivery']['default_channel'] = 'sms';
		}
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;
	}

	private function add_verified_user( int $user_id, string $phone, string $password ): void {
		$this->repository->claim_unverified( $user_id, $phone );
		$this->repository->mark_verified( $user_id, $phone );
		$GLOBALS['otp_test_users'][ $user_id ] = (object) array(
			'ID' => $user_id,
			'user_login' => 'user_' . $user_id,
			'user_pass' => password_hash( $password, PASSWORD_DEFAULT ),
		);
	}

	public function test_omitted_channel_resolves_to_the_configured_default(): void {
		$result = $this->service->request_otp( '09123456789', '192.0.2.49' );

		$this->assertIsArray( $result );
		$this->assertSame( 'sms', $result['channel'] );
		$this->assertSame( 'sms', $this->database->challenges[ $result['challenge_id'] ]->delivery_channel );
		$this->assertSame( 'sms', $this->delivery->channel );
	}

	public function test_omitted_channel_resolves_to_voice_when_voice_is_the_configured_default(): void {
		$settings = Settings::defaults();
		$settings['delivery']['channels']['voice']['enabled'] = true;
		$settings['delivery']['default_channel'] = 'voice';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$result = $this->service->request_otp( '09123456789', '192.0.2.46' );

		$this->assertIsArray( $result );
		$this->assertSame( 'voice', $result['channel'] );
		$this->assertSame( 'voice', $this->database->challenges[ $result['challenge_id'] ]->delivery_channel );
		$this->assertSame( 'voice', $this->delivery->channel );
	}

	public function test_unknown_provider_transport_is_rejected_as_a_visitor_channel(): void {
		$result = $this->service->request_otp( '09123456789', '192.0.2.48', 'login', 'smart' );

		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'otp_delivery_unavailable', $result->get_error_code() );
		$this->assertSame( array(), $this->database->challenges );
		$this->assertSame( '', $this->delivery->code );
	}

	public function test_explicit_sms_channel_is_persisted_and_dispatched(): void {
		$result = $this->service->request_otp( '09123456789', '192.0.2.47', 'login', 'sms' );

		$this->assertIsArray( $result );
		$this->assertSame( 'sms', $result['channel'] );
		$this->assertSame( 'sms', $this->database->challenges[ $result['challenge_id'] ]->delivery_channel );
		$this->assertSame( 'sms', $this->delivery->channel );
	}

	public function test_explicit_disabled_channel_is_rejected_before_delivery(): void {
		$result = $this->service->request_otp( '09123456789', '192.0.2.50', 'login', 'voice' );

		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'otp_delivery_unavailable', $result->get_error_code() );
		$this->assertSame( array(), $this->database->challenges );
		$this->assertSame( '', $this->delivery->code );
	}

	public function test_voice_channel_is_persisted_and_used_for_challenge_bound_resend(): void {
		$settings = Settings::defaults();
		$settings['delivery']['channels']['voice']['enabled'] = true;
		$settings['delivery']['default_channel'] = 'voice';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$first = $this->service->request_otp( '09123456789', '192.0.2.51', 'login', 'voice' );
		$this->assertIsArray( $first );
		$this->assertSame( 'voice', $first['channel'] );
		$this->assertSame( 'voice', $this->database->challenges[ $first['challenge_id'] ]->delivery_channel );
		$this->assertSame( 'voice', $this->delivery->channel );

		$row = $this->database->challenges[ $first['challenge_id'] ];
		$row->created_at = gmdate( 'Y-m-d H:i:s', time() - 300 );
		$row->resend_after = gmdate( 'Y-m-d H:i:s', time() - 1 );

		$mismatch = $this->service->request_otp( '09123456789', '192.0.2.51', 'login', 'sms', $first['challenge_id'] );
		$this->assertInstanceOf( WP_Error::class, $mismatch );
		$this->assertSame( 'authentication_failed', $mismatch->get_error_code() );

		// A changed site default must not change an already-issued challenge's channel.
		$settings['delivery']['channels']['sms']['enabled'] = true;
		$settings['delivery']['default_channel'] = 'sms';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$resend = $this->service->request_otp( '09123456789', '192.0.2.51', 'login', null, $first['challenge_id'] );
		$this->assertIsArray( $resend );
		$this->assertSame( 'voice', $resend['channel'] );
		$this->assertSame( 'voice', $this->database->challenges[ $resend['challenge_id'] ]->delivery_channel );
		$this->assertNotNull( $this->database->challenges[ $first['challenge_id'] ]->consumed_at );
	}

	public function test_provider_receipt_is_persisted_as_internal_challenge_metadata(): void {
		$this->delivery->receipt_id = '5084123456789012345';

		$challenge = $this->service->request_otp( '09123456789', '192.0.2.8' );

		$this->assertSame(
			'5084123456789012345',
			$this->database->challenges[ $challenge['challenge_id'] ]->provider_receipt_id
		);
		$this->assertArrayNotHasKey( 'provider_receipt_id', $challenge );
		$this->assertArrayNotHasKey( 'receipt_id', $challenge );
	}

	public function test_indeterminate_delivery_invalidates_challenge_and_returns_generic_error(): void {
		$this->delivery->indeterminate = true;

		$result = $this->service->request_otp( '09123456789', '192.0.2.9' );

		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'otp_delivery_unavailable', $result->get_error_code() );
		$this->assertSame( array(), $this->database->challenges );
		$this->assertStringNotContainsString( 'test_timeout', $result->get_error_message() );
	}

	public function test_rejected_delivery_invalidates_challenge_and_returns_generic_error(): void {
		$this->delivery->fail = true;

		$result = $this->service->request_otp( '09123456789', '192.0.2.12' );

		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'otp_delivery_unavailable', $result->get_error_code() );
		$this->assertSame( 503, $result->get_error_data()['status'] );
		$this->assertSame( array(), $this->database->challenges );
		$this->assertStringNotContainsString( 'delivery_failed', $result->get_error_message() );
	}

	public function test_otp_login_requires_a_verified_identity_and_sets_a_wordpress_session(): void {
		$this->add_verified_user( 15, '+989123456789', 'strong-password-123' );
		$challenge = $this->service->request_otp( '09123456789', '192.0.2.10' );
		$this->assertSame( 15, $this->delivery->user_id );
		$result = $this->service->verify_otp( '09123456789', $challenge['challenge_id'], $this->delivery->code, '192.0.2.10' );
		$this->assertSame( array( 'authenticated' => true ), $result );
		$this->assertSame( 15, $GLOBALS['otp_test_auth_cookie'][0] );
		$this->assertNotNull( $this->database->challenges[ $challenge['challenge_id'] ]->consumed_at );
	}

	public function test_otp_registration_creates_a_verified_identity_and_uses_wordpress_password_storage(): void {
		$challenge = $this->service->request_otp( '09123456788', '192.0.2.11', 'registration' );
		$result = $this->service->verify_otp( '09123456788', $challenge['challenge_id'], $this->delivery->code, '192.0.2.11', 'another-strong-password' );
		$this->assertSame( array( 'authenticated' => true ), $result );
		$this->assertCount( 1, $this->database->identities );
		$identity = reset( $this->database->identities );
		$this->assertSame( '+989123456788', $identity->phone_e164 );
		$this->assertNotNull( $identity->verified_at );
		$user = get_user_by( 'id', $identity->user_id );
		$this->assertNotSame( 'another-strong-password', $user->user_pass );
		$this->assertTrue( wp_check_password( 'another-strong-password', $user->user_pass, $user->ID ) );
	}

	public function test_password_recovery_is_available_in_password_mode_and_uses_the_configured_default_channel(): void {
		$this->add_verified_user( 25, '+989123456785', 'old-password-123' );
		$settings = Settings::defaults();
		$settings['login_register']['verification_mode'] = 'password';
		$settings['delivery']['channels']['voice']['enabled'] = true;
		$settings['delivery']['default_channel'] = 'voice';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$result = $this->service->request_otp( '09123456785', '192.0.2.25', 'password_reset' );

		$this->assertIsArray( $result );
		$this->assertTrue( $result['accepted'] );
		$this->assertSame( 'voice', $result['channel'] );
		$this->assertSame( 'password_reset', $this->database->challenges[ $result['challenge_id'] ]->purpose );
		$this->assertSame( 'voice', $this->delivery->channel );
		$this->assertNotSame( '', $this->delivery->code );
	}

	public function test_password_recovery_is_independent_of_every_login_verification_mode(): void {
		foreach ( array( 'otp', 'password', 'both' ) as $index => $mode ) {
			$user_id = 40 + $index;
			$phone = '+98912345677' . $index;
			$this->add_verified_user( $user_id, $phone, 'old-password-123' );

			$settings = Settings::defaults();
			$settings['login_register']['verification_mode'] = $mode;
			$settings['delivery']['channels']['sms']['enabled'] = true;
			$settings['delivery']['default_channel'] = 'sms';
			$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

			$result = $this->service->request_otp( $phone, '192.0.2.' . ( 40 + $index ), 'password_reset' );

			$this->assertIsArray( $result, $mode );
			$this->assertTrue( $result['accepted'], $mode );
			$this->assertSame( 'password_reset', $this->database->challenges[ $result['challenge_id'] ]->purpose, $mode );
		}
	}

	public function test_password_recovery_resend_keeps_the_original_default_channel(): void {
		$this->add_verified_user( 28, '+989123456782', 'old-password-123' );
		$settings = Settings::defaults();
		$settings['login_register']['verification_mode'] = 'password';
		$settings['delivery']['channels']['voice']['enabled'] = true;
		$settings['delivery']['default_channel'] = 'voice';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$first = $this->service->request_otp( '09123456782', '192.0.2.30', 'password_reset' );
		$this->assertIsArray( $first );
		$this->database->challenges[ $first['challenge_id'] ]->resend_after = gmdate( 'Y-m-d H:i:s', time() - 1 );

		$settings['delivery']['channels']['sms']['enabled'] = true;
		$settings['delivery']['default_channel'] = 'sms';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$resend = $this->service->request_otp( '09123456782', '192.0.2.30', 'password_reset', null, $first['challenge_id'] );

		$this->assertIsArray( $resend );
		$this->assertSame( 'voice', $resend['channel'] );
		$this->assertSame( 'voice', $this->database->challenges[ $resend['challenge_id'] ]->delivery_channel );
		$this->assertNotNull( $this->database->challenges[ $first['challenge_id'] ]->consumed_at );
	}

	public function test_invalid_recovery_code_does_not_change_password(): void {
		$this->add_verified_user( 29, '+989123456781', 'old-password-123' );
		$settings = Settings::defaults();
		$settings['login_register']['verification_mode'] = 'password';
		$settings['delivery']['channels']['sms']['enabled'] = true;
		$settings['delivery']['default_channel'] = 'sms';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;
		$challenge = $this->service->request_otp( '09123456781', '192.0.2.31', 'password_reset' );

		$result = $this->service->reset_password(
			'09123456781',
			$challenge['challenge_id'],
			'000000',
			'new-secure-password-456'
		);

		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'authentication_failed', $result->get_error_code() );
		$user = get_user_by( 'id', 29 );
		$this->assertTrue( wp_check_password( 'old-password-123', $user->user_pass, 29 ) );
		$this->assertSame( 1, $this->database->challenges[ $challenge['challenge_id'] ]->attempts );
	}

	public function test_password_recovery_rejects_a_visitor_selected_channel(): void {
		$settings = Settings::defaults();
		$settings['login_register']['verification_mode'] = 'password';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$result = $this->service->request_otp( '09123456785', '192.0.2.26', 'password_reset', 'sms' );

		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'authentication_failed', $result->get_error_code() );
		$this->assertSame( array(), $this->database->challenges );
		$this->assertSame( '', $this->delivery->code );
	}

	public function test_unknown_password_recovery_identity_receives_a_non_deliverable_challenge(): void {
		$settings = Settings::defaults();
		$settings['login_register']['verification_mode'] = 'password';
		$settings['delivery']['channels']['sms']['enabled'] = true;
		$settings['delivery']['default_channel'] = 'sms';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$result = $this->service->request_otp( '09123456785', '192.0.2.27', 'password_reset' );

		$this->assertIsArray( $result );
		$this->assertTrue( $result['accepted'] );
		$this->assertSame( 'password_reset', $this->database->challenges[ $result['challenge_id'] ]->purpose );
		$this->assertSame( '', $this->delivery->code );
	}

	public function test_known_and_unknown_recovery_requests_have_the_same_accepted_response_shape(): void {
		$this->add_verified_user( 34, '+989123456776', 'old-password-123' );
		$settings = Settings::defaults();
		$settings['delivery']['channels']['sms']['enabled'] = true;
		$settings['delivery']['default_channel'] = 'sms';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$known = $this->service->request_otp( '09123456776', '192.0.2.34', 'password_reset' );
		$delivered_code = $this->delivery->code;
		$unknown = $this->service->request_otp( '09123456775', '192.0.2.35', 'password_reset' );

		$this->assertIsArray( $known );
		$this->assertIsArray( $unknown );
		$this->assertSame( array_keys( $known ), array_keys( $unknown ) );
		$this->assertTrue( $known['accepted'] );
		$this->assertTrue( $unknown['accepted'] );
		$this->assertSame( $delivered_code, $this->delivery->code );
	}

	public function test_indeterminate_recovery_delivery_keeps_the_challenge_usable_without_disclosing_identity(): void {
		$this->add_verified_user( 38, '+989123456771', 'old-password-123' );
		$settings = Settings::defaults();
		$settings['delivery']['channels']['sms']['enabled'] = true;
		$settings['delivery']['default_channel'] = 'sms';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;
		$this->delivery->indeterminate = true;

		$known = $this->service->request_otp( '09123456771', '192.0.2.39', 'password_reset' );
		$unknown = $this->service->request_otp( '09123456770', '192.0.2.43', 'password_reset' );

		$this->assertIsArray( $known );
		$this->assertIsArray( $unknown );
		$this->assertSame( array_keys( $known ), array_keys( $unknown ) );
		$this->assertTrue( $known['accepted'] );
		$this->assertTrue( $unknown['accepted'] );
		$this->assertNotNull( $this->database->challenges[ $known['challenge_id'] ]->code_hash );
		$this->assertSame( '', $this->delivery->code );
	}

	public function test_password_recovery_delivery_failure_does_not_disclose_account_existence(): void {
		$this->add_verified_user( 37, '+989123456773', 'old-password-123' );
		$settings = Settings::defaults();
		$settings['delivery']['channels']['sms']['enabled'] = true;
		$settings['delivery']['default_channel'] = 'sms';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;
		$this->delivery->fail = true;

		$known = $this->service->request_otp( '09123456773', '192.0.2.37', 'password_reset' );
		$unknown = $this->service->request_otp( '09123456772', '192.0.2.38', 'password_reset' );

		$this->assertIsArray( $known );
		$this->assertIsArray( $unknown );
		$this->assertSame( array_keys( $known ), array_keys( $unknown ) );
		$this->assertTrue( $known['accepted'] );
		$this->assertTrue( $unknown['accepted'] );
		$this->assertSame( 'password_reset', $this->database->challenges[ $known['challenge_id'] ]->purpose );
		$this->assertSame( 'password_reset', $this->database->challenges[ $unknown['challenge_id'] ]->purpose );
		$this->assertSame( '', $this->delivery->code );
	}

	public function test_recovery_challenge_resets_password_without_authenticating_the_user(): void {
		$this->add_verified_user( 26, '+989123456784', 'old-password-123' );
		$settings = Settings::defaults();
		$settings['login_register']['verification_mode'] = 'password';
		$settings['delivery']['channels']['sms']['enabled'] = true;
		$settings['delivery']['default_channel'] = 'sms';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$challenge = $this->service->request_otp( '09123456784', '192.0.2.28', 'password_reset' );
		$this->assertIsArray( $challenge );

		$ordinary_verification = $this->service->verify_otp(
			'09123456784',
			$challenge['challenge_id'],
			$this->delivery->code,
			'192.0.2.28'
		);
		$this->assertInstanceOf( WP_Error::class, $ordinary_verification );
		$this->assertNull( $this->database->challenges[ $challenge['challenge_id'] ]->consumed_at );

		$result = $this->service->reset_password(
			'09123456784',
			$challenge['challenge_id'],
			$this->delivery->code,
			'new-secure-password-456'
		);

		$this->assertSame( array( 'reset' => true ), $result );
		$user = get_user_by( 'id', 26 );
		$this->assertTrue( wp_check_password( 'new-secure-password-456', $user->user_pass, 26 ) );
		$this->assertNotNull( $this->database->challenges[ $challenge['challenge_id'] ]->consumed_at );
		$this->assertEmpty( $GLOBALS['otp_test_auth_cookie'] ?? array() );
		$this->assertSame( 0, (int) ( $GLOBALS['otp_test_current_user'] ?? 0 ) );
		$this->assertTrue( $GLOBALS['otp_test_destroyed_sessions'][26] ?? false );

		$login = $this->service->password_login( '09123456784', 'new-secure-password-456', '192.0.2.28' );
		$this->assertSame( array( 'authenticated' => true ), $login );
	}

	public function test_password_recovery_rejects_a_password_below_the_server_minimum(): void {
		$this->add_verified_user( 35, '+989123456774', 'old-password-123' );
		$settings = Settings::defaults();
		$settings['delivery']['channels']['sms']['enabled'] = true;
		$settings['delivery']['default_channel'] = 'sms';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;
		$challenge = $this->service->request_otp( '09123456774', '192.0.2.36', 'password_reset' );

		$result = $this->service->reset_password(
			'09123456774',
			$challenge['challenge_id'],
			$this->delivery->code,
			'short-pass'
		);

		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'authentication_failed', $result->get_error_code() );
		$this->assertNull( $this->database->challenges[ $challenge['challenge_id'] ]->consumed_at );
		$this->assertSame( 0, $this->database->challenges[ $challenge['challenge_id'] ]->attempts );
		$user = get_user_by( 'id', 35 );
		$this->assertTrue( wp_check_password( 'old-password-123', $user->user_pass, 35 ) );
	}

	public function test_expired_password_recovery_challenge_cannot_reset_password(): void {
		$this->add_verified_user( 31, '+989123456780', 'old-password-123' );
		$settings = Settings::defaults();
		$settings['delivery']['channels']['sms']['enabled'] = true;
		$settings['delivery']['default_channel'] = 'sms';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;
		$challenge = $this->service->request_otp( '09123456780', '192.0.2.32', 'password_reset' );
		$this->database->challenges[ $challenge['challenge_id'] ]->expires_at = gmdate( 'Y-m-d H:i:s', time() - 1 );

		$result = $this->service->reset_password(
			'09123456780',
			$challenge['challenge_id'],
			$this->delivery->code,
			'new-secure-password-789'
		);

		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'authentication_failed', $result->get_error_code() );
		$user = get_user_by( 'id', 31 );
		$this->assertTrue( wp_check_password( 'old-password-123', $user->user_pass, 31 ) );
	}

	public function test_password_recovery_challenge_cannot_be_replayed(): void {
		$this->add_verified_user( 32, '+989123456779', 'old-password-123' );
		$settings = Settings::defaults();
		$settings['delivery']['channels']['sms']['enabled'] = true;
		$settings['delivery']['default_channel'] = 'sms';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;
		$challenge = $this->service->request_otp( '09123456779', '192.0.2.33', 'password_reset' );

		$first = $this->service->reset_password(
			'09123456779',
			$challenge['challenge_id'],
			$this->delivery->code,
			'new-secure-password-789'
		);
		$replay = $this->service->reset_password(
			'09123456779',
			$challenge['challenge_id'],
			$this->delivery->code,
			'another-secure-password-789'
		);

		$this->assertSame( array( 'reset' => true ), $first );
		$this->assertInstanceOf( WP_Error::class, $replay );
		$this->assertSame( 'authentication_failed', $replay->get_error_code() );
		$user = get_user_by( 'id', 32 );
		$this->assertTrue( wp_check_password( 'new-secure-password-789', $user->user_pass, 32 ) );
	}

	public function test_login_challenge_cannot_authorize_password_reset(): void {
		$this->add_verified_user( 27, '+989123456783', 'old-password-123' );
		$challenge = $this->service->request_otp( '09123456783', '192.0.2.29', 'login' );

		$result = $this->service->reset_password(
			'09123456783',
			$challenge['challenge_id'],
			$this->delivery->code,
			'new-secure-password-456'
		);

		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'authentication_failed', $result->get_error_code() );
		$user = get_user_by( 'id', 27 );
		$this->assertTrue( wp_check_password( 'old-password-123', $user->user_pass, 27 ) );
	}

	public function test_password_login_only_works_with_verified_identity_and_enabled_mode(): void {
		$this->add_verified_user( 20, '+989123456787', 'strong-password-123' );
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = array(
			'login_register' => array( 'verification_mode' => 'both', 'registration_enabled' => true ),
		);
		$result = $this->service->password_login( '09123456787', 'strong-password-123', '192.0.2.12' );
		$this->assertSame( array( 'authenticated' => true ), $result );
		$this->assertSame( 20, $GLOBALS['otp_test_current_user'] );
	}

	public function test_registration_custom_fields_are_validated_and_saved_as_user_meta(): void {
		$settings = Settings::defaults();
		$settings['advanced']['custom_fields'] = array(
			array( 'label' => 'Display name', 'key' => 'display_name', 'type' => 'text', 'required' => true, 'options' => array() ),
			array( 'label' => 'Additional phone', 'key' => 'contact_phone', 'type' => 'phone', 'required' => false, 'options' => array() ),
			array( 'label' => 'Email address', 'key' => 'contact_email', 'type' => 'email', 'required' => true, 'options' => array() ),
			array( 'label' => 'Plan', 'key' => 'plan', 'type' => 'select', 'required' => true, 'options' => array( 'Basic', 'Pro' ) ),
			array( 'label' => 'Terms', 'key' => 'accept_terms', 'type' => 'checkbox', 'required' => true, 'options' => array() ),
		);
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$challenge = $this->service->request_otp( '09123456786', '192.0.2.20', 'registration' );
		$result = $this->service->verify_otp(
			'09123456786',
			$challenge['challenge_id'],
			$this->delivery->code,
			'192.0.2.20',
			'',
			array(
				'display_name' => '<b>Example User</b>',
				'contact_phone' => '09123456780',
				'contact_email' => 'user@example.test',
				'plan' => 'Pro',
				'accept_terms' => true,
			)
		);

		$this->assertSame( array( 'authenticated' => true ), $result );
		$this->assertSame( array( 'Example User' ), $GLOBALS['otp_test_user_meta'][101]['melipayamak_otp_field_display_name'] );
		$this->assertSame( array( '+989123456780' ), $GLOBALS['otp_test_user_meta'][101]['melipayamak_otp_field_contact_phone'] );
		$this->assertSame( array( 'user@example.test' ), $GLOBALS['otp_test_user_meta'][101]['melipayamak_otp_field_contact_email'] );
		$this->assertSame( array( 'Pro' ), $GLOBALS['otp_test_user_meta'][101]['melipayamak_otp_field_plan'] );
		$this->assertSame( array( true ), $GLOBALS['otp_test_user_meta'][101]['melipayamak_otp_field_accept_terms'] );
	}

	public function test_invalid_registration_custom_field_is_rejected_before_challenge_consumption(): void {
		$settings = Settings::defaults();
		$settings['advanced']['custom_fields'] = array(
			array( 'label' => 'Plan', 'key' => 'plan', 'type' => 'select', 'required' => true, 'options' => array( 'Basic', 'Pro' ) ),
		);
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$challenge = $this->service->request_otp( '09123456785', '192.0.2.21', 'registration' );
		$result = $this->service->verify_otp(
			'09123456785',
			$challenge['challenge_id'],
			$this->delivery->code,
			'192.0.2.21',
			'',
			array( 'plan' => 'Administrator' )
		);

		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'registration_field_invalid', $result->get_error_code() );
		$this->assertSame( 400, $result->get_error_data()['status'] );
		$this->assertSame( 'custom_fields.plan', $result->get_error_data()['field'] );
		$this->assertStringNotContainsString( 'Administrator', $result->get_error_message() );
		$this->assertNull( $this->database->challenges[ $challenge['challenge_id'] ]->consumed_at );
		$this->assertArrayNotHasKey( 101, $GLOBALS['otp_test_users'] );
	}


	public function test_login_otp_cannot_bypass_required_registration_custom_fields(): void {
		$settings = Settings::defaults();
		$settings['advanced']['custom_fields'] = array(
			array( 'label' => 'Display name', 'key' => 'display_name', 'type' => 'text', 'required' => true, 'options' => array() ),
		);
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$challenge = $this->service->request_otp( '09123456784', '192.0.2.22', 'login' );
		$this->assertSame( '', $this->delivery->code );

		$id        = str_repeat( 'a', 64 );
		$code      = '123456';
		$phone     = '+989123456784';
		$now       = time();
		$challenge_repository = new OtpChallengeRepository( $this->database );
		$challenge_repository->create(
			array(
				'id'           => $id,
				'phone_hash'   => hash_hmac( 'sha256', $phone, wp_salt( 'auth' ) ),
				'code_hash'    => hash_hmac( 'sha256', $id . ':' . $code, wp_salt( 'secure_auth' ) ),
				'purpose'      => 'login',
				'ip_hash'      => hash_hmac( 'sha256', '192.0.2.22', wp_salt( 'auth' ) ),
				'attempts'     => 0,
				'expires_at'   => gmdate( 'Y-m-d H:i:s', $now + 300 ),
				'resend_after' => gmdate( 'Y-m-d H:i:s', $now + 60 ),
				'consumed_at'  => null,
				'created_at'   => gmdate( 'Y-m-d H:i:s', $now ),
				'provider_receipt_id' => null,
				'delivery_channel' => 'sms',
			)
		);

		$result = $this->service->verify_otp( '09123456784', $id, $code, '192.0.2.22' );

		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'authentication_failed', $result->get_error_code() );
		$this->assertArrayNotHasKey( 101, $GLOBALS['otp_test_users'] );
	}


	public function test_required_text_field_is_rechecked_after_sanitization(): void {
		$settings = Settings::defaults();
		$settings['advanced']['custom_fields'] = array(
			array( 'label' => 'Display name', 'key' => 'display_name', 'type' => 'text', 'required' => true, 'options' => array() ),
		);
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$challenge = $this->service->request_otp( '09123456783', '192.0.2.23', 'registration' );
		$result = $this->service->verify_otp(
			'09123456783',
			$challenge['challenge_id'],
			$this->delivery->code,
			'192.0.2.23',
			'',
			array( 'display_name' => '<script></script>' )
		);

		$this->assertInstanceOf( WP_Error::class, $result );
		$this->assertSame( 'registration_field_invalid', $result->get_error_code() );
		$this->assertSame( 'custom_fields.display_name', $result->get_error_data()['field'] );
		$this->assertNull( $this->database->challenges[ $challenge['challenge_id'] ]->consumed_at );
	}


	public function test_generic_authentication_failures_preserve_machine_contract_without_disclosing_sensitive_values(): void {
		$phone = '09123456789';
		$code  = '654321';

		$invalid_phone = $this->service->request_otp( 'not-a-phone-number', '192.0.2.41' );
		$invalid_challenge = $this->service->verify_otp( $phone, 'invalid-challenge-id', $code, '192.0.2.41' );

		$this->assertInstanceOf( WP_Error::class, $invalid_phone );
		$this->assertInstanceOf( WP_Error::class, $invalid_challenge );
		$this->assertSame( 'authentication_failed', $invalid_phone->get_error_code() );
		$this->assertSame( 'authentication_failed', $invalid_challenge->get_error_code() );
		$this->assertSame( 400, $invalid_phone->get_error_data()['status'] );
		$this->assertSame( 400, $invalid_challenge->get_error_data()['status'] );
		$this->assertSame( $invalid_phone->get_error_message(), $invalid_challenge->get_error_message() );
		$this->assertStringNotContainsString( $phone, $invalid_phone->get_error_message() );
		$this->assertStringNotContainsString( $code, $invalid_challenge->get_error_message() );
	}

	public function test_expired_challenges_and_replayed_codes_are_rejected(): void {
		$this->add_verified_user( 31, '+989123456781', 'strong-password-123' );
		$expired = $this->service->request_otp( '09123456781', '192.0.2.31' );
		$this->database->challenges[ $expired['challenge_id'] ]->expires_at = gmdate( 'Y-m-d H:i:s', time() - 1 );

		$expired_result = $this->service->verify_otp(
			'09123456781',
			$expired['challenge_id'],
			$this->delivery->code,
			'192.0.2.31'
		);

		$this->assertInstanceOf( WP_Error::class, $expired_result );
		$this->assertSame( 'authentication_failed', $expired_result->get_error_code() );

		$this->add_verified_user( 32, '+989123456782', 'strong-password-123' );
		$active = $this->service->request_otp( '09123456782', '192.0.2.32' );
		$code   = $this->delivery->code;
		$first  = $this->service->verify_otp( '09123456782', $active['challenge_id'], $code, '192.0.2.32' );
		$replay = $this->service->verify_otp( '09123456782', $active['challenge_id'], $code, '192.0.2.32' );

		$this->assertSame( array( 'authenticated' => true ), $first );
		$this->assertInstanceOf( WP_Error::class, $replay );
		$this->assertSame( 'authentication_failed', $replay->get_error_code() );
	}

	public function test_failed_otp_attempt_limit_consumes_the_challenge(): void {
		$this->add_verified_user( 33, '+989123456783', 'strong-password-123' );
		$settings = Settings::defaults();
		$settings['login_register']['max_failed_attempts'] = 2;
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$challenge = $this->service->request_otp( '09123456783', '192.0.2.33' );
		$id        = $challenge['challenge_id'];

		$first_failure = $this->service->verify_otp( '09123456783', $id, '000000', '192.0.2.33' );
		$this->assertInstanceOf( WP_Error::class, $first_failure );
		$this->assertSame( 1, $this->database->challenges[ $id ]->attempts );
		$this->assertNull( $this->database->challenges[ $id ]->consumed_at );

		$second_failure = $this->service->verify_otp( '09123456783', $id, '000000', '192.0.2.33' );
		$this->assertInstanceOf( WP_Error::class, $second_failure );
		$this->assertSame( 2, $this->database->challenges[ $id ]->attempts );
		$this->assertNotNull( $this->database->challenges[ $id ]->consumed_at );

		$after_limit = $this->service->verify_otp( '09123456783', $id, $this->delivery->code, '192.0.2.33' );
		$this->assertInstanceOf( WP_Error::class, $after_limit );
		$this->assertSame( 'authentication_failed', $after_limit->get_error_code() );
	}

	public function test_otp_request_response_shape_does_not_disclose_account_existence(): void {
		$this->add_verified_user( 34, '+989123456784', 'strong-password-123' );

		$existing = $this->service->request_otp( '09123456784', '192.0.2.34', 'login' );
		$unknown  = $this->service->request_otp( '09123456785', '192.0.2.35', 'login' );

		$this->assertTrue( $existing['accepted'] );
		$this->assertTrue( $unknown['accepted'] );
		$existing_keys = array_keys( $existing );
		$unknown_keys  = array_keys( $unknown );
		sort( $existing_keys );
		sort( $unknown_keys );
		$this->assertSame( $existing_keys, $unknown_keys );
		$this->assertArrayHasKey( 'challenge_id', $existing );
		$this->assertArrayHasKey( 'challenge_id', $unknown );
	}

	public function test_disabling_registration_does_not_disable_existing_account_login(): void {
		$this->add_verified_user( 35, '+989123456786', 'strong-password-123' );
		$settings = Settings::defaults();
		$settings['login_register']['verification_mode'] = 'both';
		$settings['login_register']['registration_enabled'] = false;
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$registration = $this->service->request_otp( '09123456787', '192.0.2.36', 'registration' );
		$login        = $this->service->password_login( '09123456786', 'strong-password-123', '192.0.2.36' );

		$this->assertInstanceOf( WP_Error::class, $registration );
		$this->assertSame( 'authentication_failed', $registration->get_error_code() );
		$this->assertSame( array( 'authenticated' => true ), $login );
	}


	public function test_otp_requests_are_rate_limited_per_ip(): void {
		for ( $index = 0; $index < 20; $index++ ) {
			$phone  = sprintf( '09123456%03d', $index );
			$result = $this->service->request_otp( $phone, '192.0.2.40', 'login' );
			$this->assertTrue( $result['accepted'] );
		}

		$blocked = $this->service->request_otp( '09123456020', '192.0.2.40', 'login' );

		$this->assertInstanceOf( WP_Error::class, $blocked );
		$this->assertSame( 'otp_rate_limited', $blocked->get_error_code() );
		$this->assertSame( 429, $blocked->get_error_data()['status'] );
	}

	public function test_every_sender_mode_uses_the_same_delivery_path_for_login_and_registration(): void {
		$mode_operations = array(
			'default'  => array( 'configuration' => 'direct_otp', 'operation' => 'direct' ),
			'specific' => array( 'configuration' => 'custom_sms', 'operation' => 'custom' ),
			'service'  => array( 'configuration' => 'pattern', 'operation' => 'pattern' ),
			'smart'    => array( 'configuration' => 'smart', 'operation' => 'smart' ),
			'voice'    => array( 'configuration' => 'voice', 'operation' => 'voice' ),
		);

		$index = 0;
		foreach ( $mode_operations as $mode => $expected ) {
			++$index;
			$settings = Settings::defaults();
			$settings['credentials'] = array(
				'auth_model'        => 'legacy_webservice',
				'legacy_webservice' => array(
					'username' => 'fixture-user',
					'password' => 'fixture-api-key',
				),
			);
			$settings['otp']['sender_mode'] = $mode;
			$settings['otp']['sender_line'] = '50004001';
			if ( 'voice' === $mode ) {
				$settings['otp']['sender_mode'] = 'unconfigured';
				$settings['delivery']['channels']['sms']['enabled'] = false;
				$settings['delivery']['channels']['voice']['enabled'] = true;
				$settings['delivery']['default_channel'] = 'voice';
			} else {
				$settings['delivery']['channels']['sms']['enabled'] = true;
				$settings['delivery']['default_channel'] = 'sms';
			}

			if ( 'specific' === $mode ) {
				$settings['otp']['custom_message'] = 'Your login code is {{otp}}.';
			} elseif ( 'service' === $mode ) {
				$settings['provider']['pattern_body_id'] = 321;
				$settings['provider']['pattern_variables'] = array(
					array( 'parts' => array( array( 'type' => 'otp', 'value' => '' ) ) ),
				);
			} elseif ( 'smart' === $mode ) {
				$settings['otp']['smart_backup_lines'] = array( '50004001', '50004002', '50004003' );
			}

			$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;
			$configuration = MeliPayamakProviderConfiguration::from_settings( get_option( 'melipayamak_otp_settings' ), 'voice' === $mode ? 'voice' : 'sms' );
			$this->assertInstanceOf( MeliPayamakProviderConfiguration::class, $configuration, $mode );
			$this->assertSame( $expected['configuration'], $configuration->mode(), $mode );

			$transport = new FakeUnifiedSenderProviderTransport();
			$gateway = new MeliPayamakOtpDeliveryGateway(
				$configuration,
				$transport,
				new MeliPayamakRecipientFormatter(),
				null,
				$transport
			);
			$service = new AuthenticationService(
				new PhoneIdentityService( new PhoneNumberNormalizer(), $this->repository ),
				new OtpChallengeRepository( $this->database ),
				$gateway
			);

			$login_phone = sprintf( '09123456%03d', 700 + ( $index * 2 ) - 1 );
			$registration_phone = sprintf( '09123456%03d', 700 + ( $index * 2 ) );
			$login_e164 = '+98' . substr( $login_phone, 1 );
			$this->repository->claim_unverified( 100 + $index, $login_e164 );
			$this->repository->mark_verified( 100 + $index, $login_e164 );

			$login = $service->request_otp( $login_phone, '192.0.2.' . ( 70 + $index ), 'login' );
			$this->assertIsArray( $login, $mode . ' login request should be accepted' );
			$this->assertTrue( $login['accepted'], $mode . ' login request should be accepted' );

			$registration = $service->request_otp( $registration_phone, '198.51.100.' . ( 70 + $index ), 'registration' );
			$this->assertIsArray( $registration, $mode . ' registration request should be accepted' );
			$this->assertTrue( $registration['accepted'], $mode . ' registration request should be accepted' );

			// Age the saved challenges past the cooldown without delaying the test.
			$this->database->challenges[ $login['challenge_id'] ]->created_at = gmdate( 'Y-m-d H:i:s', time() - 300 );
			$this->database->challenges[ $registration['challenge_id'] ]->created_at = gmdate( 'Y-m-d H:i:s', time() - 300 );

			$login_resend = $service->request_otp( $login_phone, '192.0.2.' . ( 70 + $index ), 'login' );
			$registration_resend = $service->request_otp( $registration_phone, '198.51.100.' . ( 70 + $index ), 'registration' );
			$this->assertIsArray( $login_resend );
			$this->assertIsArray( $registration_resend );
			$this->assertNotSame( $login['challenge_id'], $login_resend['challenge_id'] );
			$this->assertNotSame( $registration['challenge_id'], $registration_resend['challenge_id'] );
			$this->assertCount( 4, $transport->calls, $mode );

			$requests = array(
				array( $login, 'login', $login_phone ),
				array( $registration, 'registration', $registration_phone ),
				array( $login_resend, 'login', $login_phone ),
				array( $registration_resend, 'registration', $registration_phone ),
			);
			foreach ( $requests as $call_index => list( $result, $purpose, $destination ) ) {
				$call = $transport->calls[ $call_index ];
				$challenge = $this->database->challenges[ $result['challenge_id'] ];
				$this->assertTrue( $result['accepted'], $mode );
				$this->assertSame( $purpose, $challenge->purpose, $mode );
				$this->assertSame( '5084123456789012345', $challenge->provider_receipt_id, $mode );
				$this->assertSame( $expected['operation'], $call['operation'], $mode );
				$this->assertSame( $destination, $call['destination'], $mode );

				if ( 'specific' === $mode ) {
					$this->assertMatchesRegularExpression( '/^Your login code is [0-9]{6}\.$/D', $call['content'] );
					$this->assertSame( 0, $call['body_id'] );
				} else {
					$this->assertMatchesRegularExpression( '/^[0-9]{6}$/D', $call['content'], $mode );
				}
				if ( 'service' === $mode ) {
					$this->assertSame( 321, $call['body_id'] );
					$this->assertSame( array( $call['content'] ), $call['variables'] );
				}
				if ( 'smart' === $mode ) {
					$this->assertSame( array( '50004001', '50004002', '50004003' ), $call['sender_lines'] );
				}
			}
			$expected_sender = in_array( $mode, array( 'default', 'specific' ), true ) ? '50004001' : '';
			$this->assertSame( $expected_sender, $configuration->sender(), $mode );
		}
	}
}

/**
 * Deterministic transport fixture shared by all configured sender modes.
 * It records the selected operation without making any network request.
 */
final class FakeUnifiedSenderProviderTransport implements MeliPayamakOtpTransport, MeliPayamakVoiceOtpTransport {
	public array $calls = array();

	public function send_direct_otp( MeliPayamakProviderConfiguration $configuration, string $destination, string $code ) {
		return $this->record( 'direct', $destination, $code, array( 'sender' => $configuration->sender() ) );
	}

	public function send_custom_sms( MeliPayamakProviderConfiguration $configuration, string $destination, string $text ) {
		return $this->record( 'custom', $destination, $text, array( 'body_id' => $configuration->body_id() ) );
	}

	public function send_smart_sms(
		MeliPayamakProviderConfiguration $configuration,
		string $destination,
		string $text,
		string $from,
		string $from_support_one,
		string $from_support_two
	) {
		return $this->record(
			'smart',
			$destination,
			$text,
			array( 'sender_lines' => array( $from, $from_support_one, $from_support_two ) )
		);
	}

	public function send_pattern( MeliPayamakProviderConfiguration $configuration, string $destination, array $ordered_variables ) {
		return $this->record(
			'pattern',
			$destination,
			isset( $ordered_variables[0] ) ? (string) $ordered_variables[0] : '',
			array( 'body_id' => $configuration->body_id(), 'variables' => $ordered_variables )
		);
	}

	public function send_voice_otp( MeliPayamakProviderConfiguration $configuration, string $destination, string $code ) {
		return $this->record( 'voice', $destination, $code );
	}

	private function record( string $operation, string $destination, string $content, array $extra = array() ): MeliPayamakTransportResult {
		$this->calls[] = array_merge(
			array(
				'operation'   => $operation,
				'destination' => $destination,
				'content'     => $content,
			),
			$extra
		);

		return new MeliPayamakTransportResult( '5084123456789012345' );
	}
}
