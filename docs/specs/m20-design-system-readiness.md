# M20 — AI design-system readiness and delivery plan

Status: preparation and implementation of M20.2 (#113) and M20.3 (#114) complete and independently reviewed; M20.5 (#116) and M20.6 (#117) implementation and focused checks complete, runtime validation pending; M20.7 (#118) acceptance pending final evidence.
Date: 2026-12-20. Target: `rezaelahidev/OTP-Plugin`. Base: `main` at `bf455b6ef3161a1656d63537e08a38fd36a0c510`.

## Objective and authority

The user requests a separate preparation branch and PR containing AI-readable UI design-system requirements and screenshots from the local UI Kit before milestone implementation. That request authorizes this documentation/reference branch, commit, push and draft PR. It does not record approval of the subsequent implementation specification or authorize merging.

Canonical engineering instructions and Master Orchestrator were accessed directly through GitHub. Selected workflow: `software-project-delivery`, proportionately staged: preparation now, user review before token implementation. Existing audit PR #121 is already merged. This work supplements it rather than claiming M20.1–M20.7 complete.

On 2026-12-20, the user approved implementation of #113 and #114 against `docs/specs/ui-kit-token-integration.md` and each issue's acceptance criteria, including code changes and repository-configured checks. Historically, that approval excluded #116, #117, and #118 and did not authorize Git writes or remote operations.

The user's latest explicit approval on 2026-12-20 supersedes the earlier issue-exclusion for #116, #117, and #118: all three issues are now within the approved milestone scope. This approval is reconciled against their issue bodies above. It does not make implementation or acceptance complete, and it does not authorize Git writes or remote operations.

## Requirements and acceptance

| ID | Requirement | Acceptance evidence |
|---|---|---|
| DS-001 | One discoverable product-specific reading path for Codex; canonical team and kit remain authoritative | `AGENTS.md` links to `docs/design-system/README.md`; no copied agent system |
| DS-002 | Capture actual kit examples for existing OTP element families and available variations | Reference gallery and manifest: sections, states, five viewport widths, hashes and source path |
| DS-003 | Reference screenshots originate from the requested UI-kit `index.html` and live inside OTP-Plugin | Manifest sourceEntry and committed PNG paths |
| DS-004 | Record gaps and native controls; never invent tokens/components | Coverage obligations and reference limitations |
| DS-005 | Preserve milestone scope: existing admin/editor layout and behavior; exclude authentication UI and preview | Entry-point constraints and phased issue plan |
| DS-006 | Verify preparation output in a browser and independently review actual diff | Chromium capture evidence, visual inspection, independent review report |
| DS-007 | Publish preparation on its own branch and draft PR targeting main | Delivery record/PR link; no merge |

## Issue order and ownership

| Phase | Issue | Work and completion evidence |
|---|---|---|
| Preparation | This PR; relates to #112/#118 | Reading path, reference gallery, provenance, coverage protocol; does not close either issue |
| Audit reconciliation | #112 | Revalidate earlier audit against current source; enumerate every selector/property/state, portals and builder-native exceptions; capture actual plugin baselines separately |
| Token consumption | #113 | Approved minimal generated snapshot, pinned source provenance, scoped aliases, deterministic regeneration; independent distribution/loading check |
| Admin alignment | #114 | Map existing admin element tokens including cards/buttons/fields/notices/logs/dialogs, retain layout and behavior; before/after comparisons |
| Builder alignment | #116 | **Implementation and focused checks complete; runtime validation pending.** Plugin-owned Gutenberg/Elementor labels and help text use scoped UI Kit tokens; native controls, saved settings, layouts and frontend authentication UI remain unchanged |
| Compatibility | #117 | **Implementation and focused checks complete; runtime validation pending.** Source changes preserve host focus/control behavior and introduce no RTL/LTR or responsive layout rules; runtime contrast, keyboard, localization and overflow checks remain unverified |
| Final acceptance | #118 | **Acceptance pending runtime evidence and final review.** Reconcile every in-scope element/style, scope/leakage, admin layout, frontend-authentication exclusion, plugin functionality/public contracts and documentation; never report skipped checks as passing |
| Exclusion | #115 (closed) | Frontend authentication UI remains excluded |

Issue-level reconciliation: source implementation and focused checks for #116 and #117 are complete, but runtime acceptance remains unverified. The Gutenberg e2e test was skipped because `WP_E2E_BLOCK_PAGE_ID` is unset. #118 remains pending runtime evidence and complete acceptance review.

Team: Master Orchestrator coordinates; Product Requirements Analyst/Product Designer perform focused discovery; Specification Steward owns product requirements and traceability; GitHub Project Manager owns authorized delivery operations; independent Code Reviewer examines preparation diff. For implementation add Presentation & View/WordPress engineering, Test Engineer and independent review; add other specialists only when their boundaries require them. No API/messaging behavior is part of preparation.

Canonical skill catalog metadata was inspected. Preparation changes documentation and captured assets only: no engineering skill procedure is activated without a concrete code/behavior trigger. `feature-implementation`, `language-aware-engineering`, `wordpress-engineering-quality`, `clean-code-engineering`, and `test-design` are candidates for the later implementation and must be loaded in full when activated. Architecture/security/API skills are deferred unless their material boundaries are actually changed. Cloud desktop guidance is used for browser evidence.

## Source provenance and limitations

Canonical UI Kit `main`: `d48008a69cdb6a8ff341f9e2ac0a88665e0b17f4`. Requested local checkout HEAD: `bbda235a106d66a0d45719e97b4ddee1450b9e12`; these Git identities differ. Direct GitHub contents checks confirmed byte-identical `index.html`, `AI-HANDOFF.md`, `tokens/tokens.json`, `styles/tokens.css`, and `styles/components.css`; SHA-256 values are in the manifest. The local checkout is the actual capture source. Do not claim its HEAD is canonical main.

Screenshots are reference evidence, not implementation acceptance. The kit's mobile fixed CTA overlays lower content in some section captures; keep this visible and do not adopt it into OTP. The preparation gallery remains reference evidence, not an OTP baseline. M20.2/#113 and M20.3/#114 runtime checks, including admin component alignment and portal viewport checks, are recorded in [verification.md](../design-system/verification.md); no editor alignment or final M20 acceptance is claimed.

## Next gate

