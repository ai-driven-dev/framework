---
name: 06-test
description: Writes tests from the expected behavior, or pins the current one, when the user wants tests added or code characterized before a change.
argument-hint: scope | characterize scope
---

# Test

```mermaid
flowchart LR
  entry([scope]) -->|"tests to add"| list["read actions/01-list.md"]
  entry -->|"characterize"| characterize["read actions/03-characterize.md"]
  list <-->|"list to approve"| user((user answers))
  list -->|"nothing left to test"| covered((nothing to add))
  list --> specify["read actions/02-specify.md"]
  list -->|"no expectation has a source"| characterize
  specify -->|"an approved behavior has no source"| characterize
  specify --> prove["read actions/04-prove.md"]
  characterize --> prove
  prove -->|"test survives the break"| prove
  prove --> report((report))
```

## Transversal rules

- Read an action's file before doing any of its work, however simple the request looks.
- Speak only to ask or to report, with the action's template when it has one, from its first line to its last and nothing around it.
- Write tests only: leave every production file as it was found.
- Follow the project's test conventions, read in its docs, its test configuration and its existing tests, before any default of this skill.
- Ask before adding a dependency, a test framework or a kind of test the project does not have.
