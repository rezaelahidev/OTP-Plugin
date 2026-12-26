<?php
/**
 * Plugin-owned classic-theme authentication page template.
 *
 * This initial registration-stage template deliberately retains the active
 * theme's header and footer. M24.3 replaces this shell with the approved
 * theme-independent layout while preserving the WordPress content lifecycle.
 *
 * @package MelipayamakOTP
 */

defined( 'ABSPATH' ) || exit;

get_header();
?>
<main id="primary" class="site-main">
	<?php
	while ( have_posts() ) {
		the_post();
		the_content();
	}
	?>
</main>
<?php
get_footer();
