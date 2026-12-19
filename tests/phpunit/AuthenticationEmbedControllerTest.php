<?php
/**
 * Tests Gutenberg and shortcode integration with the shared authentication renderer.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Tests;

use Melipayamak\Otp\Admin\Settings;
use Melipayamak\Otp\Frontend\AuthenticationEmbedController;
use Melipayamak\Otp\Frontend\AuthenticationFormRenderer;
use PHPUnit\Framework\TestCase;

final class AuthenticationEmbedControllerTest extends TestCase {

	protected function setUp(): void {
		melipayamak_otp_test_reset_state();
	}

	public function test_registers_dynamic_block_and_documented_shortcode(): void {
		$plugin_directory = dirname( __DIR__, 2 ) . DIRECTORY_SEPARATOR;
		$controller       = new AuthenticationEmbedController(
			new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ),
			$plugin_directory
		);

		$controller->register();
		$controller->register_block();
		$controller->register_shortcode();

		$this->assertCount( 1, $GLOBALS['otp_test_registered_blocks'] );
		$this->assertSame(
			$plugin_directory . 'blocks/authentication',
			$GLOBALS['otp_test_registered_blocks'][0][0]
		);
		$this->assertFileExists( $plugin_directory . 'blocks/authentication/block.json' );
		$block_metadata = json_decode(
			(string) file_get_contents( $plugin_directory . 'blocks/authentication/block.json' ),
			true
		);
		$this->assertIsArray( $block_metadata );
		$this->assertSame( 'melipayamak-otp/authentication', $block_metadata['name'] );
		$this->assertContains( 'file:../../assets/css/fonts.css', $block_metadata['editorStyle'] );
		$this->assertContains( 'file:../../assets/css/authentication-form.css', $block_metadata['editorStyle'] );
		$this->assertArrayHasKey( 'background_color', $block_metadata['attributes'] );
		$this->assertArrayHasKey( 'registration_visibility', $block_metadata['attributes'] );
		$this->assertArrayHasKey( 'logo_visibility', $block_metadata['attributes'] );
		$this->assertArrayHasKey( 'copyright_text', $block_metadata['attributes'] );
		$this->assertArrayHasKey( 'logo_alignment', $block_metadata['attributes'] );
		$this->assertArrayHasKey( 'site_name', $block_metadata['attributes'] );
		$this->assertArrayHasKey( 'site_name_position', $block_metadata['attributes'] );
		$this->assertArrayHasKey( 'terms_page_id', $block_metadata['attributes'] );
		$editor_script = file_get_contents(
			$plugin_directory . 'blocks/authentication/index.js'
		);
		$this->assertIsString( $editor_script );
		$this->assertStringContainsString( 'function AuthenticationBlockEdit', $editor_script );
		$this->assertStringContainsString( "group: 'settings'", $editor_script );
		$this->assertStringContainsString( "group: 'styles'", $editor_script );
		$this->assertStringContainsString( 'ServerSideRender', $editor_script );
		$this->assertIsCallable( $GLOBALS['otp_test_registered_blocks'][0][1]['render_callback'] );
		$this->assertArrayHasKey( 'melipayamak_otp_auth', $GLOBALS['otp_test_shortcodes'] );
		$this->assertIsCallable( $GLOBALS['otp_test_shortcodes']['melipayamak_otp_auth'] );
		$guide_source = file_get_contents(
			$plugin_directory . 'src/admin/components/UsageGuide.tsx'
		);
		$this->assertIsString( $guide_source );
		$this->assertStringContainsString( 'melipayamak-otp/authentication', $guide_source );
		$this->assertStringContainsString( '[melipayamak_otp_auth]', $guide_source );
	}

	public function test_advanced_shortcode_attributes_override_site_presentation_settings(): void {
		$settings = Settings::defaults();
		$settings['styles']['logo_enabled'] = false;
		$settings['styles']['copyright_enabled'] = false;
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;
		$GLOBALS['otp_test_image_attachments'][73] = true;

		$controller = new AuthenticationEmbedController(
			new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ),
			dirname( __DIR__, 2 )
		);
		$controller->register_shortcode();
		$shortcode  = $GLOBALS['otp_test_shortcodes']['melipayamak_otp_auth'];
		$html       = call_user_func(
			$shortcode,
			array(
				'template'             => 'tapsi',
				'logo_visibility'      => 'show',
				'logo_id'              => '73',
				'logo_alignment'       => 'right',
				'site_name'            => 'Shortcode Site',
				'site_name_position'   => 'above',
				'terms_page_id'        => '73',
				'copyright_visibility' => 'show',
				'copyright_text'       => 'Shortcode branding',
				'accent_color'         => '#ff9900',
				'content_width'        => '700',
				'alignment'            => 'left',
				'unknown_attribute'    => '<script>',
			)
		);

		$this->assertStringContainsString( 'mp-otp-auth--template-tapsi', $html );
		$this->assertStringContainsString( 'mp-otp-auth--align-left', $html );
		$this->assertStringContainsString( 'src="https://example.test/media/73.png"', $html );
		$this->assertStringContainsString( 'mp-otp-auth__brand--align-right', $html );
		$this->assertStringContainsString( 'data-site-name-position="above"', $html );
		$this->assertStringContainsString( 'Shortcode Site', $html );
		$this->assertStringContainsString( 'target="_blank" rel="noopener noreferrer"', $html );
		$this->assertStringContainsString( 'Shortcode branding', $html );
		$this->assertStringContainsString( '--mp-otp-accent:#ff9900', $html );
		$this->assertStringContainsString( '--mp-otp-width:700px', $html );
		$this->assertStringNotContainsString( 'unknown_attribute', $html );
		$this->assertStringNotContainsString( '<script>', $html );
	}

	public function test_occasion_customizations_are_applied_through_both_block_and_shortcode(): void {
		$settings = Settings::defaults();
		$settings['login_register']['template_id'] = 'basic';
		$settings['styles']['logo_enabled'] = false;
		$settings['styles']['copyright_enabled'] = false;
		$settings['styles']['background_color'] = '#f0f0f0';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;
		$GLOBALS['otp_test_image_attachments'][73] = true;

		$controller = new AuthenticationEmbedController(
			new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ),
			dirname( __DIR__, 2 )
		);
		$controller->register_block();
		$controller->register_shortcode();
		$attributes = array(
			'template'             => 'occasion',
			'logo_visibility'      => 'show',
			'logo_id'              => 73,
			'logo_alignment'       => 'left',
			'site_name'            => 'Occasion Brand',
			'site_name_position'   => 'below',
			'terms_page_id'        => 74,
			'copyright_visibility' => 'show',
			'copyright_text'       => 'Occasion attribution',
			'background_color'     => '#112233',
			'text_color'           => '#eeeeee',
			'accent_color'         => '#cc3344',
			'border_color'         => '#445566',
			'border_radius'        => 18,
			'content_width'        => 640,
			'spacing'              => 24,
			'font_size'            => 18,
			'alignment'            => 'right',
		);
		$block_html = call_user_func( $GLOBALS['otp_test_registered_blocks'][0][1]['render_callback'], $attributes );
		$shortcode_html = call_user_func( $GLOBALS['otp_test_shortcodes']['melipayamak_otp_auth'], $attributes );

		foreach ( array( $block_html, $shortcode_html ) as $html ) {
			$this->assertStringContainsString( 'data-template-id="occasion"', $html );
			$this->assertStringContainsString( 'mp-otp-auth__brand--align-left', $html );
			$this->assertStringContainsString( 'data-site-name-position="below"', $html );
			$this->assertStringContainsString( 'Occasion Brand', $html );
			$this->assertStringContainsString( 'href="https://example.test/terms/?page_id=74" target="_blank" rel="noopener noreferrer"', $html );
			$this->assertStringContainsString( 'mp-otp-auth--align-right', $html );
			$this->assertStringContainsString( '--mp-otp-bg:#112233', $html );
			$this->assertStringContainsString( '--mp-otp-text:#eeeeee', $html );
			$this->assertStringContainsString( '--mp-otp-accent:#cc3344', $html );
			$this->assertStringContainsString( '--mp-otp-border:#445566', $html );
			$this->assertStringContainsString( '--mp-otp-radius:18px', $html );
			$this->assertStringContainsString( '--mp-otp-width:640px', $html );
			$this->assertStringContainsString( '--mp-otp-spacing:24px', $html );
			$this->assertStringContainsString( '--mp-otp-font-size:18px', $html );
			$this->assertStringContainsString( 'src="https://example.test/media/73.png"', $html );
			$this->assertStringContainsString( 'Occasion attribution', $html );
		}
	}

	public function test_block_and_shortcode_share_renderer_with_presentation_only_overrides(): void {
		$settings = Settings::defaults();
		$settings['login_register']['template_id'] = 'basic';
		$settings['login_register']['registration_enabled'] = false;
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$controller = new AuthenticationEmbedController(
			new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ),
			dirname( __DIR__, 2 )
		);
		$controller->register_block();
		$controller->register_shortcode();

		$this->assertSame( array(), $GLOBALS['otp_test_scripts'] );
		$this->assertSame( array(), $GLOBALS['otp_test_styles'] );

		$block_callback = $GLOBALS['otp_test_registered_blocks'][0][1]['render_callback'];
		$shortcode      = $GLOBALS['otp_test_shortcodes']['melipayamak_otp_auth'];
		$block_html     = call_user_func( $block_callback, array( 'template' => 'snapp' ) );
		$shortcode_html = call_user_func( $shortcode, array( 'template' => 'tapsi' ) );
		$invalid_html   = call_user_func( $shortcode, array( 'template' => '<script>' ) );

		$this->assertStringContainsString( 'data-template-id="snapp"', $block_html );
		$this->assertStringContainsString( 'data-template-id="tapsi"', $shortcode_html );
		$this->assertStringContainsString( 'data-template-id="basic"', $invalid_html );
		$this->assertStringNotContainsString( 'data-auth-purpose="registration"', $block_html );
		$this->assertStringNotContainsString( '<script>', $invalid_html );
		$this->assertSame( 'melipayamak-otp-authentication', $GLOBALS['otp_test_scripts'][0][0] );
		$this->assertSame( 'melipayamak-otp-fonts', $GLOBALS['otp_test_styles'][0][0] );
		$this->assertSame( 'melipayamak-otp-authentication', $GLOBALS['otp_test_styles'][1][0] );
	}
}
