<?php
/**
 * Safely stages and migrates allowlisted legacy phone metadata.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Phone;

use WP_Error;
use Melipayamak\Otp\Logging\PrivacySafeLogger;

/**
 * Two-phase legacy phone migration.
 *
 * Candidates are staged before any identity is claimed. This lets the final
 * phase detect duplicate legacy numbers across the complete user population,
 * including candidates discovered in different batches.
 */
final class LegacyPhoneMetadataMigrator {

	public const DEFAULT_SOURCE_KEYS = array(
		'billing_phone',
		'phone',
		'mobile',
		'billing_phone_number',
	);

	private const STATE_OPTION = 'melipayamak_otp_phone_migration_state';
	private const TABLE_SUFFIX = 'melipayamak_otp_phone_migration';

	/**
	 * Shared phone identity service.
	 *
	 * @var PhoneIdentityService
	 */
	private $identity_service;

	/**
	 * Authoritative identity repository.
	 *
	 * @var PhoneIdentityRepository
	 */
	private $identity_repository;

	/**
	 * WordPress database connection.
	 *
	 * @var object
	 */
	private $database;

	/**
	 * Privacy-conscious operational logger.
	 *
	 * @var PrivacySafeLogger
	 */
	private $logger;

	/**
	 * Creates the migrator.
	 *
	 * @param PhoneIdentityService    $identity_service    Shared identity service.
	 * @param PhoneIdentityRepository $identity_repository Identity repository.
	 * @param object|null             $database            Optional wpdb-compatible connection.
	 * @param PrivacySafeLogger|null  $logger              Optional privacy-safe logger.
	 * @throws \InvalidArgumentException When no database connection is available.
	 */
	public function __construct(
		PhoneIdentityService $identity_service,
		PhoneIdentityRepository $identity_repository,
		$database = null,
		?PrivacySafeLogger $logger = null
	) {
		if ( null === $database ) {
			global $wpdb;
			$database = $wpdb;
		}

		if ( ! is_object( $database ) ) {
			throw new \InvalidArgumentException( 'A WordPress database connection is required.' );
		}

		$this->identity_service    = $identity_service;
		$this->identity_repository = $identity_repository;
		$this->database            = $database;
		$this->logger              = $logger instanceof PrivacySafeLogger ? $logger : new PrivacySafeLogger();
	}

	/**
	 * Returns the staging table for the current site.
	 *
	 * @return string
	 */
	public function get_table_name(): string {
		return $this->database->prefix . self::TABLE_SUFFIX;
	}

	/**
	 * Starts a fresh migration run. No identity records are created at this stage.
	 *
	 * @param array $source_keys Explicit allowlisted metadata keys.
	 * @return array|WP_Error
	 */
	public function start( array $source_keys = self::DEFAULT_SOURCE_KEYS ) {
		$validated_keys = $this->validate_source_keys( $source_keys );

		if ( is_wp_error( $validated_keys ) ) {
			return $validated_keys;
		}

		if ( ! $this->ensure_schema() ) {
			return new WP_Error( 'phone_migration_schema_failed', 'The phone migration table is unavailable.' );
		}

		$state = get_option( self::STATE_OPTION, array() );

		if ( isset( $state['status'] ) && in_array( $state['status'], array( 'scanning', 'ready', 'finalizing' ), true ) ) {
			return new WP_Error( 'phone_migration_in_progress', 'A phone migration is already in progress.' );
		}

		$deleted = $this->database->query( 'DELETE FROM ' . $this->get_table_name() );

		if ( false === $deleted ) {
			return new WP_Error( 'phone_migration_reset_failed', 'The previous migration staging data could not be reset.' );
		}

		$state = array(
			'status'       => 'scanning',
			'cursor'       => 0,
			'final_cursor' => 0,
			'final_batch'  => 0,
			'source_keys'  => $validated_keys,
			'started_at'   => gmdate( 'Y-m-d H:i:s' ),
		);

		update_option( self::STATE_OPTION, $state, false );

		return $state;
	}

