# M21.7 — WooCommerce Integration Lessons

- Keep WooCommerce optional. Detect and initialize its runtime before constructing WooCommerce adapters; do not make core authentication or phone identity classes depend on WooCommerce.
- Treat classic shortcode checkout and Checkout Block / Store API as different execution surfaces. A template redirect or classic checkout validation hook does not secure a Store API request.
- Make feature precedence explicit. The force-login option is inert unless checkout integration is enabled; billing-phone compatibility remains an independent feature.
- Treat billing phone as contact metadata, never as proof of phone ownership. Only read an already verified identity for the currently authenticated user, and only prefill an empty billing field.
- Do not overwrite an explicitly submitted empty value. Distinguish initial checkout reads from checkout updates and order submissions.
- Use adapter-level unit tests for deterministic policy checks, but label their boundary honestly. WordPress/WooCommerce doubles do not prove compatibility with real Store API controllers, cart/session behavior, checkout blocks, or payment gateways.
- Never infer a WooCommerce support range from the plugin's WordPress/PHP requirements or from a PHP-only CI matrix. Declare only versions actually exercised in a real WooCommerce runtime matrix.
- Prefer WooCommerce's own notice styles and the existing authentication renderer over new frontend bundles or duplicated UI. Avoid adding CSS/JS unless real integration behavior requires it.
- When checkout strings are added to PHP, update the POT and Persian PO catalog together, then run the repository's localization check to validate generated catalogs.
