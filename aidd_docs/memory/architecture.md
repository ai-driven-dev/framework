# Architecture

## Stack

- Product: markdown skills, agents, rules and templates under `plugins/`; an LLM interprets them, so there is no runtime.
- `cli/` is the `aidd` binary (Node, TypeScript, pnpm); `kanban/` is a private package.
- `.claude-plugin/marketplace.json`, the marketplace catalogue, lists the plugins; their versions are release-please's (`deployment.md`).

## Decisions

- `cli/` and `kanban/` each own a lockfile and install alone. `pnpm-workspace.yaml` lists no `packages:` on purpose: membership would change how their dependencies resolve.
- Measurement records counters, never a price or content, into a local sink; it may reach a destination the person names, as a separate opt-in: [`internal/decisions/`](internal/decisions/).
- Knowledge plugins produce artifacts to read; they never write or run application source.
- A launcher runs an external binary, never embeds it: `kanban` broke that and was unwired from the CLI.
- CLI decisions: [`internal/cli/architecture.md`](internal/cli/architecture.md).

## Placement

- The concern decides placement: a capability goes to the plugin that owns it, and every other plugin delegates: [`docs/ARCHITECTURE.md`](../../docs/ARCHITECTURE.md).
- CLI code: [`internal/cli/codebase-map.md`](internal/cli/codebase-map.md), Where to add.

## Dependencies

- A skill links only inside its own directory, because the tree ships both flat and as a marketplace; the rules that keep plugins independent are in [`docs/ARCHITECTURE.md`](../../docs/ARCHITECTURE.md).
- `cli/src/` names `kanban` nowhere, and `kanban/` imports nothing from `cli/`.
- CLI layers and contexts: [`internal/cli/architecture.md`](internal/cli/architecture.md).

## Gotchas

- Bundled hooks run `node`: with none on `PATH`, there is no memory refresh and no task question.

## Flow

```mermaid
flowchart LR
    Manifest["marketplace catalogue"] -->|lists| Plugins["plugins/"]
    Plugins -->|ship| Surfaces["skills, agents, commands, hooks, rules"]
    CLI["cli/ aidd"] -->|reads| Manifest
    CLI -->|installs into| Target["a project's AI tool directory"]
    Tool["AI coding tool"] -->|invokes| Surfaces
```