	/**
	 * Produces a read-only preview for one bounded user batch.
	 *
	 * Preview never writes options, staging rows, user metadata, or identities.
	 *
	 * @param int   $after_user_id Exclusive user ID cursor.
	 * @param int   $batch_size    Maximum number of users to inspect.
	 * @param array $source_keys   Explicit allowlisted metadata keys.
	 * @return array|WP_Error
	 */
	public function preview_batch( int $after_user_id = 0, int $batch_size = 100, array $source_keys = self::DEFAULT_SOURCE_KEYS ) {
		$validated_keys = $this->validate_source_keys( $source_keys );

		if ( is_wp_error( $validated_keys ) ) {
			return $validated_keys;
		}

		$batch_size = $this->normalize_batch_size( $batch_size );
		$user_ids   = $this->get_user_ids( $after_user_id, $batch_size );
		$records    = array();

		foreach ( $user_ids as $user_id ) {
			$records[] = $this->inspect_user( (int) $user_id, $validated_keys );
		}

		// Detect duplicate canonical values within this preview page. The full
		// migration detects duplicates across all pages after staging is complete.
		$eligible_phones = array();

		foreach ( $records as $record ) {
			if ( 'eligible' === $record['status'] ) {
				$eligible_phones[] = $record['phone_e164'];
			}
		}

		$phone_counts = array_count_values( $eligible_phones );

		foreach ( $records as &$record ) {
			if ( 'eligible' === $record['status'] && $phone_counts[ $record['phone_e164'] ] > 1 ) {
				$record['status'] = 'duplicate_in_preview_batch';
			}
			unset( $record['phone_e164'] );
		}
		unset( $record );

		$counts = array();
		foreach ( $records as $record ) {
			$status            = $record['status'];
			$counts[ $status ] = isset( $counts[ $status ] ) ? $counts[ $status ] + 1 : 1;
		}

		return array(
			'after_user_id' => $after_user_id,
			'next_cursor'   => empty( $user_ids ) ? $after_user_id : (int) end( $user_ids ),
			'has_more'      => count( $user_ids ) === $batch_size,
			'counts'        => $counts,
			'records'       => $records,
		);
	}

	/**
	 * Stages one bounded batch. Identity records are not created in this phase.
	 *
	 * @param int $batch_size Maximum number of users to inspect.
	 * @return array|WP_Error
	 */
	public function scan_batch( int $batch_size = 100 ) {
		$state = get_option( self::STATE_OPTION, array() );

		if ( ! isset( $state['status'] ) || 'scanning' !== $state['status'] ) {
			return new WP_Error( 'phone_migration_not_scanning', 'Start a migration before scanning users.' );
		}

		$batch_size = $this->normalize_batch_size( $batch_size );
		$user_ids   = $this->get_user_ids( (int) $state['cursor'], $batch_size );

		if ( empty( $user_ids ) ) {
			$state['status'] = 'ready';
			update_option( self::STATE_OPTION, $state, false );

			return array(
				'status'      => 'ready',
				'next_cursor' => (int) $state['cursor'],
				'processed'   => 0,
				'has_more'    => false,
			);
		}

		foreach ( $user_ids as $user_id ) {
			$record = $this->inspect_user( (int) $user_id, $state['source_keys'] );

			$staged = $this->database->replace(
				$this->get_table_name(),
				array(
					'user_id'    => (int) $user_id,
					'phone_e164' => isset( $record['phone_e164'] ) ? $record['phone_e164'] : null,
					'status'     => $record['status'],
					'source_key' => isset( $record['source_key'] ) ? $record['source_key'] : null,
					'updated_at' => gmdate( 'Y-m-d H:i:s' ),
				),
				array( '%d', '%s', '%s', '%s', '%s' )
			);

			if ( false === $staged ) {
				return new WP_Error( 'phone_migration_stage_failed', 'A migration candidate could not be staged.' );
			}
		}

		$state['cursor'] = (int) end( $user_ids );

		if ( count( $user_ids ) < $batch_size ) {
			$state['status'] = 'ready';
		}

		update_option( self::STATE_OPTION, $state, false );

		return array(
			'status'      => $state['status'],
			'next_cursor' => (int) $state['cursor'],
			'processed'   => count( $user_ids ),
			'has_more'    => 'scanning' === $state['status'],
		);
	}

