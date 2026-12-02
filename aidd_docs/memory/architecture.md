# Architecture

## Stack

- Product: markdown skills, agents, rules and templates under `plugins/`; an LLM interprets them, so there is no runtime.
- `cli/` is the `aidd` binary (Node, TypeScript, pnpm); `kanban/` is a private package.
- `.claude-plugin/marketplace.json` lists the plugins; their versions are release-please's (`deployment.md`).

## Decisions

- `cli/` and `kanban/` each own a lockfile and install alone. `pnpm-workspace.yaml` lists no `packages:` on purpose: membership would change how their dependencies resolve.
- Measurement stays local and records counters, never a price or content: [`internal/decisions/`](internal/decisions/).
- CLI decisions: [`internal/cli/architecture.md`](internal/cli/architecture.md).

## Placement

- A capability goes to the plugin whose concern owns it; every other plugin delegates: [`docs/ARCHITECTURE.md`](../../docs/ARCHITECTURE.md).
- CLI code: [`internal/cli/codebase-map.md`](internal/cli/codebase-map.md), Where to add.

## Dependencies

- A skill links only inside its own directory; the rules that keep plugins independent are in [`docs/ARCHITECTURE.md`](../../docs/ARCHITECTURE.md).
- `cli/src/` names `kanban` nowhere, and `kanban/` imports nothing from `cli/`.
- CLI layers and contexts: [`internal/cli/architecture.md`](internal/cli/architecture.md).

## Flow

```mermaid
flowchart LR
    Manifest[".claude-plugin/marketplace.json"] -->|lists| Plugins["plugins/"]
    Plugins -->|ship| Surfaces["skills, agents, commands, hooks, rules"]
    CLI["cli/ aidd"] -->|reads| Manifest
    CLI -->|installs into| Target["a project's AI tool directory"]
    Tool["AI coding tool"] -->|invokes| Surfaces
```
