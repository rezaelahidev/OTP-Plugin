# Authentication Landing Page

The Authentication Landing Page is an optional, plugin-owned WordPress page template for presenting the existing MeliPayamak Login/Register form without the active theme's normal page header, footer, or sidebar layout.

## Set up the page

1. In **Pages → Add New**, create a page for the authentication form.
2. In the page settings, choose **Login/Register** (the plugin's Authentication Landing Page template).
3. Add the **MeliPayamak Login/Register** block, the `[melipayamak_otp_auth]` shortcode, or supported Elementor content to the page.
4. Publish the page and visit its permalink to confirm the form and surrounding content render as expected.

The template is supplied by OTP-Plugin. You do not need to edit theme files or create a child theme. Classic themes use the plugin's PHP page template; block themes use the plugin's registered block template. The page content remains normal WordPress content.

## Optional: use it as the WordPress login destination

The **General → Login/Register → Custom login path** setting can route ordinary WordPress login-page visits to a same-site URL.

- Enable the setting and enter the complete absolute URL of the published landing page (including the site's scheme and any WordPress installation subdirectory).
- Assign the Authentication Landing Page template to exactly one page, and ensure that page is published and not password-protected.
- The configured path must not conflict with another public resource or a reserved WordPress route.
- If the configuration is invalid, missing, ambiguous, or conflicting, the custom route stays inactive and WordPress's native login handling remains available.

This setting changes the destination for ordinary login-page visits; it does not change the plugin's authentication policy. Login POST requests, logout, password recovery/reset, registration, and other special WordPress login actions continue through their existing paths.

## Styles and compatibility

The landing-page shell centers the page content and provides responsive spacing. The shared authentication form renderer continues to own the form's configured width, alignment, template, and appearance. Existing site-wide **Styles** settings therefore remain authoritative unless a supported block, shortcode, or Elementor instance explicitly overrides a presentation value.

The plugin scopes its shell styles to pages assigned the landing-page template. Ordinary pages are not globally reset. The page sends no-cache headers and is excluded from search indexing by the plugin's landing-page behavior.

After changing themes or page-template assignments, review the published page in the active theme. Theme-specific visual behavior can vary, particularly for custom block-theme layout rules.
