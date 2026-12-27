<?php
/**
 * Tests plugin-owned classic and block authentication page templates.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Tests;

use Melipayamak\Otp\Frontend\AuthenticationLandingPageTemplate;
use PHPUnit\Framework\TestCase;

final class AuthenticationLandingPageTemplateTest extends TestCase {

	protected function setUp(): void {
		melipayamak_otp_test_reset_state();
	}

	/**
	 * Creates a registrar with deterministic WordPress environment callbacks.
	 *
	 * @param bool   $is_block_theme Whether the fixture represents a block theme.
	 * @param bool   $is_page Whether the current request is a page.
	 * @param string $template_slug Assigned page-template slug.
	 * @param array  $registered_templates Captured block-template registrations.
	 */
	private function create_registrar(
		bool $is_block_theme = false,
		bool $is_page = false,
		string $template_slug = '',
		?array &$registered_templates = null
	): AuthenticationLandingPageTemplate {
		return new AuthenticationLandingPageTemplate(
			dirname( __DIR__, 2 ),
			static function () use ( $is_block_theme ): bool {
				return $is_block_theme;
			},
			static function () use ( $is_page ): bool {
				return $is_page;
			},
			static function () use ( $template_slug ): string {
				return $template_slug;
			},
			static function ( string $name, array $args ) use ( &$registered_templates ): void {
				if ( null === $registered_templates ) {
					$registered_templates = array();
				}
				$registered_templates[ $name ] = $args;
			}
		);
	}

	public function test_registers_classic_and_block_template_adapters_without_theme_file_changes(): void {
		$registrar = $this->create_registrar();

		$registrar->register();

		$filters = array_column( $GLOBALS['otp_test_filters'], 0 );
		$actions = array_column( $GLOBALS['otp_test_actions'], 0 );

		$this->assertContains( 'theme_page_templates', $filters );
		$this->assertContains( 'template_include', $filters );
		$this->assertContains( 'get_block_templates', $filters );
		$this->assertContains( 'init', $actions );
		$this->assertSame( array(), $GLOBALS['otp_test_options'] );
		$this->assertSame( array(), $GLOBALS['otp_test_activation_hooks'] );
		$this->assertSame( array(), $GLOBALS['otp_test_deactivation_hooks'] );
	}

	public function test_normalizes_only_results_containing_its_registered_block_template(): void {
		$registrar = $this->create_registrar( true );
		$plugin_slug = sanitize_key( basename( dirname( __DIR__, 2 ) ) );
		$template_name = $plugin_slug . '//' . AuthenticationLandingPageTemplate::BLOCK_TEMPLATE_SLUG;
		$registered_template = (object) array(
			'id'      => $template_name,
			'slug'    => AuthenticationLandingPageTemplate::BLOCK_TEMPLATE_SLUG,
			'content' => '<!-- wp:post-content /-->',
		);

		$registry_only_result = array( $template_name => $registered_template );
		$this->assertSame(
			array( $registered_template ),
			$registrar->normalize_registered_block_template_indexes( $registry_only_result, array(), 'wp_template' )
		);

		$mixed_result = array(
			0              => (object) array( 'id' => 'theme//page' ),
			$template_name => $registered_template,
		);
		$this->assertSame(
			array_values( $mixed_result ),
			$registrar->normalize_registered_block_template_indexes( $mixed_result, array(), 'wp_template' )
		);

		$unrelated_result = array( 'third-party//template' => (object) array( 'id' => 'third-party//template' ) );
		$this->assertSame(
			$unrelated_result,
			$registrar->normalize_registered_block_template_indexes( $unrelated_result, array(), 'wp_template' )
		);
		$this->assertSame(
			$registry_only_result,
			$registrar->normalize_registered_block_template_indexes( $registry_only_result, array(), 'wp_template_part' )
		);
	}

	public function test_classic_template_is_available_only_for_page_post_type_and_classic_themes(): void {
		$registrar = $this->create_registrar();
		$existing  = array( 'default.php' => 'Default' );

		$templates = $registrar->register_classic_template( $existing, null, null, 'page' );

		$this->assertSame( 'Default', $templates['default.php'] );
		$this->assertSame( __( 'Login/Register', 'melipayamak-otp' ), $templates[ AuthenticationLandingPageTemplate::CLASSIC_TEMPLATE ] );

		$block_theme_registrar = $this->create_registrar( true );
		$this->assertSame( $existing, $block_theme_registrar->register_classic_template( $existing, null, null, 'page' ) );
		$this->assertSame( $existing, $registrar->register_classic_template( $existing, null, null, 'post' ) );
	}

	public function test_block_template_is_registered_for_pages_with_their_content_block(): void {
		$registered_templates = array();
		$registrar = $this->create_registrar( true, false, '', $registered_templates );

		$registrar->register_block_template();

		$plugin_slug    = sanitize_key( basename( dirname( __DIR__, 2 ) ) );
		$template_name = $plugin_slug . '//' . AuthenticationLandingPageTemplate::BLOCK_TEMPLATE_SLUG;
		$this->assertArrayHasKey( $template_name, $registered_templates );

		$args = $registered_templates[ $template_name ];
		$this->assertSame( __( 'Login/Register', 'melipayamak-otp' ), $args['title'] );
		$this->assertSame( array( 'page' ), $args['post_types'] );
		$this->assertStringContainsString( '"tagName":"main"', $args['content'] );
		$this->assertStringContainsString( '"align":"full"', $args['content'] );
		$this->assertStringContainsString( 'mp-otp-authentication-page__content', $args['content'] );
		$this->assertSame( 1, substr_count( $args['content'], '<!-- wp:post-content /-->' ) );
		$this->assertSame( $plugin_slug, $args['plugin'] );
	}

	public function test_classic_template_loader_preserves_block_theme_selected_template_even_with_stale_assignment(): void {
		$registrar = $this->create_registrar(
			true,
			true,
			AuthenticationLandingPageTemplate::CLASSIC_TEMPLATE
		);
		$theme_template = '/theme/templates/page.html';

		$this->assertSame( $theme_template, $registrar->load_classic_template( $theme_template ) );
	}

	public function test_classic_template_loader_only_replaces_the_assigned_page_template(): void {
		$plugin_directory = dirname( __DIR__, 2 ) . DIRECTORY_SEPARATOR;
		$registrar        = $this->create_registrar( false, false, AuthenticationLandingPageTemplate::CLASSIC_TEMPLATE );
		$theme_template   = '/theme/page.php';

		$this->assertSame( $theme_template, $registrar->load_classic_template( $theme_template ) );

		$not_assigned = $this->create_registrar( false, true, 'default.php' );
		$this->assertSame( $theme_template, $not_assigned->load_classic_template( $theme_template ) );

		$assigned = $this->create_registrar( false, true, AuthenticationLandingPageTemplate::CLASSIC_TEMPLATE );
		$this->assertSame(
			$plugin_directory . 'templates/authentication-landing-page.php',
			$assigned->load_classic_template( $theme_template )
		);
	}

	public function test_landing_page_body_class_is_added_only_to_the_assigned_page(): void {
		$assigned = $this->create_registrar( false, true, AuthenticationLandingPageTemplate::CLASSIC_TEMPLATE );
		$classes  = $assigned->add_landing_page_body_class( array( 'page', 'logged-in' ) );

		$this->assertContains( 'mp-otp-authentication-page', $classes );
		$this->assertSame( count( $classes ), count( array_unique( $classes ) ) );

		$block_template = $this->create_registrar(
			true,
			true,
			sanitize_key( basename( dirname( __DIR__, 2 ) ) ) . '//' . AuthenticationLandingPageTemplate::BLOCK_TEMPLATE_SLUG
		);
		$this->assertContains(
			'mp-otp-authentication-page',
			$block_template->add_landing_page_body_class( array( 'page' ) )
		);

		$ordinary = $this->create_registrar( false, true, 'default.php' );
		$this->assertSame(
			array( 'page', 'logged-in' ),
			$ordinary->add_landing_page_body_class( array( 'page', 'logged-in' ) )
		);
	}

	public function test_classic_template_uses_wordpress_document_lifecycle_without_theme_chrome(): void {
		$template = file_get_contents( dirname( __DIR__, 2 ) . '/templates/authentication-landing-page.php' );

		$this->assertIsString( $template );
		$this->assertStringContainsString( 'wp_head();', $template );
		$this->assertStringContainsString( "current_theme_supports( 'title-tag' )", $template );
		$this->assertStringContainsString( 'wp_get_document_title()', $template );
		$this->assertStringContainsString( 'wp_body_open();', $template );
		$this->assertStringContainsString( 'wp_footer();', $template );
		$this->assertStringContainsString( 'language_attributes();', $template );
		$this->assertStringContainsString( 'the_content();', $template );
		$this->assertSame( 1, substr_count( $template, 'the_content();' ) );
		$this->assertStringNotContainsString( 'get_header(', $template );
		$this->assertStringNotContainsString( 'get_footer(', $template );

		$style = file_get_contents( dirname( __DIR__, 2 ) . '/assets/css/authentication-landing-page.css' );
		$this->assertIsString( $style );
		$this->assertStringContainsString( 'body:has(.mp-otp-authentication-page__main)', $style );
	}

	public function test_landing_shell_centers_real_classic_and_block_content_wrappers(): void {
		$style = file_get_contents( dirname( __DIR__, 2 ) . '/assets/css/authentication-landing-page.css' );

		$this->assertIsString( $style );
		$this->assertStringContainsString( '.mp-otp-authentication-page__main {', $style );
		$this->assertStringContainsString( 'display: grid !important;', $style );
		$this->assertStringContainsString( 'place-items: center !important;', $style );
		$this->assertStringContainsString( 'width: 100vw !important;', $style );
		$this->assertStringContainsString( 'margin-inline: calc(50% - 50vw) !important;', $style );
		$this->assertStringContainsString( 'min-height: 100svh !important;', $style );
		$this->assertStringContainsString( 'padding: clamp(40px, 6vh, 64px) 20px !important;', $style );
		$this->assertStringContainsString( '.mp-otp-authentication-page__content > .mp-otp-authentication-page__article', $style );
		$this->assertStringContainsString( '.mp-otp-authentication-page__content > .wp-block-post-content', $style );
		$this->assertStringContainsString( '.wp-block-post-content.is-layout-constrained', $style );
		$this->assertStringContainsString( 'width: fit-content !important;', $style );
		$this->assertStringContainsString( 'padding: 32px 12px !important;', $style );
		$this->assertDoesNotMatchRegularExpression( '/\\.mp-otp-auth(?:[ .:#\\[]|$)/', $style );
		$this->assertStringNotContainsString( 'position: absolute', $style );
		$this->assertStringNotContainsString( 'transform: translateY', $style );
		$this->assertStringNotContainsString( 'height: 100vh', $style );
	}

	public function test_landing_shell_styles_are_scoped_to_the_template_wrapper(): void {
		$style = file_get_contents( dirname( __DIR__, 2 ) . '/assets/css/authentication-landing-page.css' );

		$this->assertIsString( $style );
		$this->assertStringContainsString( 'body:has(.mp-otp-authentication-page__main)', $style );
		$this->assertStringContainsString( '.mp-otp-authentication-page__main', $style );
	}

	public function test_landing_shell_stylesheet_does_not_depend_on_body_class_selectors(): void {
		$style = file_get_contents( dirname( __DIR__, 2 ) . '/assets/css/authentication-landing-page.css' );

		$this->assertIsString( $style );
		$this->assertStringNotContainsString( 'body.mp-otp-authentication-page', $style );
		$this->assertStringContainsString( '.mp-otp-authentication-page__main', $style );
	}

	public function test_missing_plugin_template_fails_back_to_the_theme_template(): void {
		$registrar = new AuthenticationLandingPageTemplate(
			'/path/that/does/not/exist/',
			static function (): bool { return false; },
			static function (): bool { return true; },
			static function (): string { return AuthenticationLandingPageTemplate::CLASSIC_TEMPLATE; }
		);

		$this->assertSame( '/theme/page.php', $registrar->load_classic_template( '/theme/page.php' ) );
	}
}
