<?php
/**
 * Stores and queries fixed-schema operational log records.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Logging;

use WP_Error;

// phpcs:disable WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching

/**
 * Database repository for the current site's privacy-safe operational logs.
 */
final class LoggingRepository {
	/**
	 * WordPress database connection.
	 *
	 * @var object
	 */
	private $database;

	/**
	 * Creates the repository.
	 *
	 * @param object|null $database Optional wpdb-compatible connection for tests.
	 * @throws \InvalidArgumentException When the database connection is unavailable.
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

	/** Returns the active site's operational log table. */
	public function get_table_name(): string {
		return $this->database->prefix . LoggingSchema::TABLE_SUFFIX;
	}

	/**
	 * Persists only the fixed record DTO supplied by the logger.
	 *
	 * @param array $record Validated operational log record.
	 * @return bool Whether the record was stored.
	 */
	public function insert( array $record ): bool {
		$data    = array(
			'created_at'   => $record['created_at'],
			'severity'     => $record['severity'],
			'category'     => $record['category'],
			'event'        => $record['event'],
			'component'    => $record['component'],
			'reason'       => $record['reason'],
			'status_code'  => $record['status_code'],
			'status_label' => $record['status_label'],
			'count'        => $record['count'],
			'batch'        => $record['batch'],
		);
		$formats = array( '%s', '%s', '%s', '%s', '%s', '%s', '%d', '%s', '%d', '%d' );
		return false !== $this->database->insert( $this->get_table_name(), $data, $formats );
	}

	/**
	 * Returns a bounded newest-first cursor page.
	 *
	 * @param array $filters Validated query filters.
	 * @return array|WP_Error Result page or a storage error.
	 */
	public function query( array $filters = array() ) {
		$where = array( '1=1' );
		$args  = array();
		if ( isset( $filters['before_id'] ) ) {
			$where[] = 'id < %d';
			$args[]  = $filters['before_id'];
		}
		foreach ( array( 'severity', 'category', 'event' ) as $field ) {
			if ( isset( $filters[ $field ] ) && '' !== $filters[ $field ] ) {
				$column  = 'event' === $field ? '`event`' : $field;
				$where[] = $column . ' = %s';
				$args[]  = $filters[ $field ];
			}
		}
		if ( isset( $filters['date_from'] ) ) {
			$where[] = 'created_at >= %s';
			$args[]  = $filters['date_from'] . ' 00:00:00';
		}
		if ( isset( $filters['date_to'] ) ) {
			$where[]  = 'created_at < %s';
			$end_date = new \DateTimeImmutable( $filters['date_to'], new \DateTimeZone( 'UTC' ) );
			$args[]   = $end_date->modify( '+1 day' )->format( 'Y-m-d H:i:s' );
		}
		$limit  = isset( $filters['page_size'] ) ? max( 1, min( 100, (int) $filters['page_size'] ) ) : 25;
		$args[] = $limit + 1;
		$sql    = 'SELECT id, created_at, severity, category, `event`, component, reason, status_code, status_label, count, batch FROM ' .
			$this->get_table_name() . ' WHERE ' . implode( ' AND ', $where ) . ' ORDER BY id DESC LIMIT %d';
		$query  = $this->database->prepare( $sql, $args );
		$rows   = $this->database->get_results( $query, ARRAY_A );
		if ( ! is_array( $rows ) ) {
			return new WP_Error( 'logs_query_failed', 'Operational logs could not be queried.' );
		}
		$has_more = count( $rows ) > $limit;
		if ( $has_more ) {
			array_pop( $rows );
		}
		foreach ( $rows as &$row ) {
			$row['id'] = (int) $row['id'];
			foreach ( array( 'status_code', 'count', 'batch' ) as $number ) {
				$row[ $number ] = null === $row[ $number ] ? null : (int) $row[ $number ];
			}
		}
		unset( $row );
		return array(
			'items'       => $rows,
			'has_more'    => $has_more,
			'next_cursor' => $has_more && ! empty( $rows ) ? (int) $rows[ count( $rows ) - 1 ]['id'] : null,
		);
	}

	/**
	 * Deletes at most the requested number of expired records.
	 *
	 * @param string $cutoff UTC expiration cutoff.
	 * @param int    $batch_size Maximum rows to delete.
	 * @return int Number of deleted rows.
	 */
	public function cleanup_expired( string $cutoff, int $batch_size = 500 ): int {
		$batch_size = max( 1, min( 500, $batch_size ) );
		$sql        = $this->database->prepare(
			'DELETE FROM ' . $this->get_table_name() . ' WHERE created_at < %s ORDER BY id ASC LIMIT %d',
			$cutoff,
			$batch_size
		);
		$result     = $this->database->query( $sql );
		return false === $result ? 0 : (int) $result;
	}

