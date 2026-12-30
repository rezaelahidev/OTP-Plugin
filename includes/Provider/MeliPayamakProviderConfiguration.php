<?php
/**
 * Validated runtime configuration for the MeliPayamak OTP provider.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Provider;

/**
 * Keeps provider credentials and delivery-mode details outside the auth domain.
 */
final class MeliPayamakProviderConfiguration {

	/**
	 * Creates the immutable provider configuration.
	 *
	 * @param string $mode Delivery mode.
	 * @param string $username Legacy WebService username.
	 * @param string $password Legacy WebService API key/password.
	 * @param string $sender Sender line.
	 * @param int    $body_id Approved pattern body ID.
	 * @param array  $variables Ordered pattern variables.
	 * @param array  $custom_fields Allowlisted registration custom-field keys.
	 * @param array  $smart_senders Primary and fallback SmartSMS sender lines.
	 * @param string $custom_message Custom SMS body containing the OTP token.
	 */
	private function __construct(
		private string $mode,
		private string $username,
		private string $password,
		private string $sender,
		private int $body_id,
		private array $variables,
		private array $custom_fields,
		private array $smart_senders = array(),
		private string $custom_message = ''
	) {}

	/**
	 * Build a configuration only when every required field is valid.
	 *
	 * Expected input is the private, server-side settings structure. It must
	 * never be serialized into a REST response or frontend bootstrap payload.
	 *
	 * @param array       $settings Persisted plugin settings.
	 * @param string|null $channel Required delivery channel.
	 * @return self|null Valid configuration, or null when delivery is disabled.
	 */
	public static function from_settings( array $settings, ?string $channel = null ): ?self {
		$otp               = isset( $settings['otp'] ) && is_array( $settings['otp'] )
			? $settings['otp']
			: array();
		$credentials       = isset( $settings['credentials'] ) && is_array( $settings['credentials'] )
			? $settings['credentials']
			: array();
		$legacy            = isset( $credentials['legacy_webservice'] ) && is_array( $credentials['legacy_webservice'] )
			? $credentials['legacy_webservice']
			: array();
		$provider          = isset( $settings['provider'] ) && is_array( $settings['provider'] )
			? $settings['provider']
			: array();
		$advanced          = isset( $settings['advanced'] ) && is_array( $settings['advanced'] ) ? $settings['advanced'] : array();
		$custom_fields     = isset( $advanced['custom_fields'] ) && is_array( $advanced['custom_fields'] ) ? $advanced['custom_fields'] : array();
		$custom_field_keys = array();
		foreach ( $custom_fields as $custom_field ) {
			if ( is_array( $custom_field ) && isset( $custom_field['key'] ) && is_string( $custom_field['key'] ) ) {
				$custom_field_keys[] = $custom_field['key'];
			}
		}

		if ( ! isset( $credentials['auth_model'] ) || 'legacy_webservice' !== $credentials['auth_model'] ) {
			return null;
		}

		$sender_mode = isset( $otp['sender_mode'] ) && is_string( $otp['sender_mode'] )
			? $otp['sender_mode']
			: 'unconfigured';
		$delivery    = isset( $settings['delivery'] ) && is_array( $settings['delivery'] ) ? $settings['delivery'] : array();
		if ( isset( $delivery['channels'] ) && is_array( $delivery['channels'] ) ) {
			$legacy_implicit_channel = null === $channel && ! array_key_exists( 'default_channel', $delivery );
			$channel                 = null === $channel && isset( $delivery['default_channel'] ) && is_string( $delivery['default_channel'] )
				? $delivery['default_channel']
				: $channel;
			if ( $legacy_implicit_channel ) {
				$channel = 'voice' === $sender_mode ? 'voice' : 'sms';
			}
			if ( ! in_array( $channel, array( 'sms', 'voice' ), true ) || ( ! $legacy_implicit_channel && empty( $delivery['channels'][ $channel ]['enabled'] ) ) ) {
				return null;
			}
			if ( 'voice' === $channel ) {
				$sender_mode = 'voice';
			} elseif ( ! in_array( $sender_mode, array( 'default', 'specific', 'service', 'smart' ), true ) ) {
				return null;
			}
		} elseif ( null !== $channel && ! in_array( $channel, array( 'sms', 'voice' ), true ) ) {
			return null;
		}
		$mode_map = array(
			'default'  => 'direct_otp',
			'specific' => 'custom_sms',
			'service'  => 'pattern',
			'smart'    => 'smart',
			'voice'    => 'voice',
		);
		$mode     = isset( $mode_map[ $sender_mode ] ) ? $mode_map[ $sender_mode ] : 'unconfigured';

		if ( ! in_array( $sender_mode, array( 'default', 'specific', 'service', 'smart', 'voice' ), true ) ) {
			return null;
		}

		$username = isset( $legacy['username'] ) && is_string( $legacy['username'] )
			? trim( $legacy['username'] )
			: '';
		$password = isset( $legacy['password'] ) && is_string( $legacy['password'] )
			? $legacy['password']
			: '';
		$sender   = isset( $otp['sender_line'] ) && is_string( $otp['sender_line'] )
			? trim( $otp['sender_line'] )
			: '';

		if (
			'' === $username ||
			strlen( $username ) > 255 ||
			'' === trim( $password ) ||
			strlen( $password ) > 4096
		) {
			return null;
		}

		if ( 'voice' === $mode ) {
			return new self(
				$mode,
				$username,
				$password,
				'',
				0,
				array(),
				array()
			);
		}

		if ( 'smart' === $mode ) {
			$smart_senders = isset( $otp['smart_backup_lines'] ) && is_array( $otp['smart_backup_lines'] )
				? $otp['smart_backup_lines']
				: array();

			if ( ! array_is_list( $smart_senders ) || 3 !== count( $smart_senders ) ) {
				return null;
			}

			$normalized_senders = array();
			foreach ( $smart_senders as $index => $smart_sender ) {
				if (
					! is_string( $smart_sender ) ||
					strlen( trim( $smart_sender ) ) > 32
				) {
					return null;
				}
				$normalized_senders[] = trim( $smart_sender );
			}

			if ( '' === $normalized_senders[0] ) {
				return null;
			}

			return new self(
				$mode,
				$username,
				$password,
				'',
				0,
				array(),
				array(),
				$normalized_senders
			);
		}

		if ( 'direct_otp' === $mode ) {
			if ( '' === $sender || strlen( $sender ) > 32 ) {
				return null;
			}
			return new self(
				$mode,
				$username,
				$password,
				$sender,
				0,
				array(),
				array()
			);
		}

		if ( 'custom_sms' === $mode ) {
			$message = isset( $otp['custom_message'] ) && is_string( $otp['custom_message'] )
				? $otp['custom_message']
				: '';
			if (
				'' === trim( $message ) ||
				strlen( $message ) > 4000 ||
				false === strpos( $message, '{{otp}}' ) ||
				'' === $sender ||
				strlen( $sender ) > 32
			) {
				return null;
			}
			return new self( $mode, $username, $password, $sender, 0, array(), array(), array(), $message );
		}

		$body_id   = isset( $provider['pattern_body_id'] ) && is_int( $provider['pattern_body_id'] )
			? $provider['pattern_body_id']
			: 0;
		$variables = isset( $provider['pattern_variables'] ) && is_array( $provider['pattern_variables'] )
			? $provider['pattern_variables']
			: array();

		if (
			$body_id < 1 ||
			$body_id > 2147483647
		) {
			return null;
		}

		if ( ! array_is_list( $variables ) || count( $variables ) < 1 || count( $variables ) > 10 ) {
			return null;
		}

		$otp_placeholders     = 0;
		$allowed_types        = array(
			'otp',
			'text',
			'user_login',
			'user_display_name',
			'user_first_name',
			'user_last_name',
			'user_nickname',
			'user_role',
			'user_custom_field',
			'user_billing_first_name',
			'user_billing_last_name',
			'user_billing_company',
			'site_name',
			'site_description',
		);
		$normalized_variables = array();
		foreach ( $variables as $variable_index => $variable ) {
			// Normalize legacy flat rows to a one-part argument without changing stored options.
			if ( is_array( $variable ) && isset( $variable['type'], $variable['value'] ) && ! isset( $variable['parts'] ) ) {
				$variable = array( 'parts' => array( $variable ) );
			}
			if ( ! is_array( $variable ) || ! isset( $variable['parts'] ) || ! is_array( $variable['parts'] ) ||
				! array_is_list( $variable['parts'] ) || count( $variable['parts'] ) < 1 || count( $variable['parts'] ) > 10 ) {
				return null;
			}
			$normalized_parts = array();
			foreach ( $variable['parts'] as $part ) {
				if ( ! is_array( $part ) || ! isset( $part['type'], $part['value'] ) ||
					! is_string( $part['type'] ) || ! in_array( $part['type'], $allowed_types, true ) ||
					! is_string( $part['value'] ) ) {
					return null;
				}
				$type  = $part['type'];
				$value = $part['value'];
				if ( 'otp' === $type ) {
					if ( '' !== $value ) {
						return null; }
					++$otp_placeholders;
				} elseif ( 'text' === $type ) {
					if ( ! MeliPayamakPatternVariableResolver::is_valid_fixed_text( $value ) ) {
						return null; }
				} elseif ( 'user_custom_field' === $type ) {
					if ( ! in_array( $value, $custom_field_keys, true ) ) {
						return null; }
				} elseif ( '' !== $value ) {
					return null;
				}
				$normalized_parts[] = array(
					'type'  => $type,
					'value' => $value,
				);
			}
			$normalized_variables[] = array( 'parts' => $normalized_parts );
		}

		if ( $otp_placeholders < 1 ) {
			return null;
		}

		return new self(
			$mode,
			$username,
			$password,
			'',
			$body_id,
			$normalized_variables,
			$custom_field_keys
		);
	}

