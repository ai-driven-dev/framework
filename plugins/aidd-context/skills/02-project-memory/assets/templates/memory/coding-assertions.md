# Coding Assertions

## Gates

An agent runs only the `Agent` rows, and reads the `Hooks` and `CI` results.

### Agent

| Command | When | Proves |
| --- | --- | --- |
| {{the narrowest command an agent runs on what it changed}} | {{after a task, or before a pull request}} | {{what a green run proves}} |

### Hooks

| Command | When | Proves |
| --- | --- | --- |
| {{the command a hook runs, or none}} | {{before commit, or before push}} | {{what a green run proves}} |

### CI

| Command | When | Proves |
| --- | --- | --- |
| {{the job CI runs}} | {{on which event}} | {{what a green run proves}} |

## Prerequisites

- {{What must be installed or running before the gates work?}}
- {{Which gate must run alone, after another, or in the background, and how is its result read?}}
