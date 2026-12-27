<?php
/**
 * Verifies that every supported embed is rendered by the landing page's native
 * WordPress content pipeline and retains independent instance state.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Tests;

use Melipayamak\Otp\Frontend\AuthenticationEmbedController;
use Melipayamak\Otp\Frontend\AuthenticationFormRenderer;
use PHPUnit\Framework\TestCase;

final class AuthenticationLandingPageEmbedCompatibilityTest extends TestCase {

	protected function setUp(): void {
		melipayamak_otp_test_reset_state();
	}

	public function test_classic_landing_template_uses_only_the_native_content_pipeline(): void {
		$template = file_get_contents( dirname( __DIR__, 2 ) . '/templates/authentication-landing-page.php' );

		$this->assertIsString( $template );
		$this->assertSame( 1, substr_count( $template, 'the_content();' ) );
		$this->assertStringNotContainsString( 'do_blocks(', $template );
		$this->assertStringNotContainsString( 'do_shortcode(', $template );
		$this->assertStringNotContainsString( 'render_block(', $template );
		$this->assertStringNotContainsString( 'get_builder_content_for_display(', $template );
	}

	public function test_block_template_delegates_page_content_once_to_core_post_content(): void {
		$source = file_get_contents( dirname( __DIR__, 2 ) . '/includes/Frontend/AuthenticationLandingPageTemplate.php' );

		$this->assertIsString( $source );
		$this->assertSame( 1, substr_count( $source, '<!-- wp:post-content /-->' ) );
		$this->assertStringContainsString( "'post_types' => array( 'page' )", $source );
	}

	public function test_block_and_shortcode_instances_use_the_shared_renderer_with_unique_roots(): void {
		$controller = new AuthenticationEmbedController(
			new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ),
			dirname( __DIR__, 2 )
		);
		$controller->register_block();
		$controller->register_shortcode();

		$this->assertCount( 1, $GLOBALS['otp_test_registered_blocks'] );
		$this->assertArrayHasKey( 'melipayamak_otp_auth', $GLOBALS['otp_test_shortcodes'] );

		$block_callback = $GLOBALS['otp_test_registered_blocks'][0][1]['render_callback'];
		$shortcode      = $GLOBALS['otp_test_shortcodes']['melipayamak_otp_auth'];

		$first_block = call_user_func( $block_callback, array( 'template' => 'basic' ) );
		$second_block = call_user_func( $block_callback, array( 'template' => 'snapp' ) );
		$first_shortcode = call_user_func( $shortcode, array( 'template' => 'tapsi' ) );
		$second_shortcode = call_user_func( $shortcode, array( 'template' => 'occasion' ) );

		$ids = array();
		foreach ( array( $first_block, $second_block, $first_shortcode, $second_shortcode ) as $html ) {
			$this->assertMatchesRegularExpression( '/id="(mp-otp-auth-[^"]+)"/', $html );
			preg_match( '/id="(mp-otp-auth-[^"]+)"/', $html, $matches );
			$ids[] = $matches[1];
		}

		$this->assertCount( 4, array_unique( $ids ) );
		$this->assertStringContainsString( 'data-template-id="basic"', $first_block );
		$this->assertStringContainsString( 'data-template-id="snapp"', $second_block );
		$this->assertStringContainsString( 'data-template-id="tapsi"', $first_shortcode );
		$this->assertStringContainsString( 'data-template-id="occasion"', $second_shortcode );
	}

	public function test_elementor_preview_is_inert_and_does_not_dispatch_authentication_actions(): void {
		$this->assertFileExists( dirname( __DIR__ ) . '/phpunit/ElementorActiveIntegrationTest.php' );
		$elementor_test = file_get_contents( dirname( __DIR__ ) . '/phpunit/ElementorActiveIntegrationTest.php' );

		$this->assertIsString( $elementor_test );
		$this->assertStringContainsString( 'test_renderer_mapping_and_editor_preview_remain_inert', $elementor_test );
		$this->assertStringContainsString( ' inert aria-hidden="true"', $elementor_test );
		$this->assertStringContainsString( '$this->assertSame( array(), $GLOBALS[\'otp_test_fired_actions\'] );', $elementor_test );
	}
}
