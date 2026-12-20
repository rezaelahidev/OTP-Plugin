<?php
/**
 * Persists canonical phone identities with database-enforced ownership.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Phone;

use WP_Error;

/**
 * Repository for the current site's phone identity records.
 */
final class PhoneIdentityRepository {

	/**
	 * Database connection.
	 *
	 * @var object
	 */
	private $database;

	/**
	 * Creates the repository.
	 *
	 * @param object|null $database Optional wpdb-compatible connection for tests.
	 * @throws \InvalidArgumentException When no database connection is available.
	 */
	public function __construct( $database = null ) {
		if ( null === $database ) {
			global $wpdb;
			$database = $wpdb;
		}

		if ( ! is_object( $database ) ) {
			throw new \InvalidArgumentException( 'A WordPress database connection is required.' );
		}

		$this->database = $database;
	}

	/**
	 * Registers identity cleanup hooks.
	 */
	public function register(): void {
		add_action( 'delete_user', array( $this, 'delete_for_user' ) );
		add_action( 'wpmu_delete_user', array( $this, 'delete_for_user' ) );
	}

	/**
	 * Returns the active site's identity table.
	 *
	 * @return string
	 */
	public function get_table_name(): string {
		return $this->database->prefix . PhoneIdentitySchema::TABLE_SUFFIX;
	}

	/**
	 * Finds the identity assigned to a WordPress user.
	 *
	 * @param int $user_id WordPress user ID.
	 * @return object|null
	 */
	public function find_by_user( int $user_id ) {
		if ( $user_id < 1 ) {
			return null;
		}

		$query = $this->database->prepare(
			'SELECT * FROM ' . $this->get_table_name() . ' WHERE user_id = %d LIMIT 1',
			$user_id
		);

		return $this->database->get_row( $query );
	}

	/**
	 * Finds a verified identity assigned to a WordPress user.
	 *
	 * @param int $user_id WordPress user ID.
	 * @return object|null Verified identity when one exists.
	 */
	public function find_verified_by_user( int $user_id ) {
		if ( $user_id < 1 ) {
			return null;
		}

		$query = $this->database->prepare(
			'SELECT * FROM ' . $this->get_table_name() . ' WHERE user_id = %d ' .
			'AND verified_at IS NOT NULL LIMIT 1',
			$user_id
		);

		return $this->database->get_row( $query );
	}

	/**
	 * Finds an identity by its canonical phone number.
	 *
	 * @param string $phone_e164 Canonical E.164 phone number.
	 * @return object|null
	 */
	public function find_by_phone( string $phone_e164 ) {
		if ( ! $this->is_canonical_phone( $phone_e164 ) ) {
			return null;
		}

		$query = $this->database->prepare(
			'SELECT * FROM ' . $this->get_table_name() . ' WHERE phone_e164 = %s LIMIT 1',
			$phone_e164
		);

		return $this->database->get_row( $query );
	}

	/**
	 * Finds only a verified identity by phone number.
	 *
	 * Unverified legacy or pending records are never returned for authentication.
	 *
	 * @param string $phone_e164 Canonical E.164 phone number.
	 * @return object|null
	 */
	public function find_verified_by_phone( string $phone_e164 ) {
		if ( ! $this->is_canonical_phone( $phone_e164 ) ) {
			return null;
		}

		$query = $this->database->prepare(
			'SELECT * FROM ' . $this->get_table_name() . ' WHERE phone_e164 = %s ' .
			'AND verified_at IS NOT NULL LIMIT 1',
			$phone_e164
		);

		return $this->database->get_row( $query );
	}

	/**
	 * Claims a phone number for a user as an unverified identity.
	 *
	 * The database unique indexes are the final concurrency guard. This method
	 * intentionally does not mark the identity as verified.
	 *
	 * @param int    $user_id    WordPress user ID.
	 * @param string $phone_e164 Canonical E.164 phone number.
	 * @return int|WP_Error Identity ID or an error.
	 */
	public function claim_unverified( int $user_id, string $phone_e164 ) {
		if ( $user_id < 1 || ! $this->is_canonical_phone( $phone_e164 ) ) {
			return new WP_Error( 'invalid_phone_identity', 'The phone identity could not be claimed.' );
		}

		$existing_user = $this->find_by_user( $user_id );

		if ( null !== $existing_user ) {
			if ( $phone_e164 === $existing_user->phone_e164 ) {
				return (int) $existing_user->id;
			}

			return new WP_Error(
				'phone_identity_conflict',
				'This user already has a different phone identity.'
			);
		}

		if ( null !== $this->find_by_phone( $phone_e164 ) ) {
			return new WP_Error( 'phone_identity_conflict', 'This phone number is already assigned.' );
		}

		$now      = gmdate( 'Y-m-d H:i:s' );
		$inserted = $this->database->insert(
			$this->get_table_name(),
			array(
				'user_id'     => $user_id,
				'phone_e164'  => $phone_e164,
				'verified_at' => null,
				'created_at'  => $now,
				'updated_at'  => $now,
			),
			array( '%d', '%s', '%s', '%s', '%s' )
		);

		if ( false !== $inserted ) {
			return (int) $this->database->insert_id;
		}

		// Re-read after a failed insert to classify concurrent unique-key claims.
		$existing_user  = $this->find_by_user( $user_id );
		$existing_phone = $this->find_by_phone( $phone_e164 );

		if ( null !== $existing_user && $phone_e164 === $existing_user->phone_e164 ) {
			return (int) $existing_user->id;
		}

		if ( null !== $existing_user || null !== $existing_phone ) {
			return new WP_Error( 'phone_identity_conflict', 'This phone identity is already assigned.' );
		}

		return new WP_Error(
			'phone_identity_persistence_failed',
			'The phone identity could not be saved.'
		);
	}

