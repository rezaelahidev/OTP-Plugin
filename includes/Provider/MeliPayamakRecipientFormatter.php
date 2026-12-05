<?php
/**
 * Formats canonical phone identities for MeliPayamak WebService requests.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Provider;

use WP_Error;

/**
 * Converts Iranian E.164 mobile numbers to the national format in the API examples.
 */
final class MeliPayamakRecipientFormatter {

	/**
	 * Convert an Iranian E.164 mobile number to the provider's 09xxxxxxxxx form.
	 *
	 * MeliPayamak's SendOtp and pattern documentation examples use the national
	 * Iranian mobile format (for example, 09123456789), not an E.164 plus-prefixed
	 * value. Other country formats are rejected until the provider documents
	 * their accepted recipient representation.
	 *
	 * @param string $phone_e164 Canonical E.164 destination.
	 * @return string|WP_Error Provider-compatible destination or a safe error.
	 */
	public function format( string $phone_e164 ) {
		if ( 1 !== preg_match( '/^\+989[0-9]{9}$/D', $phone_e164 ) ) {
			return new WP_Error(
				'melipayamak_recipient_unsupported',
				__( 'MeliPayamak WebService currently supports Iranian mobile numbers only.', 'melipayamak-otp' ),
				array( 'status' => 400 )
			);
		}

		return '0' . substr( $phone_e164, 3 );
	}
}
