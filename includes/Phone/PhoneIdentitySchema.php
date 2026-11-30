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

		// Schema setup must confirm that dbDelta created the table before storing its version.\n\t\t// phpcs:disable WordPress.DB.DirectDatabaseQuery.DirectQuery, WordPress.DB.DirectDatabaseQuery.NoCaching\n\t\t$table_exists = $wpdb->get_var(
			$wpdb->prepare(
				'SHOW TABLES LIKE %s',
				$wpdb->esc_like( $table_name )
			)
		);

		if ( $table_name !== $table_exists ) {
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
}
