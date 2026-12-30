<?php
/**
 * Tests unified and separate authentication form rendering.
 *
 * @package MelipayamakOTP
 */

declare(strict_types=1);

namespace Melipayamak\Otp\Tests;

use Melipayamak\Otp\Admin\Settings;
use Melipayamak\Otp\Frontend\AuthenticationFormRenderer;
use PHPUnit\Framework\TestCase;

final class AuthenticationFormRendererTest extends TestCase {

	protected function setUp(): void {
		melipayamak_otp_test_reset_state();
		$_GET = array();
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = Settings::defaults();
	}

	public function test_delivery_selector_is_shared_by_all_visual_templates_and_separate_forms(): void {
		$settings = Settings::defaults();
		$settings['delivery']['channels']['sms']['enabled'] = true;
		$settings['delivery']['channels']['voice']['enabled'] = true;
		$settings['delivery']['default_channel'] = 'sms';
		$settings['login_register']['registration_enabled'] = true;
		$settings['advanced']['custom_fields'] = array(
			array( 'label' => 'Display name', 'key' => 'display_name', 'type' => 'text', 'required' => true, 'options' => array() ),
		);

		foreach ( array( 'basic', 'digikala', 'snapp', 'tapsi', 'occasion' ) as $template_id ) {
			$settings['login_register']['template_id'] = $template_id;
			$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;
			$html = ( new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ) )->render();

			$this->assertSame( 2, substr_count( $html, 'data-delivery-selector' ), $template_id );
			$this->assertSame( 4, substr_count( $html, 'name="delivery_channel"' ), $template_id );
		}
	}

	public function test_enabled_channels_render_one_shared_selector_with_the_configured_default(): void {
		$settings = Settings::defaults();
		$settings['delivery']['channels']['sms']['enabled'] = true;
		$settings['delivery']['channels']['voice']['enabled'] = true;
		$settings['delivery']['default_channel'] = 'voice';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$html = ( new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ) )->render();

		$this->assertStringContainsString( 'data-delivery-selector', $html );
		$this->assertStringContainsString( 'value="sms"', $html );
		$this->assertStringContainsString( 'value="voice"', $html );
		$this->assertMatchesRegularExpression( '/name="delivery_channel"[\\s\\S]*?value="voice"[\\s\\S]*?checked/', $html );
		$this->assertStringContainsString( 'دریافت کد با پیامک', $html );
		$this->assertStringContainsString( 'دریافت کد با تماس صوتی', $html );
		$this->assertStringNotContainsString( 'sender_mode', $html );
		$this->assertStringNotContainsString( 'username', $html );
	}

	public function test_single_enabled_channel_uses_a_hidden_value_without_selector(): void {
		$settings = Settings::defaults();
		$settings['delivery']['channels']['voice']['enabled'] = true;
		$settings['delivery']['default_channel'] = 'voice';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$html = ( new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ) )->render();

		$this->assertStringNotContainsString( 'data-delivery-selector', $html );
		$this->assertStringContainsString( 'type="hidden" name="delivery_channel" value="voice"', $html );
		$this->assertStringNotContainsString( 'value="sms"', $html );
	}

	public function test_invalid_default_hides_all_delivery_channel_controls(): void {
		$settings = Settings::defaults();
		$settings['delivery']['channels']['sms']['enabled'] = true;
		$settings['delivery']['channels']['voice']['enabled'] = true;
		$settings['delivery']['default_channel'] = 'unknown';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$html = ( new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ) )->render();

		$this->assertStringNotContainsString( 'data-delivery-selector', $html );
		$this->assertStringNotContainsString( 'name="delivery_channel"', $html );
	}

	public function test_no_custom_fields_uses_one_integrated_form_with_login_and_registration_choices(): void {
		$renderer = new AuthenticationFormRenderer( 'https://example.test/wp-content/plugins/otp-plugin' );
		$renderer->register_assets();
		$html = $renderer->render();

		$this->assertStringContainsString( 'mp-otp-auth--unified', $html );
		$this->assertStringNotContainsString( 'data-auth-tab', $html );
		$this->assertStringNotContainsString( 'data-auth-purpose="registration"', $html );
		$this->assertSame( 1, substr_count( $html, 'data-otp-auth-form' ) );
		$this->assertStringNotContainsString( 'data-custom-field=', $html );
		$this->assertContains( 'melipayamak-otp-authentication', array_column( $GLOBALS['otp_test_scripts'], 0 ) );
		$this->assertContains( 'wp-i18n', $GLOBALS['otp_test_registered_scripts'][0][2] );
		$this->assertContains( 'melipayamak-otp-authentication', array_column( $GLOBALS['otp_test_styles'], 0 ) );
		$this->assertContains( 'melipayamakOtpAuth', array_column( $GLOBALS['otp_test_localized_scripts'], 1 ) );
		$this->assertStringContainsString( 'src="https://example.test/wp-content/plugins/otp-plugin/assets/icons/creator/melipayamak-mark-color.svg"', $html );
	}

	public function test_custom_fields_switch_to_separate_forms_and_are_rendered_only_in_registration(): void {
		$settings = Settings::defaults();
		$settings['advanced']['custom_fields'] = array(
			array( 'label' => '<img src=x onerror=alert(1)>', 'key' => 'display_name', 'type' => 'text', 'required' => true, 'options' => array() ),
			array( 'label' => 'Account type', 'key' => 'account_type', 'type' => 'select', 'required' => false, 'options' => array( 'Personal', 'Business' ) ),
			array( 'label' => 'Accept terms', 'key' => 'accept_terms', 'type' => 'checkbox', 'required' => true, 'options' => array() ),
		);
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$renderer = new AuthenticationFormRenderer( 'https://example.test/plugins/otp' );
		$html     = $renderer->render();
		$login    = substr( $html, strpos( $html, 'mp-otp-login-heading' ), strpos( $html, 'mp-otp-registration-heading' ) - strpos( $html, 'mp-otp-login-heading' ) );
		$register = substr( $html, strpos( $html, 'mp-otp-registration-heading' ) );

		$this->assertStringContainsString( 'mp-otp-auth--separate', $html );
		$this->assertStringContainsString( 'lang="fa"', $html );
		$this->assertStringContainsString( 'role="tablist"', $html );
		$this->assertSame( 2, substr_count( $html, 'data-auth-tab' ) );
		$this->assertStringContainsString( 'data-auth-panel="login"', $html );
		$this->assertStringContainsString( 'data-auth-panel="registration"', $html );
		$this->assertSame( 2, substr_count( $html, 'data-otp-auth-form' ) );
		$this->assertStringNotContainsString( 'data-custom-field=', $login );
		$this->assertStringContainsString( 'data-custom-field="display_name"', $register );
		$this->assertStringContainsString( 'data-custom-field="account_type"', $register );
		$this->assertStringContainsString( 'data-custom-field="accept_terms"', $register );
		$this->assertStringContainsString( '&lt;img src=x onerror=alert(1)&gt;', $register );
		$this->assertStringNotContainsString( '<img src=x', $register );
	}

	public function test_disabled_registration_renders_login_without_registration_controls(): void {
		$settings = Settings::defaults();
		$settings['login_register']['registration_enabled'] = false;
		$settings['advanced']['custom_fields'] = array(
			array( 'label' => 'Display name', 'key' => 'display_name', 'type' => 'text', 'required' => true, 'options' => array() ),
		);
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$html = ( new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ) )->render();

		$this->assertStringContainsString( 'mp-otp-auth--unified', $html );
		$this->assertStringNotContainsString( 'data-auth-purpose="registration"', $html );
		$this->assertStringNotContainsString( 'data-custom-field=', $html );
	}

	public function test_supported_templates_use_the_same_shared_authentication_markup(): void {
		$settings = Settings::defaults();

		foreach ( array( 'basic', 'digikala', 'snapp', 'tapsi', 'occasion' ) as $template_id ) {
			$settings['login_register']['template_id'] = $template_id;
			$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

			$html = ( new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ) )->render();

			$this->assertStringContainsString( 'mp-otp-auth--template-' . $template_id, $html );
			$this->assertStringContainsString( 'data-template-id="' . $template_id . '"', $html );
			if ( 'occasion' === $template_id ) {
				$this->assertStringContainsString( 'mp-otp-auth__occasion-art', $html );
				$this->assertStringContainsString( 'yalda-pomegranate', $html );
				$this->assertStringContainsString( 'yalda-watermelon', $html );
				$this->assertStringContainsString( 'yalda-leaf', $html );
				$this->assertStringContainsString( 'yalda-star', $html );
			} else {
				$this->assertStringNotContainsString( 'mp-otp-auth__occasion-art', $html );
			}
			$this->assertStringContainsString( 'شماره موبایل', $html );
			$this->assertStringContainsString( 'ارسال کد', $html );
			$this->assertStringContainsString( 'data-rest-base="https://example.test/wp-json/melipayamak-otp/v1"', $html );
			$this->assertSame( 1, substr_count( $html, 'data-otp-auth-form' ) );
			$this->assertStringContainsString( 'ملی پیامک', $html );
			$this->assertStringContainsString( 'قدرت‌گرفته از ملی پیامک', $html );
		}
	}

	public function test_segmented_otp_fields_follow_the_configured_code_length_and_expose_phone_change(): void {
		$settings = Settings::defaults();
		$settings['otp']['length'] = 8;
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$html = ( new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ) )->render();

		$this->assertStringContainsString( 'data-code-length="8"', $html );
		$this->assertSame( 8, substr_count( $html, 'data-otp-digit' ) );
		$this->assertStringContainsString( 'name="code" value="" data-otp-code', $html );
		$this->assertStringContainsString( 'data-auth-phone-display', $html );
		$this->assertStringContainsString( 'data-auth-change-phone', $html );
		$this->assertStringContainsString( 'data-auth-expiry', $html );
		$this->assertStringContainsString( 'mp-otp-auth__terms', $html );
		$this->assertStringContainsString( 'data-phone-step', $html );
	}

	public function test_gutenberg_block_schema_accepts_the_occasion_template(): void {
		$schema_path = dirname( __DIR__, 2 ) . '/blocks/authentication/block.json';
		$schema      = json_decode( (string) file_get_contents( $schema_path ), true );

		$this->assertIsArray( $schema );
		$this->assertArrayHasKey( 'attributes', $schema );
		$this->assertArrayHasKey( 'template', $schema['attributes'] );
		$this->assertContains( 'occasion', $schema['attributes']['template']['enum'] );
		$this->assertSame( '', $schema['attributes']['template']['default'] );
	}

	public function test_authentication_template_uses_persian_for_all_builtin_visible_copy(): void {
		$GLOBALS['otp_test_is_rtl'] = true;
		$settings = Settings::defaults();
		$settings['advanced']['custom_fields'] = array(
			array( 'label' => 'نام نمایشی', 'key' => 'display_name', 'type' => 'text', 'required' => false, 'options' => array() ),
		);
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$html = ( new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ) )->render();

		$this->assertStringContainsString( 'lang="fa"', $html );
		$this->assertStringContainsString( 'انتخاب نوع حساب کاربری', $html );
		$this->assertStringContainsString( 'ورود', $html );
		$this->assertStringContainsString( 'ایجاد حساب کاربری', $html );
		$this->assertStringContainsString( 'شماره موبایل', $html );
		$this->assertStringContainsString( 'کد تأیید', $html );
		$this->assertStringContainsString( 'ارسال کد', $html );
		$this->assertStringContainsString( 'ارسال مجدد رمز', $html );
		$this->assertStringNotContainsString( 'Phone number', $html );
		$this->assertStringNotContainsString( 'Verification code', $html );
		$this->assertStringNotContainsString( 'Create account', $html );
	}



	public function test_embed_can_hide_registration_but_cannot_enable_globally_disabled_registration(): void {
		$settings = Settings::defaults();
		$settings['advanced']['custom_fields'] = array(
			array( 'label' => 'Display name', 'key' => 'display_name', 'type' => 'text', 'required' => false, 'options' => array() ),
		);
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$renderer = new AuthenticationFormRenderer( 'https://example.test/plugins/otp' );
		$hidden   = $renderer->render( array( 'registration_visibility' => 'hide' ) );
		$this->assertStringNotContainsString( 'data-auth-purpose="registration"', $hidden );
		$this->assertStringNotContainsString( 'data-auth-tab', $hidden );

		$settings['login_register']['registration_enabled'] = false;
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;
		$forced = $renderer->render( array( 'registration_visibility' => 'show' ) );
		$this->assertStringNotContainsString( 'data-auth-purpose="registration"', $forced );
		$this->assertStringNotContainsString( 'data-auth-tab', $forced );
	}

	public function test_embed_presentation_overrides_take_priority_over_site_style_defaults(): void {
		$settings = Settings::defaults();
		$settings['styles']['logo_enabled'] = false;
		$settings['styles']['copyright_enabled'] = false;
		$settings['styles']['copyright_text'] = 'Site-wide copyright';
		$settings['styles']['accent_color'] = '#ff0000';
		$settings['styles']['content_width'] = 800;
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;
		$GLOBALS['otp_test_image_attachments'][91] = true;

		$html = ( new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ) )->render(
			array(
				'template'             => 'snapp',
				'logo_visibility'      => 'show',
				'logo_id'              => 91,
				'copyright_visibility' => 'show',
				'copyright_text'       => 'Instance copyright',
				'background_color'     => '#f8fafc',
				'text_color'           => '#202833',
				'accent_color'         => '#1769aa',
				'border_color'         => '#d7dce2',
				'border_radius'        => 18,
				'content_width'        => 620,
				'spacing'              => 24,
				'font_size'            => 18,
				'alignment'            => 'right',
			)
		);

		$this->assertStringContainsString( 'mp-otp-auth--template-snapp', $html );
		$this->assertStringContainsString( 'mp-otp-auth--align-right', $html );
		$this->assertStringContainsString( 'src="https://example.test/media/91.png"', $html );
		$this->assertStringContainsString( 'Instance copyright', $html );
		$this->assertStringNotContainsString( 'Site-wide copyright', $html );
		$this->assertStringContainsString( '--mp-otp-bg:#f8fafc', $html );
		$this->assertStringContainsString( '--mp-otp-text:#202833', $html );
		$this->assertStringContainsString( '--mp-otp-accent:#1769aa', $html );
		$this->assertStringNotContainsString( '--mp-otp-accent:#ff0000', $html );
		$this->assertStringContainsString( '--mp-otp-border:#d7dce2', $html );
		$this->assertStringContainsString( '--mp-otp-radius:18px', $html );
		$this->assertStringContainsString( '--mp-otp-width:620px', $html );
		$this->assertStringContainsString( '--mp-otp-spacing:24px', $html );
		$this->assertStringContainsString( '--mp-otp-font-size:18px', $html );
	}

	public function test_inherited_embed_values_use_site_wide_presentation_settings(): void {
		$settings = Settings::defaults();
		$settings['styles'] = array_merge(
			$settings['styles'],
			array(
				'background_color' => '#f8fafc',
				'text_color'       => '#202833',
				'accent_color'     => '#1769aa',
				'border_color'     => '#d7dce2',
				'border_radius'    => 22,
				'content_width'    => 720,
				'spacing'          => 28,
				'font_size'        => 19,
				'alignment'        => 'left',
			)
		);
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$html = ( new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ) )->render();

		$this->assertStringContainsString( '--mp-otp-bg:#f8fafc', $html );
		$this->assertStringContainsString( '--mp-otp-text:#202833', $html );
		$this->assertStringContainsString( '--mp-otp-accent:#1769aa', $html );
		$this->assertStringContainsString( '--mp-otp-border:#d7dce2', $html );
		$this->assertStringContainsString( '--mp-otp-radius:22px', $html );
		$this->assertStringContainsString( '--mp-otp-width:720px', $html );
		$this->assertStringContainsString( '--mp-otp-spacing:28px', $html );
		$this->assertStringContainsString( '--mp-otp-font-size:19px', $html );
		$this->assertStringContainsString( 'mp-otp-auth--align-left', $html );
	}

	public function test_instance_presentation_overrides_do_not_mutate_saved_sitewide_styles(): void {
		$settings = Settings::defaults();
		$settings['login_register']['template_id'] = 'digikala';
		$settings['styles'] = array_merge( $settings['styles'], array(
			'background_color' => '#f8fafc', 'accent_color' => '#16a34a', 'border_radius' => 12,
			'content_width' => 640, 'spacing' => 20, 'font_size' => 18, 'alignment' => 'center',
		) );
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;
		$html = ( new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ) )->render( array(
			'template' => 'tapsi', 'background_color' => '#ffffff', 'accent_color' => '#ffb931',
			'border_radius' => 24, 'content_width' => 820, 'spacing' => 32, 'font_size' => 22, 'alignment' => 'right',
		) );
		$this->assertStringContainsString( 'data-template-id="tapsi"', $html );
		$this->assertStringContainsString( '--mp-otp-bg:#ffffff', $html );
		$this->assertStringContainsString( '--mp-otp-accent:#ffb931', $html );
		$this->assertStringContainsString( '--mp-otp-radius:24px', $html );
		$this->assertStringContainsString( '--mp-otp-width:820px', $html );
		$this->assertStringContainsString( '--mp-otp-spacing:32px', $html );
		$this->assertStringContainsString( '--mp-otp-font-size:22px', $html );
		$this->assertStringContainsString( 'mp-otp-auth--align-right', $html );
		$saved = Settings::get_settings();
		$this->assertSame( 'digikala', $saved['login_register']['template_id'] );
		$this->assertSame( '#f8fafc', $saved['styles']['background_color'] );
		$this->assertSame( '#16a34a', $saved['styles']['accent_color'] );
		$this->assertSame( 12, $saved['styles']['border_radius'] );
		$this->assertSame( 640, $saved['styles']['content_width'] );
		$this->assertSame( 20, $saved['styles']['spacing'] );
		$this->assertSame( 18, $saved['styles']['font_size'] );
		$this->assertSame( 'center', $saved['styles']['alignment'] );
	}

	public function test_invalid_embed_style_values_are_safely_normalized(): void {
		$html = ( new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ) )->render(
			array(
				'background_color' => 'red;position:fixed',
				'border_radius'    => 100,
				'content_width'    => 2000,
				'alignment'        => 'absolute',
				'copyright_text'   => '<script>alert(1)</script>',
			)
		);

		$this->assertStringNotContainsString( 'red;position:fixed', $html );
		$this->assertStringContainsString( '--mp-otp-radius:40px', $html );
		$this->assertStringContainsString( '--mp-otp-width:1000px', $html );
		$this->assertStringContainsString( 'mp-otp-auth--align-center', $html );
		$this->assertStringContainsString( 'alert(1)', $html );
		$this->assertStringNotContainsString( '<script>', $html );
		$this->assertStringNotContainsString( '</script>', $html );
	}

	public function test_unknown_template_falls_back_to_basic_without_changing_authentication_markup(): void {
		$settings = Settings::defaults();
		$settings['login_register']['template_id'] = '../unexpected-template';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$html = ( new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ) )->render();

		$this->assertStringContainsString( 'mp-otp-auth--template-basic', $html );
		$this->assertStringNotContainsString( 'unexpected-template', $html );
	}

	public function test_template_branding_respects_existing_display_toggles(): void {
		$settings = Settings::defaults();
		$settings['login_register']['template_id'] = 'snapp';
		$settings['styles']['logo_enabled'] = false;
		$settings['styles']['copyright_enabled'] = false;
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$html = ( new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ) )->render();

		$this->assertStringNotContainsString( 'mp-otp-auth__brand', $html );
		$this->assertStringNotContainsString( 'قدرت‌گرفته از ملی پیامک', $html );
		$this->assertStringContainsString( 'data-template-id="snapp"', $html );
	}


	public function test_selected_media_library_logo_and_copyright_are_rendered_as_safe_content(): void {
		$settings = Settings::defaults();
		$settings['styles']['logo_attachment_id'] = 73;
		$settings['styles']['copyright_text'] = '<script>alert(1)</script>';
		$GLOBALS['otp_test_image_attachments'][73] = true;
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$html = ( new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ) )->render();

		$this->assertStringContainsString( 'src="https://example.test/media/73.png"', $html );
		$this->assertStringContainsString( 'alt="ملی پیامک"', $html );
		$this->assertStringNotContainsString( 'mp-otp-auth__brand-mark', $html );
		$this->assertStringContainsString( '&lt;script&gt;alert(1)&lt;/script&gt;', $html );
		$this->assertStringNotContainsString( '<script>alert(1)</script>', $html );
	}


	public function test_presentation_override_is_allowlisted_and_does_not_change_authentication_policy(): void {
		$settings = Settings::defaults();
		$settings['login_register']['template_id'] = 'basic';
		$settings['login_register']['registration_enabled'] = false;
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$renderer = new AuthenticationFormRenderer( 'https://example.test/plugins/otp' );
		$allowed  = $renderer->render( array( 'template' => 'tapsi' ) );
		$invalid  = $renderer->render( array( 'template' => '../../external' ) );

		$this->assertStringContainsString( 'data-template-id="tapsi"', $allowed );
		$this->assertStringNotContainsString( 'data-auth-purpose="registration"', $allowed );
		$this->assertStringContainsString( 'data-template-id="basic"', $invalid );
		$this->assertStringNotContainsString( 'external', $invalid );
	}

	public function test_multiple_rendered_instances_receive_unique_root_and_control_ids(): void {
		$renderer = new AuthenticationFormRenderer( 'https://example.test/plugins/otp' );
		$first    = $renderer->render();
		$second   = $renderer->render();

		preg_match( '/<div lang="fa" id="([^"]+)" class="mp-otp-auth/', $first, $first_root );
		preg_match( '/<div lang="fa" id="([^"]+)" class="mp-otp-auth/', $second, $second_root );

		$this->assertNotEmpty( $first_root[1] );
		$this->assertNotEmpty( $second_root[1] );
		$this->assertNotSame( $first_root[1], $second_root[1] );
		$this->assertStringContainsString( 'mp-otp-phone-login-' . $first_root[1], $first );
		$this->assertStringContainsString( 'mp-otp-phone-login-' . $second_root[1], $second );
	}


	public function test_accessible_markup_and_rtl_ltr_direction_are_preserved(): void {
		$settings = Settings::defaults();
		$settings['advanced']['custom_fields'] = array(
			array( 'label' => 'Display name', 'key' => 'display_name', 'type' => 'text', 'required' => true, 'options' => array() ),
			array( 'label' => 'Email address', 'key' => 'contact_email', 'type' => 'email', 'required' => false, 'options' => array() ),
			array( 'label' => 'Alternate phone', 'key' => 'alternate_phone', 'type' => 'phone', 'required' => false, 'options' => array() ),
		);
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;
		$renderer = new AuthenticationFormRenderer( 'https://example.test/plugins/otp' );
		$GLOBALS['otp_test_is_rtl'] = false;
		$ltr = $renderer->render();

		$GLOBALS['otp_test_is_rtl'] = true;
		$rtl = $renderer->render();

		$this->assertStringContainsString( 'dir="ltr"', $ltr );
		$this->assertStringContainsString( 'dir="rtl"', $rtl );
		$this->assertStringContainsString( 'role="status" aria-live="polite"', $ltr );
		$this->assertStringContainsString( 'autocomplete="one-time-code"', $ltr );
		$this->assertStringContainsString( 'type="submit"', $ltr );
		$this->assertStringContainsString( 'aria-labelledby="mp-otp-login-heading-', $ltr );
		$this->assertStringContainsString( 'for="mp-otp-phone-login-', $ltr );
		$this->assertStringContainsString( 'mp-otp-auth__field--floating-label" data-phone-step', $ltr );
		$this->assertStringContainsString( 'name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder=" "', $ltr );
		$this->assertStringContainsString( 'mp-otp-auth__field--floating-label" data-custom-field="display_name"', $ltr );
		$this->assertStringContainsString( 'name="display_name"', $ltr );
		$this->assertStringContainsString( 'type="text"', $ltr );
		$this->assertStringContainsString( 'mp-otp-auth__field--floating-label" data-custom-field="contact_email"', $ltr );
		$this->assertStringContainsString( 'name="contact_email"', $ltr );
		$this->assertStringContainsString( 'type="email"', $ltr );
		$this->assertStringContainsString( 'mp-otp-auth__field--floating-label" data-custom-field="alternate_phone"', $ltr );
		$this->assertStringContainsString( 'name="alternate_phone"', $ltr );
		$this->assertStringContainsString( 'type="tel"', $ltr );
		$this->assertStringContainsString( 'inputmode="tel"', $ltr );
		$this->assertDoesNotMatchRegularExpression( '/<input[^>]*data-otp-digit[^>]*placeholder=/s', $ltr );
	}

	public function test_password_only_mode_omits_all_delivery_controls_from_every_template_and_form(): void {
		$settings = Settings::defaults();
		$settings['login_register']['verification_mode'] = 'password';
		$settings['login_register']['registration_enabled'] = true;
		$settings['advanced']['custom_fields'] = array(
			array( 'label' => 'Display name', 'key' => 'display_name', 'type' => 'text', 'required' => true, 'options' => array() ),
		);
		$settings['delivery']['channels']['sms']['enabled'] = true;
		$settings['delivery']['channels']['voice']['enabled'] = true;
		$settings['delivery']['default_channel'] = 'voice';

		foreach ( array( 'basic', 'digikala', 'snapp', 'tapsi', 'occasion' ) as $template_id ) {
			$settings['login_register']['template_id'] = $template_id;
			$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;
			$html = ( new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ) )->render();

			$this->assertSame( 2, substr_count( $html, 'data-otp-auth-form' ), $template_id );
			$this->assertStringContainsString( 'data-auth-purpose="registration"', $html, $template_id );
			$this->assertStringNotContainsString( 'data-delivery-selector', $html, $template_id );
			$this->assertStringNotContainsString( 'name="delivery_channel"', $html, $template_id );
		}

		$settings['delivery']['channels']['sms']['enabled'] = false;
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;
		$single_channel_html = ( new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ) )->render();
		$this->assertStringNotContainsString( 'name="delivery_channel"', $single_channel_html );
	}

	public function test_both_mode_keeps_the_existing_delivery_selector(): void {
		$settings = Settings::defaults();
		$settings['login_register']['verification_mode'] = 'both';
		$settings['delivery']['channels']['sms']['enabled'] = true;
		$settings['delivery']['channels']['voice']['enabled'] = true;
		$settings['delivery']['default_channel'] = 'sms';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$html = ( new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ) )->render();

		$this->assertStringContainsString( 'data-delivery-selector', $html );
		$this->assertStringContainsString( 'name="delivery_channel"', $html );
		$this->assertStringContainsString( 'value="sms"', $html );
		$this->assertStringContainsString( 'value="voice"', $html );
	}

	public function test_password_recovery_is_available_in_every_mode_and_template_without_channel_inputs(): void {
		foreach ( array( 'otp', 'password', 'both' ) as $mode ) {
			foreach ( array( 'basic', 'digikala', 'snapp', 'tapsi', 'occasion' ) as $template_id ) {
				$settings = Settings::defaults();
				$settings['login_register']['verification_mode'] = $mode;
				$settings['login_register']['registration_enabled'] = true;
				$settings['login_register']['template_id'] = $template_id;
				$settings['advanced']['custom_fields'] = array(
					array( 'label' => 'Display name', 'key' => 'display_name', 'type' => 'text', 'required' => true, 'options' => array() ),
				);
				$settings['delivery']['channels']['sms']['enabled'] = true;
				$settings['delivery']['channels']['voice']['enabled'] = true;
				$settings['delivery']['default_channel'] = 'voice';
				$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

				$html = ( new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ) )->render();

				$this->assertSame( 1, substr_count( $html, 'data-password-recovery hidden' ), $mode . '/' . $template_id );
				$this->assertSame( 1, substr_count( $html, 'data-password-recovery-form' ), $mode . '/' . $template_id );
				$this->assertSame( 1, substr_count( $html, 'data-auth-forgot-trigger' ), $mode . '/' . $template_id );
				$this->assertStringContainsString( 'data-auth-main', $html, $mode . '/' . $template_id );
				$this->assertStringContainsString( 'name="password_confirmation"', $html, $mode . '/' . $template_id );

				preg_match( '/<section class="mp-otp-auth__recovery".*?<\\/section>/s', $html, $matches );
				$this->assertNotEmpty( $matches, $mode . '/' . $template_id );
				$this->assertStringNotContainsString( 'delivery_channel', $matches[0], $mode . '/' . $template_id );
				$this->assertStringContainsString( 'name="phone"', $matches[0], $mode . '/' . $template_id );
				$this->assertStringContainsString( 'name="code"', $matches[0], $mode . '/' . $template_id );
			}
		}
	}

	public function test_both_verification_mode_has_no_method_selector_and_uses_progressive_password_input(): void {
		$settings = Settings::defaults();
		$settings['login_register']['verification_mode'] = 'both';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$html = ( new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ) )->render();

		$this->assertStringNotContainsString( 'Login method', $html );
		$this->assertStringNotContainsString( 'data-auth-method', $html );
		$this->assertStringContainsString( 'data-password-step hidden', $html );
		$this->assertStringContainsString( 'این بخش را خالی بگذارید', $html );
		$this->assertStringContainsString( 'data-mode="both"', $html );
	}

	public function test_authentication_styles_include_mobile_responsive_rules(): void {
		$css = file_get_contents( dirname( __DIR__, 2 ) . '/assets/css/authentication-form.css' );

		$this->assertIsString( $css );
		$this->assertStringContainsString( '@media (max-width: 32rem)', $css );
		$this->assertStringContainsString( 'margin-block', $css );
		$this->assertStringContainsString( 'padding-block', $css );
		$fonts = file_get_contents( dirname( __DIR__, 2 ) . '/assets/css/fonts.css' );
		$this->assertIsString( $fonts );
		$this->assertStringContainsString( '@font-face', $fonts );
		$this->assertStringContainsString( 'IRANSansWeb.woff2', $fonts );
	}


	public function test_terms_link_and_site_branding_are_configurable(): void {
		$GLOBALS['otp_test_is_rtl'] = true;
		$settings = Settings::defaults();
		$settings['styles']['site_name'] = '';
		$settings['styles']['logo_alignment'] = 'center';
		$settings['styles']['site_name_position'] = 'after';
		$settings['styles']['terms_page_id'] = 55;
		$GLOBALS['otp_test_permalink_by_id'][55] = 'https://example.test/terms/?page_id=55';
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$html = ( new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ) )->render();

		$this->assertStringContainsString( 'mp-otp-auth__brand--align-center', $html );
		$this->assertStringContainsString( 'data-site-name-position="after"', $html );
		$this->assertStringContainsString( '<span class="mp-otp-auth__site-name">Example Site</span>', $html );
		$this->assertStringContainsString( 'href="https://example.test/terms/?page_id=55" target="_blank" rel="noopener noreferrer"', $html );
		$this->assertStringContainsString( 'قوانین و مقررات', $html );

		$instance = ( new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ) )->render(
			array(
				'logo_alignment'     => 'right',
				'site_name'          => 'Instance Brand',
				'site_name_position' => 'above',
				'terms_page_id'      => 73,
			)
		);
		$this->assertStringContainsString( 'mp-otp-auth__brand--align-right', $instance );
		$this->assertStringContainsString( 'data-site-name-position="above"', $instance );
		$this->assertStringContainsString( '<span class="mp-otp-auth__site-name">Instance Brand</span>', $instance );
		$this->assertStringContainsString( 'href="https://example.test/terms/?page_id=73" target="_blank" rel="noopener noreferrer"', $instance );
	}

	public function test_terms_link_is_plain_text_when_no_page_is_selected(): void {
		$settings = Settings::defaults();
		$settings['styles']['terms_page_id'] = 0;
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $settings;

		$html = ( new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ) )->render();

		$this->assertStringNotContainsString( 'target="_blank"', $html );
		$this->assertStringContainsString( 'ثبت نام به منزله پذیرش', $html );
		$this->assertStringContainsString( 'قوانین و مقررات', $html );
	}


	public function test_landing_page_uses_only_a_safe_local_redirect_to_query_parameter(): void {
		$GLOBALS['otp_test_is_page'] = true;
		$GLOBALS['otp_test_queried_object_id'] = 41;
		$GLOBALS['otp_test_page_template_slug'] = \Melipayamak\Otp\Frontend\AuthenticationLandingPageTemplate::CLASSIC_TEMPLATE;
		$_GET['redirect_to'] = '/my-account/';

		$html = ( new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ) )->render();
		$this->assertStringContainsString( 'data-auth-redirect-url="/my-account/"', $html );

		$_GET['redirect_to'] = 'https://attacker.example/collect';
		$html = ( new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ) )->render();
		$this->assertStringNotContainsString( 'data-auth-redirect-url=', $html );

		$_GET['redirect_to'] = '/\\\\attacker.example';
		$html = ( new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ) )->render();
		$this->assertStringNotContainsString( 'data-auth-redirect-url=', $html );

		$GLOBALS['otp_test_is_page'] = false;
		$_GET['redirect_to'] = '/my-account/';
		$html = ( new AuthenticationFormRenderer( 'https://example.test/plugins/otp' ) )->render();
		$this->assertStringNotContainsString( 'data-auth-redirect-url=', $html );
	}

}
