# Architecture

CLI internals: [`internal/cli/architecture.md`](internal/cli/architecture.md). Plugin taxonomy: [`docs/ARCHITECTURE.md`](../../docs/ARCHITECTURE.md).

## Stack

| Part | What |
| --- | --- |
| Product | markdown skills, agents, rules and templates; an LLM interprets them, no runtime |
| Manifest | `.claude-plugin/marketplace.json`; plugin versions are release-please's (`deployment.md`) |

## Key decisions

| Decision | Why |
| --- | --- |
| Knowledge and execution separated | a knowledge plugin produces artifacts to read; it never writes or runs application source |
| Recipe skills discover providers at runtime | by description; only agent permission lists and orchestration references name a provider |
| A launcher runs an external binary, never embeds it | `kanban` broke that and was unwired |

## Gotchas

- Off the curated install path: `aidd-ui` (beta), `aidd-telemetry` (beta, opt-in), `aidd-qa` (unproven outside this repository).
- Bundled hooks run Node: without `node` on `PATH`, no memory refresh and no task question.