	/**
	 * Returns the configured delivery mode.
	 *
	 * @return string Delivery mode.
	 */
	public function mode(): string {
		return $this->mode;
	}

	/**
	 * Returns the Legacy WebService username.
	 *
	 * @return string Username.
	 */
	public function username(): string {
		return $this->username;
	}

	/**
	 * Returns the Legacy WebService password or API key.
	 *
	 * @return string Credential value.
	 */
	public function password(): string {
		return $this->password;
	}

	/**
	 * Returns the sender line; empty for approved-pattern delivery.
	 *
	 * @return string Sender line.
	 */
	public function sender(): string {
		return $this->sender;
	}

	/**
	 * Returns the primary and fallback SmartSMS sender lines.
	 *
	 * @return array SmartSMS sender lines in provider request order.
	 */
	public function smart_senders(): array {
		return $this->smart_senders;
	}

	/**
	 * Returns the approved pattern body ID.
	 *
	 * @return int Pattern body ID.
	 */
	public function body_id(): int {
		return $this->body_id;
	}

	/**
	 * Returns the allowlisted registration custom-field keys.
	 *
	 * @return array Custom field keys.
	 */
	public function custom_fields(): array {
		return $this->custom_fields;
	}

	/**
	 * Returns ordered pattern variables.
	 *
	 * @return array Ordered pattern variables.
	 */
	public function variables(): array {
		return $this->variables;
	}

	/** Returns the administrator-defined SMS body with its OTP token. */
	public function custom_message(): string {
		return $this->custom_message;
	}
}
