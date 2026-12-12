# M11.7 — Login/Register settings and branding controls

## Purpose

M11.7 exposes the existing authentication policy and M11.6 presentation choices through the existing WordPress administration settings application. The settings REST endpoint remains the single persistence boundary and enforces capability, nonce, schema, and server-side validation.

## Login/Register controls

- Verification method: OTP only, password only, or OTP/password choice. The authentication service continues to enforce this policy on every request.
- Registration enabled: controls whether new accounts may be created. Disabling registration does not disable login for verified existing accounts.
- Authentication template: Basic, Digikala-inspired, Snapp-inspired, Tapsi-inspired, or Occasion-based (initial Yalda theme). Basic remains the default and invalid identifiers are rejected.
- Existing safe default role, login-path, lockout, and fallback controls remain available. No unsupported login-path rewrite, provider delivery, or Bale integration is activated by storing those settings.

## Advanced registration fields

The existing Advanced custom-field editor remains the source of truth for registration-only fields. It supports text, email, phone, select, and checkbox fields, required flags, and bounded select choices. The UI now describes the live behavior accurately: fields render only in registration and are validated by the authentication service; they are never included in login forms. The server continues to enforce its own field schema and limits.

## Styles and branding

- Logo visibility remains configurable.
- Logo selection opens the WordPress Media Library filtered to images. Only the numeric attachment ID is persisted; arbitrary URLs are not accepted.
- The settings endpoint verifies that a non-zero logo ID refers to an image attachment on the current site.
- If no valid image is selected, the renderer uses the default MeliPayamak text wordmark.
- Copyright visibility and plain-text content are configurable. The server strips markup and enforces a 250-character limit; frontend output is escaped.
- Existing style variation controls remain intact.

The media scripts are enqueued only on the authorized OTP Plugin admin screen and only when the built admin assets are present.

## Backward compatibility

The public settings projection merges newly introduced style defaults into older saved settings. An empty legacy template ID is normalized to Basic. Existing credentials remain redacted from browser bootstrap data.

## Security and boundaries

- Settings writes continue to require `manage_options` and a valid WordPress REST nonce.
- Template IDs are allowlisted; logo IDs are validated against WordPress attachment metadata.
- Copyright is plain text, never trusted HTML.
- No logo URL, credential value, or user-supplied media URL is persisted.
- M11.7 does not activate SMS delivery, provider API requests, custom login URL rewrites, or WooCommerce behavior.
