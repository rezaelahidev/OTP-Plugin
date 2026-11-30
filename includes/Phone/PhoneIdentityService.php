<?php
/**
 * Coordinates phone normalization and identity persistence.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Phone;

use WP_Error;

/**
 * Public application service for phone identity operations.
 */
final class PhoneIdentityService {

	/**
	 * Shared normalizer.
	 *
	 * @var PhoneNumberNormalizer
	 */
	private $normalizer;

	/**
	 * Identity persistence repository.
	 *
	 * @var PhoneIdentityRepository
	 */
	private $repository;

	/**
	 * Creates the identity service.
	 *
	 * @param PhoneNumberNormalizer   $normalizer  Shared normalizer.
	 * @param PhoneIdentityRepository $repository Identity repository.
	 */
	public function __construct( PhoneNumberNormalizer $normalizer, PhoneIdentityRepository $repository ) {
		$this->normalizer = $normalizer;
		$this->repository = $repository;
	}

	/**
	 * Normalizes a user-supplied phone number.
	 *
	 * @param mixed $input User-supplied phone value.
	 * @return string|WP_Error
	 */
	public function normalize( $input ) {
		return $this->normalizer->normalize( $input );
	}

	/**
	 * Claims a normalized number as an unverified identity.
	 *
	 * @param int   $user_id WordPress user ID.
	 * @param mixed $input   User-supplied phone value.
	 * @return int|WP_Error
	 */
	public function claim_unverified( int $user_id, $input ) {
		$phone_e164 = $this->normalize( $input );

		if ( is_wp_error( $phone_e164 ) ) {
			return $phone_e164;
		}

		return $this->repository->claim_unverified( $user_id, $phone_e164 );
	}

	/**
	 * Updates a user's phone and resets its verification state.
	 *
	 * @param int   $user_id WordPress user ID.
	 * @param mixed $input   User-supplied phone value.
	 * @return true|WP_Error
	 */
	public function update_phone( int $user_id, $input ) {
		$phone_e164 = $this->normalize( $input );

		if ( is_wp_error( $phone_e164 ) ) {
			return $phone_e164;
		}

		return $this->repository->update_phone( $user_id, $phone_e164 );
	}

	/**
	 * Returns a verified identity for a supplied number.
	 *
	 * This is the only lookup intended for phone-based authentication.
	 *
	 * @param mixed $input User-supplied phone value.
	 * @return object|null|WP_Error
	 */
	public function find_verified_identity( $input ) {
		$phone_e164 = $this->normalize( $input );

		if ( is_wp_error( $phone_e164 ) ) {
			return $phone_e164;
		}

		return $this->repository->find_verified_by_phone( $phone_e164 );
	}

	/**
	 * Marks a pending identity as verified after a separate ownership check.
	 *
	 * @param int   $user_id WordPress user ID.
	 * @param mixed $input   User-supplied phone value.
	 * @return true|WP_Error
	 */
	public function mark_verified( int $user_id, $input ) {
		$phone_e164 = $this->normalize( $input );

		if ( is_wp_error( $phone_e164 ) ) {
			return $phone_e164;
		}

		return $this->repository->mark_verified( $user_id, $phone_e164 );
	}

	/**
	 * Releases a user's phone identity.
	 *
	 * @param int $user_id WordPress user ID.
	 * @return true|WP_Error
	 */
	public function release( int $user_id ) {
		return $this->repository->release( $user_id );
	}
}
