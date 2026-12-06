# Commit message convention

This repository uses [Conventional Commits](https://www.conventionalcommits.org/) for all new commits. The `.gitmessage` file provides a local commit-message template.

## Format

`<type>(<optional-scope>): <imperative summary>`

Use a lowercase type and scope. Keep the summary concise, imperative, and free of a trailing period.

## Types

- `feat`: user-facing functionality.
- `fix`: a bug fix.
- `refactor`: an internal change without behavior change.
- `test`: tests or test infrastructure.
- `docs`: documentation-only changes.
- `style`: formatting or code-style changes without behavior change.
- `perf`: performance improvements.
- `build`: build tooling or dependency configuration.
- `ci`: continuous-integration configuration.
- `chore`: maintenance that does not fit another type.
- `revert`: revert a previous commit.

## Examples

```text
feat(provider): send OTP through MeliPayamak
fix(auth): remove challenge after failed delivery
test(provider): cover direct OTP response handling
docs(api): document provider delivery configuration
ci: run provider integration tests
```

## Breaking changes

Append `!` after the type or scope and include a `BREAKING CHANGE:` footer when a change is not backward-compatible.

## Configure the template

Run this once in your local repository:

```sh
git config commit.template .gitmessage
```

## Commit hygiene

- Make each commit represent one coherent change.
- Do not include credentials, tokens, phone numbers, OTP values, or customer data in commit messages.
- Reference issue numbers in the commit body when useful; do not put milestone names or progress commentary in product-facing UI.
- Prefer a focused commit over a broad catch-all commit.
