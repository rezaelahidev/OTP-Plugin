<?php
/**
 * Native Elementor widget for the shared authentication form.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Frontend;

use Elementor\Controls_Manager;
use Elementor\Widget_Base;

/**
 * Exposes the existing authentication embed presentation options in Elementor.
 *
 * Authentication behavior remains in AuthenticationFormRenderer and the
 * server-side authentication services. This class is only a delivery adapter.
 */
final class ElementorAuthenticationWidget extends Widget_Base {

	/**
	 * Shared service survives Elementor-created widget instances.
	 *
	 * @var AuthenticationFormRenderer|null
	 */
	private static $shared_renderer;

	/**
	 * Provides the shared renderer to every widget instance Elementor creates.
	 *
	 * Elementor may construct a fresh widget instance from its stored widget
	 * class after registration, so instance-only dependency injection is not
	 * reliable across editor and frontend rendering lifecycles.
	 *
	 * @param AuthenticationFormRenderer $renderer Shared authentication renderer.
	 */
	public static function set_shared_renderer( AuthenticationFormRenderer $renderer ): void {
		self::$shared_renderer = $renderer;
	}

	/**
	 * Returns the stable Elementor widget identifier.
	 */
	public function get_name(): string {
		return 'melipayamak-otp-authentication';
	}

	/**
	 * Returns the widget title shown in Elementor.
	 */
	public function get_title(): string {
		return __( 'MeliPayamak Login/Register', 'melipayamak-otp' );
	}

	/**
	 * Returns the Elementor icon identifier.
	 */
	public function get_icon(): string {
		return 'eicon-lock-user';
	}

	/**
	 * Returns the Elementor widget categories.
	 */
	public function get_categories(): array {
		return array( 'general' );
	}

	/**
	 * Declares the shared form styles so Elementor loads them in its preview canvas.
	 *
	 * @return array
	 */
	public function get_style_depends(): array {
		return array( 'melipayamak-otp-fonts', 'melipayamak-otp-authentication' );
	}

	/**
	 * Declares the shared form behavior script as an Elementor widget dependency.
	 *
	 * @return array
	 */
	public function get_script_depends(): array {
		return array( 'melipayamak-otp-authentication' );
	}

	/**
	 * Returns searchable terms for the widget.
	 */
	public function get_keywords(): array {
		return array( 'melipayamak', 'otp', 'login', 'register', 'authentication' );
	}

