---
description: what the product does, for whom, vocabulary, business rules
---

# Project Brief

## Purpose

- Plugins of fixed SDLC workflows for AI coding tools (`docs/COMPATIBILITY.md`), and the `aidd` CLI installing them in each tool's layout.
- Without it, an assistant rediscovers the project every session; markdown workflows, written once and translated per tool, make its work repeatable.

## Users

- Engineering teams working daily with an AI assistant.
- Contributors, in the roles `GOVERNANCE.md` defines.

## Main journey

1. `aidd setup --ide <ids>` installs the framework for those tools.
2. `aidd marketplace add`, then `aidd plugin install`, adds a marketplace's plugins.
3. `aidd doctor` reports drift; `aidd sync` repairs it; `aidd clean` removes what was installed.

## Domain language

| Term | Meaning |
| --- | --- |
| Plugin | skills, agents, commands, hooks and rules around one concern |
| Marketplace | a plugin catalogue |
| Host | an AI tool whose CLI registers plugins |
| Manifest | `.aidd/manifest.json`, what a project has installed |
| Usage record | one billed model call, attributed to a declared task |
| Promote | merging `next` into `main` |

## Key features

| Feature | Entry |
| --- | --- |
| Count tokens locally | `aidd-telemetry:00-init` |
| Project memory | `aidd-context:02-project-memory` |

## Business rules

- Measurement is off until `aidd telemetry on` per clone; `AIDD_TELEMETRY=0` overrides any grant.
- A usage record holds counters only: never code, a prompt or a diff.
- `aidd` deletes only what it wrote; an untracked config file is the user's, skipped with a warning.

## Out of scope

- No user accounts: one GitHub token gates private marketplaces and sources.
- No price table and no analytics product: a destination owns analysis.
