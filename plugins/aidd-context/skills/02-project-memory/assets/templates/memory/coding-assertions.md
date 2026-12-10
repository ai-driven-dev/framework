# Coding Assertions

## Gates

Agent checks: the `Agent` rows, else the narrowest checks, run only on the changed files. An agent reads `Hooks` and `CI` results, never runs them.

### Agent

| Command | When | Proves |
| --- | --- | --- |
| {{narrowest command on what changed}} | {{after a task, or before a PR}} | {{what green proves}} |

### Hooks

| Command | When | Proves |
| --- | --- | --- |
| {{hook command, or none}} | {{commit or push}} | {{what green proves}} |

### CI

| Command | When | Proves |
| --- | --- | --- |
| {{CI job}} | {{event}} | {{what green proves}} |

## Prerequisites

- {{What must be installed or running before the gates work?}}
- {{Which gate must run alone, after another, or in the background, and how is its result read?}}
