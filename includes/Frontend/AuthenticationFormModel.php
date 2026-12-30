<?php
/**
 * Provides normalized presentation state for frontend authentication views.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Frontend;

/**
 * Read-only model for the frontend authentication experience.
 *
 * This class derives display state from persisted settings. It never authenticates
 * users, performs I/O, or decides whether a submitted identity is valid.
 */
final class AuthenticationFormModel {

	/**
	 * Settings snapshot used to render one form instance.
	 *
	 * @var array
	 */
	private $settings;

	/**
	 * Creates the view model from the normalized plugin settings.
	 *
	 * @param array $settings Normalized plugin settings.
	 */
	public function __construct( array $settings ) {
		$this->settings = $settings;
	}

	/**
	 * Returns the allowlisted verification mode.
	 */
	public function verification_mode(): string {
		$login = isset( $this->settings['login_register'] ) && is_array( $this->settings['login_register'] )
			? $this->settings['login_register']
			: array();

		$mode = isset( $login['verification_mode'] ) && is_string( $login['verification_mode'] )
			? $login['verification_mode']
			: 'otp';

		return in_array( $mode, array( 'otp', 'password', 'both' ), true ) ? $mode : 'otp';
	}

	/**
	 * Returns whether registration is enabled.
	 */
	public function registration_enabled(): bool {
		$login = isset( $this->settings['login_register'] ) && is_array( $this->settings['login_register'] )
			? $this->settings['login_register']
			: array();

		return ! empty( $login['registration_enabled'] );
	}

	/**
	 * Returns validated custom registration fields.
	 *
	 * @return array
	 */
	public function custom_fields(): array {
		$advanced = isset( $this->settings['advanced'] ) && is_array( $this->settings['advanced'] )
			? $this->settings['advanced']
			: array();

		return isset( $advanced['custom_fields'] ) && is_array( $advanced['custom_fields'] )
			? $advanced['custom_fields']
			: array();
	}

	/**
	 * Returns whether registration needs a separate form.
	 *
	 * Custom registration fields are the only reason to expose the two-form tab UI.
	 */
	public function uses_separate_forms(): bool {
		return $this->registration_enabled() && ! empty( $this->custom_fields() );
	}

	/**
	 * Returns the visitor-facing delivery channels only when the configured default is valid.
	 *
	 * @return string[]
	 */
	public function delivery_channels(): array {
		if ( 'password' === $this->verification_mode() ) {
			return array();
		}

		$delivery = isset( $this->settings['delivery'] ) && is_array( $this->settings['delivery'] )
			? $this->settings['delivery']
			: array();
		$channels = isset( $delivery['channels'] ) && is_array( $delivery['channels'] )
			? $delivery['channels']
			: array();
		$enabled  = array();
		foreach ( array( 'sms', 'voice' ) as $channel ) {
			if ( ! empty( $channels[ $channel ]['enabled'] ) ) {
				$enabled[] = $channel;
			}
		}
		$default = isset( $delivery['default_channel'] ) && is_string( $delivery['default_channel'] )
			? $delivery['default_channel']
			: '';

		return in_array( $default, $enabled, true ) ? $enabled : array();
	}

	/**
	 * Returns the enabled default visitor-facing channel, or an empty value when unavailable.
	 */
	public function default_delivery_channel(): string {
		$delivery = isset( $this->settings['delivery'] ) && is_array( $this->settings['delivery'] )
			? $this->settings['delivery']
			: array();
		$default  = isset( $delivery['default_channel'] ) && is_string( $delivery['default_channel'] )
			? $delivery['default_channel']
			: '';

		return in_array( $default, $this->delivery_channels(), true ) ? $default : '';
	}

	/**
	 * Returns an allowlisted template identifier.
	 *
	 * @param array $attributes Presentation-only embed overrides.
	 */
	public function template_id( array $attributes = array() ): string {
		$login = isset( $this->settings['login_register'] ) && is_array( $this->settings['login_register'] )
			? $this->settings['login_register']
			: array();

		$template = isset( $attributes['template'] ) && is_string( $attributes['template'] )
			? $attributes['template']
			: ( isset( $login['template_id'] ) && is_string( $login['template_id'] ) ? $login['template_id'] : 'basic' );

		return in_array( $template, array( 'basic', 'digikala', 'snapp', 'tapsi', 'occasion' ), true ) ? $template : 'basic';
	}
}
