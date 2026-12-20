# UI Kit reference gallery

These images were captured from the requested local UI Kit `index.html`, never from OTP-Plugin. See [manifest.json](manifest.json) for source hashes, canonical/local revisions, Chromium version, viewport, state and image hashes. Capture date: 2026-12-20. Browser fonts finished loading; no JavaScript page errors were observed.

## Element families

- Foundations: palette, type hierarchy, spacing examples.
- Buttons: primary, orange, blue, dark, outline, text and small; default, hover and keyboard focus.
- Forms: text/tel/email/select/textarea/checkbox, labels, help and validation; default and focused input.
- Cards: icon/media/help cards, chips, default and hover elevation.
- Tables: header/body, positive/negative states and narrow scroll container.
- Navigation: active/inactive tabs, code text, open/closed accordion, success/warning/danger alerts and pagination.

The pagination and accordion examples are contextual references: do not introduce numbered pagination or disclosures absent from the plugin. No modal, tooltip, switch, Jalali date picker, spinner or disabled-state example exists in this page. Literal component colors/shadows without a canonical token remain gaps. The kit's mobile fixed CTA can overlap captured lower content; screenshots retain the actual page behavior and do not prescribe a plugin layout.

## Captures

| Family/state | 1440 | 1280 | 768 | 390 | 360 |
|---|---|---|---|---|---|
| foundations | [1440](foundations-1440.png) | [1280](foundations-1280.png) | [768](foundations-768.png) | [390](foundations-390.png) | [360](foundations-360.png) |
| buttons | [1440](buttons-1440.png) | [1280](buttons-1280.png) | [768](buttons-768.png) | [390](buttons-390.png) | [360](buttons-360.png) |
| forms | [1440](forms-1440.png) | [1280](forms-1280.png) | [768](forms-768.png) | [390](forms-390.png) | [360](forms-360.png) |
| cards | [1440](cards-1440.png) | [1280](cards-1280.png) | [768](cards-768.png) | [390](cards-390.png) | [360](cards-360.png) |
| tables | [1440](tables-1440.png) | [1280](tables-1280.png) | [768](tables-768.png) | [390](tables-390.png) | [360](tables-360.png) |
| navigation | [1440](navigation-1440.png) | [1280](navigation-1280.png) | [768](navigation-768.png) | [390](navigation-390.png) | [360](navigation-360.png) |

Interaction references at 1440px: [primary hover](primary-hover-1440.png), [outline hover](outline-hover-1440.png), [card hover](card-hover-1440.png), [keyboard focus](buttons-focus-1440.png), [input focus](forms-focus-1440.png).

![Button variants from the UI Kit](buttons-1440.png)

![Card variants from the UI Kit](cards-1440.png)

## Reproduction

Use the installed `@playwright/test` Chromium, a file URL to the recorded local `index.html`, device scale 1, reduced motion, viewport heights 1000 and the five widths above. Await `document.fonts.ready`; scroll each section into view and capture its section locator without altering the DOM or styles. For hover, target the primary/outline button or first card and let the transition finish; capture the containing section so external shadows remain visible. For keyboard focus, tab to the primary button; for input focus, focus the first text field. Update provenance and image hashes when regenerating. No kit source or font asset is copied into OTP.
