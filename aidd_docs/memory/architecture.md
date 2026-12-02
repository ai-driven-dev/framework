# Architecture

## Stack

- Product: markdown skills, agents, rules and templates under `plugins/`; an LLM interprets them, so there is no runtime.
- `cli/` is the `aidd` binary: Node, TypeScript, ESM, Commander, pnpm. `kanban/` is a private package.
- `.claude-plugin/marketplace.json`, the marketplace catalogue, lists the plugins; release-please owns every version.

## Decisions

- `cli/` and `kanban/` each own a lockfile and install alone. `pnpm-workspace.yaml` lists no `packages:` on purpose: membership would change how their dependencies resolve.
- Knowledge plugins produce artifacts to read; they never write or run application source.
- A launcher runs an external binary, never embeds it: `kanban` broke that and was unwired from the CLI.
- Measurement writes counters to a local JSON Lines sink under the person's profile. Sending them to a destination the person names is a second, separate opt-in.
- The CLI is cut into bounded contexts behind one composition root; architecture tests and Biome hold every import between them.

## Placement

- A capability goes to the plugin that owns its concern; every other plugin delegates to it.

| Plugin | Concern |
| --- | --- |
| `aidd-context` | project knowledge: memory, context files, artifact generators |
| `aidd-pm` | the product backlog: briefs, epics, stories, specs, spikes, defects |
| `aidd-refine` | thinking about the work: brainstorm, challenge, blind spots |
| `aidd-dev` | code: plan, implement, assert, review, test, refactor, debug |
| `aidd-vcs` | version control: commits, pull requests, tags, issues |
| `aidd-orchestrator` | running other skills end to end |
| `aidd-ui` | UI and UX design, beta |
| `aidd-qa` | acceptance QA with video evidence |
| `aidd-telemetry` | token measurement, opt-in |

## Dependencies

- A skill links only inside its own directory, because the tree ships both flat and as a marketplace.
- A bundled script is named in backticks, never linked; `/plugin:folder` appears only in dispatch tables and orchestration references.
- A provider in another plugin is found by its description, and agent work is delegated by responsibility, never by agent name.
- Delegation goes at most two layers deep, with no cycle; a subagent never calls an orchestrator.
- `cli/src/` names `kanban` nowhere, and `kanban/` imports nothing from `cli/`.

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
