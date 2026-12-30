<?php
/**
 * Installs the site-scoped authentication challenge table.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Authentication;

/**
 * Owns the versioned schema lifecycle for authentication challenges.
 */
final class AuthenticationSchema {

	public const VERSION      = '1.2.0';
	public const OPTION_NAME  = 'melipayamak_otp_authentication_schema_version';
	public const TABLE_SUFFIX = 'melipayamak_otp_challenges';

	/**
	 * Registers the per-site upgrade check.
	 */
	public function register(): void {
		add_action( 'plugins_loaded', array( $this, 'maybe_upgrade' ) );
	}

	/**
	 * Creates the current site's authentication challenge table.
	 *
	 * @return bool Whether the schema is ready.
	 */
	public function maybe_upgrade(): bool {
		global $wpdb;

		if ( version_compare( (string) get_option( self::OPTION_NAME, '' ), self::VERSION, '>=' ) ) {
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
			id char(64) NOT NULL,
			phone_hash char(64) NOT NULL,
			code_hash char(64) NOT NULL,
			purpose varchar(16) NOT NULL,
			ip_hash char(64) NOT NULL,
			attempts tinyint unsigned NOT NULL DEFAULT 0,
			expires_at datetime NOT NULL,
			resend_after datetime NOT NULL,
			consumed_at datetime DEFAULT NULL,
			created_at datetime NOT NULL,
			provider_receipt_id varchar(255) DEFAULT NULL,
			delivery_channel varchar(8) DEFAULT NULL,
			PRIMARY KEY  (id),
			KEY phone_created (phone_hash, created_at),
			KEY ip_created (ip_hash, created_at),
			KEY expiry (expires_at)
		) {$charset_collate};";

		dbDelta( $sql );

		// phpcs:disable WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching
		$table_exists = $wpdb->get_var(
			$wpdb->prepare( 'SHOW TABLES LIKE %s', $wpdb->esc_like( $table_name ) )
		);
		$columns      = $wpdb->get_results( $wpdb->prepare( 'SHOW COLUMNS FROM %i', $table_name ) );
		$indexes      = $wpdb->get_results( $wpdb->prepare( 'SHOW INDEX FROM %i', $table_name ) );
		// phpcs:enable WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching

		if ( $table_name !== $table_exists || ! $this->has_required_columns( $columns ) || ! $this->has_required_indexes( $indexes ) ) {
			return false;
		}

		if ( ! $this->backfill_delivery_channels( $wpdb, $table_name ) ) {
			return false;
		}

		update_option( self::OPTION_NAME, self::VERSION, false );

		return true;
	}

	/**
	 * Returns the active site's challenge table.
	 *
	 * @return string
	 */
	public function get_table_name(): string {
		global $wpdb;

		return $wpdb->prefix . self::TABLE_SUFFIX;
	}

	/**
	 * Checks required challenge columns.
	 *
	 * @param mixed $columns SHOW COLUMNS results.
	 * @return bool
	 */
	private function has_required_columns( $columns ): bool {
		if ( ! is_array( $columns ) ) {
			return false;
		}

		$required = array_fill_keys(
			array( 'id', 'phone_hash', 'code_hash', 'purpose', 'ip_hash', 'attempts', 'expires_at', 'resend_after', 'consumed_at', 'created_at', 'provider_receipt_id', 'delivery_channel' ),
			false
		);

		foreach ( $columns as $column ) {
			$data = is_object( $column ) ? get_object_vars( $column ) : (array) $column;
			if ( isset( $data['Field'] ) && array_key_exists( $data['Field'], $required ) ) {
				$required[ $data['Field'] ] = true;
			}
		}

		return ! in_array( false, $required, true );
	}

	/**
	 * Binds pre-upgrade active challenges to the channel that was active in schema-v4 settings.
	 *
	 * The settings migration preserves the former sender mode as the default visitor channel.
	 * If no safe channel can be recovered, active legacy challenges are consumed.
	 *
	 * @param object $database WordPress database connection.
	 * @param string $table_name Challenge table.
	 * @return bool Whether active challenges were safely migrated.
	 */
	private function backfill_delivery_channels( $database, string $table_name ): bool {
		$settings = get_option( 'melipayamak_otp_settings', array() );
		$channel  = is_array( $settings ) && isset( $settings['delivery']['default_channel'] ) && is_string( $settings['delivery']['default_channel'] )
			? $settings['delivery']['default_channel']
			: '';

		if ( in_array( $channel, array( 'sms', 'voice' ), true ) ) {
			$result = $database->query(
				$database->prepare(
					'UPDATE %i SET delivery_channel = %s WHERE delivery_channel IS NULL AND consumed_at IS NULL AND expires_at > %s',
					$table_name,
					$channel,
					gmdate( 'Y-m-d H:i:s' )
				)
			);
			return false !== $result;
		}

		$result = $database->query(
			$database->prepare(
				'UPDATE %i SET consumed_at = %s WHERE delivery_channel IS NULL AND consumed_at IS NULL AND expires_at > %s',
				$table_name,
				gmdate( 'Y-m-d H:i:s' ),
				gmdate( 'Y-m-d H:i:s' )
			)
		);
		return false !== $result;
	}

	/**
	 * Checks required challenge indexes.
	 *
	 * @param mixed $indexes SHOW INDEX results.
	 * @return bool
	 */
	private function has_required_indexes( $indexes ): bool {
		if ( ! is_array( $indexes ) ) {
			return false;
		}

		$required = array(
			'PRIMARY'       => 'id',
			'phone_created' => 'phone_hash',
			'ip_created'    => 'ip_hash',
			'expiry'        => 'expires_at',
		);
		$found    = array_fill_keys( array_keys( $required ), false );

		foreach ( $indexes as $index ) {
			$data = is_object( $index ) ? get_object_vars( $index ) : (array) $index;
			if ( isset( $data['Key_name'], $data['Column_name'] ) && isset( $required[ $data['Key_name'] ] ) && $required[ $data['Key_name'] ] === $data['Column_name'] ) {
				$found[ $data['Key_name'] ] = true;
			}
		}

		return ! in_array( false, $found, true );
	}
}
