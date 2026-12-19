<?php
/**
 * Tests admin asset enqueue scoping and capability checks.
 *
 * @package MelipayamakOTP
 */

declare( strict_types=1 );

namespace Melipayamak\Otp\Tests;

use Melipayamak\Otp\Admin\Assets;
use Melipayamak\Otp\Admin\Settings;
use PHPUnit\Framework\TestCase;

final class AssetsTest extends TestCase {
	/**
	 * @var string
	 */
	private $plugin_directory;

	protected function setUp(): void {
		melipayamak_otp_test_reset_state();
		putenv( 'MELIPAYAMAK_OTP_EXPERIMENTAL_PROVIDER_CARD' );
		putenv( 'MELIPAYAMAK_OTP_EXPERIMENTAL_PATTERN_VARIABLES' );

		$temporary_directory = tempnam( sys_get_temp_dir(), 'otp-plugin-' );
		unlink( $temporary_directory );
		$this->plugin_directory = $temporary_directory . DIRECTORY_SEPARATOR;
		mkdir( $this->plugin_directory . 'build', 0777, true );
		file_put_contents(
			$this->plugin_directory . 'build/index.asset.php',
			"<?php\nreturn array(\n"
			. "\t'dependencies' => array( 'wp-element' ),\n"
			. "\t'version' => 'asset-version',\n);\n"
		);
		file_put_contents( $this->plugin_directory . 'build/index.js', '' );
		file_put_contents( $this->plugin_directory . 'build/index.css', '' );

		$stored_settings = Settings::defaults();
		$stored_settings['credentials'] = array(
			'auth_model'        => 'legacy_webservice',
			'legacy_webservice' => array(
				'username' => 'synthetic-private-user',
				'password' => 'synthetic-private-password',
			),
			'console_rest'      => array( 'auth_token' => '' ),
		);
		$GLOBALS['otp_test_options']['melipayamak_otp_settings'] = $stored_settings;
		$GLOBALS['otp_test_pages'] = array(
			(object) array(
				'ID'         => 27,
				'post_title' => 'Local Login Page',
			),
		);
	}

	protected function tearDown(): void {
		if ( file_exists( $this->plugin_directory . '.env' ) ) {
			unlink( $this->plugin_directory . '.env' );
		}
		putenv( 'MELIPAYAMAK_OTP_EXPERIMENTAL_PROVIDER_CARD' );
		putenv( 'MELIPAYAMAK_OTP_EXPERIMENTAL_PATTERN_VARIABLES' );
		foreach ( array( 'index.asset.php', 'index.js', 'index.css' ) as $file ) {
			unlink( $this->plugin_directory . 'build/' . $file );
		}

		rmdir( $this->plugin_directory . 'build' );
		rmdir( $this->plugin_directory );
	}

	public function test_enqueue_ignores_other_admin_pages(): void {
		$assets = new Assets( $this->plugin_directory, 'https://example.test/plugin/' );

		$assets->enqueue( 'settings_page_other' );

		$this->assertSame( array(), $GLOBALS['otp_test_scripts'] );
		$this->assertSame( array(), $GLOBALS['otp_test_styles'] );
		$this->assertFalse( $GLOBALS['otp_test_media_enqueued'] );
	}

	public function test_enqueue_requires_manage_options_capability(): void {
		$GLOBALS['otp_test_capabilities']['manage_options'] = false;
		$assets                                             = new Assets(
			$this->plugin_directory,
			'https://example.test/plugin/'
		);

		$assets->enqueue( 'toplevel_page_melipayamak-otp' );

		$this->assertSame( array(), $GLOBALS['otp_test_scripts'] );
		$this->assertSame( array(), $GLOBALS['otp_test_styles'] );
		$this->assertFalse( $GLOBALS['otp_test_media_enqueued'] );
	}

