<?php
/**
 * Plugin-owned, theme-independent authentication landing-page document.
 *
 * @package MelipayamakOTP
 */

defined( 'ABSPATH' ) || exit;
?><!doctype html>
<html <?php language_attributes(); ?>>
<head>
	<meta charset="<?php bloginfo( 'charset' ); ?>" />
	<meta name="viewport" content="width=device-width, initial-scale=1" />
	<?php if ( ! current_theme_supports( 'title-tag' ) ) : ?>
		<title><?php echo esc_html( wp_get_document_title() ); ?></title>
	<?php endif; ?>
	<?php wp_head(); ?>
</head>
<body <?php body_class( 'mp-otp-authentication-page' ); ?>>
	<?php wp_body_open(); ?>
	<main id="main-content" class="mp-otp-authentication-page__main">
		<div class="mp-otp-authentication-page__content">
			<?php
			while ( have_posts() ) {
				the_post();
				?>
				<article id="post-<?php the_ID(); ?>" <?php post_class( 'mp-otp-authentication-page__article' ); ?>>
					<?php the_content(); ?>
				</article>
				<?php
			}
			?>
		</div>
	</main>
	<?php wp_footer(); ?>
</body>
</html>
