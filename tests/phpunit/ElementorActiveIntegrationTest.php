<?php
/**
 * Exercises the active Elementor adapter using isolated API doubles.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Tests;

use Elementor\Plugin as ElementorPlugin;
use Melipayamak\Otp\Frontend\AuthenticationFormRenderer;
use Melipayamak\Otp\Frontend\ElementorAuthenticationWidget;
use Melipayamak\Otp\Frontend\ElementorIntegration;
use PHPUnit\Framework\TestCase;

final class ElementorActiveIntegrationTest extends TestCase {

	protected function setUp(): void {
		melipayamak_otp_test_reset_state();
	}

	/**
	 * @runInSeparateProcess
	 * @preserveGlobalState disabled
	 */
	public function test_active_elementor_registers_widget_and_complete_control_surface(): void {
		require_once dirname( __DIR__ ) . '/fixtures/ElementorStubs.php';

		$manager = new class() {
			public $widgets = array();
			public function register( $widget ): void {
				$this->widgets[] = $widget;
			}
		};

		$integration = new ElementorIntegration( new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ) );
		$integration->register_widget( $manager );

		$this->assertCount( 1, $manager->widgets );
		$widget = $manager->widgets[0];
		$this->assertInstanceOf( ElementorAuthenticationWidget::class, $widget );
		$this->assertSame( 'melipayamak-otp-authentication', $widget->get_name() );
		$this->assertSame( array( 'general' ), $widget->get_categories() );
		$this->assertContains( 'melipayamak-otp-authentication', $widget->get_style_depends() );
		$this->assertContains( 'melipayamak-otp-authentication', $widget->get_script_depends() );

		$widget->run_register_controls();
		$controls = $widget->get_test_controls();
		$responsive = $widget->get_test_responsive_controls();

		foreach (
			array(
				'template', 'registration_visibility', 'logo_visibility', 'logo_id',
				'logo_alignment', 'site_name', 'site_name_position', 'terms_page_id',
				'copyright_visibility', 'copyright_text', 'background_color', 'text_color',
				'accent_color', 'border_color', 'border_radius', 'alignment',
			) as $control
		) {
			$this->assertArrayHasKey( $control, $controls, 'Missing Elementor control: ' . $control );
		}

		foreach ( array( 'content_width', 'spacing', 'font_size' ) as $control ) {
			$this->assertArrayHasKey( $control, $responsive, 'Missing responsive control: ' . $control );
		}

		foreach ( $controls as $control_id => $control_settings ) {
			$this->assertSame(
				'otp-elementor-editor-control',
				$control_settings['classes'] ?? null,
				'Elementor editor control is missing its plugin-owned marker: ' . $control_id
			);
		}

		foreach ( $responsive as $control_id => $control_settings ) {
			$this->assertSame(
				'otp-elementor-editor-control',
				$control_settings['classes'] ?? null,
				'Responsive Elementor editor control is missing its plugin-owned marker: ' . $control_id
			);
		}

		$this->assertArrayNotHasKey( 'verification_mode', $controls );
		$this->assertArrayNotHasKey( 'provider', $controls );
		$this->assertArrayNotHasKey( 'otp_expiry', $controls );
	}

	/**
	 * @runInSeparateProcess
	 * @preserveGlobalState disabled
	 */
	public function test_editor_styles_are_enqueued_in_order_on_the_elementor_editor_hook(): void {
		require_once dirname( __DIR__ ) . '/fixtures/ElementorStubs.php';

		$integration = new ElementorIntegration( new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ) );
		$integration->register();

		$editor_actions = array_values(
			array_filter(
				$GLOBALS['otp_test_actions'],
				static function ( array $action ): bool {
					return 'elementor/editor/after_enqueue_styles' === $action[0];
				}
			)
		);
		$this->assertSame(
			array( array( 'elementor/editor/after_enqueue_styles', array( $integration, 'enqueue_editor_styles' ) ) ),
			$editor_actions
		);
		$this->assertSame( array(), $GLOBALS['otp_test_styles'] );

		$integration->enqueue_editor_styles();

		$this->assertSame(
			array(
				array(
					'melipayamak-otp-editor-tokens',
					'https://example.test/assets/css/ui-kit-tokens.css',
					array(),
				),
				array(
					'melipayamak-otp-elementor-editor',
					'https://example.test/assets/css/ui-kit-builder.css',
					array( 'melipayamak-otp-editor-tokens' ),
				),
			),
			array_map(
				static function ( array $style ): array {
					return array_slice( $style, 0, 3 );
				},
				$GLOBALS['otp_test_styles']
			)
		);

		$builder_css = file_get_contents( dirname( __DIR__, 2 ) . '/assets/css/ui-kit-builder.css' );
		$this->assertIsString( $builder_css );
		$this->assertStringContainsString( '.elementor-editor-active', $builder_css );
		$this->assertStringContainsString( '.otp-elementor-editor-control', $builder_css );
	}

	/**
	 * @runInSeparateProcess
	 * @preserveGlobalState disabled
	 */
	public function test_renderer_mapping_and_editor_preview_remain_inert(): void {
		require_once dirname( __DIR__ ) . '/fixtures/ElementorStubs.php';

		ElementorAuthenticationWidget::set_shared_renderer(
			new AuthenticationFormRenderer( 'https://example.test/plugins/otp' )
		);
		$widget = new ElementorAuthenticationWidget();
		$widget->set_test_settings(
			array(
				'template' => 'snapp',
				'registration_visibility' => 'hide',
				'logo_visibility' => 'show',
				'logo_id' => array( 'id' => 91 ),
				'logo_alignment' => 'right',
				'site_name' => 'Widget Brand',
				'site_name_position' => 'above',
				'terms_page_id' => '55',
				'copyright_visibility' => 'show',
				'copyright_text' => 'Widget copyright',
				'background_color' => '#f8fafc',
				'text_color' => '#202833',
				'accent_color' => '#1769aa',
				'border_color' => '#d7dce2',
				'alignment' => 'right',
				'border_radius' => array( 'size' => 18 ),
				'content_width' => array( 'size' => 640 ),
				'spacing' => array( 'size' => 24 ),
				'font_size' => array( 'size' => 18 ),
			)
		);

		$GLOBALS['otp_test_image_attachments'][91] = true;

		ElementorPlugin::$instance = (object) array(
			'editor' => new class() {
				public function is_edit_mode(): bool {
					return true;
				}
			},
		);

		ob_start();
		$widget->run_render();
		$html = (string) ob_get_clean();

		$this->assertStringContainsString( 'mp-otp-elementor-preview', $html );
		$this->assertStringContainsString( ' inert aria-hidden="true"', $html );
		$this->assertStringContainsString( 'data-template-id="snapp"', $html );
		$this->assertStringContainsString( 'mp-otp-auth--align-right', $html );
		$this->assertStringContainsString( 'mp-otp-auth__brand--align-right', $html );
		$this->assertStringContainsString( 'src="https://example.test/media/91.png"', $html );
		$this->assertStringContainsString( '<span class="mp-otp-auth__site-name">Widget Brand</span>', $html );
		$this->assertStringContainsString( 'data-site-name-position="above"', $html );
		$this->assertStringContainsString( 'href="https://example.test/terms/?page_id=55" target="_blank" rel="noopener noreferrer"', $html );
		$this->assertStringContainsString( '--mp-otp-bg:#f8fafc', $html );
		$this->assertStringContainsString( '--mp-otp-text:#202833', $html );
		$this->assertStringContainsString( '--mp-otp-accent:#1769aa', $html );
		$this->assertStringContainsString( '--mp-otp-border:#d7dce2', $html );
		$this->assertStringContainsString( '--mp-otp-radius:18px', $html );
		$this->assertStringContainsString( '--mp-otp-width:640px', $html );
		$this->assertStringContainsString( '--mp-otp-spacing:24px', $html );
		$this->assertStringContainsString( '--mp-otp-font-size:18px', $html );
		$this->assertStringNotContainsString( 'data-auth-purpose="registration"', $html );
		$this->assertStringContainsString( 'Widget copyright', $html );
		$this->assertSame( array(), $GLOBALS['otp_test_fired_actions'] );
		$this->assertNotEmpty( $GLOBALS['otp_test_scripts'] );
		$this->assertNotEmpty( $GLOBALS['otp_test_styles'] );
	}

	/**
	 * @runInSeparateProcess
	 * @preserveGlobalState disabled
	 */
	public function test_responsive_styles_are_scoped_to_each_widget_instance(): void {
		require_once dirname( __DIR__ ) . '/fixtures/ElementorStubs.php';
		ElementorAuthenticationWidget::set_shared_renderer(
			new AuthenticationFormRenderer( 'https://example.test/plugins/otp' )
		);

		$first = new ElementorAuthenticationWidget();
		$first->set_test_id( 'widget-first' );
		$first->set_test_settings(
			array(
				'content_width_tablet' => array( 'size' => 720 ),
				'spacing_tablet' => array( 'size' => 30 ),
				'font_size_mobile' => array( 'size' => 20 ),
			)
		);

		$second = new ElementorAuthenticationWidget();
		$second->set_test_id( 'widget-second' );
		$second->set_test_settings(
			array(
				'content_width_mobile' => array( 'size' => 480 ),
				'spacing_mobile' => array( 'size' => 18 ),
			)
		);

		ob_start();
		$first->run_render();
		$first_html = (string) ob_get_clean();
		ob_start();
		$second->run_render();
		$second_html = (string) ob_get_clean();

		$this->assertNotEmpty( $first_html );
		$this->assertNotEmpty( $second_html );
		$this->assertCount( 2, $GLOBALS['otp_test_inline_styles'] );
		$first_css = $GLOBALS['otp_test_inline_styles'][0][1];
		$second_css = $GLOBALS['otp_test_inline_styles'][1][1];

		$this->assertStringContainsString( '.elementor-element-widget-first .mp-otp-auth', $first_css );
		$this->assertStringContainsString( 'max-width:1024px', $first_css );
		$this->assertStringContainsString( '--mp-otp-width:720px', $first_css );
		$this->assertStringContainsString( '--mp-otp-spacing:30px', $first_css );
		$this->assertStringContainsString( '--mp-otp-font-size:20px', $first_css );
		$this->assertStringNotContainsString( 'widget-second', $first_css );

		$this->assertStringContainsString( '.elementor-element-widget-second .mp-otp-auth', $second_css );
		$this->assertStringContainsString( 'max-width:767px', $second_css );
		$this->assertStringContainsString( '--mp-otp-width:480px', $second_css );
		$this->assertStringContainsString( '--mp-otp-spacing:18px', $second_css );
		$this->assertStringNotContainsString( 'widget-first', $second_css );
	}
}
