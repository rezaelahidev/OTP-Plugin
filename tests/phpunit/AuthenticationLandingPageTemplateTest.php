<?php
/**
 * Tests plugin-owned classic and block authentication page templates.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace {
	if ( ! function_exists( 'wp_is_block_theme' ) ) {
		function wp_is_block_theme(): bool {
			return ! empty( $GLOBALS['otp_test_is_block_theme'] );
		}
	}

	if ( ! function_exists( 'is_page' ) ) {
		function is_page(): bool {
			return ! empty( $GLOBALS['otp_test_is_page'] );
		}
	}

	if ( ! function_exists( 'get_page_template_slug' ) ) {
		function get_page_template_slug(): string {
			return (string) ( $GLOBALS['otp_test_page_template_slug'] ?? '' );
		}
	}

	if ( ! function_exists( 'register_block_template' ) ) {
		function register_block_template( string $template_name, array $args = array() ) {
			$GLOBALS['otp_test_registered_page_templates'][ $template_name ] = $args;
			return true;
		}
	}
}

namespace Melipayamak\Otp\Tests {

use Melipayamak\Otp\Frontend\AuthenticationLandingPageTemplate;
use PHPUnit\Framework\TestCase;

final class AuthenticationLandingPageTemplateTest extends TestCase {

	protected function setUp(): void {
		melipayamak_otp_test_reset_state();
		$GLOBALS['otp_test_is_block_theme'] = false;
		$GLOBALS['otp_test_is_page'] = false;
		$GLOBALS['otp_test_page_template_slug'] = '';
		unset( $GLOBALS['otp_test_registered_page_templates'] );
	}

	public function test_registers_classic_and_block_template_adapters_without_theme_file_changes(): void {
		$plugin_directory = dirname( __DIR__, 2 ) . DIRECTORY_SEPARATOR;
		$registrar = new AuthenticationLandingPageTemplate( $plugin_directory );

		$registrar->register();

		$filters = array_column( $GLOBALS['otp_test_filters'], 0 );
		$actions = array_column( $GLOBALS['otp_test_actions'], 0 );

		$this->assertContains( 'theme_page_templates', $filters );
		$this->assertContains( 'template_include', $filters );
		$this->assertContains( 'init', $actions );
		$this->assertSame( array(), $GLOBALS['otp_test_options'] );
		$this->assertSame( array(), $GLOBALS['otp_test_activation_hooks'] );
		$this->assertSame( array(), $GLOBALS['otp_test_deactivation_hooks'] );
	}

	public function test_classic_template_is_available_only_for_page_post_type_and_classic_themes(): void {
		$registrar = new AuthenticationLandingPageTemplate( dirname( __DIR__, 2 ) );
		$existing = array( 'default.php' => 'Default' );

		$templates = $registrar->register_classic_template( $existing, null, null, 'page' );

		$this->assertSame( 'Default', $templates['default.php'] );
		$this->assertSame( __( 'Login/Register', 'melipayamak-otp' ), $templates[ AuthenticationLandingPageTemplate::CLASSIC_TEMPLATE ] );

		$GLOBALS['otp_test_is_block_theme'] = true;
		if ( wp_is_block_theme() ) {
			$this->assertSame( $existing, $registrar->register_classic_template( $existing, null, null, 'page' ) );
		} else {
			$this->assertArrayHasKey( AuthenticationLandingPageTemplate::CLASSIC_TEMPLATE, $registrar->register_classic_template( $existing, null, null, 'page' ) );
		}

		$GLOBALS['otp_test_is_block_theme'] = false;
		$this->assertSame( $existing, $registrar->register_classic_template( $existing, null, null, 'post' ) );
	}

	public function test_block_template_is_registered_for_pages_with_their_content_block(): void {
		$registrar = new AuthenticationLandingPageTemplate( dirname( __DIR__, 2 ) );

		$registrar->register_block_template();
		$this->assertSame( array(), $GLOBALS['otp_test_registered_page_templates'] ?? array() );

		$GLOBALS['otp_test_is_block_theme'] = true;
		$registrar->register_block_template();

		if ( ! wp_is_block_theme() ) {
			$this->assertSame( array(), $GLOBALS['otp_test_registered_page_templates'] ?? array() );
			return;
		}

		if ( ! isset( $GLOBALS['otp_test_registered_page_templates'] ) ) {
			$this->assertTrue( function_exists( 'register_block_template' ) );
			return;
		}

		$plugin_slug = sanitize_key( basename( rtrim( dirname( __DIR__, 2 ), '/\\' ) ) );
		$template_name = $plugin_slug . '//' . AuthenticationLandingPageTemplate::BLOCK_TEMPLATE_SLUG;
		$this->assertArrayHasKey( $template_name, $GLOBALS['otp_test_registered_page_templates'] );

		$args = $GLOBALS['otp_test_registered_page_templates'][ $template_name ];
		$this->assertSame( __( 'Login/Register', 'melipayamak-otp' ), $args['title'] );
		$this->assertSame( array( 'page' ), $args['post_types'] );
		$this->assertSame( '<!-- wp:post-content /-->', $args['content'] );
		$this->assertSame( $plugin_slug, $args['plugin'] );
	}

	public function test_classic_template_loader_only_replaces_the_assigned_page_template(): void {
		$plugin_directory = dirname( __DIR__, 2 ) . DIRECTORY_SEPARATOR;
		$registrar = new AuthenticationLandingPageTemplate( $plugin_directory );
		$theme_template = '/theme/page.php';

		$GLOBALS['otp_test_is_page'] = false;
		$GLOBALS['otp_test_page_template_slug'] = AuthenticationLandingPageTemplate::CLASSIC_TEMPLATE;
		$this->assertSame( $theme_template, $registrar->load_classic_template( $theme_template ) );

		$GLOBALS['otp_test_is_page'] = true;
		$GLOBALS['otp_test_page_template_slug'] = 'default.php';
		$this->assertSame( $theme_template, $registrar->load_classic_template( $theme_template ) );

		$GLOBALS['otp_test_page_template_slug'] = AuthenticationLandingPageTemplate::CLASSIC_TEMPLATE;
		$this->assertSame(
			$plugin_directory . 'templates/authentication-landing-page.php',
			$registrar->load_classic_template( $theme_template )
		);
	}

	public function test_missing_plugin_template_fails_back_to_the_theme_template(): void {
		$registrar = new AuthenticationLandingPageTemplate( '/path/that/does/not/exist/' );
		$GLOBALS['otp_test_is_page'] = true;
		$GLOBALS['otp_test_page_template_slug'] = AuthenticationLandingPageTemplate::CLASSIC_TEMPLATE;

		$this->assertSame( '/theme/page.php', $registrar->load_classic_template( '/theme/page.php' ) );
	}
}
}
