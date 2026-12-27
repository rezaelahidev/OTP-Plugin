<?php
/**
 * Tests public authentication route registration.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Tests;

use Melipayamak\Otp\Authentication\AuthenticationController;
use Melipayamak\Otp\Authentication\AuthenticationService;
use Melipayamak\Otp\Authentication\OtpChallengeRepository;
use Melipayamak\Otp\Authentication\UnavailableOtpDeliveryGateway;
use Melipayamak\Otp\Phone\PhoneIdentityRepository;
use Melipayamak\Otp\Phone\PhoneIdentityService;
use Melipayamak\Otp\Phone\PhoneNumberNormalizer;
use PHPUnit\Framework\TestCase;

final class AuthenticationControllerTest extends TestCase {
	public function test_public_routes_are_registered_and_share_the_service_boundary(): void {
		melipayamak_otp_test_reset_state();
		$database = (object) array( 'prefix' => 'wp_' );
		$identities = new PhoneIdentityService( new PhoneNumberNormalizer(), new PhoneIdentityRepository( $database ) );
		$service = new AuthenticationService( $identities, new OtpChallengeRepository( $database ), new UnavailableOtpDeliveryGateway() );
		$controller = new AuthenticationController( $service );

		$controller->register_routes();

		$this->assertCount( 4, $GLOBALS['otp_test_rest_routes'] );
		$this->assertSame( 'melipayamak-otp/v1', $GLOBALS['otp_test_rest_routes'][0][0] );
		$this->assertSame( '/auth/otp/request', $GLOBALS['otp_test_rest_routes'][0][1] );
		$this->assertSame( '/auth/otp/verify', $GLOBALS['otp_test_rest_routes'][1][1] );
		$this->assertSame( '/auth/password/login', $GLOBALS['otp_test_rest_routes'][2][1] );
		$this->assertSame( '/auth/password/reset', $GLOBALS['otp_test_rest_routes'][3][1] );
		$this->assertSame( array( $controller, 'reset_password' ), $GLOBALS['otp_test_rest_routes'][3][2]['callback'] );
		$this->assertSame( '__return_true', $GLOBALS['otp_test_rest_routes'][0][2]['permission_callback'] );
		$this->assertSame( 'POST', $GLOBALS['otp_test_rest_routes'][0][2]['methods'] );
	}

	public function test_password_reset_requires_matching_confirmation_before_calling_the_service(): void {
		melipayamak_otp_test_reset_state();
		$database = (object) array( 'prefix' => 'wp_' );
		$identities = new PhoneIdentityService( new PhoneNumberNormalizer(), new PhoneIdentityRepository( $database ) );
		$service = new AuthenticationService( $identities, new OtpChallengeRepository( $database ), new UnavailableOtpDeliveryGateway() );
		$controller = new AuthenticationController( $service );

		$result = $controller->reset_password(
			new \\WP_REST_Request(
				array(
					'phone' => '09123456789',
					'challenge_id' => str_repeat( 'a', 64 ),
					'code' => '123456',
					'password' => 'new-secure-password',
					'password_confirmation' => 'different-secure-password',
				)
			)
		);

		$this->assertInstanceOf( \\WP_Error::class, $result );
		$this->assertSame( 'authentication_failed', $result->get_error_code() );
	}

	public function test_production_delivery_adapter_is_explicitly_unavailable(): void {
		$gateway = new UnavailableOtpDeliveryGateway();
		$result = $gateway->deliver( '+989123456789', '123456' );

		$this->assertInstanceOf( \WP_Error::class, $result );
		$this->assertSame( 'otp_delivery_unavailable', $result->get_error_code() );
	}
}