	/**
	 * Registers the same presentation controls exposed by Gutenberg and shortcode.
	 */
	protected function register_controls(): void {
		$this->start_controls_section(
			'mp_otp_content',
			array(
				'label' => __( 'Authentication form', 'melipayamak-otp' ),
				'tab'   => Controls_Manager::TAB_CONTENT,
			)
		);

		$this->add_control(
			'template',
			array(
				'label'   => __( 'Template', 'melipayamak-otp' ),
				'type'    => Controls_Manager::SELECT,
				'default' => '',
				'options' => array(
					''         => __( 'Use site default', 'melipayamak-otp' ),
					'basic'    => __( 'Basic', 'melipayamak-otp' ),
					'digikala' => __( 'Digikala-inspired', 'melipayamak-otp' ),
					'snapp'    => __( 'Snapp-inspired', 'melipayamak-otp' ),
					'tapsi'    => __( 'Tapsi-inspired', 'melipayamak-otp' ),
					'occasion' => __( 'Occasion-based (Yalda)', 'melipayamak-otp' ),
				),
			)
		);

		$this->add_control(
			'registration_visibility',
			array(
				'label'       => __( 'Registration form', 'melipayamak-otp' ),
				'type'        => Controls_Manager::SELECT,
				'default'     => '',
				'options'     => $this->visibility_options(),
				'description' => __(
					'The site-wide setting remains authoritative and can disable registration globally.',
					'melipayamak-otp'
				),
			)
		);

		$this->add_control(
			'logo_visibility',
			array(
				'label'   => __( 'Logo visibility', 'melipayamak-otp' ),
				'type'    => Controls_Manager::SELECT,
				'default' => '',
				'options' => $this->visibility_options(),
			)
		);

		$this->add_control(
			'logo_id',
			array(
				'label'       => __( 'Instance logo', 'melipayamak-otp' ),
				'type'        => Controls_Manager::MEDIA,
				'default'     => array( 'url' => '' ),
				'media_type'  => 'image',
				'description' => __(
					'Choose an image for this widget only. Leave empty to inherit the site logo.',
					'melipayamak-otp'
				),
			)
		);

		$this->add_control(
			'logo_alignment',
			array(
				'label'   => __( 'Logo alignment', 'melipayamak-otp' ),
				'type'    => Controls_Manager::SELECT,
				'default' => '',
				'options' => array(
					''       => __( 'Use site default', 'melipayamak-otp' ),
					'left'   => __( 'Left', 'melipayamak-otp' ),
					'center' => __( 'Center', 'melipayamak-otp' ),
					'right'  => __( 'Right', 'melipayamak-otp' ),
				),
			)
		);

		$this->add_control(
			'site_name',
			array(
				'label'       => __( 'Instance site name', 'melipayamak-otp' ),
				'type'        => Controls_Manager::TEXT,
				'default'     => '',
				'maxlength'   => 100,
				'label_block' => true,
				'description' => __(
					'Leave empty to inherit the configured site name or WordPress site title.',
					'melipayamak-otp'
				),
			)
		);

		$this->add_control(
			'site_name_position',
			array(
				'label'   => __( 'Site-name position', 'melipayamak-otp' ),
				'type'    => Controls_Manager::SELECT,
				'default' => '',
				'options' => array(
					''       => __( 'Use site default', 'melipayamak-otp' ),
					'before' => __( 'Before logo', 'melipayamak-otp' ),
					'after'  => __( 'After logo', 'melipayamak-otp' ),
					'above'  => __( 'Above logo', 'melipayamak-otp' ),
					'below'  => __( 'Below logo', 'melipayamak-otp' ),
				),
			)
		);

		$this->add_control(
			'terms_page_id',
			array(
				'label'   => __( 'Terms and conditions page', 'melipayamak-otp' ),
				'type'    => Controls_Manager::SELECT,
				'default' => '0',
				'options' => $this->published_page_options(),
			)
		);

		$this->add_control(
			'copyright_visibility',
			array(
				'label'   => __( 'Copyright visibility', 'melipayamak-otp' ),
				'type'    => Controls_Manager::SELECT,
				'default' => '',
				'options' => $this->visibility_options(),
			)
		);

		$this->add_control(
			'copyright_text',
			array(
				'label'       => __( 'Instance copyright text', 'melipayamak-otp' ),
				'type'        => Controls_Manager::TEXT,
				'default'     => '',
				'maxlength'   => 250,
				'label_block' => true,
				'description' => __( 'Leave empty to inherit the site-wide copyright text.', 'melipayamak-otp' ),
			)
		);

		$this->end_controls_section();

		$this->start_controls_section(
			'mp_otp_style',
			array(
				'label' => __( 'Form appearance', 'melipayamak-otp' ),
				'tab'   => Controls_Manager::TAB_STYLE,
			)
		);

		foreach (
			array(
				'background_color' => __( 'Background color', 'melipayamak-otp' ),
				'text_color'       => __( 'Text color', 'melipayamak-otp' ),
				'accent_color'     => __( 'Accent and button color', 'melipayamak-otp' ),
				'border_color'     => __( 'Field and border color', 'melipayamak-otp' ),
			) as $control_id => $label
		) {
			$this->add_control(
				$control_id,
				array(
					'label'   => $label,
					'type'    => Controls_Manager::COLOR,
					'default' => '',
				)
			);
		}

		$this->add_control(
			'border_radius',
			array(
				'label'       => __( 'Border radius', 'melipayamak-otp' ),
				'type'        => Controls_Manager::SLIDER,
				'size_units'  => array( 'px' ),
				'range'       => array(
					'px' => array(
						'min' => -1,
						'max' => 40,
					),
				),
				'default'     => array(
					'size' => -1,
					'unit' => 'px',
				),
				'description' => __( 'Use -1 to inherit the selected template radius.', 'melipayamak-otp' ),
			)
		);

		$this->add_responsive_control(
			'content_width',
			array(
				'label'       => __( 'Form width', 'melipayamak-otp' ),
				'type'        => Controls_Manager::SLIDER,
				'size_units'  => array( 'px' ),
				'range'       => array(
					'px' => array(
						'min' => 0,
						'max' => 1000,
					),
				),
				'default'     => array(
					'size' => 0,
					'unit' => 'px',
				),
				'description' => __(
					'Use 0 to inherit the template width. Responsive overrides apply to this widget instance.',
					'melipayamak-otp'
				),
			)
		);

		$this->add_responsive_control(
			'spacing',
			array(
				'label'       => __( 'Field spacing', 'melipayamak-otp' ),
				'type'        => Controls_Manager::SLIDER,
				'size_units'  => array( 'px' ),
				'range'       => array(
					'px' => array(
						'min' => 0,
						'max' => 48,
					),
				),
				'default'     => array(
					'size' => 0,
					'unit' => 'px',
				),
				'description' => __( 'Use 0 to inherit the site-wide spacing.', 'melipayamak-otp' ),
			)
		);

		$this->add_responsive_control(
			'font_size',
			array(
				'label'       => __( 'Base font size', 'melipayamak-otp' ),
				'type'        => Controls_Manager::SLIDER,
				'size_units'  => array( 'px' ),
				'range'       => array(
					'px' => array(
						'min' => 0,
						'max' => 24,
					),
				),
				'default'     => array(
					'size' => 0,
					'unit' => 'px',
				),
				'description' => __( 'Use 0 to inherit the site-wide font size.', 'melipayamak-otp' ),
			)
		);

		$this->add_control(
			'alignment',
			array(
				'label'   => __( 'Form alignment', 'melipayamak-otp' ),
				'type'    => Controls_Manager::SELECT,
				'default' => '',
				'options' => array(
					''       => __( 'Use site default', 'melipayamak-otp' ),
					'left'   => __( 'Left', 'melipayamak-otp' ),
					'center' => __( 'Center', 'melipayamak-otp' ),
					'right'  => __( 'Right', 'melipayamak-otp' ),
				),
			)
		);

		$this->end_controls_section();

		$this->mark_editor_controls();
	}