	/**
	 * Imports a bounded set of globally unambiguous candidates as unverified identities.
	 *
	 * @param int $batch_size Maximum number of candidates to finalize.
	 * @return array|WP_Error
	 */
	public function finalize_batch( int $batch_size = 100 ) {
		$state = get_option( self::STATE_OPTION, array() );

		if ( ! isset( $state['status'] ) || ! in_array( $state['status'], array( 'ready', 'finalizing' ), true ) ) {
			return new WP_Error( 'phone_migration_not_ready', 'Complete the candidate scan before finalizing migration.' );
		}

		$state['status']      = 'finalizing';
		$state['final_batch'] = min(
			1000000000,
			max( 0, (int) ( $state['final_batch'] ?? 0 ) ) + 1
		);
		$batch_size           = $this->normalize_batch_size( $batch_size );
		$query                = $this->database->prepare(
			'SELECT user_id, phone_e164 FROM ' . $this->get_table_name() . ' WHERE status = %s AND user_id > %d ORDER BY user_id ASC LIMIT %d',
			'eligible',
			(int) $state['final_cursor'],
			$batch_size
		);
		$candidates           = $this->database->get_results( $query );
		$counts               = array(
			'migrated'          => 0,
			'duplicate'         => 0,
			'identity_conflict' => 0,
			'stale'             => 0,
			'failed'            => 0,
		);

		foreach ( $candidates as $candidate ) {
			$user_id               = (int) $candidate->user_id;
			$phone                 = (string) $candidate->phone_e164;
			$state['final_cursor'] = $user_id;

			$duplicate_count = (int) $this->database->get_var(
				$this->database->prepare(
					'SELECT COUNT(*) FROM ' . $this->get_table_name() . ' WHERE phone_e164 = %s',
					$phone
				)
			);

			if ( $duplicate_count > 1 ) {
				$this->set_candidate_status( $user_id, 'duplicate' );
				++$counts['duplicate'];
				continue;
			}

			$current = $this->inspect_user( $user_id, $state['source_keys'] );

			if ( 'eligible' !== $current['status'] || $phone !== $current['phone_e164'] ) {
				$this->set_candidate_status( $user_id, 'stale' );
				++$counts['stale'];
				continue;
			}

			$existing = $this->identity_repository->find_by_user( $user_id );

			if ( null !== $existing ) {
				$this->set_candidate_status( $user_id, 'identity_conflict' );
				++$counts['identity_conflict'];
				continue;
			}

			$result = $this->identity_repository->claim_unverified( $user_id, $phone );

			if ( is_wp_error( $result ) ) {
				if ( 'phone_identity_conflict' === $result->get_error_code() ) {
					$this->set_candidate_status( $user_id, 'identity_conflict' );
					++$counts['identity_conflict'];
				} else {
					$this->set_candidate_status( $user_id, 'failed' );
					++$counts['failed'];
				}
				continue;
			}

			$this->set_candidate_status( $user_id, 'migrated' );
			++$counts['migrated'];
		}

		$remaining = (int) $this->database->get_var(
			$this->database->prepare(
				'SELECT COUNT(*) FROM ' . $this->get_table_name() . ' WHERE status = %s AND user_id > %d',
				'eligible',
				(int) $state['final_cursor']
			)
		);

		if ( 0 === $remaining && count( $candidates ) < $batch_size ) {
			$unresolved_query = $this->database->prepare(
				'SELECT COUNT(*) FROM ' . $this->get_table_name() . ' WHERE status IN (%s, %s, %s, %s, %s, %s)',
				'invalid',
				'multiple_values',
				'duplicate',
				'identity_conflict',
				'stale',
				'failed'
			);
			$unresolved       = (int) $this->database->get_var( $unresolved_query );

			if ( 0 < $unresolved ) {
				$state['status'] = 'needs_review';
			} else {
				$state['status'] = 'completed';
				$this->database->query( 'UPDATE ' . $this->get_table_name() . ' SET phone_e164 = NULL' );
			}
		}

		update_option( self::STATE_OPTION, $state, false );

		if ( 0 < $counts['duplicate'] || 0 < $counts['identity_conflict'] ) {
			$this->logger->log(
				'phone_migration.conflict',
				array(
					'component' => 'migration',
					'reason'    => 0 < $counts['duplicate'] ? 'duplicate_phone' : 'identity_conflict',
					'count'     => $counts['duplicate'] + $counts['identity_conflict'],
					'batch'     => (int) $state['final_batch'],
				)
			);
		}
		$this->logger->log(
			'phone_migration.batch_completed',
			array(
				'component' => 'migration',
				'status'    => $state['status'],
				'count'     => $counts['migrated'],
				'batch'     => (int) $state['final_batch'],
			)
		);

		return array(
			'status'      => $state['status'],
			'next_cursor' => (int) $state['final_cursor'],
			'counts'      => $counts,
			'has_more'    => 'completed' !== $state['status'],
		);
	}

