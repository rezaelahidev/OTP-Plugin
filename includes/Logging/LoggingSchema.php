<?php
/**
 * Installs and upgrades the site-scoped operational log table.
 *
 * @package MelipayamakOTP
 */
declare(strict_types=1);

namespace Melipayamak\Otp\Logging;

/**
 * Owns the versioned schema lifecycle for operational logs.
 */
final class LoggingSchema {
	public const VERSION = '1.0.0';
	public const OPTION_NAME = 'melipayamak_otp_logs_schema_version';
	public const TABLE_SUFFIX = 'melipayamak_otp_logs';
	public const CLEANUP_HOOK = 'melipayamak_otp_logs_cleanup';
	public const CLEANUP_CONTINUE_HOOK = 'melipayamak_otp_logs_cleanup_continue';

	/** Registers per-site schema and cleanup hooks. */
	public function register(): void {
		add_action( 'plugins_loaded', array( $this, 'maybe_upgrade' ) );
		add_action( self::CLEANUP_HOOK, array( $this, 'run_cleanup' ) );
		add_action( self::CLEANUP_CONTINUE_HOOK, array( $this, 'run_cleanup' ) );
	}

	/** Creates or upgrades the active site's table. */
	public function maybe_upgrade(): bool {
		global $wpdb;

		if ( version_compare( (string) get_option( self::OPTION_NAME, '' ), self::VERSION, '>=' ) ) {
			$this->ensure_cleanup_schedule();
			return true;
		}

		if ( ! function_exists( 'dbDelta' ) ) {
			if ( ! defined( 'ABSPATH' ) ) {
				return false;
			}
			require_once ABSPATH . 'wp-admin/includes/upgrade.php';
		}
		if ( ! function_exists( 'dbDelta' ) ) {
			return false;
		}

		$table = $this->get_table_name();
		$charset_collate = $wpdb->get_charset_collate();
		$sql = "CREATE TABLE {$table} (
			id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
			created_at datetime NOT NULL,
			severity varchar(10) NOT NULL,
			category varchar(32) NOT NULL,
			`event` varchar(100) NOT NULL,
			component varchar(32) DEFAULT NULL,
			reason varchar(64) DEFAULT NULL,
			status_code smallint(5) unsigned DEFAULT NULL,
			status_label varchar(32) DEFAULT NULL,
			count int(10) unsigned DEFAULT NULL,
			batch int(10) unsigned DEFAULT NULL,
			PRIMARY KEY  (id),
			KEY created_at (created_at),
			KEY severity_id (severity,id),
			KEY category_id (category,id),
			KEY event_id (`event`,id)
		) {$charset_collate};";
		dbDelta( $sql );

		// phpcs:disable WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching
		$table_exists = $wpdb->get_var( $wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $table ) ) );
		$columns = $wpdb->get_col( $wpdb->prepare( 'SHOW COLUMNS FROM %i', $table ), 0 );
		$indexes = $wpdb->get_results( $wpdb->prepare( 'SHOW INDEX FROM %i', $table ) );
		// phpcs:enable WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching

		$required_columns = array( 'id', 'created_at', 'severity', 'category', 'event', 'component', 'reason', 'status_code', 'status_label', 'count', 'batch' );
		if ( $table !== $table_exists || ! is_array( $columns ) || array_diff( $required_columns, $columns ) ) {
			return false;
		}

		$required_indexes = array( 'PRIMARY' => 'id', 'created_at' => 'created_at', 'severity_id' => 'severity', 'category_id' => 'category', 'event_id' => 'event' );
		$found = array_fill_keys( array_keys( $required_indexes ), false );
		foreach ( is_array( $indexes ) ? $indexes : array() as $index ) {
			$data = is_object( $index ) ? get_object_vars( $index ) : (array) $index;
			if ( isset( $data['Key_name'], $data['Column_name'] ) && isset( $required_indexes[ $data['Key_name'] ] ) && $required_indexes[ $data['Key_name'] ] === $data['Column_name'] ) {
				$found[ $data['Key_name'] ] = true;
			}
		}
		if ( in_array( false, $found, true ) ) {
			return false;
		}

		update_option( self::OPTION_NAME, self::VERSION, false );
		$this->ensure_cleanup_schedule();
		return true;
	}

	/** Returns the active site's table name. */
	public function get_table_name(): string {
		global $wpdb;
		return $wpdb->prefix . self::TABLE_SUFFIX;
	}

	/** Schedules daily cleanup only while records exist or logging is enabled. */
	public function ensure_cleanup_schedule(): void {
		if ( ! function_exists( 'wp_next_scheduled' ) || ! function_exists( 'wp_schedule_event' ) ) {
			return;
		}
		$settings = \Melipayamak\Otp\Admin\Settings::get_settings();
		$has_records = $this->has_records();
		if ( ! empty( $settings['logs']['error_reports_enabled'] ) || $has_records ) {
			if ( ! wp_next_scheduled( self::CLEANUP_HOOK ) ) {
				wp_schedule_event( time() + HOUR_IN_SECONDS, 'daily', self::CLEANUP_HOOK );
			}
		} elseif ( function_exists( 'wp_clear_scheduled_hook' ) ) {
			wp_clear_scheduled_hook( self::CLEANUP_HOOK );
			wp_clear_scheduled_hook( self::CLEANUP_CONTINUE_HOOK );
		}
	}

	/** Runs one bounded retention/capacity cleanup pass. */
	public function run_cleanup(): void {
		$repository = new LoggingRepository();
		$cutoff = gmdate( 'Y-m-d H:i:s', time() - ( 30 * DAY_IN_SECONDS ) );
		$repository->cleanup_expired( $cutoff, 500 );
		$repository->trim_to_limit( 10000, 500 );
		if ( $repository->has_cleanup_work( $cutoff, 10000 ) && function_exists( 'wp_schedule_single_event' ) && ! wp_next_scheduled( self::CLEANUP_CONTINUE_HOOK ) ) {
			wp_schedule_single_event( time() + 60, self::CLEANUP_CONTINUE_HOOK );
		} elseif ( function_exists( 'wp_clear_scheduled_hook' ) ) {
			wp_clear_scheduled_hook( self::CLEANUP_CONTINUE_HOOK );
		}
		$this->ensure_cleanup_schedule();
	}

	/** Removes the scheduled job on plugin deactivation without deleting history. */
	public function deactivate(): void {
		if ( function_exists( 'wp_clear_scheduled_hook' ) ) {
			wp_clear_scheduled_hook( self::CLEANUP_HOOK );
		}
	}

	/** Checks whether any operational history remains. */
	/** Checks whether any operational history remains in the current site table. */
	private function has_records(): bool {
		global $wpdb;
		$table = $this->get_table_name();
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching
		// phpcs:ignore WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching, WordPress.DB.PreparedSQL.NotPrepared -- The table name is derived from the trusted wpdb prefix and fixed suffix.
		$count = $wpdb->get_var( "SELECT id FROM {$table} LIMIT 1" );
		return null !== $count;
	}
}
