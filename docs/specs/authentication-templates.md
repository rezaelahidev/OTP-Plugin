# Authentication templates

## Purpose

M11.6 introduced four original presentation variations over the single M11.5 authentication form renderer and M11.4 REST/service contract. M15.5 adds an Occasion-based fifth variation without changing the shared authentication contract. Template selection is read from the validated `login_register.template_id` setting.

## Template identifiers

| Identifier | Visual direction |
| --- | --- |
| `basic` | Neutral, accessible card with a restrained blue accent. This is the safe default and fallback. |
| `digikala` | Commerce-oriented layout with crisp surfaces and a warm red accent. No third-party assets or proprietary marks are used. |
| `snapp` | Friendly, centered layout with a fresh green palette and rounded controls. |
| `tapsi` | High-contrast dark layout with a warm amber accent. |
| `occasion` | Customizable seasonal presentation; the initial and default occasion is Yalda, using pomegranate-inspired accents, warm neutral surfaces, decorative shapes, and restrained motion. |

The templates are implemented as isolated root modifier classes in `assets/css/authentication-form.css`. The Occasion-based template uses `.mp-otp-auth--template-occasion` and decorative markup that is hidden from assistive technology and cannot intercept pointer interaction. Its initial Yalda visual treatment is presentation-only; the current template selector does not add a separate occasion catalogue. Templates do not duplicate form markup, add authentication endpoints, or implement authentication policy.

## Shared behavior and accessibility

All variations reuse the same server-rendered fields, custom-field validation contract, OTP/password JavaScript, REST endpoints, status region, labels, focus handling, and keyboard-operable controls. The root direction follows WordPress RTL state. Styles are scoped beneath `.mp-otp-auth` and use responsive layout rules.

The Styles settings control whether the logo and copyright line are displayed. A valid administrator-selected Media Library image remains the preferred logo; when none is available, the renderer uses the bundled `assets/img/logo.svg`. The Occasion-based template is selectable in both the site-wide Styles panel and the block inspector. Basic remains the default and safe fallback. M11.7 adds administrator-editable branding and template selection controls. An unknown template identifier safely falls back to Basic.

## Asset and security boundaries

No external images, remote fonts, copied logos, or third-party site assets are loaded. The bundled MeliPayamak SVG is used for default branding; administrator-selected Media Library logos remain supported. Yalda decorative shapes are drawn with scoped CSS and do not require remote assets. Template identifiers are allowlisted before becoming CSS classes. User-configured labels and field choices continue to be escaped by the shared renderer.


## Persian and mixed-direction input behavior (M12.3)

The form root follows the active WordPress locale direction. Values whose reading order is inherently left-to-right are explicitly isolated from the surrounding RTL presentation:

- Phone numbers, OTP codes, and passwords use `dir="ltr"`.
- Registration email and phone fields use `dir="ltr"`.
- Free-form registration text and select values use `dir="auto"` so Persian and Latin content can determine its own direction.
- Labels, hints, validation feedback, and status announcements continue to inherit the form's locale direction.

This is presentation-only. It does not normalize, rewrite, localize, or otherwise change phone values, passwords, email addresses, OTP values, REST payloads, or server-side validation.

M12.3 regression coverage includes the original four shared-renderer template variants, shortcode/block renderer parity, LTR/RTL root direction, keyboard tab navigation, accessible status/error announcements, responsive CSS, and a browser test that injects Persian script-translation values and exercises the RTL authentication flow. M15.5 extends template coverage to the Occasion/Yalda variant, bundled SVG fallback, reduced-motion handling, and decorative interaction safety. Automated tests use synthetic values and mocked REST responses; they do not send SMS or contact a provider.

## Shared two-step authentication presentation (M15.5)

All available visual templates (Basic, Digikala, Snapp, Tapsi, and Occasion/Yalda) render the same phone-entry and OTP-verification flow. The phone state presents a mobile-number instruction, full-width input and send-code action, and terms notice. The OTP state presents code-sent feedback, individually focusable digit cells, the destination number, change-number action, expiry countdown, resend cooldown, and a full-width verify action.

The OTP cell count follows the validated 4–8 digit site setting. Expiry and resend countdowns use the accepted challenge response's `expires_in` and `resend_after` values respectively. Digit cells normalize Persian/Arabic numerals, support complete-code paste and keyboard navigation, and synchronize to the existing canonical `code` field. Changing the number clears the challenge and timers and returns focus to phone entry. These behaviors are shared and cannot vary by template. All states preserve existing OTP/password modes, registration policy, REST payloads, and server-side security controls.

Non-verification text-entry controls use their associated label as an in-field prompt while empty, then float that label above the control on focus or whenever it contains a value. This applies to the phone field, password field, and text/email/phone registration fields; select and checkbox controls retain their conventional labels. Phone values remain right-aligned with LTR digit direction in RTL layouts. The OTP verification label and segmented digit cells are deliberately excluded from floating-label styling.

## First-use guide preview (M18.2)

The first-use guide includes a non-interactive preview of the Basic template as the baseline example. The preview is not another frontend renderer and does not replace the live template markup or styles. It mirrors only the relevant visible contract: neutral card surface, restrained blue accent, phone entry, configured verification state, and the renderer's unified-versus-separate registration presentation. It derives registration enablement, custom-field separation, verification mode, and OTP digit count from the normalized settings bootstrap. It uses masked synthetic values, has no form controls or authentication requests, and must respect reduced-motion preferences. The preview remains Basic even when another site-wide template is selected; the actual frontend continues to use the administrator's selected template.
