---
schema_version: "1.0"
id: "m19-elementor-authentication-widget"
status: "implementation"
milestone: "M19 — Elementor Integration"
---

# M19 — Native Elementor Login/Register Widget

## Objective

Expose the existing MeliPayamak authentication form as a native Elementor widget while preserving complete presentation-customization parity with the existing Gutenberg block and shortcode.

## Canonical boundaries

- Product repository: `rezaelahidev/OTP-Plugin`.
- Shared engineering team: [`rezaelahidev/melipayamak-agents`](https://github.com/rezaelahidev/melipayamak-agents). This is a separate repository. AI tools working in this product repository must delegate material engineering work to its Master Orchestrator and selected specialist team; do not copy the team repository into this product.
- UI design system: [`rezaelahidev/melipayamak-ui-kit`](https://github.com/rezaelahidev/melipayamak-ui-kit), the single source of truth for brand tokens and UI patterns.
- Product specifications, code, tests, lessons, and user documentation remain in this repository.

## Engineering workflow and responsibility allocation

This feature follows the shared [Melipayamak Agents](https://github.com/rezaelahidev/melipayamak-agents) feature-delivery workflow. The task-specific responsibilities are:

- **Master Orchestrator:** coordinate scope, approvals, handoffs, and delivery.
- **Software Architect:** define the optional Elementor adapter boundary and preserve the shared-renderer dependency.
- **WordPress Engineer:** own Elementor hook registration, widget lifecycle, WordPress APIs, and compatibility behavior.
- **Product Designer / Presentation & View Engineer:** map the existing embed experience into Elementor's native Content and Style control groups without creating a competing design system.
- **Security Engineer:** review the authentication trust boundary, preview isolation, input normalization, and admin-controlled policy.
- **Test Engineer:** own optional-dependency, regression, preview, responsive, RTL/LTR, and localization test coverage.
- **Code Reviewer:** independently review the integrated diff and evidence; implementation ownership does not confer review approval.

Applicable active skills: Feature Implementation, WordPress Engineering Quality, Architecture Quality, Clean Code Engineering, Secure Code Review, and Test Design. Melipayamak API/platform expertise is not required because this adapter does not alter provider contracts or delivery behavior.

## Existing implementation contract

The dynamic Gutenberg block (`melipayamak-otp/authentication`) and shortcode (`[melipayamak_otp_auth]`) delegate to `AuthenticationFormRenderer`. Elementor is a third delivery adapter only. It must not duplicate form markup, authentication state, REST requests, field validation, authentication policy, challenge handling, rate limits, or provider delivery.

The widget must remain optional. If Elementor is absent, inactive, or its widget API is unavailable, the plugin must continue to boot normally and Gutenberg/shortcode must remain available.

## Complete customization parity

Every supported Gutenberg/shortcode presentation option must be exposed in Elementor:

| Control | Elementor control | Inheritance / validation |
|---|---|---|
| Template | Content select | Site default, Basic, Digikala, Snapp, Tapsi, Occasion/Yalda |
| Registration visibility | Content select | Inherit/show/hide; global admin disable always wins |
| Logo visibility | Content select | Inherit/show/hide |
| Instance logo | Content media | Image attachment ID; server renderer validates output |
| Logo alignment | Content select | Inherit/left/center/right |
| Site name | Content text | Empty inherits site setting/WordPress title; max 100 chars |
| Site-name position | Content select | Inherit/before/after/above/below |
| Terms page | Content select | Only published local pages; server validates again |
| Copyright visibility | Content select | Inherit/show/hide |
| Copyright text | Content text | Empty inherits; max 250 chars |
| Background color | Style color | Empty inherits |
| Text color | Style color | Empty inherits |
| Accent/button color | Style color | Empty inherits |
| Border color | Style color | Empty inherits |
| Border radius | Style slider | -1 inherits template; explicit 0–40 px |
| Form width | Responsive Style slider | 0 inherits; explicit 280–1000 px |
| Field spacing | Responsive Style slider | 0 inherits; explicit 8–48 px |
| Base font size | Responsive Style slider | 0 inherits; explicit 12–24 px |
| Form alignment | Style select | Inherit/left/center/right |

Do not add Elementor controls for authentication/security policy, verification modes, roles, custom registration fields, OTP expiry, resend/rate limits, provider configuration, endpoints, or credentials.

## Precedence

For every presentation property:

1. An explicitly configured Elementor widget value overrides the corresponding site-wide presentation value.
2. An empty, inherited, or reset widget value uses the plugin's site-wide setting.
3. If no site-wide value exists, the selected template/plugin default applies.

The shared renderer remains the normalization and security boundary. Elementor must pass only allowlisted presentation values to it. An Elementor setting must never enable registration when the administrator has disabled it globally.

Responsive values for width, spacing, and font size are scoped to the Elementor widget instance. A zero value at the desktop breakpoint inherits the saved site/template default; an unset or zero tablet/mobile value inherits the effective desktop value. They must not leak to other widgets, block/shortcode instances, the theme, or wp-admin.

## Architecture and lifecycle

- Register an Elementor integration adapter on `elementor/widgets/register`.
- Do not load or extend Elementor classes until the Elementor widget-registration hook runs and `Elementor\\Widget_Base` exists.
- Register one native widget in Elementor's General category.
- Render by calling the existing `AuthenticationFormRenderer`; do not maintain a second form template.
- Enqueue frontend CSS/JS only as a consequence of rendering the shared form.
- Preserve independent root IDs and form state for multiple widget instances.
- Use Elementor's server-side render/live-preview lifecycle so control changes refresh the preview.
- In editor preview, make the rendered form inert and hidden from assistive technology. Editing/preview must not submit authentication requests, generate OTPs, send SMS/voice, log in/register users, or mutate settings.
- Responsive CSS custom-property overrides must be generated from validated numeric values and scoped to the widget's Elementor element ID.

## UI and accessibility

- Use native Elementor Content and Style control groups; do not introduce a separate visual language or duplicate plugin form styling.
- The shared form templates and the canonical Melipayamak UI Kit remain the visual source of truth.
- Preserve Persian RTL and English LTR behavior, existing IRANSans usage, keyboard/focus behavior, labels, accessible states, and reduced-motion behavior.
- Do not use remote icon/image resources or introduce a new icon system for this widget.

## Compatibility and security

- Elementor is an optional dependency; no hard dependency or activation requirement is introduced.
- Missing Elementor APIs must fail closed for widget registration without affecting plugin startup.
- Server-side renderer validation remains authoritative for attachment IDs, published terms pages, colors, numeric ranges, text, template IDs, and registration visibility.
- Do not expose credentials, OTP values, REST secrets, or security policy in widget controls or saved widget settings.
- Editor preview must not cause provider or authentication side effects.
- Existing Gutenberg and shortcode behavior must remain unchanged.

## Verification plan

- Unit tests: optional registration, no-Elementor boot, widget control-to-renderer mapping, invalid values, global registration policy, multiple widget instances, and responsive CSS scoping.
- Integration/E2E: Elementor active/inactive/unsupported versions; editor live preview; frontend rendering; responsive desktop/tablet/mobile; Persian RTL and English LTR; published/unpublished terms pages; logo media selection; duplicate widgets.
- Regression: existing Gutenberg and shortcode tests and browser flows.
- Quality: PHP syntax/PHPCS, JS/CSS checks if any assets change, translation catalog validation, and CI. Never claim checks passed unless actually run.
- Tests must use fake transports and must not send real SMS/voice or create real authentication sessions.

## Documentation and localization

Update `README.md`, `docs/specs/authentication-embeds.md`, this specification, and relevant lessons when behavior or acceptance scope changes. Regenerate POT, Persian PO/MO, and any affected Jed catalogs whenever translatable source strings change.
