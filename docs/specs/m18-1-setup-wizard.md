# M18.1 — First-Run Setup Wizard Foundation

## Status
Implementation specification for issue #87.

## Goal
Offer a resumable, administrator-only guided setup to a genuinely fresh OTP-Plugin installation. This issue establishes lifecycle, state persistence, step navigation, and shared UI contracts. Provider, authentication, and appearance configuration are implemented by M18.2–M18.4.

## User journey
1. Plugin activation initializes onboarding state only when the plugin settings option does not yet exist.
2. An administrator sees a non-blocking WordPress admin notice linking to the plugin's setup guide. The link opens the wizard through an explicit setup query flag; routine visits to settings are never blocked. A persistent Setup guide action also allows deliberate restart/revisit.
3. The wizard presents the shared step sequence: Welcome → SMS Provider → Authentication → Appearance → Review & Finish.
4. Back/Continue navigation persists the current step and completed-step markers through an authenticated REST endpoint.
5. Save and exit closes the current view but leaves onboarding in_progress, so the administrator resumes at the same step on the next visit.
6. Skip changes status to skipped, suppressing automatic re-entry. The persistent Setup guide action deliberately restarts onboarding from Welcome.
7. Finish changes status to completed and suppresses automatic re-entry. In M18.1 this completes only the guide foundation, not the plugin's actual provider/authentication/appearance configuration; later M18 issues replace the placeholders. The Setup guide action can deliberately restart it.

## State contract
Persist onboarding separately from melipayamak_otp_settings in the non-autoloaded option melipayamak_otp_setup_wizard.

| Field | Contract |
|---|---|
| status | in_progress, skipped, or completed |
| current_step | welcome, provider, authentication, appearance, or review |
| completed_steps | Unique supported step IDs only |
| updated_at | Unix timestamp |

The public state contains no credentials, provider secrets, or business settings. State reads normalize invalid persisted values. State writes accept only the documented fields and enumerated values.

## Lifecycle and compatibility
- Register the onboarding activation callback before the existing settings activation callback. This lets activation distinguish a fresh install (settings option absent) from an existing install (settings option present).
- Existing installations are marked skipped when they activate/re-activate after this feature is installed; existing settings remain untouched.
- An installation updated while already active has no onboarding option and safely defaults to skipped; it is not misclassified as a fresh install.
- Activation never overwrites an existing onboarding state.
- The wizard never resets or writes the business settings option in this foundation issue.

## Security
- REST route: /wp-json/melipayamak-otp/v1/setup-wizard.
- Both read and write operations require manage_options and a valid WordPress REST cookie nonce.
- Validate status, step IDs, and completed-step values against allowlists.
- Use same-origin requests with the REST nonce; do not put state in query parameters or browser storage.
- The wizard contract intentionally excludes credential fields. Later steps must keep credentials in the existing protected settings/credential save flow.

## Presentation and design system
- Shared design source: rezaelahidev/melipayamak-ui-kit.
- Follow AI-HANDOFF.md, styles/tokens.css, styles/components.css, and tokens/tokens.json.
- Reuse the existing OTP admin shell and its tokenized brand palette, spacing, typography, focus treatment, and responsive patterns. The wizard card uses the shared MeliPayamak white-card treatment, restrained radius/shadow, green primary action, and neutral canvas.
- Keep styles namespaced to wizard-specific classes and enqueue them only with the OTP admin assets. WordPress Modal renders through a portal outside the admin app root, so selectors must not depend on an #otp-plugin-admin-app ancestor. Do not edit the UI Kit or leak styles into unrelated WordPress screens.
- Preserve Persian translations, locale-aware RTL/LTR direction, keyboard focus management, semantic step navigation, and reduced-motion behavior.
- Do not copy UI Kit font files; continue using the plugin's existing font assets and license constraints.

## Verification matrix
| Area | Required coverage |
|---|---|
| Lifecycle | Fresh activation starts; existing settings remain unchanged; reactivation does not overwrite state |
| Persistence | Current step and completed steps survive reload; save-and-exit resumes |
| Status | Skip suppresses automatic entry; complete suppresses automatic entry; deliberate restart works |
| Security | Unauthorized and invalid-nonce requests are rejected; unsupported values are rejected |
| UI | Step order, boundaries, progress, keyboard navigation, focus, RTL/LTR, responsive layout, and reduced motion |
| Regression | Existing admin settings and settings persistence remain unchanged |

Automated tests must not send live SMS. Run all repository CI gates defined in .github/workflows/ci.yml; report exact results and do not claim unexecuted local checks passed.
