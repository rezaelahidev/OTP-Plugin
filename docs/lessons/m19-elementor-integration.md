# M19 — Elementor integration lessons

- Keep Elementor optional: register against Elementor's widget-manager hook and load classes extending Elementor APIs only after the API class is confirmed available.
- Never override an Elementor widget constructor with a plugin-specific signature. Elementor constructs widgets with its own data/args contract; inject shared services through an explicit setter or supported dependency mechanism after creating the widget.
- Treat the Elementor widget as a presentation/delivery adapter. Reuse `AuthenticationFormRenderer`; do not fork authentication markup, REST behavior, validation, challenge lifecycle, or provider delivery.
- Preserve the full embed contract, including branding and terms-page controls that are easy to omit when translating a shortcode/block interface into a page-builder UI.
- Elementor responsive controls are separate from the renderer's desktop attributes. Apply validated tablet/mobile CSS custom-property overrides only after the shared renderer has enqueued the stylesheet, and scope selectors to the widget element ID.
- Editor preview must be inert. Rendering a preview must not trigger authentication or provider side effects.
- Keep the shared engineering team external to the product repository. Product-specific AI instructions should link directly to the canonical `rezaelahidev/melipayamak-agents` repository and require its Master Orchestrator; never copy its agent directory into a consumer repository.
- The Persian POT/PO/MO catalogs must be updated together when new PHP gettext strings are introduced. A source-only change is not localization-complete.
