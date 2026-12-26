<?php
/**
 * Persists one-time authentication challenges and enforces request throttles.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Authentication;

/**
 * Database repository for short-lived OTP challenges.
 */
final class OtpChallengeRepository {

	/**
	 * Database connection.
	 *
	 * @var object
	 */
	private $database;

	/**
	 * Creates the challenge repository.
	 *
	 * @param object|null $database Optional wpdb-compatible connection.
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
	 * Returns the current site's challenge table.
	 *
	 * @return string
	 */
	public function get_table_name(): string {
		return $this->database->prefix . AuthenticationSchema::TABLE_SUFFIX;
	}

	/**
	 * Checks phone cooldown and rolling phone/IP request limits.
	 *
	 * @param string $phone_hash HMAC of the canonical phone.
	 * @param string $ip_hash HMAC of the remote address.
	 * @param int    $cooldown_seconds Resend cooldown.
	 * @return bool
	 */
	public function may_request( string $phone_hash, string $ip_hash, int $cooldown_seconds ): bool {
		$table = $this->get_table_name();
		$this->database->query( $this->database->prepare( 'DELETE FROM ' . $table . ' WHERE created_at < %s', gmdate( 'Y-m-d H:i:s', time() - 86400 ) ) );
		$phone  = $this->database->prepare(
			'SELECT COUNT(*) FROM ' . $table . ' WHERE phone_hash = %s AND created_at >= %s',
			$phone_hash,
			gmdate( 'Y-m-d H:i:s', time() - 3600 )
		);
		$ip     = $this->database->prepare(
			'SELECT COUNT(*) FROM ' . $table . ' WHERE ip_hash = %s AND created_at >= %s',
			$ip_hash,
			gmdate( 'Y-m-d H:i:s', time() - 3600 )
		);
		$recent = $this->database->prepare(
			'SELECT COUNT(*) FROM ' . $table . ' WHERE phone_hash = %s AND created_at >= %s',
			$phone_hash,
			gmdate( 'Y-m-d H:i:s', time() - $cooldown_seconds )
		);

		$phone_count  = $this->database->get_var( $phone );
		$ip_count     = $this->database->get_var( $ip );
		$recent_count = $this->database->get_var( $recent );

		if ( false === $phone_count || null === $phone_count || false === $ip_count || null === $ip_count || false === $recent_count || null === $recent_count ) {
			return false;
		}

		return (int) $phone_count < 5 && (int) $ip_count < 20 && 0 === (int) $recent_count;
	}

	/**
	 * Stores a challenge without retaining its plaintext code or phone.
	 *
	 * @param array $challenge Challenge data.
	 * @return bool
	 */
	public function create( array $challenge ): bool {
		if ( ! isset( $challenge['delivery_channel'] ) || ! in_array( $challenge['delivery_channel'], array( 'sms', 'voice' ), true ) ) {
			return false;
		}

		$formats = array();
		foreach ( $challenge as $key => $value ) {
			$formats[] = 'attempts' === $key ? '%d' : '%s';
		}

		$result = $this->database->insert(
			$this->get_table_name(),
			$challenge,
			$formats
		);

		if ( false === $result ) {
			return false;
		}

		return true;
	}

	/**
	 * Stores a provider receipt ID on the existing challenge row.
	 *
	 * @param string $id Challenge identifier.
	 * @param string $receipt_id Provider receipt ID.
	 * @return bool Whether the metadata was persisted.
	 */
	public function set_provider_receipt_id( string $id, string $receipt_id ): bool {
		if ( ! ctype_digit( $receipt_id ) || strlen( $receipt_id ) > 255 ) {
			return false;
		}

		$result = $this->database->update(
			$this->get_table_name(),
			array( 'provider_receipt_id' => $receipt_id ),
			array( 'id' => $id ),
			array( '%s' ),
			array( '%s' )
		);

		return false !== $result && 1 === (int) $result;
	}

	/**
	 * Finds an active challenge for a challenge ID and phone hash.
	 *
	 * @param string $id Challenge identifier.
	 * @param string $phone_hash HMAC of the canonical phone.
	 * @return object|null
	 */
	public function find_active( string $id, string $phone_hash ) {
		$query = $this->database->prepare(
			' SELECT * FROM ' . $this->get_table_name() . ' WHERE id = %s AND phone_hash = %s AND consumed_at IS NULL AND expires_at > %s LIMIT 1',
			$id,
			$phone_hash,
			gmdate( 'Y-m-d H:i:s' )
		);

		return $this->database->get_row( $query );
	}

	/**
	 * Atomically increments a failed attempt and consumes the challenge at its limit.
	 *
	 * @param string $id Challenge identifier.
	 * @param int    $maximum_attempts Maximum allowed attempts.
	 * @return bool
	 */
	public function record_failed_attempt( string $id, int $maximum_attempts ): bool {
		$result = $this->database->query(
			$this->database->prepare(
				'UPDATE ' . $this->get_table_name() . ' SET consumed_at = IF(attempts >= %d, %s, consumed_at), attempts = attempts + 1 WHERE id = %s AND consumed_at IS NULL AND expires_at > %s AND attempts < %d',
				$maximum_attempts - 1,
				gmdate( 'Y-m-d H:i:s' ),
				$id,
				gmdate( 'Y-m-d H:i:s' ),
				$maximum_attempts
			)
		);

		return false !== $result && 1 === (int) $result;
	}

	/**
	 * Atomically consumes a valid, unexpired challenge exactly once.
	 *
	 * @param string $id Challenge identifier.
	 * @return bool
	 */
	public function consume( string $id ): bool {
		$result = $this->database->query(
			$this->database->prepare(
				'UPDATE ' . $this->get_table_name() . ' SET consumed_at = %s WHERE id = %s AND consumed_at IS NULL AND expires_at > %s',
				gmdate( 'Y-m-d H:i:s' ),
				$id,
				gmdate( 'Y-m-d H:i:s' )
			)
		);

		return false !== $result && 1 === (int) $result;
	}

	/**
	 * Removes a challenge when delivery fails.
	 *
	 * @param string $id Challenge identifier.
	 * @return void
	 */
	public function delete( string $id ): void {
		$query = $this->database->prepare( 'DELETE FROM ' . $this->get_table_name() . ' WHERE id = %s', $id );
		$this->database->query( $query );
	}
}
