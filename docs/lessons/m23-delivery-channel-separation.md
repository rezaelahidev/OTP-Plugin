# M23 — Visitor delivery-channel separation

## Decisions

- Keep the visitor-facing channel (sms or voice) separate from the provider transport. SMS sender modes remain server-side implementation details; voice remains the isolated SOAP operation.
- Keep channel configuration independent and fail closed when a channel is disabled, incomplete, or unavailable. Never silently fall back to another channel.
- Resolve an omitted channel from the configured default only when creating a new challenge. Once created, persist the resolved channel on the challenge and treat it as authoritative for resend.
- Reject a client-supplied resend channel that differs from the stored challenge channel. If the client omits the channel during resend, continue with the stored channel even if the site default has changed.
- Keep selector markup in the shared authentication renderer. Templates and embeds must not duplicate provider or delivery selection logic.
- Use native radio controls for the visitor selector. Native semantics provide keyboard and screen-reader behavior; focus and selected state must remain visible in RTL and reduced-motion contexts.

## Migration and compatibility

- Preserve existing schema-v3 SMS transport selections exactly.
- Migrate the legacy voice sender mode into the voice channel and reset the SMS sender mode to unconfigured.
- Do not enable voice for existing SMS-only installations.
- Active legacy challenges may be backfilled only when a safe channel can be derived. Consume challenges whose delivery channel cannot be established safely.

## Localization and generated assets

- Treat the POT as the extracted source inventory and the Persian PO as the canonical editable catalog.
- Preserve translations and source references when merging newly extracted messages. Do not replace the PO with a newly generated template.
- Regenerate the compiled MO and each source-path-specific Jed JSON catalog from the canonical PO. Verify that every extracted script message has a non-empty PO translation and that generated JSON values match it.
- A translation present only in a generated JSON file is not sufficient: the next catalog generation can discard it if the canonical PO entry or JavaScript source reference is missing.

## Regression strategy

- Test default resolution for both SMS and voice, explicit enabled/disabled values, rejection of provider transport names as visitor channels, challenge persistence, resend binding after a default change, and rejected/indeterminate delivery outcomes.
- Test provider dispatch through fake transports only. Browser tests should intercept REST requests; never send live SMS or voice calls in automated tests.
- Exercise the shared selector across templates and embeds, including single-channel, password-only, RTL, narrow-screen, keyboard, and reduced-motion states.