	public function test_enqueue_loads_plugin_assets_on_its_admin_page(): void {
		$assets = new Assets( $this->plugin_directory, 'https://example.test/plugin/' );

		$assets->enqueue( 'toplevel_page_melipayamak-otp' );

		$this->assertTrue( $GLOBALS['otp_test_media_enqueued'] );
		$this->assertSame( 'melipayamak-otp-admin', $GLOBALS['otp_test_scripts'][0][0] );
		$this->assertSame( array( 'wp-element' ), $GLOBALS['otp_test_scripts'][0][2] );
		$this->assertSame( 'asset-version', $GLOBALS['otp_test_scripts'][0][3] );
		$this->assertSame(
			'https://example.test/plugin/build/index.js',
			$GLOBALS['otp_test_scripts'][0][1]
		);
		$this->assertSame( 'melipayamak-otp-admin', $GLOBALS['otp_test_styles'][0][0] );
		$this->assertSame(
			'https://example.test/plugin/build/index.css',
			$GLOBALS['otp_test_styles'][0][1]
		);
		$this->assertSame( array(), $GLOBALS['otp_test_styles'][0][2] );
		$this->assertSame(
			array( 'melipayamak-otp-admin', 'melipayamak-otp', $this->plugin_directory . 'languages' ),
			$GLOBALS['otp_test_translations'][0]
		);
		$localized_data = $GLOBALS['otp_test_localized_scripts'][0][2]['bootstrap'];
		$this->assertSame( 'https://example.test/plugin/', $localized_data['pluginUrl'] );
		$this->assertFalse( $localized_data['credentialsSaveAllowed'] );
		$this->assertFalse( $localized_data['experimentalProviderCard'] );
		$this->assertFalse( $localized_data['experimentalPatternVariables'] );
		$this->assertIsBool( $localized_data['credentialsSaveAllowed'] );
		$this->assertSame( array( 'subscriber', 'editor' ), array_column( $localized_data['roleOptions'], 'value' ) );
		$this->assertSame(
			array( array( 'value' => '27', 'label' => 'Local Login Page' ) ),
			$localized_data['pageOptions']
		);
		$this->assertStringNotContainsString( 'synthetic-private-user', serialize( $localized_data ) );
		$this->assertStringNotContainsString( 'synthetic-private-password', serialize( $localized_data ) );
	}

	public function test_experimental_flags_are_read_independently_from_plugin_root_env(): void {
		file_put_contents(
			$this->plugin_directory . '.env',
			"MELIPAYAMAK_OTP_EXPERIMENTAL_PROVIDER_CARD=1\nMELIPAYAMAK_OTP_EXPERIMENTAL_PATTERN_VARIABLES=0\n"
		);
		$assets = new Assets( $this->plugin_directory, 'https://example.test/plugin/' );
		$assets->enqueue( 'toplevel_page_melipayamak-otp' );
		$localized_data = $GLOBALS['otp_test_localized_scripts'][0][2]['bootstrap'];
		$this->assertTrue( $localized_data['experimentalProviderCard'] );
		$this->assertFalse( $localized_data['experimentalPatternVariables'] );
	}

	public function test_media_library_is_not_enqueued_when_built_admin_assets_are_missing(): void {
		$assets = new Assets( sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'otp-plugin-missing-assets' . DIRECTORY_SEPARATOR, 'https://example.test/plugin/' );

		$assets->enqueue( 'toplevel_page_melipayamak-otp' );

		$this->assertFalse( $GLOBALS['otp_test_media_enqueued'] );
		$this->assertSame( array(), $GLOBALS['otp_test_scripts'] );
	}


	public function test_experimental_flags_cover_all_independent_combinations_and_require_explicit_one(): void {
		$cases = array(
			array( '0', '0', false, false ),
			array( '1', '0', true, false ),
			array( '0', '1', false, true ),
			array( '1', '1', true, true ),
			array( 'true', 'yes', false, false ),
		);

		foreach ( $cases as $case ) {
			list( $provider_flag, $pattern_flag, $expected_provider, $expected_pattern ) = $case;
			file_put_contents(
				$this->plugin_directory . '.env',
				"MELIPAYAMAK_OTP_EXPERIMENTAL_PROVIDER_CARD={$provider_flag}\n"
				. "MELIPAYAMAK_OTP_EXPERIMENTAL_PATTERN_VARIABLES={$pattern_flag}\n"
			);
			melipayamak_otp_test_reset_state();

			$assets = new Assets( $this->plugin_directory, 'https://example.test/plugin/' );
			$assets->enqueue( 'toplevel_page_melipayamak-otp' );
			$bootstrap = $GLOBALS['otp_test_localized_scripts'][0][2]['bootstrap'];

			$this->assertSame( $expected_provider, $bootstrap['experimentalProviderCard'] );
			$this->assertSame( $expected_pattern, $bootstrap['experimentalPatternVariables'] );
		}
	}

}