	/**
	 * Replaces a user's phone identity and resets its verification state.
	 *
	 * A single UPDATE statement and the unique phone index make the replacement
	 * atomic. A new identity is created when the user has no existing row.
	 *
	 * @param int    $user_id    WordPress user ID.
	 * @param string $phone_e164 Canonical E.164 phone number.
	 * @return true|WP_Error
	 */
	public function update_phone( int $user_id, string $phone_e164 ) {
		if ( $user_id < 1 || ! $this->is_canonical_phone( $phone_e164 ) ) {
			return new WP_Error( 'invalid_phone_identity', 'The phone identity could not be updated.' );
		}

		$existing = $this->find_by_user( $user_id );

		if ( null === $existing ) {
			$result = $this->claim_unverified( $user_id, $phone_e164 );

			return is_wp_error( $result ) ? $result : true;
		}

		if ( $phone_e164 === $existing->phone_e164 ) {
			return true;
		}

		$updated = $this->database->update(
			$this->get_table_name(),
			array(
				'phone_e164'  => $phone_e164,
				'verified_at' => null,
				'updated_at'  => gmdate( 'Y-m-d H:i:s' ),
			),
			array( 'user_id' => $user_id ),
			array( '%s', '%s', '%s' ),
			array( '%d' )
		);

		if ( false === $updated ) {
			if ( null !== $this->find_by_phone( $phone_e164 ) ) {
				return new WP_Error( 'phone_identity_conflict', 'This phone number is already assigned.' );
			}

			return new WP_Error(
				'phone_identity_persistence_failed',
				'The phone identity could not be updated.'
			);
		}

		if ( 0 === $updated ) {
			$current = $this->find_by_user( $user_id );

			if ( null !== $current && $phone_e164 === $current->phone_e164 ) {
				return true;
			}

			if ( null === $current ) {
				$result = $this->claim_unverified( $user_id, $phone_e164 );

				return is_wp_error( $result ) ? $result : true;
			}

			return new WP_Error(
				'phone_identity_persistence_failed',
				'The phone identity changed during the update.'
			);
		}

		return true;
	}

	/**
	 * Marks a matching identity as verified after ownership has been proven.
	 *
	 * This repository method does not perform OTP verification itself.
	 *
	 * @param int    $user_id    WordPress user ID.
	 * @param string $phone_e164 Canonical E.164 phone number.
	 * @return true|WP_Error
	 */
	public function mark_verified( int $user_id, string $phone_e164 ) {
		$existing = $this->find_by_user( $user_id );

		if ( null === $existing || $phone_e164 !== $existing->phone_e164 ) {
			return new WP_Error( 'phone_identity_not_found', 'The pending phone identity was not found.' );
		}

		$updated = $this->database->update(
			$this->get_table_name(),
			array(
				'verified_at' => gmdate( 'Y-m-d H:i:s' ),
				'updated_at'  => gmdate( 'Y-m-d H:i:s' ),
			),
			array(
				'user_id'    => $user_id,
				'phone_e164' => $phone_e164,
			),
			array( '%s', '%s' ),
			array( '%d', '%s' )
		);

		if ( false === $updated ) {
			return new WP_Error(
				'phone_identity_persistence_failed',
				'The phone identity could not be verified.'
			);
		}

		if ( 0 === $updated ) {
			$current = $this->find_by_user( $user_id );

			if (
				null !== $current
				&& $phone_e164 === $current->phone_e164
				&& null !== $current->verified_at
			) {
				return true;
			}

			return new WP_Error( 'phone_identity_not_found', 'The pending phone identity was not found.' );
		}

		return true;
	}

	/**
	 * Releases the current phone identity for a user.
	 *
	 * @param int $user_id WordPress user ID.
	 * @return true|WP_Error
	 */
	public function release( int $user_id ) {
		if ( $user_id < 1 ) {
			return new WP_Error( 'invalid_user_id', 'The phone identity could not be released.' );
		}

		$deleted = $this->database->delete(
			$this->get_table_name(),
			array( 'user_id' => $user_id ),
			array( '%d' )
		);

		if ( false === $deleted ) {
			return new WP_Error(
				'phone_identity_persistence_failed',
				'The phone identity could not be released.'
			);
		}

		return true;
	}

	/**
	 * Deletes a user's identity when WordPress deletes the account.
	 *
	 * @param int $user_id WordPress user ID.
	 */
	public function delete_for_user( int $user_id ): void {
		$this->release( $user_id );
	}

	/**
	 * Validates the canonical storage representation.
	 *
	 * @param string $phone_e164 Phone number.
	 * @return bool
	 */
	private function is_canonical_phone( string $phone_e164 ): bool {
		return 1 === preg_match( '/^\+[1-9][0-9]{1,14}$/D', $phone_e164 );
	}
}
