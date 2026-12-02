# Project Brief

## Purpose

- A marketplace of plugins carrying fixed SDLC workflows for AI coding tools: Claude Code, Cursor, GitHub Copilot, OpenCode, Kilo Code, Codex, Antigravity CLI, Kiro and Kimi Code CLI.
- `aidd`, published as `@ai-driven-dev/cli`, installs them into each tool's own layout.
- Without it, an assistant rediscovers the project every session; memory plus workflows written once as tool-agnostic markdown, translated per tool, make one request produce comparable work twice.

## Users

- Engineering teams working daily with an AI assistant who want repeatable output.
- Contributors: Public files issues and pull requests; a Member, Core Team or Certified, votes and validates issues; a Maintainer approves, merges and blocks changes.

## Main journey

1. `aidd setup --ide <ids>` installs the framework for those tools, `--global` machine-wide.
2. `aidd marketplace add` registers a marketplace; `aidd plugin install` adds its plugins.
3. `aidd doctor` reports drift; `aidd sync` repairs it; `aidd clean` removes what was installed.

## Domain language

| Term | Meaning |
| --- | --- |
| Plugin | skills, agents, commands, hooks and rules around one concern |
| Marketplace | a plugin catalogue, registered per project or machine |
| Concern | what a plugin owns, deciding where a capability lives |
| Skill | `SKILL.md`, a router to its actions |
| Host | an AI tool whose CLI registers plugins |
| Manifest | `.aidd/manifest.json`, what a project has installed |
| Usage record | one billed model call, attributed to a declared task |
| Promote | merging `next` into `main`, which opens a release |

## Key features

| Feature | Entry |
| --- | --- |
| Build a target-native plugin tree | `aidd translate` |
| Count token consumption locally | `aidd telemetry`, `aidd-telemetry:00-init`, `aidd-telemetry:01-usage` |
| Bootstrap and refresh project memory | `aidd-context:02-project-memory` |

## Business rules

- Measurement is off until a project opts in; `AIDD_TELEMETRY=0` in a person's environment overrides the repository.
- A usage record holds counters only: never code, a prompt or a diff.
- `aidd` deletes only what it wrote; an existing config file it does not track is the user's, skipped with a warning.

## Out of scope

- No user accounts: one GitHub token gates private marketplaces and sources.
- No price table and no analytics product: the record is the interface, and a destination owns the rest.
