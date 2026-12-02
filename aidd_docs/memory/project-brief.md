# Project Brief

## Purpose

- A plugin marketplace of SDLC workflows for AI coding tools, listed in `.claude-plugin/marketplace.json`; supported tools: [`docs/COMPATIBILITY.md`](../../docs/COMPATIBILITY.md).
- `aidd`, published as `@ai-driven-dev/cli`, installs them once per tool.
- Without it, an assistant rediscovers the project every session; memory plus fixed workflows, written once as tool-agnostic markdown and translated per tool, make one request produce comparable work twice.

## Users

- Engineering teams that work with an AI assistant daily and want repeatable output.
- Contributors, Members and Maintainers, as `GOVERNANCE.md` names them.

## Main journey

1. `aidd setup --ide <ids>` installs the framework for those tools; `--global` for the whole machine.
2. `aidd marketplace add` registers a marketplace; `aidd plugin install` adds its plugins.
3. `aidd doctor` reports drift; `aidd sync` repairs it; `aidd clean` removes what was installed.

## Domain language

| Term | Meaning |
| --- | --- |
| Marketplace | where plugins come from, registered per project or machine; more terms: [`docs/CONCEPTS.md`](../../docs/CONCEPTS.md) |
| Concern | what a plugin owns; decides where a capability lives |
| Skill | a router: `SKILL.md` dispatching a request to its actions |
| Memory | the bank under `aidd_docs/memory/`, loaded every session |
| Manifest | `.aidd/manifest.json`: what is installed in a project |
| Usage record | one billed model call, attributed to the declared task |
| Promote | sending `next` to `main`, which opens the release |

## Key features

| Feature | Entry |
| --- | --- |
| Install a tool's configuration and plugins | `aidd setup`, `aidd plugin install` |
| Build a target-native plugin tree | `aidd translate <source> --to <tool> --out <dir>` |
| Count token consumption locally | `aidd telemetry`, `aidd-telemetry:00-init`, `aidd-telemetry:01-usage` |
| Bootstrap and refresh project memory | `aidd-context:02-project-memory` |

## Business rules

- A plugin owns one concern; every other plugin delegates to it ([`docs/ARCHITECTURE.md`](../../docs/ARCHITECTURE.md)).
- Measurement is off until a project opts in, and never stores code, a prompt or a diff: [`internal/decisions/`](internal/decisions/).

## Out of scope

- No user accounts: one GitHub token gates private marketplaces and plugin sources.
- No price table and no analytics product: the record is the interface, and a destination owns the rest.
