# M24.2 — Plugin-Owned Authentication Page Template

## Status

Implementation branch for issue [#174](https://github.com/rezaelahidev/OTP-Plugin/issues/174); awaiting pull-request review and merge.

## Registration contract

- The template belongs to OTP-Plugin. No active-theme files are created, edited, or copied.
- Classic themes receive a selectable page template through the `theme_page_templates` filter. The selected template key is a stable plugin-owned identifier and resolves through `template_include` to `templates/authentication-landing-page.php`.
- Block themes receive a plugin-owned block template through WordPress `register_block_template()`, using the active plugin directory's normalized slug as the namespace and `authentication-landing-page` as the template slug, limited to the `page` post type. Registration is skipped for classic themes and safely guarded when the API is unavailable.
- The block template includes the `core/post-content` block so the assigned page's saved content remains the content source.
- The registrar normalizes the `get_block_templates` result only when it contains this plugin's registry key. This is a compatibility workaround for WordPress core versions where registry-only results retain a string key after `array_merge()`, while editor code assumes a numerically indexed list. The filter leaves unrelated template results and `wp_template_part` queries unchanged.
- Classic and block template adapters are registered independently. The classic page-template option is not offered while a block theme is active.
- The classic `template_include` adapter explicitly defers to the incoming theme-selected template whenever a block theme is active. This also protects sites that switch from a classic theme while a page still has the old classic template slug saved.
- Ordinary pages and pages assigned another template retain the active theme's normal template selection.

## Lifecycle and failure behavior

- Registration is request-scoped through WordPress hooks; no options, page metadata, or theme files are written by plugin activation.
- Removing the template assignment restores the normal theme template path.
- If the plugin-owned classic PHP template is missing, the loader returns the theme-selected template.
- When the plugin is deactivated, its hooks and block-template registration are absent. WordPress falls back to the active theme's normal template resolution; the plugin does not delete or rewrite the page.
- Existing assigned page metadata is not migrated or removed by this issue.

## WordPress block-template registry compatibility

WordPress core has a defect in which `get_block_templates()` can return a non-empty associative array when a plugin-registered template is the only match. `wp_get_post_content_block_attributes()` then attempts to read element `0`, triggering an `Undefined array key 0` warning in the block editor. See [WordPress Trac #65609](https://core.trac.wordpress.org/ticket/65609) and [Trac #65689](https://core.trac.wordpress.org/ticket/65689).

The plugin applies a narrowly scoped `get_block_templates` filter at the final priority. It calls `array_values()` only when the result contains this plugin's exact registered template key. This restores the documented list shape without changing template objects, content, ordering, unrelated template results, or the template-registration API.

## Testability

- WordPress environment checks used by the registrar can be supplied as optional callbacks. Production behavior continues to use the native WordPress functions by default.
- PHPUnit tests inject deterministic callbacks for theme type, queried-page state, assigned template slug, and block-template registration. Tests therefore do not depend on conditionally declared global WordPress function stubs or whichever theme happens to be active in the test bootstrap.
- Regression coverage verifies that a stale classic-template assignment cannot replace a block theme's selected template.

## Scope boundary

This issue only makes the plugin-owned template selectable and resolves its classic-theme template file. The theme-independent page shell, full-height layout, theme header/footer suppression, content pipeline enhancements, authentication form composition, canonical login-path routing, and caching policy remain in their later M24 issues.
