---
description: checks to pass before work is done
---

# Coding Assertions

## Gates

An agent runs the `Agent` rows before it calls work done; it reads `Hooks` and `CI` results and never reruns them.

### Agent

| Command | When | Proves |
| --- | --- | --- |
| {{command an agent runs, scoped to what a change can break, or none}} | {{after a task, before a PR}} | {{what green proves}} |

### Hooks

| Command | When | Proves |
| --- | --- | --- |
| {{hook command, or none}} | {{commit or push}} | {{what green proves}} |

### CI

| Command | When | Proves |
| --- | --- | --- |
| {{CI job, or none}} | {{event}} | {{what green proves}} |

## Prerequisites

- {{What must be installed or running before the gates work?}}
- {{Which gate must run alone, after another, or in the background, and how is its result read?}}
