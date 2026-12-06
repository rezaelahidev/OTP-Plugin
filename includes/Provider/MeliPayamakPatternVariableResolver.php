<?php
/**
 * Resolves approved WordPress and site values for an SMS pattern.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Provider;

/**
 * Resolves a deliberately allowlisted set of runtime values.
 *
 * Arbitrary user metadata is never readable through this resolver. Plugin
 * registration fields and a small set of WooCommerce billing fields are
 * explicitly supported.
 */
final class MeliPayamakPatternVariableResolver {

	/**
	 * Resolve one configured variable for the current OTP recipient.
	 *
	 * @param string   $type Variable type.
	 * @param string   $value Static text or configured custom-field key.
	 * @param int|null $user_id Verified WordPress user ID, when known.
	 * @param array    $custom_field_keys Allowlisted plugin registration field keys.
	 * @return string Safe, delimiter-free value.
	 */
	public function resolve( string $type, string $value, ?int $user_id, array $custom_field_keys ): string {
		if ( 'text' === $type ) {
			return self::is_valid_fixed_text( $value ) ? $this->sanitize_value( $value ) : '';
		}

		$user = null;
		if ( null !== $user_id && $user_id > 0 ) {
			$candidate = get_userdata( $user_id );
			$user      = is_object( $candidate ) ? $candidate : null;
		}

		$user_values = array(
			'user_login'        => $user ? (string) $user->user_login : '',
			'user_display_name' => $user ? (string) $user->display_name : '',
			'user_first_name'   => $user ? (string) $user->first_name : '',
			'user_last_name'    => $user ? (string) $user->last_name : '',
			'user_nickname'     => $user ? (string) $user->nickname : '',
			'user_role'         => $user && isset( $user->roles ) && is_array( $user->roles )
				? implode( ', ', $user->roles )
				: '',
		);

		if ( array_key_exists( $type, $user_values ) ) {
			return $this->sanitize_value( $user_values[ $type ], true );
		}

		$billing_fields = array(
			'user_billing_first_name' => 'billing_first_name',
			'user_billing_last_name'  => 'billing_last_name',
			'user_billing_company'    => 'billing_company',
		);

		if ( isset( $billing_fields[ $type ] ) ) {
			if ( ! $user ) {
				return '-';
			}

			return $this->sanitize_value(
				get_user_meta( (int) $user->ID, $billing_fields[ $type ], true ),
				true
			);
		}

		if ( 'user_custom_field' === $type ) {
			if ( ! $user || ! in_array( $value, $custom_field_keys, true ) ) {
				return '-';
			}

			return $this->sanitize_value(
				get_user_meta( (int) $user->ID, 'melipayamak_otp_field_' . $value, true ),
				true
			);
		}

		$site_values = array(
			'site_name'        => get_bloginfo( 'name' ),
			'site_description' => get_bloginfo( 'description' ),
		);

		return array_key_exists( $type, $site_values )
			? $this->sanitize_value( $site_values[ $type ], true )
			: '-';
	}

	/**
	 * Sanitizes a concatenated argument after all configured parts are resolved.
	 *
	 * @param string $value Concatenated pattern argument.
	 * @return string Safe argument capped at 100 bytes.
	 */
	public function sanitize_argument( string $value ): string {
		return $this->sanitize_value( $value );
	}

	/**
	 * Validate fixed text and automatically recognize relative-path-shaped values.
	 * Legacy is_link flags are ignored; domain-like text is rejected in every part.
	 *
	 * @param string $value Candidate fixed text.
	 * @return bool Whether the value is safe for a provider pattern argument.
	 */
	public static function is_valid_fixed_text( string $value ): bool {
		if (
			'' === trim( $value ) ||
			strlen( $value ) > 100 ||
			str_contains( $value, ';' ) ||
			preg_match( '/[\\x00-\\x1F\\x7F]/', $value ) ||
			preg_match( '/\\p{L}\\.\\p{L}/u', $value ) ||
			preg_match( '/^[a-z][a-z0-9+.-]*:/i', $value )
		) {
			return false;
		}

		$looks_like_path = str_starts_with( $value, '/' ) ||
			( str_contains( $value, '/' ) && ! preg_match( '/\\s/u', $value ) ) ||
			( str_contains( $value, '?' ) && str_contains( $value, '=' ) && ! preg_match( '/\\s/u', $value ) );
		if ( ! $looks_like_path ) {
			return true;
		}

		if (
			str_starts_with( $value, '//' ) ||
			str_contains( $value, '\\\\' ) ||
			preg_match( '/\\s/u', $value ) ||
			preg_match( '/^[a-z][a-z0-9+.-]*:/i', $value )
		) {
			return false;
		}

		return 1 === preg_match(
			'/\\A\\/?(?:[\\p{L}\\p{N}_~%\\-]+\\/)*[\\p{L}\\p{N}_~%\\-]+\\/?(?:\\?[\\p{L}\\p{N}_~%=&+\\-._\\/:@]*)?\\z/u',
			$value
		);
	}

	/**
	 * Convert a scalar into one safe BaseServiceNumber argument.
	 *
	 * @param mixed $value Raw WordPress value.
	 * @param bool  $use_fallback Use a non-empty fallback when the value is absent.
	 * @return string
	 */
	private function sanitize_value( $value, bool $use_fallback = false ): string {
		if ( ! is_scalar( $value ) ) {
			return $use_fallback ? '-' : '';
		}

		$value = sanitize_text_field( (string) $value );
		$value = str_replace( ';', ' ', $value );
		$value = preg_replace( '/[\r\n\t]+/u', ' ', $value );
		$value = trim( is_string( $value ) ? $value : '' );

		if ( '' === $value && $use_fallback ) {
			return '-';
		}

		if ( strlen( $value ) > 100 ) {
			if ( function_exists( 'mb_strcut' ) ) {
				$value = mb_strcut( $value, 0, 100, 'UTF-8' );
			} else {
				$value = substr( $value, 0, 100 );
				while ( '' !== $value && 1 !== preg_match( '//u', $value ) ) {
					$value = substr( $value, 0, -1 );
				}
			}
		}

		return $value;
	}
}
