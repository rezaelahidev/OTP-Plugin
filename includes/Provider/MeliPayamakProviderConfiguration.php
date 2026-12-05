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
	 * @param string $variant Approved pattern method variant.
	 * @param array  $variables Ordered pattern variables.
	 */
	private function __construct(
		private string $mode,
		private string $username,
		private string $password,
		private string $sender,
		private int $body_id,
		private string $variant,
		private array $variables
	) {}

	/**
	 * Build a configuration only when every required field is valid.
	 *
	 * Expected input is the private, server-side settings structure. It must
	 * never be serialized into a REST response or frontend bootstrap payload.
	 *
	 * @param array $settings Persisted plugin settings.
	 * @return self|null Valid configuration, or null when delivery is disabled.
	 */
	public static function from_settings( array $settings ): ?self {
		$otp = isset( $settings['otp'] ) && is_array( $settings['otp'] )
			? $settings['otp']
			: array();
		$credentials = isset( $settings['credentials'] ) && is_array( $settings['credentials'] )
			? $settings['credentials']
			: array();
		$legacy = isset( $credentials['legacy_webservice'] ) && is_array( $credentials['legacy_webservice'] )
			? $credentials['legacy_webservice']
			: array();
		$provider = isset( $settings['provider'] ) && is_array( $settings['provider'] )
			? $settings['provider']
			: array();

		if ( ! isset( $credentials['auth_model'] ) || 'legacy_webservice' !== $credentials['auth_model'] ) {
			return null;
		}

		$mode = isset( $provider['delivery_method'] ) && is_string( $provider['delivery_method'] )
			? $provider['delivery_method']
			: 'unconfigured';

		if ( ! in_array( $mode, array( 'direct_otp', 'pattern' ), true ) ) {
			return null;
		}

		$username = isset( $legacy['username'] ) && is_string( $legacy['username'] )
			? trim( $legacy['username'] )
			: '';
		$password = isset( $legacy['password'] ) && is_string( $legacy['password'] )
			? $legacy['password']
			: '';
		$sender = isset( $otp['sender_line'] ) && is_string( $otp['sender_line'] )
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
				'',
				array()
			);
		}

		$body_id = isset( $provider['pattern_body_id'] ) && is_int( $provider['pattern_body_id'] )
			? $provider['pattern_body_id']
			: 0;
		$variant = isset( $provider['pattern_variant'] ) && is_string( $provider['pattern_variant'] )
			? $provider['pattern_variant']
			: '';
		$variables = isset( $provider['pattern_variables'] ) && is_array( $provider['pattern_variables'] )
			? $provider['pattern_variables']
			: array();

		if (
			$body_id < 1 ||
			$body_id > 2147483647 ||
			! in_array( $variant, array( 'base_number', 'base_number2', 'base_number3', 'base_number4' ), true )
		) {
			return null;
		}

		if ( ! array_is_list( $variables ) || count( $variables ) < 1 || count( $variables ) > 10 ) {
			return null;
		}

		$otp_placeholders = 0;
		foreach ( $variables as $variable ) {
			if (
				! is_array( $variable ) ||
				2 !== count( $variable ) ||
				! isset( $variable['type'], $variable['value'] ) ||
				! is_string( $variable['type'] ) ||
				! is_string( $variable['value'] )
			) {
				return null;
			}

			if ( 'otp' === $variable['type'] ) {
				if ( '' !== $variable['value'] ) {
					return null;
				}
				++$otp_placeholders;
			} elseif (
				'text' !== $variable['type'] ||
				'' === trim( $variable['value'] ) ||
				strlen( $variable['value'] ) > 100 ||
				( 'base_number' !== $variant && false !== strpos( $variable['value'], ';' ) )
			) {
				return null;
			}
		}

		if ( 1 !== $otp_placeholders ) {
			return null;
		}

		return new self(
			$mode,
			$username,
			$password,
			'',
			$body_id,
			$variant,
			$variables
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
	 * Returns the approved pattern body ID.
	 *
	 * @return int Pattern body ID.
	 */
	public function body_id(): int {
		return $this->body_id;
	}

	/**
	 * Returns the approved pattern method variant.
	 *
	 * @return string Method variant.
	 */
	public function variant(): string {
		return $this->variant;
	}

	/**
	 * Returns ordered pattern variables.
	 *
	 * @return array Ordered pattern variables.
	 */
	public function variables(): array {
		return $this->variables;
	}
}
