# Graphify for OTP-Plugin

Graphify provides a local code graph so agents can query cross-file relationships without loading broad source trees. It is an index, not an authority: verify answers in source and tests, and refresh after code changes or branch switches.

## Setup

The official `graphifyy` CLI is installed for this workspace. It is available at `~/.local/bin/graphify`; ensure `~/.local/bin` is on `PATH` in future shells. For a fresh machine, prerequisites are Python 3.11.5–3.14 and `uv` (or `pipx`):

```bash
uv tool install graphifyy
```

Codex's project installer could not write to this workspace's read-only `.codex/` directory. Query-first guidance is in the root `AGENTS.md`, so use the CLI directly. No hook or Codex skill was installed.

Build the local code-only graph without API/model calls or HTML visualization:

```bash
graphify extract . --code-only --no-cluster --out .
graphify cluster-only . --no-viz --no-label
```

This generates `graphify-out/graph.json` and `graphify-out/GRAPH_REPORT.md`, and avoids the HTML visualization. The root `.graphifyrc` bounds query output. `.graphifyignore` excludes generated, vendored, and localization artifacts. Code-only mode excludes docs and specs from the graph; use those sources directly when task requirements need them.

## Everyday use

- Ask focused questions with `graphify query "How does OTP delivery reach the provider transport?"`.
- For direct lookups, use `graphify def`, `graphify callers`, `graphify callees`, `graphify chain`, `graphify importers`, and `graphify tests`.
- After code changes, pulls, or branch switches, refresh with `graphify update .`.
- Query output can be shared as team context by committing `graphify-out/graph.json` and `graphify-out/GRAPH_REPORT.md`. Rebuild/update them when relevant code changes. Do not commit generated visualization HTML for this workflow.
- Do not use graph results as proof of behavior: inspect the referenced source/spec/test, especially for security-sensitive changes and current uncommitted edits.

Graphify's code indexing is local and does not require an LLM. Semantic extraction for documents or media is optional and may use a configured model/API; leave it off for this code-focused setup.

## References

- [Graphify repository and official install instructions](https://github.com/Graphify-Labs/graphify)
- [Graphify CLI and query documentation](https://docs.graphify.com/)