	/**
	 * Removes oldest rows in a bounded batch when the site cap is exceeded.
	 *
	 * @param int $maximum Maximum retained rows.
	 * @param int $batch_size Maximum rows to delete.
	 * @return int Number of deleted rows.
	 */
	public function trim_to_limit( int $maximum = 10000, int $batch_size = 500 ): int {
		$maximum    = max( 1, $maximum );
		$batch_size = max( 1, min( 500, $batch_size ) );
		$table      = $this->get_table_name();
		// phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared -- The table name is derived from the trusted wpdb prefix and fixed suffix.
		$count  = (int) $this->database->get_var( "SELECT COUNT(*) FROM {$table}" );
		$excess = $count - $maximum;
		if ( $excess <= 0 ) {
			return 0;
		}
		$limit  = min( $batch_size, $excess );
		$result = $this->database->query(
			$this->database->prepare( "DELETE FROM {$table} ORDER BY id ASC LIMIT %d", $limit )
		);
		return false === $result ? 0 : (int) $result;
	}

	/**
	 * Runs one retention and capacity pass under the shared management lock.
	 *
	 * @param string $cutoff UTC expiration cutoff.
	 * @param int    $maximum Maximum retained rows.
	 * @param int    $batch_size Maximum rows to process.
	 * @return bool Whether the cleanup lock was acquired and the pass completed.
	 */
	public function cleanup( string $cutoff, int $maximum = 10000, int $batch_size = 500 ): bool {
		$token = $this->acquire_management_lock();
		if ( false === $token ) {
			return false;
		}
		try {
			$this->cleanup_expired( $cutoff, $batch_size );
			$this->trim_to_limit( $maximum, $batch_size );
			return true;
		} finally {
			$this->release_management_lock( $token );
		}
	}

	/**
	 * Indicates whether expired records remain after a bounded cleanup pass.
	 *
	 * @param string $cutoff UTC expiration cutoff.
	 * @return bool Whether expired records remain.
	 */
	public function has_expired_before( string $cutoff ): bool {
		$sql = $this->database->prepare(
			'SELECT id FROM ' . $this->get_table_name() . ' WHERE created_at < %s LIMIT 1',
			$cutoff
		);
		return null !== $this->database->get_var( $sql );
	}

	/**
	 * Indicates whether the site is still above its configured row cap.
	 *
	 * @param int $maximum Maximum retained rows.
	 * @return bool Whether the row cap is exceeded.
	 */
	public function is_over_limit( int $maximum = 10000 ): bool {
		// phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared -- The table name is derived from the trusted wpdb prefix and fixed suffix.
		$count = (int) $this->database->get_var( 'SELECT COUNT(*) FROM ' . $this->get_table_name() );
		return $count > $maximum;
	}

	/**
	 * Checks whether another bounded cleanup pass is required.
	 *
	 * @param string $cutoff UTC expiration cutoff.
	 * @param int    $maximum Maximum retained rows.
	 * @return bool Whether more cleanup work remains.
	 */
	public function has_cleanup_work( string $cutoff, int $maximum = 10000 ): bool {
		return $this->has_expired_before( $cutoff ) || $this->is_over_limit( $maximum );
	}

	/** Captures a high-water mark and clears only rows that existed at start. */
	public function clear_all(): array {
		$token = $this->acquire_management_lock();
		if ( false === $token ) {
			return array(
				'success' => false,
				'cleared' => 0,
				'error'   => 'clear_in_progress',
			);
		}
		$cleared = 0;
		try {
			$table = $this->get_table_name();
			// phpcs:ignore WordPress.DB.PreparedSQL.NotPrepared -- The table name is derived from the trusted wpdb prefix and fixed suffix.
			$high_water_value = $this->database->get_var( "SELECT COALESCE(MAX(id), 0) FROM {$table}" );
			if ( null === $high_water_value && ! empty( $this->database->last_error ) ) {
				return array(
					'success' => false,
					'cleared' => 0,
					'error'   => 'clear_failed',
				);
			}
			$high_water = (int) $high_water_value;
			do {
				$result = $this->database->query(
					$this->database->prepare( "DELETE FROM {$table} WHERE id <= %d ORDER BY id ASC LIMIT 500", $high_water )
				);
				if ( false === $result ) {
					return array(
						'success' => false,
						'cleared' => $cleared,
						'error'   => 'clear_failed',
					);
				}
				$cleared += (int) $result;
			} while ( 500 === (int) $result );
			return array(
				'success' => true,
				'cleared' => $cleared,
			);
		} finally {
			$this->release_management_lock( $token );
		}
	}

	/** Acquires the shared clear/cleanup lock, recovering an expired lock. */
	private function acquire_management_lock() {
		$lock_name = 'melipayamak_otp_logs_management_lock';
		$token     = wp_generate_password( 32, false, false );
		$lock      = get_option( $lock_name, false );
		if ( is_array( $lock ) && isset( $lock['created_at'] ) && (int) $lock['created_at'] < time() - 300 ) {
			delete_option( $lock_name );
		}
		if ( ! add_option(
			$lock_name,
			array(
				'token'      => $token,
				'created_at' => time(),
			),
			'',
			false
		) ) {
			return false;
		}
		return $token;
	}

	/**
	 * Releases the shared lock only when this operation still owns it.
	 *
	 * @param string $token Lock ownership token.
	 * @return void
	 */
	private function release_management_lock( string $token ): void {
		$lock_name = 'melipayamak_otp_logs_management_lock';
		$current   = get_option( $lock_name, false );
		if ( is_array( $current ) && isset( $current['token'] ) && hash_equals( $token, (string) $current['token'] ) ) {
			delete_option( $lock_name );
		}
	}
}

// phpcs:enable WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching
