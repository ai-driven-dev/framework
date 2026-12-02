# Architecture

## Stack

- Product: markdown skills, agents, rules and templates under `plugins/`, interpreted by an LLM: no runtime.
- `cli/`: Node, TypeScript, ESM, Commander, pnpm. `kanban/` is a private package.
- `.claude-plugin/marketplace.json` lists the plugins; release-please owns every version.

## Config

- No `.env` and no secret in the repository: the CLI reads `AIDD_*` variables, CI reads GitHub secrets.

## Decisions

- `cli/` and `kanban/` each own a lockfile; `pnpm-workspace.yaml` lists no `packages:`, since membership would change how their dependencies resolve.
- A launcher runs an external binary, never embeds it: `kanban` broke that, so it was unwired.
- Measurement stays in a local JSON Lines sink under the person's profile; nothing shipped sends a record off the machine.
- The CLI is cut into bounded contexts: one reason to change each, and a new tool costs one profile plus one line.

## Constraints

- No dates, ticket or run ids in code, comments, tests, CI or docs.
- Duplicated logic or user-facing text is a blocking review finding.
- Between two fixes, take the one that deletes.
- After a scripted edit, read the file back before running anything.
- Report or commit only what output showed.

## Placement

- A capability lives in the plugin owning its concern; the others delegate.

| Plugin | Concern |
| --- | --- |
| `aidd-context` | project knowledge: memory, context, generators |
| `aidd-pm` | the product backlog |
| `aidd-refine` | thinking about the work |
| `aidd-dev` | code, from plan to debug |
| `aidd-vcs` | commits, pull requests, tags, issues |
| `aidd-orchestrator` | running skills end to end |
| `aidd-ui` | UI and UX design, beta |
| `aidd-qa` | acceptance QA, video evidence |
| `aidd-telemetry` | token measurement, opt-in |

## Dependencies

- A skill links only inside its directory: the tree ships flat and as a marketplace.
- A bundled script is named in backticks, never linked; `/plugin:folder` appears only in dispatch tables and orchestration.
- Another plugin's provider is found by description; agent work is delegated by responsibility, never by name.
- Delegation is at most two layers, acyclic; a subagent never calls an orchestrator.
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
