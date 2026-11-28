<?php
/**
 * Tests admin asset enqueue scoping and capability checks.
 *
 * @package MelipayamakOTP
 */

declare( strict_types=1 );

namespace Melipayamak\Otp\Tests;

use Melipayamak\Otp\Admin\Assets;
use PHPUnit\Framework\TestCase;

final class AssetsTest extends TestCase {
	/**
	 * @var string
	 */
	private $plugin_directory;

	protected function setUp(): void {
		melipayamak_otp_test_reset_state();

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
	}

	protected function tearDown(): void {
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
	}

	public function test_enqueue_loads_plugin_assets_on_its_admin_page(): void {
		$assets = new Assets( $this->plugin_directory, 'https://example.test/plugin/' );

		$assets->enqueue( 'toplevel_page_melipayamak-otp' );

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
	}
}
