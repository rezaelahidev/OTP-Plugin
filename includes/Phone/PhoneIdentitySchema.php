<?php
/**
 * Installs and upgrades the site-scoped phone identity table.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Phone;

/**
 * Owns the versioned schema lifecycle for phone identities.
 */
final class PhoneIdentitySchema {

	public const VERSION      = '1.0.0';
	public const OPTION_NAME  = 'melipayamak_otp_phone_identity_schema_version';
	public const TABLE_SUFFIX = 'melipayamak_otp_phone_identities';

	/**
	 * Registers the per-site upgrade check.
	 *
	 * Each site runs this check in its own request context. This also covers
	 * sites that become active after a network-wide plugin activation.
	 */
	public function register(): void {
		add_action( 'plugins_loaded', array( $this, 'maybe_upgrade' ) );
	}

	/**
	 * Creates or upgrades the current site's identity table.
	 *
	 * @return bool Whether the schema is ready.
	 */
	public function maybe_upgrade(): bool {
		global $wpdb;

		$installed_version = get_option( self::OPTION_NAME, '' );

		if ( version_compare( (string) $installed_version, self::VERSION, '>=' ) ) {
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

		$table_name      = $wpdb->prefix . self::TABLE_SUFFIX;
		$charset_collate = $wpdb->get_charset_collate();
		$sql             = "CREATE TABLE {$table_name} (
			id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
			user_id bigint(20) unsigned NOT NULL,
			phone_e164 varchar(16) NOT NULL,
			verified_at datetime DEFAULT NULL,
			created_at datetime NOT NULL,
			updated_at datetime NOT NULL,
			PRIMARY KEY  (id),
			UNIQUE KEY user_id (user_id),
			UNIQUE KEY phone_e164 (phone_e164)
		) {$charset_collate};";

		dbDelta( $sql );

		// Verify the table and constraints before persisting the schema version.
		// phpcs:disable WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching
		$table_exists = $wpdb->get_var(
			$wpdb->prepare(
				'SHOW TABLES LIKE %s',
				$wpdb->esc_like( $table_name )
			)
		);
		$columns      = $wpdb->get_results(
			$wpdb->prepare( 'SHOW COLUMNS FROM %i', $table_name )
		);
		$indexes      = $wpdb->get_results(
			$wpdb->prepare( 'SHOW INDEX FROM %i', $table_name )
		);
		// phpcs:enable WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching

		if (
			$table_name !== $table_exists
			|| ! $this->has_required_columns( $columns )
			|| ! $this->has_required_unique_indexes( $indexes )
		) {
			return false;
		}

		update_option( self::OPTION_NAME, self::VERSION, false );

		return true;
	}

	/**
	 * Returns the active site's table name.
	 *
	 * @return string
	 */
	public function get_table_name(): string {
		global $wpdb;

		return $wpdb->prefix . self::TABLE_SUFFIX;
	}

	/**
	 * Checks that all required identity columns exist.
	 *
	 * @param mixed $columns Results from SHOW COLUMNS.
	 * @return bool
	 */
	private function has_required_columns( $columns ): bool {
		if ( ! is_array( $columns ) ) {
			return false;
		}

		$required_columns = array(
			'id'          => false,
			'user_id'     => false,
			'phone_e164'  => false,
			'verified_at' => false,
			'created_at'  => false,
			'updated_at'  => false,
		);

		foreach ( $columns as $column ) {
			$column_data = is_object( $column ) ? get_object_vars( $column ) : (array) $column;

			if ( isset( $column_data['Field'] ) && array_key_exists( $column_data['Field'], $required_columns ) ) {
				$required_columns[ $column_data['Field'] ] = true;
			}
		}

		return ! in_array( false, $required_columns, true );
	}

	/**
	 * Checks that the primary key and both ownership indexes are unique.
	 *
	 * @param mixed $indexes Results from SHOW INDEX.
	 * @return bool
	 */
	private function has_required_unique_indexes( $indexes ): bool {
		if ( ! is_array( $indexes ) ) {
			return false;
		}

		$required_indexes = array(
			'PRIMARY'    => 'id',
			'user_id'    => 'user_id',
			'phone_e164' => 'phone_e164',
		);
		$found_indexes = array_fill_keys( array_keys( $required_indexes ), false );

		foreach ( $indexes as $index ) {
			$index_data    = is_object( $index ) ? get_object_vars( $index ) : (array) $index;

			if (
				isset( $index_data['Key_name'], $index_data['Column_name'], $index_data['Non_unique'] )
				&& array_key_exists( $index_data['Key_name'], $required_indexes )
				&& $required_indexes[ $index_data['Key_name'] ] === $index_data['Column_name']
				&& 0 === (int) $index_data['Non_unique']
			) {
				$found_indexes[ $index_data['Key_name'] ] = true;
			}
		}

		return ! in_array( false, $found_indexes, true );
	}
}
