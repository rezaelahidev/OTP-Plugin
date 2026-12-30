# M11.8 — Customizable Gutenberg block and advanced shortcode

## Public embedding interfaces

- Dynamic Gutenberg block: `melipayamak-otp/authentication`.
- Shortcode: `[melipayamak_otp_auth]`.
- Both entry points delegate to the same `AuthenticationFormRenderer`. Form markup, REST calls, field validation, authentication policy, and message delivery are never duplicated.

## Configuration precedence

1. An explicitly supplied block attribute or shortcode attribute overrides the corresponding site-wide presentation setting.
2. An omitted or inherited embed value uses the value configured in the OTP plugin administration panel.
3. Plugin defaults are used only when neither an embed override nor a saved site-wide value exists.

For the Gutenberg block, empty color/alignment attributes and numeric `0` sentinels for `spacing` and `font_size` mean “inherit”. The editor still displays the documented default value in the controls while the underlying attribute remains unset/inherited. Resetting either control stores the inheritance sentinel. Explicit values use the same supported ranges as the shortcode. Content width is rendered as a responsive width capped at the available container width.

The plugin administration panel remains authoritative for authentication and security policy. The Occasion-based template uses the same style customization and per-instance override precedence as the other templates; its initial occasion is Yalda, while Basic remains the site-wide default. Embed attributes cannot enable registration when the site has disabled it, change verification policy, alter the default role, modify custom registration fields, adjust OTP lifetime/resend/rate limits, change REST endpoints, or access provider credentials.

The embed customization may override template selection, branding visibility and text, a per-instance logo, colors, radius, width, spacing, font size, and alignment. It may also hide registration for one instance, but it cannot enable registration when the site has disabled it.

## Site-wide Styles defaults

The plugin's admin **Styles** tab owns the presentation defaults consumed by the shared renderer. The site-wide authentication template is selected there (persisted in the existing `login_register.template_id` field for compatibility). Other site-wide presentation settings are stored under `styles`:

| Admin setting | Renderer input | Embed override |
|---|---|---|
| Authentication template | `login_register.template_id` | `template` |
| Show logo / default logo image | `styles.logo_enabled` / `styles.logo_attachment_id` | `logo_visibility` / `logo_id` |
| Logo alignment | `styles.logo_alignment` | `logo_alignment` |
| Site name and its position | `styles.site_name` / `styles.site_name_position` | `site_name` / `site_name_position` |
| Terms and conditions page | `styles.terms_page_id` | `terms_page_id` |
| Show copyright / default copyright text | `styles.copyright_enabled` / `styles.copyright_text` | `copyright_visibility` / `copyright_text` |
| Background, text, accent, and border colors | Matching `styles.*_color` values | Matching color attributes |
| Border radius and form width | `styles.border_radius` / `styles.content_width` | `border_radius` / `content_width` |
| Field spacing and base font size | `styles.spacing` / `styles.font_size` | `spacing` / `font_size` |
| Form alignment | `styles.alignment` | `alignment` |

An empty site-wide color inherits the selected template's color. Border radius `-1` and content width `0` inherit template defaults. Supported site-wide ranges are radius 0–40 px, width 280–1000 px (or 0 for template width), spacing 8–48 px, and font size 12–24 px. Colors must be empty or valid three-/six-digit hexadecimal values. Alignment is left, center, or right. Per-instance values take precedence without mutating these site-wide defaults.

Logo alignment defaults to center. When the site-name override is empty, the renderer uses the current WordPress site title (`get_bloginfo('name')`). The default site-name position is after the logo; block and shortcode values override site-wide settings when supplied. Terms-page ID `0` leaves the terms text unlinked; otherwise the renderer links only to a published local page and opens it in a new tab with `noopener noreferrer`.

The old `styles.variation` value is retained in the settings DTO and storage for backward compatibility only. The bundled `assets/icons/creator/melipayamak-mark-color.svg` is the fallback brand image when no administrator-selected Media Library logo is available. It is not shown in the admin UI and has no effect on frontend output. The template selector is the only supported site-wide template control.

## Gutenberg React editor

The block editor is implemented as a WordPress React component using `wp.element` and Gutenberg components. Inspector controls are split across the native **Settings** and **Styles** tabs.

### Settings tab

- Template: inherit, Basic, Digikala-inspired, Snapp-inspired, Tapsi-inspired, or Occasion-based (initial Yalda theme).
- Registration form: inherit, show (only when globally enabled), or hide for this instance.
- Logo visibility: inherit, show, or hide.
- Optional instance-specific logo selected from the Media Library.
- Copyright visibility: inherit, show, or hide.
- Optional instance-specific copyright text (maximum 250 characters).

### Styles tab

- Background, text, accent/button, and border colors.
- Border radius (0–40 px).
- Form width (site/template width or 280–1000 px).
- Field spacing (8–48 px); reset to inherit the site-wide value or the documented default.
- Base font size (12–24 px); reset to inherit the site-wide value or the documented default.
- Left, center, or right alignment.