	/**
	 * Adds the plugin-owned scope to each existing native control.
	 *
	 * Elementor's optimized add_control() path removes its `classes` argument.
	 * Updating the already-registered controls uses Elementor's stack update API
	 * after that optimization step, preserving the native control types/settings.
	 */
	private function mark_editor_controls(): void {
		$control_ids = array(
			'template',
			'registration_visibility',
			'logo_visibility',
			'logo_id',
			'logo_alignment',
			'site_name',
			'site_name_position',
			'terms_page_id',
			'copyright_visibility',
			'copyright_text',
			'background_color',
			'text_color',
			'accent_color',
			'border_color',
			'border_radius',
			'content_width',
			'spacing',
			'font_size',
			'alignment',
		);

		foreach ( $control_ids as $control_id ) {
			$this->update_control(
				$control_id,
				array( 'classes' => 'otp-elementor-editor-control' )
			);
		}
	}

	/**
	 * Renders through the same server-side form renderer as Gutenberg and shortcode.
	 */
	protected function render(): void {
		$settings   = $this->get_settings_for_display();
		$attributes = array();

		$scalar_controls = array(
			'template',
			'registration_visibility',
			'logo_visibility',
			'logo_alignment',
			'site_name',
			'site_name_position',
			'terms_page_id',
			'copyright_visibility',
			'copyright_text',
			'background_color',
			'text_color',
			'accent_color',
			'border_color',
			'alignment',
		);

		foreach ( $scalar_controls as $control ) {
			if (
				isset( $settings[ $control ] )
				&& is_scalar( $settings[ $control ] )
				&& '' !== (string) $settings[ $control ]
			) {
				$attributes[ $control ] = (string) $settings[ $control ];
			}
		}

		$logo    = isset( $settings['logo_id'] ) && is_array( $settings['logo_id'] ) ? $settings['logo_id'] : array();
		$logo_id = isset( $logo['id'] )
			? absint( $logo['id'] )
			: ( isset( $settings['logo_id'] ) && is_numeric( $settings['logo_id'] )
				? absint( $settings['logo_id'] )
				: 0 );
		if ( $logo_id > 0 ) {
			$attributes['logo_id'] = $logo_id;
			if ( empty( $attributes['logo_visibility'] ) ) {
				$attributes['logo_visibility'] = 'show';
			}
		}

		$attributes['border_radius'] = $this->control_number( $settings, 'border_radius', -1, -1, 40 );
		$attributes['content_width'] = $this->control_number( $settings, 'content_width', 0, 0, 1000 );
		$attributes['spacing']       = $this->control_number( $settings, 'spacing', 0, 0, 48 );
		$attributes['font_size']     = $this->control_number( $settings, 'font_size', 0, 0, 24 );

		if ( ! self::$shared_renderer instanceof AuthenticationFormRenderer ) {
			return;
		}

		$markup = self::$shared_renderer->render( $attributes );
		$this->add_responsive_instance_styles( $settings );
		$is_editor = false;
		if ( class_exists( '\\Elementor\\Plugin' ) && isset( \Elementor\Plugin::$instance ) ) {
			$elementor = \Elementor\Plugin::$instance;
			$is_editor = (
				isset( $elementor->editor )
				&& method_exists( $elementor->editor, 'is_edit_mode' )
				&& $elementor->editor->is_edit_mode()
			) || (
				isset( $elementor->preview )
				&& method_exists( $elementor->preview, 'is_preview_mode' )
				&& $elementor->preview->is_preview_mode()
			);
		}

		if ( $is_editor ) {
			// phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Shared renderer returns escaped, trusted form markup.
			echo '<div class="mp-otp-elementor-preview" inert aria-hidden="true">' . $markup . '</div>';
			return;
		}

		// phpcs:ignore WordPress.Security.EscapeOutput.OutputNotEscaped -- Shared renderer returns escaped, trusted form markup.
		echo $markup;
	}