	/**
	 * Returns categorized staging counts without returning phone numbers.
	 *
	 * @return array
	 */
	public function get_summary(): array {
		$rows   = $this->database->get_results( 'SELECT status, COUNT(*) AS total FROM ' . $this->get_table_name() . ' GROUP BY status' );
		$counts = array();

		foreach ( $rows as $row ) {
			$counts[ (string) $row->status ] = (int) $row->total;
		}

		return array(
			'state'  => get_option( self::STATE_OPTION, array() ),
			'counts' => $counts,
		);
	}

	/**
	 * Lists unresolved candidates with masked phone values only.
	 *
	 * @param int $after_user_id Exclusive user ID cursor.
	 * @param int $limit         Maximum number of conflicts.
	 * @return array
	 */
	public function get_conflicts( int $after_user_id = 0, int $limit = 100 ): array {
		$limit     = $this->normalize_batch_size( $limit );
		$query     = $this->database->prepare(
			'SELECT user_id, phone_e164, status, source_key FROM ' . $this->get_table_name() . ' WHERE status IN (%s, %s, %s, %s, %s, %s) AND user_id > %d ORDER BY user_id ASC LIMIT %d',
			'invalid',
			'multiple_values',
			'duplicate',
			'identity_conflict',
			'stale',
			'failed',
			$after_user_id,
			$limit
		);
		$rows      = $this->database->get_results( $query );
		$conflicts = array();

		foreach ( $rows as $row ) {
			$phone       = (string) $row->phone_e164;
			$conflicts[] = array(
				'user_id'      => (int) $row->user_id,
				'status'       => (string) $row->status,
				'source_key'   => (string) $row->source_key,
				'phone_masked' => '' === $phone ? '' : substr( $phone, 0, 3 ) . str_repeat( '*', max( 0, strlen( $phone ) - 7 ) ) . substr( $phone, -4 ),
			);
		}

		return $conflicts;
	}

