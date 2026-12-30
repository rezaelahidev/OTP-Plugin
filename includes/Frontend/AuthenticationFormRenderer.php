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
	 * Fallback instance counter for environments without wp_unique_id().
	 *
	 * @var int
	 */
	private static $instance_counter = 0;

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
	 * @param array $attributes Safe presentation-only overrides.
	 * @return string
	 */
	public function render( array $attributes = array() ): string {
		$settings          = Settings::get_settings();
		$model             = new AuthenticationFormModel( $settings );
		$fields            = $model->custom_fields();
		$mode              = $model->verification_mode();
		$template_id       = $model->template_id( $attributes );
		$enabled           = $model->registration_enabled();
		$otp_length        = isset( $settings['otp']['length'] ) ? max( 4, min( 8, (int) $settings['otp']['length'] ) ) : 6;
		$delivery_channels = $model->delivery_channels();
		$default_channel   = $model->default_delivery_channel();
		if ( 'hide' === ( isset( $attributes['registration_visibility'] ) ? $attributes['registration_visibility'] : '' ) ) {
			$enabled = false;
		}
		$separate = $enabled && $model->uses_separate_forms();

		$this->enqueue_assets();
		$direction          = function_exists( 'is_rtl' ) && is_rtl() ? 'rtl' : 'ltr';
		$base_url           = rest_url( 'melipayamak-otp/v1' );
		$redirect_url       = $this->resolve_redirect_url( $attributes );
		$redirect_attribute = '' !== $redirect_url ? ' data-auth-redirect-url="' . esc_url( $redirect_url ) . '"' : '';
		$layout_class       = $separate ? 'mp-otp-auth--separate' : 'mp-otp-auth--unified';
		$styles             = isset( $settings['styles'] ) && is_array( $settings['styles'] ) ? $settings['styles'] : array();
		$presentation       = $this->resolve_presentation( $attributes, $styles );
		$show_logo          = $presentation['logo_enabled'];
		$show_copyright     = $presentation['copyright_enabled'];
		$logo_id            = $presentation['logo_attachment_id'];
		$site_name          = $presentation['site_name'];
		$terms_page_id      = $presentation['terms_page_id'];
		if (
			$terms_page_id > 0
			&& function_exists( 'get_post_type' )
			&& ( 'page' !== get_post_type( $terms_page_id ) || 'publish' !== get_post_status( $terms_page_id ) )
		) {
			$terms_page_id = 0;
		}
		$terms_url       = $terms_page_id > 0 ? get_permalink( $terms_page_id ) : '';
		$terms_url       = is_string( $terms_url ) ? $terms_url : '';
		$inline_style    = $this->build_inline_style( $presentation );
		$alignment_class = 'mp-otp-auth--align-' . $presentation['alignment'];
		$classes         = 'mp-otp-auth ' . $layout_class . ' mp-otp-auth--template-' . $template_id . ' ' . $alignment_class;
		$logo_html       = $logo_id > 0 && function_exists( 'wp_get_attachment_image' )
			? wp_get_attachment_image(
				$logo_id,
				'medium',
				false,
				array(
					'class' => 'mp-otp-auth__logo',
					'alt'   => __( 'ملی پیامک', 'melipayamak-otp' ),
				)
			)
			: '';
		$logo_html       = is_string( $logo_html ) ? $logo_html : '';
		$copyright_text  = $presentation['copyright_text'];
		if ( 'Powered by MeliPayamak' === $copyright_text || 'قدرت‌گرفته از ملی پیامک' === $copyright_text ) {
			$copyright_text = __( 'قدرت‌گرفته از ملی پیامک', 'melipayamak-otp' );
		}
		$instance_id             = function_exists( 'wp_unique_id' )
			? wp_unique_id( 'mp-otp-auth-' )
			: 'mp-otp-auth-' . ( ++self::$instance_counter );
		$login_heading_id        = 'mp-otp-login-heading-' . $instance_id;
		$registration_heading_id = 'mp-otp-registration-heading-' . $instance_id;

		ob_start();
		?>
		<div lang="fa" id="<?php echo esc_attr( $instance_id ); ?>" class="<?php echo esc_attr( $classes ); ?>" dir="<?php echo esc_attr( $direction ); ?>" style="<?php echo esc_attr( $inline_style ); ?>" data-template-id="<?php echo esc_attr( $template_id ); ?>" data-rest-base="<?php echo esc_url( $base_url ); ?>"
		<?php
        // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Attribute is assembled with esc_url() above.
			echo $redirect_attribute;
		?>
			>
			<?php if ( 'occasion' === $template_id ) : ?>
				<div class="mp-otp-auth__occasion-art" aria-hidden="true">
					<svg class="mp-otp-auth__yalda-scene" viewBox="0 0 640 220" preserveAspectRatio="xMidYMin slice" focusable="false">
						<rect width="640" height="220" fill="#073744" />
						<path d="M0 0H640V34C520 56 410 42 310 55S105 58 0 35Z" fill="#0b4850" />
						<g fill="#14866f" stroke="#55b99a" stroke-width="2">
							<path class="yalda-leaf" d="M32 0C92 5 118 36 126 78 75 79 42 49 32 0Z" />
							<path class="yalda-leaf" d="M140 0C192 8 220 35 222 73 175 70 147 43 140 0Z" />
							<path class="yalda-leaf" d="M510 0C454 7 430 35 425 74 474 75 500 44 510 0Z" />
							<path class="yalda-leaf" d="M610 0C556 6 530 34 526 73 574 72 601 43 610 0Z" />
						</g>
						<g fill="none" stroke="#8bd0b0" stroke-width="2" opacity=".8">
							<path d="M36 5 112 69M145 5 210 66M505 5 438 68M606 5 538 66" />
						</g>
						<g class="yalda-star" fill="#f7c66d">
							<path d="m300 36 5 12 12 5-12 5-5 12-5-12-12-5 12-5Z" />
							<path d="m560 96 4 9 9 4-9 4-4 9-4-9-9-4 9-4Z" />
							<circle cx="360" cy="85" r="3" />
							<circle cx="90" cy="102" r="2.5" />
						</g>
						<g class="yalda-pomegranate">
							<!-- Whole fruit: uneven shoulders, leathery red skin, and a distinct crown. -->
							<path d="M77 150C73 133 84 116 101 112C108 108 111 101 116 96C119 105 122 108 127 111C133 105 137 99 141 94C143 105 146 111 153 116C168 125 174 143 169 161C165 181 151 199 130 207C124 210 116 210 109 207C89 200 78 179 77 150Z" fill="#a90f32" stroke="#e84b59" stroke-width="3.5" />
							<path d="M83 146C83 130 94 119 108 119C99 133 98 150 102 168C106 186 118 199 132 204C122 210 110 205 100 197C89 186 82 166 83 146Z" fill="#d52c48" opacity=".8" />
							<path d="M105 115C115 119 132 118 148 115C143 122 137 126 126 127C116 127 109 123 105 115Z" fill="#641027" />
							<path d="M116 101 119 83 126 105 141 88 138 111 156 105 145 121 126 116 108 123 98 112Z" fill="#7e1730" stroke="#e84b59" stroke-width="2" stroke-linejoin="round" />
							<path d="M98 133C102 124 110 121 116 122" fill="none" stroke="#ff9a8b" stroke-width="3" stroke-linecap="round" opacity=".7" />
							<path d="M91 158C93 177 101 190 113 196" fill="none" stroke="#f36a70" stroke-width="2" stroke-linecap="round" opacity=".45" />
							<!-- Cut-open section in front, with individually visible ruby arils. -->
							<path d="M125 166C136 151 157 151 169 165C181 179 172 201 154 208C138 213 121 199 121 183C121 176 122 170 125 166Z" fill="#f6c6a9" stroke="#f18a7e" stroke-width="3" />
							<path d="M131 169C140 158 156 158 166 168C176 179 168 196 154 202C140 207 127 194 127 182C127 177 128 172 131 169Z" fill="#9f1737" />
							<g fill="#ed5266" stroke="#ffb0a0" stroke-width="1">
								<path d="m135 174 5-5 5 5-5 7Z" /><path d="m149 170 5-4 5 5-5 7Z" /><path d="m161 176 4-3 4 5-5 6Z" />
								<path d="m132 185 5-6 5 6-5 7Z" /><path d="m145 184 5-6 5 6-5 7Z" /><path d="m158 188 5-6 5 6-5 7Z" />
								<path d="m139 197 5-5 5 5-5 6Z" /><path d="m152 199 5-5 5 5-5 5Z" />
							</g>
							<path d="M133 171 137 168M148 167 151 165M160 175 163 173" stroke="#ffe0bd" stroke-width="1.5" stroke-linecap="round" opacity=".9" />
						</g>
						<g class="yalda-watermelon">
							<path d="M400 175 520 106 602 175Q506 236 400 175Z" fill="#177b57" />
							<path d="M408 168 520 112 594 169Q507 219 408 168Z" fill="#f2e6bd" />
							<path d="M418 163 520 119 583 164Q505 207 418 163Z" fill="#ed5260" />
							<g fill="#173c36"><ellipse cx="474" cy="160" rx="3" ry="6" transform="rotate(32 474 160)" /><ellipse cx="510" cy="145" rx="3" ry="6" transform="rotate(32 510 145)" /><ellipse cx="543" cy="151" rx="3" ry="6" transform="rotate(32 543 151)" /><ellipse cx="520" cy="176" rx="3" ry="6" transform="rotate(32 520 176)" /></g>
						</g>
					</svg>
				</div>
			<?php endif; ?>
			<?php if ( $show_logo ) : ?>
				<div
					class="mp-otp-auth__brand mp-otp-auth__brand--align-<?php echo esc_attr( $presentation['logo_alignment'] ); ?>"
					data-site-name-position="<?php echo esc_attr( $presentation['site_name_position'] ); ?>"
					aria-label="<?php echo esc_attr( $site_name ); ?>"
				>
					<?php if ( '' !== $logo_html ) : ?>
						<?php echo $logo_html; // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Generated by wp_get_attachment_image(). ?>
					<?php else : ?>
						<img class="mp-otp-auth__logo" src="<?php echo esc_url( $this->plugin_url . 'assets/icons/creator/melipayamak-mark-color.svg' ); ?>" alt="<?php esc_attr_e( 'ملی پیامک', 'melipayamak-otp' ); ?>" />
					<?php endif; ?>
					<?php if ( '' !== $site_name ) : ?>
						<span class="mp-otp-auth__site-name"><?php echo esc_html( $site_name ); ?></span>
					<?php endif; ?>
				</div>
			<?php endif; ?>
			<div class="mp-otp-auth__main" data-auth-main>
			<?php if ( $separate ) : ?>
				<div class="mp-otp-auth__tabs" role="tablist" aria-label="<?php esc_attr_e( 'انتخاب نوع حساب کاربری', 'melipayamak-otp' ); ?>">
					<button type="button" class="mp-otp-auth__tab is-active" role="tab" id="<?php echo esc_attr( $login_heading_id ); ?>" data-auth-purpose="login" data-auth-tab aria-selected="true" aria-controls="<?php echo esc_attr( $instance_id . '-login-panel' ); ?>" tabindex="0"><?php esc_html_e( 'ورود', 'melipayamak-otp' ); ?></button>
					<button type="button" class="mp-otp-auth__tab" role="tab" id="<?php echo esc_attr( $registration_heading_id ); ?>" data-auth-purpose="registration" data-auth-tab aria-selected="false" aria-controls="<?php echo esc_attr( $instance_id . '-registration-panel' ); ?>" tabindex="-1"><?php esc_html_e( 'ایجاد حساب کاربری', 'melipayamak-otp' ); ?></button>
				</div>
				<div class="mp-otp-auth__forms">
					<section class="mp-otp-auth__panel" id="<?php echo esc_attr( $instance_id . '-login-panel' ); ?>" role="tabpanel" data-auth-panel="login" aria-labelledby="<?php echo esc_attr( $login_heading_id ); ?>">
						<?php
						echo $this->render_form( 'login', array(), $mode, true, $instance_id, $otp_length, $terms_url, $delivery_channels, $default_channel ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
						?>
					</section>
					<section class="mp-otp-auth__panel" id="<?php echo esc_attr( $instance_id . '-registration-panel' ); ?>" role="tabpanel" data-auth-panel="registration" aria-labelledby="<?php echo esc_attr( $registration_heading_id ); ?>" hidden>
						<?php
						echo $this->render_form( 'registration', $fields, $mode, true, $instance_id, $otp_length, $terms_url, $delivery_channels, $default_channel ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
						?>
					</section>
				</div>
			<?php else : ?>
				<?php
				echo $this->render_form( 'login', array(), $mode, $enabled, $instance_id, $otp_length, $terms_url, $delivery_channels, $default_channel ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped
				?>
				<?php if ( $enabled && 'password' === $mode ) : ?>
					<button type="button" class="mp-otp-auth__register-link" data-auth-register-trigger><?php esc_html_e( 'تازه به جمع ما پیوسته‌اید؟ حساب کاربری بسازید', 'melipayamak-otp' ); ?></button>
				<?php endif; ?>
			<?php endif; ?>
			</div>
			<?php echo $this->render_password_recovery_form( $instance_id, $otp_length ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
			<?php if ( $show_copyright ) : ?>
				<footer class="mp-otp-auth__copyright"><?php echo esc_html( $copyright_text ); ?></footer>
			<?php endif; ?>
		</div>
		<?php
		return (string) ob_get_clean();
	}

	/**
	 * Resolves an optional same-site post-authentication destination.
	 *
	 * @param array $attributes Render attributes.
	 * @return string
	 */
	private function resolve_redirect_url( array $attributes ): string {
		$redirect = isset( $attributes['redirect_url'] ) && is_string( $attributes['redirect_url'] )
			? $attributes['redirect_url']
			: '';

		// Carry a safe core redirect_to through the plugin-owned landing page.
		// Ordinary embeds on unrelated pages never inherit this query parameter.
		// phpcs:disable WordPress.Security.NonceVerification.Recommended
		// Read-only redirect query parameter; no state-changing operation occurs.
		if ( '' === trim( $redirect ) && $this->is_authentication_landing_page() && isset( $_GET['redirect_to'] ) && is_string( $_GET['redirect_to'] ) ) {
			$redirect = sanitize_text_field( wp_unslash( $_GET['redirect_to'] ) );
			if ( false !== strpos( $redirect, '\\' ) ) {
				return '';
			}
		}

		// phpcs:enable WordPress.Security.NonceVerification.Recommended
		if ( '' === trim( $redirect ) || ! function_exists( 'wp_validate_redirect' ) || ! function_exists( 'home_url' ) || ! function_exists( 'wp_parse_url' ) ) {
			return '';
		}

		$validated = wp_validate_redirect( $redirect, '' );
		if ( ! is_string( $validated ) || '' === $validated || false !== strpos( $validated, '\\' ) || preg_match( '/%(?:2f|5c|2e)/i', $validated ) || preg_match( '/[\\x00-\\x1F\\x7F]/', $validated ) ) {
			return '';
		}

		$home   = wp_parse_url( home_url( '/' ) );
		$target = wp_parse_url( $validated );
		if ( ! is_array( $home ) || ! is_array( $target ) ) {
			return '';
		}
		if ( isset( $target['host'] ) ) {
			return isset( $home['host'] )
				&& strtolower( $home['host'] ) === strtolower( $target['host'] )
				&& ( $target['scheme'] ?? null ) === ( $home['scheme'] ?? null )
				&& ( $target['port'] ?? null ) === ( $home['port'] ?? null )
				? $validated
				: '';
		}

		return 0 === strpos( $validated, '/' ) && 0 !== strpos( $validated, '//' ) ? $validated : '';
	}

	/**
	 * Checks whether the current page uses the plugin-owned landing template.
	 */
	private function is_authentication_landing_page(): bool {
		if ( ! function_exists( 'is_page' ) || ! function_exists( 'get_queried_object_id' ) || ! function_exists( 'get_page_template_slug' ) ) {
			return false;
		}

		$page_id = (int) get_queried_object_id();
		if ( $page_id <= 0 || ! is_page( $page_id ) ) {
			return false;
		}

		$template    = (string) get_page_template_slug( $page_id );
		$plugin_slug = sanitize_key( basename( dirname( __DIR__, 2 ) ) );

		return in_array(
			$template,
			array(
				AuthenticationLandingPageTemplate::CLASSIC_TEMPLATE,
				AuthenticationLandingPageTemplate::BLOCK_TEMPLATE_SLUG,
				$plugin_slug . '//' . AuthenticationLandingPageTemplate::BLOCK_TEMPLATE_SLUG,
			),
			true
		);
	}

	/**
	 * Resolves per-embed presentation settings over the site-wide defaults.
	 * Authentication policy is deliberately not configurable at embed level.
	 *
	 * @param array $attributes Block or shortcode attributes.
	 * @param array $styles Saved site-wide style settings.
	 * @return array
	 */
	private function resolve_presentation( array $attributes, array $styles ): array {
		$logo_enabled = ! array_key_exists( 'logo_enabled', $styles ) || ! empty( $styles['logo_enabled'] );
		if ( isset( $attributes['logo_visibility'] ) ) {
			if ( 'show' === $attributes['logo_visibility'] ) {
				$logo_enabled = true;
			} elseif ( 'hide' === $attributes['logo_visibility'] ) {
				$logo_enabled = false;
			}
		}

		$copyright_enabled = ! array_key_exists( 'copyright_enabled', $styles ) || ! empty( $styles['copyright_enabled'] );
		if ( isset( $attributes['copyright_visibility'] ) ) {
			if ( 'show' === $attributes['copyright_visibility'] ) {
				$copyright_enabled = true;
			} elseif ( 'hide' === $attributes['copyright_visibility'] ) {
				$copyright_enabled = false;
			}
		}

		$logo_id = isset( $styles['logo_attachment_id'] )
			? max( 0, (int) $styles['logo_attachment_id'] )
			: 0;
		if ( isset( $attributes['logo_id'] ) && is_numeric( $attributes['logo_id'] ) && (int) $attributes['logo_id'] > 0 ) {
			$logo_id = max( 0, (int) $attributes['logo_id'] );
		}

		$site_name = isset( $styles['site_name'] )
			&& is_string( $styles['site_name'] )
			&& '' !== trim( $styles['site_name'] )
				? wp_html_excerpt( sanitize_text_field( $styles['site_name'] ), 100, '' )
				: ( function_exists( 'get_bloginfo' ) ? (string) get_bloginfo( 'name' ) : '' );
		if (
			isset( $attributes['site_name'] )
			&& is_string( $attributes['site_name'] )
			&& '' !== trim( $attributes['site_name'] )
		) {
			$site_name = sanitize_text_field( $attributes['site_name'] );
			$site_name = wp_html_excerpt( $site_name, 100, '' );
		}

		$logo_alignment = isset( $attributes['logo_alignment'] ) && is_string( $attributes['logo_alignment'] )
			? $attributes['logo_alignment']
			: '';
		if ( ! in_array( $logo_alignment, array( 'left', 'center', 'right' ), true ) ) {
			$logo_alignment = isset( $styles['logo_alignment'] ) && is_string( $styles['logo_alignment'] ) ? $styles['logo_alignment'] : 'center';
		}
		if ( ! in_array( $logo_alignment, array( 'left', 'center', 'right' ), true ) ) {
			$logo_alignment = 'center';
		}
		$site_name_position = isset( $attributes['site_name_position'] ) && is_string( $attributes['site_name_position'] )
			? $attributes['site_name_position']
			: '';
		if ( ! in_array( $site_name_position, array( 'before', 'after', 'above', 'below' ), true ) ) {
			$site_name_position = isset( $styles['site_name_position'] ) && is_string( $styles['site_name_position'] ) ? $styles['site_name_position'] : 'after';
		}
		if ( ! in_array( $site_name_position, array( 'before', 'after', 'above', 'below' ), true ) ) {
			$site_name_position = 'after';
		}
		$terms_page_id = isset( $attributes['terms_page_id'] )
			&& is_numeric( $attributes['terms_page_id'] )
			&& (int) $attributes['terms_page_id'] > 0
				? (int) $attributes['terms_page_id']
				: ( isset( $styles['terms_page_id'] ) ? max( 0, (int) $styles['terms_page_id'] ) : 0 );

		$copyright_text = isset( $styles['copyright_text'] ) && is_string( $styles['copyright_text'] )
			? $styles['copyright_text']
			: __( 'قدرت‌گرفته از ملی پیامک', 'melipayamak-otp' );
		if ( isset( $attributes['copyright_text'] ) && is_string( $attributes['copyright_text'] ) && '' !== trim( $attributes['copyright_text'] ) ) {
			$copyright_text = sanitize_text_field( $attributes['copyright_text'] );
		}

		$defaults = array(
			'background_color' => '',
			'text_color'       => '',
			'accent_color'     => '',
			'border_color'     => '',
			'border_radius'    => -1,
			'content_width'    => 0,
			'spacing'          => 16,
			'font_size'        => 16,
			'alignment'        => 'center',
		);
		$values   = array();

		// Empty embed values inherit the saved site-wide presentation value.
		foreach ( array( 'background_color', 'text_color', 'accent_color', 'border_color' ) as $key ) {
			$color = isset( $attributes[ $key ] ) && is_string( $attributes[ $key ] )
				? $attributes[ $key ]
				: '';

			if ( '' === $color && isset( $styles[ $key ] ) && is_string( $styles[ $key ] ) ) {
				$color = $styles[ $key ];
			}

			$values[ $key ] = $this->sanitize_color( $color );
		}

		$ranges = array(
			'border_radius' => array( 0, 40 ),
			'content_width' => array( 280, 1000 ),
			'spacing'       => array( 8, 48 ),
			'font_size'     => array( 12, 24 ),
		);

		foreach ( $ranges as $key => $range ) {
			$value = isset( $attributes[ $key ] ) && is_numeric( $attributes[ $key ] )
				? (int) $attributes[ $key ]
				: ( in_array( $key, array( 'spacing', 'font_size' ), true ) ? 0 : $defaults[ $key ] );

			$inherits = ( 'content_width' === $key && 0 === $value )
				|| ( 'border_radius' === $key && -1 === $value )
				|| ( in_array( $key, array( 'spacing', 'font_size' ), true ) && 0 === $value );

			if ( $inherits ) {
				$value = isset( $styles[ $key ] ) && is_numeric( $styles[ $key ] )
					? (int) $styles[ $key ]
					: $defaults[ $key ];
			}

			if ( ( 'content_width' === $key && 0 === $value ) || ( 'border_radius' === $key && -1 === $value ) ) {
				$values[ $key ] = $value;
			} else {
				$values[ $key ] = min( $range[1], max( $range[0], $value ) );
			}
		}

		$alignment = isset( $attributes['alignment'] ) && is_string( $attributes['alignment'] )
			? $attributes['alignment']
			: '';

		if ( ! in_array( $alignment, array( 'left', 'center', 'right' ), true ) ) {
			$alignment = isset( $styles['alignment'] ) && is_string( $styles['alignment'] )
				? $styles['alignment']
				: '';
		}

		$values['alignment'] = in_array( $alignment, array( 'left', 'center', 'right' ), true )
			? $alignment
			: $defaults['alignment'];

		return array_merge(
			$values,
			array(
				'logo_enabled'       => $logo_enabled,
				'logo_attachment_id' => $logo_id,
				'copyright_enabled'  => $copyright_enabled,
				'copyright_text'     => $copyright_text,
				'site_name'          => $site_name,
				'logo_alignment'     => $logo_alignment,
				'site_name_position' => $site_name_position,
				'terms_page_id'      => $terms_page_id,
			)
		);
	}

	/**
	 * Accepts only a valid CSS hex color.
	 *
	 * @param string $color Candidate color.
	 * @return string
	 */
	private function sanitize_color( string $color ): string {
		if ( ! preg_match( '/^#(?:[a-fA-F0-9]{3}|[a-fA-F0-9]{6})$/', $color ) ) {
			return '';
		}

		return strtolower( $color );
	}

	/**
	 * Builds a safely escaped set of scoped CSS custom properties.
	 *
	 * @param array $presentation Resolved presentation values.
	 * @return string
	 */
	private function build_inline_style( array $presentation ): string {
		$properties   = array(
			'--mp-otp-bg'        => $presentation['background_color'],
			'--mp-otp-text'      => $presentation['text_color'],
			'--mp-otp-accent'    => $presentation['accent_color'],
			'--mp-otp-border'    => $presentation['border_color'],
			'--mp-otp-radius'    => $presentation['border_radius'] >= 0 ? $presentation['border_radius'] . 'px' : '',
			'--mp-otp-width'     => $presentation['content_width'] > 0 ? $presentation['content_width'] . 'px' : '',
			'--mp-otp-spacing'   => $presentation['spacing'] . 'px',
			'--mp-otp-font-size' => $presentation['font_size'] . 'px',
		);
		$declarations = array();

		foreach ( $properties as $property => $value ) {
			if ( '' !== (string) $value ) {
				$declarations[] = $property . ':' . $value;
			}
		}

		return implode( ';', $declarations );
	}

	/**
	 * Enqueues frontend assets only when a form is rendered.
	 */
	/**
	 * Registers the shared frontend assets before Elementor resolves widget dependencies.
	 */
	public function register_assets(): void {
		$fonts_path  = dirname( \MELI_OTP_FILE ) . '/assets/css/fonts.css';
		$style_path  = dirname( \MELI_OTP_FILE ) . '/assets/css/authentication-form.css';
		$script_path = dirname( \MELI_OTP_FILE ) . '/assets/js/authentication-form.js';

		wp_register_style(
			'melipayamak-otp-fonts',
			$this->plugin_url . 'assets/css/fonts.css',
			array(),
			file_exists( $fonts_path ) ? (string) filemtime( $fonts_path ) : null
		);
		wp_register_style(
			'melipayamak-otp-authentication',
			$this->plugin_url . 'assets/css/authentication-form.css',
			array( 'melipayamak-otp-fonts' ),
			file_exists( $style_path ) ? (string) filemtime( $style_path ) : null
		);
		wp_register_script(
			'melipayamak-otp-authentication',
			$this->plugin_url . 'assets/js/authentication-form.js',
			array( 'wp-i18n' ),
			file_exists( $script_path ) ? (string) filemtime( $script_path ) : null,
			true
		);
	}

	/**
	 * Enqueues the shared frontend assets and attaches their localized strings.
	 */
	private function enqueue_assets(): void {
		// Handles are registered on wp_enqueue_scripts before embed rendering.
		wp_enqueue_style( 'melipayamak-otp-fonts' );
		wp_enqueue_style( 'melipayamak-otp-authentication' );
		wp_enqueue_script( 'melipayamak-otp-authentication' );
		wp_localize_script(
			'melipayamak-otp-authentication',
			'melipayamakOtpAuth',
			array(
				'continue'                           => __( 'ادامه', 'melipayamak-otp' ),
				'send_code'                          => __( 'ارسال کد', 'melipayamak-otp' ),
				'login'                              => __( 'ورود', 'melipayamak-otp' ),
				'create_account'                     => __( 'ایجاد حساب کاربری', 'melipayamak-otp' ),
				'verify_code'                        => __( 'تأیید', 'melipayamak-otp' ),
				'otp_incomplete'                     => __( 'لطفاً کد تأیید را کامل وارد کنید.', 'melipayamak-otp' ),
				'code_expires_in'                    => __( 'ثانیه مانده تا پایان اعتبار این کد.', 'melipayamak-otp' ),
				'code_expired'                       => __( 'اعتبار این کد به پایان رسیده است.', 'melipayamak-otp' ),
				'otp_prompt'                         => __( 'رمز یک‌بارمصرف ارسال‌شده به شماره تلفنتان را وارد کنید.', 'melipayamak-otp' ),
				'login_success'                      => __( 'با موفقیت وارد حساب کاربری خود شدید.', 'melipayamak-otp' ),
				'registration_success'               => __( 'حساب کاربری شما با موفقیت ایجاد شد و وارد شدید.', 'melipayamak-otp' ),
				'request_error'                      => __( 'انجام درخواست ممکن نشد. لطفاً دوباره تلاش کنید.', 'melipayamak-otp' ),
				'network_error'                      => __( 'ارتباط با سرور برقرار نشد. اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.', 'melipayamak-otp' ),
				'invalid_server_response'            => __( 'پاسخ سرور قابل خواندن نبود. لطفاً چند لحظه دیگر دوباره تلاش کنید.', 'melipayamak-otp' ),
				'authentication_service_unavailable' => __( 'سرویس احراز هویت موقتاً در دسترس نیست. لطفاً کمی بعد دوباره تلاش کنید.', 'melipayamak-otp' ),
				'otp_rate_limited'                   => __( 'درخواست ارسال رمز بیش از حد مجاز است. لطفاً پیش از تلاش دوباره کمی صبر کنید.', 'melipayamak-otp' ),
				'otp_challenge_unavailable'          => __( 'در حال حاضر امکان ایجاد درخواست تأیید وجود ندارد. لطفاً دوباره تلاش کنید.', 'melipayamak-otp' ),
				'otp_delivery_unavailable'           => __( 'در حال حاضر امکان ارسال کد تأیید وجود ندارد. لطفاً بعداً دوباره تلاش کنید.', 'melipayamak-otp' ),
				'registration_password_required'     => __( 'برای تکمیل ثبت‌نام، یک گذرواژه انتخاب کنید.', 'melipayamak-otp' ),
				'registration_password_invalid'      => __( 'گذرواژه باید دست‌کم ۱۲ نویسه داشته باشد.', 'melipayamak-otp' ),
				'registration_role_unavailable'      => __( 'ثبت‌نام در حال حاضر امکان‌پذیر نیست. لطفاً بعداً دوباره تلاش کنید.', 'melipayamak-otp' ),
				'registration_fields_invalid'        => __( 'اطلاعات ثبت‌نام معتبر نیست. لطفاً فیلدهای فرم را بررسی کنید.', 'melipayamak-otp' ),
				'registration_field_unknown'         => __( 'یکی از فیلدهای ثبت‌نام شناسایی نشد. فرم را تازه‌سازی و دوباره تلاش کنید.', 'melipayamak-otp' ),
				'registration_field_invalid'         => __( 'مقدار این فیلد معتبر نیست. لطفاً آن را اصلاح کنید.', 'melipayamak-otp' ),
				'authentication_failed'              => __( 'شماره تلفن یا اطلاعات تأیید صحیح نیست. لطفاً دوباره بررسی کنید.', 'melipayamak-otp' ),
				'field_error'                        => __( 'لطفاً این فیلد را بررسی کنید.', 'melipayamak-otp' ),
				'resend_code'                        => __( 'ارسال مجدد رمز', 'melipayamak-otp' ),
				'resend_in'                          => __( 'ارسال مجدد تا', 'melipayamak-otp' ),
				'back_to_login'                      => __( 'بازگشت به ورود', 'melipayamak-otp' ),
				'create_account_cta'                 => __( 'تازه به جمع ما پیوسته‌اید؟ حساب کاربری بسازید', 'melipayamak-otp' ),
				'recovery_send_code'                 => __( 'ارسال کد بازیابی', 'melipayamak-otp' ),
				'recovery_reset_password'            => __( 'تغییر گذرواژه', 'melipayamak-otp' ),
				'recovery_generic_prompt'            => __( 'اگر این شماره به حساب کاربری تأییدشده‌ای متصل باشد، کد بازیابی برای آن ارسال می‌شود.', 'melipayamak-otp' ),
				'recovery_password_mismatch'         => __( 'گذرواژه و تکرار آن یکسان نیستند.', 'melipayamak-otp' ),
				'recovery_success'                   => __( 'گذرواژه با موفقیت تغییر کرد. اکنون می‌توانید وارد شوید.', 'melipayamak-otp' ),
			)
		);
		if ( function_exists( 'wp_set_script_translations' ) ) {
			wp_set_script_translations( 'melipayamak-otp-authentication', 'melipayamak-otp' );
		}
	}
	/**
	 * Renders one form, keeping custom fields exclusive to registration.
	 *
	 * @param string   $purpose Form purpose.
	 * @param array    $fields Configured registration fields.
	 * @param string   $mode Configured login verification mode.
	 * @param bool     $registration_enabled Whether registration is enabled.
	 * @param string   $instance_id Unique root identifier.
	 * @param int      $otp_length Configured OTP length.
	 * @param string   $terms_url Validated terms URL.
	 * @param string[] $delivery_channels Enabled visitor channels.
	 * @param string   $default_channel Configured default visitor channel.
	 * @return string
	 */
	private function render_form(
		string $purpose,
		array $fields,
		string $mode,
		bool $registration_enabled,
		string $instance_id,
		int $otp_length,
		string $terms_url,
		array $delivery_channels,
		string $default_channel
	): string {
		$is_registration = 'registration' === $purpose;
		$password_needed = 'password' === $mode;
		$show_password   = in_array( $mode, array( 'password', 'both' ), true );

		ob_start();
		?>
		<form method="post" class="mp-otp-auth__form" data-otp-auth-form data-purpose="<?php echo esc_attr( $purpose ); ?>" data-mode="<?php echo esc_attr( $mode ); ?>" data-registration-enabled="<?php echo $registration_enabled ? 'true' : 'false'; ?>">
			<?php echo $this->render_delivery_selector( $delivery_channels, $default_channel, $purpose, $instance_id, $mode ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
			<div class="mp-otp-auth__field mp-otp-auth__field--floating-label" data-phone-step>
				<label for="<?php echo esc_attr( 'mp-otp-phone-' . $purpose . '-' . $instance_id ); ?>">
					<?php esc_html_e( 'شماره موبایل', 'melipayamak-otp' ); ?>
					<span aria-hidden="true">*</span>
				</label>
				<input id="<?php echo esc_attr( 'mp-otp-phone-' . $purpose . '-' . $instance_id ); ?>" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder=" " required maxlength="32" />
			</div>
			<?php if ( $is_registration ) : ?>
				<?php foreach ( $fields as $field ) : ?>
					<?php echo $this->render_custom_field( $field, $instance_id ); // phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped ?>
				<?php endforeach; ?>
			<?php endif; ?>
			<?php if ( $show_password ) : ?>
				<div class="mp-otp-auth__field mp-otp-auth__field--floating-label" data-password-step <?php echo ! $is_registration && 'both' === $mode ? 'hidden' : ''; ?>>
					<label for="<?php echo esc_attr( 'mp-otp-password-' . $purpose . '-' . $instance_id ); ?>"><?php esc_html_e( 'گذرواژه', 'melipayamak-otp' ); ?></label>
					<input id="<?php echo esc_attr( 'mp-otp-password-' . $purpose . '-' . $instance_id ); ?>" name="password" type="password" autocomplete="<?php echo $is_registration ? 'new-password' : 'current-password'; ?>" placeholder=" " <?php echo $is_registration ? 'minlength="12"' : ''; ?> maxlength="4096" <?php echo $password_needed ? 'required' : ''; ?> />
					<?php if ( ! $is_registration && 'both' === $mode ) : ?>
						<p class="mp-otp-auth__hint"><?php esc_html_e( 'برای ورود با گذرواژه، آن را وارد کنید؛ در غیر این صورت، این بخش را خالی بگذارید تا رمز یک‌بارمصرف برایتان ارسال شود.', 'melipayamak-otp' ); ?></p>
					<?php endif; ?>
				</div>
			<?php endif; ?>
			<div class="mp-otp-auth__field mp-otp-auth__otp-field" data-otp-step data-code-length="<?php echo esc_attr( (string) $otp_length ); ?>" hidden>
				<label id="<?php echo esc_attr( 'mp-otp-code-label-' . $purpose . '-' . $instance_id ); ?>"><?php esc_html_e( 'کد تأیید', 'melipayamak-otp' ); ?></label>
				<div class="mp-otp-auth__otp-inputs" role="group" aria-labelledby="<?php echo esc_attr( 'mp-otp-code-label-' . $purpose . '-' . $instance_id ); ?>" dir="ltr" data-otp-inputs style="--mp-otp-code-length: <?php echo esc_attr( (string) $otp_length ); ?>">
					<?php for ( $digit = 0; $digit < $otp_length; $digit++ ) : ?>
						<?php
						/* translators: 1: current OTP digit, 2: total number of OTP digits. */
						$digit_label = sprintf( __( 'رقم %1$d از %2$d کد تأیید', 'melipayamak-otp' ), $digit + 1, $otp_length );
						?>
						<input class="mp-otp-auth__otp-digit" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="1" autocomplete="<?php echo 0 === $digit ? 'one-time-code' : 'off'; ?>" aria-label="<?php echo esc_attr( $digit_label ); ?>" data-otp-digit />
					<?php endfor; ?>
				</div>
				<input type="hidden" name="code" value="" data-otp-code />
				<p class="mp-otp-auth__expiry" data-auth-expiry></p>
				<p class="mp-otp-auth__sent-to"><?php esc_html_e( 'کد تأیید برای شماره', 'melipayamak-otp' ); ?> <bdi data-auth-phone-display></bdi> <?php esc_html_e( 'ارسال شده است.', 'melipayamak-otp' ); ?></p>
				<button type="button" class="mp-otp-auth__change-phone" data-auth-change-phone><?php esc_html_e( 'تغییر شماره', 'melipayamak-otp' ); ?></button>
			</div>
			<input type="hidden" name="challenge_id" value="" />
			<p class="mp-otp-auth__message" data-auth-message role="status" aria-live="polite" tabindex="-1"></p>
			<button class="mp-otp-auth__submit" type="submit"><?php echo $is_registration ? esc_html__( 'ایجاد حساب کاربری', 'melipayamak-otp' ) : esc_html__( 'ارسال کد', 'melipayamak-otp' ); ?></button>
			<?php if ( ! $is_registration ) : ?>
				<button type="button" class="mp-otp-auth__forgot-trigger" data-auth-forgot-trigger><?php esc_html_e( 'گذرواژه را فراموش کرده‌اید؟', 'melipayamak-otp' ); ?></button>
			<?php endif; ?>
			<p class="mp-otp-auth__terms">
				<?php esc_html_e( 'ثبت نام به منزله پذیرش ', 'melipayamak-otp' ); ?>
				<?php if ( '' !== $terms_url ) : ?>
					<a href="<?php echo esc_url( $terms_url ); ?>" target="_blank" rel="noopener noreferrer">
						<?php esc_html_e( 'قوانین و مقررات', 'melipayamak-otp' ); ?>
					</a>
				<?php else : ?>
					<?php esc_html_e( 'قوانین و مقررات', 'melipayamak-otp' ); ?>
				<?php endif; ?>
				<?php esc_html_e( ' سایت خواهد بود.', 'melipayamak-otp' ); ?>
			</p>
			<button type="button" class="mp-otp-auth__resend" data-auth-resend hidden disabled><?php esc_html_e( 'ارسال مجدد رمز', 'melipayamak-otp' ); ?></button>
		</form>
		<?php
		return (string) ob_get_clean();
	}

	/**
	 * Renders the shared OTP password-recovery experience.
	 *
	 * @param string $instance_id Unique root identifier.
	 * @param int    $otp_length Configured OTP length.
	 * @return string
	 */
	private function render_password_recovery_form( string $instance_id, int $otp_length ): string {
		ob_start();
		?>
		<section class="mp-otp-auth__recovery" data-password-recovery hidden aria-labelledby="<?php echo esc_attr( 'mp-otp-recovery-heading-' . $instance_id ); ?>">
			<h2 id="<?php echo esc_attr( 'mp-otp-recovery-heading-' . $instance_id ); ?>"><?php esc_html_e( 'بازیابی گذرواژه', 'melipayamak-otp' ); ?></h2>
			<p class="mp-otp-auth__recovery-description"><?php esc_html_e( 'شماره موبایل حساب کاربری خود را وارد کنید تا در صورت وجود حساب، کد بازیابی برای شما ارسال شود.', 'melipayamak-otp' ); ?></p>
			<form method="post" class="mp-otp-auth__form mp-otp-auth__recovery-form" data-password-recovery-form>
				<div class="mp-otp-auth__field mp-otp-auth__field--floating-label" data-recovery-phone-step>
					<label for="<?php echo esc_attr( 'mp-otp-recovery-phone-' . $instance_id ); ?>"><?php esc_html_e( 'شماره موبایل', 'melipayamak-otp' ); ?></label>
					<input id="<?php echo esc_attr( 'mp-otp-recovery-phone-' . $instance_id ); ?>" name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder=" " required maxlength="32" />
				</div>
				<div class="mp-otp-auth__field" data-recovery-code-step hidden>
					<label for="<?php echo esc_attr( 'mp-otp-recovery-code-' . $instance_id ); ?>"><?php esc_html_e( 'کد بازیابی', 'melipayamak-otp' ); ?></label>
					<input id="<?php echo esc_attr( 'mp-otp-recovery-code-' . $instance_id ); ?>" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" dir="ltr" pattern="[0-9۰-۹٠-٩]{<?php echo esc_attr( (string) $otp_length ); ?>}" maxlength="<?php echo esc_attr( (string) $otp_length ); ?>" data-recovery-code />
					<p class="mp-otp-auth__expiry" data-recovery-expiry></p>
					<p class="mp-otp-auth__sent-to"><?php esc_html_e( 'کد بازیابی برای شماره', 'melipayamak-otp' ); ?> <bdi data-recovery-phone-display></bdi> <?php esc_html_e( 'ارسال شده است.', 'melipayamak-otp' ); ?></p>
					<button type="button" class="mp-otp-auth__change-phone" data-recovery-change-phone><?php esc_html_e( 'تغییر شماره', 'melipayamak-otp' ); ?></button>
				</div>
				<div class="mp-otp-auth__recovery-password" data-recovery-password-step hidden>
					<div class="mp-otp-auth__field mp-otp-auth__field--floating-label">
						<label for="<?php echo esc_attr( 'mp-otp-recovery-password-' . $instance_id ); ?>"><?php esc_html_e( 'گذرواژه جدید', 'melipayamak-otp' ); ?></label>
						<input id="<?php echo esc_attr( 'mp-otp-recovery-password-' . $instance_id ); ?>" name="password" type="password" autocomplete="new-password" placeholder=" " minlength="12" maxlength="4096" required />
					</div>
					<div class="mp-otp-auth__field mp-otp-auth__field--floating-label">
						<label for="<?php echo esc_attr( 'mp-otp-recovery-confirmation-' . $instance_id ); ?>"><?php esc_html_e( 'تکرار گذرواژه جدید', 'melipayamak-otp' ); ?></label>
						<input id="<?php echo esc_attr( 'mp-otp-recovery-confirmation-' . $instance_id ); ?>" name="password_confirmation" type="password" autocomplete="new-password" placeholder=" " minlength="12" maxlength="4096" required data-recovery-confirmation />
					</div>
				</div>
				<input type="hidden" name="challenge_id" value="" />
				<p class="mp-otp-auth__message" data-recovery-message role="status" aria-live="polite" tabindex="-1"></p>
				<button class="mp-otp-auth__submit" type="submit" data-recovery-submit><?php esc_html_e( 'ارسال کد بازیابی', 'melipayamak-otp' ); ?></button>
				<button type="button" class="mp-otp-auth__resend" data-recovery-resend hidden disabled><?php esc_html_e( 'ارسال مجدد کد بازیابی', 'melipayamak-otp' ); ?></button>
				<button type="button" class="mp-otp-auth__forgot-trigger" data-auth-recovery-back><?php esc_html_e( 'بازگشت به ورود', 'melipayamak-otp' ); ?></button>
			</form>
		</section>
		<?php
		return (string) ob_get_clean();
	}

	/**
	 * Renders one shared visitor-facing channel selector.
	 *
	 * @param string[] $channels Enabled visitor channels.
	 * @param string   $default_channel Configured default channel.
	 * @param string   $purpose Form purpose.
	 * @param string   $instance_id Unique form instance.
	 * @param string   $mode Configured verification mode.
	 * @return string
	 */
	private function render_delivery_selector(
		array $channels,
		string $default_channel,
		string $purpose,
		string $instance_id,
		string $mode
	): string {
		$channels = array_values( array_intersect( array( 'sms', 'voice' ), $channels ) );
		if ( ! in_array( $default_channel, $channels, true ) ) {
			return '';
		}

		if ( 1 === count( $channels ) ) {
			return '<input type="hidden" name="delivery_channel" value="' . esc_attr( $default_channel ) . '" />';
		}

		$hidden_attribute = 'login' === $purpose && 'password' === $mode ? ' hidden' : '';
		ob_start();
		?>
		<fieldset class="mp-otp-auth__delivery" data-delivery-selector<?php echo esc_attr( $hidden_attribute ); ?>>
			<legend><?php esc_html_e( 'روش دریافت کد', 'melipayamak-otp' ); ?></legend>
			<div class="mp-otp-auth__delivery-options">
				<?php foreach ( $channels as $channel ) : ?>
					<?php
					$label = 'sms' === $channel
						? __( 'دریافت کد با پیامک', 'melipayamak-otp' )
						: __( 'دریافت کد با تماس صوتی', 'melipayamak-otp' );
					$id    = 'mp-otp-delivery-' . $purpose . '-' . $channel . '-' . $instance_id;
					?>
					<label class="mp-otp-auth__delivery-option" for="<?php echo esc_attr( $id ); ?>">
						<input
							id="<?php echo esc_attr( $id ); ?>"
							type="radio"
							name="delivery_channel"
							value="<?php echo esc_attr( $channel ); ?>"
							<?php checked( $default_channel, $channel ); ?>
						/>
						<span><?php echo esc_html( $label ); ?></span>
					</label>
				<?php endforeach; ?>
			</div>
		</fieldset>
		<?php
		return (string) ob_get_clean();
	}

	/**
	 * Renders one allowlisted registration field.
	 *
	 * @param array  $field Validated field configuration.
	 * @param string $instance_id Unique root identifier.
	 * @return string
	 */
	private function render_custom_field( array $field, string $instance_id ): string {
		$key            = (string) $field['key'];
		$type           = (string) $field['type'];
		$required       = ! empty( $field['required'] );
		$id             = 'mp-otp-field-' . $key . '-' . $instance_id;
		$floating_label = in_array( $type, array( 'text', 'email', 'phone' ), true );

		ob_start();
		?>
		<div class="mp-otp-auth__field<?php echo $floating_label ? ' mp-otp-auth__field--floating-label' : ''; ?>" data-custom-field="<?php echo esc_attr( $key ); ?>" data-field-type="<?php echo esc_attr( $type ); ?>">
			<label for="<?php echo esc_attr( $id ); ?>">
				<?php echo esc_html( $field['label'] ); ?>
				<?php if ( $required ) : ?>
					<span aria-hidden="true">*</span>
				<?php endif; ?>
			</label>
			<?php if ( 'select' === $type ) : ?>
				<select id="<?php echo esc_attr( $id ); ?>" name="<?php echo esc_attr( $key ); ?>" <?php echo $required ? 'required' : ''; ?>>
					<option value=""><?php esc_html_e( 'یک گزینه را انتخاب کنید', 'melipayamak-otp' ); ?></option>
					<?php foreach ( $field['options'] as $option ) : ?>
						<option value="<?php echo esc_attr( $option ); ?>"><?php echo esc_html( $option ); ?></option>
					<?php endforeach; ?>
				</select>
			<?php elseif ( 'checkbox' === $type ) : ?>
				<input id="<?php echo esc_attr( $id ); ?>" name="<?php echo esc_attr( $key ); ?>" type="checkbox" value="1" <?php echo $required ? 'required' : ''; ?> />
			<?php else : ?>
				<input id="<?php echo esc_attr( $id ); ?>" name="<?php echo esc_attr( $key ); ?>" type="<?php echo 'email' === $type ? 'email' : ( 'phone' === $type ? 'tel' : 'text' ); ?>" <?php echo 'phone' === $type ? 'inputmode="tel"' : ''; ?> placeholder=" " maxlength="<?php echo 'email' === $type ? '254' : '500'; ?>" <?php echo $required ? 'required' : ''; ?> />
			<?php endif; ?>
		</div>
		<?php
		return (string) ob_get_clean();
	}
}
