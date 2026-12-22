# OTP-Plugin Agent Guide

This repository is a consumer of the shared Melipayamak engineering team and UI design system. Use the canonical sources below; do not copy their full instructions into this repository.

## Canonical sources

- **Engineering team, workflows, skills, governance:** [`rezaelahidev/melipayamak-agents`](https://github.com/rezaelahidev/melipayamak-agents) (a separate, peer repository; never vendor or copy it into this product).
  - For every substantive task, directly activate its Master Orchestrator by reading the external repository's `AGENTS.md` and `agents/master-orchestrator.md`; let that team select the workflow, specialists, and active skills.
  - Select the smallest task team and only the active skills whose triggers match the task. Do not load every agent, skill, workflow, or governance document by default.
- **UI design system (single source of truth):** [`rezaelahidev/melipayamak-ui-kit`](https://github.com/rezaelahidev/melipayamak-ui-kit).
  - `AI-HANDOFF.md`: implementation contract and acceptance guidance.
  - `tokens/tokens.json` and `styles/tokens.css`: canonical design tokens.
  - `index.html` and `styles/components.css`: component patterns and examples.
  - `SOURCE-MAP.md`: provenance and source details.

## Mandatory delegation to the shared engineering team

This repository is the product being changed; `melipayamak-agents` is the separate engineering team that must perform and coordinate substantive work.

1. Address the [Melipayamak Agents repository](https://github.com/rezaelahidev/melipayamak-agents) directly. Start with its `AGENTS.md` and `agents/master-orchestrator.md`; do not treat a sibling path, copied agent directory, or local instructions as a replacement for the canonical repository.
2. Let the Master Orchestrator select the appropriate workflow and specialist team, including discovery/specification, WordPress engineering, architecture, security, testing, and independent review as the task requires.
3. Codex, Claude Code, and GitHub Copilot are supported execution providers, not substitutes for the shared team or its governance. Apply the team's provider-specific entry points when available.
4. If the team repository cannot be accessed or its required instructions cannot be loaded, report the blocker. Do not claim that the team was invoked, and do not silently bypass its workflow.
5. Keep all OTP-Plugin implementation, tests, specifications, lessons, and product documentation in this repository. Do not modify the separate agents repository or UI kit unless the user explicitly authorizes that repository as a target.

The UI kit is independently maintained at [`rezaelahidev/melipayamak-ui-kit`](https://github.com/rezaelahidev/melipayamak-ui-kit). If the canonical repository cannot be accessed, report that and do not silently substitute a copied or guessed design system.

## Context and skill selection

1. Read this file, then inspect the relevant entry points, implementation, tests, and current Git diff. Read only the spec or docs that directly govern the requested behavior.
2. For substantive work, let the Master Orchestrator classify the task and select a proportionate workflow and specialist team, following the shared repository's governance and approval boundaries.
3. Use skills by task, not by default as a bundle:
   - Feature/change: `feature-implementation`; use `language-aware-engineering` and `wordpress-engineering-quality` for applicable code changes.
   - Defect: `bug-investigation`.
   - External SMS/API behavior: `api-integration`.
   - Authentication, authorization, personal data, secrets, or trust-boundary changes: `secure-code-review`.
   - Meaningful test planning: `test-design`.
   - Material subsystem or boundary changes: `architecture-quality`.
   - Non-trivial implementation/refactoring: `clean-code-engineering`.
4. Skills may refer to other skills; load those only when the current task meets their stated trigger. Avoid duplicate procedures when one selected skill already incorporates another.
5. Keep handoffs focused: objective, relevant paths, observed behavior, constraints, acceptance criteria, and applicable checks. Do not paste whole documentation sets or unrelated conversation history.

## Codebase graph (Graphify)

- For cross-file navigation, prefer a focused `graphify query "<question>"` or a symbol lookup (`def`, `callers`, `callees`, `chain`, `importers`, `tests`, `outline`) over broad source reads. For a localized change, inspect its source directly.
- Verify graph findings in the referenced source/spec/test before editing. The graph is a code-only AST index, can lag the working tree, and does not index this external UI kit.
- Keep queries focused; `.graphifyrc` sets a 1,500-token budget and depth 2. Read `graphify-out/GRAPH_REPORT.md` only for broad architecture orientation.
- If `graphify-out/graph.json` is missing, refresh with the commands in `docs/graphify.md`. If the CLI is unavailable, use targeted `rg` and file reads.
- Graphify's code indexing is local and deterministic. Do not enable semantic processing of documents/media for routine code navigation.

## UI design system rules

- For visual or interaction changes, inspect `AI-HANDOFF.md` and the relevant token/component examples in the UI kit before designing or editing.
- The UI kit is the authority for brand tokens and patterns. Do not introduce competing colors, typography, spacing, radii, shadows, or responsive rules. When a plugin/admin constraint requires an adaptation or the kit has no matching pattern, explain the gap and use the closest compatible pattern; do not silently redefine the system.
- Preserve the kit's Persian/RTL conventions wherever applicable, while respecting the actual plugin surface and accessibility requirements.
- Do not duplicate the kit's full token catalog or component styles in agent instructions. Reference the canonical files above.

## OTP-Plugin UI design-system implementation guide

- After PR #141, read [`docs/design-system/ui-kit-implementation-guide.md`](docs/design-system/ui-kit-implementation-guide.md) before any admin/editor visual or CSS change. It maps the actual token generator, scoped distribution, asset order, editor boundaries, brand assets, and verification workflow.
- Apply [`docs/lessons/ui-kit-design-system.md`](docs/lessons/ui-kit-design-system.md) as a cross-task lesson set. These are implementation constraints, not a second design system.
- Keep `melipayamak-ui-kit` canonical and read-only; do not copy its global component stylesheet into OTP-Plugin. Frontend authentication form styling remains a separate surface and is not implicitly in scope when aligning admin/editor UI.

## Project-specific pointers

- Runtime entry: `otp-plugin.php`; PHP implementation: `includes/`.
- Admin UI: `src/admin/`; styles: `assets/css/`.
- Existing design and behavior specs: `docs/specs/` (open only the relevant spec).
- Tests: `tests/`; JS/build/lint/typecheck commands: `package.json`; PHP tooling: `composer.json`.
- Prefer focused checks for the changed area. Run broader suites only when scope or risk warrants them, and report exact commands and observed results.
- Generated build and localization artifacts may be maintained by project scripts. Inspect repository guidance and the relevant script before editing generated outputs directly.