	/**
	 * Re-inspects a candidate after an administrator has corrected its legacy metadata.
	 *
	 * This never assigns an identity. The normal finalization phase still checks
	 * global duplicates, current metadata, and authoritative identity ownership.
	 *
	 * @param int $user_id WordPress user ID.
	 * @return array|WP_Error
	 */
	public function retry_candidate( int $user_id ) {
		$state = get_option( self::STATE_OPTION, array() );

		if ( ! isset( $state['status'] ) || ! in_array( $state['status'], array( 'ready', 'finalizing', 'needs_review' ), true ) ) {
			return new WP_Error( 'phone_migration_not_ready', 'Candidates can only be retried after the scan is complete.' );
		}

		if ( $user_id < 1 ) {
			return new WP_Error( 'invalid_phone_migration_user', 'Choose a valid user to retry.' );
		}

		$exists = $this->database->get_var(
			$this->database->prepare( 'SELECT user_id FROM ' . $this->get_table_name() . ' WHERE user_id = %d', $user_id )
		);

		if ( null === $exists ) {
			return new WP_Error( 'phone_migration_candidate_not_found', 'The selected user is not part of this migration.' );
		}

		$record = $this->inspect_user( $user_id, $state['source_keys'] );
		$staged = $this->database->replace(
			$this->get_table_name(),
			array(
				'user_id'    => $user_id,
				'phone_e164' => isset( $record['phone_e164'] ) ? $record['phone_e164'] : null,
				'status'     => $record['status'],
				'source_key' => isset( $record['source_key'] ) ? $record['source_key'] : null,
				'updated_at' => gmdate( 'Y-m-d H:i:s' ),
			),
			array( '%d', '%s', '%s', '%s', '%s' )
		);

		if ( false === $staged ) {
			return new WP_Error( 'phone_migration_stage_failed', 'The candidate could not be refreshed.' );
		}

		$state['final_cursor'] = min( (int) $state['final_cursor'], max( 0, $user_id - 1 ) );
		$state['status']       = 'ready';
		update_option( self::STATE_OPTION, $state, false );

		unset( $record['phone_e164'] );

		return $record;
	}

	/**
	 * Inspects only the configured allowlisted metadata keys for one user.
	 *
	 * @param int   $user_id    WordPress user ID.
	 * @param array $source_keys Allowlisted metadata keys.
	 * @return array
	 */
	private function inspect_user( int $user_id, array $source_keys ): array {
		$normalized  = array();
		$source_key  = '';
		$has_value   = false;
		$has_invalid = false;

		foreach ( $source_keys as $key ) {
			$values = get_user_meta( $user_id, $key, false );

			foreach ( (array) $values as $value ) {
				if ( ! is_scalar( $value ) || '' === trim( (string) $value ) ) {
					continue;
				}

				$has_value = true;
				$result    = $this->identity_service->normalize( (string) $value );

				if ( is_wp_error( $result ) ) {
					$has_invalid = true;
					continue;
				}

				$normalized[ $result ] = true;
				$source_key            = $key;
			}
		}

		if ( ! $has_value ) {
			return array(
				'user_id' => $user_id,
				'status'  => 'no_legacy_value',
			);
		}

		if ( $has_invalid || empty( $normalized ) ) {
			return array(
				'user_id' => $user_id,
				'status'  => 'invalid',
			);
		}

		if ( count( $normalized ) > 1 ) {
			return array(
				'user_id' => $user_id,
				'status'  => 'multiple_values',
			);
		}

		$phone = (string) array_key_first( $normalized );

		$existing_user  = $this->identity_repository->find_by_user( $user_id );
		$existing_phone = $this->identity_repository->find_by_phone( $phone );

		if ( null !== $existing_user ) {
			return array(
				'user_id'    => $user_id,
				'phone_e164' => $phone,
				'source_key' => $source_key,
				'status'     => $phone === $existing_user->phone_e164 ? 'already_present' : 'identity_conflict',
			);
		}

		if ( null !== $existing_phone ) {
			return array(
				'user_id'    => $user_id,
				'phone_e164' => $phone,
				'source_key' => $source_key,
				'status'     => 'identity_conflict',
			);
		}

		return array(
			'user_id'    => $user_id,
			'phone_e164' => $phone,
			'source_key' => $source_key,
			'status'     => 'eligible',
		);
	}

