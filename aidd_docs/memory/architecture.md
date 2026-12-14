# Architecture

## Stack

- Product: markdown skills, agents, rules and templates under `plugins/`, interpreted by an LLM, with no runtime.
- `cli/`: Node, TypeScript, ESM, Commander, pnpm. `kanban/` is a private package.

## Config

- No `.env` and no secret in the repository: the CLI reads `AIDD_*` variables, CI reads GitHub secrets.

## Decisions

- Knowledge plugins produce artifacts to read; they never write or run application source.
- `cli/` and `kanban/` each own a lockfile; `pnpm-workspace.yaml` lists no `packages:`, since membership would change how their dependencies resolve.
- A hook returns a verdict and a message case; the host adapter owns the output, and one Stop answer leaves each plugin (`docs/ARCHITECTURE.md`).
- A flow carries a copy of the `14-flow-generate` runtime (`sync.cjs` refreshes it): it refuses an undrawn route, caps loops, and refuses a route while a report a visited phase declares as `into <file>.md` is missing.
- A launcher runs an external binary, never embeds it: `kanban` broke that, so it was unwired.
- Measurement stays on the machine: nothing shipped sends a record anywhere.
- release-please owns every version; `.claude-plugin/marketplace.json` lists the plugins without one.

## Placement

- A capability lives in the plugin owning its concern, per `docs/ARCHITECTURE.md`; the others delegate.

## Dependencies

- `cli/src/` names `kanban` nowhere, and `kanban/` imports nothing from `cli/`.

## Gotchas

- Bundled hooks run `node`: without it on `PATH`, no memory refresh and no task question.

## Flow

```mermaid
flowchart LR
    Manifest["marketplace catalogue"] -->|lists| Plugins["plugins/"]
    Plugins -->|ship| Surfaces["skills, agents, commands, hooks, rules"]
    CLI["cli/ aidd"] -->|reads| Manifest
    CLI -->|installs into| Target["a project's AI tool directory"]
    Tool["AI coding tool"] -->|invokes| Surfaces
```
