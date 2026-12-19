# M18.3 — Frontend form placement guide

## Status
Implementation is in PR #100. Keep issue #89 open until the PR is merged and its required validation is complete.

## Goal

Extend the first-use WordPress Guide with practical, accurate instructions for placing the shared OTP authentication form on a frontend page. The guide must explain the two supported embedding methods without changing the authentication renderer or site configuration.

## Source-of-truth interfaces

- Gutenberg block metadata: `blocks/authentication/block.json`
  - Registered name: `melipayamak-otp/authentication`
  - Current editor title: `ورود و ثبت‌نام ملی پیامک`
- Shortcode registration: `melipayamak_otp_auth`
  - Copyable example: `[melipayamak_otp_auth]`
- Both interfaces use the shared `AuthenticationFormRenderer`.
- Do not invent block names, shortcode aliases, or shortcode attributes.

## Guide flow

1. Preserve the existing welcome and Basic-template preview as the first page.
2. Add a Gutenberg page that explains how to:
   - Create a new WordPress page or edit an existing one.
   - Open the block inserter with the plus (+) control.
   - Search for and insert the MeliPayamak authentication block.
   - Publish/update the page and view the frontend result.
   - Show a compact, responsive illustration of the block inserter result. The illustration is decorative and has an equivalent screen-reader description.
   - Display the exact registered block name and current localized editor title.
3. Add a shortcode page that:
   - Displays the exact `[melipayamak_otp_auth]` shortcode as selectable text.
   - Provides a keyboard-accessible copy button.
   - Announces success or failure in an `aria-live` status region.
   - Falls back to a temporary text selection and browser copy command when the Clipboard API is unavailable or rejects the write.
   - Explains where to paste the shortcode: a WordPress Shortcode block or a supported content area, then save/publish and preview.
4. Provide a clear action to open the plugin's Styles tab. The action closes the guide and navigates to the existing Styles settings; it must not alter any settings.

## Presentation and behavior

- Keep using the native WordPress `Guide` component and its normal next/back/finish controls.
- Keep the guide responsive and aligned with the MeliPayamak UI Kit and existing admin tokens.
- Respect the current RTL/LTR direction; keep shortcode and registered block identifiers LTR.
- All new UI strings must use the `melipayamak-otp` text domain and have Persian translations in POT, PO, MO, and Jed JSON catalogs.
- The block-inserter illustration must not be presented as a real interactive editor or accept input.
- The guide must not submit authentication forms, call authentication endpoints, send OTPs/SMS, or change settings.
- Explain the distinction only where useful: Styles controls site-wide appearance; block attributes can override the template or visual options for one block, while empty values inherit site-wide settings. Authentication/security behavior remains controlled by plugin settings.

## Tests

- PHPUnit verifies that the identifiers displayed in the guide match the actual block metadata and registered shortcode.
- Jest verifies the guide pages, exact identifiers, copy interaction, accessible feedback, and Styles callback.
- Playwright verifies guide navigation, visible block instructions, shortcode copy, Styles navigation, RTL/responsive presentation where applicable, and absence of authentication requests.
- Existing M18.1/M18.2 tests for first-run behavior and inert preview must continue to pass.
