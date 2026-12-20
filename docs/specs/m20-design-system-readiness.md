# M20 — AI design-system readiness and delivery plan

Status: preparation deliverable; token implementation specification pending user review.
Date: 2026-12-20. Target: `rezaelahidev/OTP-Plugin`. Base: `main` at `bf455b6ef3161a1656d63537e08a38fd36a0c510`.

## Objective and authority

The user requests a separate preparation branch and PR containing AI-readable UI design-system requirements and screenshots from the local UI Kit before milestone implementation. That request authorizes this documentation/reference branch, commit, push and draft PR. It does not record approval of the subsequent implementation specification or authorize merging.

Canonical engineering instructions and Master Orchestrator were accessed directly through GitHub. Selected workflow: `software-project-delivery`, proportionately staged: preparation now, user review before token implementation. Existing audit PR #121 is already merged. This work supplements it rather than claiming M20.1–M20.7 complete.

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
| Builder alignment | #116 | Inventory Gutenberg/Elementor controls; align only plugin-owned editor surfaces; preserve host controls, saved settings and auth previews |
| Compatibility | #117 | Focus, contrast, long translations, Persian RTL/English LTR, clipping/overflow at five kit widths; document pre-existing issues |
| Final acceptance | #118 | Reconcile every element/property/state as aligned or justified exception, scope/leakage checks, functional regression and accurate skipped-check report |
| Exclusion | #115 (closed) | Frontend authentication UI remains excluded |

Team: Master Orchestrator coordinates; Product Requirements Analyst/Product Designer perform focused discovery; Specification Steward owns product requirements and traceability; GitHub Project Manager owns authorized delivery operations; independent Code Reviewer examines preparation diff. For implementation add Presentation & View/WordPress engineering, Test Engineer and independent review; add other specialists only when their boundaries require them. No API/messaging behavior is part of preparation.

Canonical skill catalog metadata was inspected. Preparation changes documentation and captured assets only: no engineering skill procedure is activated without a concrete code/behavior trigger. `feature-implementation`, `language-aware-engineering`, `wordpress-engineering-quality`, `clean-code-engineering`, and `test-design` are candidates for the later implementation and must be loaded in full when activated. Architecture/security/API skills are deferred unless their material boundaries are actually changed. Cloud desktop guidance is used for browser evidence.

## Source provenance and limitations

Canonical UI Kit `main`: `d48008a69cdb6a8ff341f9e2ac0a88665e0b17f4`. Requested local checkout HEAD: `bbda235a106d66a0d45719e97b4ddee1450b9e12`; these Git identities differ. Direct GitHub contents checks confirmed byte-identical `index.html`, `AI-HANDOFF.md`, `tokens/tokens.json`, `styles/tokens.css`, and `styles/components.css`; SHA-256 values are in the manifest. The local checkout is the actual capture source. Do not claim its HEAD is canonical main.

Screenshots are reference evidence, not implementation acceptance. The kit's mobile fixed CTA overlays lower content in some section captures; keep this visible and do not adopt it into OTP. Current plugin browser baselines and runtime checks remain outstanding. No runtime source, build, localization, dependency, team repository or UI Kit file is changed by preparation.

## Next gate

Review this specification and the reference PR before implementation. The shared [software delivery workflow](https://github.com/rezaelahidev/melipayamak-agents/blob/main/workflows/software-project-delivery.md) states: “The user explicitly approves the specification before implementation.” Approval of this preparation request has not been recorded as approval of the later token changes.
