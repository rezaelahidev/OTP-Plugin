# Authentication templates

## Purpose

M11.6 adds four original presentation variations over the single M11.5 authentication form renderer and M11.4 REST/service contract. Template selection is read from the validated `login_register.template_id` setting.

## Template identifiers

| Identifier | Visual direction |
| --- | --- |
| `basic` | Neutral, accessible card with a restrained blue accent. This is the safe default and fallback. |
| `digikala` | Commerce-oriented layout with crisp surfaces and a warm red accent. No third-party assets or proprietary marks are used. |
| `snapp` | Friendly, centered layout with a fresh green palette and rounded controls. |
| `tapsi` | High-contrast dark layout with a warm amber accent. |

The templates are implemented as isolated root modifier classes in `assets/css/authentication-form.css`. They do not duplicate form markup, add authentication endpoints, or implement authentication policy.

## Shared behavior and accessibility

All variations reuse the same server-rendered fields, custom-field validation contract, OTP/password JavaScript, REST endpoints, status region, labels, focus handling, and keyboard-operable controls. The root direction follows WordPress RTL state. Styles are scoped beneath `.mp-otp-auth` and use responsive layout rules.

The existing Styles settings control whether the default text brand and copyright line are displayed. M11.7 adds administrator-editable branding and template selection controls. An unknown template identifier safely falls back to Basic.

## Asset and security boundaries

No external images, remote fonts, copied logos, or third-party site assets are loaded. Template identifiers are allowlisted before becoming CSS classes. User-configured labels and field choices continue to be escaped by the shared renderer.


## Persian and mixed-direction input behavior (M12.3)

The form root follows the active WordPress locale direction. Values whose reading order is inherently left-to-right are explicitly isolated from the surrounding RTL presentation:

- Phone numbers, OTP codes, and passwords use `dir="ltr"`.
- Registration email and phone fields use `dir="ltr"`.
- Free-form registration text and select values use `dir="auto"` so Persian and Latin content can determine its own direction.
- Labels, hints, validation feedback, and status announcements continue to inherit the form's locale direction.

This is presentation-only. It does not normalize, rewrite, localize, or otherwise change phone values, passwords, email addresses, OTP values, REST payloads, or server-side validation.

M12.3 regression coverage includes all four shared-renderer template variants, shortcode/block renderer parity, LTR/RTL root direction, keyboard tab navigation, accessible status/error announcements, responsive CSS, and a browser test that injects Persian script-translation values and exercises the RTL authentication flow. Automated tests use synthetic values and mocked REST responses; they do not send SMS or contact a provider.
