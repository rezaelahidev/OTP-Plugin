# M24.3 — Theme-Independent Landing Page Shell and Content Renderer

## Status

Implementation for [issue #175](https://github.com/rezaelahidev/OTP-Plugin/issues/175).

## Rendering contract

- Classic-theme assignments resolve to the plugin-owned PHP document. The document does not call theme header, footer, or sidebar functions.
- The document preserves WordPress's document lifecycle: language attributes, charset, viewport, `wp_head()`, `wp_body_open()`, body classes, the normal page loop, `the_content()`, and `wp_footer()`.
- The assigned page content is rendered once, inside one semantic `main` landmark and one article element. WordPress content filters remain active.
- Document title and metadata remain WordPress-managed through `wp_head()`. When the active theme does not declare `title-tag` support, the shell emits WordPress's `wp_get_document_title()` value itself, avoiding a missing or duplicated title.
- Block themes receive a plugin-owned block template containing a semantic `main` group, a plugin-owned content group, and exactly one `core/post-content` block. No theme template parts are included.

## Layout and isolation

- The shell uses a centered, responsive content region with a minimum viewport-height layout.
- Shell CSS is loaded only for a page assigned the plugin template and is scoped to plugin-owned selectors/body class. Critical layout declarations are protected from common theme overrides; the stylesheet does not globally reset the active theme or ordinary pages.
- The shell does not impose a new form design. Existing Styles settings and the shared authentication renderer continue to own form presentation.
- The shell supports RTL/LTR through the document's native WordPress language/direction attributes and logical CSS properties.

## Fallbacks and boundaries

- Unassigned pages and pages using other templates retain the active theme's normal rendering.
- Block themes continue using the block template system; the classic PHP loader never overrides a block-theme-selected template.
- If the classic template file or shell stylesheet is unavailable, the template loader or stylesheet enqueue path fails safely without changing unrelated pages.
- No page records, page content, settings, active-theme files, or authentication behavior are modified.
- Elementor, Gutenberg block, and shortcode content continue through the existing WordPress content pipeline; their dedicated compatibility work remains in M24.4.

## Validation

- PHP syntax checks and focused tests are required before merge.
- PHPUnit/PHPCS and CI status must be reported accurately; do not infer them from static review.