The editor uses server-side rendering for a preview of the same output used on the frontend. The block remains dynamic and does not save generated HTML. The edit component wraps the preview with `useBlockProps()` so the native Gutenberg block wrapper owns pointer and keyboard selection. The preview is marked inert and `aria-hidden`, and its editor stylesheet disables pointer interaction; authentication controls are never interactive inside the editor preview. The wp-env Playwright suite verifies preview selection, inspector visibility, and independent attributes across multiple block instances.

## Inspector panel icon verification

The authentication block uses the native WordPress `Dashicon` component for all inspector panel icons. This keeps the icons local to WordPress, avoids remote asset requests, and follows the editor's built-in icon font and sizing conventions.

Visual verification checklist (WordPress block editor):

- [ ] Form and registration uses the `admin-settings` icon.
- [ ] Logo and branding uses the `format-image` icon.
- [ ] Copyright and attribution uses the `editor-code` icon.
- [ ] Colors uses the `art` icon.
- [ ] Layout and shape uses the `screenoptions` icon.
- [ ] Typography and spacing uses the `editor-paragraph` icon.
- [ ] All icons render at the native inspector size, inherit the editor text color, and are decorative to assistive technology.
- [ ] No icon assets are fetched remotely and the inspector has no missing-icon or JavaScript console errors.

## Shared phone-entry and OTP-verification interaction contract

The same shared renderer/controller powers every template. Template styles may change presentation, but must not fork the authentication state machine.

- Phone-entry state contains the phone input, primary send-code action, and terms notice.
- After an accepted OTP request, the phone-entry controls and registration-only fields are hidden and disabled (their values remain available for the registration payload); the verification state displays the destination phone and a change-number action.
- OTP digits are rendered as individually focusable inputs. Their count is read from the validated site OTP length (4–8); the server remains authoritative for verification. The inputs support complete-code paste, Persian/Arabic numeral normalization to ASCII digits, and predictable keyboard navigation. The canonical `name="code"` value is synchronized for the existing REST payload.
- The challenge expiry countdown uses the response `expires_in`; the resend cooldown uses `resend_after`. These are separate timers. The UI must not infer timing from a visual reference or hard-code a countdown.
- Changing the destination clears the active challenge, password value, and both timers, restores phone-entry fields, and focuses the phone input. Resending requests a new challenge while retaining the current verification state until the server accepts the new challenge.
- If server-side registration validation rejects a custom field during OTP verification, only that field is revealed and re-enabled while the OTP challenge and entered code remain intact. This lets the user correct the value and resubmit without requesting another code.
- The OTP value is always sent through the existing `/auth/otp/verify` payload. No authentication policy, challenge lifetime, rate limit, or provider behavior is configurable through block/shortcode attributes.

Regression tests cover the same behavior across Basic, Digikala, Snapp, Tapsi, and Occasion/Yalda; tests use mocked REST responses and never send SMS.
## Advanced shortcode attributes

All attributes are optional. If omitted, the saved site-wide value or template default is used.

```text
[melipayamak_otp_auth
  template="occasion"
  registration_visibility="hide"
  logo_visibility="show"
  logo_id="123"
  copyright_visibility="show"
  copyright_text="Powered by Example"
  background_color="#f8fafc"
  text_color="#202833"
  accent_color="#1769aa"
  border_color="#d7dce2"
  border_radius="16"
  content_width="640"
  spacing="20"
  font_size="16"
  alignment="center"
]
```

| Attribute | Accepted values | Purpose |
|---|---|---|
| `template` | `basic`, `digikala`, `snapp`, `tapsi`, `occasion` | Override the site-wide template |
| `registration_visibility` | `show`, `hide` | Hide registration for this instance; `show` respects the site-wide enable/disable policy |
| `logo_visibility` | `show`, `hide` | Override site logo visibility; omit to inherit |
| `logo_id` | Positive attachment ID | Use an instance-specific image logo |
| `logo_alignment` | `left`, `center`, `right` | Override the logo group's alignment |
| `site_name` | Plain text, max 100 chars | Override the WordPress site title for this instance |
| `site_name_position` | `before`, `after`, `above`, `below` | Position the site name relative to the logo |
| `terms_page_id` | Published local page ID | Link the terms text to a selected page in a new tab |
| `copyright_visibility` | `show`, `hide` | Override site copyright visibility; omit to inherit |
| `copyright_text` | Plain text, max 250 chars | Override site copyright text |
| `background_color` | Hex color, e.g. `#f8fafc` | Form background |
| `text_color` | Hex color | Form text |
| `accent_color` | Hex color | Buttons and active controls |
| `border_color` | Hex color | Form and input borders |
| `border_radius` | `-1` or 0–40 | `-1` inherits the selected template radius; otherwise pixels |
| `content_width` | 0 or 280–1000 | 0 inherits the template width; otherwise pixels |
| `spacing` | 8–48 | Field gap in pixels |
| `font_size` | 12–24 | Base font size in pixels |
| `alignment` | `left`, `center`, `right` | Form alignment |

