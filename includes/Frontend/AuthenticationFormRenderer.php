<?php
/**
 * Renders the shared frontend authentication form experience.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Frontend;

use Melipayamak\Otp\Admin\Settings;

/**
 * Builds unified or separate login and registration forms from saved settings.
 */
final class AuthenticationFormRenderer {

	/**
	 * Plugin asset URL.
	 *
	 * @var string
	 */
	private $plugin_url;

	/**
	 * Initializes the form renderer.
	 *
	 * @param string $plugin_url Plugin base URL.
	 */
	public function __construct( string $plugin_url ) {
		$this->plugin_url = trailingslashit( $plugin_url );
	}

	/**
	 * Renders the configured authentication experience.
	 *
	 * @return string
	 */
	public function render(): string {
		$settings    = Settings::get_settings();
		$login       = $settings['login_register'];
		$fields      = is_array( $settings['advanced']['custom_fields'] ) ? $settings['advanced']['custom_fields'] : array();
		$mode        = in_array( $login['verification_mode'], array( 'otp', 'password', 'both' ), true ) ? $login['verification_mode'] : 'otp';
		$template_id = isset( $login['template_id'] ) && is_string( $login['template_id'] ) ? $login['template_id'] : 'basic';
		$template_id = in_array( $template_id, array( 'basic', 'digikala', 'snapp', 'tapsi' ), true ) ? $template_id : 'basic';
		$enabled     = ! empty( $login['registration_enabled'] );
		$separate    = $enabled && ! empty( $fields );

		$this->enqueue_assets();
		$direction     = function_exists( 'is_rtl' ) && is_rtl() ? 'rtl' : 'ltr';
		$base_url      = rest_url( 'melipayamak-otp/v1' );
		$layout_class  = $separate ? 'mp-otp-auth--separate' : 'mp-otp-auth--unified';
		$classes       = 'mp-otp-auth ' . $layout_class . ' mp-otp-auth--template-' . $template_id;
		$styles        = isset( $settings['styles'] ) && is_array( $settings['styles'] ) ? $settings['styles'] : array();
		$show_logo     = ! array_key_exists( 'logo_enabled', $styles ) || ! empty( $styles['logo_enabled'] );
		$show_copyright = ! array_key_exists( 'copyright_enabled', $styles ) || ! empty( $styles['copyright_enabled'] );

		ob_start();
		?>
		<div class="<?php echo esc_attr( $classes ); ?>" dir="<?php echo esc_attr( $direction ); ?>" data-template-id="<?php echo esc_attr( $template_id ); ?>" data-rest-base="<?php echo esc_url( $base_url ); ?>">
			<?php if ( $show_logo ) : ?>
				<div class="mp-otp-auth__brand" aria-label="<?php esc_attr_e( 'MeliPayamak', 'melipayamak-otp' ); ?>"><span class="mp-otp-auth__brand-mark" aria-hidden="true">M</span><span class="mp-otp-auth__brand-name">MeliPayamak</span></div>
			<?php endif; ?>
			<?php if ( $separate ) : ?>
				<div class="mp-otp-auth__forms">
					<section class="mp-otp-auth__panel" aria-labelledby="mp-otp-login-heading">
						<h2 id="mp-otp-login-heading"><?php esc_html_e( 'Login', 'melipayamak-otp' ); ?></h2>
						<?php echo $this->render_form( 'login', array(), $mode, true ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
					</section>
					<section class="mp-otp-auth__panel" aria-labelledby="mp-otp-registration-heading">
						<h2 id="mp-otp-registration-heading"><?php esc_html_e( 'Create an account', 'melipayamak-otp' ); ?></h2>
						<?php echo $this->render_form( 'registration', $fields, $mode, true ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
					</section>
				</div>
			<?php else : ?>
				<?php if ( $enabled ) : ?>
					<div class="mp-otp-auth__tabs" role="group" aria-label="<?php esc_attr_e( 'Choose an account action', 'melipayamak-otp' ); ?>">
						<button type="button" class="mp-otp-auth__tab is-active" data-auth-purpose="login" aria-pressed="true"><?php esc_html_e( 'Login', 'melipayamak-otp' ); ?></button>
						<button type="button" class="mp-otp-auth__tab" data-auth-purpose="registration" aria-pressed="false"><?php esc_html_e( 'Create an account', 'melipayamak-otp' ); ?></button>
					</div>
				<?php endif; ?>
				<?php echo $this->render_form( 'login', array(), $mode, $enabled ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
			<?php endif; ?>
			<?php if ( $show_copyright ) : ?>
				<footer class="mp-otp-auth__copyright"><?php esc_html_e( 'Powered by MeliPayamak', 'melipayamak-otp' ); ?></footer>
			<?php endif; ?>
		</div>
		<?php
		return (string) ob_get_clean();
	}

	/**
	 * Enqueues frontend assets only when a form is rendered.
	 */
	private function enqueue_assets(): void {
		wp_enqueue_style( 'melipayamak-otp-authentication', $this->plugin_url . 'assets/css/authentication-form.css', array(), '0.1.0' );
		wp_enqueue_script( 'melipayamak-otp-authentication', $this->plugin_url . 'assets/js/authentication-form.js', array(), '0.1.0', true );
		wp_localize_script(
			'melipayamak-otp-authentication',
			'melipayamakOtpAuth',
			array(
				'continue'             => __( 'Continue', 'melipayamak-otp' ),
				'create_account'       => __( 'Create account', 'melipayamak-otp' ),
				'verify_code'          => __( 'Verify code', 'melipayamak-otp' ),
				'otp_prompt'           => __( 'If you receive a verification code, enter it here. If not, check your phone number or use the other account option if available.', 'melipayamak-otp' ),
				'login_success'        => __( 'You are now signed in.', 'melipayamak-otp' ),
				'registration_success' => __( 'Your account is ready. You are now signed in.', 'melipayamak-otp' ),
				'request_error'        => __( 'The request could not be completed. Please try again.', 'melipayamak-otp' ),
				'field_error'          => __( 'Please check this field.', 'melipayamak-otp' ),
			)
		);
	}

	/**
	 * Renders one form, keeping custom fields exclusive to registration.
	 *
	 * @param string $purpose Form purpose.
	 * @param array  $fields Configured registration fields.
	 * @param string $mode Configured login verification mode.
	 * @param bool   $registration_enabled Whether registration is enabled.
	 * @return string
	 */
	private function render_form( string $purpose, array $fields, string $mode, bool $registration_enabled ): string {
		$is_registration = 'registration' === $purpose;
		$method          = 'password' === $mode ? 'password' : 'otp';
		$password_needed = 'password' === $mode;
		$show_password   = in_array( $mode, array( 'password', 'both' ), true );

		ob_start();
		?>
		<form method="post" class="mp-otp-auth__form" data-otp-auth-form data-purpose="<?php echo esc_attr( $purpose ); ?>" data-mode="<?php echo esc_attr( $mode ); ?>" data-registration-enabled="<?php echo $registration_enabled ? 'true' : 'false'; ?>">
			<div class="mp-otp-auth__field">
				<label for="<?php echo esc_attr( 'mp-otp-phone-' . $purpose ); ?>"><?php esc_html_e( 'Phone number', 'melipayamak-otp' ); ?></label>
				<input id="<?php echo esc_attr( 'mp-otp-phone-' . $purpose ); ?>" name="phone" type="tel" inputmode="tel" autocomplete="tel" required maxlength="32" />
			</div>
			<?php if ( ! $is_registration && 'both' === $mode ) : ?>
				<div class="mp-otp-auth__field">
					<label for="mp-otp-login-method"><?php esc_html_e( 'Login method', 'melipayamak-otp' ); ?></label>
					<select id="mp-otp-login-method" data-auth-method>
						<option value="otp"><?php esc_html_e( 'One-time code', 'melipayamak-otp' ); ?></option>
						<option value="password"><?php esc_html_e( 'Password', 'melipayamak-otp' ); ?></option>
					</select>
				</div>
			<?php elseif ( ! $is_registration ) : ?>
				<input type="hidden" data-auth-method value="<?php echo esc_attr( $method ); ?>" />
			<?php endif; ?>
			<?php if ( $is_registration ) : ?>
				<?php foreach ( $fields as $field ) : ?>
					<?php echo $this->render_custom_field( $field ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
				<?php endforeach; ?>
			<?php endif; ?>
			<?php if ( $show_password ) : ?>
				<div class="mp-otp-auth__field">
					<label for="<?php echo esc_attr( 'mp-otp-password-' . $purpose ); ?>"><?php esc_html_e( 'Password', 'melipayamak-otp' ); ?></label>
					<input id="<?php echo esc_attr( 'mp-otp-password-' . $purpose ); ?>" name="password" type="password" autocomplete="<?php echo $is_registration ? 'new-password' : 'current-password'; ?>" <?php echo $is_registration ? 'minlength="12"' : ''; ?> maxlength="4096" <?php echo $password_needed ? 'required' : ''; ?> />
				</div>
			<?php endif; ?>
			<div class="mp-otp-auth__field" data-otp-step hidden>
				<label for="<?php echo esc_attr( 'mp-otp-code-' . $purpose ); ?>"><?php esc_html_e( 'Verification code', 'melipayamak-otp' ); ?></label>
				<input id="<?php echo esc_attr( 'mp-otp-code-' . $purpose ); ?>" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="8" />
			</div>
			<input type="hidden" name="challenge_id" value="" />
			<p class="mp-otp-auth__message" data-auth-message role="status" aria-live="polite" tabindex="-1"></p>
			<button class="mp-otp-auth__submit" type="submit"><?php echo $is_registration ? esc_html__( 'Create account', 'melipayamak-otp' ) : esc_html__( 'Continue', 'melipayamak-otp' ); ?></button>
		</form>
		<?php
		return (string) ob_get_clean();
	}

	/**
	 * Renders one allowlisted registration field.
	 *
	 * @param array $field Validated field configuration.
	 * @return string
	 */
	private function render_custom_field( array $field ): string {
		$key      = (string) $field['key'];
		$type     = (string) $field['type'];
		$required = ! empty( $field['required'] );
		$id       = 'mp-otp-field-' . $key;

		ob_start();
		?>
		<div class="mp-otp-auth__field" data-custom-field="<?php echo esc_attr( $key ); ?>" data-field-type="<?php echo esc_attr( $type ); ?>">
			<label for="<?php echo esc_attr( $id ); ?>">
				<?php echo esc_html( $field['label'] ); ?>
				<?php if ( $required ) : ?>
					<span aria-hidden="true">*</span>
				<?php endif; ?>
			</label>
			<?php if ( 'select' === $type ) : ?>
				<select id="<?php echo esc_attr( $id ); ?>" name="<?php echo esc_attr( $key ); ?>" <?php echo $required ? 'required' : ''; ?>>
					<option value=""><?php esc_html_e( 'Choose an option', 'melipayamak-otp' ); ?></option>
					<?php foreach ( $field['options'] as $option ) : ?>
						<option value="<?php echo esc_attr( $option ); ?>"><?php echo esc_html( $option ); ?></option>
					<?php endforeach; ?>
				</select>
			<?php elseif ( 'checkbox' === $type ) : ?>
				<input id="<?php echo esc_attr( $id ); ?>" name="<?php echo esc_attr( $key ); ?>" type="checkbox" value="1" <?php echo $required ? 'required' : ''; ?> />
			<?php else : ?>
				<input id="<?php echo esc_attr( $id ); ?>" name="<?php echo esc_attr( $key ); ?>" type="<?php echo 'email' === $type ? 'email' : ( 'phone' === $type ? 'tel' : 'text' ); ?>" <?php echo 'phone' === $type ? 'inputmode="tel"' : ''; ?> maxlength="<?php echo 'email' === $type ? '254' : '500'; ?>" <?php echo $required ? 'required' : ''; ?> />
			<?php endif; ?>
		</div>
		<?php
		return (string) ob_get_clean();
	}
}
