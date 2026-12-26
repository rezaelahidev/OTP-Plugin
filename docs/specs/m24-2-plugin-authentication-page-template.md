# M24.2 — Plugin-Owned Authentication Page Template

## Status

Implementation branch for issue [#174](https://github.com/rezaelahidev/OTP-Plugin/issues/174); awaiting pull-request review and merge.

## Registration contract

- The template belongs to OTP-Plugin. No active-theme files are created, edited, or copied.
- Classic themes receive a selectable page template through the `theme_page_templates` filter. The selected template key is a stable plugin-owned identifier and resolves through `template_include` to `templates/authentication-landing-page.php`.
- Block themes receive a plugin-owned block template through WordPress `register_block_template()`, using the active plugin directory's normalized slug as the namespace and `authentication-landing-page` as the template slug, limited to the `page` post type. Registration is skipped for classic themes and safely guarded when the API is unavailable.
- The block template includes the `core/post-content` block so the assigned page's saved content remains the content source.
- Classic and block template adapters are registered independently. The classic page-template option is not offered while a block theme is active.
- Ordinary pages and pages assigned another template retain the active theme's normal template selection.

## Lifecycle and failure behavior

- Registration is request-scoped through WordPress hooks; no options, page metadata, or theme files are written by plugin activation.
- Removing the template assignment restores the normal theme template path.
- If the plugin-owned classic PHP template is missing, the loader returns the theme-selected template.
- When the plugin is deactivated, its hooks and block-template registration are absent. WordPress falls back to the active theme's normal template resolution; the plugin does not delete or rewrite the page.
- Existing assigned page metadata is not migrated or removed by this issue.

## Scope boundary

This issue only makes the plugin-owned template selectable and resolves its classic-theme template file. The theme-independent page shell, full-height layout, theme header/footer suppression, content pipeline enhancements, authentication form composition, canonical login-path routing, and caching policy remain in their later M24 issues.
