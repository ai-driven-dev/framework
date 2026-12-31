---
name: 02-project-memory
description: Sets up, refreshes or wires the project memory, on any request about it, even a bare "check", but not for a one-file edit.
argument-hint: setup | refresh
---

# Project Memory

```mermaid
flowchart LR
  request((request)) --> read["read actions/01-read.md"]
  read -->|"nothing to change"| done((done))
  read -->|"one message"| user((user answers))
  user --> write["read actions/02-write.md"]
  write --> wire["read actions/03-wire.md"]
  wire --> done
```

## Transversal rules

- Ask everything in one message, then wait.
- Run the skill's script, `scripts/project-memory.cjs`, with node from the project root.
- Fix a call the script rejects from what it prints, never by doing its work by hand.
- Edit no memory file outside write.
- Fix each error the script's check gives on a line you wrote.
- Keep a warned line the code confirms.
