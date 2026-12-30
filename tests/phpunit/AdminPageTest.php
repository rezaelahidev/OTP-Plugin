<?php
/**
 * Tests admin page registration, authorization, and rendering.
 *
 * @package MelipayamakOTP
 */

declare( strict_types=1 );

namespace Melipayamak\Otp\Tests;

use Melipayamak\Otp\Admin\AdminPage;
use PHPUnit\Framework\TestCase;

final class AdminPageTest extends TestCase {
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
		mkdir( $this->plugin_directory . 'assets/icons/creator', 0777, true );
		file_put_contents(
			$this->plugin_directory . 'assets/icons/creator/melipayamak-mark-color.svg',
			'<svg xmlns="http://www.w3.org/2000/svg" width="49" height="55" viewBox="0 0 49 55"></svg>'
		);
		file_put_contents( $this->plugin_directory . 'build/index.asset.php', '<?php return array();' );
		file_put_contents( $this->plugin_directory . 'build/index.js', '' );
		file_put_contents( $this->plugin_directory . 'build/index.css', '' );
	}

	protected function tearDown(): void {
		foreach ( array( 'index.asset.php', 'index.js', 'index.css' ) as $file ) {
			unlink( $this->plugin_directory . 'build/' . $file );
		}

		rmdir( $this->plugin_directory . 'build' );
		unlink( $this->plugin_directory . 'assets/icons/creator/melipayamak-mark-color.svg' );
		rmdir( $this->plugin_directory . 'assets/icons/creator' );
		rmdir( $this->plugin_directory . 'assets/icons' );
		rmdir( $this->plugin_directory . 'assets' );
		rmdir( $this->plugin_directory );
	}

	public function test_menu_page_requires_manage_options_capability(): void {
		$page = new AdminPage( $this->plugin_directory );

		$page->add_menu_page();

		$this->assertSame( 'manage_options', $GLOBALS['otp_test_menu_pages'][0][2] );
		$this->assertSame( 'melipayamak-otp', $GLOBALS['otp_test_menu_pages'][0][3] );
		$this->assertSame( array( $page, 'render' ), $GLOBALS['otp_test_menu_pages'][0][4] );
		$this->assertSame(
			'dashicons-smartphone',
			$GLOBALS['otp_test_menu_pages'][0][5]
		);
	}

	public function test_render_rejects_users_without_manage_options(): void {
		$GLOBALS['otp_test_capabilities']['manage_options'] = false;
		$page                                               = new AdminPage( $this->plugin_directory );

		$this->expectException( \RuntimeException::class );
		$this->expectExceptionMessage( 'You are not allowed to access this page.' );

		$page->render();
	}

	public function test_render_outputs_rtl_mount_for_persian_locale(): void {
		$GLOBALS['otp_test_locale'] = 'fa_IR';
		$GLOBALS['otp_test_user_locale'] = 'fa_IR';
		$GLOBALS['otp_test_is_rtl'] = true;
		$page                       = new AdminPage( $this->plugin_directory );

		ob_start();
		$page->render();
		$output = ob_get_clean();

		$this->assertStringContainsString( 'id="otp-plugin-admin-app"', $output );
		$this->assertStringContainsString( 'dir="rtl"', $output );
		$this->assertStringContainsString( 'lang="fa-IR"', $output );
	}
}