Unknown attributes are ignored. Colors must be valid three- or six-digit hexadecimal values; numeric values are clamped to their documented ranges. Text is sanitized and escaped at output.

## Documentation maintenance

Any implementation change to configuration precedence, inheritance sentinels, accepted ranges, editor reset behavior, or responsive rendering must update this specification and the README in the same pull request. Regenerate the POT, Persian PO/MO, and Jed JSON catalog whenever the block's translatable source strings change; the catalog filename is derived from the registered script path, so source-string edits update its contents rather than its filename.

## Frontend assets and multiple instances

Frontend CSS and JavaScript are enqueued only when a form is rendered. CSS custom properties are scoped to each form root, so styling one block or shortcode instance does not affect another. Form width is applied as an explicit width with `max-width: 100%`, preventing configured desktop widths from overflowing narrow containers. Every render receives a unique root ID, and each root maintains independent form state.

## Security and compatibility

- Block and shortcode attributes are allowlisted and normalized server-side.
- The same renderer handles both embedding interfaces.
- Custom fields remain controlled by the admin settings and server validation.
- Authentication policy remains controlled by the admin settings and authentication services.
- No credentials or OTP values are embedded in saved block attributes or shortcode content.
- No provider API requests or SMS messages are sent by the embed integration.
- If the block API is unavailable, block registration exits safely; shortcode registration remains independent.


## Elementor integration

Elementor is an optional third delivery adapter for the shared authentication form. The native **MeliPayamak Login/Register** widget is registered in Elementor's General category only when Elementor's widget API is available. The widget delegates rendering to the same `AuthenticationFormRenderer` used by the dynamic Gutenberg block and shortcode; it does not duplicate form markup, authentication behavior, validation, REST calls, or provider delivery.

The Elementor Content tab exposes the complete existing embed settings: template, registration visibility, logo visibility and instance image, logo alignment, site name and position, terms page, copyright visibility and text. The Style tab exposes background, text, accent/button, and border colors; border radius; responsive form width, field spacing, and base font size; and form alignment. These map to the same allowlisted renderer attributes and documented ranges in this specification.

Configuration precedence is identical: explicit widget presentation values override site-wide presentation defaults; empty/reset values inherit the saved site-wide setting; plugin/template defaults apply only when neither is available. The administrator's authentication/security policy remains authoritative. In particular, Elementor cannot enable registration when it is disabled globally or change verification mode, roles, custom fields, OTP lifetime, resend/rate limits, provider settings, endpoints, or credentials.

Responsive width, spacing, and font-size overrides are emitted as validated CSS custom properties scoped to the Elementor element ID. They must not leak to other widgets, Gutenberg blocks, shortcodes, theme styles, or wp-admin. The widget's editor preview is inert and hidden from assistive technology; editing or previewing must not trigger authentication, OTP generation, SMS/voice delivery, login/registration, or settings mutations.

When Elementor is inactive or its widget API is unavailable, no Elementor class is loaded and plugin startup, Gutenberg, and shortcode behavior remain unaffected. Elementor's server-side render lifecycle updates the preview when controls change. See [M19 Elementor widget specification](m19-elementor-authentication-widget.md) for the full control and verification contract.


### Shared delivery-channel selector

The shared renderer also owns the visitor-facing SMS/voice selector. Its enabled methods, default selection, and channel-only request payload apply identically to shortcodes, Gutenberg blocks, Elementor widgets, WooCommerce integrations, and every visual template. Embed attributes cannot override enabled channels or the default. No embed implementation may add its own selector or provider-specific behavior.


## M24.4 — Authentication landing-page content compatibility

The plugin-owned landing-page template deliberately delegates page content to WordPress's normal content pipeline exactly once. It does not manually invoke `do_blocks()`, `do_shortcode()`, `render_block()`, or Elementor's builder renderer.

This preserves the native editor contracts:

- **Gutenberg:** WordPress parses page blocks through the standard content pipeline. The dynamic `melipayamak-otp/authentication` block invokes the registered server-side callback, which delegates to `AuthenticationFormRenderer`.
- **Shortcode:** WordPress's standard shortcode content filter processes `[melipayamak_otp_auth]`; the shortcode callback delegates to the same `AuthenticationFormRenderer`.
- **Elementor:** The landing page still invokes `the_content()` once, allowing Elementor's own content integration to render the saved builder document. The optional Elementor widget remains registered only when Elementor's widget API is available and delegates to the shared renderer.
- **Editor preview:** Gutenberg and Elementor previews remain inert. The Elementor widget wraps editor output in an `inert` and `aria-hidden` container. Preview rendering must not dispatch authentication requests, OTP delivery, login, registration, or settings mutations.

The renderer creates a unique root ID for every output instance. Multiple block, shortcode, or Elementor widget instances therefore retain independent DOM/controller state and per-instance presentation settings.

M24.4 regression coverage verifies the classic and block template content handoff, that the landing template does not manually process content a second time, and that multiple block/shortcode instances receive unique roots. Existing Elementor active/inactive integration tests cover optional registration, control mapping, instance-scoped responsive styles, and inert preview behavior.
