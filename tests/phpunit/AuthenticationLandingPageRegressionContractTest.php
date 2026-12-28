<?php
/**
 * Structural regression checks for the authentication landing-page shell.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Tests;

use PHPUnit\Framework\TestCase;

final class AuthenticationLandingPageRegressionContractTest extends TestCase {

	public function test_classic_document_preserves_wordpress_lifecycle_and_renders_content_once(): void {
		$template = file_get_contents( dirname( __DIR__, 2 ) . '/templates/authentication-landing-page.php' );

		$this->assertIsString( $template );
		$this->assertSame( 1, substr_count( $template, 'the_content();' ) );
		$this->assertStringContainsString( 'language_attributes()', $template );
		$this->assertStringContainsString( 'wp_head();', $template );
		$this->assertStringContainsString( 'wp_body_open();', $template );
		$this->assertStringContainsString( 'body_class( \'mp-otp-authentication-page\' )', $template );
		$this->assertStringContainsString( 'wp_footer();', $template );
		$this->assertStringContainsString( '<main id="main-content"', $template );

		foreach ( array( 'get_header(', 'get_footer(', 'get_sidebar(', 'dynamic_sidebar(' ) as $theme_call ) {
			$this->assertStringNotContainsString( $theme_call, $template );
		}
	}

	public function test_block_template_uses_one_core_post_content_block_without_theme_parts(): void {
		$source = file_get_contents( dirname( __DIR__, 2 ) . '/includes/Frontend/AuthenticationLandingPageTemplate.php' );

		$this->assertIsString( $source );
		$this->assertSame( 1, substr_count( $source, '<!-- wp:post-content /-->' ) );
		$this->assertStringNotContainsString( 'wp:template-part', $source );
		$this->assertStringContainsString( "'post_types' => array( 'page' )", $source );
	}

	public function test_landing_styles_are_scoped_and_do_not_override_the_shared_form(): void {
		$stylesheet = file_get_contents( dirname( __DIR__, 2 ) . '/assets/css/authentication-landing-page.css' );

		$this->assertIsString( $stylesheet );
		$this->assertStringContainsString( 'body.mp-otp-authentication-page', $stylesheet );
		$this->assertStringNotContainsString( 'html {', $stylesheet );
		$this->assertStringNotContainsString( 'body {', $stylesheet );
		$this->assertStringNotContainsString( '.mp-otp-auth {', $stylesheet );
		$this->assertStringContainsString( 'AuthenticationFormRenderer owns form width and alignment', $stylesheet );
	}

}