	/**
	 * Returns the three-state visibility choices used by the existing embed APIs.
	 */
	private function visibility_options(): array {
		return array(
			''     => __( 'Use site default', 'melipayamak-otp' ),
			'show' => __( 'Show', 'melipayamak-otp' ),
			'hide' => __( 'Hide', 'melipayamak-otp' ),
		);
	}

	/**
	 * Lists only published local pages for the terms-page selector.
	 */
	private function published_page_options(): array {
		$options = array( '0' => __( 'Use site default', 'melipayamak-otp' ) );
		$pages   = get_pages(
			array(
				'post_status' => 'publish',
				'sort_column' => 'post_title',
				'sort_order'  => 'ASC',
				'number'      => 0,
			)
		);

		foreach ( $pages as $page ) {
			$options[ (string) $page->ID ] = $page->post_title;
		}

		return $options;
	}

	/**
	 * Reads Elementor slider values and applies a bounded integer range.
	 *
	 * @param array  $settings Elementor widget settings.
	 * @param string $key Setting key.
	 * @param int    $default Default value.
	 * @param int    $minimum Minimum allowed value.
	 * @param int    $maximum Maximum allowed value.
	 * @return int Bounded setting value.
	 */
	private function control_number( array $settings, string $key, int $default_value_value, int $minimum, int $maximum ): int {
		$value = isset( $settings[ $key ] ) ? $settings[ $key ] : $default_value_value;
		if ( is_array( $value ) ) {
			$value = isset( $value['size'] ) ? $value['size'] : $default_value_value;
		}

		if ( ! is_numeric( $value ) ) {
			return $default_value_value;
		}

		$value = (int) round( (float) $value );
		if ( $minimum > 0 && 0 === $value ) {
			return 0;
		}

		return min( $maximum, max( $minimum, $value ) );
	}

	/**
	 * Adds scoped tablet/mobile CSS variables for responsive controls.
	 *
	 * Desktop values are passed through the shared renderer. Breakpoint values
	 * are applied as scoped overrides without changing any other widget instance.
	 *
	 * @param array $settings Elementor widget settings.
	 */
	private function add_responsive_instance_styles( array $settings ): void {
		if ( ! function_exists( 'wp_add_inline_style' ) ) {
			return;
		}

		$widget_id = sanitize_html_class( $this->get_id() );
		if ( '' === $widget_id ) {
			return;
		}

		$properties  = array(
			'content_width' => array( '--mp-otp-width', 280, 1000 ),
			'spacing'       => array( '--mp-otp-spacing', 8, 48 ),
			'font_size'     => array( '--mp-otp-font-size', 12, 24 ),
		);
		$breakpoints = array(
			'tablet' => 1024,
			'mobile' => 767,
		);
		$css         = '';

		foreach ( $breakpoints as $device => $max_width ) {
			$declarations = array();

			foreach ( $properties as $control => $property ) {
				$key = $control . '_' . $device;
				if ( ! isset( $settings[ $key ] ) ) {
					continue;
				}

				$value = $settings[ $key ];
				if ( is_array( $value ) ) {
					$value = isset( $value['size'] ) ? $value['size'] : 0;
				}
				if ( ! is_numeric( $value ) || (float) $value <= 0 ) {
					continue;
				}

				$number         = (int) round( (float) $value );
				$number         = min( $property[2], max( $property[1], $number ) );
				$declarations[] = $property[0] . ':' . $number . 'px !important';
			}

			if ( ! empty( $declarations ) ) {
				$selector = '.elementor-element-' . $widget_id . ' .mp-otp-auth';
				$css     .= '@media (max-width:' . (int) $max_width . 'px){' . $selector . '{' . implode( ';', $declarations ) . '}}';
			}
		}

		if ( '' !== $css ) {
			wp_add_inline_style( 'melipayamak-otp-authentication', $css );
		}
	}
}