	/**
	 * Validates configured metadata keys against the strict allowlist.
	 *
	 * @param array $source_keys Requested keys.
	 * @return array|WP_Error
	 */
	private function validate_source_keys( array $source_keys ) {
		$allowed = self::DEFAULT_SOURCE_KEYS;

		foreach ( $source_keys as $key ) {
			if ( ! is_string( $key ) ) {
				return new WP_Error( 'invalid_phone_migration_keys', 'A legacy metadata key is not allowlisted.' );
			}
		}

		$keys = array_values( array_unique( $source_keys ) );

		if ( empty( $keys ) || count( $keys ) > count( $allowed ) ) {
			return new WP_Error( 'invalid_phone_migration_keys', 'Select one or more supported legacy phone metadata keys.' );
		}

		foreach ( $keys as $key ) {
			if ( ! is_string( $key ) || ! in_array( $key, $allowed, true ) ) {
				return new WP_Error( 'invalid_phone_migration_keys', 'A legacy metadata key is not allowlisted.' );
			}
		}

		return $keys;
	}

	/**
	 * Creates the non-authoritative staging table.
	 *
	 * @return bool
	 */
	private function ensure_schema(): bool {
		if ( ! function_exists( 'dbDelta' ) && defined( 'ABSPATH' ) ) {
			require_once ABSPATH . 'wp-admin/includes/upgrade.php';
		}

		if ( ! function_exists( 'dbDelta' ) ) {
			return false;
		}

		$table           = $this->get_table_name();
		$charset_collate = $this->database->get_charset_collate();
		$sql             = "CREATE TABLE {$table} (
			user_id bigint(20) unsigned NOT NULL,
			phone_e164 varchar(16) DEFAULT NULL,
			status varchar(32) NOT NULL,
			source_key varchar(64) DEFAULT NULL,
			updated_at datetime NOT NULL,
			PRIMARY KEY  (user_id),
			KEY phone_e164 (phone_e164),
			KEY status (status)
		) {$charset_collate};";

		dbDelta( $sql );

		$exists = $this->database->get_var(
			$this->database->prepare( 'SHOW TABLES LIKE %s', $this->database->esc_like( $table ) )
		);

		return $table === $exists;
	}

	/**
	 * Fetches a bounded ascending page of WordPress user IDs.
	 *
	 * @param int $after_user_id Exclusive cursor.
	 * @param int $limit         Page size.
	 * @return array
	 */
	private function get_user_ids( int $after_user_id, int $limit ): array {
		$capabilities_key = $this->database->get_blog_prefix() . 'capabilities';
		$query            = $this->database->prepare(
			'SELECT DISTINCT users.ID FROM ' . $this->database->users . ' AS users INNER JOIN ' . $this->database->usermeta . ' AS usermeta ON usermeta.user_id = users.ID AND usermeta.meta_key = %s WHERE users.ID > %d ORDER BY users.ID ASC LIMIT %d',
			$capabilities_key,
			$after_user_id,
			$limit
		);

		return array_map( 'intval', (array) $this->database->get_col( $query ) );
	}

	/**
	 * Normalizes batch sizes to a safe bounded range.
	 *
	 * @param int $batch_size Requested size.
	 * @return int
	 */
	private function normalize_batch_size( int $batch_size ): int {
		return max( 1, min( 500, $batch_size ) );
	}

	/**
	 * Updates one staged candidate status without exposing its phone value.
	 *
	 * @param int    $user_id User ID.
	 * @param string $status  New status.
	 */
	private function set_candidate_status( int $user_id, string $status ): void {
		$this->database->update(
			$this->get_table_name(),
			array(
				'status'     => $status,
				'updated_at' => gmdate( 'Y-m-d H:i:s' ),
			),
			array( 'user_id' => $user_id ),
			array( '%s', '%s' ),
			array( '%d' )
		);
	}
}
