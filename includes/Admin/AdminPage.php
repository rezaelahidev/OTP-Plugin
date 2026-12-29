<?php
/**
 * Registers and renders the plugin administration page.
 *
 * @package MelipayamakOTP
 */

declare( strict_types=1 );

namespace Melipayamak\Otp\Admin;

/**
 * Registers and renders the plugin administration page.
 */
final class AdminPage {
	private const PAGE_SLUG = 'melipayamak-otp';

	/**
	 * Absolute path to the plugin directory.
	 *
	 * @var string
	 */
	private $plugin_directory;

	/**
	 * Creates the administration page component.
	 *
	 * @param string $plugin_directory Absolute path to the plugin directory.
	 */
	public function __construct( string $plugin_directory ) {
		$this->plugin_directory = $plugin_directory;
	}

	/**
	 * Registers the administration menu hook.
	 */
	public function register(): void {
		add_action( 'admin_menu', array( $this, 'add_menu_page' ) );
	}

	/**
	 * Adds the plugin page to the WordPress administration menu.
	 */
	public function add_menu_page(): void {
		$icon_relative_path = 'assets/icons/creator/melipayamak-mark-white.svg';
		$icon_path          = $this->plugin_directory . $icon_relative_path;
		$menu_icon          = 'dashicons-smartphone';

		if ( is_readable( $icon_path ) ) {
			// phpcs:ignore WordPress.WP.AlternativeFunctions.file_get_contents_file_get_contents -- Read the bundled SVG.
			$icon_svg = file_get_contents( $icon_path );
			if ( false !== $icon_svg ) {
				// Match WordPress' standard 20px admin-menu icon dimensions.
				$icon_svg  = str_replace( array( 'width="49"', 'height="55"' ), array( 'width="20"', 'height="20"' ), $icon_svg );
				// phpcs:ignore WordPress.PHP.DiscouragedPHPFunctions.obfuscation_base64_encode -- Encodes the bundled SVG as a menu-icon data URI; it is not executable code.
				$menu_icon = 'data:image/svg+xml;base64,' . base64_encode( $icon_svg );
			}
		}

		add_menu_page(
			__( 'MeliPayamak OTP', 'melipayamak-otp' ),
			__( 'MeliPayamak OTP', 'melipayamak-otp' ),
			'manage_options',
			self::PAGE_SLUG,
			array( $this, 'render' ),
			$menu_icon,
			58
		);
	}

	/**
	 * Renders the administration mount point for authorized users.
	 */
	public function render(): void {
		if ( ! current_user_can( 'manage_options' ) ) {
			wp_die( esc_html__( 'You are not allowed to access this page.', 'melipayamak-otp' ) );
		}

		if ( ! $this->has_built_assets() ) {
			?>
			<div class="notice notice-error">
				<p>
					<?php
					esc_html_e(
						'The admin interface assets are not built yet. Run npm install and npm run build in the plugin directory.',
						'melipayamak-otp'
					);
					?>
				</p>
			</div>
			<?php
			return;
		}

		$locale     = get_user_locale();
		$is_persian = 0 === strpos( strtolower( $locale ), 'fa' );
		$direction  = $is_persian ? 'rtl' : 'ltr';
		$language   = str_replace( '_', '-', $locale );
		?>
		<div
			id="otp-plugin-admin-app"
			dir="<?php echo esc_attr( $direction ); ?>"
			lang="<?php echo esc_attr( $language ); ?>"
		></div>
		<?php
	}

	/**
	 * Checks whether all required administration assets are present.
	 *
	 * @return bool Whether the built assets are available.
	 */
	private function has_built_assets(): bool {
		$required_files = array(
			'build/index.asset.php',
			'build/index.js',
			'build/index.css',
		);

		foreach ( $required_files as $required_file ) {
			if ( ! file_exists( $this->plugin_directory . $required_file ) ) {
				return false;
			}
		}

		return true;
	}
}
