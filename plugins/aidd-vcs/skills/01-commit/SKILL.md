---
name: 01-commit
description: Commits changes or writes a commit message per the project's commit rules, and retries a commit a hook rejected, not to amend, rebase or tag.
argument-hint: paths | auto | push
---

# Commit

```mermaid
flowchart LR
  entry([request]) -->|"commit"| collect["read actions/01-collect.md"]
  entry -->|"message alone"| message["read actions/02-message.md"]
  collect <-->|"split to approve"| user((user answers))
  collect --> message
  message -->|"message alone"| returned((message returned))
  message --> commit["read actions/03-commit.md"]
  commit -->|"hook rejected, correction in scope"| commit
  commit -->|"correction out of scope, stalled or failed three times"| blocked((blocked))
  commit -->|"concern left"| collect
  commit -->|"push option set"| pushed((pushed))
  commit --> done((committed))
```

## Transversal rules

- Read the project's commit rules in `aidd_docs/memory/vcs.md` before any step, and follow them throughout.
- One concern per commit.
- The mode is `interactive` unless the request says `auto`.
- `auto` never prompts.
